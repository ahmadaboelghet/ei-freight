/**
 * @file user.repository.ts
 * @description Repository Pattern implementation for Firestore user lifecycle,
 *              provider review queue, audit logging, and in-app notifications.
 *              All multi-document mutations execute atomically via WriteBatch.
 */

import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { nanoid } from "nanoid";
import {
  ClientShippingPreferences,
  UserDocument,
  UserStatus,
} from "../models/firestore.types";

export interface IUserRepository {
  getByUid(uid: string): Promise<UserDocument | null>;
  createUserAtomic(user: UserDocument): Promise<void>;
  updateReviewDecisionAtomic(params: {
    targetUid: string;
    decision: Extract<UserStatus, "approved" | "rejected" | "suspended" | "blocked">;
    adminUid: string;
    reason?: string;
    now: Timestamp;
    lang: "en" | "ar";
  }): Promise<void>;
  updateShippingPreferences(
    uid: string,
    prefs: ClientShippingPreferences,
    now: Timestamp
  ): Promise<void>;
  listPendingProviders(limit?: number): Promise<UserDocument[]>;
}

export class FirestoreUserRepository implements IUserRepository {
  private db() {
    return getFirestore();
  }

  async getByUid(uid: string): Promise<UserDocument | null> {
    const snap = await this.db().collection("users").doc(uid).get();
    if (!snap.exists) return null;
    return snap.data() as UserDocument;
  }

  async createUserAtomic(user: UserDocument): Promise<void> {
    const db = this.db();
    const batch = db.batch();

    // 1. Canonical user document
    const userRef = db.collection("users").doc(user.uid);
    batch.set(userRef, user);

    // 2. Audit log entry
    const auditRef = db.collection("auditLog").doc(`aud_${nanoid(12)}`);
    batch.set(auditRef, {
      action: "user.registered",
      actorUid: user.uid,
      targetUid: user.uid,
      role: user.role,
      status: user.status,
      clientType: user.clientType ?? null,
      providerCategory: user.providerCategory ?? null,
      country: user.country,
      createdAt: user.meta.createdAt,
    });

    // 3. Provider-specific admin review queue + admin notification
    if (user.role === "provider" && user.status === "pending_approval") {
      const queueRef = db.collection("providerReviewQueue").doc(user.uid);
      batch.set(queueRef, {
        uid: user.uid,
        companyName: user.companyName ?? user.displayName,
        providerCategory: user.providerCategory ?? null,
        country: user.country,
        email: user.email,
        status: "pending_approval",
        submittedAt: user.meta.createdAt,
      });

      const notifRef = db.collection("notifications").doc(`ntf_${nanoid(12)}`);
      const titleEn = "New provider awaiting review";
      const titleAr = "مقدم خدمة جديد بانتظار المراجعة";
      const bodyEn = `${user.companyName || user.displayName} submitted verification documents for approval.`;
      const bodyAr = `قام ${user.companyName || user.displayName} بإرسال مستندات التوثيق للمراجعة.`;
      batch.set(notifRef, {
        recipientUid: "role:admin",
        recipientRole: "admin",
        type: "provider_registration_pending",
        entityId: user.uid,
        title: titleEn,
        titleEn,
        titleAr,
        body: bodyEn,
        bodyEn,
        bodyAr,
        targetUid: user.uid,
        read: false,
        createdAt: user.meta.createdAt,
      });
    } else {
      // 4. Welcome in-app notification for approved client
      const notifRef = db.collection("notifications").doc(`ntf_${nanoid(12)}`);
      const titleEn = "Welcome to Spider";
      const titleAr = "أهلاً بك في Spider";
      const bodyEn = "Your account is active. You can now submit freight quotation requests.";
      const bodyAr = "حسابك مفعّل الآن. يمكنك البدء في إرسال طلبات عروض أسعار الشحن.";
      batch.set(notifRef, {
        recipientUid: user.uid,
        recipientRole: "client",
        type: "client_welcome",
        title: titleEn,
        titleEn,
        titleAr,
        body: bodyEn,
        bodyEn,
        bodyAr,
        read: false,
        createdAt: user.meta.createdAt,
      });
    }

    await batch.commit();
  }

  async updateReviewDecisionAtomic(params: {
    targetUid: string;
    decision: Extract<UserStatus, "approved" | "rejected" | "suspended" | "blocked">;
    adminUid: string;
    reason?: string;
    now: Timestamp;
    lang: "en" | "ar";
  }): Promise<void> {
    const { targetUid, decision, adminUid, reason, now } = params;
    const db = this.db();
    const batch = db.batch();

    const userRef = db.collection("users").doc(targetUid);
    batch.update(userRef, {
      status: decision,
      reviewedBy: adminUid,
      reviewedAt: now,
      rejectionReason: reason ?? null,
      "meta.updatedAt": now,
      "meta.updatedBy": adminUid,
    });

    const queueRef = db.collection("providerReviewQueue").doc(targetUid);
    batch.delete(queueRef);

    const auditRef = db.collection("auditLog").doc(`aud_${nanoid(12)}`);
    batch.set(auditRef, {
      action: `user.review.${decision}`,
      actorUid: adminUid,
      targetUid,
      reason: reason ?? null,
      createdAt: now,
    });

    const notifRef = db.collection("notifications").doc(`ntf_${nanoid(12)}`);
    const titleEn =
      decision === "approved"
        ? "Your Spider account is approved"
        : decision === "rejected"
        ? "Account application not approved"
        : decision === "blocked"
        ? "Your account has been restricted"
        : "Your account has been suspended";
    const titleAr =
      decision === "approved"
        ? "تمت الموافقة على حسابك في Spider"
        : decision === "rejected"
        ? "لم تتم الموافقة على طلب الحساب"
        : decision === "blocked"
        ? "تم تقييد حسابك من الإدارة"
        : "تم تعليق حسابك مؤقتاً";
    const bodyEn =
      decision === "approved"
        ? "You can now sign in and quote on matching freight requests."
        : reason || "Please contact Spider support for more details.";
    const bodyAr =
      decision === "approved"
        ? "يمكنك الآن تسجيل الدخول وتقديم عروض أسعار للطلبات المناسبة."
        : reason || "يرجى التواصل مع دعم Spider لمزيد من التفاصيل.";

    batch.set(notifRef, {
      recipientUid: targetUid,
      type: `account_${decision}`,
      title: titleEn,
      titleEn,
      titleAr,
      body: bodyEn,
      bodyEn,
      bodyAr,
      read: false,
      createdAt: now,
    });

    await batch.commit();
  }

  async updateShippingPreferences(
    uid: string,
    prefs: ClientShippingPreferences,
    now: Timestamp
  ): Promise<void> {
    await this.db().collection("users").doc(uid).update({
      shippingPreferences: prefs,
      "meta.updatedAt": now,
      "meta.updatedBy": uid,
    });
  }

  async listPendingProviders(limit = 50): Promise<UserDocument[]> {
    const snap = await this.db()
      .collection("users")
      .where("role", "==", "provider")
      .where("status", "==", "pending_approval")
      .limit(limit)
      .get();
    return snap.docs.map((d) => d.data() as UserDocument);
  }
}

export const userRepository: IUserRepository = new FirestoreUserRepository();
