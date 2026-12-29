/**
 * @file providerBlindProjections.ts
 * @description Double-Blind data projections, quote anonymization, and provider/staff RBAC guards.
 */

import { HttpsError } from "firebase-functions/v2/https";
import { UserDocument } from "../../models/firestore.types";
import { stripUndefined } from "../../utils/firestore";

export const ADMIN_BROADCAST_UID = "role:admin";

export interface RawCarrierQuote {
  id: string;
  providerId: string;
  providerCompany: string;
  providerName?: string;
  freightRate: number;
  originCharges: number;
  destCharges: number;
  totalPrice: number;
  sellingPrice?: number;
  currency: string;
  transitDays: number;
  routingType: "direct" | "transit";
  serviceType?: "liner" | "nvocc";
  shippingLine?: string;
  departurePort?: string;
  arrivalPort?: string;
  vesselName?: string;
  etd?: string;
  freeTimeDays?: number;
  dischargeTotalsByCurrency?: Record<string, number>;
  additionalCharges?: Array<{ label: string; currency: string; amount: number }>;
  validUntil: string;
  carrierNotes?: string;
  sentToClient?: boolean;
  status: "active" | "selected" | "declined" | "withdrawn";
  submittedAt: string;
  offerVersion?: number;
  submittedAgainstVersion?: number;
  reconfirmedVersion?: number;
  reconfirmedAt?: string;
  revisionStatus?: "pending_reconfirmation" | "reconfirmed" | "updated";
  history?: Array<Record<string, unknown>>;
}

export interface BlindClientQuote {
  id: string;
  providerId: "blinded";
  providerCompany: string;
  freightRate: number;
  originCharges: number;
  destCharges: number;
  totalPrice: number;
  sellingPrice: number;
  currency: string;
  transitDays: number;
  routingType: "direct" | "transit";
  serviceType?: "liner" | "nvocc";
  departurePort?: string;
  arrivalPort?: string;
  etd?: string;
  freeTimeDays?: number;
  dischargeTotalsByCurrency?: Record<string, number>;
  additionalCharges?: Array<{ label: string; currency: string; amount: number }>;
  validUntil: string;
  sentToClient: true;
  status: "active" | "selected" | "declined";
  submittedAt: string;
}

/**
 * Pure helper: Computes anonymized Final Call benchmark summary strictly from
 * Admin-approved `visibleFields` across active (non-withdrawn) quotes.
 */
export function computeAnonymizedBestOfferSummary(
  quotes: RawCarrierQuote[],
  visibleFields: string[] = ["price", "transit"]
): string | undefined {
  // Spec Section 20: Exclude internal offers from Final Call / Best Available Rate benchmarks
  const active = quotes.filter(
    (q) =>
      q.status !== "withdrawn" &&
      q.providerId !== "internal" &&
      q.totalPrice > 0
  );
  if (active.length === 0) return undefined;
  const lowest = [...active].sort((a, b) => a.totalPrice - b.totalPrice)[0];
  const parts: string[] = [];
  if (visibleFields.some((f) => /price|rate/i.test(f))) {
    parts.push(`${lowest.currency || "USD"} ${Math.round(lowest.totalPrice).toLocaleString("en-US")}`);
  }
  if (visibleFields.some((f) => /transit/i.test(f))) {
    parts.push(`Transit ${lowest.transitDays} days`);
  }
  if (visibleFields.some((f) => /line|carrier/i.test(f)) && lowest.shippingLine) {
    parts.push(lowest.shippingLine);
  }
  return parts.length > 0 ? parts.join(" · ") : undefined;
}

/**
 * Pure helper: Projects an internal `/rfqs/{rfqId}` document into a Double-Blind
 * `/providerRfqs/{rfqId}` document containing ZERO client identity and ZERO competitor quotes.
 */
