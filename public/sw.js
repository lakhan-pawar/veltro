/**
 * Veltro Service Worker
 * 
 * Caching Strategies:
 * - Cache-First: Static assets (models, fonts, images)
 * - Network-First: API routes with 3s timeout
 * - Stale-While-Revalidate: Live match data (60s TTL)
 * - Cache-Forever: GLB models (immutable)
 * 
 * Features:
 * - Offline replay support
 * - Background sync for failed requests
 * - Web Push notifications
 */

const CACHE_NAME = 'veltro-v1';
const CACHE_MODELS = 'veltro-models-v1';
const CACHE_API = 'veltro-api-v1';
const CACHE_LIVE = 'veltro-live-v1';

const ASSETS_TO_CACHE = [
  '/',
  '/manifest.json',
  '/offline.html'
];

// ============================================================================
// INSTALL: Pre-cache critical assets
// ============================================================================
self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch((err) => {
        console.error('[SW] Pre-cache failed:', err);
      });
    })
  );
  self.skipWaiting();
});

// ============================================================================
// ACTIVATE: Clean up old caches
// ============================================================================
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME && 
              cacheName !== CACHE_MODELS && 
              cacheName !== CACHE_API &&
              cacheName !== CACHE_LIVE) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// ============================================================================
// FETCH: Route-based caching strategies
// ============================================================================
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-HTTP(S) requests (chrome-extension, etc.)
  if (!request.url.startsWith('http')) {
    return;
  }

  // Skip Next.js internal routes (HMR, dev tools, etc.)
  if (url.pathname.startsWith('/__nextjs') || 
      url.pathname.startsWith('/_next/static/hmr') ||
      url.pathname.includes('webpack-hmr')) {
    return;
  }

  // Strategy 1: Cache-Forever for GLB models (immutable)
  if (url.pathname.match(/\/models\/.*\.(glb|gltf|bin)$/)) {
    event.respondWith(cacheForever(request, CACHE_MODELS));
    return;
  }

  // Strategy 2: Cache-First for static assets
  if (url.pathname.match(/\.(woff2|png|jpg|jpeg|svg|ico|css|js)$/)) {
    event.respondWith(cacheFirst(request, CACHE_NAME));
    return;
  }

  // Strategy 3: Network-First for API routes (3s timeout)
  // Special handling for XP requests to ensure offline queueing
  if (url.pathname.startsWith('/api/')) {
    if (url.pathname === '/api/xp' && request.method === 'POST') {
      event.respondWith(handleXPRequest(request));
    } else {
      event.respondWith(networkFirst(request, CACHE_API, 3000));
    }
    return;
  }

  // Strategy 4: Stale-While-Revalidate for live match data (60s TTL)
  if (url.pathname.match(/\/live\//)) {
    event.respondWith(staleWhileRevalidate(request, CACHE_LIVE, 60000));
    return;
  }

  // Strategy 5: Network-First with offline fallback for everything else
  event.respondWith(
    fetch(request).catch(() => {
      return caches.match(request).then((cached) => {
        return cached || caches.match('/offline.html');
      });
    })
  );
});

// ============================================================================
// CACHING STRATEGIES
// ============================================================================

/**
 * Cache-Forever: For immutable assets like GLB models
 */
async function cacheForever(request, cacheName) {
  // Skip non-HTTP(S) requests
  if (!request.url.startsWith('http')) {
    return fetch(request);
  }

  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  // Only cache successful responses
  if (response.status === 200) {
    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
  }
  return response;
}

/**
 * Cache-First: Check cache, fallback to network
 */
async function cacheFirst(request, cacheName) {
  // Skip non-HTTP(S) requests
  if (!request.url.startsWith('http')) {
    return fetch(request);
  }

  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    // Only cache successful responses
    if (response.status === 200) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    console.error('[SW] Cache-First fetch failed:', err);
    throw err;
  }
}

/**
 * Handle XP requests with special offline queueing
 */
async function handleXPRequest(request) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    
    const response = await fetch(request, { signal: controller.signal });
    clearTimeout(timeoutId);
    
    return response;
  } catch (err) {
    console.log('[SW] XP request failed, queueing for background sync');
    
    // Clone request to read body
    const clonedRequest = request.clone();
    
    try {
      // Extract XP request data
      const body = await clonedRequest.json();
      const url = request.url;
      const method = request.method;
      
      // Convert headers to plain object
      const headers = {};
      for (const [key, value] of request.headers.entries()) {
        headers[key] = value;
      }
      
      // Queue XP request with special metadata
      const requestData = {
        url,
        method,
        headers,
        body,
        isXPRequest: true,
        timestamp: Date.now()
      };
      
      await queueFailedRequest(request, requestData);
      
      console.log('[SW] XP request queued:', body);
      
      // Return a synthetic response indicating the request was queued
      return new Response(
        JSON.stringify({ 
          queued: true, 
          message: 'XP request queued for sync when online' 
        }),
        {
          status: 202,
          statusText: 'Accepted',
          headers: { 'Content-Type': 'application/json' }
        }
      );
    } catch (parseErr) {
      console.error('[SW] Failed to parse XP request:', parseErr);
      throw err;
    }
  }
}

