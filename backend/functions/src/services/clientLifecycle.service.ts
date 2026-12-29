/**
 * @file clientLifecycle.service.ts
 * @description Business logic & transactional Firestore operations for the full Client Cycle:
 *              - Request Detail actions (select offer, request clarification, decline all, cancel)
 *              - Curated Offers ("Offers for you") interest / dismiss / restore
 *              - Company Documents attachment to user profile
 *              - Notifications mark-as-read
 *              Every state mutation writes an immutable auditLog record and creates relevant notifications.
 */

import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { StoredDocumentRef, UserDocument } from "../models/firestore.types";
import { writeAuditLog, writeServerNotification } from "../utils/firestore";
import {
  AttachCompanyDocumentInput,
  CancelClientRequestInput,
  DeclineAllOffersInput,
  MarkNotificationsReadInput,
  RequestOfferClarificationInput,
  RespondToCuratedOfferInput,
  SelectClientOfferInput,
} from "../validators/clientLifecycle.validator";

const db = () => getFirestore();

interface RfqQuoteDoc {
  id: string;
  amount?: number;
  price?: number;
  currency?: string;
  carrierName?: string;
  providerName?: string;
  sentToClient?: boolean;
  status?: string;
  validUntil?: string;
  etd?: string;
  eta?: string;
  transitDays?: number;
}

interface RfqDoc {
  id?: string;
  client?: string;
  clientId?: string;
  clientCompany?: string;
  mode?: string;
  stage?: string;
  status?: string;
  selectedQuoteId?: string;
  awardedQuoteId?: string;
  quotes?: RfqQuoteDoc[];
}

function assertRfqOwnership(rfq: RfqDoc, caller: UserDocument): void {
  const isStaff = caller.role === "admin" || caller.role === "staff";
  if (isStaff) return;

  const ownerId = rfq.client || rfq.clientId;
  if (ownerId && ownerId !== caller.uid) {
    throw new HttpsError(
      "permission-denied",
      "You do not have permission to modify this freight request."
    );
  }
}

/**
 * Spec Section 4 & 22: Business clients may create requests and view offers before
 * completing their company file, but CANNOT select an offer until required documents
 * (Commercial Registration, Tax Card, Signed Agreement) are present.
 */
function assertCanSelectOffer(caller: UserDocument): void {
  if (
    caller.status === "suspended" ||
    caller.status === "rejected" ||
    caller.status === "blocked"
  ) {
    throw new HttpsError(
      "permission-denied",
      "This account is not allowed to select an offer."
    );
  }

  if (caller.role !== "client") return;

  const isBusiness = caller.clientType === "business";
  if (!isBusiness) return;

  const docs = caller.documents ?? {};
  const requiredKeys: Array<"commercial_registration" | "tax_card" | "signed_agreement"> = [
    "commercial_registration",
    "tax_card",
    "signed_agreement",
  ];
  const hasExplicitDocsMap =
    caller.documents !== undefined && Object.keys(docs).length > 0;
  const missingDoc = requiredKeys.some((k) => !docs[k]);
  const flaggedIncomplete =
    (caller as unknown as { documentsComplete?: boolean }).documentsComplete === false;

  if (flaggedIncomplete || (hasExplicitDocsMap && missingDoc) || caller.status !== "approved") {
    throw new HttpsError(
      "failed-precondition",
      "Complete your company documents before selecting an offer."
    );
  }
}

function isQuoteExpired(validUntil?: string): boolean {
  if (!validUntil) return false;
  const trimmed = String(validUntil).trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return false;
  const today = new Date().toISOString().slice(0, 10);
  return trimmed.slice(0, 10) < today;
}

