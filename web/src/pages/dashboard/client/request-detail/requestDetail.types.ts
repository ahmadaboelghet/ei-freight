/**
 * @file src/pages/dashboard/client/request-detail/requestDetail.types.ts
 * @description Domain models & Figma showcase mappers for `Client / Request detail — Glass (EN + AR)`
 *              (Figma Section 1154:129519).
 */

import { RfqRecord } from "../../../../types/domain";
import { ClientTransportMode } from "../home/clientHome.types";

export const requestDetailAsset = (name: string) =>
  `${import.meta.env.BASE_URL}spider/request-detail/${name}`;

export type RequestDetailLifecycle =
  | "offers_ready"
  | "processing"
  | "clarification_required"
  | "pending_access"
  | "all_declined"
  | "cancelled"
  | "expired"
  | "approved"
  | "in_progress"
  | "completed";

export type OfferSortKey = "lowest_price" | "fastest_transit" | "earliest_etd";

export interface ContainerBreakdownRow {
  label: string;
  unitPrice: string;
  subtotal: string;
}

export interface CompareOfferModel {
  id: string;
  indexNumber: number;
  labelEn: string;
  labelAr: string;
  carrierCode: string;
  carrierName: string;
  vesselName?: string;
  freightCurrency: string;
  freightAmount: number;
  freightSummary: string;
  dischargeCurrency: string;
  dischargeAmount: number;
  containerBreakdown: ContainerBreakdownRow[];
  isDirect: boolean;
  transitViaEn?: string;
  transitViaAr?: string;
  freeTimeDays: number;
  etdLabel: string;
  etdShort: string;
  etdOffsetDays: number; // relative to axis start (28 Oct)
  arrivalLabel: string;
  arrivalShort: string;
  transitDays: number;
  serviceType: string;
  validUntil: string;
  expiresInDays?: number;
  spaceConfirmed: boolean;
  noteEn: string;
  noteAr: string;
  isLowestPrice?: boolean;
  isEarliestArrival?: boolean;
  isFastestTransit?: boolean;
  isEarliestEtd?: boolean;
  isLongestFreeTime?: boolean;
}

export interface TrackingMilestone {
  id: string;
  labelEn: string;
  labelAr: string;
  dateLabel?: string;
  done: boolean;
  current?: boolean;
}

export interface RequestDetailViewModel {
  id: string;
  code: string;
  lifecycle: RequestDetailLifecycle;
  mode: ClientTransportMode;
  direction: "Import" | "Export";
  subMode: string;
  specsLabel: string;
  cargoEn: string;
  cargoAr: string;
  totalWeight: string;
  incoterm: string;
  cargoReadyDate: string;
  originEn: string;
  originAr: string;
  originCountryEn: string;
  originCountryAr: string;
  destinationEn: string;
  destinationAr: string;
  destinationCountryEn: string;
  destinationCountryAr: string;
  routeSummaryEn: string;
  routeSummaryAr: string;
  offers: CompareOfferModel[];
  selectedOfferId?: string;
  shippingLine?: string;
  vesselName?: string;
  blNumber?: string;
  blReleased?: boolean;
  atd?: string;
  eta?: string;
  ata?: string;
  milestones: TrackingMilestone[];
}

