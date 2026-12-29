/**
 * @file providerQuote.service.ts
 * @description Transactional RFQ dispatch, carrier quote submission/withdrawal,
 *              and proactive provider offer creation.
 */

import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { UserDocument } from "../../models/firestore.types";
import {
  stripUndefined,
  writeAuditLog,
  writeServerNotification,
} from "../../utils/firestore";
import {
  ADMIN_BROADCAST_UID,
  assertAdminOrStaff,
  assertApprovedProviderOrStaff,
  buildBlindProviderRfqProjection,
  RawCarrierQuote,
} from "./providerBlindProjections";

const db = () => getFirestore();

/**
 * 1. Admin / Staff dispatches an RFQ to selected approved providers.
 *    Creates/updates the Double-Blind `/providerRfqs/{rfqId}` projection.
 */
export async function dispatchRfqToProviders(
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
}

/**
 * 2. Dispatched Approved Provider submits or updates their own quote.
 *    Stored strictly in `/rfqs/{rfqId}/quotes/{quoteId}` stamped with `caller.uid`.
 */
export async function submitProviderQuote(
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

    const isSeaRfq = String(rfqData.mode || "").toLowerCase() === "sea";
    const rawDest = (qInput as Record<string, unknown>).destCharges;
    if (
      !isStaff &&
      isSeaRfq &&
      (rawDest === undefined || rawDest === null || String(rawDest).trim() === "")
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Discharge cost is required for sea freight offers (enter 0 if none)."
      );
    }

    const freightRate = Number(qInput.freightRate) || 0;
    const originCharges = Number(qInput.originCharges) || 0;
    const destCharges = Number(qInput.destCharges) || 0;
    const freightCurrency = String(qInput.currency || "USD").toUpperCase();
    const dischargeByCur = qInput.dischargeTotalsByCurrency as
      | Record<string, number>
      | undefined;
    const hasCrossCurrencyDischarge =
      Boolean(dischargeByCur) &&
      Object.entries(dischargeByCur || {}).some(
        ([cur, amt]) => cur.toUpperCase() !== freightCurrency && Number(amt) > 0
      );
    const sameCurrencyTotal = hasCrossCurrencyDischarge
      ? freightRate + originCharges
      : freightRate + originCharges + destCharges;

    stampedQuote = stripUndefined({
      id: quoteId,
      providerId: effectiveProviderId,
      providerCompany: effectiveCompany,
      providerName: caller.displayName,
      freightRate,
      originCharges,
      destCharges,
      totalPrice: Number(qInput.totalPrice) || sameCurrencyTotal,
      currency: freightCurrency,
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
    const nextStage =
      rfqData.stage === "approved" ||
      rfqData.stage === "in_progress" ||
      rfqData.stage === "quotation" ||
      rfqData.status === "offers_sent"
        ? rfqData.stage === "offer" && rfqData.status === "offers_sent"
          ? "quotation"
          : rfqData.stage
        : "offer";
    tx.update(rfqRef, {
      stage: nextStage,
      status:
        rfqData.status === "offers_sent" ||
        rfqData.status === "selected" ||
        rfqData.status === "awarded" ||
        rfqData.status === "in_progress"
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
}

/**
 * 3. Provider withdraws their own quote from `/rfqs/{rfqId}/quotes/{quoteId}`.
 */
export async function withdrawProviderQuote(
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
    const fc = rfqData.finalCall as Record<string, unknown> | undefined;
    const fcEnds = (fc?.endsAt || fc?.finalCallEndsAt) as string | undefined;
    const lockedStages = new Set(["quotation", "approved", "in_progress", "history"]);
    const lockedStatuses = new Set([
      "commercial_review",
      "offers_sent",
      "selected",
      "awarded",
      "in_progress",
      "completed",
      "cancelled",
    ]);
    if (
      !isStaff &&
      (fc?.status === "closed" ||
        (fcEnds && new Date(fcEnds).getTime() <= Date.now()) ||
        lockedStages.has(String(rfqData.stage || "")) ||
        lockedStatuses.has(String(rfqData.status || "")) ||
        existing.sentToClient === true ||
        existing.status === "selected")
    ) {
      throw new HttpsError(
        "failed-precondition",
        "Withdrawal is no longer allowed after commercial review starts or Final Call closes."
      );
    }

    // Spec Section 21: Keep client's frozen quotation snapshot untouched when sent.
    const preserveClientSnapshot =
      rfqData.status === "offers_sent" || rfqData.offersSentToClient === true;
    const updatedClientQuotes = preserveClientSnapshot
      ? Array.isArray(rfqData.quotes)
        ? rfqData.quotes
        : []
      : Array.isArray(rfqData.quotes)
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
      ...(preserveClientSnapshot ? {} : { quotes: updatedClientQuotes }),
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
}

/**
 * 7. Approved Provider submits a Proactive Offer (`provider_offers`) + server Admin notification.
 */
export async function submitProactiveProviderOffer(
  caller: UserDocument,
  payload: Record<string, unknown>
): Promise<{ id: string; offerCode: string }> {
  assertApprovedProviderOrStaff(caller);
  const offerType = String(payload.offerType || "").trim().toLowerCase();
  const soNumber = String(payload.soNumber || "").trim();
  if (
    (offerType === "space_on_hand" || offerType === "cancelled_booking") &&
    !soNumber
  ) {
    throw new HttpsError(
      "invalid-argument",
      "S/O number is required for Space on Hand and Cancelled Booking offers."
    );
  }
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
}
