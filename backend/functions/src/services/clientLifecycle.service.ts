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
}

interface RfqDoc {
  id?: string;
  client?: string;
  clientId?: string;
  clientCompany?: string;
  stage?: string;
  status?: string;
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

async function appendAuditLog(params: {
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

async function createNotification(params: {
  recipientUid: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  type: string;
  entityId: string;
}): Promise<void> {
  await db()
    .collection("notifications")
    .add({
      recipientUid: params.recipientUid,
      title: params.titleEn,
      titleAr: params.titleAr,
      body: params.bodyEn,
      bodyAr: params.bodyAr,
      type: params.type,
      entityId: params.entityId,
      read: false,
      createdAt: FieldValue.serverTimestamp(),
    });
}

export const clientLifecycleService = {
  /**
   * 1. Client selects & confirms a winning offer on their RFQ.
   */
  async selectClientOffer(
    caller: UserDocument,
    input: SelectClientOfferInput
  ): Promise<{ rfqId: string; quoteId: string; status: string }> {
    const rfqRef = db().collection("rfqs").doc(input.rfqId);
    const projRef = db().collection("providerRfqs").doc(input.rfqId);
    let winningProviderId = "";
    let winningCompanyName = "";
    let clientCompanyName = caller.companyName || caller.displayName || "Client";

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

      if (rfq.status === "cancelled" || rfq.status === "completed") {
        throw new HttpsError(
          "failed-precondition",
          `Cannot select an offer on a ${rfq.status} request.`
        );
      }

      const quotes = Array.isArray(rfq.quotes) ? rfq.quotes : [];
      const winning = quotes.find((q) => q.id === input.quoteId);
      const updatedQuotes = quotes.map((q) => ({
        ...q,
        status: q.id === input.quoteId ? "selected" : "declined",
      }));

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

      tx.update(rfqRef, {
        stage: "approved",
        status: "selected",
        selectedQuoteId: input.quoteId,
        awardedQuoteId: input.quoteId,
        awardedAmount: winning?.amount ?? winning?.price ?? null,
        awardedCurrency: winning?.currency ?? "USD",
        selectionNote: input.note ?? null,
        selectedAt: FieldValue.serverTimestamp(),
        selectedBy: caller.uid,
        quotes: updatedQuotes,
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.set(
        projRef,
        {
          stage: "approved",
          status: "selected",
          selectedQuoteId: input.quoteId,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    });

    await Promise.all([
      createNotification({
        recipientUid: caller.uid,
        titleEn: `Offer confirmed for ${input.rfqId}`,
        titleAr: `تم تأكيد العرض للطلب ${input.rfqId}`,
        bodyEn: "Our brokerage team has received your selection and will initiate booking.",
        bodyAr: "استلم فريق الوساطة اختيارك وسيبدأ إجراءات الحجز فورًا.",
        type: "offer_selected",
        entityId: input.rfqId,
      }),
      ...(winningProviderId && winningProviderId !== "internal" && winningProviderId !== "blinded"
        ? [
            createNotification({
              recipientUid: winningProviderId,
              titleEn: "Your offer was selected!",
              titleAr: "تم اختيار عرضك!",
              bodyEn: `Your offer for ${input.rfqId} has been awarded. You can now update shipment dates and B/L status.`,
              bodyAr: `تمت ترسية الطلب ${input.rfqId} على عرضك. يمكنك الآن تحديث تواريخ الشحنة وحالة البوليصة.`,
              type: "offer_selected",
              entityId: input.rfqId,
            }),
          ]
        : []),
      createNotification({
        recipientUid: "role:admin",
        titleEn: "Client awarded a quotation",
        titleAr: "قام العميل بترسية عرض سعر",
        bodyEn: `${clientCompanyName} awarded ${winningCompanyName || input.quoteId} on ${input.rfqId}.`,
        bodyAr: `اختار ${clientCompanyName} عرض ${winningCompanyName || input.quoteId} للطلب ${input.rfqId}.`,
        type: "client_awarded_quote",
        entityId: input.rfqId,
      }),
      appendAuditLog({
        action: "client.select_offer",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: input.rfqId,
        details: { quoteId: input.quoteId, note: input.note ?? null },
      }),
    ]);

    return { rfqId: input.rfqId, quoteId: input.quoteId, status: "awarded" };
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
      createNotification({
        recipientUid: caller.uid,
        titleEn: `Clarification sent for ${input.rfqId}`,
        titleAr: `تم إرسال استفسارك للطلب ${input.rfqId}`,
        bodyEn: "Our team received your question and will reply shortly.",
        bodyAr: "استلم فريقنا سؤالك وسيرد عليك قريبًا.",
        type: "clarification_sent",
        entityId: input.rfqId,
      }),
      appendAuditLog({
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
      createNotification({
        recipientUid: caller.uid,
        titleEn: `Offers declined for ${input.rfqId}`,
        titleAr: `تم رفض العروض للطلب ${input.rfqId}`,
        bodyEn: "We notified our brokerage team to review alternative options if needed.",
        bodyAr: "أبلغنا فريق الوساطة لمراجعة خيارات بديلة عند الحاجة.",
        type: "offers_declined",
        entityId: input.rfqId,
      }),
      appendAuditLog({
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
    const userRef = db().collection("users").doc(caller.uid);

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

      const shouldRefundQuota =
        rfq.status !== "cancelled" &&
        rfq.status !== "awarded" &&
        (caller.monthlyShipmentUsed ?? 0) > 0;

      tx.update(rfqRef, {
        stage: "history",
        status: "cancelled",
        cancellationReason: input.reason ?? null,
        cancelledAt: FieldValue.serverTimestamp(),
        cancelledBy: caller.uid,
        updatedAt: FieldValue.serverTimestamp(),
      });

      if (shouldRefundQuota) {
        tx.update(userRef, {
          monthlyShipmentUsed: FieldValue.increment(-1),
          "meta.updatedAt": FieldValue.serverTimestamp(),
        });
      }
    });

    await Promise.all([
      createNotification({
        recipientUid: caller.uid,
        titleEn: `Request ${input.rfqId} cancelled`,
        titleAr: `تم إلغاء الطلب ${input.rfqId}`,
        bodyEn: "Your freight request has been moved to History.",
        bodyAr: "تم نقل طلب الشحن الخاص بك إلى السجل.",
        type: "request_cancelled",
        entityId: input.rfqId,
      }),
      appendAuditLog({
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
      await createNotification({
        recipientUid: caller.uid,
        titleEn: "Offer interest sent",
        titleAr: "تم إرسال اهتمامك بالعرض",
        bodyEn: input.routeSummary
          ? `Our team will reach out regarding ${input.routeSummary}.`
          : "Our team will reach out shortly to confirm details.",
        bodyAr: input.routeSummary
          ? `سيتواصل معك فريقنا بخصوص عرض ${input.routeSummary}.`
          : "سيتواصل معك فريقنا قريبًا لتأكيد التفاصيل.",
        type: "curated_offer_interest",
        entityId: input.offerId,
      });
    }

    await appendAuditLog({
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

    await appendAuditLog({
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
