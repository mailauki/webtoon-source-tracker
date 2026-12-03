/**
 * Offline support: pages already visited open without a network.
 *
 * - Build assets (/_next/static, hashed, immutable) and images: cache-first.
 * - Page loads and the router's RSC requests: network-first, so online
 *   readers always get today's page; the last good copy is kept for when the
 *   network is gone. An RSC miss answers 503, which makes Next's router fall
 *   back to a full page load — and that is served from the cached HTML.
 * - Never cached: anything but GET, /api, /auth. Server Actions are POSTs, so
 *   they pass straight through; Next's experimental `useOffline` holds and
 *   retries them once the connection is back.
 *
 * The cached pages hold the reader's own library, so signing out (or the DAL
 * clearing a dead session) deletes them.
 *
 * Bump VERSION to drop every old cache on the next visit.
 */
const VERSION = "v1";
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((cache) => cache.add(OFFLINE_URL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== PAGES && key !== ASSETS).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  if (sameOrigin && (url.pathname === "/auth/logout" || url.pathname === "/auth/clear-session")) {
    event.waitUntil(caches.delete(PAGES));
    return;
  }
  if (request.method !== "GET") return;

  if (
    (sameOrigin && url.pathname.startsWith("/_next/static/")) ||
    request.destination === "image"
  ) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (!sameOrigin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) {
    return;
  }

  const isRsc = request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (request.mode === "navigate" || isRsc) {
    event.respondWith(networkFirst(request, isRsc));
  }
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  // Opaque (cross-origin covers) report status 0 but are still usable.
  // ponytail: no eviction; trim to the newest N if quota ever becomes a problem.
  if (response.ok || response.type === "opaque") {
    const copy = response.clone();
    caches.open(ASSETS).then((cache) => cache.put(request, copy));
  }
  return response;
}

async function networkFirst(request, isRsc) {
  try {
    const response = await fetch(request);
    // Not a redirect: a signed-out visit lands on /auth/login, and that must
    // not be remembered as the library.
    if (response.ok && !response.redirected) {
      const copy = response.clone();
      caches.open(PAGES).then((cache) => cache.put(request, copy));
    }
    return response;
  } catch (cause) {
    const cached = await caches.match(request, { cacheName: PAGES });
    if (cached) return cached;
    if (isRsc) return new Response(null, { status: 503 });
    const fallback = await caches.match(OFFLINE_URL, { cacheName: PAGES });
    if (fallback) return fallback;
    throw cause;
  }
}
