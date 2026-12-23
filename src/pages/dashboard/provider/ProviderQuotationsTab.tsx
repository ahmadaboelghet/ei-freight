/**
 * @file src/pages/dashboard/provider/ProviderQuotationsTab.tsx
 * @description 100% Figma-matched Provider (Glass) / My quotations (P5)
 *              (Figma section 1393:15320: Default & Empty states, EN + AR).
 *              - Frosted Glass Table with RFQ, Route, Outcome + Revision count,
 *                Submitted on, Provider Freight Price (IBM Plex Mono), and View button
 *              - Mobile-friendly responsive cards on < md
 *              - Shared Live updates right panel (#061529)
 */

import React, { useState } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { ProactiveOfferRecord } from "../../../types/domain";
import { ProviderMatchedRfq } from "./types";
import { ProviderLiveUpdatesPanel } from "./ProviderGlassShell";
import { PaginationBar } from "../../../components/ui/PaginationBar";
import { usePagination } from "../../../hooks/usePagination";

interface ProviderQuotationsTabProps {
  rfqs: ProviderMatchedRfq[];
  proactiveOffers?: ProactiveOfferRecord[];
  onOpenQuote: (rfq: ProviderMatchedRfq) => void;
  onWithdrawProactiveOffer?: (offerId: string) => Promise<void> | void;
  onNavigateTab?: (tabId: string) => void;
}

function getOutcomeMeta(
  status: string | undefined,
  t: (en: string, ar: string) => string
) {
  switch (status) {
    case "selected":
      return {
        label: t("SELECTED", "مختار"),
        bg: "bg-[#e8f7ee]",
        marker: "bg-[#1f9d55]",
        text: "text-[#13734d]",
      };
    case "in_progress":
      return {
        label: t("IN PROGRESS", "قيد التنفيذ"),
        bg: "bg-[#e8f7ee]",
        marker: "bg-[#1f9d55]",
        text: "text-[#13734d]",
      };
    case "declined":
      return {
        label: t("NOT SELECTED", "لم يتم اختياره"),
        bg: "bg-[#e8edf4]",
        marker: "bg-[#64748b]",
        text: "text-[#33445c]",
      };
    case "completed":
      return {
        label: t("COMPLETED", "مكتمل"),
        bg: "bg-[#e8edf4]",
        marker: "bg-[#64748b]",
        text: "text-[#33445c]",
      };
    default:
      return {
        label: t("SUBMITTED", "تم التقديم"),
        bg: "bg-[#f3ece7]",
        marker: "bg-[#c4a28b]",
        text: "text-[#6e523f]",
      };
  }
}

function getProactiveStatusMeta(
  status: ProactiveOfferRecord["status"],
  t: (en: string, ar: string) => string
) {
  switch (status) {
    case "approved":
    case "published":
      return {
        label:
          status === "published"
            ? t("PUBLISHED", "منشور")
            : t("APPROVED", "معتمد"),
        bg: "bg-[#e8f7ee]",
        marker: "bg-[#1f9d55]",
        text: "text-[#13734d]",
      };
    case "rejected":
      return {
        label: t("REJECTED", "مرفوض"),
        bg: "bg-[#fdeceb]",
        marker: "bg-[#b42318]",
        text: "text-[#b42318]",
      };
    case "withdrawn":
      return {
        label: t("WITHDRAWN", "مسحوب"),
        bg: "bg-[#e8edf4]",
        marker: "bg-[#64748b]",
        text: "text-[#33445c]",
      };
    default:
      return {
        label: t("PENDING REVIEW", "قيد مراجعة الإدارة"),
        bg: "bg-[#fff4dc]",
        marker: "bg-[#8a5a00]",
        text: "text-[#8a5a00]",
      };
  }
}

function getProactiveTypeLabel(
  offerType: ProactiveOfferRecord["offerType"],
  t: (en: string, ar: string) => string
) {
  switch (offerType) {
    case "space_on_hand":
      return t("Space on Hand", "مساحة متاحة");
    case "cancelled_booking":
      return t("Cancelled Booking", "حجز ملغى");
    case "price_list":
      return t("Available Price List", "قائمة أسعار متاحة");
    default:
      return t("Spot Rate", "سعر فوري");
  }
}

