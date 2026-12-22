/**
 * @file callable.ts
 * @description Shared Cloud Functions v2 (`onCall`) configuration and auth/RBAC guards.
 *              Eliminates duplicated `CALLABLE_OPTIONS`, `requireUid`, `requireActiveCaller`,
 *              `requireRole`, and `requireAdminOrStaff` boilerplate across controllers.
 */

import { CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { UserDocument } from "../models/firestore.types";

export const DEFAULT_CALLABLE_OPTIONS = {
  // Enable App Check only after configuring reCAPTCHA Enterprise / App Attest on Web & Mobile
  enforceAppCheck: false,
  maxInstances: 10,
  region: "europe-west1",
} as const;

/**
 * Verifies the caller is authenticated and returns their Firebase Auth UID.
 */
export function requireUid(request: CallableRequest): string {
  if (!request.auth?.uid) {
    throw new HttpsError(
      "unauthenticated",
      "You must be signed in to perform this action."
    );
  }
  return request.auth.uid;
}

/**
 * Loads the caller's UserDocument from Firestore and rejects missing or
 * suspended/blocked/rejected accounts immediately.
 */
export async function requireActiveCaller(
  request: CallableRequest
): Promise<UserDocument> {
  const uid = requireUid(request);
  const snap = await getFirestore().collection("users").doc(uid).get();

  if (!snap.exists) {
    throw new HttpsError(
      "not-found",
      "User profile not found. Please complete registration."
    );
  }

  const user = snap.data() as UserDocument;
  if (
    user.status === "suspended" ||
    user.status === "blocked" ||
    user.status === "rejected"
  ) {
    throw new HttpsError(
      "permission-denied",
      `Account is ${user.status}. Please contact support.`
    );
  }

  return user;
}

/**
 * Verifies that the caller holds one of the allowed roles.
 */
export function requireRole(
  user: UserDocument,
  ...roles: UserDocument["role"][]
): void {
  if (!roles.includes(user.role)) {
    throw new HttpsError(
      "permission-denied",
      `This action requires the role: ${roles.join(" or ")}.`
    );
  }
}

/**
 * Verifies the caller has `admin` or `staff` privileges via custom claims first,
 * falling back to Firestore profile lookup when claims haven't refreshed yet.
 */
export async function requireAdminOrStaff(
  request: CallableRequest,
  loadProfile?: (uid: string) => Promise<UserDocument>
): Promise<string> {
  const uid = requireUid(request);
  const tokenRole = request.auth?.token?.role as string | undefined;

  if (tokenRole === "admin" || tokenRole === "staff") {
    return uid;
  }

  const profile = loadProfile
    ? await loadProfile(uid)
    : ((await getFirestore().collection("users").doc(uid).get()).data() as
        | UserDocument
        | undefined);

  if (!profile || (profile.role !== "admin" && profile.role !== "staff")) {
    throw new HttpsError(
      "permission-denied",
      "Administrator or staff privileges are required."
    );
  }

  return uid;
}
