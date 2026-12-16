/**
 * @file src/pages/dashboard/client/new-request/NewRequestSummarySidebar.tsx
 * @description Exact Figma 368px Sticky Right `Request summary` Panel (1249:65301 / 1249:65641):
 *              - Live completeness progress bar + green check when complete
 *              - 8 structured summary rows
 *              - Primary Orange Accent `Review & submit` CTA + Outlined `Save as draft` CTA
 */

import React from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import {
  CompletenessResult,
  formatContainersSummary,
  NewRequestDraftState,
} from "./newRequestPopup.types";

interface NewRequestSummarySidebarProps {
  draft: NewRequestDraftState;
  completeness: CompletenessResult;
  isLimitReached?: boolean;
  onReviewAndSubmit: () => void;
  onSaveDraft: () => void;
}

export function NewRequestSummarySidebar({
  draft,
  completeness,
  isLimitReached = false,
  onReviewAndSubmit,
  onSaveDraft,
}: NewRequestSummarySidebarProps) {
  const { isArabic, t } = useLanguage();

  const shipmentLine = [
    draft.operationType
      ? draft.operationType === "import"
        ? t("Import", "استيراد")
        : t("Export", "تصدير")
      : null,
    draft.freightMode
      ? draft.freightMode === "sea"
        ? t("Sea", "بحري")
        : draft.freightMode === "air"
        ? t("Air", "جوي")
        : t("Road", "بري")
      : null,
    draft.shipmentSubtype || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const routeLine =
    draft.originLocation && draft.destinationLocation
      ? `${draft.originLocation} ${isArabic ? "←" : "→"} ${draft.destinationLocation}`
      : "—";

  const cargoLine = draft.commodity
    ? `${draft.commodity}${draft.cargoReadyDate ? ` · ${draft.cargoReadyDate}` : ""}`
    : "—";

  const specialLine =
    draft.isDangerous || draft.isRefrigerated
      ? [
          draft.isDangerous ? t("Dangerous (DG)", "بضائع خطرة") : null,
          draft.isRefrigerated
            ? `${t("Refrigerated", "مبردة")}${draft.temperatureC ? ` (${draft.temperatureC}°C)` : ""}`
            : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : draft.operationType
      ? t("None", "لا يوجد")
      : "—";

  const serviceLine = draft.operationType
    ? draft.routingPreference === "direct"
      ? t("Direct route", "مسار مباشر")
      : draft.routingPreference === "transit"
      ? t("Transit route", "مسار ترانزيت")
      : t("Liner · Both routes", "مباشر أو ترانزيت")
    : "—";

  const termsLine = draft.operationType
    ? `${
        draft.freightMode === "air"
          ? "AWB"
          : draft.freightMode === "road"
          ? "CMR"
          : draft.blType
      } · ${
        draft.paymentTerms === "cash"
          ? t("Cash", "كاش")
          : t(`Credit (${draft.creditDays || 30}d)`, `آجل (${draft.creditDays || 30} يوم)`)
      }`
    : "—";

  const rows = [
    { label: t("Shipment", "الشحنة"), value: shipmentLine || "—" },
    { label: t("Route", "المسار"), value: routeLine },
    { label: t("Incoterm", "شرط التسليم"), value: draft.operationType ? draft.incoterm : "—" },
    { label: t("Cargo", "البضاعة"), value: cargoLine },
    {
      label:
        draft.freightMode === "sea" && draft.shipmentSubtype === "FCL"
          ? t("Containers", "الحاويات")
          : draft.freightMode === "road" && draft.shipmentSubtype === "FTL"
          ? t("Truck", "الشاحنة")
          : t("Weight / Vol", "الوزن / الحجم"),
      value: draft.operationType ? formatContainersSummary(draft) : "—",
    },
    { label: t("Special cargo", "شحنة خاصة"), value: specialLine },
    { label: t("Service", "الخدمة"), value: serviceLine },
    { label: t("Terms", "الشروط"), value: termsLine },
  ];

  return (
    <aside className="hidden lg:flex lg:flex-col w-[348px] h-full shrink-0 p-[18px] border-s border-[#e2e8f0] bg-[#f4f7fb] overflow-hidden">
      <div className="bg-white rounded-[16px] border border-[#dce4ef] shadow-[0px_8px_24px_rgba(10,31,61,0.06)] flex flex-col h-full min-h-0 overflow-hidden">
        {/* Pinned Header + Completeness Bar */}
        <div className="shrink-0 px-[20px] pt-[18px] pb-[12px] border-b border-[#edf2f7] flex flex-col gap-[10px]">
          <h3 className="text-[16px] font-bold leading-[22px] text-[#061426]">
            {t("Request summary", "ملخص الطلب")}
          </h3>

          <div className="flex flex-col gap-[6px]">
            <div className="flex items-center gap-1.5">
              {completeness.isComplete && (
                <span className="w-[16px] h-[16px] rounded-full bg-[#13734d] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  ✓
                </span>
              )}
              <span
                className={`text-[12px] font-semibold ${
                  completeness.isComplete ? "text-[#13734d]" : "text-[#4e5e75]"
                }`}
              >
                {isArabic ? completeness.hintAr : completeness.hintEn}
              </span>
            </div>
            <div className="h-[6px] w-full rounded-full bg-[#e2e8f0] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  completeness.isComplete ? "bg-[#13734d]" : "bg-[#0062e6]"
                }`}
                style={{ width: `${completeness.percent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Independently Scrollable Summary Rows (never pushes actions off-screen!) */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain spider-scroll px-[20px] py-[6px] divide-y divide-[#edf2f7]">
          {rows.map((r) => (
            <div
              key={r.label}
              className="py-[8px] flex items-start justify-between gap-3 text-[12.5px]"
            >
              <span className="font-medium text-[#4e5e75] shrink-0">
                {r.label}
              </span>
              <span className="font-bold text-[#061426] text-end break-words">
                {r.value}
              </span>
            </div>
          ))}
        </div>

        {/* Pinned Bottom Actions (always visible & clickable on every viewport height) */}
        <div className="shrink-0 px-[20px] py-[14px] border-t border-[#edf2f7] bg-white flex flex-col gap-[8px]">
          <button
            type="button"
            disabled={isLimitReached}
            onClick={onReviewAndSubmit}
            className={`w-full h-[40px] rounded-[8px] text-[14px] font-bold transition-all ${
              isLimitReached
                ? "bg-[#e2e8f0] text-[#64748b] cursor-not-allowed"
                : completeness.isComplete
                ? "bg-[#f1a037] hover:bg-[#e19127] text-[#061529] shadow-[0px_4px_12px_rgba(241,160,55,0.28)] active:scale-[0.985] cursor-pointer"
                : "bg-[#f5d5a7] text-[#8a6d43] hover:bg-[#f0c78b] cursor-pointer"
            }`}
          >
            {isLimitReached
              ? t("Monthly limit reached", "تم بلوغ الحد الشهري")
              : t("Review & submit", "مراجعة وإرسال")}
          </button>
          <button
            type="button"
            onClick={onSaveDraft}
            className="w-full h-[38px] rounded-[8px] border-[1.5px] border-[#061529] bg-white hover:bg-slate-50 text-[13.5px] font-bold text-[#061426] transition-colors cursor-pointer"
          >
            {t("Save as draft", "حفظ كمسودة")}
          </button>
        </div>
      </div>
    </aside>
  );
}
