/**
 * @file src/__tests__/clientPureCalculations.test.ts
 * @description Automated unit tests for Spider Web business rules:
 *              - Multi-currency "Saved with EI Freight" (freight-only, zero FX mixing)
 *              - Double-Blind client quote visibility filter (hiding un-shortlisted & withdrawn offers)
 *              - Monthly non-converted request quota calculation
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  computeClientMonthlyQuota,
  computeClientValidSavings,
  getClientVisibleQuotes,
} from "../pages/dashboard/client/shared/clientPureCalculations.ts";
import type { AppUser, RfqQuote, RfqRecord } from "../types/domain.ts";

function makeQuote(overrides: Partial<RfqQuote> & { id: string }): RfqQuote {
  return {
    id: overrides.id,
    providerId: overrides.providerId ?? "blinded",
    providerCompany: overrides.providerCompany ?? "Verified Spider Partner #1",
    freightRate: overrides.freightRate ?? 1500,
    originCharges: overrides.originCharges ?? 0,
    destCharges: overrides.destCharges ?? 200,
    totalPrice: overrides.totalPrice ?? 1700,
    sellingPrice: overrides.sellingPrice,
    currency: overrides.currency ?? "USD",
    transitDays: overrides.transitDays ?? 18,
    routingType: overrides.routingType ?? "direct",
    validUntil: overrides.validUntil ?? "2026-12-31",
    sentToClient: overrides.sentToClient,
    status: overrides.status ?? "active",
    submittedAt: overrides.submittedAt ?? "2026-12-01T10:00:00Z",
  };
}

function makeRfq(overrides: Partial<RfqRecord> & { id: string }): RfqRecord {
  return {
    id: overrides.id,
    client: overrides.client ?? "uid-client-1",
    clientName: overrides.clientName ?? "Nour Hassan",
    clientCompany: overrides.clientCompany ?? "Atlas Homeware",
    mode: overrides.mode ?? "sea",
    origin: overrides.origin ?? "Shanghai",
    originCode: overrides.originCode ?? "CN",
    destination: overrides.destination ?? "Alexandria",
    destinationCode: overrides.destinationCode ?? "EG",
    route: overrides.route ?? "Shanghai -> Alexandria",
    cargo: overrides.cargo ?? "Furniture",
    weight: overrides.weight ?? "18,000 kg",
    weightKg: overrides.weightKg ?? 18000,
    stage: overrides.stage ?? "quotation",
    status: overrides.status ?? "offers_sent",
    created: overrides.created ?? "Today",
    createdAt: overrides.createdAt ?? new Date().toISOString(),
    dispatchedProviders: overrides.dispatchedProviders ?? [],
    quotes: overrides.quotes ?? [],
    offersSentToClient: overrides.offersSentToClient,
    selectedQuoteId: overrides.selectedQuoteId,
    selectedQuote: overrides.selectedQuote,
  };
}

test("getClientVisibleQuotes hides un-shortlisted and withdrawn provider quotes", () => {
  const rfqInCollection = makeRfq({
    id: "RFQ-2001",
    status: "quotes_received",
    quotes: [
      makeQuote({ id: "q1", sentToClient: false }),
      makeQuote({ id: "q2", sentToClient: false }),
    ],
  });
  assert.equal(getClientVisibleQuotes(rfqInCollection).length, 0);

  const rfqPublished = makeRfq({
    id: "RFQ-2002",
    status: "offers_sent",
    offersSentToClient: true,
    quotes: [
      makeQuote({ id: "q1", sentToClient: true, status: "active" }),
      makeQuote({ id: "q2", sentToClient: false, status: "active" }),
      makeQuote({ id: "q3", sentToClient: true, status: "withdrawn" }),
    ],
  });
  const visible = getClientVisibleQuotes(rfqPublished);
  assert.deepEqual(
    visible.map((q) => q.id),
    ["q1"]
  );
});

test("computeClientValidSavings aggregates freight-only savings per currency without FX mixing", () => {
  const usdOrder = makeRfq({
    id: "RFQ-3001",
    status: "selected",
    selectedQuoteId: "q-usd-win",
    quotes: [
      makeQuote({
        id: "q-usd-win",
        currency: "USD",
        freightRate: 1400,
        destCharges: 500, // destination charges must NOT be counted in savings
        totalPrice: 1900,
        sentToClient: true,
        status: "selected",
      }),
      makeQuote({
        id: "q-usd-peer",
        currency: "USD",
        freightRate: 1850,
        destCharges: 100,
        totalPrice: 1950,
        sentToClient: true,
        status: "declined",
      }),
      makeQuote({
        id: "q-eur-peer",
        currency: "EUR",
        freightRate: 5000, // different currency must NOT be mixed into USD comparison
        sentToClient: true,
        status: "declined",
      }),
    ],
  });

  const eurOrder = makeRfq({
    id: "RFQ-3002",
    status: "completed",
    selectedQuoteId: "q-eur-win",
    quotes: [
      makeQuote({
        id: "q-eur-win",
        currency: "EUR",
        sellingPrice: 2100,
        freightRate: 1900,
        sentToClient: true,
        status: "selected",
      }),
      makeQuote({
        id: "q-eur-high",
        currency: "EUR",
        sellingPrice: 2400,
        freightRate: 2200,
        sentToClient: true,
        status: "declined",
      }),
    ],
  });

  const res = computeClientValidSavings([usdOrder, eurOrder], "all");
  assert.equal(res.ordersCompared, 2);
  assert.equal(res.byCurrency.USD, 450); // 1850 - 1400
  assert.equal(res.byCurrency.EUR, 300); // 2400 - 2100
  assert.equal(res.formattedLabel, "USD 450 + EUR 300");
});

test("computeClientMonthlyQuota counts only non-converted current-month RFQs", () => {
  const user: AppUser = {
    uid: "uid-c1",
    email: "c1@test.com",
    displayName: "Client One",
    role: "client",
    status: "approved",
    monthlyShipmentLimit: 2,
    lang: "en",
  };
  const nowIso = new Date().toISOString();

  const rfqs: RfqRecord[] = [
    makeRfq({ id: "R-1", status: "admin_review", createdAt: nowIso }), // counts (1)
    makeRfq({ id: "R-2", status: "awarded", createdAt: nowIso }), // converted -> excluded!
    makeRfq({ id: "R-3", status: "cancelled", createdAt: nowIso }), // cancelled -> excluded!
    makeRfq({ id: "R-4", status: "offers_sent", createdAt: nowIso }), // counts (2)
  ];

  const quota = computeClientMonthlyQuota(user, rfqs, true);
  assert.equal(quota.monthlyLimit, 2);
  assert.equal(quota.monthlyUsed, 2);
  assert.equal(quota.remainingRequests, 0);
  assert.equal(quota.isLimitReached, true);
});
