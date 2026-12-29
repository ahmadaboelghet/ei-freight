/**
 * @file firestore.ts
 * @description Shared Firestore persistence utilities for Cloud Functions services:
 *              - `stripUndefined`: strips `undefined` and `NaN` recursively while
 *                preserving Firestore FieldValue / Timestamp sentinels.
 *              - `writeAuditLog`: appends an immutable server-side `/auditLog` entry.
 *              - `writeServerNotification`: emits a bilingual `/notifications` entry.
 */

import { FieldValue, getFirestore } from "firebase-admin/firestore";

const db = () => getFirestore();

/**
 * Recursively strips `undefined` values and `NaN` numbers from plain objects and arrays
 * while preserving non-plain class instances (e.g., Firestore `FieldValue`, `Timestamp`, `Date`).
 */
export function stripUndefined<T>(val: T): T {
  if (Array.isArray(val)) {
    return val
      .filter((x) => x !== undefined)
      .map((x) => stripUndefined(x)) as unknown as T;
  }
  if (
    val &&
    typeof val === "object" &&
    Object.getPrototypeOf(val) === Object.prototype
  ) {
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

export interface ServerNotificationParams {
  recipientUid: string;
  recipientRole?: "client" | "provider" | "admin" | "staff";
  type: string;
  entityId?: string;
  title: string;
  titleAr: string;
  body: string;
  bodyAr: string;
}

/**
 * Writes a unified bilingual notification document server-side via Admin SDK.
 */
export async function writeServerNotification(
  params: ServerNotificationParams
): Promise<void> {
  if (!params.recipientUid) return;
  await db()
    .collection("notifications")
    .add({
      recipientUid: params.recipientUid,
      ...(params.recipientRole ? { recipientRole: params.recipientRole } : {}),
      type: params.type,
      ...(params.entityId
        ? { entityId: params.entityId, shipmentId: params.entityId }
        : {}),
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

export interface AuditLogParams {
  action: string;
  actorUid: string;
  actorRole: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}

/**
 * Appends an immutable audit trail entry to `/auditLog`.
 */
export async function writeAuditLog(params: AuditLogParams): Promise<void> {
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
