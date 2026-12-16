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
import { db } from "../../config/firebase";
import {
  RfqRecord,
  RfqQuote,
  RfqTracking,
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

// ─────────────────────────────────────────────────────────────
// MUTATIONS (LIVE FIRESTORE WRITE OPERATIONS)
// ─────────────────────────────────────────────────────────────

/**
 * Step: Admin / Operations matches and dispatches RFQ to selected carriers.
 */
export async function dispatchRfq(rfqId: string, providerIds: string[]): Promise<void> {
  try {
    const ref = doc(db, "rfqs", rfqId);
    await updateDoc(ref, {
      stage: "rfq" as LifecycleStage,
      status: "dispatched" as ShipmentStatus,
      dispatchedProviders: providerIds,
      updatedAt: serverTimestamp(),
    });

    // Notify every dispatched provider
    await Promise.allSettled(
      providerIds.map((pid) =>
        createNotification({
          recipientUid: pid,
          recipientRole: "provider",
          type: "rfq_dispatched",
          entityId: rfqId,
          title: "New RFQ invitation",
          titleAr: "دعوة طلب سعر جديد",
          body: `Freight request ${rfqId} has been matched and dispatched to you for pricing.`,
          bodyAr: `تم توجيه طلب الشحن ${rfqId} إليك لتقديم عرض السعر.`,
        })
      )
    );
  } catch (err) {
    console.error("[dispatchRfq error]", err);
    throw err;
  }
}

/**
 * Step: Carrier submits a quote on a dispatched RFQ.
 * Uses an atomic Firestore transaction (`runTransaction`) to prevent lost updates
 * when multiple carriers submit quotes concurrently on the same RFQ.
 */
export async function submitCarrierQuote(rfqId: string, quote: RfqQuote): Promise<void> {
  try {
    const ref = doc(db, "rfqs", rfqId);
    await runTransaction(db, async (tx) => {
      const rfqSnap = await tx.get(ref);
      if (!rfqSnap.exists()) {
        throw new Error(`RFQ ${rfqId} does not exist`);
      }
      const currentRfq = rfqSnap.data() as RfqRecord;
      const existingQuotes = currentRfq?.quotes || [];
      const updatedQuotes = [...existingQuotes.filter((q: RfqQuote) => q.id !== quote.id), quote];

      tx.update(ref, {
        quotes: stripUndefinedDeep(updatedQuotes),
        stage: "offer" as LifecycleStage,
        status: "quotes_received" as ShipmentStatus,
        updatedAt: serverTimestamp(),
      });
    });

    const isReconfirm = quote.revisionStatus === "reconfirmed";
    const isUpdated = quote.revisionStatus === "updated";
    void createAdminNotification({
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
      body: `${quote.providerCompany} submitted ${quote.currency || "USD"} ${quote.totalPrice.toLocaleString()} on ${rfqId}.`,
      bodyAr: `قدّم ${quote.providerCompany} عرضًا بقيمة ${quote.currency || "USD"} ${quote.totalPrice.toLocaleString()} على الطلب ${rfqId}.`,
    });
  } catch (err) {
    console.error("[submitCarrierQuote error]", err);
    throw err;
  }
}

/**
 * Step: Carrier withdraws a previously submitted quote from an open RFQ.
 * Uses an atomic Firestore transaction to preserve concurrent updates while
 * marking the quote status as "withdrawn".
 */
export async function withdrawCarrierQuote(rfqId: string, quoteId: string): Promise<void> {
  try {
    const ref = doc(db, "rfqs", rfqId);
    let targetQuote: RfqQuote | undefined;

    await runTransaction(db, async (tx) => {
      const rfqSnap = await tx.get(ref);
      if (!rfqSnap.exists()) return;
      const currentRfq = rfqSnap.data() as RfqRecord;
      const existingQuotes = currentRfq?.quotes || [];
      targetQuote = existingQuotes.find((q: RfqQuote) => q.id === quoteId);
      const updatedQuotes = existingQuotes.map((q: RfqQuote) =>
        q.id === quoteId
          ? { ...q, status: "withdrawn" as const, sentToClient: false }
          : q
      );

      tx.update(ref, {
        quotes: stripUndefinedDeep(updatedQuotes),
        updatedAt: serverTimestamp(),
      });
    });

    void createAdminNotification({
      type: "provider_quote_withdrawn",
      entityId: rfqId,
      title: "Provider withdrew an offer",
      titleAr: "قام مقدم الخدمة بسحب عرض سعر",
      body: `${targetQuote?.providerCompany || "A provider"} withdrew quote ${quoteId} on ${rfqId}.`,
      bodyAr: `سحب ${targetQuote?.providerCompany || "مقدم خدمة"} العرض ${quoteId} من الطلب ${rfqId}.`,
    });
  } catch (err) {
    console.error("[withdrawCarrierQuote error]", err);
    throw err;
  }
}

/**
 * Step: Awarded carrier updates shipment execution dates (ATD / ETA) & B/L release status.
 */
export async function updateShipmentTracking(
  rfqId: string,
  tracking: RfqTracking
): Promise<void> {
  try {
    const ref = doc(db, "rfqs", rfqId);
    const rfqSnap = await getDoc(ref);
    const currentRfq = rfqSnap.exists() ? (rfqSnap.data() as RfqRecord) : undefined;

    await updateDoc(ref, {
      tracking: stripUndefinedDeep({
        ...tracking,
        updatedAt: new Date().toISOString(),
      }),
      updatedAt: serverTimestamp(),
    });

    const blNoteEn =
      tracking.blStatus === "released"
        ? `B/L released${tracking.blDate ? ` (${tracking.blDate})` : ""}`
        : `Status: ${tracking.status.toUpperCase()} · ETA ${tracking.etaOrAta}`;
    const blNoteAr =
      tracking.blStatus === "released"
        ? `صدرت بوليصة الشحن${tracking.blDate ? ` (${tracking.blDate})` : ""}`
        : `الحالة: ${tracking.status === "arrived" ? "وصلت" : tracking.status === "scheduled" ? "مجدولة" : "غادرت"} · ETA ${tracking.etaOrAta}`;

    if (currentRfq?.client) {
      void createNotification({
        recipientUid: currentRfq.client,
        recipientRole: "client",
        type: "shipment_execution_update",
        entityId: rfqId,
        title: "Shipment tracking updated",
        titleAr: "تحديث تتبّع الشحنة",
        body: `${rfqId}: ${blNoteEn}.`,
        bodyAr: `${rfqId}: ${blNoteAr}.`,
      });
    }
    void createAdminNotification({
      type: "shipment_execution_update",
      entityId: rfqId,
      title: "Carrier updated shipment tracking",
      titleAr: "حدّث الناقل بيانات تتبع الشحنة",
      body: `${rfqId}: ${blNoteEn}.`,
      bodyAr: `${rfqId}: ${blNoteAr}.`,
    });
  } catch (err) {
    console.error("[updateShipmentTracking error]", err);
    throw err;
  }
}

/**
 * Step: Carrier submits a proactive offer (Space on Hand, Cancelled Booking,
 * Spot Rate, or Price List) for Admin commercial review.
 * Strips all undefined fields so Firestore accepts the document cleanly.
 */
export async function submitProactiveOffer(
  payload: Omit<ProactiveOfferRecord, "id">
): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, "provider_offers"), {
      ...stripUndefinedDeep(payload),
      updatedAt: serverTimestamp(),
    });
    void createAdminNotification({
      type: "proactive_offer_submitted",
      entityId: payload.offerCode,
      title: "New proactive offer for review",
      titleAr: "عرض استباقي جديد بانتظار المراجعة",
      body: `${payload.providerCompany} submitted ${payload.offerCode} (${payload.offerType.replace(/_/g, " ")}).`,
      bodyAr: `أرسل ${payload.providerCompany} العرض الاستباقي ${payload.offerCode} لمراجعة الإدارة.`,
    });
    return docRef.id;
  } catch (err) {
    console.error("[submitProactiveOffer error]", err);
    throw err;
  }
}

