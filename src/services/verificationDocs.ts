/**
 * @file src/services/verificationDocs.ts
 * @description Helpers for normalizing, resolving, downloading, and uploading
 *              real Firebase Storage verification documents for Providers & Clients.
 *              Uses lazy dynamic imports for Firebase SDKs so the landing bundle stays clean.
 */

import { VerificationDocRecord } from "./masterData";

export type AccountDocKey =
  | "commercial_registration"
  | "tax_card"
  | "relevant_license"
  | "signed_agreement"
  | "other_document"
  | "additional_document";

export type UploadableAdminDocKey =
  | "commercial_registration"
  | "tax_card"
  | "relevant_license"
  | "signed_agreement"
  | "other_document";

const DOC_ORDER: Record<string, number> = {
  commercial_registration: 0,
  tax_card: 1,
  relevant_license: 2,
  signed_agreement: 3,
  other_document: 4,
  additional_document: 5,
};

const DOC_LABELS: Record<string, { en: string; ar: string }> = {
  commercial_registration: {
    en: "Commercial registration",
    ar: "السجل التجاري",
  },
  tax_card: {
    en: "Tax card",
    ar: "البطاقة الضريبية",
  },
  relevant_license: {
    en: "Relevant license",
    ar: "التراخيص ذات الصلة",
  },
  signed_agreement: {
    en: "Signed Agreement",
    ar: "الاتفاقية الموقعة",
  },
  other_document: {
    en: "Other document",
    ar: "مستند آخر",
  },
  additional_document: {
    en: "Additional document",
    ar: "مستند إضافي",
  },
};

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export function getVerificationDocLabel(key?: string): {
  en: string;
  ar: string;
} {
  if (key && DOC_LABELS[key]) return DOC_LABELS[key];
  if (key) {
    const clean = key
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return { en: clean, ar: clean };
  }
  return { en: "Verification document", ar: "مستند تحقق" };
}

