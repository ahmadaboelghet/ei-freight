/**
 * @file src/pages/dashboard/client/new-request/newRequestPopup.types.ts
 * @description Clean domain types, dynamic Incoterm rules, dimensions/CBM helpers &
 *              completeness calculator for the Spider Client New Freight Request Popup
 *              (Figma Section 1248:64424 EN + AR).
 */

export type NewRequestPopupView =
  | "choose_start"
  | "previous_shipment"
  | "manual"
  | "packing_list";

export type OperationType = "import" | "export" | "";
export type FreightMode = "sea" | "air" | "road" | "";
export type ShipmentSubtype = "FCL" | "LCL" | "FTL" | "LTL" | "";

export type ContainerSizeOption =
  | "20' GP"
  | "40' GP"
  | "40' HC"
  | "20' Reefer"
  | "40' Reefer"
  | "Flat Rack"
  | "Open Top"
  | "RORO";

export interface ContainerSpecRow {
  id: string;
  size: ContainerSizeOption;
  qty: number;
}

export interface NewRequestDraftState {
  shipmentCode: string;
  operationType: OperationType;
  freightMode: FreightMode;
  shipmentSubtype: ShipmentSubtype;
  companyLocation: string; // Country English name (e.g. "Egypt")
  destinationType: "port" | "address";
  originCountry: string; // ISO-2 code (e.g. "CN")
  destinationCountry: string; // ISO-2 code (e.g. "EG")
  originLocation: string;
  destinationLocation: string;
  originCodes: string[];
  destinationCodes: string[];
  incoterm: string;
  commodity: string;
  hsCode: string;
  cargoReadyDate: string;
  containers: ContainerSpecRow[];
  overweight: boolean;
  freeTimeDays: string;
  weightKg: string;
  volumeCbm: string;
  dimLength: string;
  dimWidth: string;
  dimHeight: string;
  dimUnit: "cm" | "mm" | "m";
  packagingType: "Pallets" | "Cartons" | "Crates" | "Drums" | "";
  stackable: boolean;
  airPriority: "high" | "medium" | "low";
  truckType: string;
  pickupDate: string;
  deliveryDate: string;
  isDangerous: boolean;
  dgUnClass: string;
  isRefrigerated: boolean;
  temperatureC: string;
  routingPreference: "direct" | "transit" | "both";
  paymentTerms: "cash" | "credit";
  creditDays: string;
  blType: "Original B/L" | "Telex Release" | "Sea Waybill";
  notes: string;
  packingListFileName: string;
  packingListExtracted: boolean;
  packingListExtractedFields: string[];
}

export const INITIAL_NEW_REQUEST_DRAFT: NewRequestDraftState = {
  shipmentCode: "",
  operationType: "",
  freightMode: "",
  shipmentSubtype: "",
  companyLocation: "Egypt",
  destinationType: "port",
  originCountry: "CN",
  destinationCountry: "EG",
  originLocation: "",
  destinationLocation: "",
  originCodes: [],
  destinationCodes: [],
  incoterm: "FOB",
  commodity: "",
  hsCode: "",
  cargoReadyDate: "",
  containers: [{ id: "c-1", size: "40' HC", qty: 1 }],
  overweight: false,
  freeTimeDays: "",
  weightKg: "",
  volumeCbm: "",
  dimLength: "",
  dimWidth: "",
  dimHeight: "",
  dimUnit: "cm",
  packagingType: "",
  stackable: true,
  airPriority: "medium",
  truckType: "Curtainsider",
  pickupDate: "",
  deliveryDate: "",
  isDangerous: false,
  dgUnClass: "",
  isRefrigerated: false,
  temperatureC: "",
  routingPreference: "both",
  paymentTerms: "cash",
  creditDays: "30",
  blType: "Original B/L",
  notes: "",
  packingListFileName: "",
  packingListExtracted: false,
  packingListExtractedFields: [],
};

export const PACKING_LIST_PREFILL: Partial<NewRequestDraftState> = {
  operationType: "import",
  freightMode: "sea",
  shipmentSubtype: "FCL",
  companyLocation: "Egypt",
  destinationType: "port",
  originCountry: "CN",
  destinationCountry: "EG",
  originLocation: "Shanghai Port (CNSHA), Ningbo Port (CNNGB)",
  destinationLocation: "Alexandria Port (EGALY)",
  originCodes: ["CNSHA", "CNNGB"],
  destinationCodes: ["EGALY"],
  incoterm: "FOB",
  commodity: "Furniture components",
  hsCode: "9403.60",
  cargoReadyDate: "2026-10-20",
  volumeCbm: "54",
  isDangerous: false,
  isRefrigerated: false,
  routingPreference: "both",
  packingListExtracted: true,
  packingListExtractedFields: ["Commodity", "HS Code", "Origin", "Destination", "Volume"],
};

export const newRequestAsset = (name: string) =>
  `${import.meta.env.BASE_URL}spider/new-request/${name}`;

/**
 * Computes allowed Incoterms dynamically per EI Freight prototype rules (mirroring rfqLogic.ts):
 * - Import Sea / Air: EXW, FCA, FAS, FOB
 * - Import Road: EXW, FCA, FAS, FOB, CFR, CIF, CPT, CIP (excludes DPU, DAP, DDP)
 * - Export (same country): Hub (port/airport) -> FAS, FOB | Non-hub -> FCA
 * - Export (cross-border): Hub (port/airport) -> CFR, CIF | Non-hub -> CPT, CIP, DPU, DAP, DDP
 */
