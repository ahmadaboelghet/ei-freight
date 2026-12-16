/**
 * @file src/services/notificationService.ts
 * @description Unified real-time Firestore Notifications service for Client,
 *              Provider, and Admin/Operations roles across EI Freight / Spider.
 *              Matches the canonical `/notifications` collection schema used by
 *              both the web client and Firebase Cloud Functions.
 */

import { useCallback, useEffect, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../config/firebase";

export type NotificationRecipientRole = "client" | "provider" | "admin" | "staff";

export interface PlatformNotification {
  id: string;
  recipientUid: string;
  recipientRole?: NotificationRecipientRole;
  type: string;
  entityId?: string;
  title: string;
  titleAr: string;
  body: string;
  bodyAr: string;
  read: boolean;
  createdAtMs: number;
}

export interface CreateNotificationInput {
  recipientUid: string;
  recipientRole?: NotificationRecipientRole;
  type: string;
  entityId?: string;
  title: string;
  titleAr: string;
  body: string;
  bodyAr: string;
}

export const ADMIN_BROADCAST_UID = "role:admin";

function extractTimestampMs(ts: unknown): number {
  if (!ts) return Date.now();
  if (
    typeof ts === "object" &&
    "toMillis" in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === "function"
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === "string") {
    const parsed = new Date(ts).getTime();
    return Number.isFinite(parsed) ? parsed : Date.now();
  }
  if (typeof ts === "number" && Number.isFinite(ts)) return ts;
  return Date.now();
}

export function formatNotificationRelativeTime(ms: number): {
  en: string;
  ar: string;
} {
  if (!ms || Number.isNaN(ms)) return { en: "Just now", ar: "الآن" };
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60_000));
  if (diffMin < 2) return { en: "Just now", ar: "الآن" };
  if (diffMin < 60) return { en: `${diffMin}m ago`, ar: `منذ ${diffMin} دقيقة` };
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return { en: `${diffHr}h ago`, ar: `منذ ${diffHr} ساعة` };
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return { en: "Yesterday", ar: "أمس" };
  return { en: `${diffDay}d ago`, ar: `منذ ${diffDay} أيام` };
}

/**
 * Creates a single real-time notification document in Firestore `/notifications`.
 * Non-throwing so notification failures never block core business mutations.
 */
export async function createNotification(
  input: CreateNotificationInput
): Promise<void> {
  if (!input.recipientUid) return;
  try {
    await addDoc(collection(db, "notifications"), {
      recipientUid: input.recipientUid,
      ...(input.recipientRole ? { recipientRole: input.recipientRole } : {}),
      type: input.type,
      ...(input.entityId ? { entityId: input.entityId, shipmentId: input.entityId } : {}),
      title: input.title,
      titleAr: input.titleAr,
      body: input.body,
      bodyAr: input.bodyAr,
      read: false,
      isRead: false,
      createdAt: serverTimestamp(),
      createdAtIso: new Date().toISOString(),
    });
  } catch (err) {
    console.warn("[notificationService] createNotification skipped:", err);
  }
}

/**
 * Broadcasts an operational notification to all Admin / Operations users.
 */
export async function createAdminNotification(
  input: Omit<CreateNotificationInput, "recipientUid" | "recipientRole">
): Promise<void> {
  await createNotification({
    ...input,
    recipientUid: ADMIN_BROADCAST_UID,
    recipientRole: "admin",
  });
}

/**
 * Marks a single notification read directly in Firestore.
 */
