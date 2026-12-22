/**
 * @file clientLifecycle.controller.ts
 * @description Thin Firebase Cloud Functions v2 (`onCall`) controllers for the full Client Cycle.
 */

import { CallableRequest, HttpsError, onCall } from "firebase-functions/v2/https";
import { clientLifecycleService } from "../services/clientLifecycle.service";
import {
  DEFAULT_CALLABLE_OPTIONS,
  requireActiveCaller,
} from "../utils/callable";
import {
  validateAttachCompanyDocument,
  validateCancelClientRequest,
  validateDeclineAllOffers,
  validateMarkNotificationsRead,
  validateRequestClarification,
  validateRespondToCuratedOffer,
  validateSelectClientOffer,
} from "../validators/clientLifecycle.validator";

export const selectClientOfferCallable = onCall(
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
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
