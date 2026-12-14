// JaboTransit Lightweight Offline Service Worker (v7)
// Caches ONLY static transit JSON data & app icons — NEVER caches Next.js JS chunks
// so new Vercel deployments never trigger stale ChunkLoadError loops.
const CACHE_NAME = "jabotran-shell-v10";
const PRECACHE_URLS = [
  "/icon.svg",
  "/manifest.webmanifest",
  "/data/core-road-shapes.json?v=6",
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
  // Only handle same-origin requests; never touch external map tiles or APIs
  if (url.origin !== self.location.origin) return;

  // Never intercept Next.js chunks or live/dynamic API endpoints
  if (
    url.pathname.startsWith("/_next/") ||
    url.pathname.startsWith("/api/")
  ) {
    return;
  }

  // Stale-while-revalidate strictly for immutable transit data JSON & PWA icons
  if (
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
