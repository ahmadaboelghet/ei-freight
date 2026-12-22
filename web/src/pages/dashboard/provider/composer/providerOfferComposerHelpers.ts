/**
 * @file src/pages/dashboard/provider/composer/providerOfferComposerHelpers.ts
 * @description Pure zero-React constants & helpers for the Provider RFQ Offer Composer
 *              (safe to import directly in Node unit tests).
 */

import type { ProviderMatchedRfq } from "../types";

export const CURRENCIES = ["USD", "EUR", "EGP", "AED", "SAR"] as const;

export const SHIPPING_LINES = [
  "Shipping Line A",
  "Maersk",
  "MSC",
  "CMA CGM",
  "Hapag-Lloyd",
  "COSCO Shipping",
  "ONE (Ocean Network Express)",
  "Evergreen Line",
  "Yang Ming",
  "ZIM",
];

export const AIRLINES = [
  "Airline A",
  "EgyptAir Cargo",
  "Turkish Cargo",
  "Emirates SkyCargo",
  "Qatar Airways Cargo",
  "Lufthansa Cargo",
];

export interface ContainerPriceRowState {
  id: string;
  label: string;
  quantity: number;
  freightCurrency: string;
  freightRate: string;
  dischargePrimaryCurrency: string;
  dischargePrimaryRate: string;
  dischargeSecondaryCurrency: string;
  dischargeSecondaryRate: string;
}

export function parseNumeric(val: string): number {
  const cleaned = String(val || "").replace(/,/g, "").trim();
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function formatMoney(amount: number): string {
  return Math.round(amount).toLocaleString("en-US");
}

export function getDefaultContainers(
  rfq: ProviderMatchedRfq,
  isRealAccount: boolean
): ContainerPriceRowState[] {
  const existingRate =
    rfq.quote?.freightRate !== undefined && rfq.quote.freightRate > 0
      ? String(rfq.quote.freightRate)
      : "";
  const existingDest =
    rfq.quote?.destCharges !== undefined && rfq.quote.destCharges > 0
      ? String(rfq.quote.destCharges)
      : "";

  if (rfq.containerSpecs && rfq.containerSpecs.length > 0) {
    return rfq.containerSpecs.map((spec, idx) => ({
      id: spec.id,
      label: spec.label,
      quantity: spec.quantity,
      freightCurrency: rfq.quote?.currency || "USD",
      freightRate: isRealAccount
        ? idx === 0
          ? existingRate
          : ""
        : idx === 0
        ? existingRate || "1980"
        : "1450",
      dischargePrimaryCurrency: "USD",
      dischargePrimaryRate: isRealAccount
        ? idx === 0
          ? existingDest
          : ""
        : idx === 0
        ? "150"
        : "120",
      dischargeSecondaryCurrency: "EGP",
      dischargeSecondaryRate: isRealAccount ? "" : idx === 0 ? "1500" : "1200",
    }));
  }

  const raw = (rfq.containerType || "40' HC").trim();
  const parts = raw
    .split(/[·,+]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length > 0) {
    return parts.map((part, idx) => {
      const m = part.match(/^(\d+)\s*[×xX]\s*(.+)$/);
      const qty = m ? Math.max(1, parseInt(m[1], 10)) : 1;
      const lbl = m
        ? m[2].trim()
        : part.replace(/^40HC$/i, "40' HC").replace(/^20GP$/i, "20' GP");
      return {
        id: `ctr-${idx}`,
        label: lbl,
        quantity: qty,
        freightCurrency: rfq.quote?.currency || "USD",
        freightRate: isRealAccount
          ? idx === 0
            ? existingRate
            : ""
          : idx === 0
          ? existingRate || "1980"
          : "1450",
        dischargePrimaryCurrency: "USD",
        dischargePrimaryRate: isRealAccount
          ? idx === 0
            ? existingDest
            : ""
          : idx === 0
          ? "150"
          : "120",
        dischargeSecondaryCurrency: "EGP",
        dischargeSecondaryRate: isRealAccount ? "" : idx === 0 ? "1500" : "1200",
      };
    });
  }

  return [
    {
      id: "ctr-40hc",
      label: "40' HC",
      quantity: 1,
      freightCurrency: "USD",
      freightRate: isRealAccount ? existingRate : "1980",
      dischargePrimaryCurrency: "USD",
      dischargePrimaryRate: isRealAccount ? existingDest : "150",
      dischargeSecondaryCurrency: "EGP",
      dischargeSecondaryRate: isRealAccount ? "" : "1500",
    },
  ];
}
