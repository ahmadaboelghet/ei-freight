/**
 * @file src/pages/dashboard/client/new-request/NewRequestSummarySidebar.tsx
 * @description Sticky right `Request summary` panel synced with the v2.0 Business Client Request Form:
 *              - Live completeness progress bar
 *              - 8 compact semantic summary rows (never turning into a bulky column)
 *              - `Review request` primary CTA (opens Step 2 Review or highlights incomplete fields)
 *              - `Save as draft` secondary CTA
 */

import React from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { ALL_WORLD_COUNTRIES } from "../../../../features/auth/domain/countries";
import {
  CompletenessResult,
  formatContainersSummary,
  getImportIncotermPointType,
  isRouteReadyForCargoDisclosure,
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

  const countryName = (iso: string) => {
    if (!iso) return "";
    const found = ALL_WORLD_COUNTRIES.find((c) => c.code === iso);
    return found ? (isArabic ? found.ar : found.en) : iso;
  };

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

  const destSummary =
    draft.destinationType === "address"
      ? draft.destinationAddress.trim() || "—"
      : draft.destinationLocations.length > 0
      ? draft.destinationLocations
          .map((l) => (isArabic ? l.nameAr : l.nameEn))
          .join(" / ")
      : "—";

  const incotermPointLine = (() => {
    if (!draft.incoterm) return "—";
    if (draft.operationType === "export") {
      if (draft.exportDepartureType === "address") {
        return `${draft.incoterm} · ${draft.exportDepartureAddress.trim() || t("Origin pending", "نقطة التحرك")}`;
      }
      if (draft.exportDepartureLocations.length > 0) {
        return `${draft.incoterm} · ${draft.exportDepartureLocations
          .map((l) => (isArabic ? l.nameAr : l.nameEn))
          .join(" / ")}`;
      }
      return draft.incoterm;
    }
    const pt = getImportIncotermPointType(draft.incoterm);
    if (pt === "loading_port" || pt === "destination_port") {
      return draft.incotermLocations.length > 0
        ? `${draft.incoterm} · ${draft.incotermLocations
            .map((l) => (isArabic ? l.nameAr : l.nameEn))
            .join(" / ")}`
        : draft.incoterm;
    }
    return draft.incotermAddress.trim()
      ? `${draft.incoterm} · ${draft.incotermAddress.trim()}`
      : draft.incoterm;
  })();

  const cargoLine = draft.commodity.trim()
    ? `${draft.commodity.trim()}${draft.cargoReadyDate ? ` · ${draft.cargoReadyDate}` : ""}`
    : "—";

  const specialLine =
    draft.isDangerous || draft.isRefrigerated
      ? [
          draft.isDangerous
            ? t(
                `DG (${draft.msdsFiles.filter((f) => f.available && f.status !== "reconfirmation_required").length} MSDS)`,
                `خطرة (${draft.msdsFiles.filter((f) => f.available && f.status !== "reconfirmation_required").length} MSDS)`
              )
            : null,
          draft.isRefrigerated
            ? `${t("Refrigerated", "مبردة")}${draft.temperatureC.trim() ? ` (${draft.temperatureC.trim()})` : ""}`
            : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : draft.operationType
      ? t("Standard", "عادية")
      : "—";

  const routingLine =
    draft.routingPreference === "direct"
      ? t("Direct", "مباشر")
      : draft.routingPreference === "transit"
      ? t("Transit", "ترانزيت")
      : draft.routingPreference === "both"
      ? t("Direct or Transit", "مباشر أو ترانزيت")
      : "—";

  const termsParts: string[] = [];
  if (draft.freightMode === "sea" && draft.blType) {
    termsParts.push(
      draft.blType === "original_bl"
        ? "Original B/L"
        : draft.blType === "sea_waybill"
        ? "Sea Waybill"
        : "Telex Release"
    );
  }
  if (draft.paymentTerms === "cash") {
    termsParts.push(t("Cash", "كاش"));
  } else if (draft.paymentTerms === "credit") {
    termsParts.push(
      t(`Credit (${draft.creditDays || "?"}d)`, `آجل (${draft.creditDays || "?"} ي)`)
    );
  }

  const cargoPhotoCount =
    draft.freightMode === "sea" && draft.shipmentSubtype === "FCL"
      ? draft.containers.reduce((sum, c) => sum + (c.photos?.length || 0), 0)
      : 0;

  const fileParts: string[] = [];
  if (draft.attachments.length > 0) {
    fileParts.push(`${draft.attachments.length} ${t("doc", "مستند")}`);
  }
  if (draft.msdsFiles.length > 0) {
    fileParts.push(`${draft.msdsFiles.length} MSDS`);
  }
  if (cargoPhotoCount > 0) {
    fileParts.push(`${cargoPhotoCount} ${t("photo", "صورة")}`);
  }

  const rows = [
    { label: t("Shipment", "الشحنة"), value: shipmentLine || "—" },
    {
      label: t("Company loc.", "موقع الشركة"),
      value: countryName(draft.operatingCountryCode) || "—",
    },
    { label: t("Destination", "الوجهة"), value: destSummary },
    { label: t("Incoterm", "شرط التسليم"), value: incotermPointLine },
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
    { label: t("Conditions", "حالة البضاعة"), value: specialLine },
    { label: t("Routing", "المسار"), value: routingLine },
    { label: t("Terms", "الشروط"), value: termsParts.join(" · ") || "—" },
    {
      label: t("Files", "المرفقات"),
      value: fileParts.length > 0 ? fileParts.join(" · ") : "—",
    },
  ];

  return (
    <aside className="hidden lg:flex lg:flex-col w-[336px] h-full shrink-0 p-[18px] border-s border-[#e2e8f0] bg-[#f4f7fb] overflow-hidden">
      <div className="bg-white rounded-[16px] border border-[#dce4ef] shadow-[0px_8px_24px_rgba(10,31,61,0.06)] flex flex-col h-full min-h-0 overflow-hidden">
        {/* Pinned Header + Completeness Bar */}
        <div className="shrink-0 px-[18px] pt-[16px] pb-[12px] border-b border-[#edf2f7] flex flex-col gap-[8px]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15.5px] font-bold leading-[22px] text-[#061426]">
              {t("Request summary", "ملخص الطلب")}
            </h3>
            <span className="text-[11.5px] font-extrabold font-mono text-[#0050c4]">
              {completeness.percent}%
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {completeness.isComplete && (
              <span className="w-[16px] h-[16px] rounded-full bg-[#13734d] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                ✓
              </span>
            )}
            <span
              className={`text-[11.5px] font-semibold line-clamp-2 ${
                completeness.isComplete ? "text-[#13734d]" : "text-[#4e5e75]"
              }`}
            >
              {isArabic ? completeness.hintAr : completeness.hintEn}
            </span>
          </div>

          <div className="h-[5px] w-full rounded-full bg-[#e2e8f0] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                completeness.isComplete ? "bg-[#13734d]" : "bg-[#0062e6]"
              }`}
              style={{ width: `${completeness.percent}%` }}
            />
          </div>
        </div>

        {/* Scrollable Summary Rows */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain spider-scroll px-[18px] py-[4px] divide-y divide-[#edf2f7]">
          {rows.map((r) => (
            <div
              key={r.label}
              className="py-[7px] flex items-start justify-between gap-3 text-[12px]"
            >
              <span className="font-medium text-[#4e5e75] shrink-0">{r.label}</span>
              <span className="font-bold text-[#061426] text-end break-words">
                {r.value}
              </span>
            </div>
          ))}
        </div>

        {/* Pinned Bottom Actions */}
        <div className="shrink-0 px-[18px] py-[14px] border-t border-[#edf2f7] bg-white flex flex-col gap-[8px]">
          {!isLimitReached &&
            isRouteReadyForCargoDisclosure(draft) &&
            !completeness.isComplete &&
            completeness.missingFields.length > 0 && (
              <p className="text-[11px] font-semibold text-[#64748b] text-center">
                {t(
                  `${completeness.missingFields.length} required field(s) remaining`,
                  `متبقي ${completeness.missingFields.length} حقول مطلوبة`
                )}
              </p>
            )}
          <button
            type="button"
            disabled={isLimitReached || !completeness.isComplete}
            onClick={onReviewAndSubmit}
            className={`w-full h-[40px] rounded-[8px] text-[14px] font-bold transition-all ${
              isLimitReached || !completeness.isComplete
                ? "bg-[#e2e8f0] text-[#64748b] cursor-not-allowed"
                : "bg-[#f1a037] hover:bg-[#e19127] text-[#061529] shadow-[0px_4px_12px_rgba(241,160,55,0.28)] active:scale-[0.985] cursor-pointer"
            }`}
          >
            {isLimitReached
              ? t("Monthly limit reached", "تم بلوغ الحد الشهري")
              : t("Review request", "مراجعة الطلب")}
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
