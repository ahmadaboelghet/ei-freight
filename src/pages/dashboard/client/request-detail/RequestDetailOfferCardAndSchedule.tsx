/**
 * @file src/pages/dashboard/client/request-detail/RequestDetailOfferCardAndSchedule.tsx
 * @description 100% Figma-matched:
 *              1. `Offer Card · Compare` (1273:66317) — glass offer card with carrier badge,
 *                 separate Freight & Discharge currencies, collapsible Container breakdown,
 *                 visual Route line, 6-fact grid, note row, and amber `Select offer` CTA.
 *              2. `Sailing schedule` Gantt comparison chart (1154:130073) — weekly axis,
 *                 navy Transit bars, blue Free days circles, and footer summary.
 */

import React, { useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import {
  CompareOfferModel,
  formatMoney,
  requestDetailAsset,
} from "./requestDetail.types";

interface OfferCompareCardProps {
  offer: CompareOfferModel;
  originLabel: string;
  destinationLabel: string;
  isSelected?: boolean;
  hideAction?: boolean;
  selectionDisabledReason?: string | null;
  onSelect: (offer: CompareOfferModel) => void;
}

export const OfferCompareCard = React.memo(function OfferCompareCard({
  offer,
  originLabel,
  destinationLabel,
  isSelected = false,
  hideAction = false,
  selectionDisabledReason = null,
  onSelect,
}: OfferCompareCardProps) {
  const { isArabic, t } = useLanguage();
  const [expanded, setExpanded] = useState(false);

  const offerTitle = isArabic ? offer.labelAr : offer.labelEn;
  const noteText = isArabic ? offer.noteAr : offer.noteEn;
  const transitVia = isArabic ? offer.transitViaAr : offer.transitViaEn;

  return (
    <div
      className={`relative flex flex-col rounded-[18px] overflow-hidden backdrop-blur-[12px] transition-all duration-200 min-w-[320px] flex-1 ${
        isSelected
          ? "border-2 border-[#13734d] shadow-[0_4px_24px_rgba(19,115,77,0.18)]"
          : "border border-white shadow-[0px_1px_4px_rgba(10,31,61,0.06),2px_16px_34px_rgba(10,31,61,0.14)] hover:shadow-[2px_20px_40px_rgba(10,31,61,0.18)]"
      }`}
      style={{
        backgroundImage:
          "linear-gradient(126deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0.82) 100%)",
      }}
    >
      {/* Header Band */}
      <div
        className={`flex flex-col gap-[10px] px-[16px] pt-[14px] pb-[12px] bg-gradient-to-b ${
          isSelected
            ? "from-[#e6f5ee]/95 to-[#e6f5ee]/20"
            : "from-[#e8f0ff]/90 to-[#e8f0ff]/15"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-[18px] font-bold leading-[28px] tracking-[-0.09px] text-[#061426]">
            {offerTitle}
          </p>
          <div className="flex items-center gap-[8px] min-w-0">
            <div className="w-[28px] h-[28px] rounded-full bg-[#0b1c36] flex items-center justify-center shrink-0">
              <span className="text-[10px] font-bold text-white">
                {offer.carrierCode}
              </span>
            </div>
            <span className="hidden sm:inline text-[12px] font-medium text-[#4e5e75] whitespace-nowrap">
              {t("Shipping line", "الخط الملاحي")}
            </span>
            <span className="text-[14px] font-bold text-[#061426] truncate">
              {offer.carrierName}
            </span>
          </div>
        </div>

        {offer.vesselName && (
          <div className="flex items-center gap-[8px] text-[13px]">
            <span className="text-[12px] font-medium text-[#4e5e75]">
              {t("Vessel", "السفينة")}
            </span>
            <span className="text-[14px] font-bold text-[#061426] truncate">
              {offer.vesselName}
            </span>
          </div>
        )}

        {/* Badges Row */}
        <div className="flex flex-wrap items-center gap-[6px] min-h-[24px]">
          {isSelected && (
            <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#13734d] text-white text-[11px] font-bold tracking-[0.88px] uppercase">
              <span className="w-[6px] h-[6px] bg-white" />
              <span>{t("Selected", "تم اختياره")}</span>
            </span>
          )}
          {offer.isLowestPrice && (
            <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#e8f1ff] text-[#1d4f91] text-[11px] font-bold tracking-[0.88px] uppercase">
              <span className="w-[6px] h-[6px] bg-[#1d4f91]" />
              <span>{t("Lowest price", "أقل سعر")}</span>
            </span>
          )}
          {offer.isEarliestArrival && (
            <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#e6f5ee] text-[#13734d] text-[11px] font-bold tracking-[0.88px] uppercase">
              <span className="w-[6px] h-[6px] bg-[#13734d]" />
              <span>{t("Earliest arrival", "أقرب وصول")}</span>
            </span>
          )}
          {offer.isFastestTransit && (
            <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#e8f1ff] text-[#1d4f91] text-[11px] font-bold tracking-[0.88px] uppercase">
              <span className="w-[6px] h-[6px] bg-[#1d4f91]" />
              <span>{t("Fastest transit", "أسرع إبحار")}</span>
            </span>
          )}
          {offer.isEarliestEtd && (
            <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#e8f1ff] text-[#1d4f91] text-[11px] font-bold tracking-[0.88px] uppercase">
              <span className="w-[6px] h-[6px] bg-[#1d4f91]" />
              <span>{t("Earliest ETD", "أقرب إبحار")}</span>
            </span>
          )}
          {offer.isLongestFreeTime && (
            <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#e8f1ff] text-[#1d4f91] text-[11px] font-bold tracking-[0.88px] uppercase">
              <span className="w-[6px] h-[6px] bg-[#1d4f91]" />
              <span>{t("Longest free time", "أطول فترة سماح")}</span>
            </span>
          )}
        </div>
      </div>

      {/* Price Row (Freight + Discharge keep their own currencies) */}
      <div className="flex items-end justify-between gap-3 px-[16px] py-[12px]">
        <div className="flex flex-col gap-[2px]">
          <span className="text-[11px] font-bold tracking-[0.88px] text-[#1a6bf0] uppercase">
            {t("TOTAL", "الإجمالي")}
          </span>
          <p className="text-[28px] sm:text-[30px] font-extrabold leading-[38px] tracking-[-0.6px] text-[#061426]">
            {formatMoney(offer.freightCurrency, offer.freightAmount)}
          </p>
          <p className="text-[13px] font-semibold leading-[18px] text-[#0f64ae]">
            {offer.freightSummary}
          </p>
        </div>

        <div className="flex flex-col items-end gap-[2px] shrink-0">
          <span className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
            {t("Discharge", "التفريغ")}
          </span>
          <span className="font-mono text-[14px] font-medium leading-[20px] text-[#182436]">
            {formatMoney(offer.dischargeCurrency, offer.dischargeAmount)}
          </span>
        </div>
      </div>

      {/* Collapsible Container Breakdown */}
      <div
        className="border-y border-white/95 px-[16px] py-[10px]"
        style={{
          backgroundImage:
            "linear-gradient(175deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
        }}
      >
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full flex items-center gap-[8px] cursor-pointer"
        >
          <span className="flex-1 text-start text-[13px] font-semibold text-[#0050c4]">
            {t("Container breakdown", "تفاصيل أسعار الحاويات")}
          </span>
          <span className="text-[12px] font-semibold text-[#0050c4]">
            {expanded ? t("Hide", "إخفاء") : t("Show", "عرض")}
          </span>
          <img
            src={requestDetailAsset("icon-chevron-blue.svg")}
            alt=""
            width={16}
            height={16}
            className={`w-[16px] h-[16px] transition-transform duration-200 ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </button>

        {expanded && (
          <div className="mt-2.5 pt-2.5 border-t border-[#d1dbeb]/60 flex flex-col gap-1.5">
            {offer.containerBreakdown.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between text-[12.5px]"
              >
                <span className="font-semibold text-[#182436]">{row.label}</span>
                <span className="font-mono text-[#4e5e75]">{row.unitPrice}</span>
                <span className="font-mono font-bold text-[#061426]">
                  {row.subtotal}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Visual Route Line */}
      <div className="flex flex-col gap-[6px] px-[16px] py-[10px]">
        <div className="flex items-center w-full">
          <span className="w-[10px] h-[10px] rounded-full border-2 border-[#061529] bg-white shrink-0" />
          <div className="flex-1 border-t-[2.5px] border-dashed border-[#aabacf]" />
          <div className="w-[30px] h-[30px] rounded-full bg-[#061529] flex items-center justify-center shrink-0">
            <img
              src={requestDetailAsset("icon-ship-white.svg")}
              alt=""
              width={15}
              height={15}
              className="w-[15px] h-[15px]"
            />
          </div>
          <div className="flex-1 border-t-[2.5px] border-dashed border-[#aabacf]" />
          {!offer.isDirect && (
            <>
              <span className="w-[10px] h-[10px] rounded-full bg-[#d69e2e] shrink-0" />
              <div className="flex-1 border-t-[2.5px] border-dashed border-[#aabacf]" />
            </>
          )}
          <span className="w-[10px] h-[10px] rounded-full bg-[#061529] shrink-0" />
        </div>

        <div className="flex items-center justify-between text-[12px] font-semibold">
          <span className="text-[#061426] truncate">{originLabel}</span>
          {!offer.isDirect && transitVia && (
            <span className="text-[#8a5a00] px-1 whitespace-nowrap">
              {t(`via ${transitVia}`, `عبر ${transitVia}`)}
            </span>
          )}
          <span className="text-[#061426] truncate text-end">
            {destinationLabel}
          </span>
        </div>

        <div className="flex items-center gap-[8px] pt-0.5">
          <span className="text-[13px] font-medium text-[#4e5e75]">
            {offer.isDirect
              ? t("Direct", "خط مباشر")
              : t(`Transit via ${transitVia}`, `ترانزيت عبر ${transitVia}`)}
          </span>
          <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#eef2f7] text-[11px] font-semibold text-[#4e5e75]">
            <span className="w-[6px] h-[6px] rounded-full bg-[#1061b2]" />
            <span>
              {t(
                `${offer.freeTimeDays} days free time`,
                `${offer.freeTimeDays} يوم سماح`
              )}
            </span>
          </span>
        </div>
      </div>

      {/* 6-Fact Grid (2x3) */}
      <div className="border-t border-[#d1dbeb]/60 px-[16px] py-[10px] grid grid-cols-2 gap-x-[16px] gap-y-[10px]">
        <div className="flex flex-col gap-[3px]">
          <span className="inline-flex items-center gap-[6px] text-[12px] font-medium text-[#4e5e75]">
            <img
              src={requestDetailAsset("icon-etd.svg")}
              alt=""
              width={14}
              height={14}
              className="w-[14px] h-[14px]"
            />
            <span>ETD</span>
          </span>
          <span className="text-[14px] font-bold text-[#061426]">
            {offer.etdLabel}
          </span>
        </div>

        <div className="flex flex-col gap-[3px]">
          <span className="inline-flex items-center gap-[6px] text-[12px] font-medium text-[#4e5e75]">
            <img
              src={requestDetailAsset("icon-arrival.svg")}
              alt=""
              width={14}
              height={14}
              className="w-[14px] h-[14px]"
            />
            <span>{t("Expected arrival", "الوصول المتوقع")}</span>
          </span>
          <span className="text-[14px] font-bold text-[#0d7a52]">
            {offer.arrivalLabel}
          </span>
        </div>

        <div className="flex flex-col gap-[3px]">
          <span className="inline-flex items-center gap-[6px] text-[12px] font-medium text-[#4e5e75]">
            <img
              src={requestDetailAsset("icon-transit.svg")}
              alt=""
              width={14}
              height={14}
              className="w-[14px] h-[14px]"
            />
            <span>{t("Transit time", "مدة الإبحار")}</span>
          </span>
          <span className="text-[14px] font-bold text-[#061426]">
            {t(`${offer.transitDays} days`, `${offer.transitDays} يوم`)}
          </span>
        </div>

        <div className="flex flex-col gap-[3px]">
          <span className="inline-flex items-center gap-[6px] text-[12px] font-medium text-[#4e5e75]">
            <img
              src={requestDetailAsset("icon-etd.svg")}
              alt=""
              width={14}
              height={14}
              className="w-[14px] h-[14px]"
            />
            <span>{t("Service", "الخدمة")}</span>
          </span>
          <span className="text-[14px] font-bold text-[#061426]">
            {offer.serviceType}
          </span>
        </div>

        <div className="flex flex-col gap-[3px]">
          <span className="inline-flex items-center gap-[6px] text-[12px] font-medium text-[#4e5e75]">
            <img
              src={requestDetailAsset("icon-calendar.svg")}
              alt=""
              width={14}
              height={14}
              className="w-[14px] h-[14px]"
            />
            <span>{t("Valid until", "صالح حتى")}</span>
          </span>
          <span className="text-[14px] font-bold text-[#061426]">
            {offer.validUntil}
          </span>
          {offer.isExpired ? (
            <span className="mt-0.5 inline-flex items-center gap-[6px] px-[10px] py-[2px] rounded-full bg-[#fee4e2] text-[#b42318] text-[10.5px] font-bold tracking-[0.7px] uppercase w-fit">
              <span className="w-[5px] h-[5px] bg-[#b42318]" />
              <span>{t("Expired", "منتهي الصلاحية")}</span>
            </span>
          ) : (
            offer.expiresInDays && (
              <span className="mt-0.5 inline-flex items-center gap-[6px] px-[10px] py-[2px] rounded-full bg-[#fff4dc] text-[#8a5a00] text-[10.5px] font-bold tracking-[0.7px] uppercase w-fit">
                <span className="w-[5px] h-[5px] bg-[#8a5a00]" />
                <span>
                  {t(
                    `Expires in ${offer.expiresInDays} days`,
                    `ينتهي خلال ${offer.expiresInDays} أيام`
                  )}
                </span>
              </span>
            )
          )}
        </div>

        <div className="flex flex-col gap-[3px]">
          <span className="inline-flex items-center gap-[6px] text-[12px] font-medium text-[#4e5e75]">
            <img
              src={requestDetailAsset("icon-space.svg")}
              alt=""
              width={14}
              height={14}
              className="w-[14px] h-[14px]"
            />
            <span>{t("Space", "المساحة")}</span>
          </span>
          <span
            className={`text-[14px] font-bold ${
              offer.spaceConfirmed ? "text-[#0d7a52]" : "text-[#8a5a00]"
            }`}
          >
            {offer.spaceConfirmed
              ? t("On hand", "متاحة ومؤكدة")
              : t("Not confirmed", "غير مؤكدة بعد")}
          </span>
        </div>
      </div>

      {/* Note Row */}
      <div className="flex items-start gap-[8px] px-[16px] py-[8px] flex-1">
        <img
          src={requestDetailAsset("icon-message.svg")}
          alt=""
          width={14}
          height={14}
          className="w-[14px] h-[14px] mt-0.5 shrink-0"
        />
        <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
          {noteText}
        </p>
      </div>

      {/* Amber CTA Action */}
      {!hideAction && (
        <div className="px-[16px] pt-[6px] pb-[16px] flex flex-col gap-1.5">
          <button
            type="button"
            disabled={Boolean(offer.isExpired || selectionDisabledReason)}
            onClick={() => onSelect(offer)}
            title={selectionDisabledReason || undefined}
            className={`w-full h-[40px] px-[24px] rounded-[8px] text-[14px] font-bold leading-[22px] inline-flex items-center justify-center gap-[8px] transition-all ${
              offer.isExpired || selectionDisabledReason
                ? "bg-[#e2e8f0] text-[#64748b] cursor-not-allowed"
                : "bg-[#f1a037] hover:bg-[#e59225] text-[#061529] active:scale-[0.98] cursor-pointer shadow-[0_4px_12px_rgba(241,160,55,0.28)]"
            }`}
          >
            {!offer.isExpired && !selectionDisabledReason && (
              <img
                src={requestDetailAsset("icon-check-navy.svg")}
                alt=""
                width={16}
                height={16}
                className="w-[16px] h-[16px]"
              />
            )}
            <span>
              {offer.isExpired
                ? t("Validity expired", "انتهت صلاحية العرض")
                : selectionDisabledReason
                ? t("Verification required", "يتطلب توثيق الحساب")
                : t(`Select offer ${offer.indexNumber}`, `اختيار العرض ${offer.indexNumber}`)}
            </span>
          </button>
        </div>
      )}
    </div>
  );
});

interface SailingScheduleGanttProps {
  offers: CompareOfferModel[];
}

const AXIS_TICKS = [
  "28 Oct",
  "4 Nov",
  "11 Nov",
  "18 Nov",
  "25 Nov",
  "2 Dec",
  "9 Dec",
];

export const SailingScheduleGantt = React.memo(function SailingScheduleGantt({ offers }: SailingScheduleGanttProps) {
  const { isArabic, t } = useLanguage();
  if (offers.length === 0) return null;

  const maxSpan = Math.max(
    43,
    ...offers.map((o) => o.etdOffsetDays + o.transitDays + o.freeTimeDays + 4)
  );
  const totalSpanDays = maxSpan;

  return (
    <div
      className="w-full rounded-[18px] p-[20px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col gap-[12px]"
      style={{
        backgroundImage:
          "linear-gradient(166deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
      }}
    >
      {/* Header + Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-[16px] font-bold leading-[24px] text-[#061426]">
            {t("Sailing schedule", "جدول الإبحار")}
          </h3>
          <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
            {t(
              "Estimated arrival = ETD + transit time. Free time is shown after arrival.",
              "الوصول المتوقع = تاريخ الإبحار + مدة الرحلة. تظهر أيام السماح بعد الوصول."
            )}
          </p>
        </div>

        <div className="flex items-center gap-[16px]">
          <span className="inline-flex items-center gap-[8px] text-[13px] font-medium text-[#182436]">
            <span className="w-[16px] h-[8px] rounded-full bg-[#061529]" />
            <span>{t("Transit", "الإبحار")}</span>
          </span>
          <span className="inline-flex items-center gap-[8px] text-[13px] font-medium text-[#182436]">
            <span className="w-[16px] h-[8px] rounded-full bg-[#3f9beb]" />
            <span>{t("Free time", "أيام السماح")}</span>
          </span>
        </div>
      </div>

      {/* Scrollable Timeline */}
      <div className="w-full overflow-x-auto">
        <div className="min-w-[780px] flex flex-col">
          {/* Axis Header */}
          <div className="flex items-center pb-2">
            <div className="w-[150px] shrink-0" />
            <div className="flex-1 grid grid-cols-6 text-[12px] font-semibold text-[#4e5e75]">
              {AXIS_TICKS.slice(0, 6).map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </div>
          </div>

          {/* Rows */}
          {offers.map((offer) => {
            const leftPct = Math.max(
              0,
              Math.min(75, (offer.etdOffsetDays / totalSpanDays) * 100)
            );
            const widthPct = Math.max(
              22,
              Math.min(75 - leftPct, (offer.transitDays / totalSpanDays) * 100)
            );
            const freeLeftPct = Math.min(82, leftPct + widthPct + 1);

            return (
              <div
                key={offer.id}
                className="flex items-center border-t border-[#d0d9e6] py-[8px]"
              >
                <div className="w-[150px] shrink-0 pe-3">
                  <p className="text-[14px] font-bold leading-[22px] text-[#061426]">
                    {isArabic ? offer.labelAr : offer.labelEn}
                  </p>
                  <p className="text-[12px] font-semibold leading-[16px] text-[#4e5e75] truncate">
                    {offer.isDirect
                      ? t("Direct", "مباشر")
                      : t(
                          `Transit via ${offer.transitViaEn}`,
                          `عبر ${offer.transitViaAr}`
                        )}
                  </p>
                </div>

                <div className="relative flex-1 h-[40px]">
                  {/* Vertical Gridlines */}
                  <div className="absolute inset-0 grid grid-cols-6 pointer-events-none">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="border-s border-[#d0d9e6] h-full" />
                    ))}
                  </div>

                  {/* Navy Transit Bar */}
                  <div
                    className="absolute top-[6px] h-[28px] rounded-full bg-[#061529] px-[12px] flex items-center justify-between gap-2 text-[12px] whitespace-nowrap shadow-[0_4px_10px_rgba(6,21,41,0.18)]"
                    style={{
                      insetInlineStart: `${leftPct}%`,
                      width: `${widthPct}%`,
                    }}
                  >
                    <span className="font-medium text-white/75">
                      {offer.etdShort}
                    </span>
                    <span className="font-bold text-white">
                      {t(
                        `${offer.transitDays} days transit`,
                        `${offer.transitDays} يوم إبحار`
                      )}
                    </span>
                    <span className="font-medium text-white/75">
                      {offer.arrivalShort}
                    </span>
                  </div>

                  {/* Free Days Pill */}
                  <div
                    className="absolute top-[7px] inline-flex items-center gap-[6px] whitespace-nowrap"
                    style={{ insetInlineStart: `${freeLeftPct}%` }}
                  >
                    <span className="w-[26px] h-[26px] rounded-full bg-[#1061b2] text-white text-[11px] font-bold inline-flex items-center justify-center">
                      {offer.freeTimeDays}
                    </span>
                    <span className="text-[12px] font-semibold text-[#06142a]">
                      {t("free days", "يوم سماح")}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Summary */}
      <div className="flex flex-wrap items-center gap-x-[24px] gap-y-1 pt-1 text-[13px]">
        {offers.map((offer) => (
          <span key={offer.id} className="inline-flex items-center gap-[8px]">
            <span className="font-semibold text-[#061426]">
              {isArabic ? offer.labelAr : offer.labelEn}
            </span>
            <span className="font-medium text-[#4e5e75]">
              {t(
                `ETD ${offer.etdShort} · est. arrival ${offer.arrivalShort}`,
                `الإبحار ${offer.etdShort} · الوصول ${offer.arrivalShort}`
              )}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
});
