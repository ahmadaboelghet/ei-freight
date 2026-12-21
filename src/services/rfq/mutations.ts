/**
 * @file src/services/rfq/mutations.ts
 * @description All Firestore write operations (mutations) for the EI Freight Platform:
 *              RFQ lifecycle, quotes, KYC, client limits, and master data management.
 */

import {
  collection,
  doc,
  addDoc,
  getDoc,
  setDoc,
  updateDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  increment,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "../../config/firebase";
import {
  RfqRecord,
  RfqQuote,
  RfqTracking,
  BestAvailableRateBenchmark,
  RfqVersionChange,
  RfqVersionEntry,
  RfqVersionSnapshot,
  RfqAmendment,
  AmendmentAuditEvent,
  ProactiveOfferRecord,
  LifecycleStage,
  ShipmentStatus,
  UserStatus,
  CanonicalShipmentData,
} from "../../types/domain";
import { MasterCountry, MasterLocation, DEFAULT_COUNTRIES, DEFAULT_LOCATIONS } from "../masterData";
import {
  createNotification,
  createAdminNotification,
} from "../notificationService";
import { demoStore } from "./demoStore";

/**
 * Recursively removes `undefined` keys from plain objects & arrays before
 * writing to Firestore (Firestore rejects any `undefined` field value), while
 * preserving Firestore FieldValue sentinels (e.g. `serverTimestamp()`, `increment()`).
 */
function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== "object" || v === null) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function stripUndefinedDeep<T>(value: T): T {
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
 * Returns true ONLY when the target Cloud Function endpoint is genuinely not
 * deployed yet (`not-found` or browser preflight `Failed to fetch` on missing endpoint).
 * NEVER masks explicit server-side business, validation, or permission rejections!
 */
function isCallableUnavailable(err: unknown): boolean {
  const code = String((err as { code?: string })?.code || "").toLowerCase();
  const details = (err as { details?: unknown })?.details;
  // Any structured HttpsError from a deployed Cloud Function must propagate directly
  if (
    details !== undefined ||
    code.includes("permission-denied") ||
    code.includes("unauthenticated") ||
    code.includes("invalid-argument") ||
    code.includes("failed-precondition") ||
    code.includes("already-exists") ||
    code.includes("aborted") ||
    code.includes("resource-exhausted") ||
    code.includes("cancelled")
  ) {
    return false;
  }
  const msg = String((err as { message?: string })?.message || "").toLowerCase();
  return (
    code.includes("not-found") ||
    code.includes("unavailable") ||
    code.includes("internal") ||
    code.includes("unknown") ||
    msg.includes("failed to fetch") ||
    msg.includes("network") ||
    msg.includes("cors")
  );
}

/**
 * Projects a raw RFQ into a Double-Blind `/providerRfqs/{rfqId}` document
 * omitting `client`, `clientName`, `clientCompany`, `adminNotes`, and `quotes`.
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
 * so Clients never receive `providerId` or `providerCompany` in Firestore reads.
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

// ─────────────────────────────────────────────────────────────
// MUTATIONS (CLOUD FUNCTIONS FIRST + DEMO MODE ISOLATION)
// ─────────────────────────────────────────────────────────────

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

  try {
    const fn = httpsCallable(functions, "dispatchRfqToProviders");
    await fn({ rfqId, providerIds });
    return;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[dispatchRfq callable error]", err);
      throw err;
    }
  }

  try {
    const ref = doc(db, "rfqs", rfqId);
    const snap = await getDoc(ref);
    const existingDispatched = snap.exists()
      ? ((snap.data() as RfqRecord).dispatchedProviders || [])
      : [];
    const mergedProviders = Array.from(
      new Set([...existingDispatched, ...providerIds].filter(Boolean))
    );
    await updateDoc(ref, {
      stage: "rfq" as LifecycleStage,
      status: "dispatched" as ShipmentStatus,
      dispatchedProviders: mergedProviders,
      updatedAt: serverTimestamp(),
    });
    if (snap.exists()) {
      const rfqData = {
        ...(snap.data() as RfqRecord),
        id: rfqId,
        stage: "rfq" as LifecycleStage,
        status: "dispatched" as ShipmentStatus,
        dispatchedProviders: mergedProviders,
      };
      await setDoc(doc(db, "providerRfqs", rfqId), {
        ...buildClientSideBlindProviderProjection(rfqData),
        id: rfqId,
        dispatchedProviders: mergedProviders,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.error("[dispatchRfq error]", err);
    throw err;
  }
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

  try {
    const fn = httpsCallable(functions, "submitProviderQuote");
    await fn({ rfqId, quote: stripUndefinedDeep(quote) });
    return;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[submitCarrierQuote callable error]", err);
      throw err;
    }
  }

  // Fallback ONLY if Cloud Functions have not been deployed yet
  const ref = doc(db, "rfqs", rfqId);
  const subQuoteRef = doc(db, "rfqs", rfqId, "quotes", quote.id);
  await setDoc(subQuoteRef, stripUndefinedDeep(quote));
  // Use direct updateDoc (never getDoc/tx.get) to preserve Double-Blind security:
  // providers cannot read `/rfqs/{rfqId}`, only advance stage -> "offer".
  await updateDoc(ref, {
    stage: "offer" as LifecycleStage,
    status: "quotes_received" as ShipmentStatus,
    updatedAt: serverTimestamp(),
  });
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

  try {
    const fn = httpsCallable(functions, "withdrawProviderQuote");
    await fn({ rfqId, quoteId });
    return;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[withdrawCarrierQuote callable error]", err);
      throw err;
    }
  }

  const subQuoteRef = doc(db, "rfqs", rfqId, "quotes", quoteId);
  await updateDoc(subQuoteRef, {
    status: "withdrawn",
    sentToClient: false,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Step: Awarded carrier updates shipment execution dates (ATD / ETA) & B/L release status.
 */
export async function updateShipmentTracking(
  rfqId: string,
  tracking: RfqTracking
): Promise<void> {
  if (!auth.currentUser) {
    demoStore.updateTracking(rfqId, tracking);
    return;
  }

  try {
    const fn = httpsCallable(functions, "updateProviderShipmentTracking");
    await fn({ rfqId, tracking: stripUndefinedDeep(tracking) });
    return;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[updateShipmentTracking callable error]", err);
      throw err;
    }
  }

  const ref = doc(db, "rfqs", rfqId);
  await updateDoc(ref, {
    tracking: stripUndefinedDeep({
      ...tracking,
      updatedAt: new Date().toISOString(),
    }),
    updatedAt: serverTimestamp(),
  });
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

  try {
    const fn = httpsCallable<Record<string, unknown>, { id: string }>(
      functions,
      "submitProactiveProviderOffer"
    );
    const res = await fn(stamped);
    return res.data.id;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[submitProactiveOffer callable error]", err);
      throw err;
    }
  }

  const docRef = await addDoc(collection(db, "provider_offers"), {
    ...stamped,
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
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

  try {
    const fn = httpsCallable(functions, "sendShortlistedOffersToClient");
    await fn({
      rfqId,
      selectedQuoteIds,
      adminNotes,
      sellingPrices: sellingPricesByQuoteId,
      sellingPricesByQuoteId,
    });
    return;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[sendOffersToClient callable error]", err);
      throw err;
    }
  }

  try {
    const ref = doc(db, "rfqs", rfqId);
    const subQuotesSnap = await getDocs(collection(db, "rfqs", rfqId, "quotes"));
    const subQuotes = subQuotesSnap.docs.map((d) => d.data() as RfqQuote);
    let clientUid = "";

    await runTransaction(db, async (tx) => {
      const rfqSnap = await tx.get(ref);
      if (!rfqSnap.exists()) return;
      const currentRfq = rfqSnap.data() as RfqRecord;
      clientUid = currentRfq.client;
      const sourceQuotes =
        subQuotes.length > 0 ? subQuotes : currentRfq?.quotes || [];

      const shortlisted = sourceQuotes
        .filter((q) => q.status !== "withdrawn" && selectedQuoteIds.includes(q.id))
        .map((q, idx) => {
          const override = sellingPricesByQuoteId?.[q.id];
          const withMarkup =
            typeof override === "number" && override > 0
              ? { ...q, sellingPrice: override }
              : q;
          return blindQuoteForClientRead(withMarkup, idx + 1);
        });

      tx.update(ref, {
        quotes: shortlisted,
        stage: "quotation" as LifecycleStage,
        status: "offers_sent" as ShipmentStatus,
        adminNotes,
        offersSentToClient: true,
        updatedAt: serverTimestamp(),
      });
    });

    if (clientUid) {
      await createNotification({
        recipientUid: clientUid,
        recipientRole: "client",
        type: "offers_sent_to_client",
        entityId: rfqId,
        title: "Quotations ready for review",
        titleAr: "عروض الأسعار جاهزة للمراجعة",
        body: `${selectedQuoteIds.length} freight quotation(s) are ready for ${rfqId}.`,
        bodyAr: `تم إرسال ${selectedQuoteIds.length} عروض أسعار للطلب ${rfqId}.`,
      });
    }
  } catch (err) {
    console.error("[sendOffersToClient error]", err);
    throw err;
  }
}

/**
 * Step: Client selects and awards one of the received quotations.
 * Executes through `selectClientOffer` Cloud Function so Clients never need
 * direct `update` permission on `/rfqs/{rfqId}`.
 */
