/**
 * @file src/config/sentry.ts
 * @description Lazy-loaded Sentry initialization and helpers for Spider Web.
 *              Dynamically imports `@sentry/react` so the initial landing bundle
 *              (`index-*.js`) stays lightweight while still capturing runtime errors,
 *              traces, structured logs, and session replays.
 */

type SentryModule = typeof import("@sentry/react");

export type SentryLogLevel = "info" | "warn" | "error";

let sentryPromise: Promise<SentryModule | null> | null = null;
let initialized = false;

function getSentryDsn(): string {
  const raw = import.meta.env.VITE_SENTRY_DSN;
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * Dynamically imports and initializes `@sentry/react` once when `VITE_SENTRY_DSN` is set.
 * Safe no-op in unconfigured environments (e.g., CI Playwright E2E builds).
 */
export function initSentry(): Promise<SentryModule | null> {
  if (sentryPromise) return sentryPromise;

  const dsn = getSentryDsn();
  if (!dsn) {
    sentryPromise = Promise.resolve(null);
    return sentryPromise;
  }

  sentryPromise = import("@sentry/react")
    .then((Sentry) => {
      if (!initialized) {
        const envRaw = import.meta.env.VITE_SENTRY_ENVIRONMENT;
        const releaseRaw = import.meta.env.VITE_SENTRY_RELEASE;
        Sentry.init({
          dsn,
          environment:
            typeof envRaw === "string" && envRaw.trim()
              ? envRaw.trim()
              : import.meta.env.MODE,
          release:
            typeof releaseRaw === "string" && releaseRaw.trim()
              ? releaseRaw.trim()
              : undefined,
          dataCollection: {
            userInfo: false,
            cookies: false,
            httpHeaders: false,
            httpBodies: [],
          },
          integrations: [
            Sentry.browserTracingIntegration(),
            Sentry.replayIntegration({
              maskAllText: true,
              blockAllMedia: true,
            }),
          ],
          tracesSampleRate: import.meta.env.DEV ? 1.0 : 0.1,
          replaysSessionSampleRate: 0.1,
          replaysOnErrorSampleRate: 1.0,
        });
        initialized = true;
      }
      return Sentry;
    })
    .catch(() => null);

  return sentryPromise;
}

/**
 * Captures an unexpected exception with optional extra context.
 */
export async function captureSentryException(
  error: unknown,
  extras?: Record<string, unknown>
): Promise<void> {
  const Sentry = await initSentry();
  if (!Sentry) return;

  if (extras) {
    Sentry.captureException(error, { extra: extras });
  } else {
    Sentry.captureException(error);
  }
}

/**
 * Flushes pending Sentry events before teardown/navigation (useful in tests).
 */
export async function flushSentry(timeoutMs = 2000): Promise<boolean> {
  const Sentry = await initSentry();
  if (!Sentry) return false;
  return Sentry.flush(timeoutMs);
}

/**
 * Sends a structured log to Sentry Logs (linked to the active trace).
 */
export function logSentry(
  level: SentryLogLevel,
  message: string,
  attributes?: Record<string, string | number | boolean>
): void {
  void initSentry().then((Sentry) => {
    if (!Sentry?.logger) return;
    if (level === "warn") {
      Sentry.logger.warn(message, attributes);
    } else if (level === "error") {
      Sentry.logger.error(message, attributes);
    } else {
      Sentry.logger.info(message, attributes);
    }
  });
}