export function buildBlindProviderRfqProjection(
  rfq: Record<string, unknown>,
  allRawQuotes: RawCarrierQuote[] = []
): Record<string, unknown> {
  const rawFinalCall = rfq.finalCall as Record<string, unknown> | undefined;
  let blindFinalCall: Record<string, unknown> | undefined;

  if (rawFinalCall) {
    const visibleFields = Array.isArray(rawFinalCall.visibleFields)
      ? (rawFinalCall.visibleFields as string[])
      : ["price", "transit"];
    const bestOfferSummary = rawFinalCall.active
      ? computeAnonymizedBestOfferSummary(allRawQuotes, visibleFields)
      : undefined;

    blindFinalCall = stripUndefined({
      active: Boolean(rawFinalCall.active),
      status: rawFinalCall.status || "active",
      countdownMinutes: rawFinalCall.countdownMinutes,
      endsAt: rawFinalCall.endsAt || rawFinalCall.finalCallEndsAt,
      finalCallEndsAt: rawFinalCall.finalCallEndsAt || rawFinalCall.endsAt,
      visibleFields,
      note: rawFinalCall.note || "",
      startedAt: rawFinalCall.startedAt,
      bestOfferSummary,
    });
  }

  // Explicitly allowlist shipment/operational fields ONLY (never client, clientName, clientCompany, adminNotes, quotes)
  return stripUndefined({
    id: rfq.id,
    requestId: rfq.requestId,
    mode: rfq.mode,
    actualTransportMode: rfq.actualTransportMode,
    shipmentType: rfq.shipmentType,
    containerType: rfq.containerType,
    origin: rfq.origin,
    originCode: rfq.originCode,
    originLocationId: rfq.originLocationId,
    destination: rfq.destination,
    destinationCode: rfq.destinationCode,
    destinationLocationId: rfq.destinationLocationId,
    route: rfq.route,
    cargo: rfq.cargo,
    weight: rfq.weight,
    weightKg: rfq.weightKg,
    volumeCbm: rfq.volumeCbm,
    ready: rfq.ready,
    incoterm: rfq.incoterm,
    stage: rfq.stage,
    status: rfq.status,
    created: rfq.created,
    createdAt: rfq.createdAt,
    dispatchedProviders: Array.isArray(rfq.dispatchedProviders)
      ? rfq.dispatchedProviders
      : [],
    shipment: rfq.shipment,
    versionNumber: rfq.versionNumber,
    amendment: rfq.amendment,
    finalCall: blindFinalCall,
    tracking: rfq.tracking,
    selectedQuoteId: rfq.selectedQuoteId || rfq.awardedQuoteId,
  });
}

/**
 * Pure helper: Strips all carrier identity (`providerId`, `providerCompany`, `providerName`,
 * `vesselName`, `shippingLine`, `carrierNotes`, raw pre-markup `freightRate`) before writing
 * shortlisted offers onto `/rfqs/{rfqId}.quotes` for the Client.
 */
export function blindQuoteForClient(
  quote: RawCarrierQuote,
  overrideSellingPrice?: number,
  offerIndex = 1
): BlindClientQuote {
  const effectiveFreight =
    typeof overrideSellingPrice === "number" && overrideSellingPrice > 0
      ? overrideSellingPrice
      : typeof quote.sellingPrice === "number" && quote.sellingPrice > 0
      ? quote.sellingPrice
      : quote.freightRate;
  const originCharges = Number(quote.originCharges) || 0;
  const destCharges = Number(quote.destCharges) || 0;
  const freightCurrency = String(quote.currency || "USD").toUpperCase();
  const dischargeByCur = quote.dischargeTotalsByCurrency as
    | Record<string, number>
    | undefined;
  const hasCrossCurrencyDischarge =
    Boolean(dischargeByCur) &&
    Object.entries(dischargeByCur || {}).some(
      ([cur, amt]) => cur.toUpperCase() !== freightCurrency && Number(amt) > 0
    );

  return stripUndefined({
    id: quote.id,
    providerId: "blinded" as const,
    providerCompany: `Verified Spider Partner #${offerIndex}`,
    freightRate: effectiveFreight,
    originCharges,
    destCharges,
    totalPrice: hasCrossCurrencyDischarge
      ? effectiveFreight + originCharges
      : effectiveFreight + originCharges + destCharges,
    sellingPrice: effectiveFreight,
    currency: freightCurrency,
    transitDays: Number(quote.transitDays) || 14,
    routingType: quote.routingType === "transit" ? "transit" : "direct",
    serviceType: quote.serviceType,
    departurePort: quote.departurePort,
    arrivalPort: quote.arrivalPort,
    etd: quote.etd,
    freeTimeDays: quote.freeTimeDays,
    dischargeTotalsByCurrency: quote.dischargeTotalsByCurrency,
    additionalCharges: quote.additionalCharges,
    validUntil: quote.validUntil,
    sentToClient: true as const,
    status: quote.status === "selected" ? "selected" : quote.status === "declined" ? "declined" : "active",
    submittedAt: quote.submittedAt || new Date().toISOString(),
  });
}

export function assertAdminOrStaff(caller: UserDocument): void {
  if (caller.role !== "admin" && caller.role !== "staff") {
    throw new HttpsError(
      "permission-denied",
      "Only Spider Admin or Operations staff can perform this action."
    );
  }
}

export function assertApprovedProviderOrStaff(caller: UserDocument): void {
  const isStaff = caller.role === "admin" || caller.role === "staff";
  if (isStaff) return;
  if (caller.role !== "provider" || caller.status !== "approved") {
    throw new HttpsError(
      "permission-denied",
      "An approved Service Provider account is required."
    );
  }
}
