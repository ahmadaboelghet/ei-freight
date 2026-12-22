/**
 * @file src/services/rfq/mutations/pureHelpers.ts
 * @description Zero-Firebase pure helpers for RFQ mutations (safe to import in Node unit tests).
 *              - `stripUndefinedDeep`: recursively strips `undefined` and `NaN` while preserving
 *                Firestore FieldValue / Date / Timestamp instances.
 *              - `buildClientSideBlindProviderProjection`: strips client PII and quotes for `/providerRfqs`.
 *              - `blindQuoteForClientRead`: anonymizes shortlisted carrier quotes for client reads.
 */

import type { RfqQuote, RfqRecord } from "../../../types/domain";

/**
 * Checks whether a value is a plain object literal (not a Date, FieldValue, Timestamp, etc.).
 */
export function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== "object" || v === null) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

/**
 * Recursively removes `undefined` keys and `NaN` values from plain objects & arrays before
 * writing to Firestore (Firestore rejects any `undefined` field value), while
 * preserving Firestore FieldValue sentinels (e.g. `serverTimestamp()`, `increment()`).
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined && !(typeof v === "number" && Number.isNaN(v))) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Projects a raw RFQ into a Double-Blind `/providerRfqs/{rfqId}` document
 * omitting `client`, `clientName`, `clientCompany`, `adminNotes`, `quotes`, and `selectedQuote`.
 */
export function buildClientSideBlindProviderProjection(
  rfq: RfqRecord
): Record<string, unknown> {
  const {
    client: _c,
    clientName: _cn,
    clientCompany: _cc,
    adminNotes: _an,
    quotes: _q,
    selectedQuote: _sq,
    ...blindRest
  } = rfq;
  return stripUndefinedDeep(blindRest as Record<string, unknown>);
}

/**
 * Anonymizes a shortlisted carrier quote before storing on `/rfqs/{rfqId}.quotes`
 * so Clients never receive `providerId`, `providerCompany`, `shippingLine`, `vesselName`, or raw costs.
 */
export function blindQuoteForClientRead(
  q: RfqQuote,
  offerIndex: number
): RfqQuote {
  const effectiveFreight =
    typeof q.sellingPrice === "number" && q.sellingPrice > 0
      ? q.sellingPrice
      : q.freightRate;
  const originCharges = Number(q.originCharges) || 0;
  const destCharges = Number(q.destCharges) || 0;
  return stripUndefinedDeep({
    id: q.id,
    providerId: "blinded",
    providerCompany: `Verified Spider Partner #${offerIndex}`,
    freightRate: effectiveFreight,
    originCharges,
    destCharges,
    totalPrice: effectiveFreight + originCharges + destCharges,
    sellingPrice: effectiveFreight,
    currency: q.currency || "USD",
    transitDays: q.transitDays,
    routingType: q.routingType,
    serviceType: q.serviceType,
    departurePort: q.departurePort,
    arrivalPort: q.arrivalPort,
    etd: q.etd,
    freeTimeDays: q.freeTimeDays,
    dischargeTotalsByCurrency: q.dischargeTotalsByCurrency,
    additionalCharges: q.additionalCharges,
    validUntil: q.validUntil,
    sentToClient: true,
    status: q.status === "selected" ? "selected" : q.status === "declined" ? "declined" : "active",
    submittedAt: q.submittedAt,
  });
}
