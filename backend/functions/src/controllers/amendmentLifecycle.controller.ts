/**
 * @file amendmentLifecycle.controller.ts
 * @description Firebase Cloud Functions v2 (`onCall`, `europe-west1`) controllers
 *              for Client-Initiated Request Amendments (Two Operations Approvals).
 */

import { CallableRequest, HttpsError, onCall } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { UserDocument } from "../models/firestore.types";
import { amendmentLifecycleService } from "../services/amendmentLifecycle.service";

const CALLABLE_OPTIONS = {
  enforceAppCheck: false,
  maxInstances: 10,
  region: "europe-west1",
} as const;

async function requireActiveCaller(request: CallableRequest): Promise<UserDocument> {
  if (!request.auth?.uid) {
    throw new HttpsError("unauthenticated", "You must be signed in.");
  }
  const snap = await getFirestore().collection("users").doc(request.auth.uid).get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "User profile not found.");
  }
  const user = snap.data() as UserDocument;
  if (
    user.status === "suspended" ||
    user.status === "blocked" ||
    user.status === "rejected"
  ) {
    throw new HttpsError("permission-denied", `Account is ${user.status}.`);
  }
  return user;
}

export const requestClientAmendmentCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await amendmentLifecycleService.requestClientAmendment(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);

export const submitClientAmendmentCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await amendmentLifecycleService.submitClientAmendment(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);

export const reviewClientAmendmentCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await amendmentLifecycleService.reviewClientAmendment(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);
