/**
 * @file src/pages/dashboard/client/home/clientHome.types.ts
 * @description Clean domain models & mappers for the Spider Client Home screen (Figma 1131:113353).
 *              Strictly enforces the Figma CLIENT RULE: clients only see 4 stages
 *              (request, quotation, active, history) — never internal RFQ/Offer stages.
 */

import { RfqRecord } from "../../../../types/domain";
import { getClientVisibleQuotes, SavedClientDraft } from "../shared/clientLogic";

export type ClientStage = "request" | "quotation" | "active" | "history";
export type ClientViewMode = "medium" | "small" | "grid";
export type ClientTransportMode = "sea" | "road" | "air";

export const clientHomeAsset = (name: string) =>
  `${import.meta.env.BASE_URL}spider/client-home/${name}`;

export interface ClientHomeRequestCardModel {
  id: string;
  code: string;
  reference: string;
  stage: ClientStage;
  mode: ClientTransportMode;
  direction: "Import" | "Export";
  subMode?: string; // FCL | LCL | FTL | LTL
  specsLines: string[];
  cargoNameEn: string;
  cargoNameAr: string;
  crd: string; // Cargo Ready Date or "—"
  originEn: string;
  originAr: string;
  destinationEn: string;
  destinationAr: string;
  requiredDeliveryDate?: string;
  statusLabelEn: string;
  statusLabelAr: string;
  ctaLabelEn: string;
  ctaLabelAr: string;
  offersCount: number;
  needsAction?: boolean;
  shippingLine?: string;
  atd?: string;
  eta?: string;
  ata?: string;
  rawRfq?: RfqRecord;
  isDraft?: boolean;
  savedDraft?: SavedClientDraft;
}

export interface ClientLiveNotification {
  id: string;
  rfqId: string;
  stage: ClientStage;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  timeEn: string;
  timeAr: string;
  unread: boolean;
}

/** Exact Figma 1131:113353 Client Home showcase requests (merged with any newly created live RFQs). */
export const FIGMA_CLIENT_HOME_REQUESTS: ClientHomeRequestCardModel[] = [
  {
    id: "Quo-1056",
    code: "Quo-1056",
    reference: "Ref · AH-2291",
    stage: "quotation",
    mode: "sea",
    direction: "Import",
    subMode: "FCL",
    specsLines: ["2 × 40' HC + 1 × 20' GP"],
    cargoNameEn: "Furniture components",
    cargoNameAr: "مكونات أثاث",
    crd: "—",
    originEn: "Shanghai Port or Ningbo Port",
    originAr: "ميناء شنغهاي أو ميناء نينغبو",
    destinationEn: "Alexandria Port",
    destinationAr: "ميناء الإسكندرية",
    statusLabelEn: "Offers ready",
    statusLabelAr: "العروض جاهزة",
    ctaLabelEn: "View 3 offers",
    ctaLabelAr: "عرض 3 عروض أسعار",
    offersCount: 3,
    needsAction: true,
  },
  {
    id: "Req-1053",
    code: "Req-1053",
    reference: "Ref · AH-2291",
    stage: "request",
    mode: "sea",
    direction: "Import",
    subMode: "FCL",
    specsLines: ["1 × 40' HC"],
    cargoNameEn: "Kitchen fittings",
    cargoNameAr: "مستلزمات مطابخ",
    crd: "—",
    originEn: "Jebel Ali Port",
    originAr: "ميناء جبل علي",
    destinationEn: "Alexandria Port",
    destinationAr: "ميناء الإسكندرية",
    statusLabelEn: "Clarification required",
    statusLabelAr: "مطلوب توضيح",
    ctaLabelEn: "View request",
    ctaLabelAr: "عرض الطلب",
    offersCount: 0,
    needsAction: true,
  },
  {
    id: "Quo-1048",
    code: "Quo-1048",
    reference: "Ref · AH-2291",
    stage: "active",
    mode: "sea",
    direction: "Import",
    subMode: "FCL",
    specsLines: ["1 × 40' GP"],
    cargoNameEn: "Home textiles",
    cargoNameAr: "منسوجات منزلية",
    crd: "—",
    originEn: "Ningbo Port",
    originAr: "ميناء نينغبو",
    destinationEn: "Alexandria Port",
    destinationAr: "ميناء الإسكندرية",
    statusLabelEn: "Approved",
    statusLabelAr: "تمت الموافقة",
    ctaLabelEn: "View request",
    ctaLabelAr: "عرض الطلب",
    offersCount: 3,
    shippingLine: "Maersk Line",
    atd: "21 Oct 2026",
    eta: "—",
  },
  {
    id: "RFQ-1050",
    code: "RFQ-1050",
    reference: "Ref · AH-2291",
    stage: "request",
    mode: "road",
    direction: "Export",
    subMode: "FTL",
    specsLines: ["2,100 kg · 18 CBM", "Curtainsider"],
    cargoNameEn: "Retail fixtures",
    cargoNameAr: "تجهيزات متاجر",
    crd: "22 Oct 2026",
    originEn: "Dubai",
    originAr: "دبي",
    destinationEn: "Riyadh",
    destinationAr: "الرياض",
    requiredDeliveryDate: "24 Oct 2026",
    statusLabelEn: "Collecting the best offers for you",
    statusLabelAr: "نجمع لك أفضل العروض",
    ctaLabelEn: "View request",
    ctaLabelAr: "عرض الطلب",
    offersCount: 0,
  },
  {
    id: "RFQ-1049",
    code: "RFQ-1049",
    reference: "Ref · AH-2291",
    stage: "request",
    mode: "air",
    direction: "Import",
    specsLines: ["Actual 320 kg", "CBM 0.96"],
    cargoNameEn: "Temperature-controlled food samples",
    cargoNameAr: "عينات غذائية مبردة",
    crd: "16 Oct 2026",
    originEn: "Frankfurt Airport",
    originAr: "مطار فرانكفورت",
    destinationEn: "Cairo International Airport",
    destinationAr: "مطار القاهرة الدولي",
    statusLabelEn: "Collecting the best offers for you",
    statusLabelAr: "نجمع لك أفضل العروض",
    ctaLabelEn: "View request",
    ctaLabelAr: "عرض الطلب",
    offersCount: 0,
  },
  {
    id: "RFQ-1061",
    code: "RFQ-1061",
    reference: "Ref · AH-2291",
    stage: "request",
    mode: "sea",
    direction: "Import",
    subMode: "LCL",
    specsLines: ["1,850 kg"],
    cargoNameEn: "Spare parts",
    cargoNameAr: "قطع غيار",
    crd: "—",
    originEn: "Hamburg Port",
    originAr: "ميناء هامبورغ",
    destinationEn: "Alexandria Port",
    destinationAr: "ميناء الإسكندرية",
    statusLabelEn: "Collecting the best offers for you",
    statusLabelAr: "نجمع لك أفضل العروض",
    ctaLabelEn: "View request",
    ctaLabelAr: "عرض الطلب",
    offersCount: 0,
  },
];

