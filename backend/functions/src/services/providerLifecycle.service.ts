/**
 * @file providerLifecycle.service.ts
 * @description Server-side Double-Blind Marketplace & Transactional RFQ/Quote Service.
 *
 *  Double-Blind Guarantees enforced at the data model & server boundary:
 *    1. `/providerRfqs/{rfqId}` stores ONLY anonymized shipment & route intelligence
 *       plus anonymized Final Call benchmark (`bestOfferSummary` filtered by `visibleFields`).
 *       Client identity (`client`, `clientName`, `clientCompany`, `adminNotes`) and
 *       competitor quotes are physically omitted from `/providerRfqs/{rfqId}`.
 *    2. `/rfqs/{rfqId}/quotes/{quoteId}` stores full raw carrier quotes readable ONLY by
 *       Admin/Staff and the owning Provider (`resource.data.providerId == request.auth.uid`).
 *       `providerId` is stamped from `caller.uid` on the server so providers cannot spoof
 *       or overwrite another carrier's quote.
 *    3. `/rfqs/{rfqId}.quotes` (readable by the owning Client & Admin) receives ONLY
 *       Admin-shortlisted offers transformed through `blindQuoteForClient()`, stripping
 *       `providerId`, `providerCompany`, `providerName`, and raw pre-markup rates.
 *    4. All notifications and audit log entries are written server-side via Admin SDK
 *       so `/notifications` can deny client-side `create` completely (`allow create: if false`).
 */

import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { UserDocument } from "../models/firestore.types";

const db = () => getFirestore();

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

export function stripUndefined<T>(val: T): T {
  if (Array.isArray(val)) {
    return val
      .filter((x) => x !== undefined)
      .map((x) => stripUndefined(x)) as unknown as T;
  }
  if (val && typeof val === "object" && Object.getPrototypeOf(val) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined && !(typeof v === "number" && Number.isNaN(v))) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return val;
}

/**
 * Pure helper: Computes anonymized Final Call benchmark summary strictly from
 * Admin-approved `visibleFields` across active (non-withdrawn) quotes.
 */
