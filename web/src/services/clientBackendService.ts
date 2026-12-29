/**
 * @file src/services/clientBackendService.ts
 * @description Typed client-side API adapter for all Spider Client Cycle Cloud Functions
 *              (`europe-west1`) & Firebase Storage document uploads.
 *              Automatically uses live Firebase Functions + Storage for authenticated Firebase
 *              users, and falls back gracefully when exploring in local Demo Mode (`!auth.currentUser`).
 */

import { httpsCallable } from "firebase/functions";
import { ref, uploadBytes } from "firebase/storage";
import { auth, functions, storage } from "../config/firebase";

// ── Shared Types ─────────────────────────────────────────────────────────────

export type ShippingDirection = "import" | "export" | "both";
export type FreightMode = "sea" | "air" | "road";
export type ClientCompanyDocKey =
  | "commercial_registration"
  | "tax_card"
  | "signed_agreement"
  | "other_document";
export type CuratedOfferAction = "interested" | "dismissed" | "restore";
export type DeclineOfferReason =
  | "price_too_high"
  | "transit_too_long"
  | "schedule_mismatch"
  | "cargo_changed"
  | "other";

export interface ShippingPreferencesPayload {
  direction: ShippingDirection | null;
  preferredModes: FreightMode[];
  importOriginCountries: string[];
  exportDestinationCountries: string[];
}

export interface AttachedDocumentResult {
  key: ClientCompanyDocKey;
  fileName: string;
  fileSizeBytes: number;
  storagePath: string;
  uploadedAtIso: string;
  persistedToCloud: boolean;
}

function isLiveFirebaseUser(): boolean {
  return Boolean(auth.currentUser?.uid);
}

// ── 1. Shipping Preferences (Cloud Function: updateShippingPreferences) ──────

export async function saveClientShippingPreferencesApi(
  payload: ShippingPreferencesPayload
): Promise<{ persistedToCloud: boolean }> {
  if (!isLiveFirebaseUser()) {
    return { persistedToCloud: false };
  }
  const fn = httpsCallable<ShippingPreferencesPayload, { ok: boolean }>(
    functions,
    "updateShippingPreferences"
  );
  await fn(payload);
  return { persistedToCloud: true };
}

// ── 2. Company Document Upload (Firebase Storage + attachCompanyDocument) ────

export async function uploadAndAttachCompanyDocumentApi(
  key: ClientCompanyDocKey,
  file: File
): Promise<AttachedDocumentResult> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const uid = auth.currentUser?.uid;

  if (!uid) {
    return {
      key,
      fileName: file.name,
      fileSizeBytes: file.size,
      storagePath: `demo/documents/${key}_${Date.now()}_${safeName}`,
      uploadedAtIso: new Date().toISOString(),
      persistedToCloud: false,
    };
  }

  const storagePath = `users/${uid}/documents/${key}_${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, {
    contentType: file.type || "application/octet-stream",
  });

  const fn = httpsCallable<
    {
      key: ClientCompanyDocKey;
      fileName: string;
      fileSizeBytes: number;
      storagePath: string;
      contentType?: string;
    },
    { ok: boolean }
  >(functions, "attachCompanyDocument");

  await fn({
    key,
    fileName: file.name,
    fileSizeBytes: file.size,
    storagePath,
    contentType: file.type || undefined,
  });

  return {
    key,
    fileName: file.name,
    fileSizeBytes: file.size,
    storagePath,
    uploadedAtIso: new Date().toISOString(),
    persistedToCloud: true,
  };
}

// ── 2b. RFQ Attachment / MSDS Upload (Firebase Storage) ──────────────────────

export async function uploadRfqFileApi(
  category: "general" | "msds" | "cargo_photo",
  file: File
): Promise<{ storageReference: string; persistedToCloud: boolean }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const uid = auth.currentUser?.uid;

  if (!uid) {
    return {
      storageReference: `demo/rfq/${category}/${Date.now()}_${safeName}`,
      persistedToCloud: false,
    };
  }

  // Uses existing users/{uid}/documents/{fileName} Storage rule (PDF/PNG/JPG/WEBP <= 10MB)
  const storagePath = `users/${uid}/documents/rfq_${category}_${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, {
    contentType: file.type || "application/octet-stream",
  });

  return {
    storageReference: storagePath,
    persistedToCloud: true,
  };
}

// ── 3. Curated Offers ("Offers for you" -> respondToCuratedOffer) ────────────

export async function respondToCuratedOfferApi(input: {
  offerId: string;
  action: CuratedOfferAction;
  routeSummary?: string;
  priceDisplay?: string;
}): Promise<{ persistedToCloud: boolean }> {
  if (!isLiveFirebaseUser()) {
    return { persistedToCloud: false };
  }
  const fn = httpsCallable<typeof input, { ok: boolean }>(
    functions,
    "respondToCuratedOffer"
  );
  await fn(input);
  return { persistedToCloud: true };
}

// ── 4. Request Detail Actions ────────────────────────────────────────────────

export async function selectClientOfferApi(
  rfqId: string,
  quoteId: string,
  note?: string
): Promise<{ persistedToCloud: boolean }> {
  if (!isLiveFirebaseUser()) {
    return { persistedToCloud: false };
  }
  const fn = httpsCallable<
    { rfqId: string; quoteId: string; note?: string },
    { ok: boolean }
  >(functions, "selectClientOffer");
  await fn({ rfqId, quoteId, note });
  return { persistedToCloud: true };
}

export async function requestOfferClarificationApi(
  rfqId: string,
  message: string,
  quoteId?: string
): Promise<{ persistedToCloud: boolean }> {
  if (!isLiveFirebaseUser()) {
    return { persistedToCloud: false };
  }
  const fn = httpsCallable<
    { rfqId: string; message: string; quoteId?: string },
    { ok: boolean }
  >(functions, "requestOfferClarification");
  await fn({ rfqId, message, quoteId });
  return { persistedToCloud: true };
}

export async function declineAllOffersApi(
  rfqId: string,
  reason: DeclineOfferReason = "other",
  note?: string
): Promise<{ persistedToCloud: boolean }> {
  if (!isLiveFirebaseUser()) {
    return { persistedToCloud: false };
  }
  const fn = httpsCallable<
    { rfqId: string; reason: DeclineOfferReason; note?: string },
    { ok: boolean }
  >(functions, "declineAllOffers");
  await fn({ rfqId, reason, note });
  return { persistedToCloud: true };
}

export async function cancelClientRequestApi(
  rfqId: string,
  reason?: string
): Promise<{ persistedToCloud: boolean }> {
  if (!isLiveFirebaseUser()) {
    return { persistedToCloud: false };
  }
  const fn = httpsCallable<
    { rfqId: string; reason?: string },
    { ok: boolean }
  >(functions, "cancelClientRequest");
  await fn({ rfqId, reason });
  return { persistedToCloud: true };
}

// ── 5. Notifications Mark-As-Read ────────────────────────────────────────────

export async function markNotificationsReadApi(input: {
  notificationId?: string;
  markAll?: boolean;
}): Promise<{ persistedToCloud: boolean }> {
  if (!isLiveFirebaseUser()) {
    return { persistedToCloud: false };
  }
  const fn = httpsCallable<typeof input, { ok: boolean; updatedCount: number }>(
    functions,
    "markNotificationsRead"
  );
  await fn(input);
  return { persistedToCloud: true };
}
