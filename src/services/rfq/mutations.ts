/**
 * @file src/services/rfq/mutations.ts
 * @description Barrel re-export for all RFQ, Offer, Amendment, Account & Master Data mutations.
 *              Preserves backward compatibility for all existing imports from `services/rfq/mutations`
 *              and `services/rfqService`.
 */

export * from "./mutations/shared";
export * from "./mutations/providerOfferMutations";
export * from "./mutations/rfqLifecycleMutations";
export * from "./mutations/amendmentMutations";
export * from "./mutations/adminAccountAndMasterDataMutations";
