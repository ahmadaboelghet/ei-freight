/**
 * @file providerLifecycle.controller.ts
 * @description Firebase Cloud Functions v2 (`onCall`, `europe-west1`) controllers
 *              for Double-Blind Provider & Admin Commercial Lifecycle operations.
 */

import { CallableRequest, onCall } from "firebase-functions/v2/https";
import { providerLifecycleService } from "../services/providerLifecycle.service";
import {
  DEFAULT_CALLABLE_OPTIONS,
  requireActiveCaller,
} from "../utils/callable";

export const dispatchRfqToProvidersCallable = onCall(
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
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
  DEFAULT_CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await providerLifecycleService.submitProactiveProviderOffer(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);
