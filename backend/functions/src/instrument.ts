/**
 * @file instrument.ts
 * @description Sentry Node.js initialization for Spider Firebase Cloud Functions v2.
 *              MUST be imported as the very first line of `src/index.ts`.
 *              Only initializes when `SENTRY_DSN` is present so unit tests and
 *              unconfigured CI runs remain completely silent and offline.
 */

import * as Sentry from "@sentry/node";

const dsn = process.env.SENTRY_DSN?.trim();
const isDevOrEmulator =
  process.env.FUNCTIONS_EMULATOR === "true" ||
  process.env.NODE_ENV !== "production";

export const isSentryEnabled = Boolean(dsn);

if (isSentryEnabled) {
  Sentry.init({
    dsn,
    environment:
      process.env.SENTRY_ENVIRONMENT?.trim() ||
      (process.env.FUNCTIONS_EMULATOR === "true"
        ? "development"
        : "production"),
    release: process.env.SENTRY_RELEASE?.trim() || undefined,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
    },
    tracesSampleRate: isDevOrEmulator ? 1.0 : 0.1,
  });
}

export { Sentry };
