import React, { useMemo, useState } from "react";
import {
  RfqRecord,
  RfqQuote,
  RfqTracking,
  BestAvailableRateBenchmark,
} from "../../../types/domain";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { formatAdminStageReference } from "./AdminCommandCenterTab";
import { AdminRfqLeftSidebar } from "./AdminRfqLeftSidebar";
import { IconClose } from "../../../components/ui/Icons";
import {
  PublishAdminRequestVersionInput,
  PublishAdminRequestVersionResult,
} from "../../../services/rfq/mutations";
import {
  AdminEditRequestFlow,
  AdminRequestLockedBanner,
  AdminVersionHistoryCard,
  isRequestEditLocked,
} from "./AdminRequestEditAndHistory";
import { AdminOfferRevisionMonitor } from "./AdminOfferRevisionMonitor";

interface AdminRfqCommercialExecutionPanelProps {
  rfq: RfqRecord;
  onBack: () => void;
  onViewClientProfile?: () => void;
  onSaveMarkups: (sellingPricesByQuoteId: Record<string, number>) => Promise<void>;
  onSendToClient: (
    selectedQuoteIds: string[],
    adminNotes: string,
    sellingPricesByQuoteId: Record<string, number>
  ) => Promise<void>;
  onStartFinalCall?: (
    countdownMinutes: number,
    visibleFields: string[],
    note?: string
  ) => Promise<void>;
  onShareBestRate?: (
    benchmark: BestAvailableRateBenchmark,
    providerIds: string[]
  ) => Promise<void>;
  onPublishVersion?: (
    input: PublishAdminRequestVersionInput
  ) => Promise<PublishAdminRequestVersionResult>;
  onStartExecution?: (initTracking?: { etd?: string; eta?: string }) => Promise<void>;
  onUpdateTracking: (patch: Partial<RfqTracking>) => Promise<void>;
  onCompleteShipment: () => Promise<void>;
}

