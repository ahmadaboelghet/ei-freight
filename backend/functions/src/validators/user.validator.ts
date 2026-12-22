/**
 * @file user.validator.ts
 * @description Pure server-side payload validation & sanitization for Spider Registration,
 *              Client Shipping Preferences, and Admin Account Review.
 *              Zero Firebase Admin side effects — 100% unit-testable.
 */

import {
  ClientShippingPreferences,
  ClientType,
  DocumentKey,
  FreightMode,
  OperationScope,
  ProviderCategory,
  ShippingDirection,
  StoredDocumentRef,
} from "../models/firestore.types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const VALID_CLIENT_TYPES = new Set<ClientType>([
  "personal",
  "freelancer",
  "business",
]);

const VALID_PROVIDER_CATEGORIES = new Set<ProviderCategory>([
  "freight_forwarder",
  "carrier",
  "booking_agent",
  "nvocc",
  "consolidator",
]);

const VALID_SCOPES = new Set<OperationScope>(["import", "export"]);
const VALID_DIRECTIONS = new Set<ShippingDirection>(["import", "export", "both"]);
const VALID_MODES = new Set<FreightMode>(["sea", "air", "road"]);
const VALID_DOC_KEYS = new Set<DocumentKey>([
  "commercial_registration",
  "tax_card",
  "relevant_license",
  "signed_agreement",
  "other_document",
]);

const REQUIRED_PROVIDER_DOCS: DocumentKey[] = [
  "commercial_registration",
  "tax_card",
  "relevant_license",
  "signed_agreement",
];

const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface CompleteRegistrationInput {
  role: "client" | "provider";
  clientType?: ClientType;
  providerCategory?: ProviderCategory;
  firstName: string;
  lastName: string;
  jobTitle?: string;
  companyName?: string;
  industry?: string;
  country: string;
  city?: string;
  email: string;
  phone: string;
  whatsapp?: string;
  lang: "en" | "ar";
  operationScopes: OperationScope[];
  shippingModes: FreightMode[];
  capabilities: string[];
  networkCountries: string[];
  shippingPreferences: ClientShippingPreferences;
  documents: Partial<Record<DocumentKey, StoredDocumentRef>>;
  acceptedTerms: boolean;
}

export type AccountReviewDecision = "approved" | "rejected" | "suspended" | "blocked";

export interface ReviewAccountInput {
  targetUid: string;
  decision: AccountReviewDecision;
  reason?: string;
}

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  errors: Record<string, string>;
}

function asTrimmedString(val: unknown, maxLen = 200): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

function sanitizeStringArray(val: unknown, maxItems = 40, maxLen = 80): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of val) {
    if (typeof item !== "string") continue;
    const clean = item.trim().slice(0, maxLen);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
      if (out.length >= maxItems) break;
    }
  }
  return out;
}

export function sanitizeShippingPreferences(
  raw: unknown
): ClientShippingPreferences {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;

  const rawDir = obj.direction;
  const direction: ShippingDirection | null =
    typeof rawDir === "string" && VALID_DIRECTIONS.has(rawDir as ShippingDirection)
      ? (rawDir as ShippingDirection)
      : null;

  const preferredModes = sanitizeStringArray(obj.preferredModes, 3, 16).filter(
    (m): m is FreightMode => VALID_MODES.has(m as FreightMode)
  );

  const importOriginCountries =
    direction === "import" || direction === "both"
      ? sanitizeStringArray(obj.importOriginCountries, 30, 80)
      : [];

  const exportDestinationCountries =
    direction === "export" || direction === "both"
      ? sanitizeStringArray(obj.exportDestinationCountries, 30, 80)
      : [];

  return {
    direction,
    preferredModes,
    importOriginCountries,
    exportDestinationCountries,
  };
}