/**
 * Step: Carrier withdraws a proactive offer before publication.
 */
export async function withdrawProactiveOffer(offerId: string): Promise<void> {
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
 * Step: Admin reviews received carrier quotes, sets commercial markup / note,
 * and sends an approved batch of 1–3 offers to the client.
 * Uses an atomic Firestore transaction to avoid losing concurrent quotes.
 */
export async function sendOffersToClient(
  rfqId: string,
  selectedQuoteIds: string[],
  adminNotes: string
): Promise<void> {
  try {
    const ref = doc(db, "rfqs", rfqId);
    let currentRfq: RfqRecord | undefined;
    let existingQuotes: RfqQuote[] = [];

    await runTransaction(db, async (tx) => {
      const rfqSnap = await tx.get(ref);
      if (!rfqSnap.exists()) return;
      currentRfq = rfqSnap.data() as RfqRecord;
      existingQuotes = currentRfq?.quotes || [];

      const updatedQuotes = existingQuotes.map((q: RfqQuote) => ({
        ...q,
        sentToClient:
          q.status !== "withdrawn" && selectedQuoteIds.includes(q.id),
      }));

      tx.update(ref, {
        quotes: stripUndefinedDeep(updatedQuotes),
        stage: "quotation" as LifecycleStage,
        status: "offers_sent" as ShipmentStatus,
        adminNotes,
        offersSentToClient: true,
        updatedAt: serverTimestamp(),
      });
    });

    if (currentRfq?.client) {
      void createNotification({
        recipientUid: currentRfq.client,
        recipientRole: "client",
        type: "quotation_offers_received",
        entityId: rfqId,
        title: "New quotations ready for review",
        titleAr: "عروض أسعار جديدة جاهزة للمراجعة",
        body: `${selectedQuoteIds.length} approved quotation(s) are ready to compare for ${rfqId}.`,
        bodyAr: `تتوفر ${selectedQuoteIds.length} عروض أسعار معتمدة للمقارنة على الطلب ${rfqId}.`,
      });
    }

    const advancedProviders = Array.from(
      new Set(
        existingQuotes
          .filter((q) => selectedQuoteIds.includes(q.id) && q.providerId && q.providerId !== "internal")
          .map((q) => q.providerId)
      )
    );
    await Promise.allSettled(
      advancedProviders.map((pid) =>
        createNotification({
          recipientUid: pid,
          recipientRole: "provider",
          type: "quote_advanced",
          entityId: rfqId,
          title: "Your quote advanced to client review",
          titleAr: "تقدّم عرض السعر لمراجعة العميل",
          body: `Your quotation for ${rfqId} was shortlisted and sent to the client.`,
          bodyAr: `تم ترشيح عرضك للطلب ${rfqId} وإرساله للعميل للمراجعة.`,
        })
      )
    );
  } catch (err) {
    console.error("[sendOffersToClient error]", err);
    throw err;
  }
}

/**
 * Step: Client selects and awards one of the received quotations.
 * Atomic Firestore transaction ensures the winning quote isn't overwritten
 * or awarded twice concurrently.
 */
export async function awardQuote(rfqId: string, quoteId: string): Promise<void> {
  try {
    const ref = doc(db, "rfqs", rfqId);
    let currentRfq: RfqRecord | undefined;
    let quote: RfqQuote | undefined;

    await runTransaction(db, async (tx) => {
      const rfqSnap = await tx.get(ref);
      if (!rfqSnap.exists()) return;
      currentRfq = rfqSnap.data() as RfqRecord;
      quote = currentRfq?.quotes.find((q: RfqQuote) => q.id === quoteId);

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
        selectedQuote: quote
          ? stripUndefinedDeep({ ...quote, status: "selected" as const })
          : null,
        stage: "approved" as LifecycleStage,
        status: "selected" as ShipmentStatus,
        updatedAt: serverTimestamp(),
      });
    });

    if (quote?.providerId && quote.providerId !== "internal") {
      void createNotification({
        recipientUid: quote.providerId,
        recipientRole: "provider",
        type: "offer_selected",
        entityId: rfqId,
        title: "Your offer was selected!",
        titleAr: "تم اختيار عرضك!",
        body: `Your offer for ${rfqId} has been awarded. You can now update shipment dates and B/L status.`,
        bodyAr: `تمت ترسية الطلب ${rfqId} على عرضك. يمكنك الآن تحديث تواريخ الشحنة وحالة البوليصة.`,
      });
    }

    void createAdminNotification({
      type: "client_awarded_quote",
      entityId: rfqId,
      title: "Client awarded a quotation",
      titleAr: "قام العميل بترسية عرض سعر",
      body: `${currentRfq?.clientCompany || "Client"} awarded ${quote?.providerCompany || quoteId} on ${rfqId}.`,
      bodyAr: `اختار ${currentRfq?.clientCompany || "العميل"} عرض ${quote?.providerCompany || quoteId} للطلب ${rfqId}.`,
    });
  } catch (err) {
    console.error("[awardQuote error]", err);
    throw err;
  }
}