export const INITIAL_CLIENT_LIVE_NOTIFICATIONS: ClientLiveNotification[] = [
  {
    id: "notif-1",
    rfqId: "Quo-1056",
    stage: "quotation",
    titleEn: "Offers ready",
    titleAr: "العروض جاهزة",
    bodyEn: "3 reviewed offers are ready for Quo-1056.",
    bodyAr: "3 عروض أسعار مراجَعة جاهزة للطلب Quo-1056.",
    timeEn: "Just now",
    timeAr: "الآن",
    unread: true,
  },
  {
    id: "notif-2",
    rfqId: "Req-1053",
    stage: "request",
    titleEn: "Request status updated",
    titleAr: "تحديث حالة الطلب",
    bodyEn: "Req-1053 is now Clarification required.",
    bodyAr: "أصبحت حالة Req-1053: مطلوب توضيح.",
    timeEn: "12 min ago",
    timeAr: "منذ 12 دقيقة",
    unread: true,
  },
  {
    id: "notif-3",
    rfqId: "RFQ-1061",
    stage: "request",
    titleEn: "Request submitted",
    titleAr: "تم إرسال الطلب",
    bodyEn: "RFQ-1061 was submitted for Spider review.",
    bodyAr: "تم إرسال RFQ-1061 لمراجعة فريق Spider.",
    timeEn: "Today, 09:12",
    timeAr: "اليوم، 09:12",
    unread: false,
  },
  {
    id: "notif-4",
    rfqId: "CLD-1040",
    stage: "history",
    titleEn: "Shipment completed",
    titleAr: "اكتملت الشحنة",
    bodyEn: "CLD-1040 was completed and moved to History.",
    bodyAr: "اكتملت الشحنة CLD-1040 وتم نقلها إلى السجل.",
    timeEn: "Yesterday",
    timeAr: "أمس",
    unread: false,
  },
];

