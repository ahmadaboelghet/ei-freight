/**
 * @file src/pages/dashboard/client/request-detail/SpiderRequestDetailView.tsx
 * @description 100% Figma-matched `Client / Request detail — Glass (EN + AR)` (Section 1154:129519):
 *              - Dark Navy `Breadcrumb Bar` (`My orders > Quo-1056` + search)
 *              - Page Header (`Choose an offer` / lifecycle title + StatusBadge + `Contact us` glass button)
 *              - 4-Step Lifecycle Progress Bar
 *              - Dark Navy `Journey band` (`From` — dashed lane + Mode chip — `To` + 3 KPI metrics + right mode photo)
 *              - Offers Comparison Section (`Lowest price` / `Fastest transit` / `Earliest ETD` sort + `OfferCompareCard`s + `SailingScheduleGantt` + `None of these work?` bar)
 *              - Active / In Progress / Completed Tracking Timeline (`ATD`, `B/L released`, `ATA`) + Selected Offer card
 *              - `Request progress` & `Shipment details` (`Request Summary Bar`) glass cards
 *              - All 4 interactive Glass Dialogs + Emerald Glass Success Toast
 *              - Full EN (LTR) & AR (RTL) support
 */

import React, { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { useAuth } from "../../../../contexts/AuthContext";
import {
  cancelClientRequestApi,
  declineAllOffersApi,
  requestOfferClarificationApi,
  selectClientOfferApi,
} from "../../../../services/clientBackendService";
import { RfqRecord } from "../../../../types/domain";
import {
  buildRequestDetailData,
  CompareOfferModel,
  formatMoney,
  OfferSortKey,
  requestDetailAsset,
  RequestDetailLifecycle,
} from "./requestDetail.types";
import {
  OfferCompareCard,
  SailingScheduleGantt,
} from "./RequestDetailOfferCardAndSchedule";
import {
  CancelRequestDialog,
  ConfirmOfferSelectionDialog,
  DeclineAllOffersDialog,
  RequestClarificationDialog,
} from "./RequestDetailDialogs";
import { ClientAmendmentBarAndDialogs } from "./ClientAmendmentBarAndDialogs";

export interface SpiderRequestDetailViewProps {
  rfqId: string;
  liveRfq?: RfqRecord | null;
  isDemoMode?: boolean;
  accountStatus?: string;
  onBack: () => void;
  onNavigateToAccount?: () => void;
  onQuickSearch?: (query: string) => void;
  onAwardQuote?: (rfqId: string, quoteId: string) => Promise<void> | void;
}

const STATUS_BADGE_MAP: Record<
  RequestDetailLifecycle,
  { en: string; ar: string; bg: string; dot: string; text: string }
> = {
  offers_ready: {
    en: "Offers ready",
    ar: "العروض جاهزة",
    bg: "bg-[#e6f5ee]",
    dot: "bg-[#13734d]",
    text: "text-[#13734d]",
  },
  processing: {
    en: "Processing",
    ar: "قيد المعالجة",
    bg: "bg-[#e8f1ff]",
    dot: "bg-[#1d4f91]",
    text: "text-[#1d4f91]",
  },
  clarification_required: {
    en: "Clarification required",
    ar: "مطلوب توضيح",
    bg: "bg-[#fff4dc]",
    dot: "bg-[#8a5a00]",
    text: "text-[#8a5a00]",
  },
  pending_access: {
    en: "Quotation access pending",
    ar: "صلاحية العروض قيد المراجعة",
    bg: "bg-[#fff4dc]",
    dot: "bg-[#8a5a00]",
    text: "text-[#8a5a00]",
  },
  all_declined: {
    en: "All offers declined",
    ar: "تم رفض جميع العروض",
    bg: "bg-[#eceff3]",
    dot: "bg-[#475569]",
    text: "text-[#475569]",
  },
  cancelled: {
    en: "Cancelled",
    ar: "ملغي",
    bg: "bg-[#fee4e2]",
    dot: "bg-[#b42318]",
    text: "text-[#b42318]",
  },
  expired: {
    en: "Expired",
    ar: "منتهي الصلاحية",
    bg: "bg-[#eceff3]",
    dot: "bg-[#475569]",
    text: "text-[#475569]",
  },
  approved: {
    en: "Approved",
    ar: "تمت الموافقة",
    bg: "bg-[#e6f5ee]",
    dot: "bg-[#13734d]",
    text: "text-[#13734d]",
  },
  in_progress: {
    en: "In progress",
    ar: "قيد التنفيذ",
    bg: "bg-[#e6f5ee]",
    dot: "bg-[#13734d]",
    text: "text-[#13734d]",
  },
  completed: {
    en: "Completed",
    ar: "مكتملة",
    bg: "bg-[#eceff3]",
    dot: "bg-[#475569]",
    text: "text-[#475569]",
  },
};

export function SpiderRequestDetailView({
  rfqId,
  liveRfq,
  isDemoMode = false,
  accountStatus = "approved",
  onBack,
  onNavigateToAccount,
  onQuickSearch,
  onAwardQuote,
}: SpiderRequestDetailViewProps) {
  const { isArabic, t } = useLanguage();
  const { user: authUser } = useAuth();

  const initialData = useMemo(
    () => buildRequestDetailData(rfqId, liveRfq, isDemoMode),
    [rfqId, liveRfq, isDemoMode]
  );

  const [lifecycle, setLifecycle] = useState<RequestDetailLifecycle>(
    initialData.lifecycle
  );
  const [selectedOfferId, setSelectedOfferId] = useState<string | undefined>(
    initialData.selectedOfferId
  );

  // Keep local lifecycle & selectedOfferId in sync with live Firestore updates or RFQ switches
  useEffect(() => {
    setLifecycle(initialData.lifecycle);
    setSelectedOfferId(initialData.selectedOfferId);
  }, [initialData.id, initialData.lifecycle, initialData.selectedOfferId]);

  const isBusinessDocsIncomplete = useMemo(() => {
    if (isDemoMode || !authUser) return false;
    const isBusiness =
      authUser.clientType === "business" ||
      (authUser as unknown as { accountType?: string }).accountType === "business";
    if (!isBusiness) return false;
    const docs = (
      authUser as unknown as {
        documents?: Record<string, unknown>;
        documentsComplete?: boolean;
      }
    ).documents;
    const flagged = (
      authUser as unknown as { documentsComplete?: boolean }
    ).documentsComplete;
    if (flagged === false) return true;
    if (docs && Object.keys(docs).length > 0) {
      return !(
        docs.commercial_registration &&
        docs.tax_card &&
        docs.signed_agreement
      );
    }
    return false;
  }, [isDemoMode, authUser]);

  const isVerificationLocked =
    (Boolean(accountStatus) && accountStatus !== "approved") ||
    isBusinessDocsIncomplete;
  const selectionDisabledReason = isVerificationLocked
    ? t(
        "Complete your company verification documents in Account before selecting an offer.",
        "استكمل مستندات توثيق الشركة في صفحة الحساب قبل اختيار عرض السعر."
      )
    : null;
  const [sortBy, setSortBy] = useState<OfferSortKey>("lowest_price");
  const [quickSearch, setQuickSearch] = useState("");

  // Dialog states
  const [confirmOffer, setConfirmOffer] = useState<CompareOfferModel | null>(
    null
  );
  const [submittingOffer, setSubmittingOffer] = useState(false);
  const [clarificationOpen, setClarificationOpen] = useState(false);
  const [declineAllOpen, setDeclineAllOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  // Toast state
  const [toast, setToast] = useState<{ title: string; body: string } | null>(
    null
  );

  const triggerToast = (title: string, body: string) => {
    setToast({ title, body });
    setTimeout(() => setToast(null), 4500);
  };

  // Sorted offers
  const sortedOffers = useMemo(() => {
    const arr = [...initialData.offers];
    if (sortBy === "lowest_price") {
      arr.sort((a, b) => a.freightAmount - b.freightAmount);
    } else if (sortBy === "fastest_transit") {
      arr.sort((a, b) => a.transitDays - b.transitDays);
    } else if (sortBy === "earliest_etd") {
      arr.sort((a, b) => a.etdOffsetDays - b.etdOffsetDays);
    }
    return arr;
  }, [initialData.offers, sortBy]);

  const lowestFreight = useMemo(
    () =>
      initialData.offers.reduce(
        (min, o) => (o.freightAmount < min.freightAmount ? o : min),
        initialData.offers[0]
      ),
    [initialData.offers]
  );

  const fastestTransit = useMemo(
    () =>
      initialData.offers.reduce(
        (min, o) => (o.transitDays < min.transitDays ? o : min),
        initialData.offers[0]
      ),
    [initialData.offers]
  );

  const badge = STATUS_BADGE_MAP[lifecycle];
  const originLabel = isArabic ? initialData.originAr : initialData.originEn;
  const destLabel = isArabic
    ? initialData.destinationAr
    : initialData.destinationEn;
  const originCountry = isArabic
    ? initialData.originCountryAr
    : initialData.originCountryEn;
  const destCountry = isArabic
    ? initialData.destinationCountryAr
    : initialData.destinationCountryEn;
  const cargoLabel = isArabic ? initialData.cargoAr : initialData.cargoEn;
  const routeSummary = isArabic
    ? initialData.routeSummaryAr
    : initialData.routeSummaryEn;

  const modeLabel =
    initialData.mode === "air"
      ? t("Air", "جوي")
      : initialData.mode === "road"
      ? t("Road", "بري")
      : t("Sea", "بحري");

  const modePhoto =
    initialData.mode === "air"
      ? `${import.meta.env.BASE_URL}spider/new-request/image-air.webp`
      : initialData.mode === "road"
      ? `${import.meta.env.BASE_URL}spider/new-request/image-road.webp`
      : requestDetailAsset("photo-sea.webp");

  const pageTitle =
    lifecycle === "offers_ready"
      ? t("Choose an offer", "اختر عرض السعر")
      : lifecycle === "approved"
      ? t("Offer selected", "تم اختيار العرض")
      : lifecycle === "in_progress"
      ? t("Shipment in progress", "الشحنة قيد التنفيذ")
      : lifecycle === "completed"
      ? t("Completed shipment", "شحنة مكتملة")
      : t("Request details", "تفاصيل الطلب");

  const showOffersSection =
    initialData.offers.length > 0 &&
    (lifecycle === "offers_ready" ||
      lifecycle === "approved" ||
      lifecycle === "in_progress" ||
      lifecycle === "completed");

  const showActiveTracking =
    lifecycle === "approved" ||
    lifecycle === "in_progress" ||
    lifecycle === "completed";

  const showRequestStepper =
    lifecycle === "processing" ||
    lifecycle === "clarification_required" ||
    lifecycle === "pending_access";

  const handleConfirmOffer = async (offer: CompareOfferModel) => {
    if (offer.isExpired || isVerificationLocked) return;
    setSubmittingOffer(true);
    try {
      const targetRfqId = liveRfq?.id || rfqId;
      const res = await selectClientOfferApi(targetRfqId, offer.id);
      if (!res.persistedToCloud && onAwardQuote && liveRfq) {
        await onAwardQuote(liveRfq.id, offer.id);
      }
      setSelectedOfferId(offer.id);
      setLifecycle("in_progress");
      setConfirmOffer(null);
      triggerToast(
        t("Offer selected. Execution has started.", "تم اختيار العرض. بدأ التنفيذ تلقائياً."),
        t(
          `${offer.labelEn} has been confirmed for ${initialData.code}. Our Spider team will update tracking dates as the shipment progresses.`,
          `تم تأكيد ${offer.labelAr} للطلب ${initialData.code}. سيقوم فريق Spider بتحديث مواعيد التتبع فور تقدم الشحنة.`
        )
      );
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : t("Could not confirm offer. Please try again.", "تعذر تأكيد العرض. يرجى المحاولة مرة أخرى.");
      triggerToast(
        t("Offer confirmation failed", "فشل تأكيد العرض"),
        message
      );
    } finally {
      setSubmittingOffer(false);
    }
  };

  return (
    <div className="w-full flex flex-col">
      {/* ─────────────────────────────────────────────────────────────
          1. DARK NAVY BREADCRUMB BAR (Figma 1154:129846)
      ───────────────────────────────────────────────────────────── */}
      <div className="w-full bg-[#0c2340] h-[40px] px-4 sm:px-[32px] flex items-center gap-[8px]">
        <button
          type="button"
          onClick={onBack}
          className="text-[13px] font-medium leading-[18px] text-[#94aac8] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          {t("My orders", "طلباتي")}
        </button>
        <img
          src={requestDetailAsset("icon-crumb.svg")}
          alt=""
          width={12}
          height={12}
          className={`w-[12px] h-[12px] shrink-0 ${isArabic ? "rotate-180" : ""}`}
        />
        <span className="text-[13px] font-semibold leading-[18px] text-white whitespace-nowrap">
          {initialData.code}
        </span>

        <div className="flex-1" />

        <div className="hidden md:flex items-center gap-[8px] h-[30px] w-[320px] px-[12px] rounded-[8px] bg-white/12 border border-white/30">
          <img
            src={requestDetailAsset("icon-search-light.svg")}
            alt=""
            width={16}
            height={16}
            className="w-[16px] h-[16px] shrink-0 opacity-85"
          />
          <input
            type="text"
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && quickSearch.trim() && onQuickSearch) {
                onQuickSearch(quickSearch.trim());
              }
            }}
            placeholder={t(
              "Search ID, route, cargo… (Enter)",
              "ابحث بالرقم أو المسار… (Enter)"
            )}
            className="flex-1 min-w-0 bg-transparent text-[12.5px] font-medium text-white placeholder:text-[#dce6f3]/80 focus:outline-none"
          />
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MAIN GLASS CONTENT CONTAINER
      ───────────────────────────────────────────────────────────── */}
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-[24px] pt-[24px] pb-[40px] flex flex-col gap-[20px]">
        {/* 2. PAGE HEADER ROW (Figma 1154:129848) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex flex-col gap-[4px]">
            <div className="flex flex-wrap items-center gap-[12px]">
              <h1 className="text-[26px] sm:text-[28px] font-extrabold leading-[36px] tracking-[-0.28px] text-[#061426]">
                {pageTitle}
              </h1>
              <span
                className={`inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full ${badge.bg}`}
              >
                <span className={`w-[6px] h-[6px] ${badge.dot}`} />
                <span
                  className={`text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase ${badge.text}`}
                >
                  {isArabic ? badge.ar : badge.en}
                </span>
              </span>
            </div>
            <p className="text-[14px] font-medium leading-[22px] text-[#4e5e75]">
              {initialData.code} · {modeLabel} · {initialData.subMode} ·{" "}
              {initialData.specsLabel} ·{" "}
              {t(
                `cargo ready ${initialData.cargoReadyDate}`,
                `جاهزية البضاعة ${initialData.cargoReadyDate}`
              )}
            </p>
          </div>

          <a
            href="mailto:ops@spiderfreight.com"
            className="inline-flex items-center justify-center gap-[8px] h-[40px] px-[20px] rounded-[8px] backdrop-blur-[10px] border-[1.5px] border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] text-[14px] font-bold text-[#061426] hover:bg-white transition-colors shrink-0 w-fit"
            style={{
              backgroundImage:
                "linear-gradient(164deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
            }}
          >
            <img
              src={requestDetailAsset("icon-contact.svg")}
              alt=""
              width={16}
              height={16}
              className="w-[16px] h-[16px]"
            />
            <span>{t("Contact us", "تواصل معنا")}</span>
          </a>
        </div>

        {/* 2b. CLIENT AMENDMENT REQUEST BAR & DIALOGS (Figma 4411:444) */}
        <ClientAmendmentBarAndDialogs liveRfq={liveRfq} />

        {/* 3. 4-STEP LIFECYCLE BAR (Processing / Clarification / Pending) */}
        {showRequestStepper && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
            {[
              { label: t("Submitted", "تم الإرسال"), active: true },
              {
                label: t("Sourcing", "جاري التسعير"),
                active:
                  lifecycle === "processing" ||
                  lifecycle === "clarification_required",
              },
              {
                label: t("Reviewed", "تمت المراجعة"),
                active: lifecycle === "pending_access",
              },
              { label: t("Client decision", "قرار العميل"), active: false },
            ].map((step) => (
              <div key={step.label} className="flex flex-col gap-[6px]">
                <div
                  className={`h-[4px] w-full rounded-[2px] ${
                    step.active ? "bg-[#0062e6]" : "bg-[#d0d9e6]"
                  }`}
                />
                <span
                  className={`text-[12px] font-semibold ${
                    step.active ? "text-[#061426]" : "text-[#4e5e75]"
                  }`}
                >
                  {step.label}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* 4. DARK NAVY JOURNEY BAND (Figma 1154:129855) */}
        <div className="w-full rounded-[18px] bg-[#061529] overflow-hidden flex flex-col lg:flex-row items-stretch shadow-[0_14px_30px_rgba(6,21,41,0.2)]">
          <div className="flex-1 min-w-0 p-[20px] sm:p-[24px] flex flex-col justify-between gap-[20px]">
            {/* Route Row */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-[16px] sm:gap-[20px]">
              {/* From */}
              <div className="flex flex-col gap-[4px] shrink-0">
                <span className="inline-flex items-center gap-[8px] text-[11px] font-bold tracking-[0.88px] uppercase text-[#94aac8]">
                  <img
                    src={requestDetailAsset("icon-node.svg")}
                    alt=""
                    width={12}
                    height={12}
                    className="w-[12px] h-[12px]"
                  />
                  <span>{t("From", "من")}</span>
                </span>
                <p className="text-[22px] sm:text-[28px] font-extrabold leading-[34px] tracking-[-0.28px] text-white">
                  {originLabel}
                </p>
                <p className="text-[13px] font-medium text-[#94aac8]">
                  {originCountry}
                </p>
              </div>

              {/* Lane */}
              <div className="flex-1 min-w-[140px] flex flex-col items-center gap-[8px]">
                <div className="w-full flex items-center">
                  <div className="flex-1 border-t-[3px] border-dashed border-[#1c375c]" />
                  <div className="w-[44px] h-[44px] rounded-full bg-[#3f9beb] flex items-center justify-center shrink-0 shadow-[0_0_18px_rgba(63,155,235,0.45)]">
                    <img
                      src={requestDetailAsset("icon-ship-white.svg")}
                      alt=""
                      width={22}
                      height={22}
                      className="w-[22px] h-[22px]"
                    />
                  </div>
                  <div className="flex-1 border-t-[3px] border-dashed border-[#1c375c]" />
                </div>
                <span className="px-[12px] py-[4px] rounded-full bg-[#0c2340] text-[12px] font-semibold text-white whitespace-nowrap">
                  {modeLabel} · {initialData.specsLabel}
                </span>
              </div>

              {/* To */}
              <div className="flex flex-col gap-[4px] sm:items-end shrink-0">
                <span className="inline-flex items-center gap-[8px] text-[11px] font-bold tracking-[0.88px] uppercase text-[#94aac8]">
                  <span>{t("To", "إلى")}</span>
                  <img
                    src={requestDetailAsset("icon-node.svg")}
                    alt=""
                    width={12}
                    height={12}
                    className="w-[12px] h-[12px]"
                  />
                </span>
                <p className="text-[22px] sm:text-[28px] font-extrabold leading-[34px] tracking-[-0.28px] text-white">
                  {destLabel}
                </p>
                <p className="text-[13px] font-medium text-[#94aac8]">
                  {destCountry}
                </p>
              </div>
            </div>

            {/* Bottom 3-Column Metrics Strip */}
            {showOffersSection && lowestFreight && fastestTransit ? (
              <div className="flex flex-wrap items-center gap-y-3">
                <div className="pe-[20px] flex flex-col gap-[4px]">
                  <span className="text-[11px] font-bold tracking-[0.88px] uppercase text-[#94aac8]">
                    {t("Offers", "العروض")}
                  </span>
                  <span className="text-[16px] font-bold text-white">
                    {(() => {
                      const selectableCount = initialData.offers.filter((o) => !o.isExpired).length;
                      return selectableCount === initialData.offers.length
                        ? t(
                            `${initialData.offers.length} · all can be selected`,
                            `${initialData.offers.length} عروض متاحة للاختيار`
                          )
                        : t(
                            `${initialData.offers.length} · ${selectableCount} valid`,
                            `${initialData.offers.length} عروض · ${selectableCount} ساري`
                          );
                    })()}
                  </span>
                </div>
                <div className="border-s border-[#1c375c] px-[20px] flex flex-col gap-[4px]">
                  <span className="text-[11px] font-bold tracking-[0.88px] uppercase text-[#94aac8]">
                    {t("Lowest freight", "أقل سعر شحن")}
                  </span>
                  <span className="text-[16px] font-bold text-white">
                    {formatMoney(
                      lowestFreight.freightCurrency,
                      lowestFreight.freightAmount
                    )}
                  </span>
                </div>
                <div className="border-s border-[#1c375c] px-[20px] flex flex-col gap-[4px]">
                  <span className="text-[11px] font-bold tracking-[0.88px] uppercase text-[#94aac8]">
                    {t("Fastest transit", "أسرع إبحار")}
                  </span>
                  <span className="text-[16px] font-bold text-white">
                    {t(
                      `${fastestTransit.transitDays} days`,
                      `${fastestTransit.transitDays} يوم`
                    )}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-y-3">
                <div className="pe-[20px] flex flex-col gap-[4px]">
                  <span className="text-[11px] font-bold tracking-[0.88px] uppercase text-[#94aac8]">
                    {t("Cargo", "البضاعة")}
                  </span>
                  <span className="text-[16px] font-bold text-white">
                    {cargoLabel}
                  </span>
                </div>
                <div className="border-s border-[#1c375c] px-[20px] flex flex-col gap-[4px]">
                  <span className="text-[11px] font-bold tracking-[0.88px] uppercase text-[#94aac8]">
                    {t("Total weight", "الوزن الإجمالي")}
                  </span>
                  <span className="text-[16px] font-bold text-white">
                    {initialData.totalWeight}
                  </span>
                </div>
                <div className="border-s border-[#1c375c] px-[20px] flex flex-col gap-[4px]">
                  <span className="text-[11px] font-bold tracking-[0.88px] uppercase text-[#94aac8]">
                    {t("Incoterm", "شروط التسليم")}
                  </span>
                  <span className="text-[16px] font-bold text-white">
                    {initialData.incoterm}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right Mode Photography */}
          <div className="hidden lg:block w-[340px] shrink-0 relative overflow-hidden bg-[#0a2142]">
            <img
              src={modePhoto}
              alt={modeLabel}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* 5. ACTIVE / IN-PROGRESS / COMPLETED TRACKING TIMELINE */}
        {showActiveTracking && (
          <div
            className="w-full rounded-[18px] p-[20px] sm:p-[24px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col gap-[16px]"
            style={{
              backgroundImage:
                "linear-gradient(166deg, rgba(255,255,255,0.58) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.72) 100%)",
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#061426]">
                  {t("Shipment execution & tracking", "تتبع وتنفيذ الشحنة")}
                </h2>
                <p className="text-[13px] font-medium text-[#4e5e75]">
                  {initialData.mode === "sea" && initialData.blNumber
                    ? t(
                        `${initialData.shippingLine} · Vessel ${initialData.vesselName} · B/L ${initialData.blNumber}`,
                        `${initialData.shippingLine} · السفينة ${initialData.vesselName} · بوليصة ${initialData.blNumber}`
                      )
                    : t(
                        `${initialData.shippingLine}`,
                        `${initialData.shippingLine}`
                      )}
                </p>
              </div>
              {initialData.mode === "sea" && initialData.blReleased && (
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#e6f5ee] text-[#13734d] text-[12px] font-bold w-fit">
                  <span className="w-2 h-2 rounded-full bg-[#13734d]" />
                  <span>{t("B/L Released", "تم إصدار بوليصة الشحن")}</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {initialData.milestones.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-[12px] p-3 border ${
                    m.current
                      ? "bg-[#e6f5ee]/80 border-[#13734d]"
                      : m.done
                      ? "bg-white/85 border-[#d0d9e6]"
                      : "bg-white/45 border-white/70 opacity-70"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        m.done ? "bg-[#13734d]" : "bg-[#aabacf]"
                      }`}
                    />
                    <span className="text-[12px] font-bold text-[#061426]">
                      {isArabic ? m.labelAr : m.labelEn}
                    </span>
                  </div>
                  <p className="text-[11.5px] font-mono text-[#4e5e75]">
                    {m.dateLabel || "—"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. OFFERS COMPARISON SECTION (Offers ready + reference on Approved/Active/History) */}
        {showOffersSection && (
          <>
            {/* Trust Strip + Sort Segmented Control */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-[8px]">
                <img
                  src={requestDetailAsset("icon-shield.svg")}
                  alt=""
                  width={16}
                  height={16}
                  className="w-[16px] h-[16px] shrink-0"
                />
                <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                  {t(
                    "Reviewed by our team · client prices · freight and discharge each keep their own currency",
                    "مراجَعة من فريقنا · أسعار للعميل · يحتفظ الشحن والتفريغ بعملة كل منهما"
                  )}
                </p>
              </div>

              <div
                className="inline-flex items-center gap-[4px] p-[4px] rounded-[8px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] w-fit"
                style={{
                  backgroundImage:
                    "linear-gradient(174deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
                }}
              >
                {(
                  [
                    {
                      id: "lowest_price",
                      label: t("Lowest price", "أقل سعر"),
                    },
                    {
                      id: "fastest_transit",
                      label: t("Fastest transit", "أسرع إبحار"),
                    },
                    {
                      id: "earliest_etd",
                      label: t("Earliest ETD", "أقرب إبحار"),
                    },
                  ] as { id: OfferSortKey; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortBy(opt.id)}
                    className={`h-[30px] px-[12px] rounded-[8px] text-[13.5px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                      sortBy === opt.id
                        ? "bg-[#061529] text-white"
                        : "text-[#4e5e75] hover:text-[#061426]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Client Verification Gate Banner (Prototype Rule: unverified clients can view offers but cannot select until approved) */}
            {lifecycle === "offers_ready" && isVerificationLocked && (
              <div className="rounded-[14px] bg-[#fffbeb] border border-[#f5d08b] px-[18px] py-[14px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <p className="text-[14px] font-bold text-[#8a5a00]">
                    {t(
                      "Account verification required to select an offer",
                      "يلزم توثيق الحساب لاختيار عرض السعر"
                    )}
                  </p>
                  <p className="text-[12.5px] font-medium text-[#6f5212]">
                    {t(
                      "You can compare all reviewed offers now. Upload your company documents in Account so our team can approve your file and unlock offer selection.",
                      "يمكنك مقارنة جميع العروض المراجَعة الآن. ارفع مستندات شركتك في صفحة الحساب ليقوم فريقنا باعتماد ملفك وتفعيل اختيار العروض."
                    )}
                  </p>
                </div>
                {onNavigateToAccount && (
                  <button
                    type="button"
                    onClick={onNavigateToAccount}
                    className="h-[36px] px-4 rounded-[8px] bg-[#8a5a00] hover:bg-[#714900] text-white text-[13px] font-bold shrink-0 cursor-pointer transition-colors"
                  >
                    {t("Complete your file", "استكمال ملف الشركة")}
                  </button>
                )}
              </div>
            )}

            {/* Offer Cards Row (3-up grid / horizontal scroll if > 3) */}
            <div className="flex flex-col lg:flex-row gap-[16px] items-stretch overflow-x-auto pb-1">
              {sortedOffers.map((offer) => (
                <OfferCompareCard
                  key={offer.id}
                  offer={offer}
                  originLabel={originLabel}
                  destinationLabel={destLabel}
                  isSelected={selectedOfferId === offer.id}
                  hideAction={lifecycle !== "offers_ready"}
                  selectionDisabledReason={selectionDisabledReason}
                  onSelect={(o) => setConfirmOffer(o)}
                />
              ))}
            </div>

            {/* Sailing Schedule Gantt Chart */}
            <SailingScheduleGantt offers={sortedOffers} />

            {/* "None of these work?" Dark Navy Decision Strip (only when Offers Ready) */}
            {lifecycle === "offers_ready" && (
              <div className="w-full rounded-[18px] bg-[#0c2340] px-[20px] py-[16px] flex flex-col lg:flex-row lg:items-center justify-between gap-[16px]">
                <div className="flex flex-col gap-[4px]">
                  <p className="text-[16px] font-bold leading-[24px] text-white">
                    {t("None of these work?", "لم يناسبك أي من هذه العروض؟")}
                  </p>
                  <p className="text-[13px] font-medium leading-[18px] text-[#94aac8]">
                    {t(
                      "Ask a question first, or decline all offers so we can source again.",
                      "اطلب توضيحاً أولاً، أو ارفض جميع العروض لنعيد البحث عن عروض أخرى."
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-[12px]">
                  <button
                    type="button"
                    onClick={() => setClarificationOpen(true)}
                    className="h-[40px] px-[20px] rounded-[8px] bg-[#0c2340] border-[1.5px] border-[#1c375c] hover:border-[#3f9beb] text-white text-[14px] font-bold inline-flex items-center gap-[8px] transition-colors cursor-pointer"
                  >
                    <span>
                      {t("Request clarification", "طلب توضيح")}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeclineAllOpen(true)}
                    className="h-[40px] px-[20px] rounded-[8px] bg-white/85 hover:bg-white border-[1.5px] border-white text-[#b42318] text-[14px] font-bold transition-colors cursor-pointer"
                  >
                    {t("Decline all offers", "رفض كل العروض")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCancelOpen(true)}
                    className="h-[40px] px-[20px] rounded-[8px] bg-[#0c2340] border-[1.5px] border-[#1c375c] hover:border-white/50 text-white text-[14px] font-bold transition-colors cursor-pointer"
                  >
                    {t("Cancel request", "إلغاء الطلب")}
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* 7. REQUEST PROGRESS GLASS CARD (Non-offer states: Processing / Clarification / Declined / Cancelled / Expired) */}
        {!showOffersSection && (
          <div
            className="w-full rounded-[14px] p-[24px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col gap-[12px]"
            style={{
              backgroundImage:
                "linear-gradient(175deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
            }}
          >
            <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
              {t("Request progress", "تقدم الطلب")}
            </h2>
            <p className="text-[14px] font-medium leading-[22px] text-[#182436]">
              {lifecycle === "clarification_required"
                ? t(
                    "Our operations team needs a quick clarification before publishing final offers. Please review and respond below.",
                    "يحتاج فريق العمليات لتوضيح سريع قبل إرسال العروض النهائية. يرجى المراجعة والرد."
                  )
                : lifecycle === "pending_access"
                ? t(
                    "Your account is currently under verification. Offers will be unlocked as soon as quotation access is approved.",
                    "حسابك قيد المراجعة حالياً. سيتم إتاحة عروض الأسعار فور تفعيل صلاحية العروض."
                  )
                : lifecycle === "all_declined"
                ? t(
                    "You declined all previous offers. Our team is ready to source fresh options upon request.",
                    "تم رفض جميع العروض السابقة. فريقنا جاهز للبحث عن عروض جديدة عند طلبك."
                  )
                : lifecycle === "cancelled"
                ? t(
                    "This request has been cancelled and moved to your History.",
                    "تم إلغاء هذا الطلب ونقله إلى السجل."
                  )
                : lifecycle === "expired"
                ? t(
                    "The validity window for this request's offers has expired.",
                    "انتهت صلاحية عروض الأسعار لهذا الطلب."
                  )
                : t(
                    "Your request has been received and is now being processed.",
                    "تم استلام طلبك وجارٍ العمل عليه الآن لجمع أفضل عروض الأسعار."
                  )}
            </p>
            {(lifecycle === "processing" ||
              lifecycle === "clarification_required") && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {lifecycle === "clarification_required" && (
                  <button
                    type="button"
                    onClick={() => setClarificationOpen(true)}
                    className="h-[40px] px-[20px] rounded-[8px] bg-[#0062e6] hover:bg-[#0050c4] text-white text-[14px] font-bold cursor-pointer transition-colors"
                  >
                    {t("Send clarification", "إرسال التوضيح")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCancelOpen(true)}
                  className="h-[40px] px-[20px] rounded-[8px] bg-white border border-[#d0d9e6] hover:border-[#b42318] text-[#b42318] text-[14px] font-bold cursor-pointer transition-colors"
                >
                  {t("Cancel request", "إلغاء الطلب")}
                </button>
              </div>
            )}
          </div>
        )}

        {/* 8. SHIPMENT DETAILS — REQUEST SUMMARY BAR (Figma 1154:130747) */}
        <div
          className="w-full rounded-[14px] p-[24px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col gap-[16px]"
          style={{
            backgroundImage:
              "linear-gradient(173deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
          }}
        >
          <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
            {t("Shipment details", "تفاصيل الشحنة")}
          </h2>

          <div
            className="w-full rounded-[8px] px-[16px] py-[10px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.06)] flex flex-wrap items-center gap-y-2"
            style={{
              backgroundImage:
                "linear-gradient(177deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
            }}
          >
            <span className="text-[11px] font-bold tracking-[0.88px] uppercase text-[#0f64ae] pe-[12px]">
              {t("Request", "الطلب")}
            </span>

            {[
              {
                k: t("Operation", "العملية"),
                v:
                  initialData.direction === "Export"
                    ? t("Export", "تصدير")
                    : t("Import", "استيراد"),
              },
              {
                k: t("Mode", "الوسيلة"),
                v: `${modeLabel} · ${initialData.subMode}`,
              },
              { k: t("Route", "المسار"), v: routeSummary },
              { k: t("Incoterm", "الشرط"), v: initialData.incoterm },
              {
                k: t("Cargo", "البضاعة"),
                v: `${initialData.specsLabel} · ${cargoLabel}`,
              },
              {
                k: t("Ready", "الجاهزية"),
                v: initialData.cargoReadyDate,
              },
            ].map((item) => (
              <div
                key={item.k}
                className="flex items-center gap-[6px] px-[12px] py-[2px] border-s border-[#d0d9e6]"
              >
                <span className="text-[12px] font-semibold text-[#4e5e75]">
                  {item.k}
                </span>
                <span className="text-[13px] font-semibold text-[#061426]">
                  {item.v}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          4 INTERACTIVE GLASS DIALOGS
      ───────────────────────────────────────────────────────────── */}
      <ConfirmOfferSelectionDialog
        offer={confirmOffer}
        originLabel={originLabel}
        destinationLabel={destLabel}
        submitting={submittingOffer}
        onClose={() => setConfirmOffer(null)}
        onConfirm={handleConfirmOffer}
      />

      <RequestClarificationDialog
        open={clarificationOpen}
        onClose={() => setClarificationOpen(false)}
        onSubmit={(reason, comment) => {
          setClarificationOpen(false);
          // Spec Section 22: Keep offers visible and stay in Quotation when requesting clarification on sent offers.
          if (lifecycle !== "offers_ready" || initialData.offers.length === 0) {
            setLifecycle("clarification_required");
          }
          const fullMessage = comment
            ? `[${reason}] ${comment}`
            : `[${reason}] Client requested clarification`;
          void requestOfferClarificationApi(
            liveRfq?.id || rfqId,
            fullMessage
          ).catch((err) =>
            console.warn("[RequestDetail] Clarification sync failed:", err)
          );
          triggerToast(
            t("Clarification sent", "تم إرسال طلب التوضيح"),
            t(
              "Our operations team received your note and will update you shortly.",
              "استلم فريق العمليات ملاحظتك وسيتواصل معك قريباً."
            )
          );
        }}
      />

      <DeclineAllOffersDialog
        open={declineAllOpen}
        requestCode={initialData.code}
        offersCount={initialData.offers.length}
        onClose={() => setDeclineAllOpen(false)}
        onConfirm={() => {
          setDeclineAllOpen(false);
          setLifecycle("all_declined");
          void declineAllOffersApi(liveRfq?.id || rfqId, "other").catch((err) =>
            console.warn("[RequestDetail] Decline all sync failed:", err)
          );
          triggerToast(
            t("All offers declined", "تم رفض جميع العروض"),
            t(
              "Our team has been notified to source fresh options.",
              "تم إخطار فريقنا لإعادة البحث عن عروض جديدة."
            )
          );
        }}
      />

      <CancelRequestDialog
        open={cancelOpen}
        requestCode={initialData.code}
        onClose={() => setCancelOpen(false)}
        onConfirm={() => {
          setCancelOpen(false);
          setLifecycle("cancelled");
          void cancelClientRequestApi(liveRfq?.id || rfqId).catch((err) =>
            console.warn("[RequestDetail] Cancel sync failed:", err)
          );
          triggerToast(
            t("Request cancelled", "تم إلغاء الطلب"),
            t(
              `${initialData.code} has been moved to History.`,
              `تم نقل ${initialData.code} إلى السجل.`
            )
          );
        }}
      />

      {/* EMERALD GLASS SUCCESS TOAST (Figma 1343:47441) */}
      {toast && (
        <div
          className="fixed bottom-6 end-6 z-50 max-w-[380px] rounded-[14px] px-[18px] py-[14px] bg-[#061529]/95 border border-[#1fa37a]/60 shadow-[0_14px_34px_rgba(6,21,41,0.35)] text-white flex items-start gap-3"
          role="status"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-[#1fa37a] mt-1.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-bold">{toast.title}</p>
            <p className="text-[12.5px] text-[#c9d6e8] mt-0.5">{toast.body}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#94aac8] hover:text-white text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

export default SpiderRequestDetailView;
