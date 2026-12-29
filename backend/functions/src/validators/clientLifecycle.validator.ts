/**
 * @file clientLifecycle.validator.ts
 * @description Strict input validation & sanitization for all Client Lifecycle callables:
 *              - selectClientOffer
 *              - requestOfferClarification
 *              - declineAllOffers
 *              - cancelClientRequest
 *              - respondToCuratedOffer
 *              - attachCompanyDocument
 *              - markNotificationsRead
 */

export interface ValidationOutcome<T> {
  ok: boolean;
  data?: T;
  errors: Record<string, string>;
}

function asNonEmptyString(val: unknown, maxLen = 500): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}

function asOptionalString(val: unknown, maxLen = 2000): string | undefined {
  if (val === undefined || val === null) return undefined;
  if (typeof val !== "string") return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

// ── 1. Select Client Offer ───────────────────────────────────────────────────

export interface SelectClientOfferInput {
  rfqId: string;
  quoteId: string;
  note?: string;
}

export function validateSelectClientOffer(
  raw: unknown
): ValidationOutcome<SelectClientOfferInput> {
  const errors: Record<string, string> = {};
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const rfqId = asNonEmptyString(body.rfqId, 120);
  if (!rfqId) errors.rfqId = "Valid rfqId is required.";

  const quoteId = asNonEmptyString(body.quoteId, 120);
  if (!quoteId) errors.quoteId = "Valid quoteId is required.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors,
    data: {
      rfqId: rfqId!,
      quoteId: quoteId!,
      note: asOptionalString(body.note, 1000),
    },
  };
}

// ── 2. Request Offer Clarification ───────────────────────────────────────────

export interface RequestOfferClarificationInput {
  rfqId: string;
  quoteId?: string;
  message: string;
}

export function validateRequestClarification(
  raw: unknown
): ValidationOutcome<RequestOfferClarificationInput> {
  const errors: Record<string, string> = {};
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const rfqId = asNonEmptyString(body.rfqId, 120);
  if (!rfqId) errors.rfqId = "Valid rfqId is required.";

  const message = asNonEmptyString(body.message, 2000);
  if (!message || message.length < 5) {
    errors.message = "Clarification message must be at least 5 characters.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors,
    data: {
      rfqId: rfqId!,
      quoteId: asOptionalString(body.quoteId, 120),
      message: message!,
    },
  };
}

// ── 3. Decline All Offers ────────────────────────────────────────────────────

export type DeclineOfferReason =
  | "price_too_high"
  | "transit_too_long"
  | "schedule_mismatch"
  | "cargo_changed"
  | "other";

const ALLOWED_DECLINE_REASONS = new Set<string>([
  "price_too_high",
  "transit_too_long",
  "schedule_mismatch",
  "cargo_changed",
  "other",
]);

export interface DeclineAllOffersInput {
  rfqId: string;
  reason: DeclineOfferReason;
  note?: string;
}

export function validateDeclineAllOffers(
  raw: unknown
): ValidationOutcome<DeclineAllOffersInput> {
  const errors: Record<string, string> = {};
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const rfqId = asNonEmptyString(body.rfqId, 120);
  if (!rfqId) errors.rfqId = "Valid rfqId is required.";

  const rawReason = typeof body.reason === "string" ? body.reason.trim() : "other";
  const reason: DeclineOfferReason = ALLOWED_DECLINE_REASONS.has(rawReason)
    ? (rawReason as DeclineOfferReason)
    : "other";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors,
    data: {
      rfqId: rfqId!,
      reason,
      note: asOptionalString(body.note, 1000),
    },
  };
}

// ── 4. Cancel Client Request ─────────────────────────────────────────────────

export interface CancelClientRequestInput {
  rfqId: string;
  reason?: string;
}

export function validateCancelClientRequest(
  raw: unknown
): ValidationOutcome<CancelClientRequestInput> {
  const errors: Record<string, string> = {};
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const rfqId = asNonEmptyString(body.rfqId, 120);
  if (!rfqId) errors.rfqId = "Valid rfqId is required.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors,
    data: {
      rfqId: rfqId!,
      reason: asOptionalString(body.reason, 1000),
    },
  };
}

