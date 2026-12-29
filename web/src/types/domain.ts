/**
 * @file src/types/domain.ts
 * @description Shared domain types used across the React app.
 *              Mirrors the canonical Firestore interfaces from Step 1 —
 *              but typed for client-side use (Timestamps become ISO strings).
 */

// ─────────────────────────────────────────────────────────────
// USER / AUTH
// ─────────────────────────────────────────────────────────────

export type UserRole = "client" | "provider" | "staff" | "admin";
export type UserStatus =
  | "incomplete"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "suspended"
  | "blocked";
export type ClientType = "personal" | "business";

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  role: UserRole;
  status: UserStatus;
  internalRole?: "operations" | "super_admin";
  clientType?: ClientType;
  companyName?: string;
  country?: string;
  phone?: string;
  commercialRegistrationNo?: string;
  taxId?: string;
  providerType?: "sea" | "air" | "road" | "multimodal";
  supportedServices?: string[];
  operatingCountries?: string[];
  monthlyShipmentLimit?: number;
  monthlyShipmentUsed?: number;
  lang: "en" | "ar";
}

// ─────────────────────────────────────────────────────────────
// SHIPMENT & RFQ DOMAIN
// ─────────────────────────────────────────────────────────────

export type ShipmentMode = "sea" | "air" | "road" | "multimodal";
export type RoutingPreference = "direct" | "transit";
export type IncotermsCode =
  | "EXW" | "FCA" | "CPT" | "CIP" | "DAP"
  | "DPU" | "DDP" | "FAS" | "FOB" | "CFR" | "CIF";

export type ShipmentStatus =
  | "draft" | "submitted" | "admin_review" | "clarification_required"
  | "matching" | "matching_exception" | "dispatched" | "collecting_quotes"
  | "quotes_received" | "commercial_review" | "offers_sent"
  | "client_declined_all" | "selected" | "awarded"
  | "in_progress" | "completed" | "cancelled" | "expired";

export type LifecycleStage =
  | "request" | "rfq" | "offer" | "quotation"
  | "approved" | "in_progress" | "history";

export interface RfqQuote {
  id: string;
  providerId: string;
  providerCompany: string;
  providerName?: string;
  freightRate: number;
  originCharges: number;
  destCharges: number;
  totalPrice: number;
  sellingPrice?: number;
  currency: string;
  transitDays: number;
  routingType: "direct" | "transit";
  serviceType?: "liner" | "nvocc";
  shippingLine?: string;
  departurePort?: string;
  arrivalPort?: string;
  vesselName?: string;
  etd?: string;
  freeTimeDays?: number;
  dischargeTotalsByCurrency?: Record<string, number>;
  additionalCharges?: Array<{ label: string; currency: string; amount: number }>;
  validUntil: string;
  carrierNotes?: string;
  rating?: number;
  sentToClient?: boolean;
  status: "active" | "selected" | "declined" | "withdrawn";
  submittedAt: string;
  offerVersion?: number;
  submittedAgainstVersion?: number;
  reconfirmedVersion?: number;
  reconfirmedAt?: string;
  revisionStatus?: "pending_reconfirmation" | "reconfirmed" | "updated";
  history?: Array<{
    version: number;
    price: number;
    currency: string;
    arrivalPort: string;
    transitDays: number;
    metaEn: string;
    metaAr: string;
    isCurrent?: boolean;
  }>;
}

export interface RfqFinalCall {
  active: boolean;
  status?: "active" | "closed";
  countdownMinutes?: number;
  endsAt?: string;
  finalCallEndsAt?: string;
  visibleFields?: string[];
  note?: string;
  startedAt?: string;
}

export interface RfqAmendment {
  publishedAtEn: string;
  publishedAtAr: string;
  changedFields: Array<{
    fieldEn: string;
    fieldAr: string;
    previousEn: string;
    previousAr: string;
    updatedEn: string;
    updatedAr: string;
    type?: "modified" | "added";
  }>;
}

export interface RfqTracking {
  status: "scheduled" | "departed" | "arrived";
  atdOrEtd: string;
  plannedEtd?: string;
  etaOrAta: string;
  blStatus?: "not_released" | "pending" | "released";
  blDate?: string;
  updatedAt?: string;
}

export interface ProactiveOfferRecipient {
  clientId: string;
  clientCompany: string;
  clientType?: string;
  source: "suggested" | "manual";
  response: "pending" | "viewed" | "interested" | "not_relevant";
  updatedAt?: string;
}

export interface ProactiveOfferRecord {
  id: string;
  offerCode: string;
  offerType: "space_on_hand" | "cancelled_booking" | "spot_rate" | "price_list";
  providerId: string;
  providerCompany: string;
  mode: ShipmentMode;
  shipmentType?: string;
  originCountry?: string;
  portOfLoading?: string;
  destinationCountry?: string;
  portOfDischarge?: string;
  vesselName?: string;
  soNumber?: string;
  rateLines?: Array<{
    id: string;
    equipment: string;
    currency: string;
    rate: string;
    notes?: string;
  }>;
  priceListMode?: string;
  priceListName?: string;
  validUntil?: string;
  transitDays?: number;
  freeTimeDays?: number;
  conditions?: string;
  status:
    | "pending_admin_review"
    | "changes_requested"
    | "approved"
    | "published"
    | "rejected"
    | "withdrawn";
  adminNote?: string;
  distributedClientIds?: string[];
  recipients?: ProactiveOfferRecipient[];
  distributedAt?: string;
  createdAt: string;
}

