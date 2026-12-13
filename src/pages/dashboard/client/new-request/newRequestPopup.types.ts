/**
 * @file src/pages/dashboard/client/new-request/newRequestPopup.types.ts
 * @description Clean domain types, helpers & completeness calculator for the
 *              Spider Client New Freight Request Popup (Figma Section 1248:64424 EN + AR).
 */

export type NewRequestPopupView =
  | "choose_start"
  | "previous_shipment"
  | "manual"
  | "packing_list";

export type OperationType = "import" | "export" | "";
export type FreightMode = "sea" | "air" | "road" | "";
export type ShipmentSubtype = "FCL" | "LCL" | "FTL" | "LTL" | "";

export interface ContainerSpecRow {
  id: string;
  size: "20' GP" | "40' GP" | "40' HC" | "40' Reefer";
  qty: number;
}

export interface NewRequestDraftState {
  shipmentCode: string;
  operationType: OperationType;
  freightMode: FreightMode;
  shipmentSubtype: ShipmentSubtype;
  companyLocation: string;
  destinationType: "port" | "address";
  originLocation: string;
  destinationLocation: string;
  incoterm: string;
  commodity: string;
  hsCode: string;
  cargoReadyDate: string;
  containers: ContainerSpecRow[];
  weightKg: string;
  volumeCbm: string;
  truckType: string;
  isDangerous: boolean;
  dgUnClass: string;
  isRefrigerated: boolean;
  temperatureC: string;
  routingPreference: "direct" | "transit" | "both";
  paymentTerms: "cash" | "credit";
  blType: "Original B/L" | "Telex Release" | "Sea Waybill";
  notes: string;
  packingListFileName: string;
}

export const INITIAL_NEW_REQUEST_DRAFT: NewRequestDraftState = {
  shipmentCode: "",
  operationType: "",
  freightMode: "",
  shipmentSubtype: "",
  companyLocation: "Egypt",
  destinationType: "port",
  originLocation: "",
  destinationLocation: "Alexandria Port",
  incoterm: "FOB",
  commodity: "",
  hsCode: "",
  cargoReadyDate: "",
  containers: [{ id: "c-1", size: "40' HC", qty: 1 }],
  weightKg: "",
  volumeCbm: "",
  truckType: "Curtainsider",
  isDangerous: false,
  dgUnClass: "",
  isRefrigerated: false,
  temperatureC: "",
  routingPreference: "both",
  paymentTerms: "cash",
  blType: "Original B/L",
  notes: "",
  packingListFileName: "",
};

export const PACKING_LIST_PREFILL: Partial<NewRequestDraftState> = {
  operationType: "import",
  freightMode: "sea",
  shipmentSubtype: "FCL",
  companyLocation: "Egypt",
  destinationType: "port",
  originLocation: "Shanghai Port, Ningbo Port",
  destinationLocation: "Alexandria Port",
  incoterm: "FOB",
  commodity: "Furniture components",
  hsCode: "9403.60",
  cargoReadyDate: "2026-10-20",
  containers: [
    { id: "c-1", size: "40' HC", qty: 2 },
    { id: "c-2", size: "20' GP", qty: 1 },
  ],
  volumeCbm: "54",
  isDangerous: false,
  isRefrigerated: false,
  routingPreference: "both",
  paymentTerms: "cash",
  blType: "Original B/L",
};

export const newRequestAsset = (name: string) =>
  `${import.meta.env.BASE_URL}spider/new-request/${name}`;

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

  if (missing.length === 0) {
    return {
      percent: 100,
      isComplete: true,
      hintEn: "All required details complete",
      hintAr: "جميع البيانات المطلوبة مكتملة",
      missingFields: [],
    };
  }

  const filledCore = 3 + (3 - Math.min(3, missing.length));
  const percent = Math.min(92, Math.round((filledCore / 6) * 100));
  return {
    percent,
    isComplete: false,
    hintEn: "Complete route & cargo details",
    hintAr: "استكمل تفاصيل المسار والبضاعة",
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
    return d.truckType || "FTL Truck";
  }
  const parts: string[] = [];
  if (d.weightKg) parts.push(`${d.weightKg} kg`);
  if (d.volumeCbm) parts.push(`${d.volumeCbm} CBM`);
  return parts.join(" · ") || "—";
}
