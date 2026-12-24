// ============================================================================
// DeptSync RU — Custom Service Worker (Offline Routine/Attendance + Web Push)
// ============================================================================

const STATIC_CACHE = "deptsync-ru-static-v1";
const API_CACHE = "deptsync-ru-api-v1";

const PRECACHE_ASSETS = [
  "/",
  "/login",
  "/manifest.json",
  "/logo.png",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/sounds/notify.mp3",
];

// Cached API endpoints for offline access to Today's Routine & Attendance
const CACHEABLE_API_PREFIXES = [
  "/api/dashboard",
  "/api/routine",
  "/api/attendance",
  "/api/courses",
  "/api/auth/me",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== API_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Network-First with Offline Cache Fallback for Today's Routine, Attendance & Pages
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isCacheableApi = CACHEABLE_API_PREFIXES.some((prefix) =>
    url.pathname.startsWith(prefix)
  );

  if (isCacheableApi) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(API_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return new Response(
            JSON.stringify({
              offline: true,
              error: "Offline mode — no cached copy found yet.",
            }),
            {
              status: 503,
              headers: { "Content-Type": "application/json" },
            }
          );
        })
    );
    return;
  }

  // Static assets & navigation requests
  if (
    request.mode === "navigate" ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/sounds/") ||
    url.pathname.endsWith(".png")
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return caches.match("/");
        })
    );
  }
});

// Background Web Push Handler with Custom Vibration, Urgent Persistence & In-App Chime Relay
self.addEventListener("push", (event) => {
  let payload = {
    title: "DeptSync RU Alert",
    body: "You have a new departmental academic update.",
    url: "/dashboard",
    isUrgent: false,
    tag: "deptsync-notification",
    type: "GENERAL",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch (_) {
      payload.body = event.data.text();
    }
  }

  const options = {
    body: payload.body,
    icon: "/icons/icon-192x192.png",
    badge: "/icons/icon-192x192.png",
    tag: payload.tag || `deptsync-${Date.now()}`,
    renotify: true,
    silent: false,
    // High-priority custom vibration pattern required by specification
    vibrate: [300, 100, 300, 100, 300],
    // Persist on screen for urgent class cancellations/reschedules until acknowledged
    requireInteraction: Boolean(payload.isUrgent),
    data: {
      url: payload.url || "/dashboard",
      type: payload.type,
      scheduleChangeId: payload.scheduleChangeId || null,
    },
    actions: [
      { action: "open", title: "Open DeptSync RU" },
      { action: "dismiss", title: "Dismiss" },
    ],
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, options),
      // Notify any open app windows so in-app chime (/sounds/notify.mp3 + Web Audio fallback) plays immediately
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((windowClients) => {
          windowClients.forEach((client) => {
            client.postMessage({
              type: "PUSH_RECEIVED",
              payload,
            });
          });
        }),
    ])
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;

  const targetUrl = (event.notification.data && event.notification.data.url) || "/dashboard";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
