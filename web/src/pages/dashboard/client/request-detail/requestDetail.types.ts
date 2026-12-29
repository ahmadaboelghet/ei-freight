/**
 * @file src/pages/dashboard/client/request-detail/requestDetail.types.ts
 * @description Domain models & Double-Blind safe mappers for `Client / Request detail — Glass (EN + AR)`
 *              (Figma Section 1154:129519).
 *              - Strictly enforces Double-Blind identity isolation (never exposes providerCompany)
 *              - Only exposes Admin-published quotes (`getClientVisibleQuotes`)
 *              - Dynamically computes Lowest Price, Fastest Transit, Earliest ETD/Arrival, Longest Free Time
 *              - Computes live offer Validity expiry (`isExpired` & `expiresInDays`)
 */

import { RfqRecord } from "../../../../types/domain";
import { ALL_WORLD_COUNTRIES } from "../../../../features/auth/domain/countries";
import { ClientTransportMode } from "../home/clientHome.types";
import { getClientVisibleQuotes } from "../shared/clientLogic";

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
  etdOffsetDays: number;
  arrivalLabel: string;
  arrivalShort: string;
  transitDays: number;
  serviceType: string;
  validUntil: string;
  expiresInDays?: number;
  isExpired?: boolean;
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
    validUntil: "2026-12-30",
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
    validUntil: "2026-12-28",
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
    validUntil: "2026-12-22",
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

function evaluateValidity(validUntilRaw?: string): {
  label: string;
  isExpired: boolean;
  expiresInDays?: number;
} {
  if (!validUntilRaw) {
    return { label: "—", isExpired: false };
  }
  const parsed = new Date(validUntilRaw);
  if (Number.isNaN(parsed.getTime())) {
    return { label: validUntilRaw, isExpired: false };
  }
  const endOfDay = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
    23,
    59,
    59
  );
  const diffDays = Math.ceil((endOfDay.getTime() - Date.now()) / 86_400_000);
  const formatted = parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return {
    label: formatted,
    isExpired: diffDays < 0,
    expiresInDays: diffDays >= 0 && diffDays <= 7 ? Math.max(1, diffDays) : undefined,
  };
}

/** Dynamically computes comparative badges across a batch of client-facing offers. */
function applyComparisonBadges(offers: CompareOfferModel[]): CompareOfferModel[] {
  if (offers.length < 2) return offers;

  const minTransit = Math.min(...offers.map((o) => o.transitDays));
  const minEtd = Math.min(...offers.map((o) => o.etdOffsetDays));
  const minArrival = Math.min(
    ...offers.map((o) => o.etdOffsetDays + o.transitDays)
  );
  const maxFreeTime = Math.max(...offers.map((o) => o.freeTimeDays));

  // Lowest price computed strictly per currency (no assumed FX conversion)
  const minPriceByCurrency = new Map<string, { min: number; count: number }>();
  for (const o of offers) {
    const curr = o.freightCurrency.toUpperCase();
    const prev = minPriceByCurrency.get(curr);
    if (!prev) {
      minPriceByCurrency.set(curr, { min: o.freightAmount, count: 1 });
    } else {
      minPriceByCurrency.set(curr, {
        min: Math.min(prev.min, o.freightAmount),
        count: prev.count + 1,
      });
    }
  }

  return offers.map((o) => {
    const currStats = minPriceByCurrency.get(o.freightCurrency.toUpperCase());
    return {
      ...o,
      isLowestPrice:
        Boolean(currStats && currStats.count >= 2 && o.freightAmount === currStats.min),
      isFastestTransit: o.transitDays === minTransit,
      isEarliestEtd: o.etdOffsetDays === minEtd,
      isEarliestArrival: o.etdOffsetDays + o.transitDays === minArrival,
      isLongestFreeTime: o.freeTimeDays === maxFreeTime && maxFreeTime > 0,
    };
  });
}

function resolveCountryPair(code?: string, fallbackEn = "—", fallbackAr = "—") {
  if (!code) return { en: fallbackEn, ar: fallbackAr };
  const c = ALL_WORLD_COUNTRIES.find(
    (x) =>
      x.code.toUpperCase() === code.toUpperCase() ||
      x.en.toLowerCase() === code.toLowerCase()
  );
  return c ? { en: c.en, ar: c.ar } : { en: code, ar: code };
}

