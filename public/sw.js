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
 * The cached pages hold the reader's own library, so any visit to /auth
 * (sign out, a cleared session, the sign-in page) or a bounce to it deletes
 * them. Next's dynamic pages say `no-store`, which is deliberately not
 * honoured here: it is the HTTP cache's rule, and obeying it would leave
 * nothing to show offline.
 *
 * Bump VERSION to drop every old cache on the next visit.
 */
const VERSION = "v1";
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
// The /offline fallback lives apart, so clearing a reader's caches keeps it.
const SHELL = `shell-${VERSION}`;
// Bumped on every clear: a page fetch that began before a sign-out must not
// write the signed-out reader's page back afterwards.
let generation = 0;
// The only cross-origin images cached: the catalogs' covers. A poster a reader
// linked from anywhere else passes straight through to the browser. Keep in
// step with the connect-src on /sw.js in next.config.ts.
const COVER_HOSTS = ["cdn.myanimelist.net", "s4.anilist.co"];
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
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
          keys.filter((key) => ![PAGES, ASSETS, SHELL].includes(key)).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  // Any visit to /auth (sign out, a cleared session, the sign-in page a
  // different person may be about to use) drops what the last reader cached.
  if (sameOrigin && url.pathname.startsWith("/auth/")) {
    event.waitUntil(clearReaderCaches());
    return;
  }
  if (request.method !== "GET") return;
  if (sameOrigin && url.pathname.startsWith("/api/")) return;

  if (
    (sameOrigin && url.pathname.startsWith("/_next/static/")) ||
    (request.destination === "image" && (sameOrigin || COVER_HOSTS.includes(url.hostname)))
  ) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (!sameOrigin) return;

  const isRsc = request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (request.mode === "navigate" || isRsc) {
    event.respondWith(networkFirst(request, isRsc));
  }
});

/** Both caches: covers can be a reader's own poster choices. */
function clearReaderCaches() {
  generation++;
  return Promise.all([caches.delete(PAGES), caches.delete(ASSETS)]);
}

/**
 * Stores a response unless the caches were cleared since its fetch began.
 * Re-checked after the open, the last await before the write, so a sign-out
 * landing mid-write cannot be undone by it.
 */
async function putIfCurrent(cacheName, request, response, startedAt) {
  if (startedAt !== generation) return;
  const cache = await caches.open(cacheName);
  if (startedAt !== generation) return;
  await cache.put(request, response);
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const startedAt = generation;
  const response = await fetch(request);
  // Opaque (cross-origin covers) report status 0 but are still usable.
  // ponytail: no eviction; trim to the newest N if quota ever becomes a problem.
  if (response.ok || response.type === "opaque") {
    putIfCurrent(ASSETS, request, response.clone(), startedAt);
  }
  return response;
}

async function networkFirst(request, isRsc) {
  const startedAt = generation;
  try {
    const response = await fetch(request);
    // Not a redirect: a signed-out visit lands on /auth/login, and that must
    // not be remembered as the library.
    if (response.ok && !response.redirected) {
      putIfCurrent(PAGES, request, response.clone(), startedAt);
    } else if (response.redirected && new URL(response.url).pathname.startsWith("/auth/")) {
      // Bounced to sign-in: the session is gone, so its pages must be too.
      await clearReaderCaches();
    }
    return response;
  } catch (cause) {
    const cached = await caches.match(request, { cacheName: PAGES });
    if (cached) return cached;
    if (isRsc) return new Response(null, { status: 503 });
    const fallback = await caches.match(OFFLINE_URL, { cacheName: SHELL });
    if (fallback) return fallback;
    throw cause;
  }
}