export async function awardQuote(rfqId: string, quoteId: string): Promise<void> {
  if (!auth.currentUser) {
    demoStore.updateRfq(rfqId, (r) => {
      const winning = (r.quotes || []).find((q) => q.id === quoteId);
      return {
        ...r,
        selectedQuoteId: quoteId,
        selectedQuote: winning ? { ...winning, status: "selected" } : undefined,
        stage: "approved",
        status: "selected",
        quotes: (r.quotes || []).map((q) =>
          q.id === quoteId
            ? { ...q, status: "selected" }
            : q.status === "withdrawn"
            ? q
            : { ...q, status: "declined" }
        ),
      };
    });
    return;
  }

  try {
    const fn = httpsCallable(functions, "selectClientOffer");
    await fn({ rfqId, quoteId });
    return;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[awardQuote callable error]", err);
      throw err;
    }
  }

  const ref = doc(db, "rfqs", rfqId);
  await runTransaction(db, async (tx) => {
    const rfqSnap = await tx.get(ref);
    if (!rfqSnap.exists()) return;
    const currentRfq = rfqSnap.data() as RfqRecord;
    const quote = currentRfq?.quotes.find((q: RfqQuote) => q.id === quoteId);
    const updatedQuotes = (currentRfq?.quotes || []).map((q: RfqQuote) =>
      q.id === quoteId
        ? { ...q, status: "selected" as const }
        : q.status === "withdrawn"
        ? q
        : { ...q, status: "declined" as const }
    );
    tx.update(ref, {
      quotes: stripUndefinedDeep(updatedQuotes),
      selectedQuoteId: quoteId,
      selectedQuote: quote ? stripUndefinedDeep({ ...quote, status: "selected" as const }) : null,
      stage: "approved" as LifecycleStage,
      status: "selected" as ShipmentStatus,
      updatedAt: serverTimestamp(),
    });
  });

  // Mirror award status to subcollection quote & blind provider projection when running pre-deploy
  await Promise.allSettled([
    setDoc(
      doc(db, "rfqs", rfqId, "quotes", quoteId),
      { status: "selected", updatedAt: serverTimestamp() },
      { merge: true }
    ),
    setDoc(
      doc(db, "providerRfqs", rfqId),
      { stage: "approved", status: "selected", selectedQuoteId: quoteId, updatedAt: serverTimestamp() },
      { merge: true }
    ),
  ]);
}

/**
 * Step: Admin starts shipment execution and carrier coordination.
 */