export function computeAnonymizedBestOfferSummary(
  quotes: RawCarrierQuote[],
  visibleFields: string[] = ["price", "transit"]
): string | undefined {
  const active = quotes.filter((q) => q.status !== "withdrawn" && q.totalPrice > 0);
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

  return stripUndefined({
    id: quote.id,
    providerId: "blinded" as const,
    providerCompany: `Verified Spider Partner #${offerIndex}`,
    freightRate: effectiveFreight,
    originCharges,
    destCharges,
    totalPrice: effectiveFreight + originCharges + destCharges,
    sellingPrice: effectiveFreight,
    currency: quote.currency || "USD",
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

function assertApprovedProviderOrStaff(caller: UserDocument): void {
  const isStaff = caller.role === "admin" || caller.role === "staff";
  if (isStaff) return;
  if (caller.role !== "provider" || caller.status !== "approved") {
    throw new HttpsError(
      "permission-denied",
      "An approved Service Provider account is required."
    );
  }
}

export async function writeServerNotification(params: {
  recipientUid: string;
  recipientRole: "client" | "provider" | "admin";
  type: string;
  entityId?: string;
  title: string;
  titleAr: string;
  body: string;
  bodyAr: string;
}): Promise<void> {
  if (!params.recipientUid) return;
  await db()
    .collection("notifications")
    .add({
      recipientUid: params.recipientUid,
      recipientRole: params.recipientRole,
      type: params.type,
      ...(params.entityId ? { entityId: params.entityId, shipmentId: params.entityId } : {}),
      title: params.title,
      titleEn: params.title,
      titleAr: params.titleAr,
      body: params.body,
      bodyEn: params.body,
      bodyAr: params.bodyAr,
      read: false,
      createdAt: FieldValue.serverTimestamp(),
      createdAtIso: new Date().toISOString(),
    });
}

export async function writeAuditLog(params: {
  action: string;
  actorUid: string;
  actorRole: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  await db()
    .collection("auditLog")
    .add({
      action: params.action,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      entityType: params.entityType,
      entityId: params.entityId,
      details: params.details ?? {},
      createdAt: FieldValue.serverTimestamp(),
    });
}

export const providerLifecycleService = {
  /**
   * 1. Admin / Staff dispatches an RFQ to selected approved providers.
   *    Creates/updates the Double-Blind `/providerRfqs/{rfqId}` projection.
   */
  async dispatchRfqToProviders(
    caller: UserDocument,
    input: { rfqId: string; providerIds: string[] }
  ): Promise<{ rfqId: string; dispatchedCount: number }> {
    assertAdminOrStaff(caller);
    const rfqId = String(input.rfqId || "").trim();
    const providerIds = Array.from(
      new Set((input.providerIds || []).map((s) => String(s).trim()).filter(Boolean))
    );
    if (!rfqId || providerIds.length === 0) {
      throw new HttpsError("invalid-argument", "rfqId and providerIds are required.");
    }

    const rfqRef = db().collection("rfqs").doc(rfqId);
    const projRef = db().collection("providerRfqs").doc(rfqId);

    await db().runTransaction(async (tx) => {
      const snap = await tx.get(rfqRef);
      if (!snap.exists) {
        throw new HttpsError("not-found", `RFQ ${rfqId} not found.`);
      }
      const quotesSnap = await tx.get(rfqRef.collection("quotes"));
      const rawQuotes = quotesSnap.docs.map((d) => d.data() as RawCarrierQuote);

      const rfqData = snap.data() as Record<string, unknown>;
      const mergedRfq = {
        ...rfqData,
        id: rfqId,
        stage: "rfq",
        status: "dispatched",
        dispatchedProviders: providerIds,
      };

      tx.update(rfqRef, {
        stage: "rfq",
        status: "dispatched",
        dispatchedProviders: providerIds,
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.set(projRef, {
        ...buildBlindProviderRfqProjection(mergedRfq, rawQuotes),
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    await Promise.all([
      ...providerIds.map((pid) =>
        writeServerNotification({
          recipientUid: pid,
          recipientRole: "provider",
          type: "rfq_dispatched",
          entityId: rfqId,
          title: "New RFQ invitation",
          titleAr: "دعوة طلب سعر جديد",
          body: `Freight request ${rfqId} has been matched and dispatched to you for pricing.`,
          bodyAr: `تم توجيه طلب الشحن ${rfqId} إليك لتقديم عرض السعر.`,
        })
      ),
      writeAuditLog({
        action: "admin.dispatch_rfq",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: rfqId,
        details: { providerIds },
      }),
    ]);

    return { rfqId, dispatchedCount: providerIds.length };
  },

  /**
   * 2. Dispatched Approved Provider submits or updates their own quote.
   *    Stored strictly in `/rfqs/{rfqId}/quotes/{quoteId}` stamped with `caller.uid`.
   */
  async submitProviderQuote(
    caller: UserDocument,
    input: { rfqId: string; quote: Partial<RawCarrierQuote> }
  ): Promise<{ rfqId: string; quoteId: string }> {
    assertApprovedProviderOrStaff(caller);
    const rfqId = String(input.rfqId || "").trim();
    const qInput = input.quote || {};
    if (!rfqId || !(Number(qInput.freightRate) > 0)) {
      throw new HttpsError("invalid-argument", "Valid rfqId and positive freightRate are required.");
    }

    const rfqRef = db().collection("rfqs").doc(rfqId);
    const projRef = db().collection("providerRfqs").doc(rfqId);
    const isStaff = caller.role === "admin" || caller.role === "staff";
    const effectiveProviderId = isStaff && qInput.providerId ? qInput.providerId : caller.uid;
    const effectiveCompany =
      isStaff && qInput.providerCompany
        ? qInput.providerCompany
        : caller.companyName || caller.displayName || "Verified Carrier";
    const quoteId =
      qInput.id && String(qInput.id).trim()
        ? String(qInput.id).trim()
        : `q_${effectiveProviderId.slice(0, 8)}_${Date.now()}`;
    const quoteRef = rfqRef.collection("quotes").doc(quoteId);

    let stampedQuote!: RawCarrierQuote;

    await db().runTransaction(async (tx) => {
      const [rfqSnap, existingQuoteSnap, allQuotesSnap] = await Promise.all([
        tx.get(rfqRef),
        tx.get(quoteRef),
        tx.get(rfqRef.collection("quotes")),
      ]);

      if (!rfqSnap.exists) {
        throw new HttpsError("not-found", `RFQ ${rfqId} not found.`);
      }
      const rfqData = rfqSnap.data() as Record<string, unknown>;
      const dispatched = Array.isArray(rfqData.dispatchedProviders)
        ? (rfqData.dispatchedProviders as string[])
        : [];

      if (!isStaff && !dispatched.includes(caller.uid)) {
        throw new HttpsError(
          "permission-denied",
          "This RFQ is not dispatched to your provider account."
        );
      }

      // Prevent overwriting another provider's quote ID
      if (existingQuoteSnap.exists) {
        const existing = existingQuoteSnap.data() as RawCarrierQuote;
        if (!isStaff && existing.providerId !== caller.uid) {
          throw new HttpsError(
            "permission-denied",
            "Cannot modify a quotation owned by another provider."
          );
        }
      }

      // Enforce Final Call lock on the server
      const fc = rfqData.finalCall as Record<string, unknown> | undefined;
      const fcEnds = (fc?.endsAt || fc?.finalCallEndsAt) as string | undefined;
      if (
        !isStaff &&
        (fc?.status === "closed" ||
          (fcEnds && new Date(fcEnds).getTime() <= Date.now()) ||
          rfqData.status === "completed" ||
          rfqData.status === "cancelled")
      ) {
        throw new HttpsError("failed-precondition", "Pricing window for this RFQ is closed.");
      }

      const freightRate = Number(qInput.freightRate) || 0;
      const originCharges = Number(qInput.originCharges) || 0;
      const destCharges = Number(qInput.destCharges) || 0;

      stampedQuote = stripUndefined({
        id: quoteId,
        providerId: effectiveProviderId,
        providerCompany: effectiveCompany,
        providerName: caller.displayName,
        freightRate,
        originCharges,
        destCharges,
        totalPrice: Number(qInput.totalPrice) || freightRate + originCharges + destCharges,
        currency: qInput.currency || "USD",
        transitDays: Math.max(1, Number(qInput.transitDays) || 14),
        routingType: qInput.routingType === "transit" ? "transit" : "direct",
        serviceType: qInput.serviceType,
        shippingLine: qInput.shippingLine,
        departurePort: qInput.departurePort,
        arrivalPort: qInput.arrivalPort,
        vesselName: qInput.vesselName,
        etd: qInput.etd,
        freeTimeDays: qInput.freeTimeDays,
        dischargeTotalsByCurrency: qInput.dischargeTotalsByCurrency,
        additionalCharges: qInput.additionalCharges,
        validUntil: qInput.validUntil || "",
        carrierNotes: qInput.carrierNotes,
        sentToClient: existingQuoteSnap.exists
          ? Boolean((existingQuoteSnap.data() as RawCarrierQuote).sentToClient)
          : false,
        status: "active",
        submittedAt: new Date().toISOString(),
        offerVersion: qInput.offerVersion,
        submittedAgainstVersion: qInput.submittedAgainstVersion,
        reconfirmedVersion: qInput.reconfirmedVersion,
        reconfirmedAt: qInput.reconfirmedAt,
        revisionStatus: qInput.revisionStatus,
        history: qInput.history,
      });

      const otherQuotes = allQuotesSnap.docs
        .map((d) => d.data() as RawCarrierQuote)
        .filter((q) => q.id !== quoteId);
      const nextAllQuotes = [...otherQuotes, stampedQuote];

      tx.set(quoteRef, stampedQuote);
      tx.update(rfqRef, {
        stage: rfqData.stage === "approved" || rfqData.stage === "in_progress" ? rfqData.stage : "offer",
        status:
          rfqData.status === "offers_sent" || rfqData.status === "selected" || rfqData.status === "awarded"
            ? rfqData.status
            : "quotes_received",
        receivedQuotesCount: nextAllQuotes.filter((q) => q.status !== "withdrawn").length,
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.set(projRef, {
        ...buildBlindProviderRfqProjection(
          { ...rfqData, id: rfqId },
          nextAllQuotes
        ),
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    const isReconfirm = stampedQuote.revisionStatus === "reconfirmed";
    const isUpdated = stampedQuote.revisionStatus === "updated";
    await Promise.all([
      writeServerNotification({
        recipientUid: ADMIN_BROADCAST_UID,
        recipientRole: "admin",
        type: "provider_quote_submitted",
        entityId: rfqId,
        title: isReconfirm
          ? "Provider reconfirmed offer"
          : isUpdated
          ? "Provider updated offer"
          : "New provider quotation received",
        titleAr: isReconfirm
          ? "مقدم الخدمة أعاد تأكيد العرض"
          : isUpdated
          ? "مقدم الخدمة حدّث العرض"
          : "وصل عرض سعر جديد من مقدم خدمة",
        body: `${stampedQuote.providerCompany} submitted ${stampedQuote.currency} ${stampedQuote.totalPrice.toLocaleString()} on ${rfqId}.`,
        bodyAr: `قدّم ${stampedQuote.providerCompany} عرضًا بقيمة ${stampedQuote.currency} ${stampedQuote.totalPrice.toLocaleString()} على الطلب ${rfqId}.`,
      }),
      writeAuditLog({
        action: "provider.submit_quote",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq_quote",
        entityId: `${rfqId}/${quoteId}`,
        details: {
          rfqId,
          quoteId,
          totalPrice: stampedQuote.totalPrice,
          currency: stampedQuote.currency,
          revisionStatus: stampedQuote.revisionStatus ?? null,
        },
      }),
    ]);

    return { rfqId, quoteId };
  },

  /**
   * 3. Provider withdraws their own quote from `/rfqs/{rfqId}/quotes/{quoteId}`.
   */
  async withdrawProviderQuote(
    caller: UserDocument,
    input: { rfqId: string; quoteId: string }
  ): Promise<{ rfqId: string; quoteId: string }> {
    assertApprovedProviderOrStaff(caller);
    const rfqId = String(input.rfqId || "").trim();
    const quoteId = String(input.quoteId || "").trim();
    if (!rfqId || !quoteId) {
      throw new HttpsError("invalid-argument", "rfqId and quoteId are required.");
    }

    const rfqRef = db().collection("rfqs").doc(rfqId);
    const projRef = db().collection("providerRfqs").doc(rfqId);
    const quoteRef = rfqRef.collection("quotes").doc(quoteId);
    const isStaff = caller.role === "admin" || caller.role === "staff";
    let companyName = caller.companyName || caller.displayName || "Provider";

    await db().runTransaction(async (tx) => {
      const [rfqSnap, quoteSnap, allQuotesSnap] = await Promise.all([
        tx.get(rfqRef),
        tx.get(quoteRef),
        tx.get(rfqRef.collection("quotes")),
      ]);

      if (!rfqSnap.exists || !quoteSnap.exists) {
        throw new HttpsError("not-found", "Quotation not found.");
      }
      const existing = quoteSnap.data() as RawCarrierQuote;
      if (!isStaff && existing.providerId !== caller.uid) {
        throw new HttpsError(
          "permission-denied",
          "Cannot withdraw a quotation owned by another provider."
        );
      }
      companyName = existing.providerCompany || companyName;

      const rfqData = rfqSnap.data() as Record<string, unknown>;
      const updatedClientQuotes = Array.isArray(rfqData.quotes)
        ? (rfqData.quotes as Array<{ id: string }>).filter((q) => q.id !== quoteId)
        : [];
      const nextAllQuotes = allQuotesSnap.docs.map((d) => {
        const q = d.data() as RawCarrierQuote;
        return q.id === quoteId ? { ...q, status: "withdrawn" as const, sentToClient: false } : q;
      });

      tx.update(quoteRef, {
        status: "withdrawn",
        sentToClient: false,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.update(rfqRef, {
        quotes: updatedClientQuotes,
        receivedQuotesCount: nextAllQuotes.filter((q) => q.status !== "withdrawn").length,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(projRef, {
        ...buildBlindProviderRfqProjection({ ...rfqData, id: rfqId }, nextAllQuotes),
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    await Promise.all([
      writeServerNotification({
        recipientUid: ADMIN_BROADCAST_UID,
        recipientRole: "admin",
        type: "provider_quote_withdrawn",
        entityId: rfqId,
        title: "Provider withdrew an offer",
        titleAr: "قام مقدم الخدمة بسحب عرض سعر",
        body: `${companyName} withdrew quote ${quoteId} on ${rfqId}.`,
        bodyAr: `سحب ${companyName} العرض ${quoteId} من الطلب ${rfqId}.`,
      }),
      writeAuditLog({
        action: "provider.withdraw_quote",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq_quote",
        entityId: `${rfqId}/${quoteId}`,
      }),
    ]);

    return { rfqId, quoteId };
  },

  /**
   * 4. Admin shortlists 1..N quotes and publishes ONLY blinded copies (`blindQuoteForClient`)
   *    onto `/rfqs/{rfqId}.quotes` for the Client.
   */
  async sendShortlistedOffersToClient(
    caller: UserDocument,
    input: {
      rfqId: string;
      selectedQuoteIds: string[];
      adminNotes?: string;
      sellingPrices?: Record<string, number>;
      sellingPricesByQuoteId?: Record<string, number>;
    }
  ): Promise<{ rfqId: string; sentCount: number }> {
    assertAdminOrStaff(caller);
    const rfqId = String(input.rfqId || "").trim();
    const selectedIds = Array.from(new Set((input.selectedQuoteIds || []).filter(Boolean)));
    const sellingPricesMap = input.sellingPrices ?? input.sellingPricesByQuoteId;
    if (!rfqId || selectedIds.length === 0) {
      throw new HttpsError("invalid-argument", "rfqId and selectedQuoteIds are required.");
    }

    const rfqRef = db().collection("rfqs").doc(rfqId);
    const projRef = db().collection("providerRfqs").doc(rfqId);
    let clientUid = "";
    let shortlistedProviders: string[] = [];

    await db().runTransaction(async (tx) => {
      const [rfqSnap, quotesSnap] = await Promise.all([
        tx.get(rfqRef),
        tx.get(rfqRef.collection("quotes")),
      ]);
      if (!rfqSnap.exists) {
        throw new HttpsError("not-found", `RFQ ${rfqId} not found.`);
      }
      const rfqData = rfqSnap.data() as Record<string, unknown>;
      clientUid = String(rfqData.client || rfqData.clientId || "");

      let rawQuotes = quotesSnap.docs.map((d) => d.data() as RawCarrierQuote);
      // Backward compatibility if legacy quotes lived on rfqData.quotes before subcollection migration
      if (rawQuotes.length === 0 && Array.isArray(rfqData.quotes)) {
        rawQuotes = rfqData.quotes as RawCarrierQuote[];
      }

      const selectedQuotes = rawQuotes.filter(
        (q) => q.status !== "withdrawn" && selectedIds.includes(q.id)
      );
      const blindedClientQuotes = selectedQuotes.map((q, idx) =>
        blindQuoteForClient(q, sellingPricesMap?.[q.id], idx + 1)
      );

      shortlistedProviders = Array.from(
        new Set(
          selectedQuotes
            .map((q) => q.providerId)
            .filter((pid) => pid && pid !== "internal" && pid !== "blinded")
        )
      );

      for (const qDoc of quotesSnap.docs) {
        const isSelected = selectedIds.includes(qDoc.id);
        tx.update(qDoc.ref, {
          sentToClient: isSelected,
          ...(sellingPricesMap?.[qDoc.id]
            ? { sellingPrice: sellingPricesMap[qDoc.id] }
            : {}),
        });
      }

      tx.update(rfqRef, {
        quotes: blindedClientQuotes,
        stage: "quotation",
        status: "offers_sent",
        adminNotes: input.adminNotes || "",
        offersSentToClient: true,
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.set(projRef, {
        ...buildBlindProviderRfqProjection(
          { ...rfqData, id: rfqId, stage: "quotation", status: "offers_sent" },
          rawQuotes
        ),
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    await Promise.all([
      ...(clientUid
        ? [
            writeServerNotification({
              recipientUid: clientUid,
              recipientRole: "client",
              type: "quotation_offers_received",
              entityId: rfqId,
              title: "New quotations ready for review",
              titleAr: "عروض أسعار جديدة جاهزة للمراجعة",
              body: `${selectedIds.length} approved quotation(s) are ready to compare for ${rfqId}.`,
              bodyAr: `تتوفر ${selectedIds.length} عروض أسعار معتمدة للمقارنة على الطلب ${rfqId}.`,
            }),
          ]
        : []),
      ...shortlistedProviders.map((pid) =>
        writeServerNotification({
          recipientUid: pid,
          recipientRole: "provider",
          type: "quote_advanced",
          entityId: rfqId,
          title: "Your quote advanced to client review",
          titleAr: "تقدّم عرض السعر لمراجعة العميل",
          body: `Your quotation for ${rfqId} was shortlisted and sent to the client.`,
          bodyAr: `تم ترشيح عرضك للطلب ${rfqId} وإرساله للعميل للمراجعة.`,
        })
      ),
      writeAuditLog({
        action: "admin.send_offers_to_client",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: rfqId,
        details: { selectedQuoteIds: selectedIds },
      }),
    ]);

    return { rfqId, sentCount: selectedIds.length };
  },

  /**
   * 5. Admin starts a Final Call countdown round.
   *    Publishes anonymized `bestOfferSummary` (filtered by `visibleFields`) to `/providerRfqs/{rfqId}`.
   */
  async startProviderFinalCall(
    caller: UserDocument,
    input: {
      rfqId: string;
      countdownMinutes: number;
      visibleFields: string[];
      note?: string;
    }
  ): Promise<{ rfqId: string; endsAt: string }> {
    assertAdminOrStaff(caller);
    const rfqId = String(input.rfqId || "").trim();
    const countdownMinutes = Math.max(1, Number(input.countdownMinutes) || 60);
    const visibleFields = Array.isArray(input.visibleFields)
      ? input.visibleFields
      : ["price", "transit"];
    if (!rfqId) {
      throw new HttpsError("invalid-argument", "rfqId is required.");
    }

    const endsAt = new Date(Date.now() + countdownMinutes * 60_000).toISOString();
    const rfqRef = db().collection("rfqs").doc(rfqId);
    const projRef = db().collection("providerRfqs").doc(rfqId);
    let providerTargets: string[] = [];

    await db().runTransaction(async (tx) => {
      const [rfqSnap, quotesSnap] = await Promise.all([
        tx.get(rfqRef),
        tx.get(rfqRef.collection("quotes")),
      ]);
      if (!rfqSnap.exists) {
        throw new HttpsError("not-found", `RFQ ${rfqId} not found.`);
      }
      const rfqData = rfqSnap.data() as Record<string, unknown>;
      const rawQuotes = quotesSnap.docs.map((d) => d.data() as RawCarrierQuote);
      const finalCall = {
        active: true,
        status: "active",
        countdownMinutes,
        endsAt,
        finalCallEndsAt: endsAt,
        visibleFields,
        note: input.note || "",
        startedAt: new Date().toISOString(),
      };

      const dispatched = Array.isArray(rfqData.dispatchedProviders)
        ? (rfqData.dispatchedProviders as string[])
        : [];
      providerTargets = Array.from(
        new Set([
          ...dispatched,
          ...rawQuotes
            .map((q) => q.providerId)
            .filter((pid) => pid && pid !== "internal" && pid !== "blinded"),
        ])
      );

      tx.update(rfqRef, {
        finalCall,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(projRef, {
        ...buildBlindProviderRfqProjection({ ...rfqData, id: rfqId, finalCall }, rawQuotes),
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    await Promise.all([
      ...providerTargets.map((pid) =>
        writeServerNotification({
          recipientUid: pid,
          recipientRole: "provider",
          type: "final_call_started",
          entityId: rfqId,
          title: `Final Call opened on ${rfqId}`,
          titleAr: `بدأت الجولة النهائية على ${rfqId}`,
          body: `Submit or revise your best rate within ${countdownMinutes} min before pricing locks.`,
          bodyAr: `أرسل أو عدّل أفضل عرض خلال ${countdownMinutes} دقيقة قبل إغلاق التسعير.`,
        })
      ),
      writeAuditLog({
        action: "admin.start_final_call",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: rfqId,
        details: { countdownMinutes, visibleFields },
      }),
    ]);

    return { rfqId, endsAt };
  },

  /**
   * 6. Admin / Operations updates shipment tracking & Sea-only B/L release status.
   *    Per Spider domain rules, Providers and Clients are strictly read-only.
   */
  async updateProviderShipmentTracking(
    caller: UserDocument,
    input: {
      rfqId: string;
      tracking: {
        status: "scheduled" | "departed" | "arrived";
        atdOrEtd: string;
        plannedEtd?: string;
        etaOrAta: string;
        blStatus?: "not_released" | "pending" | "released";
        blDate?: string;
      };
    }
  ): Promise<{ rfqId: string }> {
    assertAdminOrStaff(caller);
    const rfqId = String(input.rfqId || "").trim();
    if (!rfqId || !input.tracking) {
      throw new HttpsError("invalid-argument", "rfqId and tracking payload are required.");
    }

    const rfqRef = db().collection("rfqs").doc(rfqId);
    const projRef = db().collection("providerRfqs").doc(rfqId);
    let clientUid = "";
    let isSeaMode = false;
    let resolvedBlStatus: "not_released" | "pending" | "released" | undefined;
    let resolvedBlDate: string | undefined;

    await db().runTransaction(async (tx) => {
      const rfqSnap = await tx.get(rfqRef);
      if (!rfqSnap.exists) {
        throw new HttpsError("not-found", `RFQ ${rfqId} not found.`);
      }
      const rfqData = rfqSnap.data() as Record<string, unknown>;
      clientUid = String(rfqData.client || rfqData.clientId || "");
      isSeaMode = String(rfqData.mode || "").toLowerCase() === "sea";

      if (isSeaMode) {
        const rawBl = String(input.tracking.blStatus || "not_released").toLowerCase();
        resolvedBlStatus =
          rawBl === "released"
            ? "released"
            : rawBl === "pending"
            ? "pending"
            : "not_released";
        resolvedBlDate =
          resolvedBlStatus === "released"
            ? String(input.tracking.blDate || "").trim() || new Date().toISOString().slice(0, 10)
            : "";
      }

      const tracking = stripUndefined({
        status: input.tracking.status,
        atdOrEtd: input.tracking.atdOrEtd,
        plannedEtd: input.tracking.plannedEtd,
        etaOrAta: input.tracking.etaOrAta,
        ...(isSeaMode
          ? {
              blStatus: resolvedBlStatus,
              blDate: resolvedBlDate,
            }
          : {}),
        updatedAt: new Date().toISOString(),
      });

      tx.update(rfqRef, {
        tracking,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(
        projRef,
        {
          tracking,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    });

    const isBlReleased = isSeaMode && resolvedBlStatus === "released";
    const blNoteEn = isBlReleased
      ? `B/L released${resolvedBlDate ? ` (${resolvedBlDate})` : ""}`
      : `Status: ${input.tracking.status.toUpperCase()} · ETA ${input.tracking.etaOrAta}`;
    const blNoteAr = isBlReleased
      ? `صدرت بوليصة الشحن${resolvedBlDate ? ` (${resolvedBlDate})` : ""}`
      : `الحالة: ${
          input.tracking.status === "arrived"
            ? "وصلت"
            : input.tracking.status === "scheduled"
            ? "مجدولة"
            : "غادرت"
        } · ETA ${input.tracking.etaOrAta}`;

    await Promise.all([
      ...(clientUid
        ? [
            writeServerNotification({
              recipientUid: clientUid,
              recipientRole: "client",
              type: isBlReleased ? "bl_released" : "shipment_execution_update",
              entityId: rfqId,
              title: isBlReleased
                ? "Bill of Lading (B/L) released"
                : "Shipment tracking updated",
              titleAr: isBlReleased
                ? "تم إصدار بوليصة الشحن (B/L)"
                : "تحديث تتبّع الشحنة",
              body: `${rfqId}: ${blNoteEn}.`,
              bodyAr: `${rfqId}: ${blNoteAr}.`,
            }),
          ]
        : []),
      writeServerNotification({
        recipientUid: ADMIN_BROADCAST_UID,
        recipientRole: "admin",
        type: "shipment_execution_update",
        entityId: rfqId,
        title: "Shipment tracking updated",
        titleAr: "تم تحديث بيانات تتبع الشحنة",
        body: `${rfqId}: ${blNoteEn}.`,
        bodyAr: `${rfqId}: ${blNoteAr}.`,
      }),
      writeAuditLog({
        action: "staff.update_tracking",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: rfqId,
        details: {
          status: input.tracking.status,
          atdOrEtd: input.tracking.atdOrEtd,
          etaOrAta: input.tracking.etaOrAta,
          ...(isSeaMode ? { blStatus: resolvedBlStatus, blDate: resolvedBlDate } : {}),
        },
      }),
    ]);

    return { rfqId };
  },

  /**
   * 7. Approved Provider submits a Proactive Offer (`provider_offers`) + server Admin notification.
   */
  async submitProactiveProviderOffer(
    caller: UserDocument,
    payload: Record<string, unknown>
  ): Promise<{ id: string; offerCode: string }> {
    assertApprovedProviderOrStaff(caller);
    const offerCode = String(
      payload.offerCode || `OFR-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`
    );
    const clean = stripUndefined({
      ...payload,
      offerCode,
      providerId: caller.uid,
      providerCompany: caller.companyName || caller.displayName || "Service Provider",
      status: "pending_admin_review",
      createdAt: new Date().toISOString(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const docRef = await db().collection("provider_offers").add(clean);

    await Promise.all([
      writeServerNotification({
        recipientUid: ADMIN_BROADCAST_UID,
        recipientRole: "admin",
        type: "proactive_offer_submitted",
        entityId: offerCode,
        title: "New proactive offer for review",
        titleAr: "عرض استباقي جديد بانتظار المراجعة",
        body: `${clean.providerCompany} submitted ${offerCode}.`,
        bodyAr: `أرسل ${clean.providerCompany} العرض الاستباقي ${offerCode} لمراجعة الإدارة.`,
      }),
      writeAuditLog({
        action: "provider.submit_proactive_offer",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "provider_offer",
        entityId: docRef.id,
        details: { offerCode },
      }),
    ]);

    return { id: docRef.id, offerCode };
  },
};