export const FIGMA_COMPARE_OFFERS: CompareOfferModel[] = [
  {
    id: "offer-2",
    indexNumber: 2,
    labelEn: "Offer 2",
    labelAr: "العرض 2",
    carrierCode: "CC",
    carrierName: "CMA CGM",
    vesselName: "CMA CGM Marco Polo",
    freightCurrency: "USD",
    freightAmount: 5250,
    freightSummary: "Freight · 2 × 40' HC + 1 × 20' GP",
    dischargeCurrency: "EGP",
    dischargeAmount: 12000,
    containerBreakdown: [
      { label: "2 × 40' HC", unitPrice: "USD 1,950", subtotal: "USD 3,900" },
      { label: "1 × 20' GP", unitPrice: "USD 1,350", subtotal: "USD 1,350" },
    ],
    isDirect: false,
    transitViaEn: "Jeddah",
    transitViaAr: "جدة",
    freeTimeDays: 10,
    etdLabel: "2 Nov 2026",
    etdShort: "2 Nov",
    etdOffsetDays: 5,
    arrivalLabel: "29 Nov 2026",
    arrivalShort: "29 Nov",
    transitDays: 27,
    serviceType: "FCL · NVOCC",
    validUntil: "5 Nov 2026",
    spaceConfirmed: false,
    noteEn: "Discharge is billed in EGP at destination.",
    noteAr: "تُحتسب رسوم التفريغ بالجنيه المصري عند الوصول.",
    isLowestPrice: true,
  },
  {
    id: "offer-3",
    indexNumber: 3,
    labelEn: "Offer 3",
    labelAr: "العرض 3",
    carrierCode: "CS",
    carrierName: "COSCO Shipping",
    vesselName: "COSCO Shipping Universe",
    freightCurrency: "USD",
    freightAmount: 5690,
    freightSummary: "Freight · 2 × 40' HC + 1 × 20' GP",
    dischargeCurrency: "USD",
    dischargeAmount: 420,
    containerBreakdown: [
      { label: "2 × 40' HC", unitPrice: "USD 2,120", subtotal: "USD 4,240" },
      { label: "1 × 20' GP", unitPrice: "USD 1,450", subtotal: "USD 1,450" },
    ],
    isDirect: true,
    freeTimeDays: 14,
    etdLabel: "1 Nov 2026",
    etdShort: "1 Nov",
    etdOffsetDays: 4,
    arrivalLabel: "22 Nov 2026",
    arrivalShort: "22 Nov",
    transitDays: 21,
    serviceType: "FCL · Liner",
    validUntil: "4 Nov 2026",
    spaceConfirmed: true,
    noteEn: "Premium service with guaranteed loading.",
    noteAr: "خدمة مميزة مع ضمان التحميل على السفينة.",
    isEarliestArrival: true,
    isFastestTransit: true,
    isLongestFreeTime: true,
  },
  {
    id: "offer-1",
    indexNumber: 1,
    labelEn: "Offer 1",
    labelAr: "العرض 1",
    carrierCode: "ML",
    carrierName: "Maersk Line",
    vesselName: "Maersk Elba",
    freightCurrency: "USD",
    freightAmount: 5880,
    freightSummary: "Freight · 2 × 40' HC + 1 × 20' GP",
    dischargeCurrency: "USD",
    dischargeAmount: 390,
    containerBreakdown: [
      { label: "2 × 40' HC", unitPrice: "USD 2,190", subtotal: "USD 4,380" },
      { label: "1 × 20' GP", unitPrice: "USD 1,500", subtotal: "USD 1,500" },
    ],
    isDirect: true,
    freeTimeDays: 14,
    etdLabel: "30 Oct 2026",
    etdShort: "30 Oct",
    etdOffsetDays: 2,
    arrivalLabel: "22 Nov 2026",
    arrivalShort: "22 Nov",
    transitDays: 23,
    serviceType: "FCL · Liner",
    validUntil: "31 Oct 2026",
    expiresInDays: 6,
    spaceConfirmed: true,
    noteEn: "Weekly sailing; space confirmed for 3 containers.",
    noteAr: "إبحار أسبوعي؛ المساحة مؤكدة لـ 3 حاويات.",
    isEarliestArrival: true,
    isEarliestEtd: true,
    isLongestFreeTime: true,
  },
];

export function formatMoney(currency: string, amount: number): string {
  return `${currency} ${amount.toLocaleString("en-US")}`;
}

