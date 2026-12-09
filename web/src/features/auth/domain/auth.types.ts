/**
 * @file src/features/auth/domain/auth.types.ts
 * @description Pure domain entities, value objects, and DTOs for Spider Authentication
 *              & Multi-Step Registration (Figma 1090:612).
 *              Zero framework or infrastructure imports.
 */

export type RegistrationRole = "client" | "provider";

export type ClientAccountType = "personal" | "freelancer" | "business";

export type ProviderCategory =
  | "freight_forwarder"
  | "carrier"
  | "booking_agent"
  | "nvocc"
  | "consolidator";

export type OperationScope = "import" | "export";

export type ShippingDirection = "import" | "export" | "both";

export type ShippingMode = "sea" | "air" | "road";

export interface ClientShippingPreferences {
  direction: ShippingDirection | null;
  preferredModes: ShippingMode[];
  importOriginCountries: string[];
  exportDestinationCountries: string[];
}

export type ProviderCapability =
  | "FCL"
  | "LCL"
  | "FTL"
  | "LTL"
  | "Reefer"
  | "Dangerous Goods"
  | "Oversized Cargo"
  | "Flat Rack"
  | "Open Top"
  | "Ro-Ro"
  | "Air Standard"
  | "Air Express";

export type AuthModalView =
  | "closed"
  | "signin"
  | "register"
  | "forgot_password"
  | "check_inbox"
  | "reset_password"
  | "link_expired"
  | "password_updated"
  | "client_created"
  | "provider_pending";

export type SignInErrorCode = "wrong_credentials" | "account_not_allowed" | null;

export interface ResetPasswordFormState {
  newPassword: string;
  confirmPassword: string;
}

export type LegalModalType = "terms" | "privacy" | null;

export interface UploadedDocumentMeta {
  id: string;
  key:
    | "commercial_registration"
    | "tax_card"
    | "signed_agreement"
    | "relevant_license"
    | "other_document";
  fileName: string;
  fileSizeBytes: number;
  contentType?: string;
  storagePath?: string;
  file?: File;
  uploadedAtIso: string;
}

export interface SignInCredentials {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface RegistrationFormState {
  // Step 1 & 2
  role: RegistrationRole;
  clientType: ClientAccountType | null;
  providerCategory: ProviderCategory | null;

  // Identity & Contact
  firstName: string;
  lastName: string;
  fullName: string;
  jobTitle: string;
  companyName: string;
  industry: string;
  country: string;
  city: string;
  email: string;
  phone: string;
  whatsapp: string;
  password: string;
  confirmPassword: string;

  // Shipping & Capabilities
  operationScopes: OperationScope[];
  shippingModes: ShippingMode[];
  capabilities: ProviderCapability[];
  networkCountries: string[];
  shippingPreferences: ClientShippingPreferences;

  // Documents
  documents: Partial<Record<UploadedDocumentMeta["key"], UploadedDocumentMeta>>;

  // Legal
  acceptedTerms: boolean;
}

export interface AuthSessionResult {
  uid: string;
  email: string;
  role: RegistrationRole;
  displayName: string;
  companyName?: string;
  status: "approved" | "pending_review";
  isDemoFallback?: boolean;
}

export interface ValidationErrors {
  [field: string]: string;
}

export interface AuthOperationResult<T = AuthSessionResult> {
  ok: boolean;
  data?: T;
  errorCode?: SignInErrorCode | "link_expired";
  errorEn?: string;
  errorAr?: string;
  fieldErrors?: ValidationErrors;
}