// ── 5. Respond to Curated Offer ("Offers for you") ───────────────────────────

export type CuratedOfferAction = "interested" | "dismissed" | "restore";

const ALLOWED_OFFER_ACTIONS = new Set<string>([
  "interested",
  "dismissed",
  "restore",
]);

export interface RespondToCuratedOfferInput {
  offerId: string;
  action: CuratedOfferAction;
  routeSummary?: string;
  priceDisplay?: string;
}

export function validateRespondToCuratedOffer(
  raw: unknown
): ValidationOutcome<RespondToCuratedOfferInput> {
  const errors: Record<string, string> = {};
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const offerId = asNonEmptyString(body.offerId, 120);
  if (!offerId) errors.offerId = "Valid offerId is required.";

  const action =
    typeof body.action === "string" ? body.action.trim() : "";
  if (!ALLOWED_OFFER_ACTIONS.has(action)) {
    errors.action = "Action must be 'interested', 'dismissed', or 'restore'.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors,
    data: {
      offerId: offerId!,
      action: action as CuratedOfferAction,
      routeSummary: asOptionalString(body.routeSummary, 240),
      priceDisplay: asOptionalString(body.priceDisplay, 80),
    },
  };
}

// ── 6. Attach Company Document ───────────────────────────────────────────────

export type ClientCompanyDocKey =
  | "commercial_registration"
  | "tax_card"
  | "signed_agreement"
  | "other_document";

const ALLOWED_DOC_KEYS = new Set<string>([
  "commercial_registration",
  "tax_card",
  "signed_agreement",
  "other_document",
]);

const MAX_DOC_BYTES = 10 * 1024 * 1024;

export interface AttachCompanyDocumentInput {
  key: ClientCompanyDocKey;
  fileName: string;
  fileSizeBytes: number;
  storagePath: string;
  contentType?: string;
}

export function validateAttachCompanyDocument(
  raw: unknown,
  callerUid: string
): ValidationOutcome<AttachCompanyDocumentInput> {
  const errors: Record<string, string> = {};
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const key = typeof body.key === "string" ? body.key.trim() : "";
  if (!ALLOWED_DOC_KEYS.has(key)) {
    errors.key =
      "Document key must be 'commercial_registration', 'tax_card', 'signed_agreement', or 'other_document'.";
  }

  const fileName = asNonEmptyString(body.fileName, 255);
  if (!fileName) errors.fileName = "Valid fileName is required.";

  const fileSizeBytes =
    typeof body.fileSizeBytes === "number" ? body.fileSizeBytes : -1;
  if (fileSizeBytes <= 0 || fileSizeBytes > MAX_DOC_BYTES) {
    errors.fileSizeBytes = "File size must be between 1 byte and 10 MB.";
  }

  const storagePath = asNonEmptyString(body.storagePath, 500);
  const expectedPrefix = `users/${callerUid}/documents/`;
  if (
    !storagePath ||
    !storagePath.startsWith(expectedPrefix) ||
    storagePath.length <= expectedPrefix.length ||
    storagePath.includes("..") ||
    storagePath.includes("\\")
  ) {
    errors.storagePath = "storagePath must be inside the caller's documents folder.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors,
    data: {
      key: key as ClientCompanyDocKey,
      fileName: fileName!,
      fileSizeBytes,
      storagePath: storagePath!,
      contentType: asOptionalString(body.contentType, 120),
    },
  };
}

// ── 7. Mark Notifications Read ───────────────────────────────────────────────

export interface MarkNotificationsReadInput {
  notificationId?: string;
  markAll?: boolean;
}

export function validateMarkNotificationsRead(
  raw: unknown
): ValidationOutcome<MarkNotificationsReadInput> {
  const errors: Record<string, string> = {};
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const markAll = body.markAll === true;
  const notificationId = asOptionalString(body.notificationId, 120);

  if (!markAll && !notificationId) {
    errors.notificationId = "Provide either notificationId or markAll: true.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors,
    data: { notificationId, markAll },
  };
}
