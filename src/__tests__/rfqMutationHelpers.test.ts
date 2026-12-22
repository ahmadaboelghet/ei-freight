/**
 * @file src/__tests__/rfqMutationHelpers.test.ts
 * @description Automated unit tests for pure RFQ mutation helpers:
 *              - `stripUndefinedDeep` removes `undefined` & `NaN` recursively while preserving class instances
 *              - `buildClientSideBlindProviderProjection` strips client PII and quotes
 *              - `blindQuoteForClientRead` anonymizes carrier identity and uses sellingPrice without marking up charges
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  blindQuoteForClientRead,
  buildClientSideBlindProviderProjection,
  stripUndefinedDeep,
} from "../services/rfq/mutations/pureHelpers.ts";
import type { RfqQuote, RfqRecord } from "../types/domain.ts";

test("stripUndefinedDeep removes undefined and NaN recursively while preserving Date instances", () => {
  const now = new Date("2026-12-22T12:00:00Z");
  const input = {
    a: 42,
    b: undefined,
    c: Number.NaN,
    nested: {
      keep: "spider",
      drop: undefined,
      badNum: NaN,
    },
    list: [1, undefined, { ok: true, missing: undefined }],
    timestamp: now,
  };

  const result = stripUndefinedDeep(input) as Record<string, unknown>;
  assert.deepEqual(result, {
    a: 42,
    nested: { keep: "spider" },
    list: [1, { ok: true }],
    timestamp: now,
  });
  assert.equal("b" in result, false);
  assert.equal("c" in result, false);
  assert.equal(result.timestamp, now);
});

test("buildClientSideBlindProviderProjection strips client PII, adminNotes, and quotes", () => {
  const rfq = {
    id: "RFQ-5001",
    client: "uid-secret-client",
    clientName: "Nour Hassan",
    clientCompany: "Atlas Homeware",
    adminNotes: "Confidential margin note",
    mode: "sea",
    origin: "Shanghai",
    originCode: "CN",
    destination: "Alexandria",
    destinationCode: "EG",
    route: "Shanghai -> Alexandria",
    cargo: "Furniture",
    weight: "18,000 kg",
    weightKg: 18000,
    stage: "rfq",
    status: "dispatched",
    created: "Today",
    createdAt: "2026-12-22T10:00:00Z",
    dispatchedProviders: ["prov-1", "prov-2"],
    quotes: [
      {
        id: "q-1",
        providerId: "prov-1",
        providerCompany: "Secret Carrier",
        freightRate: 1500,
        originCharges: 100,
        destCharges: 200,
        totalPrice: 1800,
        currency: "USD",
        transitDays: 18,
        routingType: "direct",
        validUntil: "2026-12-31",
        status: "active",
        submittedAt: "2026-12-22T10:00:00Z",
      },
    ],
    selectedQuote: {
      id: "q-1",
    },
  } as RfqRecord;

  const projected = buildClientSideBlindProviderProjection(rfq);

  assert.equal("client" in projected, false);
  assert.equal("clientName" in projected, false);
  assert.equal("clientCompany" in projected, false);
  assert.equal("adminNotes" in projected, false);
  assert.equal("quotes" in projected, false);
  assert.equal("selectedQuote" in projected, false);

  assert.equal(projected.id, "RFQ-5001");
  assert.equal(projected.mode, "sea");
  assert.equal(projected.route, "Shanghai -> Alexandria");
  assert.deepEqual(projected.dispatchedProviders, ["prov-1", "prov-2"]);
});

test("blindQuoteForClientRead hides carrier identity and applies sellingPrice to freight only", () => {
  const quote: RfqQuote = {
    id: "q-silk",
    providerId: "uid-prov-silk",
    providerCompany: "SilkRoute Forwarding",
    shippingLine: "MSC",
    vesselName: "MSC Aurora",
    carrierNotes: "Internal carrier note",
    freightRate: 1600,
    originCharges: 100,
    destCharges: 150,
    totalPrice: 1850,
    sellingPrice: 2100,
    currency: "USD",
    transitDays: 18,
    routingType: "direct",
    validUntil: "2026-12-31",
    status: "active",
    submittedAt: "2026-12-22T10:00:00Z",
  };

  const blinded = blindQuoteForClientRead(quote, 2) as unknown as Record<string, unknown>;

  assert.equal(blinded.providerId, "blinded");
  assert.equal(blinded.providerCompany, "Verified Spider Partner #2");
  assert.equal("shippingLine" in blinded, false);
  assert.equal("vesselName" in blinded, false);
  assert.equal("carrierNotes" in blinded, false);

  assert.equal(blinded.freightRate, 2100);
  assert.equal(blinded.sellingPrice, 2100);
  assert.equal(blinded.originCharges, 100);
  assert.equal(blinded.destCharges, 150);
  assert.equal(blinded.totalPrice, 2350);
  assert.equal(blinded.sentToClient, true);
});
