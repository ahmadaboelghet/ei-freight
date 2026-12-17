/**
 * @file src/pages/dashboard/client/shared/clientPureCalculations.ts
 * @description Pure, zero-Firebase-dependency business rules for Client & Marketplace math:
 *              1. Monthly non-converted request quota calculation & enforcement
 *              2. Double-Blind safe quote visibility filter
 *              3. Multi-currency "Saved with EI Freight" calculation (Freight only, zero FX)
 */

import type { AppUser, RfqQuote, RfqRecord } from "../../../../types/domain";

export interface ClientMonthlyQuota {
  monthlyLimit: number;
  monthlyUsed: number;
  remainingRequests: number;
  isLimitReached: boolean;
  isUnlimited: boolean;
}

const CONVERTED_OR_EXCLUDED_STATUSES = new Set([
  "draft",
  "cancelled",
  "awarded",
  "selected",
  "in_progress",
  "completed",
]);

export function computeClientMonthlyQuota(
  user: AppUser | null | undefined,
  clientRfqs: RfqRecord[],
  isRealAccount: boolean
): ClientMonthlyQuota {
  if (!isRealAccount) {
    const demoLimit =
      user?.monthlyShipmentLimit && user.monthlyShipmentLimit > 0
        ? user.monthlyShipmentLimit
        : 2;
    const nowMonth = new Date().toISOString().slice(0, 7);
    const liveDemoUsed = clientRfqs.filter((r) => {
      if (CONVERTED_OR_EXCLUDED_STATUSES.has(r.status)) return false;
      const createdMonth = (r.createdAt || "").slice(0, 7);
      return createdMonth === nowMonth;
    }).length;
    const used = Math.max(1, liveDemoUsed);
    const remaining = Math.max(0, demoLimit - used);
    return {
      monthlyLimit: demoLimit,
      monthlyUsed: used,
      remainingRequests: remaining,
      isLimitReached: remaining <= 0,
      isUnlimited: false,
    };
  }

  const rawLimit = user?.monthlyShipmentLimit;
  const isUnlimited = rawLimit === -1;
  const monthlyLimit =
    typeof rawLimit === "number" && rawLimit > 0 ? rawLimit : 2;

  const nowMonth = new Date().toISOString().slice(0, 7);
  const nonConvertedThisMonth = clientRfqs.filter((r) => {
    if (CONVERTED_OR_EXCLUDED_STATUSES.has(r.status)) return false;
    const createdMonth = (r.createdAt || "").slice(0, 7);
    return createdMonth === nowMonth;
  }).length;

  const monthlyUsed = nonConvertedThisMonth;
  const remainingRequests = isUnlimited
    ? 999
    : Math.max(0, monthlyLimit - monthlyUsed);

  return {
    monthlyLimit,
    monthlyUsed,
    remainingRequests,
    isLimitReached: !isUnlimited && remainingRequests <= 0,
    isUnlimited,
  };
}

const CLIENT_OFFERS_VISIBLE_STATUSES = new Set([
  "offers_sent",
  "client_declined_all",
  "selected",
  "awarded",
  "in_progress",
  "completed",
]);

/**
 * Clients MUST ONLY see non-withdrawn quotes explicitly published by Admin (`sentToClient === true`)
 * once the RFQ has reached quotation/post-quotation status.
 */
export function getClientVisibleQuotes(rfq?: RfqRecord | null): RfqQuote[] {
  if (!rfq || !Array.isArray(rfq.quotes) || rfq.quotes.length === 0) return [];

  const activeQuotes = rfq.quotes.filter((q) => q.status !== "withdrawn");
  const explicitlySent = activeQuotes.filter((q) => q.sentToClient === true);
  if (explicitlySent.length > 0) {
    return explicitlySent;
  }

  if (
    rfq.offersSentToClient ||
    CLIENT_OFFERS_VISIBLE_STATUSES.has(rfq.status)
  ) {
    return activeQuotes.filter(
      (q) => q.status === "active" || q.status === "selected"
    );
  }

  return [];
}

export type SavingsTimeFilter = "all" | "year" | "month";

export interface ValidSavingsResult {
  byCurrency: Record<string, number>;
  formattedLabel: string | null;
  ordersCompared: number;
}

export function computeClientValidSavings(
  rfqs: RfqRecord[],
  timeFilter: SavingsTimeFilter = "all"
): ValidSavingsResult {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const byCurrency: Record<string, number> = {};
  let ordersCompared = 0;

  for (const rfq of rfqs) {
    if (
      rfq.status !== "selected" &&
      rfq.status !== "awarded" &&
      rfq.status !== "in_progress" &&
      rfq.status !== "completed"
    ) {
      continue;
    }

    const dateStr = rfq.completedAt || rfq.createdAt;
    if (timeFilter !== "all" && dateStr) {
      const dt = new Date(dateStr);
      if (!Number.isNaN(dt.getTime())) {
        if (dt.getFullYear() !== currentYear) continue;
        if (timeFilter === "month" && dt.getMonth() !== currentMonth) continue;
      }
    }

    const batchQuotes = getClientVisibleQuotes(rfq);
    if (batchQuotes.length < 2) continue;

    const selected =
      batchQuotes.find((q) => q.id === rfq.selectedQuoteId) ||
      batchQuotes.find((q) => q.status === "selected") ||
      rfq.selectedQuote;

    if (!selected) continue;

    const currency = (selected.currency || "USD").toUpperCase();
    const getFreightOnly = (q: RfqQuote): number => {
      if (typeof q.sellingPrice === "number" && q.sellingPrice > 0) {
        return q.sellingPrice;
      }
      if (typeof q.freightRate === "number" && q.freightRate > 0) {
        return q.freightRate;
      }
      return Math.max(0, (q.totalPrice || 0) - (q.destCharges || 0));
    };

    const selectedFreight = getFreightOnly(selected);
    const sameCurrencyPeers = batchQuotes.filter(
      (q) =>
        q.id !== selected.id &&
        (q.currency || "USD").toUpperCase() === currency
    );

    if (sameCurrencyPeers.length === 0) continue;

    const highestPeerFreight = Math.max(
      ...sameCurrencyPeers.map((q) => getFreightOnly(q))
    );

    if (highestPeerFreight > selectedFreight) {
      const saved = Math.round(highestPeerFreight - selectedFreight);
      byCurrency[currency] = (byCurrency[currency] || 0) + saved;
      ordersCompared += 1;
    }
  }

  const entries = Object.entries(byCurrency).filter(([, amt]) => amt > 0);
  const formattedLabel =
    entries.length > 0
      ? entries
          .map(([curr, amt]) => `${curr} ${amt.toLocaleString("en-US")}`)
          .join(" + ")
      : null;

  return { byCurrency, formattedLabel, ordersCompared };
}