/** Maps a live Firestore RfqRecord into a ClientHomeRequestCardModel. */
export function mapRfqToClientCard(r: RfqRecord): ClientHomeRequestCardModel {
  const modeRaw = (r.mode || "sea").toLowerCase();
  const mode: ClientTransportMode =
    modeRaw.includes("air")
      ? "air"
      : modeRaw.includes("land") || modeRaw.includes("road")
      ? "road"
      : "sea";

  const publishedQuotes = getClientVisibleQuotes(r);

  let stage: ClientStage = "request";
  if (
    r.status === "completed" ||
    r.status === "cancelled" ||
    r.status === "expired"
  ) {
    stage = "history";
  } else if (
    r.status === "awarded" ||
    r.status === "selected" ||
    r.status === "in_progress"
  ) {
    stage = "active";
  } else if (
    r.status === "offers_sent" ||
    r.status === "client_declined_all" ||
    (r.offersSentToClient && publishedQuotes.length > 0)
  ) {
    stage = "quotation";
  }

  const offersCount = publishedQuotes.length;
  const statusMap: Record<
    ClientStage,
    { en: string; ar: string; ctaEn: string; ctaAr: string }
  > = {
    quotation:
      r.status === "client_declined_all"
        ? {
            en: "All offers declined",
            ar: "تم رفض العروض",
            ctaEn: "View request",
            ctaAr: "عرض الطلب",
          }
        : {
            en: "Offers ready",
            ar: "العروض جاهزة",
            ctaEn: `View ${offersCount || 1} ${offersCount === 1 ? "offer" : "offers"}`,
            ctaAr: `عرض ${offersCount || 1} ${offersCount === 1 ? "عرض" : "عروض"}`,
          },
    active: {
      en: r.status === "in_progress" ? "Running" : "Approved",
      ar: r.status === "in_progress" ? "قيد التنفيذ" : "تمت الموافقة",
      ctaEn: "View shipment",
      ctaAr: "متابعة الشحنة",
    },
    history: {
      en:
        r.status === "cancelled"
          ? "Cancelled"
          : r.status === "expired"
          ? "Expired"
          : "Completed",
      ar:
        r.status === "cancelled"
          ? "ملغي"
          : r.status === "expired"
          ? "منتهي الصلاحية"
          : "مكتمل",
      ctaEn: "View summary",
      ctaAr: "عرض الملخص",
    },
    request: {
      en:
        r.status === "clarification_required"
          ? "Clarification required"
          : r.status === "draft"
          ? "Draft"
          : "Collecting the best offers for you",
      ar:
        r.status === "clarification_required"
          ? "مطلوب توضيح"
          : r.status === "draft"
          ? "مسودة"
          : "نجمع لك أفضل العروض",
      ctaEn: r.status === "draft" ? "Continue draft" : "View request",
      ctaAr: r.status === "draft" ? "استكمال المسودة" : "عرض الطلب",
    },
  };

  const st = statusMap[stage];
  const rawSubtype = (r.shipmentType || r.shipment?.specific?.shipmentType || "").toUpperCase();
  const subMode =
    mode === "sea"
      ? rawSubtype === "LCL"
        ? "LCL"
        : "FCL"
      : mode === "road"
      ? rawSubtype === "LTL"
        ? "LTL"
        : "FTL"
      : undefined;

  const containerSummary =
    r.shipment?.specific?.containers && r.shipment.specific.containers.length > 0
      ? r.shipment.specific.containers
          .map((c) => `${c.quantity || 1} × ${c.type}`)
          .join(" + ")
      : r.containerType;

  const specs = [
    containerSummary,
    r.weight && r.weight !== "0 kg" ? r.weight : undefined,
    r.volumeCbm ? `${r.volumeCbm} CBM` : undefined,
  ].filter(Boolean) as string[];

  const isExport =
    r.shipment?.common?.operationType === "export" ||
    Boolean(r.shipment?.common?.exportDepartureType);

  return {
    id: r.id,
    code: r.id,
    reference: `Ref · ${(r.requestId || r.id).replace(/[^A-Z0-9-]/gi, "").slice(0, 12)}`,
    stage,
    mode,
    direction: isExport ? "Export" : "Import",
    subMode,
    specsLines: specs.length > 0 ? specs : [r.cargo || "Standard cargo"],
    cargoNameEn: r.cargo || "General cargo",
    cargoNameAr: r.cargo || "بضائع عامة",
    crd: r.ready || r.shipment?.common?.ready || "—",
    originEn: r.origin || "Origin Port",
    originAr: r.origin || "ميناء التحميل",
    destinationEn: r.destination || "Destination Port",
    destinationAr: r.destination || "ميناء الوصول",
    statusLabelEn: st.en,
    statusLabelAr: st.ar,
    ctaLabelEn: st.ctaEn,
    ctaLabelAr: st.ctaAr,
    offersCount,
    needsAction:
      (stage === "quotation" && r.status !== "client_declined_all") ||
      r.status === "clarification_required",
    rawRfq: r,
  };
}