export async function startExecution(
  rfqId: string,
  initTracking?: { etd?: string; eta?: string }
): Promise<void> {
  const nowIso = new Date().toISOString();
  const defaultEtd =
    initTracking?.etd ||
    new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const defaultEta =
    initTracking?.eta ||
    new Date(Date.now() + 23 * 86400000).toISOString().slice(0, 10);

  const trackingObj: RfqTracking = {
    status: "scheduled",
    atdOrEtd: defaultEtd,
    plannedEtd: defaultEtd,
    etaOrAta: defaultEta,
    blStatus: "pending",
    updatedAt: nowIso,
  };

  if (!auth.currentUser) {
    const updated = demoStore.updateRfq(rfqId, (r) => ({
      ...r,
      stage: "in_progress",
      status: "in_progress",
      tracking: r.tracking || trackingObj,
    }));
    if (updated?.client) {
      void createNotification({
        recipientUid: updated.client,
        recipientRole: "client",
        type: "shipment_execution_started",
        entityId: rfqId,
        title: "Shipment execution started",
        titleAr: "بدأ تنفيذ الشحنة",
        body: `Execution and booking coordination have started for ${rfqId}.`,
        bodyAr: `بدأ التنفيذ وتنسيق الحجز للطلب ${rfqId}.`,
      });
    }
    return;
  }
  try {
    const ref = doc(db, "rfqs", rfqId);
    const snap = await getDoc(ref);
    const curr = snap.exists() ? (snap.data() as RfqRecord) : null;
    const mergedTracking = curr?.tracking
      ? {
          ...curr.tracking,
          ...(initTracking?.etd ? { atdOrEtd: initTracking.etd } : {}),
          ...(initTracking?.eta ? { etaOrAta: initTracking.eta } : {}),
          updatedAt: nowIso,
        }
      : trackingObj;

    await updateDoc(ref, {
      stage: "in_progress" as LifecycleStage,
      status: "in_progress" as ShipmentStatus,
      tracking: stripUndefinedDeep(mergedTracking),
      updatedAt: serverTimestamp(),
    });
    await setDoc(
      doc(db, "providerRfqs", rfqId),
      {
        stage: "in_progress",
        status: "in_progress",
        tracking: stripUndefinedDeep(mergedTracking),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    if (curr?.client) {
      await createNotification({
        recipientUid: curr.client,
        recipientRole: "client",
        type: "shipment_execution_started",
        entityId: rfqId,
        title: "Shipment execution started",
        titleAr: "بدأ تنفيذ الشحنة",
        body: `Execution and carrier coordination have started for ${rfqId}.`,
        bodyAr: `بدأ تنفيذ الشحنة والتنسيق للطلب ${rfqId}.`,
      });
    }
  } catch (err) {
    console.error("[startExecution error]", err);
    throw err;
  }
}

/**
 * Step: Admin updates live shipment ETD/ETA/status or B/L release status and notifies Client.
 */
export async function updateAdminShipmentTracking(
  rfqId: string,
  patch: Partial<RfqTracking>
): Promise<void> {
  const nowIso = new Date().toISOString();

  if (!auth.currentUser) {
    let clientUid = "";
    demoStore.updateRfq(rfqId, (r) => {
      clientUid = r.client;
      const base: RfqTracking = r.tracking || {
        status: "scheduled",
        atdOrEtd: "",
        etaOrAta: "",
        blStatus: "not_released",
      };
      const resolvedBlStatus = patch.blStatus ?? base.blStatus ?? "not_released";
      const clearBlDate =
        resolvedBlStatus === "not_released" || resolvedBlStatus === "pending";
      return {
        ...r,
        tracking: {
          ...base,
          ...patch,
          blStatus: resolvedBlStatus,
          ...(clearBlDate
            ? { blDate: "" }
            : patch.blStatus === "released" && !patch.blDate && !base.blDate
            ? { blDate: nowIso.slice(0, 10) }
            : {}),
          updatedAt: nowIso,
        },
      };
    });
    if (clientUid) {
      const isBlRelease = patch.blStatus === "released";
      void createNotification({
        recipientUid: clientUid,
        recipientRole: "client",
        type: isBlRelease ? "bl_released" : "shipment_tracking_updated",
        entityId: rfqId,
        title: isBlRelease
          ? "Bill of Lading (B/L) released"
          : "Shipment schedule updated",
        titleAr: isBlRelease
          ? "تم إصدار بوليصة الشحن (B/L)"
          : "تم تحديث مواعيد الشحنة",
        body: isBlRelease
          ? `The Bill of Lading for ${rfqId} has been marked as released.`
          : `Shipment dates and status for ${rfqId} were updated by Operations.`,
        bodyAr: isBlRelease
          ? `تم إصدار بوليصة الشحن للطلب ${rfqId}.`
          : `تم تحديث مواعيد وحالة الشحنة للطلب ${rfqId}.`,
      });
    }
    return;
  }

  const ref = doc(db, "rfqs", rfqId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const curr = snap.data() as RfqRecord;
  const base: RfqTracking = curr.tracking || {
    status: "scheduled",
    atdOrEtd: "",
    etaOrAta: "",
    blStatus: "not_released",
  };
  const resolvedBlStatus = patch.blStatus ?? base.blStatus ?? "not_released";
  const clearBlDate =
    resolvedBlStatus === "not_released" || resolvedBlStatus === "pending";
  const nextTracking: RfqTracking = stripUndefinedDeep({
    ...base,
    ...patch,
    blStatus: resolvedBlStatus,
    ...(clearBlDate
      ? { blDate: "" }
      : patch.blStatus === "released" && !patch.blDate && !base.blDate
      ? { blDate: nowIso.slice(0, 10) }
      : {}),
    updatedAt: nowIso,
  });

  try {
    const fn = httpsCallable(functions, "updateProviderShipmentTracking");
    await fn({ rfqId, tracking: nextTracking });
    return;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[updateAdminShipmentTracking callable error]", err);
      throw err;
    }
  }

  await Promise.allSettled([
    updateDoc(ref, {
      tracking: nextTracking,
      updatedAt: serverTimestamp(),
    }),
    setDoc(
      doc(db, "providerRfqs", rfqId),
      { tracking: nextTracking, updatedAt: serverTimestamp() },
      { merge: true }
    ),
  ]);

  if (curr.client) {
    const isBlRelease = patch.blStatus === "released";
    await createNotification({
      recipientUid: curr.client,
      recipientRole: "client",
      type: isBlRelease ? "bl_released" : "shipment_tracking_updated",
      entityId: rfqId,
      title: isBlRelease
        ? "Bill of Lading (B/L) released"
        : "Shipment schedule updated",
      titleAr: isBlRelease
        ? "تم إصدار بوليصة الشحن (B/L)"
        : "تم تحديث مواعيد الشحنة",
      body: isBlRelease
        ? `The Bill of Lading for ${rfqId} has been marked as released.`
        : `Shipment dates and status for ${rfqId} were updated by Operations.`,
      bodyAr: isBlRelease
        ? `تم إصدار بوليصة الشحن للطلب ${rfqId}.`
        : `تم تحديث مواعيد وحالة الشحنة للطلب ${rfqId}.`,
    });
  }
}

export async function completeShipment(rfqId: string): Promise<void> {
  if (!auth.currentUser) {
    const updated = demoStore.updateRfq(rfqId, (r) => ({
      ...r,
      stage: "history",
      status: "completed",
      completedAt: new Date().toISOString(),
    }));
    if (updated?.client) {
      void createNotification({
        recipientUid: updated.client,
        recipientRole: "client",
        type: "shipment_completed",
        entityId: rfqId,
        title: "Shipment completed",
        titleAr: "اكتملت الشحنة",
        body: `Shipment ${rfqId} is complete and archived in your History.`,
        bodyAr: `اكتملت الشحنة ${rfqId} وتم نقلها إلى السجل.`,
      });
    }
    return;
  }
  try {
    const completedAt = new Date().toISOString();
    const ref = doc(db, "rfqs", rfqId);
    const snap = await getDoc(ref);
    const curr = snap.exists() ? (snap.data() as RfqRecord) : null;

    await updateDoc(ref, {
      stage: "history" as LifecycleStage,
      status: "completed" as ShipmentStatus,
      completedAt,
      updatedAt: serverTimestamp(),
    });
    await setDoc(
      doc(db, "providerRfqs", rfqId),
      { stage: "history", status: "completed", completedAt, updatedAt: serverTimestamp() },
      { merge: true }
    );
    if (curr?.client) {
      await createNotification({
        recipientUid: curr.client,
        recipientRole: "client",
        type: "shipment_completed",
        entityId: rfqId,
        title: "Shipment completed",
        titleAr: "اكتملت الشحنة",
        body: `Shipment ${rfqId} is complete and archived in your History.`,
        bodyAr: `اكتملت الشحنة ${rfqId} وتم نقلها إلى السجل.`,
      });
    }
  } catch (err) {
    console.error("[completeShipment error]", err);
    throw err;
  }
}

/**
 * Step: Admin requests clarification from Client on a submitted request,
 * or edits request parameters before/during sourcing.
 */
export async function requestClientClarification(
  rfqId: string,
  note: string
): Promise<void> {
  if (!auth.currentUser) {
    const updated = demoStore.updateRfq(rfqId, (r) => ({
      ...r,
      stage: "request",
      status: "clarification_required",
      adminNotes: note,
    }));
    if (updated?.client) {
      void createNotification({
        recipientUid: updated.client,
        recipientRole: "client",
        type: "clarification_required",
        entityId: rfqId,
        title: "Clarification needed on your request",
        titleAr: "مطلوب توضيح على طلب الشحن",
        body: note || `Operations requested clarification on ${rfqId}.`,
        bodyAr: note || `طلبت الإدارة توضيحاً على الطلب ${rfqId}.`,
      });
    }
    return;
  }

  const ref = doc(db, "rfqs", rfqId);
  const snap = await getDoc(ref);
  const curr = snap.exists() ? (snap.data() as RfqRecord) : null;
  await updateDoc(ref, {
    stage: "request" as LifecycleStage,
    status: "clarification_required" as ShipmentStatus,
    adminNotes: note,
    updatedAt: serverTimestamp(),
  });
  if (curr?.client) {
    await createNotification({
      recipientUid: curr.client,
      recipientRole: "client",
      type: "clarification_required",
      entityId: rfqId,
      title: "Clarification needed on your request",
      titleAr: "مطلوب توضيح على طلب الشحن",
      body: note || `Operations requested clarification on ${rfqId}.`,
      bodyAr: note || `طلبت الإدارة توضيحاً على الطلب ${rfqId}.`,
    });
  }
}

export async function updateRfqAdminFields(
  rfqId: string,
  patch: Partial<
    Pick<
      RfqRecord,
      | "origin"
      | "destination"
      | "incoterm"
      | "cargo"
      | "weight"
      | "ready"
      | "shipmentType"
      | "containerType"
    >
  >
): Promise<void> {
  const cleanPatch = stripUndefinedDeep(patch);
  if (!auth.currentUser) {
    demoStore.updateRfq(rfqId, (r) => ({
      ...r,
      ...cleanPatch,
      route: `${cleanPatch.origin || r.origin} ➔ ${
        cleanPatch.destination || r.destination
      }`,
      versionNumber: (r.versionNumber || 1) + 1,
    }));
    return;
  }

  const ref = doc(db, "rfqs", rfqId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const curr = snap.data() as RfqRecord;
  const nextRoute = `${cleanPatch.origin || curr.origin} ➔ ${
    cleanPatch.destination || curr.destination
  }`;
  const nextVersion = (curr.versionNumber || 1) + 1;

  await updateDoc(ref, {
    ...cleanPatch,
    route: nextRoute,
    versionNumber: nextVersion,
    updatedAt: serverTimestamp(),
  });

  if ((curr.dispatchedProviders || []).length > 0) {
    await setDoc(
      doc(db, "providerRfqs", rfqId),
      {
        ...cleanPatch,
        route: nextRoute,
        versionNumber: nextVersion,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
}

export interface PublishAdminRequestVersionInput {
  snapshot: RfqVersionSnapshot;
  previousSnapshot: RfqVersionSnapshot;
  changedFields: RfqVersionChange[];
  reason?: string;
  editedBy: string;
}

export interface PublishAdminRequestVersionResult {
  versionNumber: number;
  notifiedProviderCount: number;
  affectedOfferCount: number;
}

/**
 * Step: Admin publishes a new versioned edit of a request (Figma 4369:19098).
 * - Hard-locked from `approved` onward (`approved`, `in_progress`, `history`).
 * - Appends immutable Version 01 (if missing) + Version N entry into `versionHistory`.
 * - Updates `amendment` so Client & Provider amendment UI reflects the exact diff.
 * - Stage-aware: in `offer` / `quotation`, flags active quotes as `pending_reconfirmation`.
 * - Syncs Double-Blind projection `/providerRfqs/{rfqId}` and sends real-time notifications.
 */
export async function publishAdminRequestVersion(
  rfqId: string,
  input: PublishAdminRequestVersionInput
): Promise<PublishAdminRequestVersionResult> {
  const nowIso = new Date().toISOString();
  const formattedEn = new Date(nowIso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const formattedAr = new Date(nowIso).toLocaleString("ar-EG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const buildUpdatePayload = (curr: RfqRecord) => {
    if (["approved", "in_progress", "history"].includes(curr.stage)) {
      throw new Error(
        "Request editing is closed from Approved stage onward."
      );
    }

    const prevVersion = curr.versionNumber || 1;
    const nextVersion = prevVersion + 1;

    const existingHistory: RfqVersionEntry[] =
      curr.versionHistory && curr.versionHistory.length > 0
        ? [...curr.versionHistory]
        : [
            {
              version: 1,
              createdAt: curr.createdAt || nowIso,
              editedBy: curr.clientCompany || curr.clientName || "Client",
              role: "client",
              changedFields: [],
              snapshot: input.previousSnapshot,
            },
          ];

    const newEntry: RfqVersionEntry = {
      version: nextVersion,
      createdAt: nowIso,
      editedBy: input.editedBy,
      role: "admin",
      ...(input.reason?.trim() ? { reason: input.reason.trim() } : {}),
      changedFields: input.changedFields,
      snapshot: input.snapshot,
    };

    const nextHistory = [...existingHistory, newEntry];
    const nextRoute = `${input.snapshot.origin} ➔ ${input.snapshot.destination}`;
    const nextWeightLabel = `${input.snapshot.weightKg.toLocaleString("en-US")} kg`;

    const amendment: RfqAmendment = {
      publishedAtEn: formattedEn,
      publishedAtAr: formattedAr,
      changedFields: input.changedFields.map((c) => ({
        fieldEn: c.fieldEn,
        fieldAr: c.fieldAr,
        previousEn: c.previous,
        previousAr: c.previous,
        updatedEn: c.updated,
        updatedAr: c.updated,
        type: "modified",
      })),
    };

    // Stage-aware quote handling: keep active offers and flag pending_reconfirmation
    const isOfferOrQuotation =
      curr.stage === "offer" || curr.stage === "quotation";
    let affectedOfferCount = 0;
    const nextQuotes: RfqQuote[] = (curr.quotes || []).map((q) => {
      if (isOfferOrQuotation && q.status === "active") {
        affectedOfferCount += 1;
        return {
          ...q,
          revisionStatus: "pending_reconfirmation" as const,
          submittedAgainstVersion: q.submittedAgainstVersion ?? prevVersion,
        };
      }
      return q;
    });

    const mergedShipment: CanonicalShipmentData | undefined = curr.shipment
      ? {
          ...curr.shipment,
          common: {
            ...curr.shipment.common,
            operationType: input.snapshot.operationType,
            incoterm: input.snapshot.incoterm,
            cargo: input.snapshot.cargo,
            hsCode: input.snapshot.hsCode,
            ready: input.snapshot.ready,
            routingPreference: input.snapshot.routingPreference,
            notes: input.snapshot.clientNotes,
          },
          specific: {
            ...curr.shipment.specific,
            shipmentType: input.snapshot.shipmentType.toLowerCase() as
              | "fcl"
              | "lcl"
              | "ftl"
              | "ltl"
              | "",
            grossWeight: String(input.snapshot.weightKg),
            cargoWeight: String(input.snapshot.weightKg),
            cargoVolume:
              input.snapshot.volumeCbm !== undefined
                ? String(input.snapshot.volumeCbm)
                : curr.shipment.specific.cargoVolume,
            dangerousGoods: input.snapshot.dangerousGoods,
            refrigeratedCargo: input.snapshot.temperatureControl,
            fclServicePreference: input.snapshot.fclServicePreference,
          },
          paymentTerms: {
            ...curr.shipment.paymentTerms,
            type: input.snapshot.paymentTermsType,
          },
        }
      : undefined;

    const providerIdSet = new Set<string>(curr.dispatchedProviders || []);
    (curr.quotes || []).forEach((q) => {
      if (q.providerId) providerIdSet.add(q.providerId);
    });
    const providerIds = Array.from(providerIdSet);

    const newAuditEvents: AmendmentAuditEvent[] = [
      {
        id: `audit-${Date.now()}-1`,
        timestamp: nowIso,
        textEn: `${input.editedBy} published Version ${nextVersion < 10 ? `0${nextVersion}` : nextVersion} · ${input.changedFields.length} fields changed`,
        textAr: `نشر ${input.editedBy} الإصدار ${nextVersion < 10 ? `0${nextVersion}` : nextVersion} · تم تعديل ${input.changedFields.length} حقول`,
      },
      {
        id: `audit-${Date.now()}-2`,
        timestamp: nowIso,
        textEn:
          affectedOfferCount > 0
            ? `Client and ${providerIds.length} providers notified · ${affectedOfferCount} offers marked Pending Reconfirmation`
            : providerIds.length > 0
              ? `Client and ${providerIds.length} providers notified`
              : `Client notified of Version ${nextVersion < 10 ? `0${nextVersion}` : nextVersion}`,
        textAr:
          affectedOfferCount > 0
            ? `تم إشعار العميل و ${providerIds.length} مزودين · تعليم ${affectedOfferCount} عروض بانتظار إعادة التأكيد`
            : providerIds.length > 0
              ? `تم إشعار العميل و ${providerIds.length} مزودين`
              : `تم إشعار العميل بالإصدار ${nextVersion < 10 ? `0${nextVersion}` : nextVersion}`,
      },
    ];

    const patch: Partial<RfqRecord> = stripUndefinedDeep({
      mode: input.snapshot.mode,
      shipmentType: input.snapshot.shipmentType,
      containerType: input.snapshot.containerType,
      origin: input.snapshot.origin,
      destination: input.snapshot.destination,
      route: nextRoute,
      incoterm: input.snapshot.incoterm,
      cargo: input.snapshot.cargo,
      weightKg: input.snapshot.weightKg,
      weight: nextWeightLabel,
      volumeCbm: input.snapshot.volumeCbm,
      ready: input.snapshot.ready,
      clientNotes: input.snapshot.clientNotes,
      versionNumber: nextVersion,
      versionHistory: nextHistory,
      amendment,
      amendmentAuditTrail: [...(curr.amendmentAuditTrail || []), ...newAuditEvents],
      quotes: nextQuotes,
      ...(mergedShipment ? { shipment: mergedShipment } : {}),
    });

    return {
      patch,
      nextVersion,
      providerIds,
      affectedOfferCount,
      stage: curr.stage,
      clientUid: curr.client,
    };
  };

  if (!auth.currentUser) {
    const existing = demoStore.getRfqs().find((r) => r.id === rfqId);
    if (!existing) {
      throw new Error(`RFQ ${rfqId} not found`);
    }
    const built = buildUpdatePayload(existing);
    demoStore.updateRfq(rfqId, (r) => ({ ...r, ...built.patch }));
    return {
      versionNumber: built.nextVersion,
      notifiedProviderCount: built.providerIds.length,
      affectedOfferCount: built.affectedOfferCount,
    };
  }

  const ref = doc(db, "rfqs", rfqId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error(`RFQ ${rfqId} not found`);
  }
  const curr = snap.data() as RfqRecord;
  const built = buildUpdatePayload(curr);

  await updateDoc(ref, {
    ...built.patch,
    updatedAt: serverTimestamp(),
  });

  // Sync active quote subcollection docs so live Providers see pending_reconfirmation
  if (built.stage === "offer" || built.stage === "quotation") {
    try {
      const qSnap = await getDocs(collection(db, "rfqs", rfqId, "quotes"));
      const prevVer = curr.versionNumber || 1;
      const quoteUpdates = qSnap.docs
        .filter((d) => {
          const st = (d.data() as { status?: string }).status;
          return !st || st === "active";
        })
        .map((d) => {
          const existingVer = (d.data() as { submittedAgainstVersion?: number })
            .submittedAgainstVersion;
          return updateDoc(d.ref, {
            revisionStatus: "pending_reconfirmation",
            submittedAgainstVersion: existingVer ?? prevVer,
            updatedAt: serverTimestamp(),
          });
        });
      if (quoteUpdates.length > 0) {
        await Promise.allSettled(quoteUpdates);
      }
    } catch (err) {
      console.warn("[publishAdminRequestVersion] quote subcollection sync failed", err);
    }
  }

  // Sync Double-Blind provider projection (no client PII)
  if (built.providerIds.length > 0) {
    const providerSafePatch = stripUndefinedDeep({
      mode: built.patch.mode,
      shipmentType: built.patch.shipmentType,
      containerType: built.patch.containerType,
      origin: built.patch.origin,
      destination: built.patch.destination,
      route: built.patch.route,
      incoterm: built.patch.incoterm,
      cargo: built.patch.cargo,
      weightKg: built.patch.weightKg,
      weight: built.patch.weight,
      volumeCbm: built.patch.volumeCbm,
      ready: built.patch.ready,
      versionNumber: built.nextVersion,
      amendment: built.patch.amendment,
    });
    await setDoc(
      doc(db, "providerRfqs", rfqId),
      {
        ...providerSafePatch,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  // Real-time notifications to Client + Providers
  const vLabel = `Version 0${built.nextVersion}`;
  const vLabelAr = `الإصدار 0${built.nextVersion}`;
  const changeCount = input.changedFields.length;

  const notifyPromises: Promise<unknown>[] = [
    createAdminNotification({
      type: "rfq_amended",
      entityId: rfqId,
      title: "Request amendment published",
      titleAr: "تم نشر تعديل الطلب",
      body:
        built.affectedOfferCount > 0
          ? `${rfqId} · ${vLabel} published by Operations. ${built.affectedOfferCount} offers pending reconfirmation.`
          : `${rfqId} · ${vLabel} published by Operations (${changeCount} fields changed).`,
      bodyAr:
        built.affectedOfferCount > 0
          ? `${rfqId} · تم نشر ${vLabelAr}. ${built.affectedOfferCount} عروض بانتظار إعادة التأكيد.`
          : `${rfqId} · تم نشر ${vLabelAr} (${changeCount} حقول معدلة).`,
    }),
  ];
  if (built.clientUid) {
    notifyPromises.push(
      createNotification({
        recipientUid: built.clientUid,
        recipientRole: "client",
        type: "rfq_amended",
        entityId: rfqId,
        title: `Request updated (${vLabel})`,
        titleAr: `تم تحديث الطلب (${vLabelAr})`,
        body: `Your shipment request has been updated by the Spider team. (${rfqId} · ${changeCount} fields changed)`,
        bodyAr: `تم تحديث طلب الشحن الخاص بك بواسطة فريق Spider. (${rfqId} · ${changeCount} حقول)`,
      })
    );
  }

  built.providerIds.forEach((pid) => {
    notifyPromises.push(
      createNotification({
        recipientUid: pid,
        recipientRole: "provider",
        type: "rfq_amended",
        entityId: rfqId,
        title:
          built.affectedOfferCount > 0
            ? `Offer reconfirmation needed (${vLabel})`
            : `RFQ updated (${vLabel})`,
        titleAr:
          built.affectedOfferCount > 0
            ? `مطلوب إعادة تأكيد العرض (${vLabelAr})`
            : `تم تحديث طلب التسعير (${vLabelAr})`,
        body:
          built.affectedOfferCount > 0
            ? `${rfqId} was updated to ${vLabel} (${changeCount} fields changed). Please reconfirm or update your offer.`
            : `${rfqId} specifications were updated to ${vLabel} (${changeCount} fields changed).`,
        bodyAr:
          built.affectedOfferCount > 0
            ? `تم تحديث ${rfqId} إلى ${vLabelAr} (${changeCount} حقول). يرجى إعادة تأكيد عرضك أو تحديثه.`
            : `تم تحديث مواصفات ${rfqId} إلى ${vLabelAr} (${changeCount} حقول).`,
      })
    );
  });

  await Promise.allSettled(notifyPromises);

  return {
    versionNumber: built.nextVersion,
    notifiedProviderCount: built.providerIds.length,
    affectedOfferCount: built.affectedOfferCount,
  };
}

/**
 * Step: Operations / Admin creates an assisted RFQ on behalf of a client.
 */
export async function createAssistedRfq(rfq: Partial<RfqRecord>): Promise<string> {
  try {
    const id = rfq.id || `REQ-A-${Date.now()}`;
    const newRecord: RfqRecord = {
      id,
      client: rfq.client || "client-atlas",
      clientName: rfq.clientName || "Nour Hassan",
      clientCompany: rfq.clientCompany || "Atlas Homeware",
      mode: rfq.mode || "sea",
      shipmentType: rfq.shipmentType || "FCL",
      containerType: rfq.containerType || "40HC",
      route: rfq.route || "ميناء بورسعيد، مصر ➔ ميناء جبل علي، الإمارات",
      origin: rfq.origin || "ميناء بورسعيد، مصر",
      originCode: rfq.originCode ? rfq.originCode.toUpperCase() : "",
      destination: rfq.destination || "ميناء جبل علي، الإمارات",
      destinationCode: rfq.destinationCode ? rfq.destinationCode.toUpperCase() : "",
      cargo: rfq.cargo || "Commercial assisted cargo",
      weight: rfq.weight || "10,000 kg",
      weightKg: rfq.weightKg || 10000,
      ...(rfq.incoterm ? { incoterm: rfq.incoterm } : {}),
      ...(rfq.ready ? { ready: rfq.ready } : {}),
      ...(rfq.operation ? { operation: rfq.operation } : {}),
      ...(rfq.createdByRole ? { createdByRole: rfq.createdByRole } : {}),
      ...(rfq.createdByStaff !== undefined ? { createdByStaff: rfq.createdByStaff } : {}),
      ...(rfq.createdByName ? { createdByName: rfq.createdByName } : {}),
      ...(rfq.externalClient ? { externalClient: rfq.externalClient } : {}),
      ...(rfq.shipment ? { shipment: rfq.shipment } : {}),
      stage: "request",
      status: "admin_review",
      created: "اليوم",
      createdAt: new Date().toISOString(),
      dispatchedProviders: [],
      quotes: [],
      clientNotes: rfq.clientNotes || "",
    };

    const isRegisteredClient =
      !rfq.externalClient &&
      Boolean(rfq.client) &&
      !String(rfq.client).startsWith("ext-");

    if (!auth.currentUser) {
      demoStore.upsertRfq(newRecord);
      if (isRegisteredClient && rfq.client) {
        demoStore.updateClient(rfq.client, (c) => ({
          ...c,
          used: (c.used ?? 0) + 1,
        }));
      }
      return id;
    }

    await setDoc(doc(db, "rfqs", id), {
      ...stripUndefinedDeep(newRecord),
      updatedAt: serverTimestamp(),
    });

    if (isRegisteredClient && rfq.client) {
      await Promise.allSettled([
        setDoc(
          doc(db, "users", rfq.client),
          {
            used: increment(1),
            monthlyShipmentUsed: increment(1),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
        setDoc(
          doc(db, "clients", rfq.client),
          {
            used: increment(1),
            monthlyShipmentUsed: increment(1),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
      ]);
    }

    return id;
  } catch (err) {
    console.error("[createAssistedRfq error]", err);
    throw err;
  }
}

/**
 * Step: Admin updates KYC verification status for Client or Provider.
 * Mirrors status updates to both legacy `{clients|providers}/{id}` and real
 * Firebase Auth `/users/{id}` documents so real accounts unlock immediately.
 */
export async function updateAccountKycStatus(
  collectionName: "clients" | "providers",
  accountId: string,
  newStatus: UserStatus,
  reason?: string
): Promise<void> {
  if (!auth.currentUser) {
    demoStore.updateKycStatus(collectionName, accountId, newStatus);
    return;
  }

  const isSeededId =
    accountId.startsWith("client-") || accountId.startsWith("provider-");

  // For real Firebase Auth accounts, call `reviewAccount` Cloud Function first
  // so Custom Claims (`request.auth.token.status`), Firestore `/users/{uid}`,
  // auditLog, and server-side notification all update atomically!
  if (
    !isSeededId &&
    (newStatus === "approved" ||
      newStatus === "suspended" ||
      newStatus === "blocked")
  ) {
    try {
      const fn = httpsCallable(functions, "reviewAccount");
      await fn({
        targetUid: accountId,
        decision: newStatus,
        ...(newStatus !== "approved"
          ? { reason: reason || `Status updated to ${newStatus} by Admin.` }
          : {}),
      });
    } catch (err) {
      if (!isCallableUnavailable(err)) {
        console.warn("[updateAccountKycStatus] reviewAccount callable error, applying Firestore mirror:", err);
      }
    }
  }

  try {
    let updatedAny = false;
    const legacyRef = doc(db, collectionName, accountId);
    const legacySnap = await getDoc(legacyRef);
    if (legacySnap.exists()) {
      await updateDoc(legacyRef, {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      updatedAny = true;
    }

    const userRef = doc(db, "users", accountId);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      await updateDoc(userRef, {
        status: newStatus,
        "meta.updatedAt": serverTimestamp(),
      });
      updatedAny = true;
    }

    if (!updatedAny) {
      await setDoc(
        legacyRef,
        {
          id: accountId,
          status: newStatus,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (err) {
    console.error("[updateAccountKycStatus error]", err);
    throw err;
  }
}

/**
 * Step: Admin toggles or overrides monthly request limit & assisted limit on a client account.
 * Mirrors updates to both `/users/{clientId}` and `/clients/{clientId}` plus `demoStore`.
 */
export async function updateClientAllowance(
  clientId: string,
  patch: { limit?: number; limitEnabled?: boolean; assistedLimit?: number; used?: number }
): Promise<void> {
  if (!auth.currentUser) {
    demoStore.updateClient(clientId, (c) => ({
      ...c,
      ...(typeof patch.limit === "number" ? { limit: patch.limit } : {}),
      ...(typeof patch.limitEnabled === "boolean"
        ? { limitEnabled: patch.limitEnabled }
        : {}),
      ...(typeof patch.assistedLimit === "number"
        ? { assistedLimit: patch.assistedLimit }
        : {}),
      ...(typeof patch.used === "number" ? { used: patch.used } : {}),
    }));
    return;
  }

  const userPayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  const legacyPayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (typeof patch.limit === "number") {
    userPayload.monthlyShipmentLimit = patch.limit;
    legacyPayload.limit = patch.limit;
  }
  if (typeof patch.limitEnabled === "boolean") {
    userPayload.limitEnabled = patch.limitEnabled;
    legacyPayload.limitEnabled = patch.limitEnabled;
  }
  if (typeof patch.assistedLimit === "number") {
    userPayload.assistedLimit = patch.assistedLimit;
    legacyPayload.assistedLimit = patch.assistedLimit;
  }
  if (typeof patch.used === "number") {
    userPayload.monthlyShipmentUsed = patch.used;
    legacyPayload.used = patch.used;
  }

  const userRef = doc(db, "users", clientId);
  const legacyRef = doc(db, "clients", clientId);
  const [userSnap, legacySnap] = await Promise.all([
    getDoc(userRef).catch(() => null),
    getDoc(legacyRef).catch(() => null),
  ]);

  const ops: Promise<unknown>[] = [];
  if (userSnap?.exists()) {
    ops.push(updateDoc(userRef, userPayload));
  }
  if (legacySnap?.exists() || !userSnap?.exists()) {
    ops.push(setDoc(legacyRef, { id: clientId, ...legacyPayload }, { merge: true }));
  }
  await Promise.allSettled(ops);
}

export async function toggleClientLimit(
  clientId: string,
  limitEnabled: boolean
): Promise<void> {
  await updateClientAllowance(clientId, { limitEnabled });
}

/**
 * Step: Admin approves or rejects a Provider's pending capability change,
 * or updates Admin Geographic Limits for a Provider.
 */
export async function reviewProviderCapabilityChange(
  providerId: string,
  decision: "approve" | "reject"
): Promise<void> {
  if (!auth.currentUser) {
    demoStore.updateProvider(providerId, (p) => ({
      ...p,
      capabilitiesPendingApproval: false,
    }));
    return;
  }

  const payload = {
    capabilitiesPendingApproval: false,
    updatedAt: serverTimestamp(),
  };

  await Promise.allSettled([
    setDoc(doc(db, "users", providerId), payload, { merge: true }),
    setDoc(doc(db, "providers", providerId), payload, { merge: true }),
    createNotification({
      recipientUid: providerId,
      recipientRole: "provider",
      type:
        decision === "approve"
          ? "capability_change_approved"
          : "capability_change_rejected",
      entityId: providerId,
      title:
        decision === "approve"
          ? "Capability update approved"
          : "Capability update not approved",
      titleAr:
        decision === "approve"
          ? "تم اعتماد تحديث القدرات"
          : "تم رفض تحديث القدرات",
      body:
        decision === "approve"
          ? "Your updated shipping scope and service capabilities are now active for RFQ matching."
          : "Operations kept your previously approved capability profile active.",
      bodyAr:
        decision === "approve"
          ? "أصبحت قدرات ونطاق الشحن المحدثة مفعلة الآن لمطابقة الطلبات."
          : "أبقت الإدارة على ملف القدرات المعتمد سابقاً.",
    }),
  ]);
}

export async function updateProviderGeographicLimits(
  providerId: string,
  limitedCountries: string[]
): Promise<void> {
  if (!auth.currentUser) {
    demoStore.updateProvider(providerId, (p) => ({
      ...p,
      adminLimitedCountries: limitedCountries,
    }));
    return;
  }

  const payload = {
    adminLimitedCountries: limitedCountries,
    ...(limitedCountries.length > 0
      ? { operatingCountries: limitedCountries }
      : {}),
    updatedAt: serverTimestamp(),
  };

  await Promise.allSettled([
    setDoc(doc(db, "users", providerId), payload, { merge: true }),
    setDoc(doc(db, "providers", providerId), payload, { merge: true }),
  ]);
}

export async function requestAccountMoreInfo(
  role: "client" | "provider",
  accountId: string,
  message: string
): Promise<void> {
  await createNotification({
    recipientUid: accountId,
    recipientRole: role,
    type: "kyc_more_info_requested",
    entityId: accountId,
    title: "Additional registration information needed",
    titleAr: "مطلوب معلومات إضافية لتفعيل الحساب",
    body:
      message ||
      "Please review your company profile and upload the required verification documents.",
    bodyAr:
      message ||
      "يرجى مراجعة ملف الشركة ورفع مستندات التحقق المطلوبة.",
  });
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
    await updateDoc(ref, {
      stage: "offer" as LifecycleStage,
      status: "quotes_received" as ShipmentStatus,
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

  try {
    const fn = httpsCallable(functions, "startProviderFinalCall");
    await fn({ rfqId, countdownMinutes, visibleFields, note });
    return;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[startFinalCall callable error]", err);
      throw err;
    }
  }

  try {
    const ref = doc(db, "rfqs", rfqId);
    await updateDoc(ref, {
      finalCall: finalCallObj,
      updatedAt: serverTimestamp(),
    });
    await setDoc(
      doc(db, "providerRfqs", rfqId),
      { finalCall: finalCallObj, updatedAt: serverTimestamp() },
      { merge: true }
    );
    // Notify all invited/quoting providers in real time
    const rfqSnap = await getDoc(ref);
    if (rfqSnap.exists()) {
      const curr = rfqSnap.data() as RfqRecord;
      const targetProviderIds = Array.from(
        new Set([
          ...(curr.dispatchedProviders || []),
          ...(curr.quotes || []).map((q) => q.providerId).filter(Boolean),
        ])
      ).filter((id) => id !== "internal" && id !== "blinded");
      await Promise.allSettled(
        targetProviderIds.map((pid) =>
          createNotification({
            recipientUid: pid,
            recipientRole: "provider",
            type: "final_call_started",
            entityId: rfqId,
            title: `Final Call started for ${rfqId}`,
            titleAr: `بدأ النداء الأخير للطلب ${rfqId}`,
            body:
              note ||
              `Final Call round is open for ${countdownMinutes} minutes. Submit or revise your best rate before time expires.`,
            bodyAr:
              note ||
              `جولة النداء الأخير مفتوحة لمدة ${countdownMinutes} دقيقة. يمكنك تحديث سعرك قبل انتهاء الوقت.`,
          })
        )
      );
    }
  } catch (err) {
    console.error("[startFinalCall error]", err);
    throw err;
  }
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
 * Add a new Master Country
 */
export async function addMasterCountry(country: MasterCountry): Promise<void> {
  const ref = doc(db, "countries", country.id.toUpperCase());
  await setDoc(ref, {
    ...country,
    id: country.id.toUpperCase(),
    active: true,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Add a new Master Location
 */
export async function addMasterLocation(loc: MasterLocation): Promise<void> {
  const ref = doc(db, "locations", loc.id);
  await setDoc(ref, {
    ...loc,
    active: true,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Update an existing Master Location
 */
export async function updateMasterLocation(loc: MasterLocation): Promise<void> {
  const ref = doc(db, "locations", loc.id);
  await updateDoc(ref, {
    nameEn: loc.nameEn,
    nameAr: loc.nameAr,
    countryId: loc.countryId,
    type: loc.type,
    code: loc.code || "",
    updatedAt: serverTimestamp(),
  });
}

/**
 * Toggle Master Location active/inactive state
 */
export async function toggleMasterLocation(id: string, currentActive: boolean): Promise<void> {
  const ref = doc(db, "locations", id);
  await updateDoc(ref, {
    active: !currentActive,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Reset monthly usage counter for all clients to 0
 */
export async function resetAllClientLimits(): Promise<void> {
  try {
    const clientsSnap = await getDocs(collection(db, "clients"));
    for (const d of clientsSnap.docs) {
      await updateDoc(doc(db, "clients", d.id), {
        used: 0,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.error("[resetAllClientLimits error]", err);
    throw err;
  }
}

/**
 * Reset monthly usage counter for a single client to 0
 */
export async function resetClientLimit(clientId: string): Promise<void> {
  await updateClientAllowance(clientId, { used: 0 });
}

/**
 * Step: Client submits a new RFQ from the Business Client Request Form.
 * Persists canonical shipment data along with top-level compatibility fields.
 */
export async function createClientRfq(
  shipment: CanonicalShipmentData,
  user: {
    uid?: string;
    id?: string;
    name?: string | null;
    displayName?: string | null;
    company?: string | null;
    companyName?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null,
  copiedFrom?: string | null,
  clientShipmentCode?: string
): Promise<string> {
  try {
    // Generate new RFQ ID
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const newId = `REQ-P-${Date.now().toString().slice(-4)}-${randomSuffix}`;

    // Resolve Origin & Destination labels (supports Master IDs, global UN/LOCODE/IATA labels & custom addresses)
    let originLabel = "";
    let originCode = "";
    let destinationLabel = "";
    let destinationCode = "";

    const locMap = new Map<string, MasterLocation>(DEFAULT_LOCATIONS.map((l) => [l.id, l]));
    const countryMap = new Map<string, MasterCountry>(DEFAULT_COUNTRIES.map((c) => [c.id, c]));

    const firstLeg = shipment.legs && shipment.legs.length > 0 ? shipment.legs[0] : undefined;
    const mode = firstLeg?.mode || "sea";
    const opType = shipment.common.operationType || "import";

    if (firstLeg?.originLocationId && firstLeg?.destinationLocationId) {
      originCode = firstLeg.originCountryId || shipment.common.incotermCountryId || "";
      destinationCode = firstLeg.destinationCountryId || shipment.common.destinationCountryId || "";
      const origMaster = locMap.get(firstLeg.originLocationId);
      const destMaster = locMap.get(firstLeg.destinationLocationId);
      originLabel = origMaster ? `${origMaster.nameEn}` : firstLeg.originLocationId;
      destinationLabel = destMaster ? `${destMaster.nameEn}` : firstLeg.destinationLocationId;
    } else if (opType === "import") {
      originCode = shipment.common.incotermCountryId || "";
      const origCountry = countryMap.get(originCode);
      const origLoc = shipment.common.incotermLocationId ? locMap.get(shipment.common.incotermLocationId) : undefined;
      originLabel = origLoc
        ? `${origLoc.nameEn}`
        : shipment.common.incotermLocationId || origCountry?.nameEn || shipment.common.incotermAddress || "Origin";

      destinationCode = shipment.common.destinationCountryId || shipment.common.operatingCountryId || "EG";
      const destLoc = shipment.common.destinationLocationId ? locMap.get(shipment.common.destinationLocationId) : undefined;
      if (destLoc) {
        destinationLabel = destLoc.nameEn;
      } else if (shipment.common.destinationLocationId) {
        destinationLabel = shipment.common.destinationLocationId;
      } else if (shipment.common.acceptableDestinationLocationIds?.length > 0) {
        destinationLabel = shipment.common.acceptableDestinationLocationIds
          .map((id) => locMap.get(id)?.nameEn || id)
          .join(", ");
      } else {
        destinationLabel = countryMap.get(destinationCode)?.nameEn || destinationCode;
      }
    } else {
      originCode = shipment.common.operatingCountryId || "EG";
      if (shipment.common.incotermLocationId) {
        originLabel = locMap.get(shipment.common.incotermLocationId)?.nameEn || shipment.common.incotermLocationId;
      } else if (shipment.common.acceptableDepartureLocationIds && shipment.common.acceptableDepartureLocationIds.length > 0) {
        originLabel = shipment.common.acceptableDepartureLocationIds
          .map((id) => locMap.get(id)?.nameEn || id)
          .join(", ");
      } else {
        originLabel = shipment.common.exportDepartureAddress || countryMap.get(originCode)?.nameEn || originCode;
      }

      destinationCode = shipment.common.destinationCountryId || "";
      const destCountry = countryMap.get(destinationCode);
      const destLoc = shipment.common.destinationLocationId ? locMap.get(shipment.common.destinationLocationId) : undefined;
      destinationLabel = destLoc
        ? destLoc.nameEn
        : shipment.common.destinationLocationId || destCountry?.nameEn || shipment.common.destinationAddress || "Destination";
    }

    // Calculate weight & container summary
    let weightKg = 0;
    if (shipment.specific.cargoWeight) {
      weightKg = parseFloat(shipment.specific.cargoWeight) || 0;
    } else if (shipment.specific.grossWeight) {
      weightKg = parseFloat(shipment.specific.grossWeight) || 0;
    } else if (shipment.specific.containers && shipment.specific.containers.length > 0) {
      weightKg = shipment.specific.containers.reduce((acc, c) => acc + (Number(c.quantity) || 1) * 10000, 0);
    }

    const containerSummary =
      shipment.specific.containers && shipment.specific.containers.length > 0
        ? shipment.specific.containers
            .map((c) => `${c.quantity || 1} × ${c.type}`)
            .join(" + ")
        : undefined;

    const weightFormatted = weightKg > 0 ? `${weightKg.toLocaleString()} kg` : "";
    const route = `${originLabel} ➔ ${destinationLabel}`;

    const clientId = user?.uid || user?.id || "client-atlas";
    const clientName = user?.name || user?.displayName || "Client";
    const clientCompany = user?.company || user?.companyName || clientName;

    const rfqRecord: RfqRecord = {
      id: newId,
      requestId: clientShipmentCode || newId,
      client: clientId,
      clientName,
      clientCompany,
      mode,
      shipmentType: shipment.specific.shipmentType || (mode === "sea" ? "fcl" : mode === "road" ? "ftl" : "air"),
      containerType: containerSummary,
      origin: originLabel,
      originCode,
      destination: destinationLabel,
      destinationCode,
      route,
      cargo: shipment.common.cargo || "General cargo",
      weight: weightFormatted,
      weightKg,
      volumeCbm: shipment.specific.cargoVolume ? parseFloat(shipment.specific.cargoVolume) : undefined,
      ready: shipment.common.ready || undefined,
      incoterm: shipment.common.incoterm || undefined,
      stage: "request",
      status: "admin_review",
      statusLabelEn: "Admin Review",
      statusLabelAr: "مراجعة الإدارة",
      created: "Today",
      createdAt: new Date().toISOString(),
      dispatchedProviders: [],
      quotes: [],
      clientNotes: shipment.common.notes || "",
      copiedFrom: copiedFrom || null,
      shipment,
    };

    if (!auth.currentUser) {
      demoStore.upsertRfq(rfqRecord);
      void createAdminNotification({
        type: "client_rfq_submitted",
        entityId: newId,
        title: "New freight request submitted",
        titleAr: "تم تقديم طلب شحن جديد",
        body: `${clientCompany} submitted ${newId} (${originLabel} → ${destinationLabel}).`,
        bodyAr: `قدّم ${clientCompany} الطلب ${newId} (${originLabel} → ${destinationLabel}).`,
      });
      return newId;
    }

    const ref = doc(db, "rfqs", newId);
    await setDoc(ref, {
      ...stripUndefinedDeep(rfqRecord),
      createdAtServer: serverTimestamp(),
      updatedAtServer: serverTimestamp(),
    });

    // Mirror monthly usage increment on both /users/{uid} (real Firebase accounts) and /clients/{uid} (legacy/demo)
    try {
      const userDocRef = doc(db, "users", clientId);
      const userSnap = await getDoc(userDocRef);
      if (userSnap.exists()) {
        await updateDoc(userDocRef, {
          monthlyShipmentUsed: increment(1),
          "meta.updatedAt": serverTimestamp(),
        });
      }
    } catch {
      // Ignore if rules/demo prevent updating user doc directly
    }

    try {
      const clientDocRef = doc(db, "clients", clientId);
      const snap = await getDoc(clientDocRef);
      if (snap.exists()) {
        await updateDoc(clientDocRef, {
          used: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Ignore if clients collection is not configured for this client
    }

    return newId;
  } catch (err) {
    console.error("[createClientRfq error]", err);
    throw err;
  }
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

export type OperationsAmendmentDecision =
  | "approve_editing"
  | "reject_request"
  | "return_for_correction"
  | "reject_amendment"
  | "approve_publish";

export async function processClientAmendmentDecision(
  rfqId: string,
  decision: OperationsAmendmentDecision,
  options: {
    actorName: string;
    note?: string;
  }
): Promise<void> {
  const nowIso = new Date().toISOString();
  const formattedNow = new Date(nowIso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const buildUpdate = (curr: RfqRecord): Partial<RfqRecord> => {
    const req = curr.amendmentRequest;
    const prevVersion = curr.versionNumber || 1;
    const nextVersion = prevVersion + 1;
    const trail = [...(curr.amendmentAuditTrail || [])];

    const addAudit = (eventEn: string, eventAr: string) => {
      trail.unshift({
        id: `aud-${Date.now()}`,
        timestamp: nowIso,
        textEn: `${formattedNow} · ${eventEn} (${options.actorName})`,
        textAr: `${formattedNow} · ${eventAr} (${options.actorName})`,
      });
    };

    if (decision === "approve_editing") {
      addAudit(
        "Editing authorized for client amendment request",
        "تمت الموافقة على فتح التعديل لطلب تعديل العميل"
      );
      return {
        amendmentRequest: {
          ...(req || {
            reason: "",
            submittedAt: nowIso,
          }),
          status: "editing_approved",
          authorizedBy: options.actorName,
          authorizedAt: nowIso,
        },
        amendmentAuditTrail: trail,
      };
    }

    if (decision === "reject_request" || decision === "reject_amendment") {
      addAudit(
        `${
          decision === "reject_request"
            ? "Amendment request rejected"
            : "Proposed amendment rejected"
        }${options.note ? `: ${options.note}` : ""}`,
        `${
          decision === "reject_request"
            ? "تم رفض طلب التعديل"
            : "تم رفض التعديلات المقترحة"
        }${options.note ? `: ${options.note}` : ""}`
      );
      return {
        amendmentRequest: {
          ...(req || {
            reason: "",
            submittedAt: nowIso,
          }),
          status: "rejected",
          reviewedBy: options.actorName,
          reviewedAt: nowIso,
          rejectionReason: options.note || "",
        },
        amendmentAuditTrail: trail,
      };
    }

    if (decision === "return_for_correction") {
      addAudit(
        `Returned to client for correction${
          options.note ? `: ${options.note}` : ""
        }`,
        `أعيد للعميل للتصحيح${options.note ? `: ${options.note}` : ""}`
      );
      return {
        amendmentRequest: {
          ...(req || {
            reason: "",
            submittedAt: nowIso,
          }),
          status: "returned_for_correction",
          reviewedBy: options.actorName,
          reviewedAt: nowIso,
          correctionFeedback: options.note || "",
        },
        amendmentAuditTrail: trail,
      };
    }

    // approve_publish
    const changes = req?.proposedChanges || [];
    const updatedQuotes = (curr.quotes || []).map((q) =>
      q.status === "active"
        ? {
            ...q,
            revisionStatus: "pending_reconfirmation" as const,
            submittedAgainstVersion: q.submittedAgainstVersion || prevVersion,
          }
        : q
    );

    addAudit(
      `Version ${String(nextVersion).padStart(
        2,
        "0"
      )} approved and published; client and ${updatedQuotes.length} providers notified`,
      `تم اعتماد ونشر الإصدار ${String(nextVersion).padStart(
        2,
        "0"
      )} وإشعار العميل و${updatedQuotes.length} مزودي خدمة`
    );

    const newVersionEntry = {
      version: nextVersion,
      createdAt: nowIso,
      editedBy: `${options.actorName} (Operations)`,
      role: "admin" as const,
      reason: req?.reason || "",
      changedFields: changes.map((c, idx) => ({
        fieldKey: `field_${idx}`,
        fieldEn: c.fieldEn,
        fieldAr: c.fieldAr,
        previous: c.previousEn,
        updated: c.updatedEn,
      })),
      snapshot: {
        operationType: (curr.shipment?.common?.operationType || "import") as "import" | "export",
        mode: curr.mode,
        shipmentType: curr.shipmentType || "",
        origin: req?.proposedSnapshot?.origin || curr.origin,
        destination: req?.proposedSnapshot?.destination || curr.destination,
        incoterm: req?.proposedSnapshot?.incoterm || curr.incoterm || "",
        cargo: req?.proposedSnapshot?.cargo || curr.cargo,
        hsCode: curr.shipment?.common?.hsCode || "",
        containerType: curr.containerType || "",
        weightKg: curr.weightKg,
        volumeCbm: curr.volumeCbm,
        ready: req?.proposedSnapshot?.ready || curr.ready || "",
        dangerousGoods: curr.shipment?.specific?.dangerousGoods || "no",
        temperatureControl: curr.shipment?.specific?.refrigeratedCargo || "no",
        routingPreference: curr.shipment?.common?.routingPreference || "both",
        fclServicePreference: curr.shipment?.specific?.fclServicePreference || "both",
        paymentTermsType: curr.shipment?.paymentTerms?.type || "cash",
        clientNotes: curr.clientNotes || "",
      },
    };

    return {
      ...(req?.proposedSnapshot || {}),
      versionNumber: nextVersion,
      versionHistory: [newVersionEntry, ...(curr.versionHistory || [])],
      amendment: {
        publishedAtEn: formattedNow,
        publishedAtAr: formattedNow,
        changedFields: changes.map((c) => ({
          ...c,
          type: c.type === "removed" ? "modified" : c.type,
        })),
      },
      amendmentRequest: {
        ...(req || {
          reason: "",
          submittedAt: nowIso,
        }),
        status: "published",
        proposedVersion: nextVersion,
        reviewedBy: options.actorName,
        reviewedAt: nowIso,
      },
      quotes: updatedQuotes,
      amendmentAuditTrail: trail,
    };
  };

  if (!auth.currentUser) {
    let targetRfq: RfqRecord | undefined;
    demoStore.updateRfq(rfqId, (curr) => {
      targetRfq = { ...curr, ...buildUpdate(curr) };
      return targetRfq;
    });
    if (targetRfq) {
      const r = targetRfq as RfqRecord;
      const clientUid = r.client;
      if (clientUid) {
        const titleMap: Record<OperationsAmendmentDecision, [string, string]> = {
          approve_editing: ["Amendment editing approved", "تمت الموافقة على تعديل الطلب"],
          reject_request: ["Amendment request rejected", "تم رفض طلب التعديل"],
          return_for_correction: ["Amendment returned for correction", "أعيد التعديل للتصحيح"],
          reject_amendment: ["Proposed amendment rejected", "تم رفض التعديلات المقترحة"],
          approve_publish: [
            `Request updated (Version ${String(r.versionNumber || 2).padStart(2, "0")})`,
            `تم تحديث الطلب (الإصدار ${String(r.versionNumber || 2).padStart(2, "0")})`,
          ],
        };
        const [title, titleAr] = titleMap[decision];
        void createNotification({
          recipientUid: clientUid,
          recipientRole: "client",
          type: "rfq_amended",
          entityId: rfqId,
          title,
          titleAr,
          body:
            decision === "approve_publish"
              ? `Your shipment request amendment has been approved and published by the Spider team. (${rfqId})`
              : decision === "approve_editing"
              ? `You can now edit your shipment request ${rfqId} and submit your proposed changes.`
              : `${rfqId}: ${options.note || title}`,
          bodyAr:
            decision === "approve_publish"
              ? `تم اعتماد ونشر تعديل طلب الشحن الخاص بك بواسطة فريق Spider. (${rfqId})`
              : decision === "approve_editing"
              ? `يمكنك الآن تعديل طلب الشحن ${rfqId} وإرسال التعديلات المقترحة.`
              : `${rfqId}: ${options.note || titleAr}`,
        });
      }
      if (decision === "approve_publish") {
        (r.dispatchedProviders || []).forEach((pid) => {
          void createNotification({
            recipientUid: pid,
            recipientRole: "provider",
            type: "rfq_amended",
            entityId: rfqId,
            title: `Offer reconfirmation needed (Version ${String(r.versionNumber || 2).padStart(2, "0")})`,
            titleAr: `مطلوب إعادة تأكيد العرض (الإصدار ${String(r.versionNumber || 2).padStart(2, "0")})`,
            body: `${rfqId} has been updated. Please reconfirm or update your offer.`,
            bodyAr: `تم تحديث ${rfqId}. يرجى إعادة تأكيد عرضك أو تحديثه.`,
          });
        });
      }
    }
    return;
  }

  try {
    const fn = httpsCallable(functions, "reviewClientAmendment");
    await fn({ rfqId, decision, note: options.note });
    return;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[processClientAmendmentDecision callable error]", err);
      throw err;
    }
  }

  const ref = doc(db, "rfqs", rfqId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const curr = snap.data() as RfqRecord;
  const patch = stripUndefinedDeep(buildUpdate(curr));
  await updateDoc(ref, {
    ...patch,
    updatedAt: serverTimestamp(),
  });

  if (decision === "approve_publish") {
    // Sync Double-Blind provider projection (zero client PII)
    if ((curr.dispatchedProviders || []).length > 0) {
      const providerSafePatch = stripUndefinedDeep({
        origin: patch.origin ?? curr.origin,
        destination: patch.destination ?? curr.destination,
        route: patch.route ?? curr.route,
        incoterm: patch.incoterm ?? curr.incoterm,
        cargo: patch.cargo ?? curr.cargo,
        weight: patch.weight ?? curr.weight,
        weightKg: patch.weightKg ?? curr.weightKg,
        volumeCbm: patch.volumeCbm ?? curr.volumeCbm,
        ready: patch.ready ?? curr.ready,
        versionNumber: patch.versionNumber,
        amendment: patch.amendment,
      });
      await setDoc(
        doc(db, "providerRfqs", rfqId),
        { ...providerSafePatch, updatedAt: serverTimestamp() },
        { merge: true }
      );
    }

    // Sync active quotes subcollection docs so live Providers see pending_reconfirmation
    try {
      const qSnap = await getDocs(collection(db, "rfqs", rfqId, "quotes"));
      const prevVer = curr.versionNumber || 1;
      const quoteUpdates = qSnap.docs
        .filter((d) => {
          const st = (d.data() as { status?: string }).status;
          return !st || st === "active";
        })
        .map((d) => {
          const existingVer = (d.data() as { submittedAgainstVersion?: number })
            .submittedAgainstVersion;
          return updateDoc(d.ref, {
            revisionStatus: "pending_reconfirmation",
            submittedAgainstVersion: existingVer ?? prevVer,
            updatedAt: serverTimestamp(),
          });
        });
      if (quoteUpdates.length > 0) {
        await Promise.allSettled(quoteUpdates);
      }
    } catch (err) {
      console.warn("[processClientAmendmentDecision] quote subcollection sync failed", err);
    }
  }
}

export async function submitClientAmendmentRequest(
  rfqId: string,
  reason: string,
  submittedByName?: string
): Promise<void> {
  const nowIso = new Date().toISOString();
  const formattedNow = new Date(nowIso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const buildPatch = (curr: RfqRecord): Partial<RfqRecord> => {
    const trail = [...(curr.amendmentAuditTrail || [])];
    trail.unshift({
      id: `aud-${Date.now()}`,
      timestamp: nowIso,
      textEn: `${formattedNow} · Amendment requested by ${submittedByName || curr.clientName || "client"}`,
      textAr: `${formattedNow} · طلب تعديل مقدم من ${submittedByName || curr.clientName || "العميل"}`,
    });
    return {
      amendmentRequest: {
        status: "pending_authorization",
        reason: reason.trim(),
        submittedAt: nowIso,
        submittedByName: submittedByName || curr.clientName || undefined,
      },
      amendmentAuditTrail: trail,
    };
  };

  if (!auth.currentUser) {
    demoStore.updateRfq(rfqId, (curr) => ({ ...curr, ...buildPatch(curr) }));
    void createAdminNotification({
      type: "rfq_amendment_requested",
      entityId: rfqId,
      title: "Client amendment requested",
      titleAr: "طلب تعديل من العميل",
      body: `${rfqId}: ${submittedByName || "Client"} requested editing permission.`,
      bodyAr: `${rfqId}: طلب ${submittedByName || "العميل"} إذن تعديل على الطلب.`,
    });
    return;
  }

  try {
    const fn = httpsCallable(functions, "requestClientAmendment");
    await fn({ rfqId, reason: reason.trim(), submittedByName });
    return;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[submitClientAmendmentRequest callable error]", err);
      throw err;
    }
  }

  const ref = doc(db, "rfqs", rfqId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const curr = snap.data() as RfqRecord;
  await updateDoc(ref, {
    ...stripUndefinedDeep(buildPatch(curr)),
    updatedAt: serverTimestamp(),
  });
}

export async function submitClientAmendmentChanges(
  rfqId: string,
  proposedSnapshot: Partial<RfqRecord>,
  proposedChanges: Array<{
    fieldEn: string;
    fieldAr: string;
    previousEn: string;
    previousAr: string;
    updatedEn: string;
    updatedAr: string;
    type?: "modified" | "added" | "removed";
  }>
): Promise<void> {
  const nowIso = new Date().toISOString();
  const formattedNow = new Date(nowIso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const buildPatch = (curr: RfqRecord): Partial<RfqRecord> => {
    const trail = [...(curr.amendmentAuditTrail || [])];
    trail.unshift({
      id: `aud-${Date.now()}`,
      timestamp: nowIso,
      textEn: `${formattedNow} · Proposed amendment submitted for Operations review (${proposedChanges.length} fields changed)`,
      textAr: `${formattedNow} · تم إرسال التعديلات المقترحة لمراجعة العمليات (${proposedChanges.length} حقول معدّلة)`,
    });
    return {
      amendmentRequest: {
        ...(curr.amendmentRequest || { reason: "", submittedAt: nowIso }),
        status: "pending_review",
        proposedVersion: (curr.versionNumber || 1) + 1,
        proposedChanges,
        proposedSnapshot,
      },
      amendmentAuditTrail: trail,
    };
  };

  if (!auth.currentUser) {
    demoStore.updateRfq(rfqId, (curr) => ({ ...curr, ...buildPatch(curr) }));
    void createAdminNotification({
      type: "rfq_amendment_submitted",
      entityId: rfqId,
      title: "Proposed amendment submitted",
      titleAr: "تم إرسال تعديلات مقترحة",
      body: `${rfqId}: Client submitted proposed amendment (${proposedChanges.length} fields changed) for review.`,
      bodyAr: `${rfqId}: أرسل العميل تعديلات مقترحة (${proposedChanges.length} حقول) للمراجعة.`,
    });
    return;
  }

  try {
    const fn = httpsCallable(functions, "submitClientAmendment");
    await fn({
      rfqId,
      proposedSnapshot: stripUndefinedDeep(proposedSnapshot),
      proposedChanges: stripUndefinedDeep(proposedChanges),
    });
    return;
  } catch (err) {
    if (!isCallableUnavailable(err)) {
      console.error("[submitClientAmendmentChanges callable error]", err);
      throw err;
    }
  }

  const ref = doc(db, "rfqs", rfqId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const curr = snap.data() as RfqRecord;
  await updateDoc(ref, {
    ...stripUndefinedDeep(buildPatch(curr)),
    updatedAt: serverTimestamp(),
  });
}

