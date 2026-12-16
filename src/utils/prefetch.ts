/**
 * @file src/utils/prefetch.ts
 * @description Zero-cost idle & hover/focus dynamic chunk prefetcher so navigating
 *              between Client tabs and opening New Request feels 0ms instant.
 */

const prefetched = new Set<string>();

function runOnce(key: string, loader: () => Promise<unknown>): void {
  if (prefetched.has(key)) return;
  prefetched.add(key);
  void loader().catch(() => {
    prefetched.delete(key);
  });
}

export const prefetchClientTab = (tab: string): void => {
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

/** Gently warms primary Client chunks during browser idle time without blocking interaction. */
export function scheduleClientIdlePrefetch(): () => void {
  const work = () => {
    prefetchClientTab("requests");
    prefetchClientTab("new-request");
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
    const id = w.requestIdleCallback(work, { timeout: 2200 });
    return () => {
      w.cancelIdleCallback?.(id);
    };
  }

  const timer = w.setTimeout(work, 1400);
  return () => w.clearTimeout(timer);
}
