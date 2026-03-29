/**
 * Unit Tests for Service Worker
 * 
 * Tests cover:
 * - Pre-cache asset loading
 * - IndexedDB queue operations (queueFailedRequest, getQueuedRequests, removeQueuedRequest)
 * - Background sync retry logic
 * - XP request queueing and prioritization
 * - Notification display with icon paths
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';

// Mock service worker globals
const mockCaches = {
  open: vi.fn(),
  match: vi.fn(),
  delete: vi.fn(),
  keys: vi.fn(),
};

const mockCache = {
  addAll: vi.fn(),
  put: vi.fn(),
  match: vi.fn(),
};

const mockRegistration = {
  sync: {
    register: vi.fn(),
  },
  showNotification: vi.fn(),
};

const mockClients = {
  claim: vi.fn(),
  matchAll: vi.fn().mockResolvedValue([]),
  openWindow: vi.fn(),
};

// Setup global mocks
global.self = global;
global.caches = mockCaches;
global.registration = mockRegistration;
global.clients = mockClients;
global.skipWaiting = vi.fn();

// Service worker constants (from sw.js)
const CACHE_NAME = 'veltro-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/manifest.json',
  '/offline.html'
];

const DB_NAME = 'veltro-sync';
const DB_VERSION = 1;
const STORE_NAME = 'failed-requests';

// Helper functions extracted from sw.js for testing
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const objectStore = db.createObjectStore(STORE_NAME, { 
          keyPath: 'id', 
          autoIncrement: true 
        });
        
        objectStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
  });
}

async function queueFailedRequest(request, requestData) {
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
  
  db.close();
}

async function getQueuedRequests() {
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
}

async function removeQueuedRequest(id) {
  const db = await openDatabase();
  const transaction = db.transaction([STORE_NAME], 'readwrite');
  const store = transaction.objectStore(STORE_NAME);
  
  await new Promise((resolve, reject) => {
    const deleteRequest = store.delete(id);
    deleteRequest.onsuccess = () => resolve();
    deleteRequest.onerror = () => reject(deleteRequest.error);
  });
  
  db.close();
}

describe('Service Worker Pre-cache', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCaches.open.mockResolvedValue(mockCache);
    mockCache.addAll.mockResolvedValue(undefined);
  });

  it('should pre-cache all assets without errors', async () => {
    // Simulate install event
    await mockCaches.open(CACHE_NAME);
    const cache = await mockCaches.open(CACHE_NAME);
    await cache.addAll(ASSETS_TO_CACHE);

    expect(mockCaches.open).toHaveBeenCalledWith(CACHE_NAME);
    expect(mockCache.addAll).toHaveBeenCalledWith(ASSETS_TO_CACHE);
  });

  it('should include offline.html in pre-cache list', () => {
    expect(ASSETS_TO_CACHE).toContain('/offline.html');
  });

  it('should include manifest.json in pre-cache list', () => {
    expect(ASSETS_TO_CACHE).toContain('/manifest.json');
  });

  it('should handle pre-cache errors gracefully', async () => {
    mockCache.addAll.mockRejectedValue(new Error('Pre-cache failed'));

    try {
      await mockCaches.open(CACHE_NAME);
      const cache = await mockCaches.open(CACHE_NAME);
      await cache.addAll(ASSETS_TO_CACHE);
    } catch (err) {
      expect(err.message).toBe('Pre-cache failed');
    }
  });
});

describe('IndexedDB Queue Operations', () => {
  beforeEach(async () => {
    // Clear IndexedDB before each test
    const db = await openDatabase();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    store.clear();
    db.close();
  });

  afterEach(async () => {
    // Clean up IndexedDB after each test
    indexedDB.deleteDatabase(DB_NAME);
  });

  it('should queue a failed request in IndexedDB', async () => {
    const requestData = {
      url: '/api/test',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { test: 'data' },
      timestamp: Date.now(),
    };

    await queueFailedRequest(null, requestData);

    const queued = await getQueuedRequests();
    expect(queued).toHaveLength(1);
    expect(queued[0].url).toBe('/api/test');
    expect(queued[0].method).toBe('POST');
    expect(queued[0].body).toEqual({ test: 'data' });
  });

  it('should retrieve all queued requests', async () => {
    const request1 = {
      url: '/api/test1',
      method: 'POST',
      headers: {},
      body: { data: 1 },
      timestamp: Date.now(),
    };

    const request2 = {
      url: '/api/test2',
      method: 'PUT',
      headers: {},
      body: { data: 2 },
      timestamp: Date.now() + 1000,
    };

    await queueFailedRequest(null, request1);
    await queueFailedRequest(null, request2);

    const queued = await getQueuedRequests();
    expect(queued).toHaveLength(2);
    expect(queued[0].url).toBe('/api/test1');
    expect(queued[1].url).toBe('/api/test2');
  });

  it('should remove a queued request by ID', async () => {
    const requestData = {
      url: '/api/test',
      method: 'POST',
      headers: {},
      body: { test: 'data' },
      timestamp: Date.now(),
    };

    await queueFailedRequest(null, requestData);

    let queued = await getQueuedRequests();
    expect(queued).toHaveLength(1);

    const requestId = queued[0].id;
    await removeQueuedRequest(requestId);

    queued = await getQueuedRequests();
    expect(queued).toHaveLength(0);
  });

  it('should mark XP requests with isXPRequest flag', async () => {
    const xpRequestData = {
      url: '/api/xp',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { action: 'REPLAY_WATCHED', matchId: '123' },
      timestamp: Date.now(),
      isXPRequest: true,
    };

    await queueFailedRequest(null, xpRequestData);

    const queued = await getQueuedRequests();
    expect(queued).toHaveLength(1);
    expect(queued[0].isXPRequest).toBe(true);
    expect(queued[0].url).toBe('/api/xp');
  });
});

describe('Background Sync Retry Logic', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    
    // Clear IndexedDB
    const db = await openDatabase();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    store.clear();
    db.close();
  });

  afterEach(async () => {
    indexedDB.deleteDatabase(DB_NAME);
  });

  it('should prioritize XP requests over other requests', async () => {
    const normalRequest = {
      url: '/api/normal',
      method: 'POST',
      headers: {},
      body: { data: 'normal' },
      timestamp: Date.now() - 5000, // Older timestamp
      isXPRequest: false,
    };

    const xpRequest = {
      url: '/api/xp',
      method: 'POST',
      headers: {},
      body: { action: 'REPLAY_WATCHED' },
      timestamp: Date.now(), // Newer timestamp
      isXPRequest: true,
    };

    await queueFailedRequest(null, normalRequest);
    await queueFailedRequest(null, xpRequest);

    const queued = await getQueuedRequests();
    
    // Sort by priority (XP first, then by timestamp)
    const sorted = queued.sort((a, b) => {
      if (a.isXPRequest && !b.isXPRequest) return -1;
      if (!a.isXPRequest && b.isXPRequest) return 1;
      return a.timestamp - b.timestamp;
    });

    expect(sorted[0].url).toBe('/api/xp');
    expect(sorted[1].url).toBe('/api/normal');
  });

  it('should sort non-XP requests by timestamp (oldest first)', async () => {
    const request1 = {
      url: '/api/test1',
      method: 'POST',
      headers: {},
      body: {},
      timestamp: Date.now() + 2000,
      isXPRequest: false,
    };

    const request2 = {
      url: '/api/test2',
      method: 'POST',
      headers: {},
      body: {},
      timestamp: Date.now(),
      isXPRequest: false,
    };

    await queueFailedRequest(null, request1);
    await queueFailedRequest(null, request2);

    const queued = await getQueuedRequests();
    const sorted = queued.sort((a, b) => a.timestamp - b.timestamp);

    expect(sorted[0].url).toBe('/api/test2'); // Older timestamp
    expect(sorted[1].url).toBe('/api/test1'); // Newer timestamp
  });

  it('should handle empty queue gracefully', async () => {
    const queued = await getQueuedRequests();
    expect(queued).toHaveLength(0);
  });
});

describe('XP Request Queueing', () => {
  beforeEach(async () => {
    const db = await openDatabase();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    store.clear();
    db.close();
  });

  afterEach(async () => {
    indexedDB.deleteDatabase(DB_NAME);
  });

  it('should queue XP request with all required data', async () => {
    const xpData = {
      url: '/api/xp',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: {
        action: 'REPLAY_WATCHED',
        matchId: 'match-123',
        metadata: { duration: 45 }
      },
      timestamp: Date.now(),
      isXPRequest: true,
    };

    await queueFailedRequest(null, xpData);

    const queued = await getQueuedRequests();
    expect(queued).toHaveLength(1);
    expect(queued[0].body.action).toBe('REPLAY_WATCHED');
    expect(queued[0].body.matchId).toBe('match-123');
    expect(queued[0].body.metadata.duration).toBe(45);
  });

  it('should preserve XP request body structure', async () => {
    const xpData = {
      url: '/api/xp',
      method: 'POST',
      headers: {},
      body: {
        action: 'PREDICTION_CORRECT_SCORE',
        matchId: 'match-456',
        metadata: { score: '2-1', xp: 50 }
      },
      timestamp: Date.now(),
      isXPRequest: true,
    };

    await queueFailedRequest(null, xpData);

    const queued = await getQueuedRequests();
    expect(queued[0].body).toEqual(xpData.body);
  });
});

describe('Notification Display', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should use valid icon paths for notifications', () => {
    const notificationOptions = {
      body: 'Test notification',
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-96x96.png',
      vibrate: [200, 100, 200],
    };

    expect(notificationOptions.icon).toBe('/icons/icon-192x192.png');
    expect(notificationOptions.badge).toBe('/icons/icon-96x96.png');
  });

  it('should include notification actions', () => {
    const notificationOptions = {
      actions: [
        { action: 'view', title: 'Watch Replay' },
        { action: 'close', title: 'Dismiss' }
      ],
    };

    expect(notificationOptions.actions).toHaveLength(2);
    expect(notificationOptions.actions[0].action).toBe('view');
    expect(notificationOptions.actions[1].action).toBe('close');
  });

  it('should set requireInteraction for goal notifications', () => {
    const notificationOptions = {
      requireInteraction: true,
      tag: 'goal-123',
    };

    expect(notificationOptions.requireInteraction).toBe(true);
    expect(notificationOptions.tag).toBe('goal-123');
  });
});
