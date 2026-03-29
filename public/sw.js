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
  '/manifest.json'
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
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirst(request, CACHE_API, 3000));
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
        return cached || caches.match('/offline');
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
// BACKGROUND SYNC: Retry failed API requests
// ============================================================================
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-api-requests') {
    event.waitUntil(syncFailedRequests());
  }
});

async function syncFailedRequests() {
  console.log('[SW] Background sync: retrying failed requests');
  // Implementation would retrieve queued requests from IndexedDB
  // and retry them when online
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
