/**
 * @file src/services/rfq/mutations/providerOfferMutations.ts
 * @description Provider sourcing, quotes, shortlisting, awarding, Final Call,
 *              Best Available Rate, and proactive offer mutations.
 */

import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../../../config/firebase";
import {
  RfqRecord,
  RfqQuote,
  BestAvailableRateBenchmark,
  ProactiveOfferRecord,
  LifecycleStage,
  ShipmentStatus,
} from "../../../types/domain";
import {
  createNotification,
  createAdminNotification,
} from "../../notificationService";
import { demoStore } from "../demoStore";
import {
  callCloudFunction,
  isLiveSession,
  stripUndefinedDeep,
} from "./shared";

/**
 * Step: Admin / Operations matches and dispatches RFQ to selected carriers.
 */
export async function dispatchRfq(rfqId: string, providerIds: string[]): Promise<void> {
  if (!auth.currentUser) {
    demoStore.updateRfq(rfqId, (r) => ({
      ...r,
      stage: "rfq",
      status: "dispatched",
      dispatchedProviders: providerIds,
    }));
    for (const pid of providerIds) {
      void createNotification({
        recipientUid: pid,
        recipientRole: "provider",
        type: "rfq_dispatched",
        entityId: rfqId,
        title: "New RFQ invitation",
        titleAr: "دعوة طلب سعر جديد",
        body: `Freight request ${rfqId} has been matched and dispatched to you for pricing.`,
        bodyAr: `تم توجيه طلب الشحن ${rfqId} إليك لتقديم عرض السعر.`,
      });
    }
    return;
  }

  await callCloudFunction("dispatchRfqToProviders", { rfqId, providerIds });
}

/**
 * Step: Carrier submits a quote on a dispatched RFQ.
 * Executes via `submitProviderQuote` Cloud Function (writing strictly to
 * `/rfqs/{rfqId}/quotes/{quoteId}` stamped with `request.auth.uid`).
 */
export async function submitCarrierQuote(rfqId: string, quote: RfqQuote): Promise<void> {
  if (!auth.currentUser) {
    demoStore.upsertQuote(rfqId, quote);
    void createAdminNotification({
      type: "provider_quote_submitted",
      entityId: rfqId,
      title: "New provider quotation received",
      titleAr: "وصل عرض سعر جديد من مقدم خدمة",
      body: `${quote.providerCompany} submitted ${quote.currency || "USD"} ${quote.totalPrice.toLocaleString()} on ${rfqId}.`,
      bodyAr: `قدّم ${quote.providerCompany} عرضًا بقيمة ${quote.currency || "USD"} ${quote.totalPrice.toLocaleString()} على الطلب ${rfqId}.`,
    });
    return;
  }

  await callCloudFunction("submitProviderQuote", { rfqId, quote });
}

/**
 * Step: Carrier withdraws a previously submitted quote from an open RFQ.
 */
export async function withdrawCarrierQuote(rfqId: string, quoteId: string): Promise<void> {
  if (!auth.currentUser) {
    demoStore.withdrawQuote(rfqId, quoteId);
    void createAdminNotification({
      type: "provider_quote_withdrawn",
      entityId: rfqId,
      title: "Provider withdrew an offer",
      titleAr: "قام مقدم الخدمة بسحب عرض سعر",
      body: `Quote ${quoteId} was withdrawn from ${rfqId}.`,
      bodyAr: `تم سحب العرض ${quoteId} من الطلب ${rfqId}.`,
    });
    return;
  }

  await callCloudFunction("withdrawProviderQuote", { rfqId, quoteId });
}

/**
 * Step: Carrier submits a proactive offer (Space on Hand, Cancelled Booking,
 * Spot Rate, or Price List) for Admin commercial review.
 */
