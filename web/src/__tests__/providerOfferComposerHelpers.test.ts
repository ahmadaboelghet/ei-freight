/**
 * @file src/__tests__/providerOfferComposerHelpers.test.ts
 * @description Automated unit tests for pure Provider RFQ Offer Composer helpers:
 *              - `parseNumeric`: comma stripping, trimming, invalid & negative clamping
 *              - `formatMoney`: rounding and thousands separator formatting
 *              - `getDefaultContainers`: explicit specs, compound string parsing, real vs demo isolation
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  formatMoney,
  getDefaultContainers,
  parseNumeric,
} from "../pages/dashboard/provider/composer/providerOfferComposerHelpers.ts";
import type { ProviderMatchedRfq } from "../pages/dashboard/provider/types.ts";

function makeMatchedRfq(
  overrides: Partial<ProviderMatchedRfq> = {}
): ProviderMatchedRfq {
  return {
    id: "RFQ-7001",
    mode: "sea",
    shipmentType: "FCL",
    origin: "Shanghai",
    destination: "Alexandria",
    route: "Shanghai -> Alexandria",
    cargo: "Home appliances",
    weight: "18,000 kg",
    weightKg: 18000,
    stage: "rfq",
    status: "dispatched",
    createdAt: "2026-12-22T10:00:00Z",
    ...overrides,
  } as ProviderMatchedRfq;
}

test("parseNumeric handles commas, whitespace, invalid text, and negative values", () => {
  assert.equal(parseNumeric("1,980"), 1980);
  assert.equal(parseNumeric("  2,450.75  "), 2450.75);
  assert.equal(parseNumeric("abc"), 0);
  assert.equal(parseNumeric("-50"), 0);
  assert.equal(parseNumeric(""), 0);
});

test("formatMoney rounds and formats amounts with thousands separators", () => {
  assert.equal(formatMoney(1980.4), "1,980");
  assert.equal(formatMoney(1980.6), "1,981");
  assert.equal(formatMoney(0), "0");
  assert.equal(formatMoney(1250000), "1,250,000");
});

test("getDefaultContainers uses explicit containerSpecs and respects real vs demo account isolation", () => {
  const rfq = makeMatchedRfq({
    containerSpecs: [
      { id: "c1", label: "40' HC", quantity: 2 },
      { id: "c2", label: "20' GP", quantity: 1 },
    ],
  });

  const realRows = getDefaultContainers(rfq, true);
  assert.equal(realRows.length, 2);
  assert.equal(realRows[0].id, "c1");
  assert.equal(realRows[0].quantity, 2);
  assert.equal(realRows[0].freightRate, "");
  assert.equal(realRows[1].freightRate, "");
  assert.equal(realRows[0].dischargeSecondaryRate, "");

  const demoRows = getDefaultContainers(rfq, false);
  assert.equal(demoRows.length, 2);
  assert.equal(demoRows[0].freightRate, "1980");
  assert.equal(demoRows[1].freightRate, "1450");
});

test("getDefaultContainers parses compound containerType strings and falls back to 40' HC", () => {
  const parsed = getDefaultContainers(
    makeMatchedRfq({ containerType: "2 × 40' HC · 1 × 20' GP" }),
    true
  );
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].quantity, 2);
  assert.equal(parsed[0].label, "40' HC");
  assert.equal(parsed[1].quantity, 1);
  assert.equal(parsed[1].label, "20' GP");

  const fallback = getDefaultContainers(
    makeMatchedRfq({ containerType: undefined, containerSpecs: undefined }),
    true
  );
  assert.equal(fallback.length, 1);
  assert.equal(fallback[0].label, "40' HC");
  assert.equal(fallback[0].quantity, 1);
});