/**
 * Network-First: Try network with timeout, fallback to cache
 */
async function networkFirst(request, cacheName, timeout) {
  // Skip non-HTTP(S) requests
  if (!request.url.startsWith('http')) {
    return fetch(request);
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    const response = await fetch(request, { signal: controller.signal });
    clearTimeout(timeoutId);
    
    // Only cache successful responses
    if (response.status === 200) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    console.log('[SW] Network-First timeout, using cache');
    
    // Queue failed POST/PUT/DELETE requests for background sync
    if (request.method === 'POST' || request.method === 'PUT' || request.method === 'DELETE') {
      await handleFailedMutationRequest(request);
    }
    
    const cached = await caches.match(request);
    if (cached) return cached;
    throw err;
  }
}

/**
 * Stale-While-Revalidate: Return cache immediately, update in background
 */
async function staleWhileRevalidate(request, cacheName, maxAge) {
  // Skip non-HTTP(S) requests
  if (!request.url.startsWith('http')) {
    return fetch(request);
  }

  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  
  const fetchPromise = fetch(request).then((response) => {
    // Only cache successful responses
    if (response.status === 200) {
      cache.put(request, response.clone());
    }
    return response;
  }).catch((err) => {
    console.error('[SW] Stale-While-Revalidate fetch failed:', err);
    return cached;
  });

  // Return cached if available and not expired
  if (cached) {
    const cachedDate = new Date(cached.headers.get('date'));
    const age = Date.now() - cachedDate.getTime();
    
    if (age < maxAge) {
      return cached;
    }
  }

  return fetchPromise;
}

// ============================================================================
// REQUEST QUEUEING HELPER
// ============================================================================

/**
 * Handle failed POST/PUT/DELETE requests by queueing them for background sync
 * @param {Request} request - The failed fetch request
 */
async function handleFailedMutationRequest(request) {
  try {
    // Clone the request to read the body (can only be read once)
    const clonedRequest = request.clone();
    
    // Extract request data
    const url = request.url;
    const method = request.method;
    
    // Convert headers to plain object
    const headers = {};
    for (const [key, value] of request.headers.entries()) {
      headers[key] = value;
    }
    
    // Read request body
    let body = null;
    try {
      const contentType = request.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        body = await clonedRequest.json();
      } else {
        body = await clonedRequest.text();
      }
    } catch (err) {
      console.warn('[SW] Could not read request body:', err);
    }
    
    // Queue the request
    const requestData = {
      url,
      method,
      headers,
      body
    };
    
    await queueFailedRequest(request, requestData);
    
    console.log('[SW] Queued failed mutation request:', method, url);
  } catch (err) {
    console.error('[SW] Failed to handle failed mutation request:', err);
  }
}

// ============================================================================
// INDEXEDDB QUEUE INFRASTRUCTURE
// ============================================================================

const DB_NAME = 'veltro-sync';
const DB_VERSION = 1;
const STORE_NAME = 'failed-requests';

/**
 * Initialize IndexedDB database for failed request queue
 */
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      
      // Create object store if it doesn't exist
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const objectStore = db.createObjectStore(STORE_NAME, { 
          keyPath: 'id', 
          autoIncrement: true 
        });
        
        // Create index on timestamp for sorting
        objectStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
  });
}

/**
 * Queue a failed request for background sync retry
 * @param {Request} request - The failed fetch request
 * @param {Object} requestData - Parsed request data (url, method, headers, body)
 */
async function queueFailedRequest(request, requestData) {
  try {
    const db = await openDatabase();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    const queuedRequest = {
      url: requestData.url,
      method: requestData.method,
      headers: requestData.headers,
      body: requestData.body,
      timestamp: requestData.timestamp || Date.now(),
      isXPRequest: requestData.isXPRequest || false
    };
    
    await new Promise((resolve, reject) => {
      const addRequest = store.add(queuedRequest);
      addRequest.onsuccess = () => resolve(addRequest.result);
      addRequest.onerror = () => reject(addRequest.error);
    });
    
    console.log('[SW] Queued failed request:', requestData.url);
    
    // Register background sync
    if (self.registration.sync) {
      await self.registration.sync.register('sync-api-requests');
      console.log('[SW] Background sync registered');
    }
    
    db.close();
  } catch (err) {
    console.error('[SW] Failed to queue request:', err);
  }
}

/**
 * Retrieve all queued failed requests from IndexedDB
 * @returns {Promise<Array>} Array of queued requests
 */
