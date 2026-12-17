import React, { useMemo, useState } from "react";
import { RfqRecord, RfqQuote, RfqTracking } from "../../../types/domain";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { formatAdminStageReference } from "./AdminCommandCenterTab";
import { AdminRfqLeftSidebar } from "./AdminRfqLeftSidebar";
import { IconClose } from "../../../components/ui/Icons";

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
  onStartFinalCall?: (countdownMinutes: number, note?: string) => Promise<void>;
  onStartExecution: (initTracking?: { etd?: string; eta?: string }) => Promise<void>;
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
  onStartExecution,
  onUpdateTracking,
  onCompleteShipment,
}: AdminRfqCommercialExecutionPanelProps) {
  const { lang, t } = useLanguage();
  const stageRef = formatAdminStageReference(rfq);
  const quotes = rfq.quotes || [];

  const [selectedQuoteIds, setSelectedQuoteIds] = useState<string[]>(() =>
    quotes
      .filter((q) => q.status === "active" || q.status === "selected")
      .map((q) => q.id)
  );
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

  // Inline row markup editor draft state
  const [inlineMode, setInlineMode] = useState<"percent" | "fixed">("percent");
  const [inlineVal, setInlineVal] = useState<number>(5.2);

  // Batch markup modal state (Figma 1854:16703)
  const [showBatchMarkupModal, setShowBatchMarkupModal] = useState(false);
  const [batchMode, setBatchMode] = useState<"percent" | "fixed">("percent");
  const [batchVal, setBatchVal] = useState<number>(5.2);

  // Send to client dialog
  const [showSendModal, setShowSendModal] = useState(false);
  const [adminNotes, setAdminNotes] = useState(rfq.adminNotes || "");

  // Final Call dialog
  const [showFinalCallModal, setShowFinalCallModal] = useState(false);
  const [finalCallHours, setFinalCallHours] = useState(24);

  // Start Execution / Update Shipment dialog
  const [showStartExecModal, setShowStartExecModal] = useState(false);
  const [showUpdateShipModal, setShowUpdateShipModal] = useState(false);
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
      inlineMode === "percent"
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
        batchMode === "percent"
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

  const handleConfirmSend = async () => {
    if (selectedQuoteIds.length === 0) return;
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

            {rfq.stage === "approved" && (
              <button
                type="button"
                onClick={() => setShowStartExecModal(true)}
                className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {t("Start execution", "بدء التنفيذ")}
              </button>
            )}

            {rfq.stage === "in_progress" && (
              <>
                <button
                  type="button"
                  onClick={() => setShowUpdateShipModal(true)}
                  className="h-10 px-4 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold cursor-pointer"
                >
                  {t("Update shipment", "تحديث الشحنة")}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      const nextBl =
                        rfq.tracking?.blStatus === "released"
                          ? "pending"
                          : "released";
                      await onUpdateTracking({ blStatus: nextBl });
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="h-10 px-4 rounded-[8px] bg-white border border-[#061426]/80 hover:bg-[#f8fafc] text-[#061426] text-[13px] font-bold cursor-pointer"
                >
                  {t("Update B/L status", "تحديث حالة B/L")}
                </button>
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
                          : rfq.stage === "approved"
                          ? t(
                              "Client approved the offer. Start execution to coordinate booking and tracking.",
                              "وافق العميل على العرض. ابدأ التنفيذ لتنسيق الحجز والتتبع."
                            )
                          : t(
                              "Execution is active. Close the record only when shipment coordination is finished.",
                              "التنفيذ نشط. أغلق السجل فقط عند انتهاء تنسيق الشحنة."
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
                        {t("Departure · ETD", "المغادرة · ETD")}
                      </div>
                      <div className="font-mono font-extrabold text-[#061426] mt-0.5">
                        {rfq.tracking?.atdOrEtd || t("Pending", "قيد التحديد")}
                      </div>
                      <div className="text-[11px] text-[#64748b]">
                        {t("Estimated", "تقديري")}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#64748b]">
                        {t("Arrival · ETA", "الوصول · ETA")}
                      </div>
                      <div className="font-mono font-extrabold text-[#061426] mt-0.5">
                        {rfq.tracking?.etaOrAta || t("Pending", "قيد التحديد")}
                      </div>
                      <div className="text-[11px] text-[#64748b]">
                        {t("Estimated", "تقديري")}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#eef2f7] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-[#64748b]">
                        {t("B/L release status", "حالة إصدار بوليصة الشحن")}
                      </div>
                      <div className="text-[12.5px] font-semibold text-[#061426] mt-0.5">
                        {t(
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
                          : "bg-[#eef2f7] text-[#475569]"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-[2px] ${
                          rfq.tracking?.blStatus === "released"
                            ? "bg-[#16a34a]"
                            : "bg-[#64748b]"
                        }`}
                      />
                      {rfq.tracking?.blStatus === "released"
                        ? t("RELEASED", "تم الإصدار")
                        : t("NOT RELEASED", "لم تصدر بعد")}
                    </span>
                  </div>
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
                    {rfq.stage === "in_progress" && (
                      <div>
                        <div className="text-[11px] text-[#64748b]">
                          {rfq.tracking?.updatedAt
                            ? new Date(rfq.tracking.updatedAt).toLocaleString()
                            : t("Active", "نشط")}
                        </div>
                        <div className="font-semibold text-[#061426]">
                          {t("Execution started by Admin", "بدأ التنفيذ بواسطة الإدارة")}
                        </div>
                      </div>
                    )}
                    <div>
                      <div className="text-[11px] text-[#64748b]">
                        {new Date(rfq.createdAt).toLocaleDateString()}
                      </div>
                      <div className="font-semibold text-[#061426]">
                        {rfq.clientCompany}{" "}
                        {t("selected winning offer", "اختار العرض الفائز")}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              /* Commercial Review Offers Card (Figma 1410:25167 & 1854:16319) */
              <div className="rounded-[16px] bg-white/95 backdrop-blur-md border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 sm:p-6 space-y-4">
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
                {rfq.stage === "offer" && quotes.length > 0 && (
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
                                              {rfq.stage === "offer" && (
                                                <input
                                                  type="checkbox"
                                                  checked={checked}
                                                  disabled={isWithdrawn}
                                                  onChange={() =>
                                                    toggleQuote(q.id)
                                                  }
                                                  className="w-4 h-4 rounded accent-[#0062e6] cursor-pointer"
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
                                                  : "bg-[#e6f7ee] text-[#15803d]"
                                              }`}
                                            >
                                              <span
                                                className={`w-1.5 h-1.5 rounded-[2px] ${
                                                  isWithdrawn
                                                    ? "bg-[#94a3b8]"
                                                    : "bg-[#16a34a]"
                                                }`}
                                              />
                                              {isWithdrawn
                                                ? t("WITHDRAWN", "مسحوب")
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
                                              {rfq.stage === "offer" && (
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
                                                        {(inlineMode === "percent"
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
            )}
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
                  setBatchMode(e.target.value as "percent" | "fixed")
                }
                className="h-10 px-3 rounded-[10px] border border-[#cbd5e1] text-[13px] font-semibold"
              >
                <option value="percent">{t("% of freight", "% من الشحن")}</option>
                <option value="fixed">{t("Fixed amount (+)", "مبلغ ثابت (+)")}</option>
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
                  batchMode === "percent"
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
                disabled={submitting}
                onClick={handleConfirmSend}
                className="h-9 px-5 rounded-[8px] bg-[#f3a126] text-[#061426] text-[12px] font-bold cursor-pointer"
              >
                {submitting
                  ? t("Sending...", "جاري الإرسال...")
                  : t("Confirm & Send", "تأكيد وإرسال")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Start Execution Modal (Figma 1410:25753) */}
      {showStartExecModal && (
        <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[460px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <h3 className="text-[16px] font-extrabold text-[#061426]">
              {t("Start shipment execution", "بدء تنفيذ الشحنة")}
            </h3>
            <div className="grid grid-cols-2 gap-3 text-[12px]">
              <div>
                <label className="font-bold text-[#475569]">
                  {t("Estimated ETD", "تاريخ المغادرة ETD")}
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
                  {t("Estimated ETA", "تاريخ الوصول ETA")}
                </label>
                <input
                  type="date"
                  value={etaInput}
                  onChange={(e) => setEtaInput(e.target.value)}
                  className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowStartExecModal(false)}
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
                    await onStartExecution({ etd: etdInput, eta: etaInput });
                    setShowStartExecModal(false);
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="h-9 px-5 rounded-[8px] bg-[#f3a126] text-[#061426] text-[12px] font-bold cursor-pointer"
              >
                {t("Start execution", "بدء التنفيذ")}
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

      {/* Final Call Modal */}
      {showFinalCallModal && onStartFinalCall && (
        <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[440px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <h3 className="text-[16px] font-extrabold text-[#061426]">
              {t("Send Final Call", "إرسال النداء الأخير")}
            </h3>
            <div>
              <label className="text-[12px] font-bold text-[#061426]">
                {t("Window (hours)", "المدة (ساعات)")}
              </label>
              <input
                type="number"
                min={1}
                max={168}
                value={finalCallHours}
                onChange={(e) => setFinalCallHours(Number(e.target.value) || 24)}
                className="w-full h-10 px-3 mt-1 rounded-[10px] border border-[#cbd5e1] text-[13px]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFinalCallModal(false)}
                className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onStartFinalCall(finalCallHours * 60);
                  setShowFinalCallModal(false);
                }}
                className="h-9 px-5 rounded-[8px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
              >
                {t("Send Final Call", "إرسال")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
