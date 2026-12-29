/**
 * @file src/pages/dashboard/client/new-request/newRequestFormLogic.ts
 * @description 100% pure TypeScript domain logic for the Spider Business Client Request Form
 *              implementing EI Freight Form Logic Specification v2.0 + GEMINI.md rules:
 *              - Zero React / Vite / import.meta imports (directly runnable by `node --test`)
 *              - Brand name always `Spider`; modes: Sea, Air, Road only (no Multimodal)
 *              - Exact Import & Export Incoterm filtering, Hub classification, and invalidation
 *              - Complete per-branch validation (FCL, LCL, Air, FTL, LTL), dimensions, DG/MSDS,
 *                refrigerated, Air volumetric/chargeable estimates, financial terms & B/L
 *              - Previous shipment eligibility, cloning & reset rules
 *              - Canonical payload builder stripping inactive branch fields
 */

import type {
  CanonicalAttachment,
  CanonicalMsds,
  CanonicalShipmentData,
  DimensionSet,
  RfqRecord,
} from "../../../../types/domain";

export type OperationType = "import" | "export" | "";
export type FreightMode = "sea" | "air" | "road" | "";
export type ShipmentSubtype = "FCL" | "LCL" | "FTL" | "LTL" | "";
export type DestinationType = "arrival" | "address" | "";
export type ExportDepartureType = "port" | "airport" | "terminal" | "address" | "";
export type PackagingType = "pallets" | "cartons" | "crates" | "";
export type FclServicePreference = "liner" | "nvocc" | "both" | "";
export type AirPriority = "high" | "medium" | "low" | "";
export type RoutingPreferenceOption = "direct" | "transit" | "both" | "";
export type PaymentTermsOption = "cash" | "credit" | "";
export type BillOfLadingOption = "original_bl" | "sea_waybill" | "telex_release" | "";
export type AirWeightUnit = "kg" | "t";

export type ContainerSizeOption =
  | "20' GP"
  | "40' GP"
  | "40' HC"
  | "Reefer"
  | "Flat Rack"
  | "Open Top"
  | "RORO"
  | "Other";

export const FCL_CONTAINER_CATALOG: ContainerSizeOption[] = [
  "20' GP",
  "40' GP",
  "40' HC",
  "Reefer",
  "Flat Rack",
  "Open Top",
  "RORO",
  "Other",
];

/** Indicative reference payloads only — NOT enforced maximums. */
export const FCL_PAYLOAD_HINTS: Partial<Record<ContainerSizeOption, string>> = {
  "20' GP": "28,180 kg",
  "40' GP": "26,680 kg",
  "40' HC": "26,480 kg",
};

export const ALLOWED_FILE_EXTENSIONS = ["pdf", "jpg", "jpeg", "png", "webp"] as const;
export const ALLOWED_PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export const FCL_WEIGHT_REQUIRED_SIZES: ReadonlySet<ContainerSizeOption> = new Set([
  "20' GP",
  "Flat Rack",
  "Open Top",
  "RORO",
]);

export const FCL_DIMENSIONS_REQUIRED_SIZES: ReadonlySet<ContainerSizeOption> = new Set([
  "Flat Rack",
  "Open Top",
  "RORO",
]);

export const FCL_PHOTO_ELIGIBLE_SIZES: ReadonlySet<ContainerSizeOption> = new Set([
  "Flat Rack",
  "Open Top",
  "RORO",
]);

export function isFclContainerWeightRequired(size: ContainerSizeOption): boolean {
  return FCL_WEIGHT_REQUIRED_SIZES.has(size);
}

export function isFclContainerDimensionsRequired(size: ContainerSizeOption): boolean {
  return FCL_DIMENSIONS_REQUIRED_SIZES.has(size);
}

export function isFclContainerPhotoEligible(size: ContainerSizeOption): boolean {
  return FCL_PHOTO_ELIGIBLE_SIZES.has(size);
}

export type FileExtension = (typeof ALLOWED_FILE_EXTENSIONS)[number];

const EXTENSION_TO_MIME: Record<FileExtension, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export interface SelectedTradeLocation {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  type: "port" | "airport" | "city";
  countryCode: string;
}

export interface ContainerSpecRow {
  id: string;
  size: ContainerSizeOption;
  qty: string;
  otherType: string;
  dimensions: DimensionSet[];
  photos: DraftFileItem[];
}

export interface DraftFileItem {
  id: string;
  name: string;
  size: number;
  type: string;
  category: "general" | "msds" | "packing_list" | "cargo_photo";
  uploadedAt: string;
  uploadedBy?: string;
  status: "ready" | "uploading" | "reconfirmation_required";
  available: boolean;
  visibility: "internal" | "invited_providers";
  storageReference?: string;
  previewUrl?: string;
}

export interface NewRequestDraftState {
  // Step 1: Operation, Mode, Subtype
  shipmentCode: string;
  operationType: OperationType;
  freightMode: FreightMode;
  shipmentSubtype: ShipmentSubtype;

  // Step 2: Company Location & Physical Destination
  companyLocation: string; // Country English name (e.g. "Egypt")
  operatingCountryCode: string; // ISO-2 code (e.g. "EG")
  destinationType: DestinationType;
  destinationCountry: string; // ISO-2 code
  destinationLocations: SelectedTradeLocation[];
  destinationAddress: string;
  destinationLocationUrl: string;

  // Step 3: Incoterm & Responsibility / Operational Departure Point
  incoterm: string;
  incotermCountry: string; // ISO-2 code (Import)
  incotermLocations: SelectedTradeLocation[]; // Import FAS/FOB multi-select or CFR/CIF single port
  incotermAddress: string;
  incotermLocationUrl: string;
  exportDepartureType: ExportDepartureType;
  exportDepartureLocations: SelectedTradeLocation[];
  exportDepartureAddress: string;
  exportDepartureLocationUrl: string;

  // Step 4: Cargo, Conditions & Mode-Specific Specs
  commodity: string;
  hsCode: string;
  cargoReadyDate: string;
  isDangerous: boolean;
  msdsFiles: DraftFileItem[];
  isRefrigerated: boolean;
  temperatureC: string;

  containers: ContainerSpecRow[];
  overweight: boolean;
  fclServicePreference: FclServicePreference;
  weightKg: string;
  airWeightUnit: AirWeightUnit;
  volumeCbm: string;
  dimensions: DimensionSet[];
  packagingType: PackagingType;
  stackable: boolean | null;
  freeTimeDays: string;
  specialRequirements: string;

  airPriority: AirPriority;
  airSpecialHandling: string;
  liveAnimals: boolean;
  freshFood: boolean;

  truckType: string;
  preferredServiceLevel: string;
  pickupDate: string;
  deliveryDate: string;
  multiStop: boolean;

  // Step 5: Routing, Financial Terms, Attachments & Notes
  routingPreference: RoutingPreferenceOption;
  paymentTerms: PaymentTermsOption;
  creditDays: string;
  blType: BillOfLadingOption;
  attachments: DraftFileItem[];
  notes: string;

  // Packing list metadata
  packingListFileName: string;
  packingListExtracted: boolean;
  packingListExtractedFields: string[];

  // Compatibility strings kept synced by helpers for drafts/summaries
  originCountry: string;
  originLocation: string;
  destinationLocation: string;
  originCodes: string[];
  destinationCodes: string[];
}

export type ValidationSection = "shipment" | "route" | "incoterm" | "cargo" | "terms";

export interface ValidationIssue {
  field: string;
  section: ValidationSection;
  messageEn: string;
  messageAr: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
}

export interface CompletenessResult {
  percent: number;
  isComplete: boolean;
  hintEn: string;
  hintAr: string;
  missingFields: string[];
}

export type ImportIncotermPointType =
  | "supplier_pickup"
  | "loading_port"
  | "destination_port"
  | "named_place"
  | "delivery_point"
  | "";

export interface PreviousShipmentCandidate {
  id: string;
  code: string;
  originEn?: string;
  destinationEn?: string;
  originAr?: string;
  destinationAr?: string;
  mode?: "sea" | "air" | "road";
  direction?: "Import" | "Export";
  subMode?: string;
  cargoNameEn?: string;
  isDraft?: boolean;
  rawRfq?: RfqRecord;
}

// ─────────────────────────────────────────────────────────────────────────────
// ID & DATE HELPERS
// ─────────────────────────────────────────────────────────────────────────────

let idCounter = 0;

export function createStableId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function createDimensionSet(seed?: string): DimensionSet {
  return {
    id: seed ? `dim-${seed}` : createStableId("dim"),
    length: "",
    width: "",
    height: "",
    unit: "cm",
  };
}

export function createFclContainerRow(
  size: ContainerSizeOption = "40' HC",
  qty = ""
): ContainerSpecRow {
  return {
    id: createStableId("cont"),
    size,
    qty,
    otherType: "",
    dimensions: [createDimensionSet()],
    photos: [],
  };
}

export function updateFclContainerRowSize(
  row: ContainerSpecRow,
  nextSize: ContainerSizeOption
): ContainerSpecRow {
  return {
    ...row,
    size: nextSize,
    otherType: nextSize === "Other" ? row.otherType : "",
    photos: isFclContainerPhotoEligible(nextSize) ? row.photos || [] : [],
  };
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function parsePositiveNumber(raw: string | number | undefined | null): number | null {
  if (raw === undefined || raw === null) return null;
  const cleaned = String(raw).replace(/,/g, "").trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

export function parsePositiveInteger(raw: string | number | undefined | null): number | null {
  const cleaned = String(raw ?? "").replace(/,/g, "").trim();
  if (!cleaned || !/^\d+$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isInteger(num) || num < 1) return null;
  return num;
}

// ─────────────────────────────────────────────────────────────────────────────
// FILE VALIDATION (Section 9)
// ─────────────────────────────────────────────────────────────────────────────

export type FileValidationResult =
  | { ok: true; mime: string; extension: FileExtension }
  | { ok: false; errorEn: string; errorAr: string };

export function validateUploadFile(file: { name: string; size: number }): FileValidationResult {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!(ALLOWED_FILE_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      ok: false,
      errorEn: `"${file.name}" is not supported. Allowed formats: PDF, JPG, JPEG, PNG, WEBP.`,
      errorAr: `الملف "${file.name}" غير مدعوم. الصيغ المسموحة: PDF, JPG, JPEG, PNG, WEBP.`,
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      errorEn: `"${file.name}" is empty.`,
      errorAr: `الملف "${file.name}" فارغ.`,
    };
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      errorEn: `"${file.name}" exceeds the 10 MB limit.`,
      errorAr: `حجم الملف "${file.name}" يتجاوز الحد الأقصى (10 ميجابايت).`,
    };
  }
  const safeExt = ext as FileExtension;
  return { ok: true, mime: EXTENSION_TO_MIME[safeExt], extension: safeExt };
}

