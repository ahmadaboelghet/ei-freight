/**
 * @file amendmentLifecycle.service.ts
 * @description Server-side Client-Initiated Request Amendment Workflow (Two Operations Approvals).
 *
 *  Enforces Spider domain rules at the server boundary:
 *    - Pre-approval only (`request`, `rfq`, `offer`, `quotation`; blocked from `approved` onward).
 *    - Stage 1: Client submits reason (`requestClientAmendment`) -> `pending_authorization`.
 *    - Stage 2: Operations/Admin approves editing (`approve_editing`) or rejects (`reject_request`).
 *    - Stage 3: Client submits proposed changes (`submitClientAmendment`) -> `pending_review`
 *      while keeping published Version N active for providers.
 *    - Stage 4: Operations/Admin reviews (`reviewClientAmendment`):
 *        - `return_for_correction` (feedback required)
 *        - `reject_amendment` (reason required)
 *        - `approve_publish` -> increments version, preserves version history,
 *          syncs Double-Blind `/providerRfqs/{rfqId}` (zero client PII), flags active
 *          `/rfqs/{rfqId}/quotes/{quoteId}` docs as `pending_reconfirmation`, writes
 *          `/auditLog`, and emits server-side `/notifications` to Client & Providers.
 */

import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { UserDocument } from "../models/firestore.types";
import {
  ADMIN_BROADCAST_UID,
  assertAdminOrStaff,
  stripUndefined,
  writeAuditLog,
  writeServerNotification,
} from "./providerLifecycle.service";

const db = () => getFirestore();

const LOCKED_STAGES = new Set(["approved", "in_progress", "history"]);
const LOCKED_STATUSES = new Set([
  "in_progress",
  "completed",
  "cancelled",
  "expired",
  "selected",
  "awarded",
]);

export type OperationsAmendmentDecision =
  | "approve_editing"
  | "reject_request"
  | "return_for_correction"
  | "reject_amendment"
  | "approve_publish";

export interface AmendmentChangedField {
  fieldEn: string;
  fieldAr: string;
  previousEn: string;
  previousAr: string;
  updatedEn: string;
  updatedAr: string;
  type?: "modified" | "added" | "removed";
}