export interface DimensionSet {
  id: string;
  length: string;
  width: string;
  height: string;
  unit: "mm" | "cm" | "m";
}

export interface FclContainerRow {
  containerLineId: string;
  type: string;
  quantity: number | "";
  otherType?: string;
  dimensions?: DimensionSet[];
  photos?: CanonicalAttachment[];
}

export interface CanonicalShipmentCommon {
  mode?: "sea" | "air" | "road";
  shipmentCode?: string;
  operationType: "import" | "export" | "";
  operatingCountryId: string;
  deliveryType: "arrival" | "address" | "";
  destinationCountryId: string;
  acceptableDestinationLocationIds: string[];
  destinationLocationId?: string;
  destinationAddress?: string;
  destinationLocationUrl?: string;
  incoterm: string;
  incotermPointType?: string;
  incotermCountryId?: string;
  incotermLocationId?: string;
  incotermAddress?: string;
  incotermLocationUrl?: string;
  acceptableDepartureLocationIds?: string[];
  exportDepartureType?: "port" | "airport" | "terminal" | "address" | "";
  exportDepartureAddress?: string;
  exportDepartureLocationUrl?: string;
  cargo: string;
  hsCode?: string;
  ready: string;
  routingPreference?: "direct" | "transit" | "both";
  notes?: string;
}

export interface CanonicalShipmentSpecific {
  shipmentType?: "fcl" | "lcl" | "ftl" | "ltl" | "";
  containers?: FclContainerRow[];
  overweightStatus?: "no_overweight" | "overweight" | "";
  cargoWeight?: string;
  grossWeight?: string;
  cargoVolume?: string;
  dimensions?: DimensionSet[];
  packageType?: "pallets" | "cartons" | "crates" | string;
  stackable?: boolean;
  dangerousGoods?: "yes" | "no";
  refrigeratedCargo?: "yes" | "no";
  requiredTemperature?: string;
  priority?: "high" | "medium" | "low";
  fclServicePreference?: "liner" | "nvocc" | "both";
  truckType?: string;
  preferredServiceLevel?: string;
  pickupDate?: string;
  deliveryDate?: string;
  oversized?: boolean;
  multiStop?: boolean;
  specialHandling?: string;
  liveAnimals?: boolean;
  freshFood?: boolean;
}

export interface CanonicalShipmentLeg {
  mode: "sea" | "air" | "road";
  shipmentType?: string;
  originCountryId: string;
  originLocationId: string;
  destinationCountryId: string;
  destinationLocationId: string;
  cargoWeight?: string;
  cargoVolume?: string;
  dimensions?: DimensionSet[];
  containers?: FclContainerRow[];
  overweightStatus?: "no_overweight" | "overweight" | "";
  packageType?: string;
  stackable?: boolean;
  dangerousGoods?: "yes" | "no";
  refrigeratedCargo?: "yes" | "no";
  requiredTemperature?: string;
  truckType?: string;
  priority?: "high" | "medium" | "low";
  legNotes?: string;
}

export interface CanonicalPaymentTerms {
  type: "cash" | "credit" | "";
  creditDays: number | null;
  billOfLadingType?: "original_bl" | "sea_waybill" | "telex_release" | "";
}

export interface CanonicalAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  category: string;
  uploadedAt: string;
  storageReference?: string;
  runtimeId?: string;
  visibility?: "internal" | "invited_providers";
  status?: string;
  available?: boolean;
}

export interface CanonicalMsds {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadedAt: string;
  available: boolean;
  status?: string;
  storageReference?: string;
  visibility?: "invited_providers";
}

export interface CanonicalShipmentData {
  common: CanonicalShipmentCommon;
  specific: CanonicalShipmentSpecific;
  legs?: CanonicalShipmentLeg[];
  paymentTerms: CanonicalPaymentTerms;
  attachments: CanonicalAttachment[];
  msds: CanonicalMsds[];
  cargoPhotos?: CanonicalAttachment[];
}

export interface BestAvailableRateBenchmark {
  price: number;
  currency: string;
  routing: "direct" | "indirect";
  originPort: string;
  destinationPort: string;
  transitTime: string;
  routeInfo?: string;
  tags: string[];
  sharedWithCount: number;
  sharedAt: string;
}

export interface RfqVersionChange {
  fieldKey: string;
  fieldEn: string;
  fieldAr: string;
  previous: string;
  updated: string;
}

export interface RfqVersionSnapshot {
  operationType: "import" | "export";
  mode: ShipmentMode;
  shipmentType: string;
  origin: string;
  destination: string;
  incoterm: string;
  cargo: string;
  hsCode: string;
  containerType: string;
  weightKg: number;
  volumeCbm?: number;
  ready: string;
  dangerousGoods: "yes" | "no";
  temperatureControl: "yes" | "no";
  routingPreference: "direct" | "transit" | "both";
  fclServicePreference: "liner" | "nvocc" | "both";
  paymentTermsType: "cash" | "credit";
  clientNotes: string;
}

