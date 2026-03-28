const CACHE_NAME = "veltro-cache-v1";
const STATIC_ASSETS = [
  "/",
  "/offline",
  "/?source=pwa",
  "/manifest.json",
  "/app/globals.css"
];

// On Install: Pre-cache core assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[SW] Pre-caching Core Assets");
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Fetch Logic: Cache-First for assets, Network-First for APIs
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. Models (GLB) - Cache Forever
  if (url.pathname.endsWith(".glb")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        return cached || fetch(request).then((response) => {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, cloned));
          return response;
        });
      })
    );
    return;
  }

  // 2. API & Live Events - Network-First with Timeout
  if (url.pathname.startsWith("/api/events") || url.pathname.startsWith("/live")) {
    event.respondWith(
      fetchWithTimeout(request, 3000).catch(() => {
        return caches.match(request);
      })
    );
    return;
  }

  // 3. All Other - Cache-First, then Network
  event.respondWith(
    caches.match(request).then((cached) => {
      return cached || fetch(request).then((response) => {
        // Cache successful GET responses
        if (response.status === 200 && request.method === "GET") {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, cloned));
        }
        return response;
      });
    })
  );
});

async function fetchWithTimeout(request, timeout) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(request, { signal: controller.signal });
    clearTimeout(id);
    if (response.status === 200) {
      const cloned = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, cloned));
    }
    return response;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

// Push Handler: Display notification with goal data
self.addEventListener("push", (event) => {
  if (!event.data) return;
  const data = event.data.json();

  const options = {
    body: data.body,
    icon: "/icons/icon-192x192.png",
    badge: "/icons/icon-96x96.png",
    vibrate: [100, 50, 100],
    data: data.data,
    actions: [
      { action: "watch", title: "Watch Replay" },
      { action: "close", title: "Close" }
    ],
    tag: "goal-alert",
    renotify: true
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "watch") {
    const matchId = event.notification.data.matchId;
    event.waitUntil(
      clients.openWindow(`/?matchId=${matchId}&autoPlay=true`)
    );
  }
});