function formatNow(): string {
  return new Date().toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getCallerDisplayName(caller: UserDocument): string {
  const full = `${caller.firstName || ""} ${caller.lastName || ""}`.trim();
  return full || caller.email || "Operations";
}

export const amendmentLifecycleService = {
  /**
   * 1. Client requests editing authorization for a pre-approval RFQ.
   */
  async requestClientAmendment(
    caller: UserDocument,
    input: { rfqId: string; reason: string; submittedByName?: string }
  ): Promise<{ rfqId: string; status: string }> {
    const rfqId = String(input.rfqId || "").trim();
    const reason = String(input.reason || "").trim();
    if (!rfqId || !reason) {
      throw new HttpsError("invalid-argument", "rfqId and reason are required.");
    }

    const rfqRef = db().collection("rfqs").doc(rfqId);
    const nowIso = new Date().toISOString();
    const formattedNow = formatNow();
    const actorName = String(input.submittedByName || "").trim() || getCallerDisplayName(caller);

    await db().runTransaction(async (tx) => {
      const snap = await tx.get(rfqRef);
      if (!snap.exists) {
        throw new HttpsError("not-found", `RFQ ${rfqId} not found.`);
      }
      const curr = snap.data() as Record<string, unknown>;
      const ownerUid = String(curr.client || "");
      if (ownerUid !== caller.uid) {
        throw new HttpsError(
          "permission-denied",
          "Only the owning client can request an amendment for this shipment."
        );
      }
      const stage = String(curr.stage || "").toLowerCase();
      if (LOCKED_STAGES.has(stage) || LOCKED_STATUSES.has(String(curr.status || ""))) {
        throw new HttpsError(
          "failed-precondition",
          "Amendments are not allowed from the Approved stage onward."
        );
      }

      const existingTrail = Array.isArray(curr.amendmentAuditTrail)
        ? (curr.amendmentAuditTrail as Array<Record<string, unknown>>)
        : [];
      const nextTrail = [
        {
          id: `aud-${Date.now()}`,
          timestamp: nowIso,
          textEn: `${formattedNow} · Amendment requested by ${actorName}`,
          textAr: `${formattedNow} · طلب تعديل مقدم من ${actorName}`,
        },
        ...existingTrail,
      ];

      tx.update(rfqRef, {
        amendmentRequest: stripUndefined({
          status: "pending_authorization",
          reason,
          submittedAt: nowIso,
          submittedByName: actorName,
        }),
        amendmentAuditTrail: nextTrail,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    await Promise.all([
      writeServerNotification({
        recipientUid: ADMIN_BROADCAST_UID,
        recipientRole: "admin",
        type: "rfq_amendment_requested",
        entityId: rfqId,
        title: "Client amendment requested",
        titleAr: "طلب تعديل من العميل",
        body: `${rfqId}: ${actorName} requested editing permission (${reason}).`,
        bodyAr: `${rfqId}: طلب ${actorName} إذن تعديل على الطلب (${reason}).`,
      }),
      writeAuditLog({
        action: "client.request_amendment",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: rfqId,
        details: { reason },
      }),
    ]);

    return { rfqId, status: "pending_authorization" };
  },

  /**
   * 2. Client submits proposed amendment changes after authorization (or after return for correction).
   */
  async submitClientAmendment(
    caller: UserDocument,
    input: {
      rfqId: string;
      proposedSnapshot: Record<string, unknown>;
      proposedChanges: AmendmentChangedField[];
    }
  ): Promise<{ rfqId: string; status: string }> {
    const rfqId = String(input.rfqId || "").trim();
    const proposedSnapshot = input.proposedSnapshot || {};
    const proposedChanges = Array.isArray(input.proposedChanges)
      ? input.proposedChanges
      : [];
    if (!rfqId) {
      throw new HttpsError("invalid-argument", "rfqId is required.");
    }

    const rfqRef = db().collection("rfqs").doc(rfqId);
    const nowIso = new Date().toISOString();
    const formattedNow = formatNow();
    let proposedVersion = 2;

    await db().runTransaction(async (tx) => {
      const snap = await tx.get(rfqRef);
      if (!snap.exists) {
        throw new HttpsError("not-found", `RFQ ${rfqId} not found.`);
      }
      const curr = snap.data() as Record<string, unknown>;
      if (String(curr.client || "") !== caller.uid) {
        throw new HttpsError(
          "permission-denied",
          "Only the owning client can submit amendment changes."
        );
      }
      const stage = String(curr.stage || "").toLowerCase();
      if (LOCKED_STAGES.has(stage) || LOCKED_STATUSES.has(String(curr.status || ""))) {
        throw new HttpsError(
          "failed-precondition",
          "Amendments are not allowed from the Approved stage onward."
        );
      }
      const existingReq = (curr.amendmentRequest as Record<string, unknown>) || {};
      const currentStatus = String(existingReq.status || "");
      if (
        currentStatus !== "editing_approved" &&
        currentStatus !== "returned_for_correction"
      ) {
        throw new HttpsError(
          "failed-precondition",
          "Editing must be authorized by Operations before submitting changes."
        );
      }

      proposedVersion = (Number(curr.versionNumber) || 1) + 1;
      const existingTrail = Array.isArray(curr.amendmentAuditTrail)
        ? (curr.amendmentAuditTrail as Array<Record<string, unknown>>)
        : [];
      const nextTrail = [
        {
          id: `aud-${Date.now()}`,
          timestamp: nowIso,
          textEn: `${formattedNow} · Proposed amendment submitted for Operations review (${proposedChanges.length} fields changed)`,
          textAr: `${formattedNow} · تم إرسال التعديلات المقترحة لمراجعة العمليات (${proposedChanges.length} حقول معدّلة)`,
        },
        ...existingTrail,
      ];

      // Only allow safe shipment-spec keys inside proposedSnapshot
      const allowedKeys = [
        "origin",
        "destination",
        "route",
        "incoterm",
        "cargo",
        "weight",
        "weightKg",
        "volumeCbm",
        "ready",
        "clientNotes",
        "shipmentType",
        "containerType",
      ];
      const safeSnapshot: Record<string, unknown> = {};
      for (const k of allowedKeys) {
        if (proposedSnapshot[k] !== undefined) {
          safeSnapshot[k] = proposedSnapshot[k];
        }
      }

      tx.update(rfqRef, {
        amendmentRequest: stripUndefined({
          ...existingReq,
          status: "pending_review",
          proposedVersion,
          proposedChanges: stripUndefined(proposedChanges),
          proposedSnapshot: stripUndefined(safeSnapshot),
        }),
        amendmentAuditTrail: nextTrail,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    await Promise.all([
      writeServerNotification({
        recipientUid: ADMIN_BROADCAST_UID,
        recipientRole: "admin",
        type: "rfq_amendment_submitted",
        entityId: rfqId,
        title: "Proposed amendment awaiting review",
        titleAr: "تعديلات مقترحة بانتظار المراجعة",
        body: `${rfqId}: Client submitted Version ${String(proposedVersion).padStart(
          2,
          "0"
        )} draft (${proposedChanges.length} fields changed).`,
        bodyAr: `${rfqId}: أرسل العميل مسودة الإصدار ${String(proposedVersion).padStart(
          2,
          "0"
        )} (${proposedChanges.length} حقول معدّلة).`,
      }),
      writeAuditLog({
        action: "client.submit_amendment",
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: rfqId,
        details: { proposedVersion, changedCount: proposedChanges.length },
      }),
    ]);

    return { rfqId, status: "pending_review" };
  },

  /**
   * 3. Operations / Admin reviews a client amendment request or proposed version.
   */
  async reviewClientAmendment(
    caller: UserDocument,
    input: {
      rfqId: string;
      decision: OperationsAmendmentDecision;
      note?: string;
    }
  ): Promise<{ rfqId: string; decision: OperationsAmendmentDecision; versionNumber?: number }> {
    assertAdminOrStaff(caller);

    const rfqId = String(input.rfqId || "").trim();
    const decision = input.decision;
    const note = String(input.note || "").trim();
    if (!rfqId || !decision) {
      throw new HttpsError("invalid-argument", "rfqId and decision are required.");
    }
    if (
      (decision === "reject_request" ||
        decision === "return_for_correction" ||
        decision === "reject_amendment") &&
      !note
    ) {
      throw new HttpsError("invalid-argument", "A reason or feedback note is required.");
    }

    const rfqRef = db().collection("rfqs").doc(rfqId);
    const projRef = db().collection("providerRfqs").doc(rfqId);
    const nowIso = new Date().toISOString();
    const formattedNow = formatNow();
    const actorName = getCallerDisplayName(caller);

    let clientUid = "";
    let providerIds: string[] = [];
    let publishedVersion: number | undefined;
    let affectedOfferCount = 0;
    let prevVersion = 1;

    await db().runTransaction(async (tx) => {
      const snap = await tx.get(rfqRef);
      if (!snap.exists) {
        throw new HttpsError("not-found", `RFQ ${rfqId} not found.`);
      }
      const curr = snap.data() as Record<string, unknown>;
      clientUid = String(curr.client || "");
      providerIds = Array.isArray(curr.dispatchedProviders)
        ? (curr.dispatchedProviders as string[]).filter(Boolean)
        : [];
      const req = (curr.amendmentRequest as Record<string, unknown>) || {
        reason: "",
        submittedAt: nowIso,
      };
      const existingTrail = Array.isArray(curr.amendmentAuditTrail)
        ? (curr.amendmentAuditTrail as Array<Record<string, unknown>>)
        : [];
      prevVersion = Number(curr.versionNumber) || 1;

      const addAudit = (eventEn: string, eventAr: string) => [
        {
          id: `aud-${Date.now()}`,
          timestamp: nowIso,
          textEn: `${formattedNow} · ${eventEn} (${actorName})`,
          textAr: `${formattedNow} · ${eventAr} (${actorName})`,
        },
        ...existingTrail,
      ];

      if (decision === "approve_editing") {
        tx.update(rfqRef, {
          amendmentRequest: stripUndefined({
            ...req,
            status: "editing_approved",
            authorizedBy: actorName,
            authorizedAt: nowIso,
          }),
          amendmentAuditTrail: addAudit(
            "Editing authorized for client amendment request",
            "تمت الموافقة على فتح التعديل لطلب تعديل العميل"
          ),
          updatedAt: FieldValue.serverTimestamp(),
        });
        return;
      }

      if (decision === "reject_request" || decision === "reject_amendment") {
        tx.update(rfqRef, {
          amendmentRequest: stripUndefined({
            ...req,
            status: "rejected",
            reviewedBy: actorName,
            reviewedAt: nowIso,
            rejectionReason: note,
          }),
          amendmentAuditTrail: addAudit(
            `${
              decision === "reject_request"
                ? "Amendment request rejected"
                : "Proposed amendment rejected"
            }: ${note}`,
            `${
              decision === "reject_request"
                ? "تم رفض طلب التعديل"
                : "تم رفض التعديلات المقترحة"
            }: ${note}`
          ),
          updatedAt: FieldValue.serverTimestamp(),
        });
        return;
      }

      if (decision === "return_for_correction") {
        tx.update(rfqRef, {
          amendmentRequest: stripUndefined({
            ...req,
            status: "returned_for_correction",
            reviewedBy: actorName,
            reviewedAt: nowIso,
            correctionFeedback: note,
          }),
          amendmentAuditTrail: addAudit(
            `Returned to client for correction: ${note}`,
            `أعيد للعميل للتصحيح: ${note}`
          ),
          updatedAt: FieldValue.serverTimestamp(),
        });
        return;
      }

      // approve_publish
      const stage = String(curr.stage || "").toLowerCase();
      if (LOCKED_STAGES.has(stage) || LOCKED_STATUSES.has(String(curr.status || ""))) {
        throw new HttpsError(
          "failed-precondition",
          "Cannot publish amendments from the Approved stage onward."
        );
      }
      const nextVersion = prevVersion + 1;
      publishedVersion = nextVersion;

      const changes = Array.isArray(req.proposedChanges)
        ? (req.proposedChanges as AmendmentChangedField[])
        : [];
      const proposedSnapshot =
        (req.proposedSnapshot as Record<string, unknown>) || {};

      const quotes = Array.isArray(curr.quotes)
        ? (curr.quotes as Array<Record<string, unknown>>)
        : [];
      const updatedQuotes = quotes.map((q) => {
        if (q.status === "active") {
          affectedOfferCount += 1;
          return {
            ...q,
            revisionStatus: "pending_reconfirmation",
            submittedAgainstVersion: q.submittedAgainstVersion ?? prevVersion,
          };
        }
        return q;
      });

      const amendment = {
        publishedAtEn: formattedNow,
        publishedAtAr: formattedNow,
        changedFields: changes.map((c) => ({
          ...c,
          type: c.type === "removed" ? "modified" : c.type || "modified",
        })),
      };

      const shipment = (curr.shipment as Record<string, unknown>) || {};
      const common = (shipment.common as Record<string, unknown>) || {};
      const specific = (shipment.specific as Record<string, unknown>) || {};
      const paymentTerms = (shipment.paymentTerms as Record<string, unknown>) || {};

      const newVersionEntry = stripUndefined({
        version: nextVersion,
        createdAt: nowIso,
        editedBy: `${actorName} (${caller.role === "admin" ? "Admin" : "Operations"})`,
        role: "admin",
        reason: String(req.reason || ""),
        changedFields: changes.map((c, idx) => ({
          fieldKey: `field_${idx}`,
          fieldEn: c.fieldEn,
          fieldAr: c.fieldAr,
          previous: c.previousEn,
          updated: c.updatedEn,
        })),
        snapshot: {
          operationType: String(common.operationType || curr.operation || "import"),
          mode: String(curr.mode || "sea"),
          shipmentType: String(proposedSnapshot.shipmentType || curr.shipmentType || ""),
          origin: String(proposedSnapshot.origin || curr.origin || ""),
          destination: String(proposedSnapshot.destination || curr.destination || ""),
          incoterm: String(proposedSnapshot.incoterm || curr.incoterm || ""),
          cargo: String(proposedSnapshot.cargo || curr.cargo || ""),
          hsCode: String(common.hsCode || ""),
          containerType: String(proposedSnapshot.containerType || curr.containerType || ""),
          weightKg: Number(proposedSnapshot.weightKg ?? curr.weightKg ?? 0),
          volumeCbm: proposedSnapshot.volumeCbm ?? curr.volumeCbm,
          ready: String(proposedSnapshot.ready || curr.ready || ""),
          dangerousGoods: String(specific.dangerousGoods || "no"),
          temperatureControl: String(specific.refrigeratedCargo || "no"),
          routingPreference: String(common.routingPreference || "both"),
          fclServicePreference: String(specific.fclServicePreference || "both"),
          paymentTermsType: String(paymentTerms.type || "cash"),
          clientNotes: String(proposedSnapshot.clientNotes ?? curr.clientNotes ?? ""),
        },
      });

      const existingHistory = Array.isArray(curr.versionHistory)
        ? (curr.versionHistory as Array<Record<string, unknown>>)
        : [];

      const rfqUpdate = stripUndefined({
        ...proposedSnapshot,
        versionNumber: nextVersion,
        versionHistory: [newVersionEntry, ...existingHistory],
        amendment,
        amendmentRequest: {
          ...req,
          status: "published",
          proposedVersion: nextVersion,
          reviewedBy: actorName,
          reviewedAt: nowIso,
        },
        quotes: updatedQuotes,
        amendmentAuditTrail: addAudit(
          `Version ${String(nextVersion).padStart(
            2,
            "0"
          )} approved and published; client and ${providerIds.length} providers notified`,
          `تم اعتماد ونشر الإصدار ${String(nextVersion).padStart(
            2,
            "0"
          )} وإشعار العميل و${providerIds.length} مزودي خدمة`
        ),
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.update(rfqRef, rfqUpdate);

      // Sync Double-Blind provider projection (zero client PII)
      if (providerIds.length > 0) {
        const providerSafePatch = stripUndefined({
          origin: proposedSnapshot.origin ?? curr.origin,
          destination: proposedSnapshot.destination ?? curr.destination,
          route: proposedSnapshot.route ?? curr.route,
          incoterm: proposedSnapshot.incoterm ?? curr.incoterm,
          cargo: proposedSnapshot.cargo ?? curr.cargo,
          weight: proposedSnapshot.weight ?? curr.weight,
          weightKg: proposedSnapshot.weightKg ?? curr.weightKg,
          volumeCbm: proposedSnapshot.volumeCbm ?? curr.volumeCbm,
          ready: proposedSnapshot.ready ?? curr.ready,
          shipmentType: proposedSnapshot.shipmentType ?? curr.shipmentType,
          containerType: proposedSnapshot.containerType ?? curr.containerType,
          versionNumber: nextVersion,
          amendment,
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.set(projRef, providerSafePatch, { merge: true });
      }
    });

    // Update active quotes subcollection docs outside tx if approve_publish
    if (decision === "approve_publish") {
      const qSnap = await rfqRef.collection("quotes").get();
      const quoteBatch = db().batch();
      let hasQuoteWrites = false;
      qSnap.docs.forEach((d) => {
        const qData = d.data() as Record<string, unknown>;
        const st = String(qData.status || "active");
        if (st === "active") {
          quoteBatch.update(d.ref, {
            revisionStatus: "pending_reconfirmation",
            submittedAgainstVersion: qData.submittedAgainstVersion ?? prevVersion,
            updatedAt: FieldValue.serverTimestamp(),
          });
          hasQuoteWrites = true;
        }
      });
      if (hasQuoteWrites) {
        await quoteBatch.commit();
      }
    }

    // Notifications (never expose internal staff name/role to client)
    const notifyPromises: Promise<unknown>[] = [];
    if (clientUid) {
      const vStr = publishedVersion ? `Version ${String(publishedVersion).padStart(2, "0")}` : "";
      const vStrAr = publishedVersion ? `الإصدار ${String(publishedVersion).padStart(2, "0")}` : "";
      const meta: Record<
        OperationsAmendmentDecision,
        { title: string; titleAr: string; body: string; bodyAr: string }
      > = {
        approve_editing: {
          title: "Amendment editing approved",
          titleAr: "تمت الموافقة على تعديل الطلب",
          body: `Your request to edit ${rfqId} was approved. You can now submit your proposed changes.`,
          bodyAr: `تمت الموافقة على طلب تعديل ${rfqId}. يمكنك الآن إرسال التعديلات المقترحة.`,
        },
        reject_request: {
          title: "Amendment request rejected",
          titleAr: "تم رفض طلب التعديل",
          body: `Your amendment request for ${rfqId} was rejected by the Spider team. Reason: ${note}`,
          bodyAr: `تم رفض طلب التعديل للطلب ${rfqId} بواسطة فريق Spider. السبب: ${note}`,
        },
        return_for_correction: {
          title: "Amendment returned for correction",
          titleAr: "أعيد التعديل للتصحيح",
          body: `Your proposed amendment for ${rfqId} needs corrections: ${note}`,
          bodyAr: `التعديلات المقترحة للطلب ${rfqId} تحتاج إلى تصحيح: ${note}`,
        },
        reject_amendment: {
          title: "Proposed amendment rejected",
          titleAr: "تم رفض التعديلات المقترحة",
          body: `Your proposed amendment for ${rfqId} was rejected by the Spider team. Reason: ${note}`,
          bodyAr: `تم رفض التعديلات المقترحة للطلب ${rfqId} بواسطة فريق Spider. السبب: ${note}`,
        },
        approve_publish: {
          title: `Request updated (${vStr})`,
          titleAr: `تم تحديث الطلب (${vStrAr})`,
          body: `Your shipment request amendment has been updated by the Spider team. (${rfqId})`,
          bodyAr: `تم تحديث طلب الشحن الخاص بك بواسطة فريق Spider. (${rfqId})`,
        },
      };
      const m = meta[decision];
      notifyPromises.push(
        writeServerNotification({
          recipientUid: clientUid,
          recipientRole: "client",
          type: "rfq_amended",
          entityId: rfqId,
          ...m,
        })
      );
    }

    if (decision === "approve_publish" && publishedVersion) {
      const vStr = `Version ${String(publishedVersion).padStart(2, "0")}`;
      const vStrAr = `الإصدار ${String(publishedVersion).padStart(2, "0")}`;
      providerIds.forEach((pid) => {
        notifyPromises.push(
          writeServerNotification({
            recipientUid: pid,
            recipientRole: "provider",
            type: "rfq_amended",
            entityId: rfqId,
            title:
              affectedOfferCount > 0
                ? `Offer reconfirmation needed (${vStr})`
                : `RFQ updated (${vStr})`,
            titleAr:
              affectedOfferCount > 0
                ? `مطلوب إعادة تأكيد العرض (${vStrAr})`
                : `تم تحديث طلب التسعير (${vStrAr})`,
            body: `${rfqId} has been updated to ${vStr}. Please reconfirm or update your offer.`,
            bodyAr: `تم تحديث ${rfqId} إلى ${vStrAr}. يرجى إعادة تأكيد عرضك أو تحديثه.`,
          })
        );
      });
    }

    notifyPromises.push(
      writeAuditLog({
        action: `staff.amendment_${decision}`,
        actorUid: caller.uid,
        actorRole: caller.role,
        entityType: "rfq",
        entityId: rfqId,
        details: {
          decision,
          note: note || undefined,
          versionNumber: publishedVersion,
          affectedOfferCount,
        },
      })
    );

    await Promise.all(notifyPromises);

    return {
      rfqId,
      decision,
      ...(publishedVersion ? { versionNumber: publishedVersion } : {}),
    };
  },
};
