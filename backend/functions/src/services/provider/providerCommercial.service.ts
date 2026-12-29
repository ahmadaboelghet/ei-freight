/**
 * @file providerCommercial.service.ts
 * @description Commercial lifecycle operations: shortlisting blinded offers to clients,
 *              timed Final Call benchmark rounds, and staff-only shipment tracking updates.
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
  blindQuoteForClient,
  buildBlindProviderRfqProjection,
  RawCarrierQuote,
} from "./providerBlindProjections";

const db = () => getFirestore();

/**
 * 4. Admin shortlists 1..N quotes and publishes ONLY blinded copies (`blindQuoteForClient`)
 *    onto `/rfqs/{rfqId}.quotes` for the Client.
 */
export async function sendShortlistedOffersToClient(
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

    // Spec Section 21: Block sending the exact same set of offer IDs twice
    const prevSentIds = Array.isArray(rfqData.lastSentQuoteIds)
      ? (rfqData.lastSentQuoteIds as string[]).filter(Boolean).sort()
      : Array.isArray(rfqData.quotes)
      ? (rfqData.quotes as Array<Record<string, unknown>>)
          .filter((q) => q.sentToClient === true)
          .map((q) => String(q.id || ""))
          .filter(Boolean)
          .sort()
      : [];
    const nextSentIds = [...selectedIds].sort();
    if (
      rfqData.status === "offers_sent" &&
      prevSentIds.length > 0 &&
      prevSentIds.length === nextSentIds.length &&
      prevSentIds.every((id, i) => id === nextSentIds[i])
    ) {
      throw new HttpsError(
        "failed-precondition",
        "This exact set of offers has already been sent to the client."
      );
    }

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
      lastSentQuoteIds: nextSentIds,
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
    // Spec Section 19: "Shortlisted" is strictly internal and must never be sent to providers.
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
}

/**
 * 5. Admin starts a Final Call countdown round.
 *    Publishes anonymized `bestOfferSummary` (filtered by `visibleFields`) to `/providerRfqs/{rfqId}`.
 */
export async function startProviderFinalCall(
  caller: UserDocument,
  input: {
    rfqId: string;
    countdownMinutes: number;
    visibleFields: string[];
    note?: string;
  }
): Promise<{ rfqId: string; endsAt: string }> {
  if (caller.role !== "admin") {
    throw new HttpsError(
      "permission-denied",
      "Only Admin can start a Final Call round."
    );
  }
  const rfqId = String(input.rfqId || "").trim();
  const countdownMinutes = Math.min(
    43_200,
    Math.max(1, Number(input.countdownMinutes) || 45)
  );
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
}

/**
 * 6. Admin / Operations updates shipment tracking & Sea-only B/L release status.
 *    Per Spider domain rules, Providers and Clients are strictly read-only.
 */
export async function updateProviderShipmentTracking(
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
      if (resolvedBlStatus === "released") {
        const trimmedDate = String(input.tracking.blDate || "").trim();
        if (!trimmedDate) {
          throw new HttpsError(
            "invalid-argument",
            "B/L release date is required when marking B/L as Released."
          );
        }
        resolvedBlDate = trimmedDate;
      } else {
        resolvedBlDate = "";
      }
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
}
