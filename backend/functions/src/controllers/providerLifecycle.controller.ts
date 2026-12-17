/**
 * @file providerLifecycle.controller.ts
 * @description Firebase Cloud Functions v2 (`onCall`, `europe-west1`) controllers
 *              for Double-Blind Provider & Admin Commercial Lifecycle operations.
 */

import { CallableRequest, HttpsError, onCall } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { UserDocument } from "../models/firestore.types";
import { providerLifecycleService } from "../services/providerLifecycle.service";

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

export const dispatchRfqToProvidersCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await providerLifecycleService.dispatchRfqToProviders(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);

export const submitProviderQuoteCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await providerLifecycleService.submitProviderQuote(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);

export const withdrawProviderQuoteCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await providerLifecycleService.withdrawProviderQuote(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);

export const sendShortlistedOffersToClientCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await providerLifecycleService.sendShortlistedOffersToClient(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);

export const startProviderFinalCallCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await providerLifecycleService.startProviderFinalCall(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);

export const updateProviderShipmentTrackingCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await providerLifecycleService.updateProviderShipmentTracking(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);

export const submitProactiveProviderOfferCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await providerLifecycleService.submitProactiveProviderOffer(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);