export async function markNotificationReadInFirestore(
  notificationId: string
): Promise<void> {
  if (!notificationId || notificationId.startsWith("demo-") || notificationId.startsWith("lu-")) {
    return;
  }
  try {
    await updateDoc(doc(db, "notifications", notificationId), {
      read: true,
      readAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn("[notificationService] markNotificationRead failed:", err);
  }
}

/**
 * Marks multiple notifications read in Firestore.
 */
export async function markAllNotificationsReadInFirestore(
  notificationIds: string[]
): Promise<void> {
  const realIds = notificationIds.filter(
    (id) => id && !id.startsWith("demo-") && !id.startsWith("lu-")
  );
  if (realIds.length === 0) return;
  await Promise.allSettled(
    realIds.map((id) => markNotificationReadInFirestore(id))
  );
}

/**
 * Subscribes to live notifications for one or more recipient UIDs
 * (e.g., a user's Firebase UID + role broadcast channel like `role:admin`,
 * or demo provider alias).
 */
export function subscribeToRecipientNotifications(
  recipientUids: string[],
  onUpdate: (items: PlatformNotification[]) => void
): () => void {
  const uniqueUids = Array.from(new Set(recipientUids.filter(Boolean)));
  if (uniqueUids.length === 0) {
    onUpdate([]);
    return () => {};
  }

  const buckets = new Map<string, PlatformNotification[]>();
  const emitMerged = () => {
    const merged = new Map<string, PlatformNotification>();
    for (const list of buckets.values()) {
      for (const item of list) {
        merged.set(item.id, item);
      }
    }
    const sorted = Array.from(merged.values()).sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );
    onUpdate(sorted.slice(0, 30));
  };

  const unsubs = uniqueUids.map((uid) => {
    const q = query(
      collection(db, "notifications"),
      where("recipientUid", "==", uid),
      limit(25)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list: PlatformNotification[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          list.push({
            id: docSnap.id,
            recipientUid: String(d.recipientUid || uid),
            recipientRole: d.recipientRole as NotificationRecipientRole | undefined,
            type: String(d.type || "general"),
            entityId: d.entityId ? String(d.entityId) : d.shipmentId ? String(d.shipmentId) : undefined,
            title: String(d.title || "Notification"),
            titleAr: String(d.titleAr || d.title || "إشعار"),
            body: String(d.body || d.message || ""),
            bodyAr: String(d.bodyAr || d.messageAr || d.body || ""),
            read: d.read === true || d.isRead === true,
            createdAtMs: extractTimestampMs(d.createdAt || d.createdAtIso),
          });
        });
        buckets.set(uid, list);
        emitMerged();
      },
      (err) => {
        console.warn(`[notificationService] listener error for ${uid}:`, err);
      }
    );
  });

  return () => {
    unsubs.forEach((u) => u());
  };
}

/**
 * React hook for real-time notifications across Provider and Admin/Staff UIs.
 */
export function useRoleNotifications(params: {
  uid?: string | null;
  role?: "client" | "provider" | "admin" | "staff";
  companyName?: string | null;
}) {
  const { uid, role, companyName } = params;
  const [notifications, setNotifications] = useState<PlatformNotification[]>([]);

  const recipientKey = (() => {
    const ids: string[] = [];
    if (uid) ids.push(uid);
    if (role === "admin" || role === "staff") {
      ids.push(ADMIN_BROADCAST_UID);
    }
    if (role === "provider") {
      const comp = (companyName || "").toLowerCase();
      if (comp.includes("silkroute") || !uid) ids.push("provider-silkroute");
      if (comp.includes("bluewave")) ids.push("provider-bluewave");
    }
    return Array.from(new Set(ids)).join("|");
  })();

  useEffect(() => {
    const ids = recipientKey ? recipientKey.split("|").filter(Boolean) : [];
    if (ids.length === 0) {
      setNotifications([]);
      return;
    }
    return subscribeToRecipientNotifications(ids, setNotifications);
  }, [recipientKey]);

  const markOneRead = useCallback((notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
    void markNotificationReadInFirestore(notificationId);
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => {
      const unreadIds = prev.filter((n) => !n.read).map((n) => n.id);
      if (unreadIds.length > 0) {
        void markAllNotificationsReadInFirestore(unreadIds);
      }
      return prev.map((n) => ({ ...n, read: true }));
    });
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return {
    notifications,
    unreadCount,
    markOneRead,
    markAllRead,
  };
}
