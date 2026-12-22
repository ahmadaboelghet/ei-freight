/**
 * @file providerLifecycle.service.ts
 * @description Facade re-exporting Double-Blind Provider & Commercial Lifecycle services.
 *              Implementation lives in focused modules under `./provider/`.
 */

export {
  stripUndefined,
  writeAuditLog,
  writeServerNotification,
} from "../utils/firestore";

export {
  ADMIN_BROADCAST_UID,
  assertAdminOrStaff,
  assertApprovedProviderOrStaff,
  blindQuoteForClient,
  buildBlindProviderRfqProjection,
  computeAnonymizedBestOfferSummary,
} from "./provider/providerBlindProjections";
export type {
  BlindClientQuote,
  RawCarrierQuote,
} from "./provider/providerBlindProjections";

import {
  dispatchRfqToProviders,
  submitProactiveProviderOffer,
  submitProviderQuote,
  withdrawProviderQuote,
} from "./provider/providerQuote.service";
import {
  sendShortlistedOffersToClient,
  startProviderFinalCall,
  updateProviderShipmentTracking,
} from "./provider/providerCommercial.service";

export const providerLifecycleService = {
  dispatchRfqToProviders,
  submitProviderQuote,
  withdrawProviderQuote,
  sendShortlistedOffersToClient,
  startProviderFinalCall,
  updateProviderShipmentTracking,
  submitProactiveProviderOffer,
};