/**
 * Step: Admin starts shipment execution and carrier coordination.
 */
export async function startExecution(rfqId: string): Promise<void> {
  try {
    const ref = doc(db, "rfqs", rfqId);
    const rfqSnap = await getDoc(ref);
    const currentRfq = rfqSnap.exists() ? (rfqSnap.data() as RfqRecord) : undefined;

    await updateDoc(ref, {
      stage: "in_progress" as LifecycleStage,
      status: "in_progress" as ShipmentStatus,
      updatedAt: serverTimestamp(),
    });

    if (currentRfq?.client) {
      void createNotification({
        recipientUid: currentRfq.client,
        recipientRole: "client",
        type: "shipment_execution_started",
        entityId: rfqId,
        title: "Shipment execution started",
        titleAr: "بدأ تنفيذ الشحنة",
        body: `Operations have started execution for shipment ${rfqId}.`,
        bodyAr: `بدأ فريق التشغيل تنفيذ الشحنة ${rfqId}.`,
      });
    }
    if (currentRfq?.selectedQuote?.providerId && currentRfq.selectedQuote.providerId !== "internal") {
      void createNotification({
        recipientUid: currentRfq.selectedQuote.providerId,
        recipientRole: "provider",
        type: "shipment_execution_started",
        entityId: rfqId,
        title: "Shipment moved to execution",
        titleAr: "انتقلت الشحنة لمرحلة التنفيذ",
        body: `Shipment ${rfqId} is now in execution. Keep ATD/ETA and B/L status updated.`,
        bodyAr: `الشحنة ${rfqId} الآن قيد التنفيذ. يرجى تحديث تواريخ المغادرة والوصول وحالة البوليصة.`,
      });
    }
  } catch (err) {
    console.error("[startExecution error]", err);
    throw err;
  }
}