function sanitizeDocuments(
  raw: unknown,
  callerUid: string,
  errors: Record<string, string>
): Partial<Record<DocumentKey, StoredDocumentRef>> {
  const result: Partial<Record<DocumentKey, StoredDocumentRef>> = {};
  if (!raw || typeof raw !== "object") return result;

  const expectedPrefix = `users/${callerUid}/documents/`;
  const entries = Object.entries(raw as Record<string, unknown>);

  for (const [key, value] of entries) {
    if (!VALID_DOC_KEYS.has(key as DocumentKey)) continue;
    if (!value || typeof value !== "object") continue;

    const docObj = value as Record<string, unknown>;
    const fileName = asTrimmedString(docObj.fileName, 180);
    const storagePath = asTrimmedString(docObj.storagePath, 360);
    const fileSizeBytes =
      typeof docObj.fileSizeBytes === "number" &&
      Number.isFinite(docObj.fileSizeBytes)
        ? Math.floor(docObj.fileSizeBytes)
        : 0;
    const contentType = asTrimmedString(docObj.contentType, 100) || undefined;
    const uploadedAtIso =
      asTrimmedString(docObj.uploadedAtIso, 40) || new Date().toISOString();

    if (!fileName || !storagePath) continue;

    // Security: prevent cross-user path spoofing or traversal
    if (
      !storagePath.startsWith(expectedPrefix) ||
      storagePath.includes("..")
    ) {
      errors[`documents.${key}`] =
        "Invalid document storage path. Documents must belong to the authenticated user.";
      continue;
    }

    if (fileSizeBytes <= 0 || fileSizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
      errors[`documents.${key}`] =
        "Document size must be between 1 byte and 10 MB.";
      continue;
    }

    const rawDownloadUrl = asTrimmedString(docObj.downloadUrl, 1000);
    const downloadUrl =
      rawDownloadUrl &&
      (rawDownloadUrl.startsWith("https://firebasestorage.googleapis.com/") ||
        rawDownloadUrl.startsWith("http://127.0.0.1:9199/"))
        ? rawDownloadUrl
        : undefined;

    result[key as DocumentKey] = {
      key: key as DocumentKey,
      fileName,
      fileSizeBytes,
      storagePath,
      ...(downloadUrl ? { downloadUrl } : {}),
      contentType,
      uploadedAtIso,
    };
  }

  return result;
}

/**
 * Validates and sanitizes the `registerAccount` callable payload.
 * Enforces strict server-side rules for all 8 Spider registration tracks.
 */
