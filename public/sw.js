// JaboTransit Lightweight Offline Service Worker
// Caches core app shell, static assets, and GTFS JSON so routing & Schematic Rail Map work underground (MRT).
const CACHE_NAME = "jabotran-shell-v6";
const PRECACHE_URLS = [
  "/icon.svg",
  "/manifest.webmanifest",
  "/data/core-road-shapes.json?v=3",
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

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Only handle same-origin requests; never bloat cache with external map tiles
  if (url.origin !== self.location.origin) return;

  // Never cache real-time reports, community board, or geocode searches
  if (
    url.pathname.startsWith("/api/reports") ||
    url.pathname.startsWith("/api/community") ||
    url.pathname.startsWith("/api/geocode")
  ) {
    return;
  }

  // Network-first with cache fallback for HTML navigation & live-info
  if (req.mode === "navigate" || url.pathname === "/api/live-info") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          const fallback = await caches.match("/");
          return fallback || Response.error();
        })
    );
    return;
  }

  // Stale-while-revalidate for static Next chunks, icons, and GTFS JSON
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/data/") ||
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