export function ProviderQuotationsTab({
  rfqs,
  proactiveOffers = [],
  onOpenQuote,
  onWithdrawProactiveOffer,
  onNavigateTab,
}: ProviderQuotationsTabProps) {
  const { t, isArabic, lang } = useLanguage();
  const [activeSubTab, setActiveSubTab] = useState<"rfq" | "proactive">("rfq");
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);

  const quotedRfqs = rfqs.filter((r) => r.hasSubmitted);
  const rfqPagination = usePagination(quotedRfqs, {
    initialPageSize: 10,
    resetKey: activeSubTab,
  });
  const proactivePagination = usePagination(proactiveOffers, {
    initialPageSize: 10,
    resetKey: activeSubTab,
  });

  const handleWithdrawProactive = async (offerId: string) => {
    if (!onWithdrawProactiveOffer) return;
    setWithdrawingId(offerId);
    try {
      await onWithdrawProactiveOffer(offerId);
    } finally {
      setWithdrawingId(null);
    }
  };

  const formatSubmittedDate = (iso?: string) => {
    if (!iso) return t("29 Oct 2026", "29 أكتوبر 2026");
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div
      className="max-w-[1440px] mx-auto px-4 sm:px-[32px] py-[24px] flex flex-col gap-[20px]"
      dir={isArabic ? "rtl" : "ltr"}
    >
      {/* Page Header + Sub-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-extrabold leading-[36px] tracking-[-0.28px] text-[#061426]">
            {t("My quotations", "عروض الأسعار")}
          </h1>
          <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75] mt-1">
            {t(
              "Track submitted RFQ offers and proactive commercial offers with live outcomes.",
              "تتبّع عروض طلبات الأسعار والعروض الاستباقية مع نتائجها وحالتها المباشرة."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[10px] bg-white/75 border border-[#d0d9e6] p-1">
            <button
              type="button"
              onClick={() => setActiveSubTab("rfq")}
              className={`h-[32px] px-3.5 rounded-[7px] text-[12.5px] font-bold transition-colors cursor-pointer ${
                activeSubTab === "rfq"
                  ? "bg-[#061529] text-white"
                  : "text-[#4e5e75] hover:text-[#061426]"
              }`}
            >
              {t("RFQ Quotations", "عروض الطلبات")} ({quotedRfqs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab("proactive")}
              className={`h-[32px] px-3.5 rounded-[7px] text-[12.5px] font-bold transition-colors cursor-pointer ${
                activeSubTab === "proactive"
                  ? "bg-[#061529] text-white"
                  : "text-[#4e5e75] hover:text-[#061426]"
              }`}
            >
              {t("Proactive Offers", "العروض الاستباقية")} ({proactiveOffers.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab?.("initiate-offer")}
            className="h-[40px] px-4 rounded-[9px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[13px] font-bold transition-colors cursor-pointer"
          >
            + {t("Initiate offer", "طرح عرض استباقي")}
          </button>
        </div>
      </div>

      {/* 2-Column Body: Glass Table + Live Updates */}
      <div className="flex flex-col xl:flex-row items-start gap-[20px]">
        {/* LEFT COLUMN */}
        <div className="flex-1 min-w-0 w-full">
          {activeSubTab === "proactive" ? (
            proactiveOffers.length > 0 ? (
              <div
                className="rounded-[14px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] overflow-hidden"
                style={{
                  backgroundImage:
                    "linear-gradient(160deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.68) 100%)",
                }}
              >
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-start border-collapse">
                    <thead>
                      <tr className="bg-[#f2f5fa]/65 border-b border-[#d0d9e6] text-[12px] font-semibold text-[#182436]">
                        <th className="py-[12px] px-[16px] text-start w-[170px]">
                          {t("Offer Code", "كود العرض")}
                        </th>
                        <th className="py-[12px] px-[16px] text-start">
                          {t("Type & Route", "النوع والمسار")}
                        </th>
                        <th className="py-[12px] px-[16px] text-start w-[190px]">
                          {t("Status", "الحالة")}
                        </th>
                        <th className="py-[12px] px-[16px] text-start w-[140px]">
                          {t("Submitted on", "تاريخ الإرسال")}
                        </th>
                        <th className="py-[12px] px-[16px] text-end w-[120px]" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d0d9e6]">
                      {proactivePagination.pageItems.map((po) => {
                        const st = getProactiveStatusMeta(po.status, t);
                        const routeText =
                          po.offerType === "price_list"
                            ? po.priceListName || t("Price List", "قائمة أسعار")
                            : `${(po.portOfLoading || po.originCountry || "—").split("(")[0].trim()} → ${(po.portOfDischarge || po.destinationCountry || "—").split("(")[0].trim()}`;
                        return (
                          <tr key={po.id} className="hover:bg-white/55 transition-colors">
                            <td className="py-[14px] px-[16px] align-middle">
                              <span className="font-mono text-[13.5px] font-bold text-[#0050c4]" dir="ltr">
                                {po.offerCode}
                              </span>
                            </td>
                            <td className="py-[14px] px-[16px] align-middle">
                              <p className="text-[13.5px] font-bold text-[#061426]">
                                {routeText}
                              </p>
                              <p className="text-[12px] font-medium text-[#4e5e75] mt-0.5">
                                {getProactiveTypeLabel(po.offerType, t)} ·{" "}
                                {po.mode === "air"
                                  ? t("Air", "جوي")
                                  : po.mode === "road"
                                  ? t("Road", "بري")
                                  : `${t("Sea", "بحري")} ${po.shipmentType || "FCL"}`}
                              </p>
                            </td>
                            <td className="py-[14px] px-[16px] align-middle">
                              <span
                                className={`inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[10.5px] font-bold uppercase ${st.bg} ${st.text}`}
                              >
                                <span className={`w-[5px] h-[5px] ${st.marker}`} />
                                {st.label}
                              </span>
                            </td>
                            <td className="py-[14px] px-[16px] align-middle text-[13px] font-medium text-[#2c3a50]">
                              {formatSubmittedDate(po.createdAt)}
                            </td>
                            <td className="py-[14px] px-[16px] align-middle text-end">
                              {po.status === "pending_admin_review" && onWithdrawProactiveOffer && (
                                <button
                                  type="button"
                                  disabled={withdrawingId === po.id}
                                  onClick={() => handleWithdrawProactive(po.id)}
                                  className="h-[32px] px-3 rounded-[8px] bg-white border border-[#e4b4b0] hover:bg-rose-50 text-[12px] font-bold text-[#b42318] cursor-pointer disabled:opacity-60"
                                >
                                  {withdrawingId === po.id
                                    ? t("...", "...")
                                    : t("Withdraw", "سحب")}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="md:hidden divide-y divide-[#d0d9e6]">
                  {proactivePagination.pageItems.map((po) => {
                    const st = getProactiveStatusMeta(po.status, t);
                    const routeText =
                      po.offerType === "price_list"
                        ? po.priceListName || t("Price List", "قائمة أسعار")
                        : `${(po.portOfLoading || po.originCountry || "—").split("(")[0].trim()} → ${(po.portOfDischarge || po.destinationCountry || "—").split("(")[0].trim()}`;
                    return (
                      <div key={po.id} className="p-4 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[13.5px] font-bold text-[#0050c4]" dir="ltr">
                            {po.offerCode}
                          </span>
                          <span
                            className={`inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[10.5px] font-bold uppercase ${st.bg} ${st.text}`}
                          >
                            <span className={`w-[5px] h-[5px] ${st.marker}`} />
                            {st.label}
                          </span>
                        </div>
                        <p className="text-[13px] font-bold text-[#061426]">{routeText}</p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[12px] font-medium text-[#4e5e75]">
                            {getProactiveTypeLabel(po.offerType, t)} · {formatSubmittedDate(po.createdAt)}
                          </span>
                          {po.status === "pending_admin_review" && onWithdrawProactiveOffer && (
                            <button
                              type="button"
                              disabled={withdrawingId === po.id}
                              onClick={() => handleWithdrawProactive(po.id)}
                              className="h-[30px] px-3 rounded-[8px] bg-white border border-[#e4b4b0] text-[12px] font-bold text-[#b42318] cursor-pointer"
                            >
                              {t("Withdraw", "سحب")}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="px-4 pb-3 border-t border-[#d0d9e6]">
                  <PaginationBar
                    page={proactivePagination.page}
                    totalPages={proactivePagination.totalPages}
                    totalItems={proactivePagination.totalItems}
                    pageSize={proactivePagination.pageSize}
                    startIndex={proactivePagination.startIndex}
                    endIndex={proactivePagination.endIndex}
                    onPageChange={proactivePagination.setPage}
                    onPageSizeChange={proactivePagination.setPageSize}
                    pageSizeOptions={[10, 20, 50]}
                    itemLabelEn="offers"
                    itemLabelAr="عرض"
                  />
                </div>
              </div>
            ) : (
              <div className="bg-white/85 backdrop-blur-[10px] rounded-[18px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] py-16 px-6 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-[44px] h-[44px] rounded-[12px] bg-[#eef2f7] flex items-center justify-center text-[#64748b] text-lg">
                  ✦
                </div>
                <p className="text-[15px] font-bold text-[#061426]">
                  {t("No proactive offers submitted yet", "لم تطرح أي عروض استباقية بعد")}
                </p>
                <p className="text-[13px] font-medium text-[#4e5e75] max-w-md">
                  {t(
                    "Share available container space, spot rates, cancelled bookings, or seasonal price lists for Admin review.",
                    "شارك المساحات المتاحة أو الأسعار الفورية أو الحجوزات الملغاة أو قوائم الأسعار الموسمية لمراجعة الإدارة."
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab?.("initiate-offer")}
                  className="h-[40px] px-5 rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[13.5px] font-bold transition-colors cursor-pointer mt-1"
                >
                  {t("Initiate an offer", "طرح عرض جديد")}
                </button>
              </div>
            )
          ) : quotedRfqs.length > 0 ? (
            <div
              className="rounded-[14px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] overflow-hidden"
              style={{
                backgroundImage:
                  "linear-gradient(160deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.68) 100%)",
              }}
            >
              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="bg-[#f2f5fa]/65 border-b border-[#d0d9e6] text-[12px] font-semibold text-[#182436]">
                      <th className="py-[12px] px-[16px] text-start w-[160px]">
                        {t("RFQ", "طلب السعر")}
                      </th>
                      <th className="py-[12px] px-[16px] text-start">
                        {t("Route", "المسار")}
                      </th>
                      <th className="py-[12px] px-[16px] text-start w-[230px]">
                        {t("Outcome", "النتيجة")}
                      </th>
                      <th className="py-[12px] px-[16px] text-start w-[145px]">
                        {t("Submitted on", "تاريخ التقديم")}
                      </th>
                      <th className="py-[12px] px-[16px] text-end w-[180px]">
                        {t("Provider Freight Price", "سعر شحن مقدم الخدمة")}
                      </th>
                      <th className="py-[12px] px-[16px] text-end w-[110px]" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d0d9e6]">
                    {rfqPagination.pageItems.map((rfq) => {
                      const outcome = getOutcomeMeta(rfq.quote?.status, t);
                      const revisionCount = rfq.myQuotes?.length || 1;
                      const priceCurr = rfq.quote?.currency || "USD";
                      const priceVal =
                        rfq.mySubmittedPrice ||
                        rfq.quote?.totalPrice ||
                        rfq.quote?.freightRate ||
                        0;
                      const modeShort =
                        rfq.mode === "air"
                          ? t("Air", "جوي")
                          : rfq.mode === "road"
                          ? t("Road", "بري")
                          : `${t("Sea", "بحري")} · ${rfq.shipmentType || "FCL"}`;

                      return (
                        <tr
                          key={rfq.id}
                          onClick={() => onOpenQuote(rfq)}
                          className="hover:bg-white/55 transition-colors cursor-pointer"
                        >
                          <td className="py-[12px] px-[16px] align-middle">
                            <p className="text-[13.5px] font-bold text-[#0050c4]">
                              {rfq.id}
                            </p>
                            <p className="text-[12px] font-medium text-[#4e5e75]">
                              {modeShort}
                            </p>
                          </td>

                          <td className="py-[12px] px-[16px] align-middle">
                            <p className="text-[13px] text-[#061426]">
                              <span className="text-[#4e5e75] font-medium me-1">
                                {t("From", "من")}
                              </span>
                              <span className="font-bold">{rfq.origin}</span>
                            </p>
                            <p className="text-[13px] text-[#061426]">
                              <span className="text-[#4e5e75] font-medium me-1">
                                {t("To", "إلى")}
                              </span>
                              <span className="font-bold">{rfq.destination}</span>
                            </p>
                          </td>

                          <td className="py-[12px] px-[16px] align-middle">
                            <div className="flex flex-wrap items-center gap-[6px]">
                              <span
                                className={`inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[11px] font-bold tracking-[0.6px] uppercase ${outcome.bg} ${outcome.text}`}
                              >
                                <span
                                  className={`w-[6px] h-[6px] shrink-0 ${outcome.marker}`}
                                />
                                {outcome.label}
                              </span>

                              {revisionCount > 1 && (
                                <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#e8edf4] text-[#33445c] text-[11px] font-bold tracking-[0.6px] uppercase">
                                  <span className="w-[6px] h-[6px] bg-[#64748b] shrink-0" />
                                  {t(
                                    `REVISION ${revisionCount}`,
                                    `مراجعة ${revisionCount}`
                                  )}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-[12px] px-[16px] align-middle text-[13px] font-medium text-[#182436] whitespace-nowrap">
                            {formatSubmittedDate(rfq.quote?.submittedAt)}
                          </td>

                          <td
                            className="py-[12px] px-[16px] align-middle text-end font-mono text-[14px] font-semibold text-[#061426] whitespace-nowrap"
                            dir="ltr"
                          >
                            {priceCurr} {Math.round(priceVal).toLocaleString("en-US")}
                          </td>

                          <td className="py-[10px] px-[16px] align-middle text-end">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenQuote(rfq);
                              }}
                              className="h-[36px] px-[20px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13.5px] font-bold transition-colors cursor-pointer shadow-[2px_6px_10px_rgba(10,31,61,0.1)]"
                            >
                              {t("View", "عرض")}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards (< md) */}
              <div className="md:hidden divide-y divide-[#d0d9e6]">
                {rfqPagination.pageItems.map((rfq) => {
                  const outcome = getOutcomeMeta(rfq.quote?.status, t);
                  const priceCurr = rfq.quote?.currency || "USD";
                  const priceVal =
                    rfq.mySubmittedPrice ||
                    rfq.quote?.totalPrice ||
                    rfq.quote?.freightRate ||
                    0;
                  return (
                    <div
                      key={rfq.id}
                      onClick={() => onOpenQuote(rfq)}
                      className="p-4 flex flex-col gap-2.5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[14px] font-bold text-[#0050c4]">
                          {rfq.id}
                        </span>
                        <span
                          className={`inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[10.5px] font-bold uppercase ${outcome.bg} ${outcome.text}`}
                        >
                          <span className={`w-[5px] h-[5px] ${outcome.marker}`} />
                          {outcome.label}
                        </span>
                      </div>
                      <p className="text-[13px] font-bold text-[#061426]">
                        {rfq.origin} → {rfq.destination}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-mono text-[14px] font-bold text-[#061426]" dir="ltr">
                          {priceCurr} {Math.round(priceVal).toLocaleString("en-US")}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenQuote(rfq);
                          }}
                          className="h-[34px] px-4 rounded-[8px] bg-[#0062e6] text-white text-[13px] font-bold cursor-pointer"
                        >
                          {t("View", "عرض")}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="px-4 pb-3 border-t border-[#d0d9e6]">
                <PaginationBar
                  page={rfqPagination.page}
                  totalPages={rfqPagination.totalPages}
                  totalItems={rfqPagination.totalItems}
                  pageSize={rfqPagination.pageSize}
                  startIndex={rfqPagination.startIndex}
                  endIndex={rfqPagination.endIndex}
                  onPageChange={rfqPagination.setPage}
                  onPageSizeChange={rfqPagination.setPageSize}
                  pageSizeOptions={[10, 20, 50]}
                  itemLabelEn="quotations"
                  itemLabelAr="عرض سعر"
                />
              </div>
            </div>
          ) : (
            <div className="bg-white/85 backdrop-blur-[10px] rounded-[18px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] py-16 px-6 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-[44px] h-[44px] rounded-[12px] bg-[#eef2f7] flex items-center justify-center text-[#64748b] text-lg">
                ☰
              </div>
              <p className="text-[15px] font-bold text-[#061426]">
                {t("No offers submitted yet", "لم تقدّم أي عروض بعد")}
              </p>
              <p className="text-[13px] font-medium text-[#4e5e75]">
                {t(
                  "Offers you submit on matched RFQs appear here with their outcome.",
                  "تظهر هنا العروض التي تقدمها على الطلبات المطابقة مع نتيجتها."
                )}
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab?.("requests")}
                className="h-[40px] px-5 rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[13.5px] font-bold transition-colors cursor-pointer mt-1"
              >
                {t("New RFQ request", "طلب عرض سعر جديد")}
              </button>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: SHARED LIVE UPDATES PANEL */}
        <ProviderLiveUpdatesPanel
          onAction={() => {
            if (rfqs[0]) onOpenQuote(rfqs[0]);
          }}
        />
      </div>
    </div>
  );
}
