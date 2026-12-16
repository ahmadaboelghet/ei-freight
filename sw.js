/**
 * Spider Freight — Media & Immutable Asset Service Worker
 *
 * Strategy:
 * - Static images/SVGs under /spider/ -> Cache-First (0ms instant load after first fetch)
 * - Content-hashed Vite bundles under /assets/ -> Cache-First (filename hash guarantees freshness)
 * - Google Fonts binaries (fonts.gstatic.com) -> Cache-First
 * - HTML navigations, Firebase/Firestore & external APIs -> Network only (never stale)
 */

const MEDIA_CACHE = "spider-media-v1";
const BUNDLE_CACHE = "spider-bundles-v1";
const ACTIVE_CACHES = new Set([MEDIA_CACHE, BUNDLE_CACHE]);

const MEDIA_EXT_RE = /\.(webp|svg|png|jpe?g|avif|gif|ico|woff2?)(\?.*)?$/i;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("spider-") && !ACTIVE_CACHES.has(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && (response.ok || response.type === "opaque")) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode === "navigate") return;

  const url = new URL(request.url);

  // 1. Google Fonts binaries (immutable woff2)
  if (url.hostname === "fonts.gstatic.com") {
    event.respondWith(cacheFirst(request, MEDIA_CACHE));
    return;
  }

  // Only handle same-origin app assets beyond fonts
  if (url.origin !== self.location.origin) return;

  // 2. All images & SVGs under /spider/
  if (url.pathname.includes("/spider/") && MEDIA_EXT_RE.test(url.pathname)) {
    event.respondWith(cacheFirst(request, MEDIA_CACHE));
    return;
  }

  // 3. Vite content-hashed immutable JS/CSS bundles under /assets/
  if (url.pathname.includes("/assets/") && /\.(js|css)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(request, BUNDLE_CACHE));
  }
});

// Background warm-up message from the app during browser idle time
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "WARM_MEDIA" || !Array.isArray(data.urls)) return;

  event.waitUntil(
    caches.open(MEDIA_CACHE).then(async (cache) => {
      // Warm in small batches of 4 so we never saturate low-bandwidth connections
      const urls = data.urls.filter((u) => typeof u === "string");
      for (let i = 0; i < urls.length; i += 4) {
        const batch = urls.slice(i, i + 4);
        await Promise.all(
          batch.map(async (u) => {
            try {
              const req = new Request(u, { credentials: "same-origin" });
              const hit = await cache.match(req);
              if (!hit) {
                const res = await fetch(req);
                if (res.ok) await cache.put(req, res);
              }
            } catch {
              // Ignore individual offline/aborted prefetch errors
            }
          })
        );
      }
    })
  );
});
