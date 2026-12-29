/**
 * @file src/services/rfq/mutations/adminAccountAndMasterDataMutations.ts
 * @description Admin KYC reviews, client monthly allowance limits, provider capabilities
 *              & geographic limits, and master countries/locations mutations.
 */

import {
  collection,
  deleteField,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../../../config/firebase";
import { UserStatus } from "../../../types/domain";
import { MasterCountry, MasterLocation } from "../../masterData";
import { createNotification } from "../../notificationService";
import { demoStore } from "../demoStore";
import { callCloudFunction } from "./shared";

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
      newStatus === "rejected" ||
      newStatus === "suspended" ||
      newStatus === "blocked")
  ) {
    try {
      await callCloudFunction("reviewAccount", {
        targetUid: accountId,
        decision: newStatus,
        ...(newStatus !== "approved"
          ? { reason: reason || `Status updated to ${newStatus} by Admin.` }
          : {}),
      });
    } catch (err) {
      console.warn("[updateAccountKycStatus] reviewAccount callable error, applying Firestore mirror:", err);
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
    demoStore.updateProvider(providerId, (p) => {
      const pending = (p as unknown as { pendingCapabilities?: Record<string, unknown> })
        .pendingCapabilities;
      if (decision === "approve" && pending) {
        return {
          ...p,
          ...pending,
          pendingCapabilities: undefined,
          capabilitiesPendingApproval: false,
        };
      }
      return {
        ...p,
        pendingCapabilities: undefined,
        capabilitiesPendingApproval: false,
      };
    });
    return;
  }

  let approvePatch: Record<string, unknown> = {};
  if (decision === "approve") {
    const pSnap = await getDoc(doc(db, "providers", providerId));
    const uSnap = await getDoc(doc(db, "users", providerId));
    const pending =
      ((pSnap.exists() ? pSnap.data()?.pendingCapabilities : undefined) ||
        (uSnap.exists() ? uSnap.data()?.pendingCapabilities : undefined)) as
      | Record<string, unknown>
      | undefined;
    if (pending) {
      approvePatch = {
        capabilities: pending,
        supportedServices: pending.modes,
        operatingCountries: pending.countries,
        classification: pending.classification,
      };
    }
  }

  const payload = {
    ...approvePatch,
    pendingCapabilities: deleteField(),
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