function inferExtensionLabel(contentType?: string, fileName?: string): string {
  const mime = (contentType || "").toLowerCase();
  if (mime.includes("pdf")) return "PDF";
  if (mime.includes("png")) return "PNG";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "JPG";
  if (mime.includes("webp")) return "WEBP";

  if (fileName && fileName.includes(".")) {
    const ext = fileName.split(".").pop()?.trim().toUpperCase();
    if (ext && ext.length <= 5) return ext;
  }
  return "";
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatFileMeta(
  fileSizeBytes?: number,
  contentType?: string,
  fileName?: string
): string {
  const size = formatFileSize(fileSizeBytes);
  const ext = inferExtensionLabel(contentType, fileName);
  if (size && ext) return `${size} · ${ext}`;
  return size || ext || "";
}

function isHttpUrl(url?: string): url is string {
  return Boolean(url && (url.startsWith("https://") || url.startsWith("http://")));
}

/**
 * Extracts ONLY real uploaded documents from Firestore `documents` map and/or
 * `verificationDocs` array. Never fabricates placeholder/dummy documents.
 */
export function extractAccountVerificationDocs(
  account: {
    documents?: Record<string, unknown>;
    verificationDocs?: VerificationDocRecord[];
  },
  role: "client" | "provider"
): VerificationDocRecord[] {
  const results: VerificationDocRecord[] = [];
  const seenStoragePaths = new Set<string>();
  const seenKeys = new Set<string>();
  const seenFileNames = new Set<string>();

  const pushUnique = (doc: VerificationDocRecord) => {
    const normPath = doc.storagePath?.trim().toLowerCase() || "";
    const normKey = doc.key?.trim().toLowerCase() || "";
    const normName = doc.fileName?.trim().toLowerCase() || "";

    if (normPath && seenStoragePaths.has(normPath)) return;
    if (normKey && seenKeys.has(normKey)) return;
    if (!normPath && !normKey && normName && seenFileNames.has(normName)) return;

    if (normPath) seenStoragePaths.add(normPath);
    if (normKey) seenKeys.add(normKey);
    if (normName) seenFileNames.add(normName);

    results.push(doc);
  };

  // 1. Canonical Firestore `users/{uid}.documents` map
  if (account.documents && typeof account.documents === "object") {
    const entries = Object.entries(account.documents);
    entries.sort(([a], [b]) => (DOC_ORDER[a] ?? 99) - (DOC_ORDER[b] ?? 99));

    for (const [rawKey, rawVal] of entries) {
      if (!rawVal || typeof rawVal !== "object") continue;
      const entry = rawVal as Record<string, unknown>;
      const fileName =
        typeof entry.fileName === "string" ? entry.fileName.trim() : "";
      const storagePath =
        typeof entry.storagePath === "string" ? entry.storagePath.trim() : "";
      const urlCandidate =
        typeof entry.downloadUrl === "string" && entry.downloadUrl.trim()
          ? entry.downloadUrl.trim()
          : typeof entry.url === "string" && entry.url.trim()
          ? entry.url.trim()
          : undefined;

      // Skip entries with no file name and no real backing reference
      if (!fileName && !storagePath && !urlCandidate) continue;

      const key = typeof entry.key === "string" && entry.key.trim() ? entry.key.trim() : rawKey;
      const labels = getVerificationDocLabel(key);
      const fileSizeBytes =
        typeof entry.fileSizeBytes === "number" && Number.isFinite(entry.fileSizeBytes)
          ? entry.fileSizeBytes
          : undefined;
      const contentType =
        typeof entry.contentType === "string" ? entry.contentType : undefined;
      const uploadedAtIso =
        typeof entry.uploadedAtIso === "string" ? entry.uploadedAtIso : undefined;
      const effectiveName = fileName || storagePath.split("/").pop() || key;

      pushUnique({
        id: `${key}-${effectiveName}`,
        key,
        titleEn: labels.en,
        titleAr: labels.ar,
        fileName: effectiveName,
        fileSizeBytes,
        contentType,
        uploadedAtIso,
        meta:
          typeof entry.meta === "string" && entry.meta.trim()
            ? entry.meta.trim()
            : formatFileMeta(fileSizeBytes, contentType, effectiveName),
        ...(storagePath ? { storagePath } : {}),
        ...(isHttpUrl(urlCandidate) ? { url: urlCandidate } : {}),
        required: role === "provider" && key in DOC_ORDER && DOC_ORDER[key] <= 3,
      });
    }
  }

  // 2. Additional entries stored in `verificationDocs` array (e.g. from ProviderCapabilitiesTab)
  if (Array.isArray(account.verificationDocs)) {
    for (const rawDoc of account.verificationDocs) {
      if (!rawDoc || typeof rawDoc !== "object") continue;
      const fileName =
        typeof rawDoc.fileName === "string" ? rawDoc.fileName.trim() : "";
      const storagePath =
        typeof rawDoc.storagePath === "string" ? rawDoc.storagePath.trim() : "";
      const urlCandidate =
        typeof rawDoc.url === "string" && rawDoc.url.trim()
          ? rawDoc.url.trim()
          : undefined;
      if (!fileName && !storagePath && !urlCandidate) continue;

      const labels = getVerificationDocLabel(rawDoc.key);
      const computedMeta = formatFileMeta(
        rawDoc.fileSizeBytes,
        rawDoc.contentType,
        fileName
      );
      const existingMeta = rawDoc.meta?.trim() || "";
      const meta =
        existingMeta && computedMeta && !existingMeta.includes("·")
          ? `${existingMeta} · ${inferExtensionLabel(rawDoc.contentType, fileName)}`.replace(
              /\s·\s$/,
              ""
            )
          : existingMeta || computedMeta;

      pushUnique({
        id: rawDoc.id || `${rawDoc.key || "doc"}-${fileName}`,
        key: rawDoc.key,
        titleEn: rawDoc.titleEn || labels.en,
        titleAr: rawDoc.titleAr || labels.ar,
        fileName: fileName || storagePath.split("/").pop() || "document",
        fileSizeBytes: rawDoc.fileSizeBytes,
        contentType: rawDoc.contentType,
        uploadedAtIso: rawDoc.uploadedAtIso,
        meta,
        ...(storagePath ? { storagePath } : {}),
        ...(isHttpUrl(urlCandidate) ? { url: urlCandidate } : {}),
        required: rawDoc.required,
      });
    }
  }

  return results;
}

/**
 * Resolves a real Firebase Storage download URL for a document record.
 * Never returns fabricated/dummy URLs.
 */
export async function resolveVerificationDocUrl(
  docRecord: VerificationDocRecord
): Promise<string | null> {
  if (isHttpUrl(docRecord.url)) {
    return docRecord.url;
  }

  const path = docRecord.storagePath?.trim();
  if (!path || path.startsWith("demo/")) {
    return null;
  }

  try {
    const [{ getDownloadURL, ref }, { storage }] = await Promise.all([
      import("firebase/storage"),
      import("../config/firebase"),
    ]);
    return await getDownloadURL(ref(storage, path));
  } catch (err) {
    console.warn("[verificationDocs] getDownloadURL failed for", path, err);
    return null;
  }
}

export interface DownloadResult {
  ok: boolean;
  mode: "blob" | "tab" | "unavailable";
  error?: string;
}

/**
 * Triggers a genuine browser download with the original file name.
 * Falls back to opening in a new tab if bucket CORS blocks `fetch(url)`.
 */
export async function downloadVerificationDoc(
  docRecord: VerificationDocRecord,
  cachedUrl?: string | null
): Promise<DownloadResult> {
  const url = isHttpUrl(cachedUrl || undefined)
    ? (cachedUrl as string)
    : await resolveVerificationDocUrl(docRecord);

  if (!url) {
    return {
      ok: false,
      mode: "unavailable",
      error: "Document file is not available in cloud storage.",
    };
  }

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = docRecord.fileName || "document";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return { ok: true, mode: "blob" };
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
    return { ok: true, mode: "tab" };
  }
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

/**
 * Allows an Admin to upload a missing required document (e.g. Signed Agreement)
 * directly to `users/{accountId}/documents/{docKey}_...` and persist its reference
 * on `/users/{accountId}`.
 */
export async function uploadAdminAccountDocument(
  accountId: string,
  docKey: UploadableAdminDocKey,
  file: File
): Promise<VerificationDocRecord> {
  const contentType = file.type || "application/octet-stream";
  if (!ALLOWED_MIME_TYPES.has(contentType)) {
    throw new Error("Only PDF, PNG, JPG, or WEBP files are allowed.");
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File size must be between 1 byte and 10 MB.");
  }

  const [{ getDownloadURL, ref, uploadBytes }, { doc, serverTimestamp, updateDoc }, { db, storage }] =
    await Promise.all([
      import("firebase/storage"),
      import("firebase/firestore"),
      import("../config/firebase"),
    ]);

  const storagePath = `users/${accountId}/documents/${docKey}_${Date.now()}_${sanitizeFileName(
    file.name
  )}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, { contentType });
  const downloadUrl = await getDownloadURL(storageRef);
  const uploadedAtIso = new Date().toISOString();

  const storedRef = {
    key: docKey,
    fileName: file.name,
    fileSizeBytes: file.size,
    storagePath,
    downloadUrl,
    contentType,
    uploadedAtIso,
  };

  await updateDoc(doc(db, "users", accountId), {
    [`documents.${docKey}`]: storedRef,
    ...(docKey === "signed_agreement"
      ? {
          agreementSigned: true,
          agreementSignedAt: serverTimestamp(),
        }
      : {}),
    "meta.updatedAt": serverTimestamp(),
  });

  const labels = getVerificationDocLabel(docKey);
  return {
    id: `${docKey}-${file.name}`,
    key: docKey,
    titleEn: labels.en,
    titleAr: labels.ar,
    fileName: file.name,
    fileSizeBytes: file.size,
    contentType,
    uploadedAtIso,
    storagePath,
    url: downloadUrl,
    meta: formatFileMeta(file.size, contentType, file.name),
    required: docKey === "signed_agreement",
  };
}
