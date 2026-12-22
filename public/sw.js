// JaboTransit Lightweight Offline Service Worker (v3.6.1)
// Network-first for transit JSON data (with offline fallback) & automatic old-cache purge
// so EVERY user immediately loads the latest deployment while retaining MRT underground offline support.
const CACHE_NAME = "jabotran-shell-v3.6.1";
const PRECACHE_URLS = [
  "/icon",
  "/api/notification-badge",
  "/icon.svg",
  "/manifest.webmanifest",
  "/data/core-road-shapes.json?v=3.6.0",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("notificationclick", (event) => {
  const action = event.action || "open_app";
  if (action === "stop_trip") {
    event.notification.close();
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        const originClients = clients.filter((client) => {
          try {
            return new URL(client.url).origin === self.location.origin;
          } catch {
            return false;
          }
        });
        const targetClient =
          originClients.find((client) => {
            try {
              return new URL(client.url).pathname === "/";
            } catch {
              return false;
            }
          }) || originClients[0];

        if (targetClient) {
          return targetClient.focus().then((focused) => {
            const recipient = focused || targetClient;
            recipient.postMessage({ type: "JABOTRAN_TRIP_ACTION", action });
          });
        }
        return self.clients.openWindow("/");
      })
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept Next.js chunks, dynamic APIs, or HTML navigations so users ALWAYS get fresh builds
  if (
    req.mode === "navigate" ||
    url.pathname.startsWith("/_next/") ||
    (url.pathname.startsWith("/api/") &&
      url.pathname !== "/api/notification-badge")
  ) {
    return;
  }

  // Network-first (with offline fallback) for static transit JSON data so route fixes load immediately!
  if (url.pathname.startsWith("/data/")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => cached || Response.error())
        )
    );
    return;
  }

  // Stale-while-revalidate for icons, notification badge & web manifest
  if (
    url.pathname === "/icon" ||
    url.pathname === "/api/notification-badge" ||
    url.pathname === "/icon.svg" ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req)
            .then((res) => {
              if (res.ok && res.status === 200) cache.put(req, res.clone());
              return res;
            })
            .catch(() => cached || Response.error());
          return cached || networkFetch;
        })
      )
    );
  }
});