export interface RfqVersionEntry {
  version: number;
  createdAt: string;
  editedBy: string;
  role: "client" | "admin";
  reason?: string;
  changedFields: RfqVersionChange[];
  snapshot: RfqVersionSnapshot;
}

export interface AmendmentAuditEvent {
  id: string;
  timestamp: string;
  textEn: string;
  textAr: string;
}

export type AmendmentRequestStatus =
  | "pending_authorization"
  | "editing_approved"
  | "pending_review"
  | "returned_for_correction"
  | "published"
  | "rejected";

export interface ClientAmendmentRequest {
  status: AmendmentRequestStatus;
  reason: string;
  submittedAt: string;
  submittedByName?: string;
  authorizedBy?: string;
  authorizedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  correctionFeedback?: string;
  proposedVersion?: number;
  proposedChanges?: Array<{
    fieldEn: string;
    fieldAr: string;
    previousEn: string;
    previousAr: string;
    updatedEn: string;
    updatedAr: string;
    type?: "modified" | "added" | "removed";
  }>;
  proposedSnapshot?: Partial<RfqRecord>;
}

export interface RfqRecord {
  id: string;
  requestId?: string;
  client: string; // client ID / UID
  clientName: string;
  clientCompany: string;
  mode: ShipmentMode;
  actualTransportMode?: string;
  shipmentType?: string;
  containerType?: string;
  origin: string;
  originCode: string;
  originLocationId?: string;
  destination: string;
  destinationCode: string;
  destinationLocationId?: string;
  route: string;
  cargo: string;
  weight: string;
  weightKg: number;
  volumeCbm?: number;
  ready?: string;
  incoterm?: string;
  stage: LifecycleStage;
  status: ShipmentStatus;
  statusLabelEn?: string;
  statusLabelAr?: string;
  created: string;
  createdAt: string;
  dispatchedProviders: string[];
  quotes: RfqQuote[];
  clientNotes?: string;
  adminNotes?: string;
  offersSentToClient?: boolean;
  selectedQuoteId?: string;
  selectedQuote?: RfqQuote;
  selectedAt?: string;
  approvedAt?: string;
  executionStartedAt?: string;
  activityLog?: Array<{
    id: string;
    action: string;
    actorUid?: string;
    actorRole?: string;
    message: string;
    timestamp: string;
  }>;
  lastSentQuoteIds?: string[];
  completedAt?: string;
  copiedFrom?: string | null;
  shipment?: CanonicalShipmentData;
  versionNumber?: number;
  versionHistory?: RfqVersionEntry[];
  amendment?: RfqAmendment;
  amendmentRequest?: ClientAmendmentRequest;
  amendmentAuditTrail?: AmendmentAuditEvent[];
  finalCall?: RfqFinalCall;
  bestAvailableRate?: BestAvailableRateBenchmark;
  tracking?: RfqTracking;
  operation?: "import" | "export";
  createdByRole?: "client" | "operations" | "admin" | "staff";
  createdByStaff?: boolean;
  createdByName?: string;
  externalClient?: {
    companyName: string;
    contactPerson: string;
    jobTitle?: string;
    email: string;
  };
}

// ─────────────────────────────────────────────────────────────
// CREATE SHIPMENT PAYLOAD
// ─────────────────────────────────────────────────────────────

export interface AddressInput {
  label: string;
  city: string;
  governorate: string;
  country: string; // ISO 3166-1 alpha-2
  street?: string;
  postalCode?: string;
  coordinates?: { latitude: number; longitude: number };
}

export interface CargoInput {
  description: string;
  hsCode?: string;
  weightKg: number;
  volumeCbm?: number;
  packagingType?: string;
  quantity?: number;
  isHazardous?: boolean;
  requiresRefrigeration?: boolean;
  temperatureMin?: number;
  temperatureMax?: number;
  stackable?: boolean;
  incoterms?: IncotermsCode;
  routingPreference?: RoutingPreference;
}

export interface SeaDetailsInput {
  shipmentType: "FCL" | "LCL";
  containerType?: "20GP" | "40GP" | "40HC" | "45HC" | "20RF" | "40RF";
  containerCount?: number;
}

export interface RoadDetailsInput {
  shipmentType: "FTL" | "LTL";
  truckType?: string;
}

export interface CreateShipmentPayload {
  origin: AddressInput;
  destination: AddressInput;
  mode: ShipmentMode;
  cargo: CargoInput;
  seaDetails?: SeaDetailsInput;
  roadDetails?: RoadDetailsInput;
  clientNotes?: string;
}

// ─────────────────────────────────────────────────────────────
// CALLABLE FUNCTION RESPONSES
// ─────────────────────────────────────────────────────────────

export interface CreateShipmentResponse {
  success: boolean;
  shipmentId: string;
  referenceNo: string;
  message: string;
}

export interface FunctionError {
  code: string;
  message: string;
  details?: unknown;
}