async function getQueuedRequests() {
  try {
    const db = await openDatabase();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    
    const requests = await new Promise((resolve, reject) => {
      const getAllRequest = store.getAll();
      getAllRequest.onsuccess = () => resolve(getAllRequest.result);
      getAllRequest.onerror = () => reject(getAllRequest.error);
    });
    
    db.close();
    return requests;
  } catch (err) {
    console.error('[SW] Failed to retrieve queued requests:', err);
    return [];
  }
}

/**
 * Remove a successfully retried request from the queue
 * @param {number} id - The request ID to remove
 */
async function removeQueuedRequest(id) {
  try {
    const db = await openDatabase();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    await new Promise((resolve, reject) => {
      const deleteRequest = store.delete(id);
      deleteRequest.onsuccess = () => resolve();
      deleteRequest.onerror = () => reject(deleteRequest.error);
    });
    
    console.log('[SW] Removed queued request:', id);
    db.close();
  } catch (err) {
    console.error('[SW] Failed to remove queued request:', err);
  }
}

// ============================================================================
// BACKGROUND SYNC: Retry failed API requests
// ============================================================================
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-api-requests') {
    event.waitUntil(syncFailedRequests());
  }
});

async function syncFailedRequests() {
  console.log('[SW] Background sync: retrying failed requests');
  
  try {
    // Retrieve all queued requests
    const queuedRequests = await getQueuedRequests();
    
    if (queuedRequests.length === 0) {
      console.log('[SW] No queued requests to retry');
      return;
    }
    
    console.log(`[SW] Found ${queuedRequests.length} queued requests to retry`);
    
    // Prioritize XP requests (time-sensitive for leaderboards)
    const sortedRequests = queuedRequests.sort((a, b) => {
      if (a.isXPRequest && !b.isXPRequest) return -1;
      if (!a.isXPRequest && b.isXPRequest) return 1;
      return a.timestamp - b.timestamp; // Older requests first
    });
    
    // Retry each request
    for (const queuedRequest of sortedRequests) {
      try {
        console.log(`[SW] Retrying request: ${queuedRequest.method} ${queuedRequest.url}`);
        
        // Reconstruct the request
        const requestInit = {
          method: queuedRequest.method,
          headers: queuedRequest.headers
        };
        
        // Add body if present
        if (queuedRequest.body) {
          if (typeof queuedRequest.body === 'object') {
            requestInit.body = JSON.stringify(queuedRequest.body);
          } else {
            requestInit.body = queuedRequest.body;
          }
        }
        
        // Attempt to retry the request
        const response = await fetch(queuedRequest.url, requestInit);
        
        if (response.ok) {
          console.log(`[SW] Successfully retried request: ${queuedRequest.url}`);
          
          // Remove from queue
          await removeQueuedRequest(queuedRequest.id);
          
          // For XP requests, optionally parse response and notify client
          if (queuedRequest.isXPRequest) {
            try {
              const responseData = await response.clone().json();
              console.log('[SW] XP request synced:', responseData);
              
              // Notify all clients about successful XP sync
              const clients = await self.clients.matchAll();
              clients.forEach(client => {
                client.postMessage({
                  type: 'XP_SYNCED',
                  data: responseData
                });
              });
            } catch (err) {
              console.warn('[SW] Could not parse XP response:', err);
            }
          }
        } else {
          console.warn(`[SW] Retry failed with status ${response.status}: ${queuedRequest.url}`);
          // Keep in queue for next sync attempt
        }
      } catch (err) {
        console.error(`[SW] Failed to retry request ${queuedRequest.url}:`, err);
        // Keep in queue for next sync attempt
      }
    }
    
    console.log('[SW] Background sync completed');
  } catch (err) {
    console.error('[SW] Background sync failed:', err);
  }
}

// ============================================================================
// PUSH NOTIFICATIONS: Handle incoming goal alerts
// ============================================================================
self.addEventListener('push', (event) => {
  console.log('[SW] Push notification received');
  
  let data = { title: 'Veltro', body: 'New goal!', data: {} };
  
  if (event.data) {
    try {
      data = event.data.json();
    } catch (err) {
      console.error('[SW] Failed to parse push data:', err);
    }
  }

  const options = {
    body: data.body,
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-96x96.png',
    vibrate: [200, 100, 200],
    data: data.data,
    actions: [
      { action: 'view', title: 'Watch Replay' },
      { action: 'close', title: 'Dismiss' }
    ],
    tag: `goal-${data.data.goalEventId}`,
    requireInteraction: true
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// ============================================================================
// NOTIFICATION CLICK: Handle user interaction
// ============================================================================
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'view') {
    const matchId = event.notification.data.matchId;
    const goalId = event.notification.data.goalEventId;
    
    event.waitUntil(
      clients.openWindow(`/?match=${matchId}&goal=${goalId}`)
    );
  }
});
