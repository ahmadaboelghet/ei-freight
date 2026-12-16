/**
 * @file src/utils/prefetch.ts
 * @description Zero-cost idle & hover/focus dynamic chunk + image prefetcher so
 *              navigating between Client tabs, opening New Request, and painting
 *              high-res photography feels 0ms instant.
 */

const prefetched = new Set<string>();
const prefetchedImages = new Set<string>();

function runOnce(key: string, loader: () => Promise<unknown>): void {
  if (prefetched.has(key)) return;
  prefetched.add(key);
  void loader().catch(() => {
    prefetched.delete(key);
  });
}

function spiderUrl(path: string): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base}spider/${path}`;
}

/** Preloads image URLs into browser HTTP/memory cache and Service Worker media cache. */
export function prefetchImages(relativePaths: string[]): void {
  if (typeof window === "undefined") return;
  const freshUrls: string[] = [];

  for (const rel of relativePaths) {
    const url = spiderUrl(rel);
    if (prefetchedImages.has(url)) continue;
    prefetchedImages.add(url);
    freshUrls.push(url);
  }

  if (freshUrls.length === 0) return;

  // 1. Hand off to Service Worker for persistent Cache Storage warming if active
  if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
    try {
      navigator.serviceWorker.controller.postMessage({
        type: "WARM_MEDIA",
        urls: freshUrls,
      });
    } catch {
      // Fallback below handles warming
    }
  }

  // 2. Also warm browser memory image cache for instant decode on click
  for (const url of freshUrls) {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
  }
}

const TAB_IMAGES: Record<string, string[]> = {
  home: [
    "client-home/photo.webp",
    "client-home/shipment-band.webp",
    "client-home/shipment-band1.webp",
    "client-home/shipment-band2.webp",
    "client-home/transport-image-sea-png-locked-asset.webp",
    "client-home/transport-image-road-png-locked-asset.webp",
    "client-home/transport-image-air-png-locked-asset.webp",
    "client-home/paper-client-requests.svg",
    "client-home/paper1.svg",
    "client-home/paper2.svg",
    "client-home/paper3.svg",
    "client-home/folder-tab.svg",
    "client-home/folder-tab1.svg",
    "client-home/folder-tab2.svg",
    "client-home/folder-tab3.svg",
  ],
  requests: ["my-requests/mode-multimodal-strip.webp"],
  detail: [
    "request-detail/photo-sea.webp",
    "new-request/image-air.webp",
    "new-request/image-road.webp",
  ],
  "new-request": [
    "new-request/image-sea.webp",
    "new-request/image-air.webp",
    "new-request/image-road.webp",
    "new-request/image.webp",
    "new-request/image-lcl.webp",
  ],
};

export const prefetchClientTab = (tab: string): void => {
  if (TAB_IMAGES[tab]) {
    prefetchImages(TAB_IMAGES[tab]);
  }
  switch (tab) {
    case "requests":
      runOnce("tab:requests", () =>
        import("../pages/dashboard/client/my-requests/SpiderMyRequestsView")
      );
      break;
    case "offers":
      runOnce("tab:offers", () =>
        import("../pages/dashboard/client/offers/SpiderOffersForYouView")
      );
      break;
    case "account":
      runOnce("tab:account", () =>
        import("../pages/dashboard/client/account/SpiderClientAccountView")
      );
      break;
    case "detail":
      runOnce("tab:detail", () =>
        import("../pages/dashboard/client/request-detail/SpiderRequestDetailView")
      );
      break;
    case "new-request":
      runOnce("tab:new-request", () =>
        import("../pages/dashboard/client/new-request/SpiderNewRequestPopup")
      );
      break;
  }
};

/** Gently warms primary Client chunks & images during browser idle time without blocking interaction. */
export function scheduleClientIdlePrefetch(): () => void {
  const work = () => {
    prefetchImages(TAB_IMAGES.home);
    prefetchClientTab("new-request");
    prefetchClientTab("requests");
    prefetchClientTab("detail");
    prefetchClientTab("offers");
    prefetchClientTab("account");
  };

  if (typeof window === "undefined") return () => {};

  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (typeof w.requestIdleCallback === "function") {
    const id = w.requestIdleCallback(work, { timeout: 1800 });
    return () => {
      w.cancelIdleCallback?.(id);
    };
  }

  const timer = w.setTimeout(work, 1000);
  return () => w.clearTimeout(timer);
}