/**
 * Step: Admin completes the shipment and archives it into History.
 */
export async function completeShipment(rfqId: string): Promise<void> {
  try {
    const ref = doc(db, "rfqs", rfqId);
    const rfqSnap = await getDoc(ref);
    const currentRfq = rfqSnap.exists() ? (rfqSnap.data() as RfqRecord) : undefined;

    await updateDoc(ref, {
      stage: "history" as LifecycleStage,
      status: "completed" as ShipmentStatus,
      completedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });

    if (currentRfq?.client) {
      void createNotification({
        recipientUid: currentRfq.client,
        recipientRole: "client",
        type: "shipment_completed",
        entityId: rfqId,
        title: "Shipment completed",
        titleAr: "اكتملت الشحنة",
        body: `Shipment ${rfqId} has been marked completed and archived in your History.`,
        bodyAr: `تم إتمام الشحنة ${rfqId} وأرشفتها في سجل الشحنات.`,
      });
    }
    if (currentRfq?.selectedQuote?.providerId && currentRfq.selectedQuote.providerId !== "internal") {
      void createNotification({
        recipientUid: currentRfq.selectedQuote.providerId,
        recipientRole: "provider",
        type: "shipment_completed",
        entityId: rfqId,
        title: "Shipment completed",
        titleAr: "اكتملت الشحنة",
        body: `Shipment ${rfqId} has been completed and closed.`,
        bodyAr: `تم إتمام وإغلاق الشحنة ${rfqId} بنجاح.`,
      });
    }
  } catch (err) {
    console.error("[completeShipment error]", err);
    throw err;
  }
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
      originCode: rfq.originCode || "EG",
      destination: rfq.destination || "ميناء جبل علي، الإمارات",
      destinationCode: rfq.destinationCode || "AE",
      cargo: rfq.cargo || "Commercial assisted cargo",
      weight: rfq.weight || "10,000 kg",
      weightKg: rfq.weightKg || 10000,
      stage: "request",
      status: "admin_review",
      created: "اليوم",
      createdAt: new Date().toISOString(),
      dispatchedProviders: [],
      quotes: [],
      clientNotes: rfq.clientNotes || "",
    };

    await setDoc(doc(db, "rfqs", id), {
      ...stripUndefinedDeep(newRecord),
      updatedAt: serverTimestamp(),
    });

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
  newStatus: UserStatus
): Promise<void> {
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

    const statusEn =
      newStatus === "approved"
        ? "approved — full platform access is now active"
        : newStatus === "suspended"
        ? "temporarily suspended"
        : newStatus === "blocked"
        ? "restricted by administration"
        : `updated to ${newStatus}`;
    const statusAr =
      newStatus === "approved"
        ? "معتمد — جميع صلاحيات المنصة مفعّلة الآن"
        : newStatus === "suspended"
        ? "موقوف مؤقتًا"
        : newStatus === "blocked"
        ? "محظور من قبل الإدارة"
        : `تم تحديثها إلى ${newStatus}`;

    void createNotification({
      recipientUid: accountId,
      recipientRole: collectionName === "providers" ? "provider" : "client",
      type: "account_kyc_updated",
      title: "Account verification updated",
      titleAr: "تحديث حالة توثيق الحساب",
      body: `Your account status is now ${statusEn}.`,
      bodyAr: `أصبحت حالة حسابك الآن: ${statusAr}.`,
    });
  } catch (err) {
    console.error("[updateAccountKycStatus error]", err);
    throw err;
  }
}