function toDatePrefix(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value.slice(0, 10) || undefined;
  if (typeof value === "object") {
    const obj = value as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === "function") {
      try {
        return obj.toDate().toISOString().slice(0, 10);
      } catch {
        return undefined;
      }
    }
    if (typeof obj.seconds === "number" && Number.isFinite(obj.seconds)) {
      return new Date(obj.seconds * 1000).toISOString().slice(0, 10);
    }
  }
  return undefined;
}

export function buildRequestDetailData(
  rfqId: string,
  liveRfq?: RfqRecord | null,
  isDemoMode = false
): RequestDetailViewModel {
  const publishedQuotes = getClientVisibleQuotes(liveRfq);
  const isShowcaseId =
    isDemoMode &&
    ["Quo-1056", "Req-1053", "Quo-1048", "CLD-1040", "RFQ-1061", "RFQ-1050", "RFQ-1049"].includes(
      rfqId
    );

  // Build anonymized Double-Blind offers from Admin-published quotes only
  const rawOffers: CompareOfferModel[] =
    publishedQuotes.length > 0
      ? publishedQuotes.map((q, idx) => {
          const freightOnly = Number(
            q.sellingPrice || q.freightRate || q.totalPrice || 0
          );
          const dischargeAmt = Number(q.destCharges || 0);
          const transit = Number(q.transitDays || 18);
          const validity = evaluateValidity(q.validUntil);
          const modeUpper = (liveRfq?.shipmentType || liveRfq?.mode || "FCL").toUpperCase();

          // Double-Blind rule: NEVER expose providerCompany / providerName to clients!
          const anonymizedLine =
            liveRfq?.mode === "air"
              ? `Vetted Airline #${idx + 1}`
              : liveRfq?.mode === "road"
              ? `Vetted Fleet #${idx + 1}`
              : `Vetted Carrier #${idx + 1}`;

          const baseDate = new Date();
          const etdDate = new Date(baseDate.getTime() + (3 + idx * 2) * 86_400_000);
          const etaDate = new Date(etdDate.getTime() + transit * 86_400_000);
          const fmtFull = (d: Date) =>
            d.toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            });
          const fmtShort = (d: Date) =>
            d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

          const breakdown: ContainerBreakdownRow[] =
            liveRfq?.shipment?.specific?.containers &&
            liveRfq.shipment.specific.containers.length > 0
              ? liveRfq.shipment.specific.containers.map((c) => {
                  const qty = Number(c.quantity) || 1;
                  const totalQty = liveRfq.shipment!.specific.containers!.reduce(
                    (s, row) => s + (Number(row.quantity) || 1),
                    0
                  );
                  const unit = Math.round(freightOnly / Math.max(1, totalQty));
                  return {
                    label: `${qty} × ${c.type}`,
                    unitPrice: formatMoney(q.currency || "USD", unit),
                    subtotal: formatMoney(q.currency || "USD", unit * qty),
                  };
                })
              : [
                  {
                    label: liveRfq?.containerType || liveRfq?.weight || "Standard Freight",
                    unitPrice: formatMoney(q.currency || "USD", freightOnly),
                    subtotal: formatMoney(q.currency || "USD", freightOnly),
                  },
                ];

          return {
            id: q.id,
            indexNumber: idx + 1,
            labelEn: `Offer ${idx + 1}`,
            labelAr: `العرض ${idx + 1}`,
            carrierCode: `O${idx + 1}`,
            carrierName: anonymizedLine,
            freightCurrency: q.currency || "USD",
            freightAmount: freightOnly,
            freightSummary: `Freight · ${liveRfq?.containerType || liveRfq?.weight || "Standard"}`,
            dischargeCurrency: q.currency || "USD",
            dischargeAmount: dischargeAmt,
            containerBreakdown: breakdown,
            isDirect: q.routingType === "direct",
            transitViaEn: q.routingType === "direct" ? undefined : "Transit hub",
            transitViaAr: q.routingType === "direct" ? undefined : "محطة ترانزيت",
            freeTimeDays: 14,
            etdLabel: fmtFull(etdDate),
            etdShort: fmtShort(etdDate),
            etdOffsetDays: 2 + idx * 2,
            arrivalLabel: fmtFull(etaDate),
            arrivalShort: fmtShort(etaDate),
            transitDays: transit,
            serviceType: `${modeUpper} · ${q.routingType === "direct" ? "Direct" : "Transit"}`,
            validUntil: validity.label,
            expiresInDays: validity.expiresInDays,
            isExpired: validity.isExpired,
            spaceConfirmed: true,
            noteEn: liveRfq?.adminNotes || "Reviewed by Spider brokerage team.",
            noteAr: liveRfq?.adminNotes || "تمت المراجعة بواسطة فريق وساطة Spider.",
          };
        })
      : isShowcaseId
      ? FIGMA_COMPARE_OFFERS
      : [];

  const offers = applyComparisonBadges(rawOffers);

  // Determine lifecycle accurately
  let lifecycle: RequestDetailLifecycle = "processing";
  if (liveRfq) {
    if (liveRfq.status === "completed") lifecycle = "completed";
    else if (liveRfq.status === "cancelled") lifecycle = "cancelled";
    else if (liveRfq.status === "expired") lifecycle = "expired";
    else if (liveRfq.status === "client_declined_all") lifecycle = "all_declined";
    else if (liveRfq.status === "clarification_required")
      lifecycle = "clarification_required";
    else if (liveRfq.status === "in_progress") lifecycle = "in_progress";
    else if (liveRfq.status === "awarded" || liveRfq.status === "selected")
      lifecycle = "approved";
    else if (
      (liveRfq.status === "offers_sent" || liveRfq.offersSentToClient) &&
      offers.length > 0
    ) {
      lifecycle = offers.every((o) => o.isExpired) ? "expired" : "offers_ready";
    } else {
      lifecycle = "processing";
    }
  } else if (isShowcaseId) {
    if (rfqId === "Req-1053") lifecycle = "clarification_required";
    else if (rfqId === "Quo-1048") lifecycle = "in_progress";
    else if (rfqId === "CLD-1040") lifecycle = "completed";
    else if (rfqId === "RFQ-1061" || rfqId === "RFQ-1050" || rfqId === "RFQ-1049")
      lifecycle = "processing";
    else lifecycle = "offers_ready";
  }

  const modeRaw = (liveRfq?.mode || "sea").toLowerCase();
  const mode: ClientTransportMode =
    rfqId === "RFQ-1049" || modeRaw.includes("air")
      ? "air"
      : rfqId === "RFQ-1050" || modeRaw.includes("road") || modeRaw.includes("land")
      ? "road"
      : "sea";

  const isExport =
    liveRfq?.shipment?.common?.operationType === "export" ||
    Boolean(liveRfq?.shipment?.common?.exportDepartureType) ||
    rfqId === "RFQ-1050";

  const rawSub = (
    liveRfq?.shipmentType ||
    liveRfq?.shipment?.specific?.shipmentType ||
    ""
  ).toUpperCase();
  const subMode =
    mode === "air"
      ? "Air"
      : mode === "road"
      ? rawSub === "LTL"
        ? "LTL"
        : "FTL"
      : rawSub === "LCL"
      ? "LCL"
      : "FCL";

  const containerSummary =
    liveRfq?.shipment?.specific?.containers &&
    liveRfq.shipment.specific.containers.length > 0
      ? liveRfq.shipment.specific.containers
          .map((c) => `${c.quantity || 1} × ${c.type}`)
          .join(" + ")
      : liveRfq?.containerType;

  const specsLabel =
    containerSummary ||
    (liveRfq?.weight && liveRfq.weight !== "0 kg" ? liveRfq.weight : undefined) ||
    (rfqId === "Quo-1048" ? "1 × 40' GP" : "Standard cargo");

  const origCountry = resolveCountryPair(
    liveRfq?.originCode || liveRfq?.shipment?.legs?.[0]?.originCountryId,
    isShowcaseId ? "China" : "Origin",
    isShowcaseId ? "الصين" : "المنشأ"
  );
  const destCountry = resolveCountryPair(
    liveRfq?.destinationCode || liveRfq?.shipment?.legs?.[0]?.destinationCountryId,
    isShowcaseId ? "Egypt" : "Destination",
    isShowcaseId ? "مصر" : "الوجهة"
  );

  const trackingStatus = liveRfq?.tracking?.status;
  const isDeparted = trackingStatus === "departed" || trackingStatus === "arrived";
  const isArrived = trackingStatus === "arrived";
  const isSeaMode = mode === "sea";
  const blStatus = liveRfq?.tracking?.blStatus || "not_released";
  const blReleased = isSeaMode && blStatus === "released";

  const milestones: TrackingMilestone[] = [
    {
      id: "booked",
      labelEn: "Booking confirmed",
      labelAr: "تأكيد الحجز",
      dateLabel:
        toDatePrefix(liveRfq?.executionStartedAt) ||
        toDatePrefix(liveRfq?.selectedAt) ||
        toDatePrefix(liveRfq?.createdAt) ||
        "—",
      done: true,
    },
    {
      id: "atd",
      labelEn: isDeparted ? "Departed (ATD)" : "Scheduled departure (ETD)",
      labelAr: isDeparted ? "غادرت الشحنة (ATD)" : "المغادرة المجدولة (ETD)",
      dateLabel:
        liveRfq?.tracking?.atdOrEtd ||
        (lifecycle === "completed" ? "Confirmed" : "Pending"),
      done: isDeparted || lifecycle === "completed",
      current: !isDeparted && (lifecycle === "in_progress" || lifecycle === "approved"),
    },
    ...(isSeaMode
      ? [
          {
            id: "bl",
            labelEn: "B/L release status",
            labelAr: "حالة إصدار بوليصة الشحن",
            dateLabel:
              blStatus === "released"
                ? liveRfq?.tracking?.blDate
                  ? `Released · ${liveRfq.tracking.blDate}`
                  : "Released"
                : blStatus === "pending"
                ? "Pending release"
                : "Not released",
            done: blStatus === "released",
            current: blStatus === "pending",
          },
        ]
      : []),
    {
      id: "ata",
      labelEn: isArrived ? "Arrived (ATA)" : "Estimated arrival (ETA)",
      labelAr: isArrived ? "وصلت الوجهة (ATA)" : "الوصول المتوقع (ETA)",
      dateLabel:
        liveRfq?.tracking?.etaOrAta ||
        (lifecycle === "completed" ? "Arrived" : "In transit"),
      done: isArrived || lifecycle === "completed",
      current: isDeparted && !isArrived && lifecycle === "in_progress",
    },
    {
      id: "done",
      labelEn: "Completed",
      labelAr: "مكتملة",
      dateLabel: toDatePrefix(liveRfq?.completedAt),
      done: lifecycle === "completed",
    },
  ];

  return {
    id: liveRfq?.id || rfqId,
    code: liveRfq?.id || rfqId,
    lifecycle,
    mode,
    direction: isExport ? "Export" : "Import",
    subMode,
    specsLabel,
    cargoEn: liveRfq?.cargo || (isShowcaseId ? "Furniture components" : "General cargo"),
    cargoAr: liveRfq?.cargo || (isShowcaseId ? "مكونات أثاث" : "بضائع عامة"),
    totalWeight: liveRfq?.weight && liveRfq.weight !== "0 kg" ? liveRfq.weight : "—",
    incoterm: liveRfq?.incoterm || liveRfq?.shipment?.common?.incoterm || "FOB",
    cargoReadyDate:
      liveRfq?.ready || liveRfq?.shipment?.common?.ready || "—",
    originEn:
      liveRfq?.origin || (rfqId === "Quo-1048" ? "Ningbo Port" : "Shanghai Port"),
    originAr:
      liveRfq?.origin || (rfqId === "Quo-1048" ? "ميناء نينغبو" : "ميناء شنغهاي"),
    originCountryEn: origCountry.en,
    originCountryAr: origCountry.ar,
    destinationEn: liveRfq?.destination || "Alexandria Port",
    destinationAr: liveRfq?.destination || "ميناء الإسكندرية",
    destinationCountryEn: destCountry.en,
    destinationCountryAr: destCountry.ar,
    routeSummaryEn:
      liveRfq?.route ||
      `From ${liveRfq?.origin || "Origin"} to ${liveRfq?.destination || "Destination"}`,
    routeSummaryAr:
      liveRfq?.route ||
      `من ${liveRfq?.origin || "المنشأ"} إلى ${liveRfq?.destination || "الوجهة"}`,
    offers,
    selectedOfferId:
      liveRfq?.selectedQuoteId ||
      offers.find((o) =>
        liveRfq?.quotes?.some((q) => q.id === o.id && q.status === "selected")
      )?.id ||
      (isShowcaseId &&
      (lifecycle === "approved" || lifecycle === "in_progress" || lifecycle === "completed")
        ? offers[1]?.id || offers[0]?.id
        : undefined),
    shippingLine: isShowcaseId ? "Maersk Line" : "Handled offline by Spider",
    vesselName: isShowcaseId ? "Maersk Elba" : "Assigned upon booking",
    blNumber: isSeaMode
      ? isShowcaseId
        ? "MAEU-269481024"
        : "Pending issuance"
      : undefined,
    blReleased,
    milestones,
  };
}
