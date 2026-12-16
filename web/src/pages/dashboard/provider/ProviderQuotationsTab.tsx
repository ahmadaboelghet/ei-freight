/**
 * @file src/pages/dashboard/provider/ProviderQuotationsTab.tsx
 * @description 100% Figma-matched Provider (Glass) / My quotations (P5)
 *              (Figma section 1393:15320: Default & Empty states, EN + AR).
 *              - Frosted Glass Table with RFQ, Route, Outcome + Revision count,
 *                Submitted on, Provider Freight Price (IBM Plex Mono), and View button
 *              - Mobile-friendly responsive cards on < md
 *              - Shared Live updates right panel (#061529)
 */

import React from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { ProviderMatchedRfq } from "./types";
import { ProviderLiveUpdatesPanel } from "./ProviderGlassShell";

interface ProviderQuotationsTabProps {
  rfqs: ProviderMatchedRfq[];
  onOpenQuote: (rfq: ProviderMatchedRfq) => void;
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

export function ProviderQuotationsTab({
  rfqs,
  onOpenQuote,
  onNavigateTab,
}: ProviderQuotationsTabProps) {
  const { t, isArabic, lang } = useLanguage();

  const quotedRfqs = rfqs.filter((r) => r.hasSubmitted);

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
      {/* Page Header */}
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-extrabold leading-[36px] tracking-[-0.28px] text-[#061426]">
          {t("My quotations", "عروض الأسعار")}
        </h1>
        <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75] mt-1">
          {t(
            "Independent Offers are tracked once with their current outcome and revision count.",
            "يتم تتبع كل عرض مستقل مرة واحدة مع نتيجته الحالية وعدد مراجعاته."
          )}
        </p>
      </div>

      {/* 2-Column Body: Glass Table + Live Updates */}
      <div className="flex flex-col xl:flex-row items-start gap-[20px]">
        {/* LEFT COLUMN */}
        <div className="flex-1 min-w-0 w-full">
          {quotedRfqs.length > 0 ? (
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
                    {quotedRfqs.map((rfq) => {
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
                {quotedRfqs.map((rfq) => {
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
