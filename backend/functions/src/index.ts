/**
 * @file index.ts
 * @description Firebase Functions entry point.
 *              All exported functions are discovered and deployed from here.
 *              Import only from controllers — never import services directly.
 */

import "./instrument";
import { initializeApp } from "firebase-admin/app";

// Initialize Firebase Admin SDK once at cold start
initializeApp();

// ─────────────────────────────────────────────────────────────
// USER & AUTH FUNCTIONS
// ─────────────────────────────────────────────────────────────
export {
  registerAccountCallable as registerAccount,
  reviewAccountCallable as reviewAccount,
  updateShippingPreferencesCallable as updateShippingPreferences,
  getMyProfileCallable as getMyProfile,
  listPendingProvidersCallable as listPendingProviders,
} from "./controllers/user.controller";

// ─────────────────────────────────────────────────────────────
// SHIPMENT FUNCTIONS
// ─────────────────────────────────────────────────────────────
export { createShipmentCallable as createShipment } from "./controllers/shipment.controller";
export { createRfqRequestCallable as createRfqRequest } from "./controllers/rfqCreation.controller";

// ─────────────────────────────────────────────────────────────
// CLIENT LIFECYCLE FUNCTIONS (Offers, Clarifications, Account Docs, Notifications)
// ─────────────────────────────────────────────────────────────
export {
  selectClientOfferCallable as selectClientOffer,
  requestOfferClarificationCallable as requestOfferClarification,
  declineAllOffersCallable as declineAllOffers,
  cancelClientRequestCallable as cancelClientRequest,
  respondToCuratedOfferCallable as respondToCuratedOffer,
  attachCompanyDocumentCallable as attachCompanyDocument,
  markNotificationsReadCallable as markNotificationsRead,
} from "./controllers/clientLifecycle.controller";

// ─────────────────────────────────────────────────────────────
// PROVIDER & DOUBLE-BLIND COMMERCIAL LIFECYCLE FUNCTIONS
// ─────────────────────────────────────────────────────────────
export {
  dispatchRfqToProvidersCallable as dispatchRfqToProviders,
  submitProviderQuoteCallable as submitProviderQuote,
  withdrawProviderQuoteCallable as withdrawProviderQuote,
  sendShortlistedOffersToClientCallable as sendShortlistedOffersToClient,
  startProviderFinalCallCallable as startProviderFinalCall,
  updateProviderShipmentTrackingCallable as updateProviderShipmentTracking,
  submitProactiveProviderOfferCallable as submitProactiveProviderOffer,
} from "./controllers/providerLifecycle.controller";

// ─────────────────────────────────────────────────────────────
// CLIENT AMENDMENT LIFECYCLE FUNCTIONS (Two Operations Approvals)
// ─────────────────────────────────────────────────────────────
export {
  requestClientAmendmentCallable as requestClientAmendment,
  submitClientAmendmentCallable as submitClientAmendment,
  reviewClientAmendmentCallable as reviewClientAmendment,
} from "./controllers/amendmentLifecycle.controller";

// ─────────────────────────────────────────────────────────────
// TEAM & PERMISSIONS (ADMIN RBAC)
// ─────────────────────────────────────────────────────────────
export {
  listTeamAndPermissionsCallable as listTeamAndPermissions,
  saveStaffRoleCallable as saveStaffRole,
  deleteStaffRoleCallable as deleteStaffRole,
  createStaffAccountCallable as createStaffAccount,
  updateStaffAccountPermissionsCallable as updateStaffAccountPermissions,
} from "./controllers/teamPermissions.controller";