export async function submitProactiveOffer(
  payload: Omit<ProactiveOfferRecord, "id">
): Promise<string> {
  if (!auth.currentUser) {
    const id = demoStore.addProactiveOffer(payload);
    void createAdminNotification({
      type: "proactive_offer_submitted",
      entityId: payload.offerCode,
      title: "New proactive offer for review",
      titleAr: "عرض استباقي جديد بانتظار المراجعة",
      body: `${payload.providerCompany} submitted ${payload.offerCode}.`,
      bodyAr: `أرسل ${payload.providerCompany} العرض الاستباقي ${payload.offerCode} لمراجعة الإدارة.`,
    });
    return id;
  }

  const liveUid = auth.currentUser.uid;
  const stamped = stripUndefinedDeep({
    ...payload,
    providerId: liveUid,
    status: "pending_admin_review" as const,
  });

  const res = await callCloudFunction<Record<string, unknown>, { id: string }>(
    "submitProactiveProviderOffer",
    stamped
  );
  return res.id;
}

/**
 * Step: Carrier withdraws a proactive offer before publication.
 */
export async function withdrawProactiveOffer(offerId: string): Promise<void> {
  if (!auth.currentUser) {
    demoStore.withdrawProactiveOffer(offerId);
    return;
  }
  try {
    const ref = doc(db, "provider_offers", offerId);
    await updateDoc(ref, {
      status: "withdrawn",
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.error("[withdrawProactiveOffer error]", err);
    throw err;
  }
}

/**
 * Step: Persist Admin's freight-only commercial markup (`sellingPrice`) per quote
 * without marking up origin/discharge charges.
 */
export async function saveQuoteFreightMarkup(
  rfqId: string,
  sellingPricesByQuoteId: Record<string, number>
): Promise<void> {
  if (!auth.currentUser) {
    demoStore.updateRfq(rfqId, (r) => ({
      ...r,
      quotes: (r.quotes || []).map((q) => {
        const nextSell = sellingPricesByQuoteId[q.id];
        if (typeof nextSell !== "number" || nextSell <= 0) return q;
        return {
          ...q,
          sellingPrice: nextSell,
        };
      }),
    }));
    return;
  }

  const entries = Object.entries(sellingPricesByQuoteId).filter(
    ([, val]) => typeof val === "number" && val > 0
  );
  await Promise.allSettled(
    entries.map(([quoteId, sellingPrice]) =>
      setDoc(
        doc(db, "rfqs", rfqId, "quotes", quoteId),
        { sellingPrice, updatedAt: serverTimestamp() },
        { merge: true }
      )
    )
  );
}

/**
 * Step: Admin reviews received carrier quotes, sets commercial markup / note,
 * and sends an approved batch of offers to the client.
 * Uses an atomic Firestore transaction to avoid losing concurrent quotes.
 */
export async function sendOffersToClient(
  rfqId: string,
  selectedQuoteIds: string[],
  adminNotes: string,
  sellingPricesByQuoteId?: Record<string, number>
): Promise<void> {
  if (!auth.currentUser) {
    let clientUid = "";
    demoStore.updateRfq(rfqId, (r) => {
      clientUid = r.client;
      return {
        ...r,
        stage: "quotation",
        status: "offers_sent",
        adminNotes,
        offersSentToClient: true,
        quotes: (r.quotes || []).map((q) => {
          const override = sellingPricesByQuoteId?.[q.id];
          const nextSell =
            typeof override === "number" && override > 0
              ? override
              : q.sellingPrice;
          return {
            ...q,
            ...(typeof nextSell === "number" ? { sellingPrice: nextSell } : {}),
            sentToClient:
              q.status !== "withdrawn" && selectedQuoteIds.includes(q.id),
          };
        }),
      };
    });
    if (clientUid) {
      void createNotification({
        recipientUid: clientUid,
        recipientRole: "client",
        type: "offers_sent_to_client",
        entityId: rfqId,
        title: "Quotations ready for review",
        titleAr: "عروض الأسعار جاهزة للمراجعة",
        body: `${selectedQuoteIds.length} freight quotation(s) have been sent for ${rfqId}.`,
        bodyAr: `تم إرسال ${selectedQuoteIds.length} عروض أسعار للطلب ${rfqId}.`,
      });
    }
    return;
  }

  if (sellingPricesByQuoteId && Object.keys(sellingPricesByQuoteId).length > 0) {
    await saveQuoteFreightMarkup(rfqId, sellingPricesByQuoteId);
  }

  await callCloudFunction("sendShortlistedOffersToClient", {
    rfqId,
    selectedQuoteIds,
    adminNotes,
    sellingPrices: sellingPricesByQuoteId,
    sellingPricesByQuoteId,
  });
}

/**
 * Step: Client selects and awards one of the received quotations.
 * Executes through `selectClientOffer` Cloud Function so Clients never need
 * direct `update` permission on `/rfqs/{rfqId}`.
 */
export async function awardQuote(rfqId: string, quoteId: string): Promise<void> {
  if (!auth.currentUser) {
    const nowIso = new Date().toISOString();
    let clientUid = "";
    let clientCompanyName = "Client";
    let offerNum = 1;
    demoStore.updateRfq(rfqId, (r) => {
      clientUid = r.client;
      clientCompanyName = r.clientCompany || r.clientName || "Client";
      const winningIdx = (r.quotes || []).findIndex((q) => q.id === quoteId);
      const winning = winningIdx >= 0 ? r.quotes[winningIdx] : undefined;
      offerNum = winningIdx >= 0 ? winningIdx + 1 : 1;
      const isSea = r.mode === "sea";
      const tracking = r.tracking || {
        status: "scheduled" as const,
        atdOrEtd: winning?.validUntil || "",
        plannedEtd: winning?.validUntil || "",
        etaOrAta: "",
        ...(isSea ? { blStatus: "not_released" as const } : {}),
        updatedAt: nowIso,
      };
      const newEntries = [
        {
          id: `act-select-${Date.now()}`,
          action: "offer_selected",
          actorUid: clientUid,
          actorRole: "client",
          message: `${clientCompanyName} selected Offer ${offerNum}`,
          timestamp: nowIso,
        },
        {
          id: `act-auto-exec-${Date.now() + 1}`,
          action: "execution_started_auto",
          actorUid: "system",
          actorRole: "system",
          message: "Execution started automatically after client selection",
          timestamp: nowIso,
        },
      ];
      return {
        ...r,
        selectedQuoteId: quoteId,
        selectedQuote: winning ? { ...winning, status: "selected" } : undefined,
        stage: "in_progress",
        status: "in_progress",
        selectedAt: nowIso,
        approvedAt: nowIso,
        executionStartedAt: nowIso,
        tracking,
        activityLog: [...(r.activityLog || []), ...newEntries],
        quotes: (r.quotes || []).map((q) =>
          q.id === quoteId
            ? { ...q, status: "selected" }
            : q.status === "withdrawn"
            ? q
            : { ...q, status: "declined" }
        ),
      };
    });
    if (clientUid) {
      void createNotification({
        recipientUid: clientUid,
        recipientRole: "client",
        type: "offer_selected",
        entityId: rfqId,
        title: `Offer confirmed for ${rfqId}`,
        titleAr: `تم تأكيد العرض للطلب ${rfqId}`,
        body: "Offer selected. Execution has started.",
        bodyAr: "تم اختيار العرض. بدأ التنفيذ تلقائياً.",
      });
    }
    return;
  }

  await callCloudFunction("selectClientOffer", { rfqId, quoteId });
}

/**
 * Step: Admin adds an Internal Commercial Offer (no provider identity).
 */
export async function addInternalOffer(
  rfqId: string,
  offerData: {
    freightPrice: number;
    currency: string;
    carrierName: string;
    etd: string;
    transit: string;
    freeTime?: string;
    validity?: string;
    notes?: string;
    dischargeCost?: number;
    dischargeCurrency?: string;
  }
): Promise<void> {
  try {
    const ref = doc(db, "rfqs", rfqId);

    const newInternalQuote: RfqQuote = {
      id: `INT-${rfqId}-${Date.now()}`,
      providerId: "internal",
      providerCompany: "Internal Offer (عرض داخلي)",
      freightRate: offerData.freightPrice,
      originCharges: 0,
      destCharges: offerData.dischargeCost || 0,
      totalPrice: offerData.freightPrice + (offerData.dischargeCost || 0),
      sellingPrice: offerData.freightPrice,
      currency: offerData.currency || "USD",
      transitDays: parseInt(offerData.transit) || 14,
      routingType: "direct",
      validUntil: offerData.validity || "2026-11-30",
      rating: 5.0,
      sentToClient: false,
      status: "active",
      submittedAt: new Date().toISOString(),
    };

    if (!auth.currentUser) {
      demoStore.upsertQuote(rfqId, newInternalQuote);
      return;
    }

    await setDoc(
      doc(db, "rfqs", rfqId, "quotes", newInternalQuote.id),
      stripUndefinedDeep(newInternalQuote)
    );
    const snap = await getDoc(ref);
    const currData = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
    const keepQuotation =
      currData.status === "offers_sent" || currData.stage === "quotation";
    await updateDoc(ref, {
      stage: (keepQuotation ? "quotation" : "offer") as LifecycleStage,
      status: (keepQuotation ? "offers_sent" : "quotes_received") as ShipmentStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.error("[addInternalOffer error]", err);
    throw err;
  }
}

/**
 * Step: Admin launches or updates Provider Final Call round.
 */
export async function startFinalCall(
  rfqId: string,
  countdownMinutes: number,
  visibleFields: string[],
  note?: string
): Promise<void> {
  const endsAt = new Date(Date.now() + countdownMinutes * 60000).toISOString();
  const finalCallObj = {
    active: true,
    status: "active" as const,
    countdownMinutes,
    endsAt,
    finalCallEndsAt: endsAt,
    visibleFields,
    note: note || "",
    startedAt: new Date().toISOString(),
  };

  if (!auth.currentUser) {
    demoStore.updateRfq(rfqId, (r) => ({ ...r, finalCall: finalCallObj }));
    return;
  }

  await callCloudFunction("startProviderFinalCall", {
    rfqId,
    countdownMinutes,
    visibleFields,
    note,
  });
}

/**
 * Step: Admin shares an anonymized Best Available Rate benchmark with providers
 * who already submitted offers on an RFQ (Figma 1715:14916).
 */
export async function shareBestAvailableRate(
  rfqId: string,
  benchmark: BestAvailableRateBenchmark,
  providerIds: string[]
): Promise<void> {
  const cleanBenchmark = stripUndefinedDeep(benchmark);
  const uniqueProviders = Array.from(new Set(providerIds)).filter(
    (id) => id && id !== "internal" && id !== "blinded"
  );

  if (!auth.currentUser) {
    demoStore.updateRfq(rfqId, (r) => ({
      ...r,
      bestAvailableRate: cleanBenchmark,
    }));
    uniqueProviders.forEach((pid) => {
      void createNotification({
        recipientUid: pid,
        recipientRole: "provider",
        type: "best_rate_shared",
        entityId: rfqId,
        title: `Best available rate shared for ${rfqId}`,
        titleAr: `تمت مشاركة أفضل سعر متاح للطلب ${rfqId}`,
        body: `Benchmark: ${cleanBenchmark.currency} ${cleanBenchmark.price.toLocaleString()} (${cleanBenchmark.routing} · ${cleanBenchmark.transitTime}).`,
        bodyAr: `السعر المرجعي: ${cleanBenchmark.currency} ${cleanBenchmark.price.toLocaleString()} (${cleanBenchmark.transitTime}).`,
      });
    });
    return;
  }

  await Promise.allSettled([
    updateDoc(doc(db, "rfqs", rfqId), {
      bestAvailableRate: cleanBenchmark,
      updatedAt: serverTimestamp(),
    }),
    setDoc(
      doc(db, "providerRfqs", rfqId),
      { bestAvailableRate: cleanBenchmark, updatedAt: serverTimestamp() },
      { merge: true }
    ),
    ...uniqueProviders.map((pid) =>
      createNotification({
        recipientUid: pid,
        recipientRole: "provider",
        type: "best_rate_shared",
        entityId: rfqId,
        title: `Best available rate shared for ${rfqId}`,
        titleAr: `تمت مشاركة أفضل سعر متاح للطلب ${rfqId}`,
        body: `Benchmark: ${cleanBenchmark.currency} ${cleanBenchmark.price.toLocaleString()} (${cleanBenchmark.routing} · ${cleanBenchmark.transitTime}).`,
        bodyAr: `السعر المرجعي: ${cleanBenchmark.currency} ${cleanBenchmark.price.toLocaleString()} (${cleanBenchmark.transitTime}).`,
      })
    ),
  ]);
}


/**
 * Step: Admin reviews a Provider-initiated offer (`provider_offers/{offerId}`)
 * — Approve, Request changes, or Reject — and notifies the Provider in real time.
 */
export async function reviewProactiveOffer(
  offerId: string,
  decision: "approved" | "changes_requested" | "rejected",
  adminNote?: string
): Promise<void> {
  if (!auth.currentUser) {
    const updated = demoStore.updateProactiveOffer(offerId, (o) => ({
      ...o,
      status: decision,
      adminNote: adminNote ?? o.adminNote,
    }));
    if (updated?.providerId) {
      void createNotification({
        recipientUid: updated.providerId,
        recipientRole: "provider",
        type: `proactive_offer_${decision}`,
        entityId: offerId,
        title:
          decision === "approved"
            ? `Offer ${updated.offerCode} approved`
            : decision === "changes_requested"
            ? `Changes requested on ${updated.offerCode}`
            : `Offer ${updated.offerCode} rejected`,
        titleAr:
          decision === "approved"
            ? `تم اعتماد العرض ${updated.offerCode}`
            : decision === "changes_requested"
            ? `مطلوب تعديلات على العرض ${updated.offerCode}`
            : `تم رفض العرض ${updated.offerCode}`,
        body:
          adminNote ||
          (decision === "approved"
            ? "Your offer was approved by Admin and moved to client matching."
            : "Please review Admin feedback on your submitted offer."),
        bodyAr:
          adminNote ||
          (decision === "approved"
            ? "تم اعتماد عرضك وانتقل لمطابقة العملاء."
            : "يرجى مراجعة ملاحظات الإدارة على عرضك."),
      });
    }
    return;
  }

  const ref = doc(db, "provider_offers", offerId);
  const snap = await getDoc(ref);
  const curr = snap.exists() ? (snap.data() as ProactiveOfferRecord) : null;

  await updateDoc(ref, {
    status: decision,
    ...(adminNote !== undefined ? { adminNote } : {}),
    updatedAt: serverTimestamp(),
  });

  if (curr?.providerId) {
    await createNotification({
      recipientUid: curr.providerId,
      recipientRole: "provider",
      type: `proactive_offer_${decision}`,
      entityId: offerId,
      title:
        decision === "approved"
          ? `Offer ${curr.offerCode} approved`
          : decision === "changes_requested"
          ? `Changes requested on ${curr.offerCode}`
          : `Offer ${curr.offerCode} rejected`,
      titleAr:
        decision === "approved"
          ? `تم اعتماد العرض ${curr.offerCode}`
          : decision === "changes_requested"
          ? `مطلوب تعديلات على العرض ${curr.offerCode}`
          : `تم رفض العرض ${curr.offerCode}`,
      body:
        adminNote ||
        (decision === "approved"
          ? "Your offer was approved by Admin and moved to client matching."
          : "Please review Admin feedback on your submitted offer."),
      bodyAr:
        adminNote ||
        (decision === "approved"
          ? "تم اعتماد عرضك وانتقل لمطابقة العملاء."
          : "يرجى مراجعة ملاحظات الإدارة على عرضك."),
    });
  }
}

/**
 * Step: Admin distributes an approved Provider-initiated offer to selected Clients.
 * Writes `status: "published"` + `recipients` to `provider_offers/{offerId}`,
 * projects a Double-Blind `curatedOffers/{offerId}` document (zero provider identity),
 * and notifies all selected Clients + the Provider.
 */
export async function distributeProactiveOfferToClients(
  offer: ProactiveOfferRecord,
  recipients: Array<{
    clientId: string;
    clientCompany: string;
    clientType?: string;
    source: "suggested" | "manual";
  }>
): Promise<void> {
  // Spec Section 25: Available Price Lists are strictly internal reference only and NEVER reach clients.
  if (offer.offerType === "price_list") {
    throw new Error(
      "Available Price Lists are internal reference only and cannot be distributed to clients."
    );
  }
  const nowIso = new Date().toISOString();
  const recipientRecords = recipients.map((r) => ({
    ...r,
    response: "pending" as const,
    updatedAt: nowIso,
  }));
  const distributedClientIds = recipients.map((r) => r.clientId);

  if (!auth.currentUser) {
    demoStore.updateProactiveOffer(offer.id, (o) => ({
      ...o,
      status: "published",
      distributedClientIds,
      recipients: recipientRecords,
      distributedAt: nowIso,
    }));
    recipients.forEach((r) => {
      void createNotification({
        recipientUid: r.clientId,
        recipientRole: "client",
        type: "curated_offer_received",
        entityId: offer.id,
        title: "New freight offer curated for you",
        titleAr: "عرض شحن مميز جديد لك",
        body: `${offer.portOfLoading || offer.originCountry || "Origin"} → ${
          offer.portOfDischarge || offer.destinationCountry || "Destination"
        } is now available in Offers for you.`,
        bodyAr: `عرض شحن جديد على مسار ${
          offer.portOfLoading || offer.originCountry || ""
        } ← ${
          offer.portOfDischarge || offer.destinationCountry || ""
        } متاح الآن في عروض لك.`,
      });
    });
    return;
  }

  const firstRate = offer.rateLines?.[0];
  const numericRate =
    Number(String(firstRate?.rate || "0").replace(/[^0-9.]/g, "")) || 0;
  const currency = firstRate?.currency || "USD";

  await Promise.allSettled([
    updateDoc(doc(db, "provider_offers", offer.id), {
      status: "published",
      distributedClientIds,
      recipients: recipientRecords,
      distributedAt: nowIso,
      updatedAt: serverTimestamp(),
    }),
    setDoc(
      doc(db, "curatedOffers", offer.id),
      stripUndefinedDeep({
        id: offer.id,
        offerCode: offer.offerCode,
        offerType: offer.offerType,
        mode: offer.mode,
        shipmentType: offer.shipmentType || "FCL",
        originEn: offer.portOfLoading || offer.originCountry || "Origin",
        originAr: offer.portOfLoading || offer.originCountry || "المنشأ",
        destinationEn:
          offer.portOfDischarge || offer.destinationCountry || "Destination",
        destinationAr:
          offer.portOfDischarge || offer.destinationCountry || "الوجهة",
        priceUsd: numericRate,
        priceDisplay: `${currency} ${numericRate.toLocaleString()}`,
        priceUnitEn: firstRate?.equipment || "40' HC",
        priceUnitAr: firstRate?.equipment || "40' HC",
        validUntilIso:
          offer.validUntil ||
          new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        noteEn:
          offer.conditions ||
          "Curated freight offer verified by Spider Operations.",
        noteAr:
          offer.conditions || "عرض شحن معتمد من فريق عمليات سبايدر.",
        targetClientIds: distributedClientIds,
        status: "active",
        createdAt: nowIso,
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    ),
    ...recipients.map((r) =>
      createNotification({
        recipientUid: r.clientId,
        recipientRole: "client",
        type: "curated_offer_received",
        entityId: offer.id,
        title: "New freight offer curated for you",
        titleAr: "عرض شحن مميز جديد لك",
        body: `${offer.portOfLoading || offer.originCountry || "Origin"} → ${
          offer.portOfDischarge || offer.destinationCountry || "Destination"
        } is now available in Offers for you.`,
        bodyAr: `عرض شحن جديد على مسار ${
          offer.portOfLoading || offer.originCountry || ""
        } ← ${
          offer.portOfDischarge || offer.destinationCountry || ""
        } متاح الآن في عروض لك.`,
      })
    ),
  ]);
}