export function validateCompleteRegistrationPayload(
  raw: unknown,
  callerUid: string,
  authEmail?: string
): ValidationResult<CompleteRegistrationInput> {
  const errors: Record<string, string> = {};
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;

  // Strictly restrict self-registration to client | provider (never admin/staff)
  const role = obj.role;
  if (role !== "client" && role !== "provider") {
    errors.role = "Role must be either 'client' or 'provider'.";
  }

  const clientType =
    role === "client" &&
    typeof obj.clientType === "string" &&
    VALID_CLIENT_TYPES.has(obj.clientType as ClientType)
      ? (obj.clientType as ClientType)
      : undefined;

  if (role === "client" && !clientType) {
    errors.clientType =
      "Client account type must be 'personal', 'freelancer', or 'business'.";
  }

  const providerCategory =
    role === "provider" &&
    typeof obj.providerCategory === "string" &&
    VALID_PROVIDER_CATEGORIES.has(obj.providerCategory as ProviderCategory)
      ? (obj.providerCategory as ProviderCategory)
      : undefined;

  if (role === "provider" && !providerCategory) {
    errors.providerCategory = "A valid provider category is required.";
  }

  const firstName = asTrimmedString(obj.firstName, 80);
  const lastName = asTrimmedString(obj.lastName, 80);
  const companyName = asTrimmedString(obj.companyName, 140);
  const industry = asTrimmedString(obj.industry, 100);
  const jobTitle = asTrimmedString(obj.jobTitle, 100);
  const country = asTrimmedString(obj.country, 80);
  const city = asTrimmedString(obj.city, 80);
  const email = (
    asTrimmedString(obj.email, 160) ||
    authEmail ||
    ""
  ).toLowerCase();
  const phone = asTrimmedString(obj.phone, 40);
  const whatsapp = asTrimmedString(obj.whatsapp, 40);
  const lang: "en" | "ar" = obj.lang === "ar" ? "ar" : "en";
  const acceptedTerms = obj.acceptedTerms === true;

  if (!firstName) errors.firstName = "First name is required.";
  if (!lastName) errors.lastName = "Last name is required.";
  if (!country) errors.country = "Country is required.";

  if (!email || !EMAIL_RE.test(email)) {
    errors.email = "A valid email address is required.";
  }

  const phoneDigits = phone.replace(/\D/g, "");
  if (!phone || phoneDigits.length < 7) {
    errors.phone = "A valid phone number is required.";
  }

  const isCompany =
    role === "provider" || (role === "client" && clientType === "business");
  if (isCompany && !companyName) {
    errors.companyName = "Company name is required.";
  }

  if (role === "provider" && !jobTitle) {
    errors.jobTitle = "Job title is required for service providers.";
  }

  if (!acceptedTerms) {
    errors.acceptedTerms = "You must accept the Terms of Service and Privacy Policy.";
  }

  const operationScopes = sanitizeStringArray(obj.operationScopes, 2, 16).filter(
    (s): s is OperationScope => VALID_SCOPES.has(s as OperationScope)
  );
  const shippingModes = sanitizeStringArray(obj.shippingModes, 3, 16).filter(
    (m): m is FreightMode => VALID_MODES.has(m as FreightMode)
  );
  const capabilities = sanitizeStringArray(obj.capabilities, 20, 60);
  const networkCountries = sanitizeStringArray(obj.networkCountries, 40, 80);
  const shippingPreferences = sanitizeShippingPreferences(obj.shippingPreferences);
  const documents = sanitizeDocuments(obj.documents, callerUid, errors);

  if (role === "provider") {
    if (operationScopes.length === 0) {
      errors.operationScopes = "Select at least one operation scope (import/export).";
    }
    if (shippingModes.length === 0) {
      errors.shippingModes = "Select at least one shipping mode (sea/air/road).";
    }
    const missingDocs = REQUIRED_PROVIDER_DOCS.filter((k) => !documents[k]);
    if (missingDocs.length > 0) {
      errors.documents = `Missing required verification documents: ${missingDocs.join(", ")}.`;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    data: {
      role: role as "client" | "provider",
      clientType,
      providerCategory,
      firstName,
      lastName,
      jobTitle: jobTitle || undefined,
      companyName: companyName || undefined,
      industry: industry || undefined,
      country,
      city: city || undefined,
      email,
      phone,
      whatsapp: whatsapp || undefined,
      lang,
      operationScopes,
      shippingModes,
      capabilities,
      networkCountries,
      shippingPreferences,
      documents,
      acceptedTerms,
    },
  };
}

/**
 * Validates the Admin `reviewAccount` callable payload.
 */
export function validateReviewAccountPayload(
  raw: unknown
): ValidationResult<ReviewAccountInput> {
  const errors: Record<string, string> = {};
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;

  const targetUid = asTrimmedString(obj.targetUid, 128);
  const decision = obj.decision;
  const reason = asTrimmedString(obj.reason, 500);

  if (!targetUid) {
    errors.targetUid = "targetUid is required.";
  }

  if (
    decision !== "approved" &&
    decision !== "rejected" &&
    decision !== "suspended" &&
    decision !== "blocked"
  ) {
    errors.decision =
      "decision must be 'approved', 'rejected', 'suspended', or 'blocked'.";
  }

  if (
    (decision === "rejected" ||
      decision === "suspended" ||
      decision === "blocked") &&
    !reason
  ) {
    errors.reason =
      "A reason is required when rejecting, suspending, or blocking an account.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    data: {
      targetUid,
      decision: decision as AccountReviewDecision,
      reason: reason || undefined,
    },
  };
}