export function buildRequestDetailData(
  rfqId: string,
  liveRfq?: RfqRecord | null
): RequestDetailViewModel {
  // Map live quotes if present, else use exact Figma showcase offers
  const offers: CompareOfferModel[] =
    liveRfq?.quotes && liveRfq.quotes.length > 0
      ? liveRfq.quotes.map((q, idx) => {
          const price = Number(q.sellingPrice || q.totalPrice || 5250);
          const transit = Number(q.transitDays || 24);
          return {
            id: q.id,
            indexNumber: idx + 1,
            labelEn: `Offer ${idx + 1}`,
            labelAr: `العرض ${idx + 1}`,
            carrierCode: (q.providerCompany || "SP").slice(0, 2).toUpperCase(),
            carrierName: q.providerCompany || "Vetted Carrier",
            vesselName: "MSC Gülsün",
            freightCurrency: q.currency || "USD",
            freightAmount: price,
            freightSummary: `Freight · ${liveRfq.containerType || "Standard"}`,
            dischargeCurrency: "USD",
            dischargeAmount: 390,
            containerBreakdown: [
              {
                label: liveRfq.containerType || "1 × 40' HC",
                unitPrice: `${q.currency || "USD"} ${price.toLocaleString("en-US")}`,
                subtotal: `${q.currency || "USD"} ${price.toLocaleString("en-US")}`,
              },
            ],
            isDirect: q.routingType === "direct",
            transitViaEn: q.routingType === "direct" ? undefined : "Jeddah",
            transitViaAr: q.routingType === "direct" ? undefined : "جدة",
            freeTimeDays: 14,
            etdLabel: "1 Nov 2026",
            etdShort: "1 Nov",
            etdOffsetDays: 3 + idx,
            arrivalLabel: "24 Nov 2026",
            arrivalShort: "24 Nov",
            transitDays: transit,
            serviceType: "FCL · Liner",
            validUntil: q.validUntil || "5 Nov 2026",
            spaceConfirmed: true,
            noteEn: "Reviewed by Spider operations team.",
            noteAr: "تمت المراجعة بواسطة فريق عمليات Spider.",
            isLowestPrice: idx === 0,
            isFastestTransit: idx === 1,
          };
        })
      : FIGMA_COMPARE_OFFERS;

  // Determine lifecycle from ID or liveRfq status
  let lifecycle: RequestDetailLifecycle = "offers_ready";
  if (rfqId === "Req-1053") {
    lifecycle = "clarification_required";
  } else if (rfqId === "Quo-1048") {
    lifecycle = "in_progress";
  } else if (rfqId === "CLD-1040") {
    lifecycle = "completed";
  } else if (
    rfqId === "RFQ-1061" ||
    rfqId === "RFQ-1050" ||
    rfqId === "RFQ-1049"
  ) {
    lifecycle = "processing";
  } else if (liveRfq) {
    if (liveRfq.status === "completed") lifecycle = "completed";
    else if (liveRfq.status === "cancelled") lifecycle = "cancelled";
    else if (liveRfq.status === "expired") lifecycle = "expired";
    else if (liveRfq.status === "in_progress") lifecycle = "in_progress";
    else if (liveRfq.status === "awarded" || liveRfq.status === "selected")
      lifecycle = "approved";
    else if (liveRfq.status === "offers_sent" || (liveRfq.quotes?.length ?? 0) > 0)
      lifecycle = "offers_ready";
    else lifecycle = "processing";
  }

  const modeRaw = (liveRfq?.mode || "sea").toLowerCase();
  const mode: ClientTransportMode =
    rfqId === "RFQ-1049" || modeRaw.includes("air")
      ? "air"
      : rfqId === "RFQ-1050" || modeRaw.includes("road") || modeRaw.includes("land")
      ? "road"
      : "sea";

  const milestones: TrackingMilestone[] = [
    {
      id: "booked",
      labelEn: "Booking confirmed",
      labelAr: "تأكيد الحجز",
      dateLabel: "18 Oct 2026",
      done: true,
    },
    {
      id: "atd",
      labelEn: "Departed (ATD)",
      labelAr: "غادرت السفينة (ATD)",
      dateLabel: "21 Oct 2026",
      done: lifecycle === "in_progress" || lifecycle === "completed",
      current: lifecycle === "in_progress",
    },
    {
      id: "bl",
      labelEn: "B/L released",
      labelAr: "إصدار بوليصة الشحن",
      dateLabel: lifecycle === "completed" ? "26 Oct 2026" : "25 Oct 2026",
      done: lifecycle === "in_progress" || lifecycle === "completed",
    },
    {
      id: "ata",
      labelEn: "Arrived (ATA)",
      labelAr: "وصلت الميناء (ATA)",
      dateLabel: lifecycle === "completed" ? "12 Nov 2026" : "Est. 12 Nov",
      done: lifecycle === "completed",
    },
    {
      id: "done",
      labelEn: "Completed",
      labelAr: "مكتملة",
      dateLabel: lifecycle === "completed" ? "14 Nov 2026" : undefined,
      done: lifecycle === "completed",
    },
  ];

  return {
    id: liveRfq?.id || rfqId,
    code: liveRfq?.id || rfqId,
    lifecycle,
    mode,
    direction: rfqId === "RFQ-1050" ? "Export" : "Import",
    subMode: mode === "air" ? "Air" : mode === "road" ? "FTL" : "FCL",
    specsLabel:
      liveRfq?.containerType ||
      (rfqId === "Quo-1048"
        ? "1 × 40' GP"
        : "2 × 40' HC + 1 × 20' GP"),
    cargoEn: liveRfq?.cargo || "Furniture components",
    cargoAr: liveRfq?.cargo || "مكونات أثاث",
    totalWeight: liveRfq?.weight || "18,400 kg",
    incoterm: "FOB",
    cargoReadyDate: "28 Oct 2026",
    originEn: liveRfq?.origin || (rfqId === "Quo-1048" ? "Ningbo Port" : "Shanghai Port"),
    originAr: liveRfq?.origin || (rfqId === "Quo-1048" ? "ميناء نينغبو" : "ميناء شنغهاي"),
    originCountryEn: "China",
    originCountryAr: "الصين",
    destinationEn: liveRfq?.destination || "Alexandria Port",
    destinationAr: liveRfq?.destination || "ميناء الإسكندرية",
    destinationCountryEn: "Egypt",
    destinationCountryAr: "مصر",
    routeSummaryEn:
      liveRfq?.route || "From Shanghai Port or Ningbo Port to Alexandria Port",
    routeSummaryAr:
      liveRfq?.route || "من ميناء شنغهاي أو نينغبو إلى ميناء الإسكندرية",
    offers,
    selectedOfferId:
      liveRfq?.selectedQuoteId ||
      (lifecycle === "approved" || lifecycle === "in_progress" || lifecycle === "completed"
        ? offers[1]?.id || offers[0]?.id
        : undefined),
    shippingLine: "Maersk Line",
    vesselName: "Maersk Elba",
    blNumber: "MAEU-269481024",
    blReleased: lifecycle === "in_progress" || lifecycle === "completed",
    atd: "21 Oct 2026",
    eta: "12 Nov 2026",
    ata: lifecycle === "completed" ? "12 Nov 2026" : undefined,
    milestones,
  };
}
