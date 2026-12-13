/**
 * @file clientLifecycle.controller.ts
 * @description Thin Firebase Cloud Functions v2 (`onCall`) controllers for the full Client Cycle.
 */

import { CallableRequest, HttpsError, onCall } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { UserDocument } from "../models/firestore.types";
import { clientLifecycleService } from "../services/clientLifecycle.service";
import {
  validateAttachCompanyDocument,
  validateCancelClientRequest,
  validateDeclineAllOffers,
  validateMarkNotificationsRead,
  validateRequestClarification,
  validateRespondToCuratedOffer,
  validateSelectClientOffer,
} from "../validators/clientLifecycle.validator";

const CALLABLE_OPTIONS = {
  enforceAppCheck: false,
  maxInstances: 10,
  region: "europe-west1",
} as const;

async function requireActiveCaller(
  request: CallableRequest
): Promise<UserDocument> {
  if (!request.auth?.uid) {
    throw new HttpsError(
      "unauthenticated",
      "You must be signed in to perform this action."
    );
  }

  const snap = await getFirestore()
    .collection("users")
    .doc(request.auth.uid)
    .get();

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

export const selectClientOfferCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const v = validateSelectClientOffer(request.data);
    if (!v.ok || !v.data) {
      throw new HttpsError("invalid-argument", "Invalid offer selection.", {
        fieldErrors: v.errors,
      });
    }
    const result = await clientLifecycleService.selectClientOffer(caller, v.data);
    return { ok: true, ...result };
  }
);

export const requestOfferClarificationCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const v = validateRequestClarification(request.data);
    if (!v.ok || !v.data) {
      throw new HttpsError("invalid-argument", "Invalid clarification request.", {
        fieldErrors: v.errors,
      });
    }
    const result = await clientLifecycleService.requestOfferClarification(
      caller,
      v.data
    );
    return { ok: true, ...result };
  }
);

export const declineAllOffersCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const v = validateDeclineAllOffers(request.data);
    if (!v.ok || !v.data) {
      throw new HttpsError("invalid-argument", "Invalid decline payload.", {
        fieldErrors: v.errors,
      });
    }
    const result = await clientLifecycleService.declineAllOffers(caller, v.data);
    return { ok: true, ...result };
  }
);

export const cancelClientRequestCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const v = validateCancelClientRequest(request.data);
    if (!v.ok || !v.data) {
      throw new HttpsError("invalid-argument", "Invalid cancel payload.", {
        fieldErrors: v.errors,
      });
    }
    const result = await clientLifecycleService.cancelClientRequest(
      caller,
      v.data
    );
    return { ok: true, ...result };
  }
);

export const respondToCuratedOfferCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const v = validateRespondToCuratedOffer(request.data);
    if (!v.ok || !v.data) {
      throw new HttpsError("invalid-argument", "Invalid curated offer action.", {
        fieldErrors: v.errors,
      });
    }
    const result = await clientLifecycleService.respondToCuratedOffer(
      caller,
      v.data
    );
    return { ok: true, ...result };
  }
);

export const attachCompanyDocumentCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const v = validateAttachCompanyDocument(request.data, caller.uid);
    if (!v.ok || !v.data) {
      throw new HttpsError("invalid-argument", "Invalid company document metadata.", {
        fieldErrors: v.errors,
      });
    }
    const docRef = await clientLifecycleService.attachCompanyDocument(
      caller,
      v.data
    );
    return { ok: true, document: docRef };
  }
);

export const markNotificationsReadCallable = onCall(
  CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const v = validateMarkNotificationsRead(request.data);
    if (!v.ok || !v.data) {
      throw new HttpsError("invalid-argument", "Invalid notification payload.", {
        fieldErrors: v.errors,
      });
    }
    const result = await clientLifecycleService.markNotificationsRead(
      caller.uid,
      v.data
    );
    return { ok: true, ...result };
  }
);