export function validateCargoPhotoFile(file: { name: string; size: number }): FileValidationResult {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!(ALLOWED_PHOTO_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      ok: false,
      errorEn: `"${file.name}" is not supported. Allowed photo formats: JPG, JPEG, PNG, WEBP.`,
      errorAr: `الملف "${file.name}" غير مدعوم. صيغ الصور المسموحة: JPG, JPEG, PNG, WEBP.`,
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      errorEn: `"${file.name}" is empty.`,
      errorAr: `الملف "${file.name}" فارغ.`,
    };
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      errorEn: `"${file.name}" exceeds the 10 MB limit.`,
      errorAr: `حجم الصورة "${file.name}" يتجاوز الحد الأقصى (10 ميجابايت).`,
    };
  }
  const safeExt = ext as FileExtension;
  return { ok: true, mime: EXTENSION_TO_MIME[safeExt], extension: safeExt };
}

export function hasFreshAvailableMsds(files: DraftFileItem[]): boolean {
  return files.some(
    (f) => f.available === true && f.status !== "reconfirmation_required"
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DIMENSION & AIR WEIGHT CALCULATIONS (Sections 7 & 8)
// ─────────────────────────────────────────────────────────────────────────────

export function isDimensionSetComplete(d?: DimensionSet): boolean {
  if (!d) return false;
  if (d.unit !== "mm" && d.unit !== "cm" && d.unit !== "m") return false;
  return (
    parsePositiveNumber(d.length) !== null &&
    parsePositiveNumber(d.width) !== null &&
    parsePositiveNumber(d.height) !== null
  );
}

export function isDimensionSetStarted(d?: DimensionSet): boolean {
  if (!d) return false;
  return (
    String(d.length || "").trim() !== "" ||
    String(d.width || "").trim() !== "" ||
    String(d.height || "").trim() !== ""
  );
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Air weight estimate per Section 7:
 * - Convert each complete dimension set to cm (mm: 0.1, cm: 1, m: 100)
 * - Volumetric kg = sum((L_cm * W_cm * H_cm) / 6000) (unrounded for max comparison)
 * - Gross weight unit: `t` multiplied by 1000
 * - Both displayed values rounded to 1 decimal place
 */
export function calculateAirWeightEstimates(
  grossWeightRaw: string,
  unit: AirWeightUnit,
  dimensions: DimensionSet[]
): { volumetricKg: number; chargeableKg: number | null; grossKg: number | null } {
  const factorMap: Record<"mm" | "cm" | "m", number> = { mm: 0.1, cm: 1, m: 100 };
  const unroundedVolumetric = dimensions
    .filter(isDimensionSetComplete)
    .reduce((sum, d) => {
      const f = factorMap[d.unit];
      const l = parsePositiveNumber(d.length)! * f;
      const w = parsePositiveNumber(d.width)! * f;
      const h = parsePositiveNumber(d.height)! * f;
      return sum + (l * w * h) / 6000;
    }, 0);

  const rawNum = parsePositiveNumber(grossWeightRaw);
  const grossKg = rawNum !== null ? (unit === "t" ? rawNum * 1000 : rawNum) : null;

  const volumetricKg = round1(unroundedVolumetric);
  const chargeableKg =
    grossKg !== null
      ? round1(Math.max(grossKg, unroundedVolumetric))
      : unroundedVolumetric > 0
      ? round1(unroundedVolumetric)
      : null;

  return { volumetricKg, chargeableKg, grossKg };
}

/** Sums total CBM across complete dimension sets (display helper only). */
export function computeTotalCbmFromDimensions(dimensions: DimensionSet[]): number | null {
  const complete = dimensions.filter(isDimensionSetComplete);
  if (complete.length === 0) return null;
  const factorMap: Record<"mm" | "cm" | "m", number> = { mm: 0.001, cm: 0.01, m: 1 };
  const total = complete.reduce((sum, d) => {
    const f = factorMap[d.unit];
    const l = parsePositiveNumber(d.length)! * f;
    const w = parsePositiveNumber(d.width)! * f;
    const h = parsePositiveNumber(d.height)! * f;
    return sum + l * w * h;
  }, 0);
  return Math.round(total * 1000) / 1000;
}

// ─────────────────────────────────────────────────────────────────────────────
// LOCATION TYPE & INCOTERM RULES (Sections 3, 4 & 5)
// ─────────────────────────────────────────────────────────────────────────────

export function getAllowedArrivalLocationTypes(
  mode: FreightMode
): Array<"port" | "airport" | "city"> {
  if (mode === "sea") return ["port"];
  if (mode === "air") return ["airport"];
  if (mode === "road") return ["city", "port", "airport"];
  return ["port"];
}

export function getAllowedDepartureLocationTypes(
  mode: FreightMode
): Array<"port" | "airport" | "city"> {
  if (mode === "sea") return ["port"];
  if (mode === "air") return ["airport"];
  if (mode === "road") return ["city", "port"];
  return ["port"];
}

export function getExportControlledDepartureType(
  mode: FreightMode
): "port" | "airport" | "terminal" {
  if (mode === "air") return "airport";
  if (mode === "road") return "terminal";
  return "port";
}

export function getImportIncotermPointType(term: string): ImportIncotermPointType {
  const t = term.toUpperCase();
  if (t === "EXW" || t === "FCA") return "supplier_pickup";
  if (t === "FAS" || t === "FOB") return "loading_port";
  if (t === "CFR" || t === "CIF") return "destination_port";
  if (t === "CPT" || t === "CIP" || t === "DPU") return "named_place";
  if (t === "DAP" || t === "DDP") return "delivery_point";
  return "";
}

/**
 * Hub classification per Section 5:
 * - Only arrival delivery can be a Hub.
 * - First stored destination location controls classification.
 * - Sea: port | Air: airport | Road: port or airport.
 */
export function isExportDestinationHub(d: NewRequestDraftState): boolean {
  if (d.destinationType !== "arrival" || d.destinationLocations.length === 0) {
    return false;
  }
  const first = d.destinationLocations[0];
  if (d.freightMode === "sea") return first.type === "port";
  if (d.freightMode === "air") return first.type === "airport";
  if (d.freightMode === "road") return first.type === "port" || first.type === "airport";
  return false;
}

/**
 * Computes exact allowed Incoterms (Spider Application Spec v1.0, Sections 9 & 10):
 * - Import Sea: EXW, FCA, FAS, FOB
 * - Import Air: EXW, FCA, FAS, FOB
 * - Import Road: EXW, FCA, FAS, FOB, CFR, CIF, CPT, CIP (excludes DPU, DAP, DDP)
 * - Export (requires operatingCountryCode, destinationCountry, destinationType & first arrival point):
 *   - Same country + Hub: FAS, FOB
 *   - Same country + Non-hub / address: FCA
 *   - Different country + Hub: CFR, CIF
 *   - Different country + Non-hub / address: CPT, CIP, DPU, DAP, DDP
 *   - No EXW.
 */
export function getAllowedIncotermsForDraft(d: NewRequestDraftState): string[] {
  if (!d.operationType || !d.freightMode || !d.destinationType) {
    return [];
  }

  if (d.operationType === "export") {
    if (!d.operatingCountryCode || !d.destinationCountry) return [];
    if (d.destinationType === "arrival" && d.destinationLocations.length === 0) {
      return [];
    }
    const sameCountry = d.destinationCountry === d.operatingCountryCode;
    const isHub = isExportDestinationHub(d);
    if (sameCountry) {
      if (isHub) {
        return ["FAS", "FOB"];
      }
      return ["FCA"];
    }
    if (isHub) {
      return ["CFR", "CIF"];
    }
    return ["CPT", "CIP", "DPU", "DAP", "DDP"];
  }

  // Import rules (Section 9)
  if (d.freightMode === "sea") {
    return ["EXW", "FCA", "FAS", "FOB"];
  }
  if (d.freightMode === "air") {
    return ["EXW", "FCA", "FAS", "FOB"];
  }
  return ["EXW", "FCA", "FAS", "FOB", "CFR", "CIF", "CPT", "CIP"];
}

export function isRouteReadyForCargoDisclosure(d: NewRequestDraftState): boolean {
  const needsSubtype = d.freightMode === "sea" || d.freightMode === "road";
  return (
    Boolean(d.operationType) &&
    Boolean(d.freightMode) &&
    (!needsSubtype || Boolean(d.shipmentSubtype)) &&
    Boolean(d.destinationType) &&
    Boolean(d.incoterm)
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPATIBILITY STRING SYNC
// ─────────────────────────────────────────────────────────────────────────────

function formatLocSummary(locs: SelectedTradeLocation[]): string {
  return locs
    .map((l) =>
      l.code && l.code !== l.countryCode && l.type !== "city"
        ? `${l.nameEn} (${l.code})`
        : l.nameEn
    )
    .join(", ");
}

export function syncCompatibilityStrings(d: NewRequestDraftState): NewRequestDraftState {
  const destLabel =
    d.destinationType === "address"
      ? d.destinationAddress.trim()
      : formatLocSummary(d.destinationLocations);
  const destCodes =
    d.destinationType === "arrival"
      ? d.destinationLocations.map((l) => l.code || l.id).filter(Boolean)
      : [];

  let originCountry = "";
  let originLocation = "";
  let originCodes: string[] = [];

  if (d.operationType === "export") {
    originCountry = d.operatingCountryCode;
    if (d.exportDepartureType === "address") {
      originLocation = d.exportDepartureAddress.trim();
    } else {
      originLocation = formatLocSummary(d.exportDepartureLocations);
      originCodes = d.exportDepartureLocations.map((l) => l.code || l.id).filter(Boolean);
    }
  } else {
    originCountry = d.incotermCountry;
    const pt = getImportIncotermPointType(d.incoterm);
    if (pt === "loading_port" || pt === "destination_port") {
      originLocation = formatLocSummary(d.incotermLocations);
      originCodes = d.incotermLocations.map((l) => l.code || l.id).filter(Boolean);
    } else {
      originLocation = d.incotermAddress.trim() || d.incotermLocationUrl.trim();
    }
  }

  return {
    ...d,
    originCountry,
    originLocation,
    originCodes,
    destinationLocation: destLabel,
    destinationCodes: destCodes,
  };
}

function pruneInvalidIncoterm(d: NewRequestDraftState): NewRequestDraftState {
  const allowed = getAllowedIncotermsForDraft(d);
  if (d.incoterm && !allowed.includes(d.incoterm)) {
    return {
      ...d,
      incoterm: "",
      incotermLocations: [],
      incotermAddress: "",
      incotermLocationUrl: "",
      exportDepartureType: "",
      exportDepartureLocations: [],
      exportDepartureAddress: "",
      exportDepartureLocationUrl: "",
    };
  }
  return d;
}

// ─────────────────────────────────────────────────────────────────────────────
// FRESH DRAFT & LEGACY NORMALIZATION
// ─────────────────────────────────────────────────────────────────────────────

export function createFreshDraft(
  companyCountryEn = "Egypt",
  operatingCountryCode = "EG"
): NewRequestDraftState {
  const base: NewRequestDraftState = {
    shipmentCode: "",
    operationType: "",
    freightMode: "",
    shipmentSubtype: "",

    companyLocation: companyCountryEn,
    operatingCountryCode,
    destinationType: "",
    destinationCountry: "",
    destinationLocations: [],
    destinationAddress: "",
    destinationLocationUrl: "",

    incoterm: "",
    incotermCountry: "",
    incotermLocations: [],
    incotermAddress: "",
    incotermLocationUrl: "",
    exportDepartureType: "",
    exportDepartureLocations: [],
    exportDepartureAddress: "",
    exportDepartureLocationUrl: "",

    commodity: "",
    hsCode: "",
    cargoReadyDate: "",
    isDangerous: false,
    msdsFiles: [],
    isRefrigerated: false,
    temperatureC: "",

    containers: [createFclContainerRow("40' HC", "")],
    overweight: false,
    fclServicePreference: "",
    weightKg: "",
    airWeightUnit: "kg",
    volumeCbm: "",
    dimensions: [createDimensionSet()],
    packagingType: "",
    stackable: null,
    freeTimeDays: "",
    specialRequirements: "",

    airPriority: "",
    airSpecialHandling: "",
    liveAnimals: false,
    freshFood: false,

    truckType: "",
    preferredServiceLevel: "",
    pickupDate: "",
    deliveryDate: "",
    multiStop: false,

    routingPreference: "",
    paymentTerms: "",
    creditDays: "",
    blType: "",
    attachments: [],
    notes: "",

    packingListFileName: "",
    packingListExtracted: false,
    packingListExtractedFields: [],

    originCountry: "",
    originLocation: "",
    destinationLocation: "",
    originCodes: [],
    destinationCodes: [],
  };
  return base;
}

function mapLegacyContainerSize(raw?: string): ContainerSizeOption {
  if (!raw) return "40' HC";
  if ((FCL_CONTAINER_CATALOG as string[]).includes(raw)) {
    return raw as ContainerSizeOption;
  }
  if (/reefer/i.test(raw)) return "Reefer";
  if (/20.*gp/i.test(raw)) return "20' GP";
  if (/40.*hc/i.test(raw)) return "40' HC";
  if (/40.*gp/i.test(raw)) return "40' GP";
  if (/flat/i.test(raw)) return "Flat Rack";
  if (/open/i.test(raw)) return "Open Top";
  if (/roro/i.test(raw)) return "RORO";
  return "Other";
}

function mapLegacyBlType(raw?: string): BillOfLadingOption {
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower === "original_bl" || lower.includes("original")) return "original_bl";
  if (lower === "sea_waybill" || lower.includes("waybill")) return "sea_waybill";
  if (lower === "telex_release" || lower.includes("telex")) return "telex_release";
  return "";
}

function mapLegacyPackaging(raw?: string): PackagingType {
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower === "pallets") return "pallets";
  if (lower === "cartons") return "cartons";
  if (lower === "crates" || lower.includes("box")) return "crates";
  return "";
}

/**
 * Safely migrates legacy saved drafts from localStorage (older v1/v2 schemas)
 * into the strict v2.0 NewRequestDraftState shape without crashing.
 */
export function normalizeLoadedDraft(
  raw: Record<string, unknown> | null | undefined,
  companyCountryEn: string,
  operatingCountryCode: string
): NewRequestDraftState {
  const fresh = createFreshDraft(companyCountryEn, operatingCountryCode);
  if (!raw || typeof raw !== "object") return fresh;

  const r = raw as Record<string, unknown>;
  const destTypeRaw = String(r.destinationType || "");
  const normalizedDestType: DestinationType =
    destTypeRaw === "port" || destTypeRaw === "arrival"
      ? "arrival"
      : destTypeRaw === "address"
      ? "address"
      : "";

  const sanitizeFileArray = (arr: unknown): DraftFileItem[] =>
    Array.isArray(arr)
      ? (arr as DraftFileItem[]).map((f) => ({
          ...f,
          previewUrl: undefined,
        }))
      : [];

  const containersRaw = Array.isArray(r.containers) ? r.containers : [];
  const containers: ContainerSpecRow[] =
    containersRaw.length > 0
      ? containersRaw.map((c) => {
          const item = (c || {}) as Record<string, unknown>;
          const dimsRaw = Array.isArray(item.dimensions) ? item.dimensions : [];
          const normalizedSize = mapLegacyContainerSize(String(item.size || item.type || "40' HC"));
          return {
            id: typeof item.id === "string" && item.id ? item.id : createStableId("cont"),
            size: normalizedSize,
            qty:
              item.qty !== undefined && item.qty !== null && String(item.qty).trim() !== ""
                ? String(item.qty)
                : "",
            otherType: typeof item.otherType === "string" ? item.otherType : "",
            dimensions:
              dimsRaw.length > 0
                ? (dimsRaw as DimensionSet[]).map((d) => ({
                    id: d?.id || createStableId("dim"),
                    length: String(d?.length || ""),
                    width: String(d?.width || ""),
                    height: String(d?.height || ""),
                    unit: d?.unit === "mm" || d?.unit === "m" ? d.unit : "cm",
                  }))
                : [createDimensionSet()],
            photos: isFclContainerPhotoEligible(normalizedSize)
              ? sanitizeFileArray(item.photos)
              : [],
          };
        })
      : fresh.containers;

  // Migrate flat dimLength/dimWidth/dimHeight if present
  let dimensions: DimensionSet[] = fresh.dimensions;
  if (Array.isArray(r.dimensions) && r.dimensions.length > 0) {
    dimensions = (r.dimensions as DimensionSet[]).map((d) => ({
      id: d?.id || createStableId("dim"),
      length: String(d?.length || ""),
      width: String(d?.width || ""),
      height: String(d?.height || ""),
      unit: d?.unit === "mm" || d?.unit === "m" ? d.unit : "cm",
    }));
  } else if (r.dimLength || r.dimWidth || r.dimHeight) {
    const unitRaw = String(r.dimUnit || "cm");
    dimensions = [
      {
        id: createStableId("dim"),
        length: String(r.dimLength || ""),
        width: String(r.dimWidth || ""),
        height: String(r.dimHeight || ""),
        unit: unitRaw === "mm" || unitRaw === "m" ? unitRaw : "cm",
      },
    ];
  }

  const destLocs: SelectedTradeLocation[] = Array.isArray(r.destinationLocations)
    ? (r.destinationLocations as SelectedTradeLocation[])
    : [];
  const incLocs: SelectedTradeLocation[] = Array.isArray(r.incotermLocations)
    ? (r.incotermLocations as SelectedTradeLocation[])
    : [];
  const expDepLocs: SelectedTradeLocation[] = Array.isArray(r.exportDepartureLocations)
    ? (r.exportDepartureLocations as SelectedTradeLocation[])
    : [];

  const mode = (r.freightMode === "sea" || r.freightMode === "air" || r.freightMode === "road"
    ? r.freightMode
    : "") as FreightMode;
  const op = (r.operationType === "import" || r.operationType === "export"
    ? r.operationType
    : "") as OperationType;

  const merged: NewRequestDraftState = {
    ...fresh,
    shipmentCode: String(r.shipmentCode || ""),
    operationType: op,
    freightMode: mode,
    shipmentSubtype:
      r.shipmentSubtype === "FCL" ||
      r.shipmentSubtype === "LCL" ||
      r.shipmentSubtype === "FTL" ||
      r.shipmentSubtype === "LTL"
        ? r.shipmentSubtype
        : "",
    companyLocation: String(r.companyLocation || companyCountryEn),
    operatingCountryCode: String(r.operatingCountryCode || operatingCountryCode),
    destinationType: normalizedDestType,
    destinationCountry: String(r.destinationCountry || (op === "import" ? operatingCountryCode : "")),
    destinationLocations: destLocs,
    destinationAddress: String(r.destinationAddress || ""),
    destinationLocationUrl: String(r.destinationLocationUrl || ""),
    incoterm: String(r.incoterm || ""),
    incotermCountry: String(r.incotermCountry || r.originCountry || ""),
    incotermLocations: incLocs,
    incotermAddress: String(r.incotermAddress || ""),
    incotermLocationUrl: String(r.incotermLocationUrl || ""),
    exportDepartureType:
      r.exportDepartureType === "port" ||
      r.exportDepartureType === "airport" ||
      r.exportDepartureType === "terminal" ||
      r.exportDepartureType === "address"
        ? r.exportDepartureType
        : "",
    exportDepartureLocations: expDepLocs,
    exportDepartureAddress: String(r.exportDepartureAddress || ""),
    exportDepartureLocationUrl: String(r.exportDepartureLocationUrl || ""),
    commodity: String(r.commodity || ""),
    hsCode: String(r.hsCode || ""),
    cargoReadyDate: String(r.cargoReadyDate || ""),
    isDangerous: Boolean(r.isDangerous),
    msdsFiles: sanitizeFileArray(r.msdsFiles),
    isRefrigerated: Boolean(r.isRefrigerated),
    temperatureC: String(r.temperatureC || ""),
    containers,
    overweight: Boolean(r.overweight),
    fclServicePreference:
      r.fclServicePreference === "liner" ||
      r.fclServicePreference === "nvocc" ||
      r.fclServicePreference === "both"
        ? r.fclServicePreference
        : "",
    weightKg: String(r.weightKg || ""),
    airWeightUnit: r.airWeightUnit === "t" ? "t" : "kg",
    volumeCbm: String(r.volumeCbm || ""),
    dimensions,
    packagingType: mapLegacyPackaging(String(r.packagingType || "")),
    stackable: typeof r.stackable === "boolean" ? r.stackable : null,
    freeTimeDays: String(r.freeTimeDays || ""),
    specialRequirements: String(r.specialRequirements || ""),
    airPriority:
      r.airPriority === "high" || r.airPriority === "medium" || r.airPriority === "low"
        ? r.airPriority
        : "",
    airSpecialHandling: String(r.airSpecialHandling || ""),
    liveAnimals: Boolean(r.liveAnimals),
    freshFood: Boolean(r.freshFood),
    truckType: String(r.truckType || ""),
    preferredServiceLevel: String(r.preferredServiceLevel || ""),
    pickupDate: String(r.pickupDate || ""),
    deliveryDate: String(r.deliveryDate || ""),
    multiStop: Boolean(r.multiStop),
    routingPreference:
      r.routingPreference === "direct" ||
      r.routingPreference === "transit" ||
      r.routingPreference === "both"
        ? r.routingPreference
        : "",
    paymentTerms:
      r.paymentTerms === "cash" || r.paymentTerms === "credit" ? r.paymentTerms : "",
    creditDays: String(r.creditDays || ""),
    blType: mode === "sea" ? mapLegacyBlType(String(r.blType || "")) : "",
    attachments: sanitizeFileArray(r.attachments),
    notes: String(r.notes || ""),
    packingListFileName: String(r.packingListFileName || ""),
    packingListExtracted: Boolean(r.packingListExtracted),
    packingListExtractedFields: Array.isArray(r.packingListExtractedFields)
      ? (r.packingListExtractedFields as string[])
      : [],
  };

  return syncCompatibilityStrings(pruneInvalidIncoterm(merged));
}

// ─────────────────────────────────────────────────────────────────────────────
// PURE STATE TRANSITION & INVALIDATION HELPERS (Sections 3, 4, 5 & 11)
// ─────────────────────────────────────────────────────────────────────────────

export function applyOperationTypeChange(
  draft: NewRequestDraftState,
  operationType: OperationType
): NewRequestDraftState {
  if (draft.operationType === operationType) return draft;
  return syncCompatibilityStrings({
    ...draft,
    operationType,
    destinationType: "",
    destinationCountry:
      operationType === "import" ? draft.operatingCountryCode : "",
    destinationLocations: [],
    destinationAddress: "",
    destinationLocationUrl: "",
    incoterm: "",
    incotermCountry: "",
    incotermLocations: [],
    incotermAddress: "",
    incotermLocationUrl: "",
    exportDepartureType: "",
    exportDepartureLocations: [],
    exportDepartureAddress: "",
    exportDepartureLocationUrl: "",
  });
}

export function applyModeChange(
  draft: NewRequestDraftState,
  mode: FreightMode
): NewRequestDraftState {
  if (draft.freightMode === mode) return draft;

  const allowedArrival = getAllowedArrivalLocationTypes(mode);
  const allowedDep = getAllowedDepartureLocationTypes(mode);

  const filteredDestLocs = draft.destinationLocations.filter((l) =>
    allowedArrival.includes(l.type)
  );
  const filteredIncLocs = draft.incotermLocations.filter((l) =>
    allowedDep.includes(l.type)
  );
  const filteredExpDepLocs = draft.exportDepartureLocations.filter((l) =>
    allowedDep.includes(l.type)
  );

  const validSubtype: ShipmentSubtype =
    mode === "sea" && (draft.shipmentSubtype === "FCL" || draft.shipmentSubtype === "LCL")
      ? draft.shipmentSubtype
      : mode === "road" && (draft.shipmentSubtype === "FTL" || draft.shipmentSubtype === "LTL")
      ? draft.shipmentSubtype
      : "";

  const isEnteringSea = mode === "sea";
  const isEnteringAir = mode === "air";

  const next: NewRequestDraftState = {
    ...draft,
    freightMode: mode,
    shipmentSubtype: validSubtype,
    destinationLocations: filteredDestLocs,
    incotermLocations: filteredIncLocs,
    exportDepartureType: "",
    exportDepartureLocations: filteredExpDepLocs,
    exportDepartureAddress: "",
    exportDepartureLocationUrl: "",
    // Strip B/L when leaving Sea
    blType: isEnteringSea ? draft.blType : "",
    // Strip Air priority & flags outside Air
    airPriority: isEnteringAir ? draft.airPriority : "",
    airSpecialHandling: isEnteringAir ? draft.airSpecialHandling : "",
    liveAnimals: isEnteringAir ? draft.liveAnimals : false,
    freshFood: isEnteringAir ? draft.freshFood : false,
    airWeightUnit: isEnteringAir ? draft.airWeightUnit : "kg",
    // Reset routing when entering Air (requires priority first)
    routingPreference: isEnteringAir ? "" : draft.routingPreference,
    // Strip packaging/stackable when entering Sea (FCL strips them; LCL user explicitly chooses)
    packagingType: isEnteringSea ? "" : draft.packagingType,
    stackable: isEnteringSea ? null : draft.stackable,
  };

  return syncCompatibilityStrings(pruneInvalidIncoterm(next));
}

export function applySubtypeChange(
  draft: NewRequestDraftState,
  subtype: ShipmentSubtype
): NewRequestDraftState {
  const isSeaFcl = draft.freightMode === "sea" && subtype === "FCL";
  const next: NewRequestDraftState = {
    ...draft,
    shipmentSubtype: subtype,
    containers:
      isSeaFcl && draft.containers.length === 0
        ? [createFclContainerRow("40' HC", "")]
        : draft.containers,
    dimensions:
      !isSeaFcl && draft.dimensions.length === 0
        ? [createDimensionSet()]
        : draft.dimensions,
    ...(isSeaFcl ? { packagingType: "" as PackagingType, stackable: null } : {}),
  };
  return syncCompatibilityStrings(next);
}

export function applyCompanyLocationChange(
  draft: NewRequestDraftState,
  countryEn: string,
  isoCode: string
): NewRequestDraftState {
  const isImport = draft.operationType === "import";
  const next: NewRequestDraftState = {
    ...draft,
    companyLocation: countryEn,
    operatingCountryCode: isoCode,
    exportDepartureLocations: [],
    exportDepartureAddress: "",
    exportDepartureLocationUrl: "",
    incotermLocations: [],
    ...(isImport
      ? {
          destinationCountry: isoCode,
          destinationLocations: [],
          destinationAddress: "",
          destinationLocationUrl: "",
        }
      : {}),
  };
  return syncCompatibilityStrings(pruneInvalidIncoterm(next));
}

export function applyDestinationCountryChange(
  draft: NewRequestDraftState,
  isoCode: string
): NewRequestDraftState {
  const next: NewRequestDraftState = {
    ...draft,
    destinationCountry: isoCode,
    destinationLocations: [],
    destinationAddress: "",
    destinationLocationUrl: "",
  };
  return syncCompatibilityStrings(pruneInvalidIncoterm(next));
}

export function applyDestinationTypeChange(
  draft: NewRequestDraftState,
  destType: DestinationType
): NewRequestDraftState {
  const next: NewRequestDraftState = {
    ...draft,
    destinationType: destType,
    destinationLocations: [],
    ...(destType !== "address"
      ? { destinationAddress: "", destinationLocationUrl: "" }
      : {}),
  };
  return syncCompatibilityStrings(pruneInvalidIncoterm(next));
}

export function applyDestinationLocationsChange(
  draft: NewRequestDraftState,
  locs: SelectedTradeLocation[]
): NewRequestDraftState {
  const next: NewRequestDraftState = {
    ...draft,
    destinationLocations: locs,
  };
  return syncCompatibilityStrings(pruneInvalidIncoterm(next));
}

export function applyIncotermChange(
  draft: NewRequestDraftState,
  term: string
): NewRequestDraftState {
  const pt = getImportIncotermPointType(term);
  const next: NewRequestDraftState = {
    ...draft,
    incoterm: term,
    incotermLocations: [],
    incotermAddress: "",
    incotermLocationUrl: "",
    incotermCountry:
      draft.operationType === "import"
        ? pt === "destination_port"
          ? draft.destinationCountry || draft.operatingCountryCode
          : draft.incotermCountry
        : "",
  };
  return syncCompatibilityStrings(next);
}

export function applyExportDepartureTypeChange(
  draft: NewRequestDraftState,
  depType: ExportDepartureType
): NewRequestDraftState {
  return syncCompatibilityStrings({
    ...draft,
    exportDepartureType: depType,
    exportDepartureLocations: [],
    exportDepartureAddress: "",
    exportDepartureLocationUrl: "",
  });
}

export function applyAirPriorityChange(
  draft: NewRequestDraftState,
  priority: AirPriority
): NewRequestDraftState {
  let routingPreference: RoutingPreferenceOption = draft.routingPreference;
  if (priority === "high" || priority === "medium") {
    routingPreference = "direct";
  } else if (!priority) {
    routingPreference = "";
  }
  return {
    ...draft,
    airPriority: priority,
    routingPreference,
  };
}

export function applyDangerousToggle(
  draft: NewRequestDraftState,
  isDangerous: boolean
): NewRequestDraftState {
  return {
    ...draft,
    isDangerous,
    msdsFiles: isDangerous ? draft.msdsFiles : [],
  };
}

export function applyRefrigeratedToggle(
  draft: NewRequestDraftState,
  isRefrigerated: boolean
): NewRequestDraftState {
  return {
    ...draft,
    isRefrigerated,
    temperatureC: isRefrigerated ? draft.temperatureC : "",
  };
}

export function applyPaymentTermsChange(
  draft: NewRequestDraftState,
  paymentTerms: PaymentTermsOption
): NewRequestDraftState {
  return {
    ...draft,
    paymentTerms,
    creditDays: paymentTerms === "cash" ? "" : draft.creditDays,
  };
}

export function addFclContainerRow(
  containers: ContainerSpecRow[]
): ContainerSpecRow[] {
  const used = new Set(containers.map((c) => c.size));
  const nextSize =
    FCL_CONTAINER_CATALOG.find((s) => !used.has(s)) || "Other";
  return [...containers, createFclContainerRow(nextSize, "")];
}

// ─────────────────────────────────────────────────────────────────────────────
// FULL BRANCH-AWARE VALIDATION (Sections 3–10 & 13)
// ─────────────────────────────────────────────────────────────────────────────

export function validateDraftForReview(
  d: NewRequestDraftState,
  todayIso: string = getTodayIsoDate()
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const push = (
    field: string,
    section: ValidationSection,
    messageEn: string,
    messageAr: string
  ) => {
    errors.push({ field, section, messageEn, messageAr });
  };

  // 1. Operation, Mode, Subtype
  if (!d.operationType) {
    push(
      "operationType",
      "shipment",
      "Select operation type (Import or Export).",
      "اختر نوع العملية (استيراد أو تصدير)."
    );
  }
  if (!d.freightMode) {
    push(
      "freightMode",
      "shipment",
      "Select a freight mode (Sea, Air, or Road).",
      "اختر وسيلة الشحن (بحري أو جوي أو بري)."
    );
  }
  const needsSubtype = d.freightMode === "sea" || d.freightMode === "road";
  if (needsSubtype && !d.shipmentSubtype) {
    push(
      "shipmentSubtype",
      "shipment",
      d.freightMode === "sea"
        ? "Select Sea shipment type (FCL or LCL)."
        : "Select Road shipment type (FTL or LTL).",
      d.freightMode === "sea"
        ? "اختر نوع الشحن البحري (FCL أو LCL)."
        : "اختر نوع الشحن البري (FTL أو LTL)."
    );
  }

  // 2. Company Location & Destination
  if (!d.operatingCountryCode) {
    push(
      "companyLocation",
      "route",
      "Company location for this shipment is required.",
      "موقع الشركة لهذه الشحنة مطلوب."
    );
  }
  if (!d.destinationType) {
    push(
      "destinationType",
      "route",
      "Choose physical destination type (Arrival or Final Address).",
      "اختر نوع الوجهة (نقطة وصول أو عنوان نهائي)."
    );
  } else {
    if (d.operationType === "export" && !d.destinationCountry) {
      push(
        "destinationCountry",
        "route",
        "Destination country is required for Export.",
        "دولة الوجهة مطلوبة للتصدير."
      );
    }
    if (d.destinationType === "arrival") {
      if (d.destinationLocations.length === 0) {
        push(
          "destinationLocations",
          "route",
          "Select at least one accepted destination location.",
          "اختر موقع وصول مقبول واحداً على الأقل."
        );
      }
    } else if (d.destinationType === "address") {
      if (!d.destinationAddress.trim()) {
        push(
          "destinationAddress",
          "route",
          "Written final destination address is required.",
          "عنوان التسليم النهائي مطلوب."
        );
      }
      if (d.destinationLocationUrl.trim() && !isValidHttpUrl(d.destinationLocationUrl)) {
        push(
          "destinationLocationUrl",
          "route",
          "Destination location link must be a valid http(s) URL.",
          "رابط موقع الوجهة يجب أن يكون رابط http/https صحيحاً."
        );
      }
    }
  }

  // 3. Incoterm & Point Rules
  const allowedTerms = getAllowedIncotermsForDraft(d);
  if (!d.incoterm) {
    push(
      "incoterm",
      "incoterm",
      "Select an Incoterm.",
      "اختر شرط التسليم (Incoterm)."
    );
  } else if (allowedTerms.length > 0 && !allowedTerms.includes(d.incoterm)) {
    push(
      "incoterm",
      "incoterm",
      `Incoterm "${d.incoterm}" is not allowed for the selected direction, mode, and destination.`,
      `شرط التسليم "${d.incoterm}" غير متاح لاتجاه الشحنة والوسيلة والوجهة المختارة.`
    );
  }

  if (d.incoterm && d.operationType === "import") {
    const pt = getImportIncotermPointType(d.incoterm);
    if (!d.incotermCountry) {
      push(
        "incotermCountry",
        "incoterm",
        "Select the country for the Incoterm point.",
        "اختر دولة نقطة التسليم / الاستلام."
      );
    }
    if (pt === "loading_port") {
      if (d.incotermLocations.length === 0) {
        push(
          "incotermLocations",
          "incoterm",
          "Select at least one accepted departure point.",
          "اختر نقطة/ميناء تحميل مقبول واحداً على الأقل."
        );
      }
    } else if (pt === "destination_port") {
      if (d.incotermLocations.length === 0) {
        push(
          "incotermLocations",
          "incoterm",
          "Select the current / arrival port.",
          "اختر الميناء الحالي / ميناء الوصول."
        );
      }
    } else if (pt === "supplier_pickup" || pt === "named_place" || pt === "delivery_point") {
      const hasAddr = Boolean(d.incotermAddress.trim());
      const hasUrl = Boolean(d.incotermLocationUrl.trim());
      if (!hasAddr && !hasUrl) {
        push(
          "incotermAddress",
          "incoterm",
          "Enter a pickup / named place address or a location link.",
          "أدخل عنوان الاستلام / المكان المسمى أو رابط الموقع."
        );
      }
      if (hasUrl && !isValidHttpUrl(d.incotermLocationUrl)) {
        push(
          "incotermLocationUrl",
          "incoterm",
          "Pickup location link must be a valid http(s) URL.",
          "رابط موقع الاستلام يجب أن يكون رابط http/https صحيحاً."
        );
      }
    }
  } else if (d.incoterm && d.operationType === "export") {
    if (!d.exportDepartureType) {
      push(
        "exportDepartureType",
        "incoterm",
        "Select the actual departure / pickup point type.",
        "اختر نوع نقطة التحرك / الاستلام الفعلية."
      );
    } else if (d.exportDepartureType === "address") {
      if (!d.exportDepartureAddress.trim()) {
        push(
          "exportDepartureAddress",
          "incoterm",
          "Written departure / pickup address is required.",
          "عنوان التحرك / الاستلام مطلوب."
        );
      }
      if (
        d.exportDepartureLocationUrl.trim() &&
        !isValidHttpUrl(d.exportDepartureLocationUrl)
      ) {
        push(
          "exportDepartureLocationUrl",
          "incoterm",
          "Departure location link must be a valid http(s) URL.",
          "رابط موقع التحرك يجب أن يكون رابط http/https صحيحاً."
        );
      }
    } else if (d.exportDepartureLocations.length === 0) {
      push(
        "exportDepartureLocations",
        "incoterm",
        "Select at least one accepted departure location.",
        "اختر موقع تحرك مقبول واحداً على الأقل."
      );
    }
  }

  // 4. Common Cargo & Special Conditions
  if (!d.commodity.trim()) {
    push(
      "commodity",
      "cargo",
      "Commodity / cargo description is required.",
      "وصف البضاعة مطلوب."
    );
  }
  if (!d.cargoReadyDate) {
    push(
      "cargoReadyDate",
      "cargo",
      "Cargo ready date is required.",
      "تاريخ جاهزية البضاعة مطلوب."
    );
  } else if (d.cargoReadyDate < todayIso) {
    push(
      "cargoReadyDate",
      "cargo",
      "Cargo ready date cannot be before today.",
      "لا يمكن أن يكون تاريخ جاهزية البضاعة قبل اليوم."
    );
  }

  if (d.isDangerous && !hasFreshAvailableMsds(d.msdsFiles)) {
    push(
      "msdsFiles",
      "cargo",
      "Upload at least one valid, available MSDS file for dangerous goods.",
      "ارفق ملف MSDS واحد صالح ومتاح على الأقل للبضائع الخطرة."
    );
  }

  if (d.isRefrigerated && !d.temperatureC.trim()) {
    push(
      "temperatureC",
      "cargo",
      "Required temperature is mandatory for refrigerated cargo.",
      "درجة الحرارة المطلوبة إلزامية للبضاعة المبردة."
    );
  }

  // 5. Mode-Specific Cargo Validation
  const isSeaFcl = d.freightMode === "sea" && d.shipmentSubtype === "FCL";
  const isSeaLcl = d.freightMode === "sea" && d.shipmentSubtype === "LCL";
  const isAir = d.freightMode === "air";
  const isRoadFtl = d.freightMode === "road" && d.shipmentSubtype === "FTL";
  const isRoadLtl = d.freightMode === "road" && d.shipmentSubtype === "LTL";

  if (isSeaFcl) {
    if (d.containers.length === 0) {
      push(
        "containers",
        "cargo",
        "Add at least one container row.",
        "أضف بند حاوية واحد على الأقل."
      );
    }
    const weightTriggerSizes: ContainerSizeOption[] = [];
    for (let i = 0; i < d.containers.length; i += 1) {
      const row = d.containers[i];
      const rowLabelEn = `Container row ${i + 1}`;
      const rowLabelAr = `صف الحاوية ${i + 1}`;
      if (!row.size) {
        push(
          `container-${i}-size`,
          "cargo",
          `${rowLabelEn}: container type is required.`,
          `${rowLabelAr}: نوع الحاوية مطلوب.`
        );
      } else if (isFclContainerWeightRequired(row.size) && !weightTriggerSizes.includes(row.size)) {
        weightTriggerSizes.push(row.size);
      }
      if (parsePositiveInteger(row.qty) === null) {
        push(
          `container-${i}-qty`,
          "cargo",
          `${rowLabelEn}: quantity must be a positive integer (1 or more).`,
          `${rowLabelAr}: الكمية يجب أن تكون عدداً صحيحاً موجباً (1 فأكثر).`
        );
      }
      if (row.size === "Other" && !row.otherType.trim()) {
        push(
          `container-${i}-otherType`,
          "cargo",
          `${rowLabelEn}: specify the other container type.`,
          `${rowLabelAr}: حدد مواصفات الحاوية الأخرى.`
        );
      }
      const dims = row.dimensions || [];
      if (dims.some((dim) => isDimensionSetStarted(dim) && !isDimensionSetComplete(dim))) {
        push(
          `container-${i}-dimensions`,
          "cargo",
          `${rowLabelEn}: complete all started dimension sets (L, W, H > 0).`,
          `${rowLabelAr}: استكمل جميع حقول الأبعاد التي تم البدء بإدخالها.`
        );
      }
      if (isFclContainerDimensionsRequired(row.size) && !dims.some(isDimensionSetComplete)) {
        push(
          `container-${i}-dimensions`,
          "cargo",
          `${rowLabelEn}: ${row.size} requires at least one complete dimension set.`,
          `${rowLabelAr}: نوع ${row.size} يتطلب مجموعة أبعاد كاملة واحدة على الأقل.`
        );
      }
    }

    const weightRequired = weightTriggerSizes.length > 0 || d.overweight;
    if (weightRequired) {
      if (parsePositiveNumber(d.weightKg) === null) {
        const triggerLabel =
          weightTriggerSizes.length > 0
            ? weightTriggerSizes.join(", ")
            : "";
        push(
          "weightKg",
          "cargo",
          triggerLabel
            ? `Cargo weight (kg) is required for ${triggerLabel}.`
            : "Cargo weight (kg) is required when Overweight cargo is checked.",
          triggerLabel
            ? `وزن البضاعة (كجم) إلزامي عند اختيار ${triggerLabel}.`
            : "وزن البضاعة (كجم) إلزامي عند تفعيل خيار الوزن الزائد."
        );
      }
    } else if (d.weightKg.trim() && parsePositiveNumber(d.weightKg) === null) {
      push(
        "weightKg",
        "cargo",
        "Cargo weight must be a positive number.",
        "وزن البضاعة يجب أن يكون رقماً موجباً."
      );
    }

    if (d.volumeCbm.trim() && parsePositiveNumber(d.volumeCbm) === null) {
      push(
        "volumeCbm",
        "cargo",
        "Cargo volume (CBM) must be a positive number.",
        "حجم الشحنة (CBM) يجب أن يكون رقماً موجباً."
      );
    }

    if (!d.fclServicePreference) {
      push(
        "fclServicePreference",
        "cargo",
        "Select FCL service preference (Liner, NVOCC, or Both).",
        "اختر تفضيل خدمة FCL (خط ملاحي، NVOCC، أو كلاهما)."
      );
    }
  }

  if (isSeaLcl) {
    if (parsePositiveNumber(d.weightKg) === null) {
      push(
        "weightKg",
        "cargo",
        "Cargo weight (kg) is required for LCL.",
        "وزن البضاعة (كجم) مطلوب للشحن الجزئي LCL."
      );
    }
    if (parsePositiveNumber(d.volumeCbm) === null) {
      push(
        "volumeCbm",
        "cargo",
        "Cargo volume (CBM) must be a positive number for LCL.",
        "حجم الشحنة (CBM) مطلوب ويجب أن يكون موجباً لـ LCL."
      );
    }
    if (!d.dimensions.some(isDimensionSetComplete)) {
      push(
        "dimensions",
        "cargo",
        "At least one complete dimension set is required for LCL.",
        "مجموعة أبعاد كاملة واحدة على الأقل مطلوبة لـ LCL."
      );
    }
    if (!d.packagingType) {
      push(
        "packagingType",
        "cargo",
        "Packaging type is required for LCL.",
        "نوع التعبئة مطلوب لـ LCL."
      );
    }
    if (d.stackable === null) {
      push(
        "stackable",
        "cargo",
        "Indicate whether the cargo is stackable (Yes or No).",
        "حدد ما إذا كانت البضاعة قابلة للرص (نعم أو لا)."
      );
    }
  }

  if (isAir) {
    if (parsePositiveNumber(d.weightKg) === null) {
      push(
        "weightKg",
        "cargo",
        "Gross weight is required for Air freight.",
        "الوزن الإجمالي مطلوب للشحن الجوي."
      );
    }
    if (!d.dimensions.some(isDimensionSetComplete)) {
      push(
        "dimensions",
        "cargo",
        "At least one complete dimension set is required for Air freight.",
        "مجموعة أبعاد كاملة واحدة على الأقل مطلوبة للشحن الجوي."
      );
    }
    if (!d.packagingType) {
      push(
        "packagingType",
        "cargo",
        "Packaging type is required for Air freight.",
        "نوع التعبئة مطلوب للشحن الجوي."
      );
    }
    if (d.stackable === null) {
      push(
        "stackable",
        "cargo",
        "Indicate whether the cargo is stackable (Yes or No).",
        "حدد ما إذا كانت البضاعة قابلة للرص (نعم أو لا)."
      );
    }
    if (!d.airPriority) {
      push(
        "airPriority",
        "cargo",
        "Select Air freight priority (High, Medium, or Low).",
        "اختر أولوية الشحن الجوي (سريع، قياسي، أو اقتصادي)."
      );
    }
  }

  if (isRoadFtl) {
    if (!d.truckType.trim()) {
      push(
        "truckType",
        "cargo",
        "Truck type is required for FTL.",
        "نوع الشاحنة مطلوب للشاحنة الكاملة FTL."
      );
    }
    if (parsePositiveNumber(d.volumeCbm) === null) {
      push(
        "volumeCbm",
        "cargo",
        "Cargo volume (CBM) is required for FTL.",
        "حجم البضاعة (CBM) مطلوب لـ FTL."
      );
    }
    if (d.weightKg.trim() && parsePositiveNumber(d.weightKg) === null) {
      push(
        "weightKg",
        "cargo",
        "Cargo weight must be a positive number.",
        "وزن البضاعة يجب أن يكون رقماً موجباً."
      );
    }
    if (!d.packagingType) {
      push(
        "packagingType",
        "cargo",
        "Packaging type is required for FTL.",
        "نوع التعبئة مطلوب لـ FTL."
      );
    }
    if (d.stackable === null) {
      push(
        "stackable",
        "cargo",
        "Indicate whether the cargo is stackable (Yes or No).",
        "حدد ما إذا كانت البضاعة قابلة للرص (نعم أو لا)."
      );
    }
    if (!d.pickupDate) {
      push(
        "pickupDate",
        "cargo",
        "Pickup date is required for FTL.",
        "تاريخ التحميل مطلوب لـ FTL."
      );
    } else if (d.pickupDate < todayIso) {
      push(
        "pickupDate",
        "cargo",
        "Pickup date cannot be before today.",
        "لا يمكن أن يكون تاريخ التحميل قبل اليوم."
      );
    } else if (d.cargoReadyDate && d.pickupDate < d.cargoReadyDate) {
      push(
        "pickupDate",
        "cargo",
        "Pickup date cannot precede cargo ready date.",
        "لا يمكن أن يكون تاريخ التحميل قبل تاريخ جاهزية البضاعة."
      );
    }
    if (d.deliveryDate && d.pickupDate && d.deliveryDate < d.pickupDate) {
      push(
        "deliveryDate",
        "cargo",
        "Delivery date cannot precede pickup date.",
        "لا يمكن أن يكون تاريخ التسليم قبل تاريخ التحميل."
      );
    }
  }

  if (isRoadLtl) {
    if (parsePositiveNumber(d.weightKg) === null) {
      push(
        "weightKg",
        "cargo",
        "Total cargo weight (kg) is required for LTL.",
        "الوزن الإجمالي (كجم) مطلوب لـ LTL."
      );
    }
    if (parsePositiveNumber(d.volumeCbm) === null) {
      push(
        "volumeCbm",
        "cargo",
        "Total cargo volume (CBM) is required for LTL.",
        "الحجم الإجمالي (CBM) مطلوب لـ LTL."
      );
    }
    if (!d.dimensions.some(isDimensionSetComplete)) {
      push(
        "dimensions",
        "cargo",
        "At least one complete dimension set is required for LTL.",
        "مجموعة أبعاد كاملة واحدة على الأقل مطلوبة لـ LTL."
      );
    }
    if (!d.packagingType) {
      push(
        "packagingType",
        "cargo",
        "Packaging type is required for LTL.",
        "نوع التعبئة مطلوب لـ LTL."
      );
    }
    if (d.stackable === null) {
      push(
        "stackable",
        "cargo",
        "Indicate whether the cargo is stackable (Yes or No).",
        "حدد ما إذا كانت البضاعة قابلة للرص (نعم أو لا)."
      );
    }
    if (!d.pickupDate) {
      push(
        "pickupDate",
        "cargo",
        "Pickup date is required for LTL.",
        "تاريخ التحميل مطلوب لـ LTL."
      );
    } else if (d.pickupDate < todayIso) {
      push(
        "pickupDate",
        "cargo",
        "Pickup date cannot be before today.",
        "لا يمكن أن يكون تاريخ التحميل قبل اليوم."
      );
    } else if (d.cargoReadyDate && d.pickupDate < d.cargoReadyDate) {
      push(
        "pickupDate",
        "cargo",
        "Pickup date cannot precede cargo ready date.",
        "لا يمكن أن يكون تاريخ التحميل قبل تاريخ جاهزية البضاعة."
      );
    }
    if (d.deliveryDate && d.pickupDate && d.deliveryDate < d.pickupDate) {
      push(
        "deliveryDate",
        "cargo",
        "Delivery date cannot precede pickup date.",
        "لا يمكن أن يكون تاريخ التسليم قبل تاريخ التحميل."
      );
    }
    if (!d.preferredServiceLevel.trim()) {
      push(
        "preferredServiceLevel",
        "cargo",
        "Preferred service level is required for LTL.",
        "مستوى الخدمة المفضل مطلوب لـ LTL."
      );
    }
  }

  // Shared check: any started cargo-level dimension set must be complete
  if (!isSeaFcl && d.freightMode) {
    const hasPartial = d.dimensions.some(
      (dim) => isDimensionSetStarted(dim) && !isDimensionSetComplete(dim)
    );
    if (hasPartial) {
      push(
        "dimensions",
        "cargo",
        "Complete all started dimension sets (Length, Width, Height > 0).",
        "استكمل جميع مجموعات الأبعاد التي تم البدء بإدخالها (الطول، العرض، الارتفاع > 0)."
      );
    }
  }

  // 6. Routing Preference
  if (isAir) {
    if (d.airPriority === "low" && !d.routingPreference) {
      push(
        "routingPreference",
        "terms",
        "Select routing preference (Direct, Transit, or Both).",
        "اختر تفضيل المسار (مباشر، ترانزيت، أو كلاهما)."
      );
    }
  } else if (d.freightMode && !d.routingPreference) {
    push(
      "routingPreference",
      "terms",
      "Select routing preference (Direct, Transit, or Both).",
      "اختر تفضيل المسار (مباشر، ترانزيت، أو كلاهما)."
    );
  }

  // 7. Financial Terms
  if (d.freightMode === "sea" && !d.blType) {
    push(
      "blType",
      "terms",
      "Select Bill of Lading type for Sea freight.",
      "اختر نوع بوليصة الشحن للشحن البحري."
    );
  }
  if (!d.paymentTerms) {
    push(
      "paymentTerms",
      "terms",
      "Select payment type (Cash or Credit).",
      "اختر طريقة الدفع (كاش أو آجل)."
    );
  } else if (d.paymentTerms === "credit" && parsePositiveInteger(d.creditDays) === null) {
    push(
      "creditDays",
      "terms",
      "Credit days must be a positive integer (1 or more).",
      "أيام الائتمان يجب أن تكون عدداً صحيحاً موجباً (1 فأكثر)."
    );
  }

  return { valid: errors.length === 0, errors };
}

export function computeRequestCompleteness(
  d: NewRequestDraftState,
  todayIso: string = getTodayIsoDate()
): CompletenessResult {
  if (!d.operationType) {
    return {
      percent: 5,
      isComplete: false,
      hintEn: "Start with Import or Export",
      hintAr: "ابدأ باختيار استيراد أو تصدير",
      missingFields: ["operationType"],
    };
  }
  if (!d.freightMode) {
    return {
      percent: 15,
      isComplete: false,
      hintEn: "Choose a freight mode",
      hintAr: "اختر وسيلة الشحن",
      missingFields: ["freightMode"],
    };
  }
  const needsSubtype = d.freightMode === "sea" || d.freightMode === "road";
  if (needsSubtype && !d.shipmentSubtype) {
    return {
      percent: 25,
      isComplete: false,
      hintEn: d.freightMode === "sea" ? "Choose FCL or LCL" : "Choose FTL or LTL",
      hintAr:
        d.freightMode === "sea"
          ? "اختر حاوية كاملة FCL أو جزئية LCL"
          : "اختر شاحنة كاملة FTL أو جزئية LTL",
      missingFields: ["shipmentSubtype"],
    };
  }

  const validation = validateDraftForReview(d, todayIso);
  if (validation.valid) {
    return {
      percent: 100,
      isComplete: true,
      hintEn: "Ready for review",
      hintAr: "جاهز للمراجعة والإرسال",
      missingFields: [],
    };
  }

  const uniqueFields = Array.from(new Set(validation.errors.map((e) => e.field)));
  const totalCheckpoints = 12;
  const remaining = Math.min(totalCheckpoints - 3, uniqueFields.length);
  const percent = Math.max(
    30,
    Math.min(95, Math.round(((totalCheckpoints - remaining) / totalCheckpoints) * 100))
  );
  const first = validation.errors[0];
  return {
    percent,
    isComplete: false,
    hintEn: first.messageEn,
    hintAr: first.messageAr,
    missingFields: uniqueFields,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// PREVIOUS SHIPMENT ELIGIBILITY & CLONING (Section 9)
// ─────────────────────────────────────────────────────────────────────────────

const INELIGIBLE_STATUSES = new Set(["draft", "cancelled", "expired"]);

export function isEligiblePreviousShipment(s: PreviousShipmentCandidate): boolean {
  if (!s || s.isDraft) return false;
  const status = String(s.rawRfq?.status || "").toLowerCase();
  if (INELIGIBLE_STATUSES.has(status)) return false;

  const hasRoute =
    Boolean(s.rawRfq?.shipment?.common?.destinationLocationId) ||
    Boolean(s.rawRfq?.shipment?.common?.destinationAddress) ||
    Boolean(s.rawRfq?.shipment?.common?.acceptableDestinationLocationIds?.length) ||
    Boolean(s.rawRfq?.destination) ||
    Boolean(s.destinationEn);
  const hasOrigin =
    Boolean(s.rawRfq?.shipment?.common?.incotermLocationId) ||
    Boolean(s.rawRfq?.shipment?.common?.incotermAddress) ||
    Boolean(s.rawRfq?.shipment?.common?.exportDepartureAddress) ||
    Boolean(s.rawRfq?.shipment?.common?.acceptableDepartureLocationIds?.length) ||
    Boolean(s.rawRfq?.origin) ||
    Boolean(s.originEn);

  return hasRoute && hasOrigin;
}

export function clonePreviousShipmentToDraft(
  s: PreviousShipmentCandidate,
  companyCountryEn: string,
  operatingCountryCode: string
): NewRequestDraftState {
  const raw = s.rawRfq;
  const canon = raw?.shipment;
  const common = canon?.common;
  const specific = canon?.specific;

  const opType: OperationType =
    common?.operationType === "export" || s.direction === "Export"
      ? "export"
      : "import";
  const mode: FreightMode =
    s.mode === "air" || s.mode === "road" || s.mode === "sea" ? s.mode : "sea";
  const rawSub = String(specific?.shipmentType || s.subMode || "").toUpperCase();
  const subtype: ShipmentSubtype =
    mode === "sea" && (rawSub === "FCL" || rawSub === "LCL")
      ? (rawSub as ShipmentSubtype)
      : mode === "road" && (rawSub === "FTL" || rawSub === "LTL")
      ? (rawSub as ShipmentSubtype)
      : "";

  const clonedContainers: ContainerSpecRow[] =
    specific?.containers && specific.containers.length > 0
      ? specific.containers.map((c) => ({
          id: createStableId("cont"),
          size: mapLegacyContainerSize(c.type),
          qty: "", // Reset FCL quantities per Section 9
          otherType: c.otherType || "",
          dimensions:
            c.dimensions && c.dimensions.length > 0
              ? c.dimensions.map((d) => ({
                  id: createStableId("dim"),
                  length: String(d.length || ""),
                  width: String(d.width || ""),
                  height: String(d.height || ""),
                  unit: d.unit === "mm" || d.unit === "m" ? d.unit : "cm",
                }))
              : [createDimensionSet()],
          photos: [],
        }))
      : [createFclContainerRow("40' HC", "")];

  const clonedDimensions: DimensionSet[] =
    specific?.dimensions && specific.dimensions.length > 0
      ? specific.dimensions.map((d) => ({
          id: createStableId("dim"),
          length: String(d.length || ""),
          width: String(d.width || ""),
          height: String(d.height || ""),
          unit: d.unit === "mm" || d.unit === "m" ? d.unit : "cm",
        }))
      : [createDimensionSet()];

  const destCountry =
    opType === "import"
      ? operatingCountryCode
      : common?.destinationCountryId || raw?.destinationCode || "";

  const destType: DestinationType =
    common?.deliveryType === "address"
      ? "address"
      : common?.deliveryType === "arrival" || s.destinationEn || raw?.destination
      ? "arrival"
      : "";

  const fallbackDestType: "port" | "airport" | "city" =
    mode === "air" ? "airport" : mode === "road" ? "city" : "port";
  const destLocations: SelectedTradeLocation[] =
    destType === "arrival"
      ? common?.acceptableDestinationLocationIds &&
        common.acceptableDestinationLocationIds.length > 0
        ? common.acceptableDestinationLocationIds.map((val) => ({
            id: val,
            code: val,
            nameEn: val,
            nameAr: val,
            type: fallbackDestType,
            countryCode: destCountry,
          }))
        : s.destinationEn || raw?.destination
        ? [
            {
              id: s.destinationEn || raw?.destination || "",
              code: "",
              nameEn: s.destinationEn || raw?.destination || "",
              nameAr: s.destinationAr || s.destinationEn || raw?.destination || "",
              type: fallbackDestType,
              countryCode: destCountry,
            },
          ]
        : []
      : [];

  const wasDg = specific?.dangerousGoods === "yes";
  const copiedMsds: DraftFileItem[] = wasDg
    ? canon?.msds && canon.msds.length > 0
      ? canon.msds.map((m) => ({
          id: createStableId("msds"),
          name: m.name,
          size: m.size,
          type: m.type || "application/pdf",
          category: "msds",
          uploadedAt: m.uploadedAt || new Date().toISOString(),
          status: "reconfirmation_required",
          available: false, // Must re-upload fresh MSDS per Section 9
          visibility: "invited_providers",
          storageReference: undefined,
        }))
      : [
          {
            id: createStableId("msds"),
            name: "Previous_MSDS_reupload_required.pdf",
            size: 0,
            type: "application/pdf",
            category: "msds",
            uploadedAt: new Date().toISOString(),
            status: "reconfirmation_required",
            available: false,
            visibility: "invited_providers",
            storageReference: undefined,
          },
        ]
    : [];

  const retainedBl: BillOfLadingOption =
    mode === "sea" ? mapLegacyBlType(canon?.paymentTerms?.billOfLadingType) : "";

  const isAir = mode === "air";
  const airPriority: AirPriority =
    isAir &&
    (specific?.priority === "high" ||
      specific?.priority === "medium" ||
      specific?.priority === "low")
      ? specific.priority
      : "";

  const base: NewRequestDraftState = {
    ...createFreshDraft(companyCountryEn, operatingCountryCode),
    operationType: opType,
    freightMode: mode,
    shipmentSubtype: subtype,
    destinationType: destType,
    destinationCountry: destCountry,
    destinationLocations: destLocations,
    destinationAddress: destType === "address" ? common?.destinationAddress || s.destinationEn || "" : "",
    destinationLocationUrl: common?.destinationLocationUrl || "",
    incoterm: common?.incoterm || raw?.incoterm || "",
    incotermCountry: opType === "import" ? common?.incotermCountryId || raw?.originCode || "" : "",
    incotermAddress: common?.incotermAddress || "",
    incotermLocationUrl: common?.incotermLocationUrl || "",
    exportDepartureType:
      opType === "export"
        ? common?.exportDepartureType || ""
        : "",
    exportDepartureAddress: opType === "export" ? common?.exportDepartureAddress || "" : "",
    exportDepartureLocationUrl: opType === "export" ? common?.exportDepartureLocationUrl || "" : "",
    commodity: common?.cargo || s.cargoNameEn || "",
    hsCode: common?.hsCode || "",
    cargoReadyDate: "", // Reset per Section 9
    isDangerous: wasDg,
    msdsFiles: copiedMsds,
    isRefrigerated: specific?.refrigeratedCargo === "yes",
    temperatureC:
      specific?.refrigeratedCargo === "yes" ? specific?.requiredTemperature || "" : "",
    containers: clonedContainers,
    overweight: specific?.overweightStatus === "overweight",
    fclServicePreference: specific?.fclServicePreference || "",
    weightKg: specific?.grossWeight || specific?.cargoWeight || (raw?.weightKg ? String(raw.weightKg) : ""),
    airWeightUnit: "kg",
    volumeCbm: specific?.cargoVolume || (raw?.volumeCbm ? String(raw.volumeCbm) : ""),
    dimensions: clonedDimensions,
    packagingType: mode === "sea" && subtype === "FCL" ? "" : mapLegacyPackaging(specific?.packageType),
    stackable:
      mode === "sea" && subtype === "FCL"
        ? null
        : typeof specific?.stackable === "boolean"
        ? specific.stackable
        : null,
    airPriority,
    airSpecialHandling: isAir ? specific?.specialHandling || "" : "",
    liveAnimals: isAir ? Boolean(specific?.liveAnimals) : false,
    freshFood: isAir ? Boolean(specific?.freshFood) : false,
    truckType: specific?.truckType || "",
    preferredServiceLevel: specific?.preferredServiceLevel || "",
    pickupDate: "", // Reset per production policy
    deliveryDate: "", // Reset per production policy
    multiStop: Boolean(specific?.multiStop),
    routingPreference:
      isAir && (airPriority === "high" || airPriority === "medium")
        ? "direct"
        : common?.routingPreference || "",
    paymentTerms: "", // Reset per Section 9
    creditDays: "", // Reset per Section 9
    blType: retainedBl, // Retain valid Sea B/L per Section 9
    attachments: [], // Reset general attachments per Section 9
    notes: common?.notes || raw?.clientNotes || "",
  };

  return syncCompatibilityStrings(pruneInvalidIncoterm(base));
}

// ─────────────────────────────────────────────────────────────────────────────
// CANONICAL PAYLOAD BUILDER (Section 11 — strips inactive branch fields)
// ─────────────────────────────────────────────────────────────────────────────

export function buildCanonicalShipmentPayload(
  d: NewRequestDraftState,
  uploadedAttachments: CanonicalAttachment[] = [],
  uploadedMsds: CanonicalMsds[] = [],
  uploadedCargoPhotosByRowId: Record<string, CanonicalAttachment[]> = {}
): CanonicalShipmentData {
  const mode = (d.freightMode || "sea") as "sea" | "air" | "road";
  const isSea = mode === "sea";
  const isSeaFcl = isSea && d.shipmentSubtype === "FCL";
  const isSeaLcl = isSea && d.shipmentSubtype === "LCL";
  const isAir = mode === "air";
  const isRoad = mode === "road";
  const isExport = d.operationType === "export";

  const destIds =
    d.destinationType === "arrival"
      ? d.destinationLocations.map((l) => l.code || l.id || l.nameEn)
      : [];

  const depIds = isExport
    ? d.exportDepartureType !== "address"
      ? d.exportDepartureLocations.map((l) => l.code || l.id || l.nameEn)
      : []
    : d.incotermLocations.map((l) => l.code || l.id || l.nameEn);

  const importPt = isExport ? "export_delivery" : getImportIncotermPointType(d.incoterm);

  const activeDims = d.dimensions.filter(isDimensionSetComplete);
  const effectiveRouting: "direct" | "transit" | "both" =
    isAir && (d.airPriority === "high" || d.airPriority === "medium")
      ? "direct"
      : (d.routingPreference || "both");

  const airEst = isAir
    ? calculateAirWeightEstimates(d.weightKg, d.airWeightUnit, d.dimensions)
    : null;

  const finalNotes = isAir
    ? undefined
    : [
        d.notes.trim(),
        d.freeTimeDays.trim() && isSea
          ? `Requested free time: ${d.freeTimeDays.trim()} days`
          : "",
      ]
        .filter(Boolean)
        .join(" | ") || undefined;

  const common: CanonicalShipmentData["common"] = {
    mode,
    shipmentCode: d.shipmentCode.trim() || undefined,
    operationType: d.operationType || "import",
    operatingCountryId: d.operatingCountryCode,
    deliveryType: d.destinationType === "address" ? "address" : "arrival",
    destinationCountryId: isExport ? d.destinationCountry : d.operatingCountryCode,
    acceptableDestinationLocationIds: destIds,
    destinationLocationId:
      d.destinationType === "arrival" ? destIds[0] || undefined : undefined,
    destinationAddress:
      d.destinationType === "address" ? d.destinationAddress.trim() : undefined,
    destinationLocationUrl:
      d.destinationType === "address" && d.destinationLocationUrl.trim()
        ? d.destinationLocationUrl.trim()
        : undefined,
    incoterm: d.incoterm,
    incotermPointType: importPt || undefined,
    ...(isExport
      ? {
          exportDepartureType: d.exportDepartureType || undefined,
          acceptableDepartureLocationIds:
            d.exportDepartureType !== "address" ? depIds : [],
          exportDepartureAddress:
            d.exportDepartureType === "address"
              ? d.exportDepartureAddress.trim()
              : undefined,
          exportDepartureLocationUrl:
            d.exportDepartureType === "address" && d.exportDepartureLocationUrl.trim()
              ? d.exportDepartureLocationUrl.trim()
              : undefined,
        }
      : {
          incotermCountryId: d.incotermCountry || undefined,
          acceptableDepartureLocationIds:
            importPt === "loading_port" ? depIds : [],
          incotermLocationId:
            importPt === "loading_port" || importPt === "destination_port"
              ? depIds[0] || undefined
              : undefined,
          incotermAddress:
            (importPt === "supplier_pickup" ||
              importPt === "named_place" ||
              importPt === "delivery_point") &&
            d.incotermAddress.trim()
              ? d.incotermAddress.trim()
              : undefined,
          incotermLocationUrl:
            (importPt === "supplier_pickup" ||
              importPt === "named_place" ||
              importPt === "delivery_point") &&
            d.incotermLocationUrl.trim()
              ? d.incotermLocationUrl.trim()
              : undefined,
        }),
    cargo: d.commodity.trim(),
    hsCode: d.hsCode.trim() || undefined,
    ready: d.cargoReadyDate,
    routingPreference: effectiveRouting,
    notes: finalNotes,
  };

  const allCargoPhotos: CanonicalAttachment[] = [];

  const specific: CanonicalShipmentData["specific"] = {
    shipmentType: isSea
      ? ((d.shipmentSubtype.toLowerCase() as "fcl" | "lcl") || "")
      : isRoad
      ? ((d.shipmentSubtype.toLowerCase() as "ftl" | "ltl") || "")
      : "",
    dangerousGoods: d.isDangerous ? "yes" : "no",
    refrigeratedCargo: d.isRefrigerated ? "yes" : "no",
    requiredTemperature: d.isRefrigerated ? d.temperatureC.trim() : undefined,
    ...(isSeaFcl
      ? {
          containers: d.containers.map((row) => {
            const eligibleForPhotos = isFclContainerPhotoEligible(row.size);
            const rowPhotos: CanonicalAttachment[] = eligibleForPhotos
              ? (uploadedCargoPhotosByRowId[row.id] ??
                  (row.photos || []).map((p) => ({
                    id: p.id,
                    name: p.name,
                    size: p.size,
                    type: p.type,
                    category: "cargo_photo",
                    uploadedAt: p.uploadedAt,
                    storageReference: p.storageReference,
                    visibility: "internal" as const,
                    status: p.status,
                    available: p.available,
                  })))
              : [];
            if (rowPhotos.length > 0) {
              allCargoPhotos.push(...rowPhotos);
            }
            return {
              containerLineId: row.id,
              type: row.size,
              quantity: parsePositiveInteger(row.qty) || 1,
              ...(row.size === "Other" && row.otherType.trim()
                ? { otherType: row.otherType.trim() }
                : {}),
              dimensions: row.dimensions.filter(isDimensionSetComplete),
              ...(rowPhotos.length > 0 ? { photos: rowPhotos } : {}),
            };
          }),
          overweightStatus: d.overweight ? "overweight" : "no_overweight",
          cargoWeight: d.weightKg.trim() || undefined,
          cargoVolume: d.volumeCbm.trim() || undefined,
          fclServicePreference: d.fclServicePreference || undefined,
          specialHandling: d.specialRequirements.trim() || undefined,
        }
      : {}),
    ...(isSeaLcl
      ? {
          cargoWeight: d.weightKg.trim(),
          cargoVolume: d.volumeCbm.trim(),
          dimensions: activeDims,
          packageType: d.packagingType || undefined,
          stackable: d.stackable === true,
          specialHandling: d.specialRequirements.trim() || undefined,
        }
      : {}),
    ...(isAir
      ? {
          grossWeight: airEst?.grossKg !== null && airEst?.grossKg !== undefined
            ? String(airEst.grossKg)
            : d.weightKg.trim(),
          dimensions: activeDims,
          packageType: d.packagingType || undefined,
          stackable: d.stackable === true,
          priority: d.airPriority || undefined,
          liveAnimals: d.liveAnimals || undefined,
          freshFood: d.freshFood || undefined,
          specialHandling: d.airSpecialHandling.trim() || undefined,
        }
      : {}),
    ...(isRoad
      ? {
          truckType: d.shipmentSubtype === "FTL" ? d.truckType.trim() : undefined,
          preferredServiceLevel:
            d.shipmentSubtype === "LTL" ? d.preferredServiceLevel.trim() : undefined,
          cargoWeight: d.weightKg.trim() || undefined,
          cargoVolume: d.volumeCbm.trim(),
          dimensions: activeDims.length > 0 ? activeDims : undefined,
          packageType: d.packagingType || undefined,
          stackable: d.stackable === true,
          pickupDate: d.pickupDate || undefined,
          deliveryDate: d.deliveryDate || undefined,
          multiStop: d.multiStop || undefined,
          specialHandling: d.specialRequirements.trim() || undefined,
        }
      : {}),
  };

  const attachments: CanonicalAttachment[] =
    uploadedAttachments.length > 0
      ? uploadedAttachments
      : d.attachments.map((a) => ({
          id: a.id,
          name: a.name,
          size: a.size,
          type: a.type,
          category: a.category,
          uploadedAt: a.uploadedAt,
          storageReference: a.storageReference,
          visibility: "internal",
          status: a.status,
          available: a.available,
        }));

  const msds: CanonicalMsds[] = d.isDangerous
    ? uploadedMsds.length > 0
      ? uploadedMsds
      : d.msdsFiles.map((m) => ({
          id: m.id,
          name: m.name,
          size: m.size,
          type: m.type,
          uploadedAt: m.uploadedAt,
          available: m.available,
          status: m.status,
          storageReference: m.storageReference,
          visibility: "invited_providers",
        }))
    : [];

  return {
    common,
    specific,
    paymentTerms: {
      type: d.paymentTerms || "cash",
      creditDays:
        d.paymentTerms === "credit" ? parsePositiveInteger(d.creditDays) : null,
      ...(isSea && d.blType ? { billOfLadingType: d.blType } : {}),
    },
    attachments,
    msds,
    ...(allCargoPhotos.length > 0 ? { cargoPhotos: allCargoPhotos } : {}),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// SUMMARY FORMATTERS
// ─────────────────────────────────────────────────────────────────────────────

export function formatContainersSummary(d: NewRequestDraftState): string {
  if (d.freightMode === "sea" && d.shipmentSubtype === "FCL") {
    const valid = d.containers.filter((c) => c.size);
    if (valid.length === 0) return "—";
    return valid
      .map((c) => {
        const label = c.size === "Other" && c.otherType.trim() ? c.otherType.trim() : c.size;
        return `${c.qty || "?"} × ${label}`;
      })
      .join(" + ");
  }
  if (d.freightMode === "air") {
    const est = calculateAirWeightEstimates(d.weightKg, d.airWeightUnit, d.dimensions);
    const parts: string[] = [];
    if (est.grossKg !== null) parts.push(`${est.grossKg} kg`);
    if (est.chargeableKg !== null) parts.push(`Chg ${est.chargeableKg} kg`);
    return parts.join(" · ") || "—";
  }
  if (d.freightMode === "road" && d.shipmentSubtype === "FTL") {
    const parts: string[] = [];
    if (d.truckType.trim()) parts.push(d.truckType.trim());
    if (d.volumeCbm.trim()) parts.push(`${d.volumeCbm} CBM`);
    if (d.weightKg.trim()) parts.push(`${d.weightKg} kg`);
    return parts.join(" · ") || "FTL";
  }
  const parts: string[] = [];
  if (d.weightKg.trim()) parts.push(`${d.weightKg} kg`);
  if (d.volumeCbm.trim()) parts.push(`${d.volumeCbm} CBM`);
  return parts.join(" · ") || "—";
}
