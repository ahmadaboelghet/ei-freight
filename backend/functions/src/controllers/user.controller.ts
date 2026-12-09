/**
 * @file user.controller.ts
 * @description Firebase Cloud Functions v2 (`onCall`) controllers for Spider Authentication,
 *              Multi-Track Registration, Client Shipping Preferences, and Admin Review.
 *
 *              Strictly thin controller layer:
 *                1. Authenticate caller via Firebase Auth context
 *                2. Authorize role / claims
 *                3. Validate & sanitize payload via `user.validator.ts`
 *                4. Delegate business execution to `userService`
 */

import {
  CallableRequest,
  HttpsError,
  onCall,
} from "firebase-functions/v2/https";
import { userService } from "../services/user.service";
import {
  sanitizeShippingPreferences,
  validateCompleteRegistrationPayload,
  validateReviewAccountPayload,
} from "../validators/user.validator";

const CALLABLE_OPTIONS = {
  // Enable App Check only after configuring reCAPTCHA Enterprise / App Attest on Web & Mobile
  enforceAppCheck: false,
  maxInstances: 10,
  region: "europe-west1",
} as const;

function requireUid(request: CallableRequest): string {
  if (!request.auth?.uid) {
    throw new HttpsError(
      "unauthenticated",
      "You must be signed in to perform this action."
    );
  }
  return request.auth.uid;
}

async function requireAdminOrStaff(request: CallableRequest): Promise<string> {
  const uid = requireUid(request);
  const tokenRole = request.auth?.token?.role as string | undefined;

  if (tokenRole === "admin" || tokenRole === "staff") {
    return uid;
  }

  // Fallback check against Firestore profile in case claims haven't refreshed yet
  const profile = await userService.getMyProfile(uid);
  if (profile.role !== "admin" && profile.role !== "staff") {
    throw new HttpsError(
      "permission-denied",
      "Administrator or staff privileges are required."
    );
  }
  return uid;
}

/**
 * `registerAccount` — Completes registration for any of the 8 Spider tracks.
 * Clients (Personal / Logistics Freelancer / Business) are approved immediately.
 * Service Providers enter `pending_approval` until reviewed by an Admin.
 */
export const registerAccountCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const uid = requireUid(request);
    const authEmail =
      typeof request.auth?.token?.email === "string"
        ? request.auth.token.email
        : undefined;

    const validation = validateCompleteRegistrationPayload(
      request.data,
      uid,
      authEmail
    );

    if (!validation.ok || !validation.data) {
      throw new HttpsError(
        "invalid-argument",
        "Registration validation failed.",
        { fieldErrors: validation.errors }
      );
    }

    const user = await userService.registerAccount(uid, validation.data);
    return {
      ok: true,
      user: {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        status: user.status,
        clientType: user.clientType ?? null,
        providerCategory: user.providerCategory ?? null,
        companyName: user.companyName ?? null,
      },
    };
  }
);

/**
 * `reviewAccount` — Admin/Staff approves, rejects, or suspends an account.
 */
export const reviewAccountCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const adminUid = await requireAdminOrStaff(request);
    const validation = validateReviewAccountPayload(request.data);

    if (!validation.ok || !validation.data) {
      throw new HttpsError(
        "invalid-argument",
        "Invalid review payload.",
        { fieldErrors: validation.errors }
      );
    }

    const result = await userService.reviewAccount(adminUid, validation.data);
    return { ok: true, ...result };
  }
);

/**
 * `updateShippingPreferences` — Client updates optional shipping preferences.
 */
export const updateShippingPreferencesCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const uid = requireUid(request);
    const sanitized = sanitizeShippingPreferences(request.data);
    const saved = await userService.updateShippingPreferences(uid, sanitized);
    return { ok: true, shippingPreferences: saved };
  }
);

/**
 * `getMyProfile` — Returns the authenticated user's canonical profile.
 * Explicitly blocks suspended/blocked/rejected accounts so the client UI
 * can render the Figma "Account not allowed" state cleanly.
 */
export const getMyProfileCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const uid = requireUid(request);
    const user = await userService.getMyProfile(uid);

    if (
      user.status === "suspended" ||
      user.status === "blocked" ||
      user.status === "rejected"
    ) {
      throw new HttpsError(
        "permission-denied",
        `Account status is ${user.status}.`,
        { errorCode: "account_not_allowed", status: user.status }
      );
    }

    return { ok: true, user };
  }
);

/**
 * `listPendingProviders` — Admin/Staff queue of providers awaiting review.
 */
export const listPendingProvidersCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    await requireAdminOrStaff(request);
    const rawLimit = (request.data as { limit?: unknown } | undefined)?.limit;
    const limit =
      typeof rawLimit === "number" && rawLimit > 0 && rawLimit <= 100
        ? Math.floor(rawLimit)
        : 50;
    const providers = await userService.listPendingProviders(limit);
    return { ok: true, providers };
  }
);