/**
 * Step: Admin toggles 2-request monthly limit on a client account.
 */
export async function toggleClientLimit(clientId: string, limitEnabled: boolean): Promise<void> {
  try {
    const ref = doc(db, "clients", clientId);
    await updateDoc(ref, {
      limitEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.error("[toggleClientLimit error]", err);
    throw err;
  }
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

    await runTransaction(db, async (tx) => {
      const rfqSnap = await tx.get(ref);
      if (!rfqSnap.exists()) return;
      const currentRfq = rfqSnap.data() as RfqRecord;
      const existingQuotes = currentRfq?.quotes || [];
      const updatedQuotes = [...existingQuotes, newInternalQuote];

      tx.update(ref, {
        quotes: stripUndefinedDeep(updatedQuotes),
        stage: "offer" as LifecycleStage,
        status: "quotes_received" as ShipmentStatus,
        updatedAt: serverTimestamp(),
      });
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
  try {
    const ref = doc(db, "rfqs", rfqId);
    const rfqSnap = await getDoc(ref);
    const currentRfq = rfqSnap.exists() ? (rfqSnap.data() as RfqRecord) : undefined;
    const endsAt = new Date(Date.now() + countdownMinutes * 60000).toISOString();
    await updateDoc(ref, {
      finalCall: {
        active: true,
        status: "active",
        countdownMinutes,
        endsAt,
        finalCallEndsAt: endsAt,
        visibleFields,
        note: note || "",
        startedAt: new Date().toISOString(),
      },
      updatedAt: serverTimestamp(),
    });

    const providerTargets = Array.from(
      new Set([
        ...(currentRfq?.dispatchedProviders || []),
        ...(currentRfq?.quotes || [])
          .filter((q) => q.providerId && q.providerId !== "internal")
          .map((q) => q.providerId),
      ])
    );
    await Promise.allSettled(
      providerTargets.map((pid) =>
        createNotification({
          recipientUid: pid,
          recipientRole: "provider",
          type: "final_call_started",
          entityId: rfqId,
          title: `Final Call opened on ${rfqId}`,
          titleAr: `بدأت الجولة النهائية على ${rfqId}`,
          body: `Submit or revise your best rate within ${countdownMinutes} min before pricing locks.`,
          bodyAr: `أرسل أو عدّل أفضل عرض خلال ${countdownMinutes} دقيقة قبل إغلاق التسعير.`,
        })
      )
    );
  } catch (err) {
    console.error("[startFinalCall error]", err);
    throw err;
  }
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
  try {
    await updateDoc(doc(db, "clients", clientId), {
      used: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.error("[resetClientLimit error]", err);
    throw err;
  }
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

    const ref = doc(db, "rfqs", newId);
    await setDoc(ref, {
      ...stripUndefinedDeep(rfqRecord),
      createdAtServer: serverTimestamp(),
      updatedAtServer: serverTimestamp(),
    });

    void createAdminNotification({
      type: "client_rfq_submitted",
      entityId: newId,
      title: "New freight request submitted",
      titleAr: "تم تقديم طلب شحن جديد",
      body: `${clientCompany} submitted ${newId} (${originLabel} → ${destinationLabel}).`,
      bodyAr: `قدّم ${clientCompany} الطلب ${newId} (${originLabel} → ${destinationLabel}).`,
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