export const clientLifecycleService = {
  /**
   * 1. Client selects & confirms a winning offer on their RFQ.
   */
  async selectClientOffer(
    caller: UserDocument,
    input: SelectClientOfferInput
  ): Promise<{ rfqId: string; quoteId: string; status: string }> {
    assertCanSelectOffer(caller);

    const rfqRef = db().collection("rfqs").doc(input.rfqId);
    const projRef = db().collection("providerRfqs").doc(input.rfqId);
    let winningProviderId = "";
    let winningCompanyName = "";
    let winningOfferNumber = 1;
    let clientCompanyName = caller.companyName || caller.displayName || "Client";
    let rfqOwnerUid = caller.uid;

    await db().runTransaction(async (tx) => {
      const [snap, subQuotesSnap] = await Promise.all([
        tx.get(rfqRef),
        tx.get(rfqRef.collection("quotes")),
      ]);
      if (!snap.exists) {
        throw new HttpsError("not-found", `Request ${input.rfqId} not found.`);
      }

      const rfq = snap.data() as RfqDoc;
      assertRfqOwnership(rfq, caller);
      if (rfq.clientCompany) clientCompanyName = rfq.clientCompany;
      if (rfq.client || rfq.clientId) {
        rfqOwnerUid = String(rfq.client || rfq.clientId);
      }

      const blockedStatuses = new Set([
        "cancelled",
        "completed",
        "expired",
        "in_progress",
        "selected",
        "awarded",
      ]);
      if (rfq.status && blockedStatuses.has(rfq.status)) {
        throw new HttpsError(
          "failed-precondition",
          `Cannot select an offer on a ${rfq.status} request.`
        );
      }
      if (rfq.selectedQuoteId || rfq.awardedQuoteId) {
        throw new HttpsError(
          "failed-precondition",
          "An offer has already been selected for this request."
        );
      }

      const quotes = Array.isArray(rfq.quotes) ? rfq.quotes : [];
      const winningIdx = quotes.findIndex((q) => q.id === input.quoteId);
      const subWinningDoc = subQuotesSnap.docs.find((d) => d.id === input.quoteId);
      if (winningIdx === -1 && !subWinningDoc) {
        throw new HttpsError(
          "failed-precondition",
          "The selected offer is no longer available."
        );
      }

      const winning = winningIdx >= 0 ? quotes[winningIdx] : undefined;
      const subWinningData = subWinningDoc
        ? (subWinningDoc.data() as Record<string, unknown>)
        : undefined;
      const effectiveStatus = String(
        winning?.status ?? subWinningData?.status ?? "active"
      );
      if (effectiveStatus === "withdrawn" || effectiveStatus === "declined") {
        throw new HttpsError(
          "failed-precondition",
          "The selected offer is no longer active."
        );
      }

      const validUntil =
        winning?.validUntil ??
        (typeof subWinningData?.validUntil === "string"
          ? subWinningData.validUntil
          : undefined);
      if (isQuoteExpired(validUntil)) {
        throw new HttpsError(
          "failed-precondition",
          "This offer has expired and cannot be selected."
        );
      }

      winningOfferNumber = winningIdx >= 0 ? winningIdx + 1 : 1;

      const updatedQuotes = quotes.map((q) => ({
        ...q,
        status: q.id === input.quoteId ? "selected" : "declined",
      }));

      // Read owner user/client docs BEFORE any writes (Firestore requires all reads before writes in a transaction)
      const ownerUserRef = db().collection("users").doc(rfqOwnerUid);
      const ownerClientRef = db().collection("clients").doc(rfqOwnerUid);
      const [ownerUserSnap, ownerClientSnap] = await Promise.all([
        tx.get(ownerUserRef),
        tx.get(ownerClientRef),
      ]);

      // Sync award decision into `/rfqs/{rfqId}/quotes/{quoteId}` subcollection
      for (const qDoc of subQuotesSnap.docs) {
        const qData = qDoc.data() as Record<string, unknown>;
        if (qDoc.id === input.quoteId) {
          winningProviderId = String(qData.providerId || "");
          winningCompanyName = String(qData.providerCompany || "");
          tx.update(qDoc.ref, { status: "selected" });
        } else if (qData.status !== "withdrawn") {
          tx.update(qDoc.ref, { status: "declined" });
        }
      }

      const nowIso = new Date().toISOString();
      const isSeaMode = String(rfq.mode || "").toLowerCase() === "sea";
      const initialTracking: Record<string, unknown> = {
        status: "scheduled",
        atdOrEtd: winning?.etd ?? "",
        plannedEtd: winning?.etd ?? "",
        etaOrAta: winning?.eta ?? "",
        ...(isSeaMode ? { blStatus: "not_released" } : {}),
        updatedAt: nowIso,
      };

      const selectionEntries = [
        {
          id: `act-select-${Date.now()}`,
          action: "offer_selected",
          actorUid: caller.uid,
          actorRole: caller.role,
          message: `${clientCompanyName} selected Offer ${winningOfferNumber}`,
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

      // Spec Section 22 (26 Dec 2026): Move straight to `in_progress` automatically
      tx.update(rfqRef, {
        stage: "in_progress",
        status: "in_progress",
        selectedQuoteId: input.quoteId,
        awardedQuoteId: input.quoteId,
        awardedAmount: winning?.amount ?? winning?.price ?? null,
        awardedCurrency: winning?.currency ?? "USD",
        selectionNote: input.note ?? null,
        selectedAt: FieldValue.serverTimestamp(),
        approvedAt: FieldValue.serverTimestamp(),
        executionStartedAt: FieldValue.serverTimestamp(),
        selectedBy: caller.uid,
        tracking: initialTracking,
        quotes: updatedQuotes,
        activityLog: FieldValue.arrayUnion(...selectionEntries),
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.set(
        projRef,
        {
          stage: "in_progress",
          status: "in_progress",
          selectedQuoteId: input.quoteId,
          executionStartedAt: FieldValue.serverTimestamp(),
          tracking: initialTracking,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      if (ownerUserSnap.exists) {
        const uData = ownerUserSnap.data() as Record<string, unknown>;
        const currMonthly = Number(uData.monthlyShipmentUsed ?? 0);
        const currUsed = Number(uData.used ?? 0);
        const userPatch: Record<string, unknown> = {
          "meta.updatedAt": FieldValue.serverTimestamp(),
        };
        if (currMonthly > 0) userPatch.monthlyShipmentUsed = FieldValue.increment(-1);
        if (currUsed > 0) userPatch.used = FieldValue.increment(-1);
        tx.update(ownerUserRef, userPatch);
      }

      if (ownerClientSnap.exists) {
        const cData = ownerClientSnap.data() as Record<string, unknown>;
        const currMonthly = Number(cData.monthlyShipmentUsed ?? 0);
        const currUsed = Number(cData.used ?? 0);
        const clientPatch: Record<string, unknown> = {
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (currMonthly > 0) clientPatch.monthlyShipmentUsed = FieldValue.increment(-1);
        if (currUsed > 0) clientPatch.used = FieldValue.increment(-1);
        tx.update(ownerClientRef, clientPatch);
      }
    });

    await Promise.all([
      writeServerNotification({
        recipientUid: caller.uid,
        recipientRole: "client",
        title: `Offer confirmed for ${input.rfqId}`,
        titleAr: `تم تأكيد العرض للطلب ${input.rfqId}`,
        body: "Offer selected. Execution has started.",
        bodyAr: "تم اختيار العرض. بدأ التنفيذ تلقائياً.",
        type: "offer_selected",
        entityId: input.rfqId,
      }),
      ...(winningProviderId && winningProviderId !== "internal" && winningProviderId !== "blinded"
        ? [
            writeServerNotification({
              recipientUid: winningProviderId,
              recipientRole: "provider",
              title: "Your offer was selected!",
              titleAr: "تم اختيار عرضك!",
              body: `Your offer for ${input.rfqId} was selected and execution has started.`,
              bodyAr: `تم اختيار عرضك للطلب ${input.rfqId} وبدأ التنفيذ تلقائياً.`,
              type: "offer_selected",
              entityId: input.rfqId,
            }),
          ]
        : []),
      writeServerNotification({
        recipientUid: "role:admin",
        recipientRole: "admin",
        title: "Client selected offer — execution started",
        titleAr: "اختار العميل عرضاً — بدأ التنفيذ تلقائياً",
        body: `${clientCompanyName} selected Offer ${winningOfferNumber}${winningCompanyName ? ` (${winningCompanyName})` : ""} on ${input.rfqId}. Execution started automatically.`,
        bodyAr: `اختار ${clientCompanyName} العرض ${winningOfferNumber}${winningCompanyName ? ` (${winningCompanyName})` : ""} للطلب ${input.rfqId}. بدأ التنفيذ تلقائياً.`,
        type: "client_awarded_quote",
        entityId: input.rfqId,
      }),
      writeServerNotification({
        recipientUid: "role:operations",
        recipientRole: "staff",
        title: "Execution started automatically",
        titleAr: "بدأ التنفيذ تلقائياً",
        body: `${clientCompanyName} selected Offer ${winningOfferNumber} on ${input.rfqId}. Execution is now active.`,
        bodyAr: `اختار ${clientCompanyName} العرض ${winningOfferNumber} للطلب ${input.rfqId}. التنفيذ نشط الآن.`,
        type: "execution_started_auto",
        entityId: input.rfqId,
      }),
      writeAuditLog({
        action: "client.select_offer",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: input.rfqId,
        details: {
          quoteId: input.quoteId,
          offerNumber: winningOfferNumber,
          note: input.note ?? null,
          autoExecutionStarted: true,
        },
      }),
    ]);

    return { rfqId: input.rfqId, quoteId: input.quoteId, status: "in_progress" };
  },

  /**
   * 2. Client requests clarification on an offer or RFQ.
   */
  async requestOfferClarification(
    caller: UserDocument,
    input: RequestOfferClarificationInput
  ): Promise<{ rfqId: string; clarificationId: string }> {
    const rfqRef = db().collection("rfqs").doc(input.rfqId);
    const snap = await rfqRef.get();

    if (!snap.exists) {
      throw new HttpsError("not-found", `Request ${input.rfqId} not found.`);
    }

    const rfq = snap.data() as RfqDoc;
    assertRfqOwnership(rfq, caller);

    const clarRef = rfqRef.collection("clarifications").doc();
    const batch = db().batch();

    batch.set(clarRef, {
      id: clarRef.id,
      rfqId: input.rfqId,
      quoteId: input.quoteId ?? null,
      message: input.message,
      authorUid: caller.uid,
      authorName: caller.displayName,
      authorRole: caller.role,
      status: "open",
      createdAt: FieldValue.serverTimestamp(),
    });

    batch.update(rfqRef, {
      hasPendingClarification: true,
      lastClarificationAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    await batch.commit();

    await Promise.all([
      writeServerNotification({
        recipientUid: caller.uid,
        recipientRole: "client",
        title: `Clarification sent for ${input.rfqId}`,
        titleAr: `تم إرسال استفسارك للطلب ${input.rfqId}`,
        body: "Our team received your question and will reply shortly.",
        bodyAr: "استلم فريقنا سؤالك وسيرد عليك قريبًا.",
        type: "clarification_sent",
        entityId: input.rfqId,
      }),
      writeAuditLog({
        action: "client.request_clarification",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: input.rfqId,
        details: {
          clarificationId: clarRef.id,
          quoteId: input.quoteId ?? null,
        },
      }),
    ]);

    return { rfqId: input.rfqId, clarificationId: clarRef.id };
  },

  /**
   * 3. Client declines all received offers on an RFQ.
   */
  async declineAllOffers(
    caller: UserDocument,
    input: DeclineAllOffersInput
  ): Promise<{ rfqId: string; status: string }> {
    const rfqRef = db().collection("rfqs").doc(input.rfqId);
    const snap = await rfqRef.get();

    if (!snap.exists) {
      throw new HttpsError("not-found", `Request ${input.rfqId} not found.`);
    }

    const rfq = snap.data() as RfqDoc;
    assertRfqOwnership(rfq, caller);

    await rfqRef.update({
      status: "client_declined_all",
      declineReason: input.reason,
      declineNote: input.note ?? null,
      declinedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    await Promise.all([
      writeServerNotification({
        recipientUid: caller.uid,
        recipientRole: "client",
        title: `Offers declined for ${input.rfqId}`,
        titleAr: `تم رفض العروض للطلب ${input.rfqId}`,
        body: "We notified our brokerage team to review alternative options if needed.",
        bodyAr: "أبلغنا فريق الوساطة لمراجعة خيارات بديلة عند الحاجة.",
        type: "offers_declined",
        entityId: input.rfqId,
      }),
      writeAuditLog({
        action: "client.decline_all_offers",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: input.rfqId,
        details: { reason: input.reason, note: input.note ?? null },
      }),
    ]);

    return { rfqId: input.rfqId, status: "client_declined_all" };
  },

  /**
   * 4. Client cancels an open freight request (and refunds monthly quota if not awarded).
   */
  async cancelClientRequest(
    caller: UserDocument,
    input: CancelClientRequestInput
  ): Promise<{ rfqId: string; status: string }> {
    const rfqRef = db().collection("rfqs").doc(input.rfqId);

    await db().runTransaction(async (tx) => {
      const snap = await tx.get(rfqRef);
      if (!snap.exists) {
        throw new HttpsError("not-found", `Request ${input.rfqId} not found.`);
      }

      const rfq = snap.data() as RfqDoc;
      assertRfqOwnership(rfq, caller);

      if (rfq.status === "in_progress" || rfq.status === "completed") {
        throw new HttpsError(
          "failed-precondition",
          "Active or completed shipments cannot be cancelled directly."
        );
      }

      const ownerUid = rfq.client || rfq.clientId || caller.uid;
      const ownerUserRef = db().collection("users").doc(ownerUid);
      const ownerClientRef = db().collection("clients").doc(ownerUid);
      const [ownerUserSnap, ownerClientSnap] = await Promise.all([
        tx.get(ownerUserRef),
        tx.get(ownerClientRef),
      ]);

      const shouldRefundQuota =
        rfq.status !== "cancelled" &&
        rfq.status !== "awarded" &&
        rfq.status !== "selected";

      tx.update(rfqRef, {
        stage: "history",
        status: "cancelled",
        cancellationReason: input.reason ?? null,
        cancelledAt: FieldValue.serverTimestamp(),
        cancelledBy: caller.uid,
        updatedAt: FieldValue.serverTimestamp(),
      });

      if (shouldRefundQuota && ownerUserSnap.exists) {
        const uData = ownerUserSnap.data() as Record<string, unknown>;
        const userPatch: Record<string, unknown> = {
          "meta.updatedAt": FieldValue.serverTimestamp(),
        };
        if (Number(uData.monthlyShipmentUsed ?? 0) > 0) {
          userPatch.monthlyShipmentUsed = FieldValue.increment(-1);
        }
        if (Number(uData.used ?? 0) > 0) {
          userPatch.used = FieldValue.increment(-1);
        }
        tx.update(ownerUserRef, userPatch);
      }
      if (shouldRefundQuota && ownerClientSnap.exists) {
        const cData = ownerClientSnap.data() as Record<string, unknown>;
        const clientPatch: Record<string, unknown> = {
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (Number(cData.monthlyShipmentUsed ?? 0) > 0) {
          clientPatch.monthlyShipmentUsed = FieldValue.increment(-1);
        }
        if (Number(cData.used ?? 0) > 0) {
          clientPatch.used = FieldValue.increment(-1);
        }
        tx.update(ownerClientRef, clientPatch);
      }
    });

    await Promise.all([
      writeServerNotification({
        recipientUid: caller.uid,
        recipientRole: "client",
        title: `Request ${input.rfqId} cancelled`,
        titleAr: `تم إلغاء الطلب ${input.rfqId}`,
        body: "Your freight request has been moved to History.",
        bodyAr: "تم نقل طلب الشحن الخاص بك إلى السجل.",
        type: "request_cancelled",
        entityId: input.rfqId,
      }),
      writeAuditLog({
        action: "client.cancel_request",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: input.rfqId,
        details: { reason: input.reason ?? null },
      }),
    ]);

    return { rfqId: input.rfqId, status: "cancelled" };
  },

  /**
   * 5. Client responds to a Curated Offer on "Offers for you" (`interested` | `dismissed` | `restore`).
   */
  async respondToCuratedOffer(
    caller: UserDocument,
    input: RespondToCuratedOfferInput
  ): Promise<{ offerId: string; action: string }> {
    const userResponseRef = db()
      .collection("users")
      .doc(caller.uid)
      .collection("curatedOfferResponses")
      .doc(input.offerId);

    const offerInterestRef = db()
      .collection("curatedOffers")
      .doc(input.offerId)
      .collection("interests")
      .doc(caller.uid);

    const batch = db().batch();

    if (input.action === "restore") {
      batch.delete(userResponseRef);
      batch.delete(offerInterestRef);
    } else {
      const payload = {
        offerId: input.offerId,
        clientUid: caller.uid,
        clientEmail: caller.email,
        companyName: caller.companyName ?? caller.displayName,
        action: input.action,
        routeSummary: input.routeSummary ?? null,
        priceDisplay: input.priceDisplay ?? null,
        updatedAt: FieldValue.serverTimestamp(),
      };
      batch.set(userResponseRef, payload, { merge: true });
      batch.set(offerInterestRef, payload, { merge: true });
    }

    await batch.commit();

    if (input.action === "interested") {
      await writeServerNotification({
        recipientUid: caller.uid,
        recipientRole: "client",
        title: "Offer interest sent",
        titleAr: "تم إرسال اهتمامك بالعرض",
        body: input.routeSummary
          ? `Our team will reach out regarding ${input.routeSummary}.`
          : "Our team will reach out shortly to confirm details.",
        bodyAr: input.routeSummary
          ? `سيتواصل معك فريقنا بخصوص عرض ${input.routeSummary}.`
          : "سيتواصل معك فريقنا قريبًا لتأكيد التفاصيل.",
        type: "curated_offer_interest",
        entityId: input.offerId,
      });
    }

    await writeAuditLog({
      action: `client.curated_offer_${input.action}`,
      actorUid: caller.uid,
      actorRole: caller.role,
      entityType: "curated_offer",
      entityId: input.offerId,
      details: {
        routeSummary: input.routeSummary ?? null,
        priceDisplay: input.priceDisplay ?? null,
      },
    });

    return { offerId: input.offerId, action: input.action };
  },

  /**
   * 6. Client attaches an uploaded company document (`signed_agreement` | `other_document`).
   */
  async attachCompanyDocument(
    caller: UserDocument,
    input: AttachCompanyDocumentInput
  ): Promise<StoredDocumentRef> {
    const docRef: StoredDocumentRef = {
      key: input.key,
      fileName: input.fileName,
      fileSizeBytes: input.fileSizeBytes,
      storagePath: input.storagePath,
      contentType: input.contentType,
      uploadedAtIso: new Date().toISOString(),
    };

    await db()
      .collection("users")
      .doc(caller.uid)
      .update({
        [`documents.${input.key}`]: docRef,
        ...(input.key === "signed_agreement"
          ? {
              agreementSigned: true,
              agreementSignedAt: Timestamp.now(),
            }
          : {}),
        "meta.updatedAt": FieldValue.serverTimestamp(),
        "meta.updatedBy": caller.uid,
      });

    await writeAuditLog({
      action: "client.attach_company_document",
      actorUid: caller.uid,
      actorRole: caller.role,
      entityType: "user",
      entityId: caller.uid,
      details: {
        key: input.key,
        fileName: input.fileName,
        fileSizeBytes: input.fileSizeBytes,
      },
    });

    return docRef;
  },

  /**
   * 7. Marks one or all unread notifications as read for the authenticated caller.
   */
  async markNotificationsRead(
    callerUid: string,
    input: MarkNotificationsReadInput
  ): Promise<{ updatedCount: number }> {
    const col = db().collection("notifications");

    if (input.notificationId) {
      const ref = col.doc(input.notificationId);
      const snap = await ref.get();
      if (!snap.exists) return { updatedCount: 0 };
      const data = snap.data() as { recipientUid?: string };
      if (data.recipientUid !== callerUid) {
        throw new HttpsError("permission-denied", "Cannot update another user's notification.");
      }
      await ref.update({ read: true, readAt: FieldValue.serverTimestamp() });
      return { updatedCount: 1 };
    }

    const unreadSnap = await col
      .where("recipientUid", "==", callerUid)
      .where("read", "==", false)
      .limit(200)
      .get();

    if (unreadSnap.empty) return { updatedCount: 0 };

    const batch = db().batch();
    unreadSnap.docs.forEach((d) => {
      batch.update(d.ref, { read: true, readAt: FieldValue.serverTimestamp() });
    });
    await batch.commit();
    return { updatedCount: unreadSnap.size };
  },
};
