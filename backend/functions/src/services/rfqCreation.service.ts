/**
 * @file rfqCreation.service.ts
 * @description Server-side transactional RFQ creation for both Client self-service requests
 *              and Admin / Operations assisted requests.
 *
 *  Enforces Spider domain & security rules at the server boundary:
 *    - Providers cannot create freight requests.
 *    - Clients must be approved and can only create requests under their own UID.
 *    - Monthly non-converted request quota is enforced atomically in Firestore;
 *      Operations (`staff`) CANNOT override the limit, while Admin may pass `bypassQuota: true`.
 *    - Privileged server-owned fields (`stage`, `status`, `quotes`, `dispatchedProviders`, etc.)
 *      are stripped from incoming payloads and stamped by the server.
 */

import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { UserDocument } from "../models/firestore.types";
import {
  stripUndefined,
  writeAuditLog,
  writeServerNotification,
} from "../utils/firestore";
import { ADMIN_BROADCAST_UID } from "./provider/providerBlindProjections";

const db = () => getFirestore();

const PRIVILEGED_KEYS = [
  "quotes",
  "selectedQuote",
  "selectedQuoteId",
  "awardedQuoteId",
  "awardedAmount",
  "awardedCurrency",
  "dispatchedProviders",
  "stage",
  "status",
  "versionNumber",
  "versionHistory",
  "offersSentToClient",
  "finalCall",
  "amendment",
  "amendmentRequest",
  "amendmentAuditTrail",
  "createdAtServer",
  "updatedAtServer",
] as const;

export interface CreateRfqRequestInput {
  id?: string;
  rfq?: Record<string, unknown>;
  targetClientUid?: string;
  isExternalClient?: boolean;
  bypassQuota?: boolean;
}

function sanitizeRfqId(raw: unknown): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "");
  if (cleaned && cleaned.length <= 64) {
    return cleaned;
  }
  return `REQ-${Date.now()}`;
}

export async function createRfqRequest(
  caller: UserDocument,
  input: CreateRfqRequestInput
): Promise<{ id: string }> {
  if (caller.role === "provider") {
    throw new HttpsError(
      "permission-denied",
      "Service providers cannot create freight requests."
    );
  }

  if (caller.role === "client" && caller.status !== "approved") {
    throw new HttpsError(
      "permission-denied",
      "Your account must be approved before creating freight requests."
    );
  }

  const rawRfq =
    input.rfq && typeof input.rfq === "object" ? { ...input.rfq } : {};

  let targetClientUid: string;
  let isExternal = false;
  let canBypassQuota = false;

  if (caller.role === "client") {
    targetClientUid = caller.uid;
    isExternal = false;
    canBypassQuota = false;
  } else {
    const requestedTarget = String(
      input.targetClientUid || rawRfq.client || ""
    ).trim();
    isExternal = Boolean(
      input.isExternalClient ||
        !requestedTarget ||
        requestedTarget.startsWith("ext-") ||
        Boolean(rawRfq.externalClient)
    );
    targetClientUid = isExternal
      ? requestedTarget || "ext-client"
      : requestedTarget;
    // Operations staff CANNOT override a registered client's monthly allowance (Admin only)
    canBypassQuota = caller.role === "admin" && Boolean(input.bypassQuota);
  }

  const rfqId = sanitizeRfqId(input.id || rawRfq.id);

  // Strip server-owned privileged fields from client/caller payload
  for (const key of PRIVILEGED_KEYS) {
    delete rawRfq[key];
  }

  const rfqRef = db().collection("rfqs").doc(rfqId);
  const nowIso =
    typeof rawRfq.createdAt === "string" && rawRfq.createdAt.trim()
      ? rawRfq.createdAt
      : new Date().toISOString();

  await db().runTransaction(async (tx) => {
    const existingRfq = await tx.get(rfqRef);
    if (existingRfq.exists) {
      throw new HttpsError(
        "already-exists",
        `Request ${rfqId} already exists.`
      );
    }

    if (!isExternal && targetClientUid) {
      const userRef = db().collection("users").doc(targetClientUid);
      const clientRef = db().collection("clients").doc(targetClientUid);
      const [userSnap, clientSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(clientRef),
      ]);

      if (userSnap.exists) {
        const userData = userSnap.data() as Record<string, unknown>;
        const limitEnabled = userData.limitEnabled !== false;
        const rawLimit = Number(
          userData.monthlyShipmentLimit ?? userData.limit ?? 2
        );
        const limit = rawLimit > 0 ? rawLimit : 2;
        const used = Number(
          userData.monthlyShipmentUsed ?? userData.used ?? 0
        );

        if (limitEnabled && !canBypassQuota && used >= limit) {
          throw new HttpsError(
            "resource-exhausted",
            `Monthly request allowance reached (${used}/${limit}).`
          );
        }

        tx.update(userRef, {
          monthlyShipmentUsed: FieldValue.increment(1),
          used: FieldValue.increment(1),
          updatedAt: FieldValue.serverTimestamp(),
          "meta.updatedAt": FieldValue.serverTimestamp(),
        });
      }

      if (clientSnap.exists) {
        const clientData = clientSnap.data() as Record<string, unknown>;
        if (!userSnap.exists) {
          const limitEnabled = clientData.limitEnabled !== false;
          const rawLimit = Number(clientData.limit ?? 2);
          const limit = rawLimit > 0 ? rawLimit : 2;
          const used = Number(clientData.used ?? 0);
          if (limitEnabled && !canBypassQuota && used >= limit) {
            throw new HttpsError(
              "resource-exhausted",
              `Monthly request allowance reached (${used}/${limit}).`
            );
          }
        }
        tx.update(clientRef, {
          used: FieldValue.increment(1),
          monthlyShipmentUsed: FieldValue.increment(1),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }

    const isStaffCreated = caller.role === "admin" || caller.role === "staff";
    const rfqDoc = stripUndefined({
      ...rawRfq,
      id: rfqId,
      client: targetClientUid,
      stage: "request",
      status: "admin_review",
      versionNumber: 1,
      dispatchedProviders: [],
      quotes: [],
      createdAt: nowIso,
      ...(isStaffCreated
        ? {
            createdByStaff: true,
            createdByRole: caller.role === "admin" ? "admin" : "operations",
          }
        : {}),
    });

    tx.set(rfqRef, {
      ...rfqDoc,
      createdAtServer: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      updatedAtServer: FieldValue.serverTimestamp(),
    });
  });

  const clientLabel = String(
    rawRfq.clientCompany || rawRfq.clientName || caller.companyName || caller.displayName || "Client"
  );
  const routeLabel =
    rawRfq.origin && rawRfq.destination
      ? ` (${String(rawRfq.origin)} → ${String(rawRfq.destination)})`
      : "";

  await Promise.all([
    writeServerNotification({
      recipientUid: ADMIN_BROADCAST_UID,
      recipientRole: "admin",
      type: "client_rfq_submitted",
      entityId: rfqId,
      title: "New freight request submitted",
      titleAr: "تم تقديم طلب شحن جديد",
      body: `${clientLabel} submitted ${rfqId}${routeLabel}.`,
      bodyAr: `قدّم ${clientLabel} الطلب ${rfqId}${routeLabel}.`,
    }),
    writeAuditLog({
      action:
        caller.role === "client"
          ? "client.create_rfq"
          : "staff.create_assisted_rfq",
      actorUid: caller.uid,
      actorRole: caller.role,
      entityType: "rfq",
      entityId: rfqId,
      details: {
        targetClientUid,
        isExternal,
        bypassQuota: canBypassQuota,
      },
    }),
  ]);

  return { id: rfqId };
}