export function AdminRfqCommercialExecutionPanel({
  rfq,
  onBack,
  onViewClientProfile,
  onSaveMarkups,
  onSendToClient,
  onStartFinalCall,
  onShareBestRate,
  onPublishVersion,
  onUpdateTracking,
  onCompleteShipment,
}: AdminRfqCommercialExecutionPanelProps) {
  const { lang, t } = useLanguage();
  const stageRef = formatAdminStageReference(rfq);
  const quotes = useMemo(() => rfq.quotes || [], [rfq.quotes]);
  const editLocked = isRequestEditLocked(rfq.stage, rfq.status);
  const [showEditRequestModal, setShowEditRequestModal] = useState(false);
  const [versionToast, setVersionToast] = useState<string | null>(null);
  const versionHistoryRef = React.useRef<HTMLDivElement>(null);

  const [selectedQuoteIds, setSelectedQuoteIds] = useState<string[]>(() =>
    quotes
      .filter(
        (q) =>
          (q.status === "active" || q.status === "selected") &&
          q.revisionStatus !== "pending_reconfirmation"
      )
      .map((q) => q.id)
  );

  // Safeguard: automatically remove any offer that becomes pending_reconfirmation
  React.useEffect(() => {
    setSelectedQuoteIds((prev) =>
      prev.filter((id) => {
        const q = quotes.find((x) => x.id === id);
        return q && q.revisionStatus !== "pending_reconfirmation";
      })
    );
  }, [quotes]);
  const [groupBy, setGroupBy] = useState<"route" | "provider">("route");
  const [expandedQuoteId, setExpandedQuoteId] = useState<string | null>(null);
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [currencyFilter, setCurrencyFilter] = useState<string>("all");

  // Per-offer freight selling price overrides (FREIGHT ONLY — never marks up discharge!)
  const [sellingOverrides, setSellingOverrides] = useState<Record<string, number>>(
    () => {
      const init: Record<string, number> = {};
      quotes.forEach((q) => {
        if (typeof q.sellingPrice === "number" && q.sellingPrice > 0) {
          init[q.id] = q.sellingPrice;
        }
      });
      return init;
    }
  );

  // Inline row markup editor draft state (freight-only)
  const [inlineMode, setInlineMode] = useState<"percent" | "fixed" | "final">("percent");
  const [inlineVal, setInlineVal] = useState<number>(5.2);

  // Batch markup modal state (Figma 1854:16703)
  const [showBatchMarkupModal, setShowBatchMarkupModal] = useState(false);
  const [batchMode, setBatchMode] = useState<"percent" | "fixed" | "final">("percent");
  const [batchVal, setBatchVal] = useState<number>(5.2);

  // Send to client dialog
  const [showSendModal, setShowSendModal] = useState(false);
  const [adminNotes, setAdminNotes] = useState(rfq.adminNotes || "");

  // Configure Final Call dialog (Figma 1818:156054)
  const [showFinalCallModal, setShowFinalCallModal] = useState(false);
  const [finalCallMinutes, setFinalCallMinutes] = useState(45);
  const [finalCallFields, setFinalCallFields] = useState<string[]>([
    "lowestPrice",
    "transitDays",
  ]);
  const [finalCallNote, setFinalCallNote] = useState("");

  // Share Best Available Rate dialog (Figma 1715:14916)
  // Spec Section 20: Exclude internal offers from benchmarks
  const lowestQuote = useMemo(() => {
    const active = quotes.filter(
      (q) => q.status !== "withdrawn" && q.providerId !== "internal"
    );
    if (active.length === 0) return null;
    return [...active].sort(
      (a, b) => (a.freightRate || a.totalPrice) - (b.freightRate || b.totalPrice)
    )[0];
  }, [quotes]);

  const [showShareBestModal, setShowShareBestModal] = useState(false);
  const [bestPrice, setBestPrice] = useState<string>(() =>
    String(
      rfq.bestAvailableRate?.price ??
        lowestQuote?.freightRate ??
        lowestQuote?.totalPrice ??
        3850
    )
  );
  const [bestCurrency, setBestCurrency] = useState<string>(
    rfq.bestAvailableRate?.currency || lowestQuote?.currency || "USD"
  );
  const [bestRouting, setBestRouting] = useState<"direct" | "indirect">(
    rfq.bestAvailableRate?.routing || "direct"
  );
  const [bestOriginPort, setBestOriginPort] = useState<string>(
    rfq.bestAvailableRate?.originPort || rfq.origin || ""
  );
  const [bestDestPort, setBestDestPort] = useState<string>(
    rfq.bestAvailableRate?.destinationPort || rfq.destination || ""
  );
  const [bestTransit, setBestTransit] = useState<string>(
    rfq.bestAvailableRate?.transitTime ||
      (lowestQuote?.transitDays ? `${lowestQuote.transitDays} days` : "18 days")
  );
  const [bestRouteInfo, setBestRouteInfo] = useState<string>(
    rfq.bestAvailableRate?.routeInfo || "Direct weekly service"
  );
  const [bestTags, setBestTags] = useState<string[]>(
    rfq.bestAvailableRate?.tags || ["All-in freight", "Includes origin THC"]
  );
  const [tagDraft, setTagDraft] = useState("");
  const [sharedToast, setSharedToast] = useState<string | null>(null);

  // Update Shipment & Sea B/L Release modal state
  const [showUpdateShipModal, setShowUpdateShipModal] = useState(false);
  const [showBlModal, setShowBlModal] = useState(false);
  const [blStatusInput, setBlStatusInput] = useState<
    "not_released" | "pending" | "released"
  >(rfq.tracking?.blStatus || "not_released");
  const [blDateInput, setBlDateInput] = useState<string>(
    rfq.tracking?.blDate || new Date().toISOString().slice(0, 10)
  );
  const [etdInput, setEtdInput] = useState(
    rfq.tracking?.atdOrEtd ||
      new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
  );
  const [etaInput, setEtaInput] = useState(
    rfq.tracking?.etaOrAta ||
      new Date(Date.now() + 23 * 86400000).toISOString().slice(0, 10)
  );
  const [trackStatusInput, setTrackStatusInput] = useState<
    "scheduled" | "departed" | "arrived"
  >(rfq.tracking?.status || "scheduled");

  const [submitting, setSubmitting] = useState(false);

  const getProviderFreight = (q: RfqQuote) => q.freightRate || q.totalPrice || 0;
  const getDischargeCost = (q: RfqQuote) =>
    (Number(q.originCharges) || 0) + (Number(q.destCharges) || 0);

  const getClientFreight = (q: RfqQuote) => {
    const ov = sellingOverrides[q.id];
    if (typeof ov === "number" && ov > 0) return ov;
    if (typeof q.sellingPrice === "number" && q.sellingPrice > 0)
      return q.sellingPrice;
    return getProviderFreight(q);
  };

  const getMarkupPercent = (q: RfqQuote) => {
    const cost = getProviderFreight(q);
    const sell = getClientFreight(q);
    if (cost <= 0 || sell <= cost) return 0;
    return Number((((sell - cost) / cost) * 100).toFixed(1));
  };

  const toggleQuote = (id: string) => {
    setSelectedQuoteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const uniqueProviders = useMemo(
    () => Array.from(new Set(quotes.map((q) => q.providerCompany))).sort(),
    [quotes]
  );
  const uniqueCurrencies = useMemo(
    () => Array.from(new Set(quotes.map((q) => q.currency || "USD"))).sort(),
    [quotes]
  );

  const filteredQuotes = useMemo(() => {
    return quotes.filter((q) => {
      if (providerFilter !== "all" && q.providerCompany !== providerFilter)
        return false;
      if (currencyFilter !== "all" && (q.currency || "USD") !== currencyFilter)
        return false;
      return true;
    });
  }, [quotes, providerFilter, currencyFilter]);

  const groupedQuotes = useMemo(() => {
    const groups: Record<string, RfqQuote[]> = {};
    filteredQuotes.forEach((q) => {
      const key =
        groupBy === "provider"
          ? q.providerCompany
          : `${t("From", "من")} ${rfq.origin}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(q);
    });
    return Object.entries(groups);
  }, [filteredQuotes, groupBy, rfq.origin, t]);

  const awardedQuote = useMemo(
    () =>
      quotes.find((q) => q.id === rfq.selectedQuoteId) ||
      quotes.find((q) => q.status === "selected") ||
      rfq.selectedQuote,
    [quotes, rfq.selectedQuoteId, rfq.selectedQuote]
  );

  const handleApplyInlineMarkup = async (q: RfqQuote) => {
    const base = getProviderFreight(q);
    const nextSell =
      inlineMode === "final"
        ? Math.max(0, Math.round(inlineVal))
        : inlineMode === "percent"
        ? Math.round(base * (1 + inlineVal / 100))
        : Math.round(base + inlineVal);
    const nextMap = { ...sellingOverrides, [q.id]: nextSell };
    setSellingOverrides(nextMap);
    setSubmitting(true);
    try {
      await onSaveMarkups({ [q.id]: nextSell });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyBatchMarkup = async () => {
    const patch: Record<string, number> = {};
    selectedQuoteIds.forEach((id) => {
      const q = quotes.find((x) => x.id === id);
      if (!q) return;
      const base = getProviderFreight(q);
      patch[id] =
        batchMode === "final"
          ? Math.max(0, Math.round(batchVal))
          : batchMode === "percent"
          ? Math.round(base * (1 + batchVal / 100))
          : Math.round(base + batchVal);
    });
    setSellingOverrides((prev) => ({ ...prev, ...patch }));
    setSubmitting(true);
    try {
      await onSaveMarkups(patch);
      setShowBatchMarkupModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const isSameAsLastSentSet = useMemo(() => {
    if (rfq.status !== "offers_sent" || selectedQuoteIds.length === 0) return false;
    const prev = (
      rfq.lastSentQuoteIds && rfq.lastSentQuoteIds.length > 0
        ? rfq.lastSentQuoteIds
        : quotes.filter((q) => q.sentToClient).map((q) => q.id)
    )
      .filter(Boolean)
      .sort();
    const next = [...selectedQuoteIds].filter(Boolean).sort();
    return (
      prev.length > 0 &&
      prev.length === next.length &&
      prev.every((id, i) => id === next[i])
    );
  }, [rfq.status, rfq.lastSentQuoteIds, quotes, selectedQuoteIds]);

  const handleConfirmSend = async () => {
    if (selectedQuoteIds.length === 0 || isSameAsLastSentSet) return;
    setSubmitting(true);
    try {
      const finalPrices: Record<string, number> = {};
      selectedQuoteIds.forEach((id) => {
        const q = quotes.find((x) => x.id === id);
        if (q) finalPrices[id] = getClientFreight(q);
      });
      await onSendToClient(selectedQuoteIds, adminNotes, finalPrices);
      setShowSendModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const isExecutionStage = ["approved", "in_progress", "history"].includes(
    rfq.stage
  );

  return (
    <div className="w-full">
      {/* Dark Sub-Header Breadcrumb Bar */}
      <AdminSubHeaderBar
        breadcrumbs={[
          { label: t("RFQ pipeline", "مسار الطلبات"), onClick: onBack },
          { label: stageRef },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight font-mono">
              {stageRef}
            </h1>
            <span className="text-[13px] text-[#64748b]">
              {rfq.clientCompany} · {rfq.mode.toUpperCase()}
              {rfq.shipmentType ? ` · ${rfq.shipmentType}` : ""} ·{" "}
              {t("Received", "استُلم")}{" "}
              {new Date(rfq.createdAt).toLocaleDateString(
                lang === "ar" ? "ar-EG" : "en-GB",
                { day: "numeric", month: "short", year: "numeric" }
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onPublishVersion && (
              <button
                type="button"
                disabled={editLocked}
                onClick={() => setShowEditRequestModal(true)}
                className={`h-10 px-4 rounded-[8px] text-[13px] font-bold transition-colors ${
                  editLocked
                    ? "bg-white/60 border border-[#cbd5e1] text-[#94a3b8] cursor-not-allowed"
                    : "bg-white border border-[#061426]/80 hover:bg-[#f8fafc] text-[#061426] cursor-pointer"
                }`}
              >
                {t("Edit request", "تعديل الطلب")}
              </button>
            )}
            {rfq.stage === "offer" && onShareBestRate && (
              <button
                type="button"
                onClick={() => setShowShareBestModal(true)}
                className="h-10 px-4 rounded-[8px] bg-white border border-[#061426]/80 hover:bg-[#f8fafc] text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {t("Share best rate", "مشاركة أفضل سعر")}
              </button>
            )}
            {rfq.stage === "offer" && onStartFinalCall && (
              <button
                type="button"
                onClick={() => setShowFinalCallModal(true)}
                className="h-10 px-4 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold cursor-pointer"
              >
                {t("Send Final Call", "إرسال النداء الأخير")}
              </button>
            )}

            {rfq.stage === "quotation" && (
              <span className="px-4 py-2 rounded-[8px] bg-[#fef3c7] text-[#92400e] text-[12.5px] font-bold">
                {t(
                  "Offers sent · awaiting client decision",
                  "تم إرسال العروض · بانتظار قرار العميل"
                )}
              </span>
            )}

            {(rfq.stage === "in_progress" || rfq.stage === "approved") && (
              <>
                <button
                  type="button"
                  onClick={() => setShowUpdateShipModal(true)}
                  className="h-10 px-4 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold cursor-pointer"
                >
                  {t("Update shipment", "تحديث الشحنة")}
                </button>
                {rfq.mode === "sea" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setBlStatusInput(rfq.tracking?.blStatus || "not_released");
                      setBlDateInput(
                        rfq.tracking?.blDate || new Date().toISOString().slice(0, 10)
                      );
                      setShowBlModal(true);
                    }}
                    className="h-10 px-4 rounded-[8px] bg-white border border-[#061426]/80 hover:bg-[#f8fafc] text-[#061426] text-[13px] font-bold cursor-pointer"
                  >
                    {t("Update B/L status", "تحديث حالة B/L")}
                  </button>
                )}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      await onCompleteShipment();
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold cursor-pointer"
                >
                  {submitting
                    ? t("Completing...", "جاري الإغلاق...")
                    : t("Complete & Move to History", "إكمال ونقل للسجل")}
                </button>
              </>
            )}

            {rfq.stage === "history" && (
              <span className="px-4 py-2 rounded-[8px] bg-[#e2e8f0] text-[#334155] text-[12.5px] font-bold">
                {t("Closed · History", "مغلق · السجل")}
              </span>
            )}
          </div>
        </div>

        {/* Locked Stage Banner (Figma 09 · Approved / In progress / History) */}
        {editLocked && <AdminRequestLockedBanner />}

        {/* 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 cols: Shared Figma RFQ Summary Sidebar */}
          <div className="lg:col-span-4">
            <AdminRfqLeftSidebar
              rfq={rfq}
              onViewClientProfile={onViewClientProfile}
            />
          </div>

          {/* Right 8 cols */}
          <div className="lg:col-span-8 space-y-5">
            {isExecutionStage ? (
              <>
                {/* Card 1: Execution (Figma 1410:25850) */}
                <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[16px] font-extrabold text-[#061426]">
                        {t("Execution", "التنفيذ")}
                      </h2>
                      <p className="text-[12px] text-[#64748b] mt-1">
                        {rfq.stage === "history"
                          ? t(
                              "This shipment is closed and archived in History.",
                              "تم إغلاق هذه الشحنة وأرشفتها في السجل."
                            )
                          : t(
                              "Execution started automatically after client selection. Close the record only when shipment coordination is finished.",
                              "بدأ التنفيذ تلقائياً بعد اختيار العميل. أغلق السجل فقط عند انتهاء تنسيق الشحنة."
                            )}
                      </p>
                    </div>
                  </div>

                  {awardedQuote && (
                    <div className="grid grid-cols-2 gap-4 pt-2 text-[12.5px]">
                      <div>
                        <div className="text-[11px] text-[#64748b]">
                          {t("Provider", "مزود الخدمة")}
                        </div>
                        <div className="font-extrabold text-[#061426] mt-0.5">
                          {awardedQuote.providerCompany}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#64748b]">
                          {t("Started", "تاريخ البدء")}
                        </div>
                        <div className="font-bold text-[#061426] mt-0.5">
                          {rfq.tracking?.updatedAt
                            ? new Date(rfq.tracking.updatedAt).toLocaleDateString(
                                lang === "ar" ? "ar-EG" : "en-GB",
                                {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                }
                              )
                            : "—"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#64748b]">
                          {t("Client freight price", "سعر الشحن للعميل")}
                        </div>
                        <div className="font-mono font-extrabold text-[#061426] mt-0.5">
                          {awardedQuote.currency}{" "}
                          {getClientFreight(awardedQuote).toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#64748b]">
                          {t("Discharge", "مصاريف التفريغ")}
                        </div>
                        <div className="font-mono font-bold text-[#061426] mt-0.5">
                          {awardedQuote.currency}{" "}
                          {getDischargeCost(awardedQuote).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card 2: Shipment dates & B/L release status (Figma 1410:25850) */}
                <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-[16px] font-extrabold text-[#061426]">
                      {t("Shipment dates", "مواعيد الشحنة")}
                    </h2>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#eef2f7] text-[#334155] uppercase">
                      <span className="w-1.5 h-1.5 rounded-[2px] bg-[#64748b]" />
                      {rfq.tracking?.status === "arrived"
                        ? t("ARRIVED", "وصلت")
                        : rfq.tracking?.status === "departed"
                        ? t("DEPARTED", "أبحرت")
                        : t("DEPARTURE SCHEDULED", "مجدول للإبحار")}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-[12.5px]">
                    <div>
                      <div className="text-[11px] text-[#64748b]">
                        {rfq.tracking?.status === "departed" ||
                        rfq.tracking?.status === "arrived"
                          ? t("Departure · ATD", "المغادرة · ATD")
                          : t("Departure · ETD", "المغادرة · ETD")}
                      </div>
                      <div className="font-mono font-extrabold text-[#061426] mt-0.5">
                        {rfq.tracking?.atdOrEtd || t("Pending", "قيد التحديد")}
                      </div>
                      <div className="text-[11px] text-[#64748b]">
                        {rfq.tracking?.status === "departed" ||
                        rfq.tracking?.status === "arrived"
                          ? t("Actual", "فعلي")
                          : t("Estimated", "تقديري")}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#64748b]">
                        {rfq.tracking?.status === "arrived"
                          ? t("Arrival · ATA", "الوصول · ATA")
                          : t("Arrival · ETA", "الوصول · ETA")}
                      </div>
                      <div className="font-mono font-extrabold text-[#061426] mt-0.5">
                        {rfq.tracking?.etaOrAta || t("Pending", "قيد التحديد")}
                      </div>
                      <div className="text-[11px] text-[#64748b]">
                        {rfq.tracking?.status === "arrived"
                          ? t("Actual", "فعلي")
                          : t("Estimated", "تقديري")}
                      </div>
                    </div>
                  </div>

                  {rfq.mode === "sea" && (
                    <div className="pt-4 border-t border-[#eef2f7] flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] text-[#64748b]">
                          {t("B/L release status", "حالة إصدار بوليصة الشحن")}
                        </div>
                        <div className="text-[12.5px] font-semibold text-[#061426] mt-0.5">
                          {rfq.tracking?.blStatus === "released" && rfq.tracking?.blDate
                            ? t(
                                `Released on ${rfq.tracking.blDate}`,
                                `تم الإصدار بتاريخ ${rfq.tracking.blDate}`
                              )
                            : t(
                                "The client is notified when the B/L is released.",
                                "يتم إشعار العميل فور إصدار بوليصة الشحن."
                              )}
                        </div>
                        <div className="text-[11px] text-[#64748b] mt-1">
                          {t(
                            "Each update is sent to the client as a notification.",
                            "يُرسل كل تحديث إلى العميل كإشعار فوري."
                          )}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                          rfq.tracking?.blStatus === "released"
                            ? "bg-[#e6f7ee] text-[#15803d]"
                            : rfq.tracking?.blStatus === "pending"
                            ? "bg-[#fff4dc] text-[#8a5a00]"
                            : "bg-[#eef2f7] text-[#475569]"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-[2px] ${
                            rfq.tracking?.blStatus === "released"
                              ? "bg-[#16a34a]"
                              : rfq.tracking?.blStatus === "pending"
                              ? "bg-[#8a5a00]"
                              : "bg-[#64748b]"
                          }`}
                        />
                        {rfq.tracking?.blStatus === "released"
                          ? t("RELEASED", "تم الإصدار")
                          : rfq.tracking?.blStatus === "pending"
                          ? t("PENDING RELEASE", "قيد الإصدار")
                          : t("NOT RELEASED", "لم تصدر بعد")}
                      </span>
                    </div>
                  )}
                </div>

                {/* Card 3: Activity (Figma 1410:25850) */}
                <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 sm:p-6 space-y-3">
                  <h2 className="text-[15px] font-extrabold text-[#061426]">
                    {t("Activity", "النشاط")}
                  </h2>
                  <div className="space-y-3 text-[12px]">
                    {rfq.stage === "history" && (
                      <div>
                        <div className="text-[11px] text-[#64748b]">
                          {rfq.completedAt
                            ? new Date(rfq.completedAt).toLocaleString()
                            : t("Completed", "مكتمل")}
                        </div>
                        <div className="font-semibold text-[#061426]">
                          {t("Shipment completed and moved to History", "اكتملت الشحنة وتم نقلها للسجل")}
                        </div>
                      </div>
                    )}
                    {rfq.activityLog && rfq.activityLog.length > 0 ? (
                      [...rfq.activityLog].reverse().map((entry) => (
                        <div key={entry.id}>
                          <div className="text-[11px] text-[#64748b]">
                            {entry.timestamp
                              ? new Date(entry.timestamp).toLocaleString()
                              : "—"}
                          </div>
                          <div className="font-semibold text-[#061426]">
                            {entry.message}
                          </div>
                        </div>
                      ))
                    ) : (
                      <>
                        <div>
                          <div className="text-[11px] text-[#64748b]">
                            {rfq.executionStartedAt
                              ? new Date(rfq.executionStartedAt).toLocaleString()
                              : rfq.tracking?.updatedAt
                              ? new Date(rfq.tracking.updatedAt).toLocaleString()
                              : t("Active", "نشط")}
                          </div>
                          <div className="font-semibold text-[#061426]">
                            {t(
                              "Execution started automatically after client selection",
                              "بدأ التنفيذ تلقائياً بعد اختيار العميل"
                            )}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#64748b]">
                            {rfq.selectedAt
                              ? new Date(rfq.selectedAt).toLocaleString()
                              : new Date(rfq.createdAt).toLocaleDateString()}
                          </div>
                          <div className="font-semibold text-[#061426]">
                            {rfq.clientCompany}{" "}
                            {t("selected Offer", "اختار العرض")}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Request Amendment · Offer Revision Monitoring Card (Figma 4399:30401) */}
                <AdminOfferRevisionMonitor
                  rfq={rfq}
                  onScrollToVersionHistory={() =>
                    versionHistoryRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "center",
                    })
                  }
                />

                {/* Commercial Review Offers Card (Figma 1410:25167 & 1854:16319) */}
                <div className="rounded-[16px] bg-white/95 backdrop-blur-md border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 sm:p-6 space-y-4">
                {rfq.bestAvailableRate && (
                  <div className="flex justify-center">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e6f7ee] text-[#15803d] text-[10.5px] font-extrabold uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-[2px] bg-[#16a34a]" />
                      {t(
                        `RATE SHARED · ${rfq.bestAvailableRate.sharedWithCount} PROVIDERS · ${new Date(
                          rfq.bestAvailableRate.sharedAt
                        ).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}`,
                        `تمت مشاركة السعر · ${rfq.bestAvailableRate.sharedWithCount} مزودين`
                      )}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[13px] font-semibold text-[#061426]">
                    {t("Provider offers", "عروض المزودين")} ·{" "}
                    <span className="font-normal text-[#64748b]">
                      {quotes.length} {t("offers from", "عروض من")}{" "}
                      {uniqueProviders.length} {t("Providers", "مزودين")} ·{" "}
                      {groupBy === "route"
                        ? t("grouped by route", "مجمّعة حسب المسار")
                        : t("grouped by provider", "مجمّعة حسب المزود")}
                    </span>
                  </p>
                </div>

                {/* Filter Pills + Group By tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={providerFilter}
                      onChange={(e) => setProviderFilter(e.target.value)}
                      className="h-8 px-3 rounded-full bg-white border border-[#dbe3ef] text-[12px] font-semibold text-[#061426]"
                    >
                      <option value="all">{t("All providers", "كل المزودين")}</option>
                      {uniqueProviders.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>

                    <select
                      value={currencyFilter}
                      onChange={(e) => setCurrencyFilter(e.target.value)}
                      className="h-8 px-3 rounded-full bg-white border border-[#dbe3ef] text-[12px] font-semibold text-[#061426]"
                    >
                      <option value="all">{t("All currencies", "كل العملات")}</option>
                      {uniqueCurrencies.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-3 text-[12px]">
                    <span className="text-[#64748b]">
                      {t("Group by:", "تجميع حسب:")}
                    </span>
                    <button
                      type="button"
                      onClick={() => setGroupBy("route")}
                      className={`pb-1 font-bold cursor-pointer ${
                        groupBy === "route"
                          ? "text-[#0062e6] border-b-2 border-[#0062e6]"
                          : "text-[#64748b] hover:text-[#061426]"
                      }`}
                    >
                      {t("Route", "المسار")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setGroupBy("provider")}
                      className={`pb-1 font-bold cursor-pointer ${
                        groupBy === "provider"
                          ? "text-[#0062e6] border-b-2 border-[#0062e6]"
                          : "text-[#64748b] hover:text-[#061426]"
                      }`}
                    >
                      {t("Provider", "المزود")}
                    </button>
                  </div>
                </div>

                {/* Selection Action Banner (Figma 1410:25167) */}
                {(rfq.stage === "offer" || rfq.stage === "quotation") && quotes.length > 0 && (
                  <div className="rounded-[12px] bg-[#eef4fb] border border-[#d6e4f7] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                      <span className="font-extrabold text-[#061426]">
                        {selectedQuoteIds.length}{" "}
                        {t("offers selected", "عروض محددة")}
                      </span>
                      <span className="text-[#475569]">
                        {t(
                          "Set a markup for each offer, or for all selected at once.",
                          "حدد هامش الربح لكل عرض أو لجميع العروض المحددة دفعة واحدة."
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={selectedQuoteIds.length === 0}
                        onClick={() => setShowBatchMarkupModal(true)}
                        className="h-9 px-4 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] disabled:opacity-50 text-white text-[12px] font-bold cursor-pointer"
                      >
                        {t("Set markup for selected", "تحديد الهامش للمحدد")}
                      </button>
                      <button
                        type="button"
                        disabled={selectedQuoteIds.length === 0}
                        onClick={() => setShowSendModal(true)}
                        className="h-9 px-4 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] disabled:opacity-50 text-[#061426] text-[12px] font-bold cursor-pointer"
                      >
                        {t(
                          `Send ${selectedQuoteIds.length} offers to client`,
                          `إرسال ${selectedQuoteIds.length} عروض للعميل`
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Grouped Offer Tables with Expandable Markup Editor (Figma 1854:16319) */}
                {quotes.length === 0 ? (
                  <div className="py-12 text-center text-[13px] text-[#64748b]">
                    {t(
                      "No provider offers submitted yet.",
                      "لم يتم استلام عروض من المزودين بعد."
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {groupedQuotes.map(([groupTitle, list]) => {
                      const fastest = Math.min(
                        ...list.map((q) => q.transitDays || 999)
                      );
                      return (
                        <div key={groupTitle} className="space-y-2">
                          <div className="flex items-center gap-2 text-[12.5px]">
                            <span className="font-extrabold text-[#061426]">
                              {groupTitle}
                            </span>
                            {fastest < 999 && (
                              <span className="text-[11px] text-[#64748b]">
                                {t(`Fastest ${fastest} days`, `الأسرع ${fastest} يوم`)}
                              </span>
                            )}
                          </div>

                          <div className="rounded-[12px] border border-[#e5ecf5] overflow-hidden">
                            <div className="overflow-x-auto">
                              <table className="w-full text-start border-collapse text-[12px]">
                                <thead>
                                  <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                                    <th className="py-2.5 ps-3 pe-1 w-14"></th>
                                    <th className="py-2.5 px-2 text-start">
                                      {t("Provider · service", "المزود · الخدمة")}
                                    </th>
                                    <th className="py-2.5 px-2 text-start">
                                      {t("Carrier · schedule", "الناقل · الجدول")}
                                    </th>
                                    <th className="py-2.5 px-2 text-end">
                                      {t("Provider Cost", "تكلفة المزود")}
                                    </th>
                                    <th className="py-2.5 px-2 text-end">
                                      {t("Discharge", "التفريغ")}
                                    </th>
                                    <th className="py-2.5 px-2 text-end">
                                      {t("Markup", "الهامش")}
                                    </th>
                                    <th className="py-2.5 px-2 text-end">
                                      {t("Client freight price", "سعر الشحن للعميل")}
                                    </th>
                                    <th className="py-2.5 pe-3 ps-2 text-end">
                                      {t("Status", "الحالة")}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#eef2f7]">
                                  {list.map((q) => {
                                    const isExpanded = expandedQuoteId === q.id;
                                    const checked = selectedQuoteIds.includes(q.id);
                                    const cost = getProviderFreight(q);
                                    const discharge = getDischargeCost(q);
                                    const clientFreight = getClientFreight(q);
                                    const pct = getMarkupPercent(q);
                                    const isWithdrawn = q.status === "withdrawn";

                                    return (
                                      <React.Fragment key={q.id}>
                                        <tr
                                          onClick={() => {
                                            if (isExpanded) {
                                              setExpandedQuoteId(null);
                                            } else {
                                              setExpandedQuoteId(q.id);
                                              setInlineMode("percent");
                                              setInlineVal(pct || 5.2);
                                            }
                                          }}
                                          className="hover:bg-[#f8fafc] cursor-pointer"
                                        >
                                          <td
                                            className="py-3.5 ps-3 pe-1 whitespace-nowrap"
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            <div className="flex items-center gap-2">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setExpandedQuoteId(
                                                    isExpanded ? null : q.id
                                                  )
                                                }
                                                className="text-[#64748b] hover:text-[#061426] font-bold w-4 cursor-pointer"
                                              >
                                                {isExpanded ? "⌄" : "›"}
                                              </button>
                                              {(rfq.stage === "offer" || rfq.stage === "quotation") && (
                                                <input
                                                  type="checkbox"
                                                  checked={checked}
                                                  disabled={
                                                    isWithdrawn ||
                                                    q.revisionStatus ===
                                                      "pending_reconfirmation"
                                                  }
                                                  title={
                                                    q.revisionStatus ===
                                                    "pending_reconfirmation"
                                                      ? t(
                                                          "Pending reconfirmation — provider must reconfirm or update before quoting.",
                                                          "بانتظار إعادة التأكيد — يجب على المزود التأكيد أو التحديث أولاً."
                                                        )
                                                      : undefined
                                                  }
                                                  onChange={() =>
                                                    toggleQuote(q.id)
                                                  }
                                                  className="w-4 h-4 rounded accent-[#0062e6] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                                />
                                              )}
                                            </div>
                                          </td>
                                          <td className="py-3.5 px-2">
                                            <div className="font-bold text-[#061426]">
                                              {q.providerCompany}
                                            </div>
                                            <div className="text-[11px] text-[#64748b] capitalize">
                                              {q.routingType}
                                            </div>
                                          </td>
                                          <td className="py-3.5 px-2">
                                            <div className="font-medium text-[#061426]">
                                              {q.shippingLine ||
                                                t("Standard carrier", "خط ملاحي")}
                                            </div>
                                            <div className="text-[11px] text-[#64748b]">
                                              {q.transitDays}{" "}
                                              {t("days", "يوم")}
                                            </div>
                                          </td>
                                          <td className="py-3.5 px-2 text-end font-mono font-bold text-[#061426] whitespace-nowrap">
                                            {q.currency} {cost.toLocaleString()}
                                          </td>
                                          <td className="py-3.5 px-2 text-end font-mono text-[#334155] whitespace-nowrap">
                                            {q.currency}{" "}
                                            {discharge.toLocaleString()}
                                          </td>
                                          <td className="py-3.5 px-2 text-end font-mono font-semibold text-[#061426]">
                                            {pct > 0 ? `${pct} %` : "—"}
                                          </td>
                                          <td className="py-3.5 px-2 text-end font-mono font-extrabold text-[#061426] whitespace-nowrap">
                                            {q.currency}{" "}
                                            {clientFreight.toLocaleString()}
                                          </td>
                                          <td className="py-3.5 pe-3 ps-2 text-end whitespace-nowrap">
                                            <span
                                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                                                isWithdrawn
                                                  ? "bg-[#f1f5f9] text-[#64748b]"
                                                  : q.revisionStatus ===
                                                      "pending_reconfirmation"
                                                    ? "bg-[#fef3c7] text-[#92400e]"
                                                    : "bg-[#e6f7ee] text-[#15803d]"
                                              }`}
                                            >
                                              <span
                                                className={`w-1.5 h-1.5 rounded-[2px] ${
                                                  isWithdrawn
                                                    ? "bg-[#94a3b8]"
                                                    : q.revisionStatus ===
                                                        "pending_reconfirmation"
                                                      ? "bg-[#d97706]"
                                                      : "bg-[#16a34a]"
                                                }`}
                                              />
                                              {isWithdrawn
                                                ? t("WITHDRAWN", "مسحوب")
                                                : q.revisionStatus ===
                                                    "pending_reconfirmation"
                                                  ? t(
                                                      "PENDING RECONFIRMATION",
                                                      "بانتظار التأكيد"
                                                    )
                                                  : t("COMPATIBLE", "متوافق")}
                                            </span>
                                          </td>
                                        </tr>

                                        {/* Expanded Inline Freight Markup Editor & Offer Details (Figma 1854:16319) */}
                                        {isExpanded && (
                                          <tr>
                                            <td
                                              colSpan={8}
                                              className="bg-[#f8fafd] px-5 py-4 space-y-4 border-t border-[#e5ecf5]"
                                            >
                                              {(rfq.stage === "offer" || rfq.stage === "quotation") && (
                                                <div className="rounded-[12px] bg-white border border-[#dbe3ef] p-4 flex flex-wrap items-center justify-between gap-3">
                                                  <div>
                                                    <div className="text-[12.5px] font-extrabold text-[#061426]">
                                                      {t(
                                                        "Markup on freight",
                                                        "هامش الربح على الشحن"
                                                      )}
                                                    </div>
                                                    <div className="text-[11px] text-[#64748b]">
                                                      {t(
                                                        "Applied to the freight price only",
                                                        "يُطبق على سعر الشحن فقط"
                                                      )}
                                                    </div>
                                                  </div>

                                                  <div className="flex flex-wrap items-center gap-2.5">
                                                    <select
                                                      value={inlineMode}
                                                      onChange={(e) =>
                                                        setInlineMode(
                                                          e.target.value as
                                                            | "percent"
                                                            | "fixed"
                                                            | "final"
                                                        )
                                                      }
                                                      className="h-9 px-3 rounded-[8px] border border-[#cbd5e1] bg-white text-[12px] font-semibold"
                                                    >
                                                      <option value="percent">
                                                        {t("% of freight", "% من الشحن")}
                                                      </option>
                                                      <option value="fixed">
                                                        {t("Fixed amount", "مبلغ ثابت")}
                                                      </option>
                                                      <option value="final">
                                                        {t("Final price", "السعر النهائي")}
                                                      </option>
                                                    </select>

                                                    <input
                                                      type="number"
                                                      step="0.1"
                                                      min={0}
                                                      value={inlineVal}
                                                      onChange={(e) =>
                                                        setInlineVal(
                                                          Number(e.target.value) || 0
                                                        )
                                                      }
                                                      className="w-20 h-9 px-2.5 rounded-[8px] border border-[#cbd5e1] text-[12.5px] font-mono font-bold"
                                                    />

                                                    <div className="px-3 py-1.5 rounded-[8px] bg-[#f1f5f9] text-start">
                                                      <div className="text-[9.5px] text-[#64748b]">
                                                        {t(
                                                          "Client freight price",
                                                          "سعر الشحن للعميل"
                                                        )}
                                                      </div>
                                                      <div className="font-mono text-[13px] font-extrabold text-[#061426]">
                                                        {q.currency}{" "}
                                                        {(inlineMode === "final"
                                                          ? Math.max(
                                                              0,
                                                              Math.round(inlineVal)
                                                            )
                                                          : inlineMode === "percent"
                                                          ? Math.round(
                                                              cost *
                                                                (1 + inlineVal / 100)
                                                            )
                                                          : Math.round(
                                                              cost + inlineVal
                                                            )
                                                        ).toLocaleString()}
                                                      </div>
                                                    </div>

                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        setInlineVal(0);
                                                        setSellingOverrides((prev) => {
                                                          const copy = { ...prev };
                                                          delete copy[q.id];
                                                          return copy;
                                                        });
                                                      }}
                                                      className="text-[12px] font-bold text-[#0062e6] hover:underline px-2 cursor-pointer"
                                                    >
                                                      {t("Reset", "إعادة")}
                                                    </button>

                                                    <button
                                                      type="button"
                                                      disabled={submitting}
                                                      onClick={() =>
                                                        handleApplyInlineMarkup(q)
                                                      }
                                                      className="h-9 px-4 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[12px] font-bold cursor-pointer"
                                                    >
                                                      {t("Apply", "تطبيق")}
                                                    </button>
                                                  </div>
                                                </div>
                                              )}

                                              {/* Offer Details 4-column grid */}
                                              <div className="space-y-2.5">
                                                <div className="text-[12px] font-extrabold text-[#061426]">
                                                  {t("Offer details", "تفاصيل العرض")}
                                                </div>
                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11.5px]">
                                                  <div>
                                                    <div className="text-[#64748b]">
                                                      {t("Provider", "المزود")}
                                                    </div>
                                                    <div className="font-bold text-[#061426]">
                                                      {q.providerCompany}
                                                    </div>
                                                  </div>
                                                  <div>
                                                    <div className="text-[#64748b]">
                                                      {t("Route", "المسار")}
                                                    </div>
                                                    <div className="font-bold text-[#061426]">
                                                      {rfq.origin} → {rfq.destination}
                                                    </div>
                                                  </div>
                                                  <div>
                                                    <div className="text-[#64748b]">
                                                      {t("Routing", "نوع المسار")}
                                                    </div>
                                                    <div className="font-bold text-[#061426] capitalize">
                                                      {q.routingType}
                                                    </div>
                                                  </div>
                                                  <div>
                                                    <div className="text-[#64748b]">
                                                      {t("Transit time", "مدة العبور")}
                                                    </div>
                                                    <div className="font-bold text-[#061426]">
                                                      {q.transitDays}{" "}
                                                      {t("days", "يوم")}
                                                    </div>
                                                  </div>
                                                  <div>
                                                    <div className="text-[#64748b]">
                                                      {t("Offer validity", "صلاحية العرض")}
                                                    </div>
                                                    <div className="font-bold text-[#061426]">
                                                      {q.validUntil || "—"}
                                                    </div>
                                                  </div>
                                                  <div>
                                                    <div className="text-[#64748b]">
                                                      {t("Provider freight", "شحن المزود")}
                                                    </div>
                                                    <div className="font-mono font-bold text-[#061426]">
                                                      {q.currency}{" "}
                                                      {cost.toLocaleString()}
                                                    </div>
                                                  </div>
                                                  <div>
                                                    <div className="text-[#64748b]">
                                                      {t("Discharge cost", "تكلفة التفريغ")}
                                                    </div>
                                                    <div className="font-mono font-bold text-[#061426]">
                                                      {q.currency}{" "}
                                                      {discharge.toLocaleString()} (
                                                      {t("not marked up", "بدون هامش")})
                                                    </div>
                                                  </div>
                                                </div>
                                              </div>
                                            </td>
                                          </tr>
                                        )}
                                      </React.Fragment>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              </>
            )}

            {/* Version History Card (Figma 4369:19364) */}
            <div ref={versionHistoryRef}>
              <AdminVersionHistoryCard rfq={rfq} />
            </div>
          </div>
        </div>
      </div>

      {/* Batch Set Markup Modal with Live Preview (Figma 1854:16703) */}
      {showBatchMarkupModal && (
        <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[620px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-[18px] font-extrabold text-[#061426]">
                  {t(
                    `Set markup for ${selectedQuoteIds.length} selected offers`,
                    `تحديد الهامش لـ ${selectedQuoteIds.length} عروض مختارة`
                  )}
                </h3>
                <p className="text-[12px] text-[#64748b] mt-0.5">
                  {t(
                    "The same rule is applied to each offer's freight price in its own currency.",
                    "يتم تطبيق نفس القاعدة على سعر الشحن لكل عرض بعملته."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBatchMarkupModal(false)}
                className="w-8 h-8 rounded-full hover:bg-[#f1f5f9] flex items-center justify-center cursor-pointer"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select
                value={batchMode}
                onChange={(e) =>
                  setBatchMode(e.target.value as "percent" | "fixed" | "final")
                }
                className="h-10 px-3 rounded-[10px] border border-[#cbd5e1] text-[13px] font-semibold"
              >
                <option value="percent">{t("% of freight", "% من الشحن")}</option>
                <option value="fixed">{t("Fixed amount (+)", "مبلغ ثابت (+)")}</option>
                <option value="final">{t("Final price", "السعر النهائي")}</option>
              </select>
              <input
                type="number"
                step="0.1"
                min={0}
                value={batchVal}
                onChange={(e) => setBatchVal(Number(e.target.value) || 0)}
                className="h-10 px-3 rounded-[10px] border border-[#cbd5e1] text-[13px] font-mono font-bold"
              />
            </div>

            {/* Live Preview Rows */}
            <div className="rounded-[12px] border border-[#e5ecf5] divide-y divide-[#eef2f7] text-[12px]">
              {selectedQuoteIds.map((id) => {
                const q = quotes.find((x) => x.id === id);
                if (!q) return null;
                const base = getProviderFreight(q);
                const nextSell =
                  batchMode === "final"
                    ? Math.max(0, Math.round(batchVal))
                    : batchMode === "percent"
                    ? Math.round(base * (1 + batchVal / 100))
                    : Math.round(base + batchVal);
                return (
                  <div
                    key={id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <span className="font-semibold text-[#061426] truncate">
                      {q.providerCompany} · {rfq.origin} → {rfq.destination}
                    </span>
                    <div className="flex items-center gap-2 font-mono shrink-0">
                      <span className="text-[#64748b]">
                        {q.currency} {base.toLocaleString()}
                      </span>
                      <span className="text-[#94a3b8]">→</span>
                      <span className="font-extrabold text-[#0062e6]">
                        {q.currency} {nextSell.toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowBatchMarkupModal(false)}
                className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleApplyBatchMarkup}
                className="h-9 px-5 rounded-[8px] bg-[#f3a126] text-[#061426] text-[12px] font-bold cursor-pointer"
              >
                {t("Apply markup", "تطبيق الهامش")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Send to Client Modal */}
      {showSendModal && (
        <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[500px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <h3 className="text-[16px] font-extrabold text-[#061426]">
              {t("Send quotation to client", "إرسال عرض السعر للعميل")}
            </h3>
            <p className="text-[12px] text-[#64748b]">
              {t(
                `You are about to send ${selectedQuoteIds.length} blinded offer(s) to ${rfq.clientCompany}. Provider identities remain hidden.`,
                `أنت على وشك إرسال ${selectedQuoteIds.length} عرض إلى ${rfq.clientCompany}. تبقى هوية المزودين مخفية.`
              )}
            </p>
            <div>
              <label className="text-[12px] font-bold text-[#061426]">
                {t("Note to client (optional)", "ملاحظة للعميل (اختياري)")}
              </label>
              <textarea
                rows={3}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="w-full p-3 mt-1 rounded-[10px] border border-[#cbd5e1] text-[12.5px]"
              />
            </div>
            {isSameAsLastSentSet && (
              <p className="text-[12px] font-semibold text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-[10px] px-3 py-2">
                {t(
                  "This exact set of offers has already been sent to the client.",
                  "تم إرسال نفس مجموعة العروض هذه للعميل بالفعل."
                )}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSendModal(false)}
                className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                disabled={submitting || isSameAsLastSentSet}
                onClick={handleConfirmSend}
                className="h-9 px-5 rounded-[8px] bg-[#f3a126] disabled:opacity-50 text-[#061426] text-[12px] font-bold cursor-pointer"
              >
                {submitting
                  ? t("Sending...", "جاري الإرسال...")
                  : t("Confirm & Send", "تأكيد وإرسال")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sea B/L Release Status Modal */}
      {showBlModal && rfq.mode === "sea" && (
        <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[440px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <h3 className="text-[16px] font-extrabold text-[#061426]">
              {t("Update B/L release status", "تحديث حالة إصدار بوليصة الشحن")}
            </h3>
            <div className="space-y-3 text-[12px]">
              <div>
                <label className="font-bold text-[#475569]">
                  {t("B/L status", "حالة البوليصة")}
                </label>
                <select
                  value={blStatusInput}
                  onChange={(e) =>
                    setBlStatusInput(
                      e.target.value as "not_released" | "pending" | "released"
                    )
                  }
                  className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                >
                  <option value="not_released">
                    {t("Not Released", "لم تصدر بعد")}
                  </option>
                  <option value="pending">
                    {t("Pending Release", "قيد الإصدار")}
                  </option>
                  <option value="released">{t("Released", "تم الإصدار")}</option>
                </select>
              </div>
              {blStatusInput === "released" && (
                <div>
                  <label className="font-bold text-[#475569]">
                    {t("Release date *", "تاريخ الإصدار *")}
                  </label>
                  <input
                    type="date"
                    required
                    value={blDateInput}
                    onChange={(e) => setBlDateInput(e.target.value)}
                    className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBlModal(false)}
                className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                disabled={
                  submitting ||
                  (blStatusInput === "released" && !blDateInput.trim())
                }
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    await onUpdateTracking({
                      blStatus: blStatusInput,
                      blDate:
                        blStatusInput === "released" ? blDateInput.trim() : "",
                    });
                    setShowBlModal(false);
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="h-9 px-5 rounded-[8px] bg-[#f3a126] disabled:opacity-50 text-[#061426] text-[12px] font-bold cursor-pointer"
              >
                {t("Save B/L status", "حفظ حالة البوليصة")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Shipment Modal (Figma 1410:25850) */}
      {showUpdateShipModal && (
        <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[460px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <h3 className="text-[16px] font-extrabold text-[#061426]">
              {t("Update shipment schedule", "تحديث مواعيد الشحنة")}
            </h3>
            <div className="space-y-3 text-[12px]">
              <div>
                <label className="font-bold text-[#475569]">
                  {t("Schedule status", "حالة الجدول")}
                </label>
                <select
                  value={trackStatusInput}
                  onChange={(e) =>
                    setTrackStatusInput(
                      e.target.value as "scheduled" | "departed" | "arrived"
                    )
                  }
                  className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                >
                  <option value="scheduled">
                    {t("Departure scheduled", "مجدول للإبحار")}
                  </option>
                  <option value="departed">{t("Departed", "أبحرت")}</option>
                  <option value="arrived">{t("Arrived", "وصلت")}</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#475569]">
                    {t("ETD / ATD", "المغادرة ETD")}
                  </label>
                  <input
                    type="date"
                    value={etdInput}
                    onChange={(e) => setEtdInput(e.target.value)}
                    className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#475569]">
                    {t("ETA / ATA", "الوصول ETA")}
                  </label>
                  <input
                    type="date"
                    value={etaInput}
                    onChange={(e) => setEtaInput(e.target.value)}
                    className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUpdateShipModal(false)}
                className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    await onUpdateTracking({
                      status: trackStatusInput,
                      atdOrEtd: etdInput,
                      etaOrAta: etaInput,
                    });
                    setShowUpdateShipModal(false);
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="h-9 px-5 rounded-[8px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
              >
                {t("Save & Notify Client", "حفظ وإشعار العميل")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast for Shared Best Rate (Figma 1776:33828) */}
      {sharedToast && (
        <div className="fixed top-[76px] end-6 z-50 rounded-[10px] bg-[#061529] text-white px-4 py-3 shadow-2xl border border-white/10 flex items-center gap-3 text-[12.5px] font-semibold">
          <span className="text-[#4ade80]">✓</span>
          <span>{sharedToast}</span>
          <button
            type="button"
            onClick={() => setSharedToast(null)}
            className="text-[#9cb1c9] hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Share Best Available Rate Dialog (Figma 1715:14916) */}
      {showShareBestModal && onShareBestRate && (
        <div className="fixed inset-0 z-50 bg-[#061426]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[660px] rounded-[18px] bg-white shadow-[0_24px_60px_rgba(6,20,38,0.22)] border border-[#e5ecf5] p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-extrabold text-[#061426]">
                  {t("Share best available rate", "مشاركة أفضل سعر متاح")}
                </h3>
                <p className="text-[12px] text-[#64748b] mt-0.5">
                  {t(
                    "Send a price benchmark to providers who already submitted offers on this RFQ.",
                    "أرسل سعراً مرجعياً للمزودين الذين قدموا عروضاً على هذا الطلب."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowShareBestModal(false)}
                className="w-8 h-8 rounded-full hover:bg-[#f1f5f9] flex items-center justify-center cursor-pointer"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748b]">
              {t("BENCHMARK", "السعر المرجعي")}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px]">
              <div>
                <label className="font-bold text-[#061426]">
                  {t("Price", "السعر")}
                </label>
                <input
                  type="number"
                  value={bestPrice}
                  onChange={(e) => setBestPrice(e.target.value)}
                  className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1] font-mono font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-[#061426]">
                  {t("Currency", "العملة")}
                </label>
                <select
                  value={bestCurrency}
                  onChange={(e) => setBestCurrency(e.target.value)}
                  className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1] bg-white font-semibold"
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="EGP">EGP</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-[#061426]">
                  {t("Routing", "المسار")}
                </label>
                <div className="grid grid-cols-2 gap-1.5 mt-1">
                  <button
                    type="button"
                    onClick={() => setBestRouting("direct")}
                    className={`h-10 rounded-[8px] border text-[12px] font-bold cursor-pointer ${
                      bestRouting === "direct"
                        ? "bg-[#eef5ff] border-[#0062e6] text-[#0062e6]"
                        : "bg-white border-[#cbd5e1] text-[#334155]"
                    }`}
                  >
                    {bestRouting === "direct" ? "✓ " : ""}
                    {t("Direct", "مباشر")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBestRouting("indirect")}
                    className={`h-10 rounded-[8px] border text-[12px] font-bold cursor-pointer ${
                      bestRouting === "indirect"
                        ? "bg-[#eef5ff] border-[#0062e6] text-[#0062e6]"
                        : "bg-white border-[#cbd5e1] text-[#334155]"
                    }`}
                  >
                    {bestRouting === "indirect" ? "✓ " : ""}
                    {t("Indirect", "ترانزيت")}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px]">
              <div>
                <label className="font-bold text-[#061426]">
                  {t("Origin port", "ميناء الشحن")}
                </label>
                <input
                  type="text"
                  value={bestOriginPort}
                  onChange={(e) => setBestOriginPort(e.target.value)}
                  className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                />
              </div>
              <div>
                <label className="font-bold text-[#061426]">
                  {t("Destination port", "ميناء الوصول")}
                </label>
                <input
                  type="text"
                  value={bestDestPort}
                  onChange={(e) => setBestDestPort(e.target.value)}
                  className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                />
              </div>
              <div>
                <label className="font-bold text-[#061426]">
                  {t("Transit time", "مدة العبور")}
                </label>
                <input
                  type="text"
                  value={bestTransit}
                  onChange={(e) => setBestTransit(e.target.value)}
                  className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                />
              </div>
            </div>

            <div className="text-[12px]">
              <label className="font-bold text-[#061426]">
                {t("Route information", "معلومات المسار")}
              </label>
              <input
                type="text"
                value={bestRouteInfo}
                onChange={(e) => setBestRouteInfo(e.target.value)}
                className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
              />
            </div>

            <div className="text-[12px]">
              <label className="font-bold text-[#061426]">
                {t("Custom tags (optional)", "وسوم إضافية (اختياري)")}
              </label>
              <div className="mt-1 min-h-[42px] px-2.5 py-1.5 rounded-[8px] border border-[#cbd5e1] flex flex-wrap items-center gap-1.5">
                {bestTags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#eef2f7] text-[#061426] text-[11.5px] font-semibold"
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setBestTags((prev) => prev.filter((x) => x !== tag))
                      }
                      className="text-[#64748b] hover:text-[#061426] cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && tagDraft.trim()) {
                      e.preventDefault();
                      setBestTags((prev) =>
                        prev.includes(tagDraft.trim())
                          ? prev
                          : [...prev, tagDraft.trim()]
                      );
                      setTagDraft("");
                    }
                  }}
                  placeholder={t("Add a tag...", "أضف وسماً...")}
                  className="flex-1 min-w-[100px] outline-none text-[12px]"
                />
              </div>
            </div>

            {/* Dark Preview Box (Figma 1715:14916) */}
            <div className="rounded-[12px] bg-[#061529] text-white p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8fa7c4]">
                {t("PREVIEW · WHAT PROVIDERS SEE", "معاينة · ما يراه المزودون")}
              </div>
              <div className="text-[15px] font-extrabold">
                {t("Best Available Rate", "أفضل سعر متاح")} — {bestCurrency}{" "}
                {(Number(bestPrice) || 0).toLocaleString()}
              </div>
              <div className="text-[11.5px] text-[#c5d4e6]">
                {[
                  bestRouting === "direct"
                    ? t("Direct", "مباشر")
                    : t("Indirect", "ترانزيت"),
                  `${bestOriginPort} → ${bestDestPort}`,
                  bestTransit,
                  ...bestTags,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowShareBestModal(false)}
                className="px-4 h-10 text-[13px] font-bold text-[#0062e6] hover:underline cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    const quotingProviderIds = Array.from(
                      new Set(
                        quotes
                          .filter((q) => q.status !== "withdrawn")
                          .map((q) => q.providerId)
                      )
                    );
                    const quotingNames = Array.from(
                      new Set(
                        quotes
                          .filter((q) => q.status !== "withdrawn")
                          .map((q) => q.providerCompany)
                      )
                    );
                    await onShareBestRate(
                      {
                        price: Number(bestPrice) || 0,
                        currency: bestCurrency,
                        routing: bestRouting,
                        originPort: bestOriginPort,
                        destinationPort: bestDestPort,
                        transitTime: bestTransit,
                        routeInfo: bestRouteInfo,
                        tags: bestTags,
                        sharedWithCount: Math.max(1, quotingProviderIds.length),
                        sharedAt: new Date().toISOString(),
                      },
                      quotingProviderIds
                    );
                    setShowShareBestModal(false);
                    setSharedToast(
                      t(
                        `Best available rate shared with ${
                          quotingNames.join(" and ") || "providers"
                        }.`,
                        `تمت مشاركة أفضل سعر متاح مع ${
                          quotingNames.join(" و ") || "المزودين"
                        }.`
                      )
                    );
                    setTimeout(() => setSharedToast(null), 4500);
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {t(
                  `Share with ${Math.max(1, uniqueProviders.length)} providers`,
                  `مشاركة مع ${Math.max(1, uniqueProviders.length)} مزودين`
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Configure Final Call Modal (Figma 1818:156054) */}
      {showFinalCallModal && onStartFinalCall && (
        <div className="fixed inset-0 z-50 bg-[#061426]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[580px] rounded-[18px] bg-white shadow-[0_24px_60px_rgba(6,20,38,0.22)] border border-[#e5ecf5] p-6 space-y-4">
            <div>
              <h3 className="text-[18px] font-extrabold text-[#061426]">
                {t("Configure Final Call", "إعداد النداء الأخير")}
              </h3>
              <p className="text-[12px] text-[#64748b] mt-0.5">
                {t(
                  "Preview changes are private until you start Final Call.",
                  "المعاينة خاصة بك حتى تبدأ جولة النداء الأخير."
                )}
              </p>
            </div>

            <div>
              <label className="text-[12.5px] font-bold text-[#061426]">
                {t("Duration in minutes", "المدة بالدقائق")}{" "}
                <span className="text-[#dc2626]">*</span>
              </label>
              <input
                type="number"
                min={1}
                max={43200}
                value={finalCallMinutes}
                onChange={(e) =>
                  setFinalCallMinutes(
                    Math.min(43200, Math.max(1, Number(e.target.value) || 45))
                  )
                }
                className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1] font-mono font-bold text-[13px]"
              />
              <p className="text-[11px] text-[#64748b] mt-1">
                {t(
                  "Providers can update offers until the round ends.",
                  "يمكن للمزودين تحديث عروضهم حتى نهاية الجولة."
                )}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-[12.5px] font-bold text-[#061426]">
                {t("Fields visible to Providers", "الحقول الظاهرة للمزودين")}
              </div>
              <div className="space-y-2 text-[12.5px]">
                {[
                  {
                    key: "lowestPrice",
                    label: t("Lowest price per category", "أقل سعر لكل فئة"),
                  },
                  { key: "transitDays", label: t("Transit time", "مدة العبور") },
                  { key: "freeTime", label: t("Free time", "أيام السماح") },
                  { key: "validity", label: t("Validity", "الصلاحية") },
                ].map((item) => {
                  const checked = finalCallFields.includes(item.key);
                  return (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 cursor-pointer text-[#061426]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setFinalCallFields((prev) =>
                            prev.includes(item.key)
                              ? prev.filter((x) => x !== item.key)
                              : [...prev, item.key]
                          )
                        }
                        className="w-4 h-4 accent-[#0062e6]"
                      />
                      <span>{item.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[12.5px] font-bold text-[#061426]">
                {t("Note to Providers", "ملاحظة للمزودين")}
              </label>
              <textarea
                rows={3}
                value={finalCallNote}
                onChange={(e) => setFinalCallNote(e.target.value)}
                placeholder={t(
                  "Please confirm space for all containers.",
                  "يرجى تأكيد توفر المساحة لجميع الحاويات."
                )}
                className="w-full p-3 mt-1 rounded-[8px] border border-[#cbd5e1] text-[12.5px]"
              />
              <p className="text-[11px] text-[#64748b] mt-0.5">
                {t("Optional", "اختياري")}
              </p>
            </div>

            <div className="rounded-[10px] bg-[#f8fafc] border border-[#e5ecf5] p-3.5 space-y-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748b]">
                {t("PROVIDER NOTIFICATION", "إشعار المزود")}
              </div>
              <p className="text-[12px] text-[#061426]">
                {t(
                  `Final Call started for ${stageRef}. ${
                    lowestQuote
                      ? `${lowestQuote.currency} ${(
                          lowestQuote.freightRate || lowestQuote.totalPrice
                        ).toLocaleString()} · ${lowestQuote.transitDays} days. `
                      : ""
                  }You can update prices before time expires.`,
                  `بدأ النداء الأخير للطلب ${stageRef}. يمكنك تحديث أسعارك قبل انتهاء المهلة.`
                )}
              </p>
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowFinalCallModal(false)}
                className="h-10 px-5 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    await onStartFinalCall(
                      finalCallMinutes,
                      finalCallFields,
                      finalCallNote
                    );
                    setShowFinalCallModal(false);
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {t("Start Final Call", "بدء النداء الأخير")}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Edit Request Flow (Figma 4369:19098) */}
      {onPublishVersion && !editLocked && (
        <AdminEditRequestFlow
          rfq={rfq}
          isOpen={showEditRequestModal}
          onClose={() => setShowEditRequestModal(false)}
          onPublishVersion={onPublishVersion}
          onPublishedToast={(msg) => {
            setVersionToast(msg);
            setTimeout(() => setVersionToast(null), 5000);
          }}
        />
      )}

      {/* Dark Floating Confirmation Toast */}
      {versionToast && (
        <div className="fixed bottom-6 end-6 z-50 rounded-[12px] bg-[#0c2340] text-white border border-white/15 px-5 py-3.5 shadow-2xl flex items-center gap-3 text-[12.5px] font-semibold max-w-[460px]">
          <span className="text-emerald-400 font-black">✓</span>
          <span>{versionToast}</span>
        </div>
      )}
    </div>
  );
}