export function getAllowedIncotermsForDraft(d: NewRequestDraftState): string[] {
  if (d.operationType === "export") {
    const isHub = d.destinationType === "port" && d.freightMode !== "road";
    const sameCountry =
      Boolean(d.originCountry) &&
      Boolean(d.destinationCountry) &&
      d.originCountry === d.destinationCountry;
    if (sameCountry) {
      return isHub ? ["FAS", "FOB"] : ["FCA"];
    }
    return isHub
      ? ["CFR", "CIF", "FOB"]
      : ["CPT", "CIP", "DPU", "DAP", "DDP"];
  }

  // Import rules
  if (d.freightMode === "road") {
    return ["EXW", "FCA", "FAS", "FOB", "CFR", "CIF", "CPT", "CIP"];
  }
  return ["EXW", "FCA", "FAS", "FOB"];
}

/** Calculates CBM from L × W × H dimensions and unit. */
export function computeCbmFromDimensions(
  length: string,
  width: string,
  height: string,
  unit: "mm" | "cm" | "m"
): number | null {
  const l = parseFloat(length);
  const w = parseFloat(width);
  const h = parseFloat(height);
  if (!Number.isFinite(l) || !Number.isFinite(w) || !Number.isFinite(h) || l <= 0 || w <= 0 || h <= 0) {
    return null;
  }
  const factor = unit === "mm" ? 0.001 : unit === "cm" ? 0.01 : 1;
  const cbm = l * factor * (w * factor) * (h * factor);
  return Math.round(cbm * 1000) / 1000;
}

export interface CompletenessResult {
  percent: number;
  isComplete: boolean;
  hintEn: string;
  hintAr: string;
  missingFields: string[];
}

export function computeRequestCompleteness(
  d: NewRequestDraftState
): CompletenessResult {
  if (!d.operationType) {
    return {
      percent: 4,
      isComplete: false,
      hintEn: "Start with the operation type",
      hintAr: "ابدأ باختيار نوع العملية",
      missingFields: ["operationType"],
    };
  }
  if (!d.freightMode) {
    return {
      percent: 16,
      isComplete: false,
      hintEn: "Choose a freight mode",
      hintAr: "اختر وسيلة الشحن",
      missingFields: ["freightMode"],
    };
  }
  const needsSubtype = d.freightMode === "sea" || d.freightMode === "road";
  if (needsSubtype && !d.shipmentSubtype) {
    return {
      percent: 32,
      isComplete: false,
      hintEn:
        d.freightMode === "sea"
          ? "Choose FCL or LCL"
          : "Choose FTL or LTL",
      hintAr:
        d.freightMode === "sea"
          ? "اختر حاوية كاملة FCL أو جزئية LCL"
          : "اختر شاحنة كاملة FTL أو جزئية LTL",
      missingFields: ["shipmentSubtype"],
    };
  }

  const missing: string[] = [];
  if (!d.originLocation.trim()) missing.push("originLocation");
  if (!d.destinationLocation.trim()) missing.push("destinationLocation");
  if (!d.commodity.trim()) missing.push("commodity");
  if (d.freightMode === "air" && !d.weightKg.trim()) missing.push("weightKg");
  if (
    (d.shipmentSubtype === "LCL" || d.shipmentSubtype === "LTL") &&
    !d.weightKg.trim() &&
    !d.volumeCbm.trim()
  ) {
    missing.push("weightKg");
  }
  if (d.isDangerous && !d.dgUnClass.trim()) missing.push("dgUnClass");
  if (d.isRefrigerated && !d.temperatureC.trim()) missing.push("temperatureC");

  if (missing.length === 0) {
    return {
      percent: 100,
      isComplete: true,
      hintEn: "All required details complete",
      hintAr: "جميع البيانات المطلوبة مكتملة",
      missingFields: [],
    };
  }

  const totalCore = 6;
  const filledCore = Math.max(3, totalCore - Math.min(3, missing.length));
  const percent = Math.min(92, Math.round((filledCore / totalCore) * 100));
  return {
    percent,
    isComplete: false,
    hintEn:
      missing.includes("dgUnClass")
        ? "Add UN Number / IMO Class for DG cargo"
        : missing.includes("temperatureC")
        ? "Specify required temperature for refrigerated cargo"
        : "Complete route & cargo details",
    hintAr:
      missing.includes("dgUnClass")
        ? "أدخل رقم UN / فئة الخطورة للبضاعة الخطرة"
        : missing.includes("temperatureC")
        ? "حدد درجة الحرارة المطلوبة للبضاعة المبردة"
        : "استكمل تفاصيل المسار والبضاعة",
    missingFields: missing,
  };
}

export function formatContainersSummary(d: NewRequestDraftState): string {
  if (d.freightMode === "sea" && d.shipmentSubtype === "FCL") {
    return d.containers.map((c) => `${c.qty} × ${c.size}`).join(" + ");
  }
  if (d.freightMode === "air") {
    const parts: string[] = [];
    if (d.weightKg) parts.push(`${d.weightKg} kg`);
    if (d.volumeCbm) parts.push(`${d.volumeCbm} CBM`);
    return parts.join(" · ") || "—";
  }
  if (d.freightMode === "road" && d.shipmentSubtype === "FTL") {
    return d.weightKg ? `${d.truckType || "FTL"} · ${d.weightKg} kg` : d.truckType || "FTL Truck";
  }
  const parts: string[] = [];
  if (d.weightKg) parts.push(`${d.weightKg} kg`);
  if (d.volumeCbm) parts.push(`${d.volumeCbm} CBM`);
  return parts.join(" · ") || "—";
}
