/**
 * @file src/pages/dashboard/client/new-request/NewRequestManualAndPackingForm.tsx
 * @description Exact Figma 2-Column Progressive-Disclosure New Freight Request Form
 *              covering all 10 Import/Export × FCL/LCL/Air/FTL/LTL variants,
 *              Packing List Short Form (1250:65629), and Dangerous + Refrigerated (1324:60281).
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import {
  CompletenessResult,
  computeCbmFromDimensions,
  ContainerSizeOption,
  ContainerSpecRow,
  FreightMode,
  getAllowedIncotermsForDraft,
  newRequestAsset,
  NewRequestDraftState,
  OperationType,
  ShipmentSubtype,
} from "./newRequestPopup.types";
import { NewRequestSummarySidebar } from "./NewRequestSummarySidebar";
import { PortAirportPicker } from "./PortAirportPicker";
import {
  ALL_WORLD_COUNTRIES,
  findCountryByEnName,
} from "../../../../features/auth/domain/countries";
import { INCOTERM_HELP } from "../../../../components/forms/rfq/rfqLogic";

interface Props {
  mode: "manual" | "packing_list";
  companyName: string;
  draft: NewRequestDraftState;
  completeness: CompletenessResult;
  showValidationErrors: boolean;
  isLimitReached?: boolean;
  monthlyLimit?: number;
  onUpdate: <K extends keyof NewRequestDraftState>(
    key: K,
    val: NewRequestDraftState[K]
  ) => void;
  onBack: () => void;
  onSwitchToPackingList: () => void;
  onSwitchToManual: () => void;
  onSwitchToPrevious: () => void;
  onReplacePackingFile: (file: File) => void;
  onCloseAttempt: () => void;
  onReviewAndSubmit: () => void;
  onSaveDraft: () => void;
}

const CONTAINER_SIZES: ContainerSizeOption[] = [
  "20' GP",
  "40' GP",
  "40' HC",
  "20' Reefer",
  "40' Reefer",
  "Flat Rack",
  "Open Top",
  "RORO",
];

function SectionBadge({ num }: { num: number }) {
  return (
    <span className="w-[26px] h-[26px] rounded-full border-[1.5px] border-[#0062e6] text-[#0062e6] text-[12px] font-bold flex items-center justify-center shrink-0">
      {num}
    </span>
  );
}

export function NewRequestManualAndPackingForm({
  mode,
  companyName,
  draft,
  completeness,
  showValidationErrors,
  isLimitReached = false,
  monthlyLimit = 2,
  onUpdate,
  onBack,
  onSwitchToPackingList,
  onSwitchToManual,
  onSwitchToPrevious,
  onReplacePackingFile,
  onCloseAttempt,
  onReviewAndSubmit,
  onSaveDraft,
}: Props) {
  const { isArabic, t } = useLanguage();
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [expandPackingDetails, setExpandPackingDetails] = useState(
    () => mode === "packing_list" && !draft.packingListExtracted
  );

  useEffect(() => {
    if (mode === "packing_list" && !draft.packingListExtracted) {
      setExpandPackingDetails(true);
    }
  }, [mode, draft.packingListExtracted]);

  const isPackingMode = mode === "packing_list";
  const needsSubtype = draft.freightMode === "sea" || draft.freightMode === "road";
  const step1Complete =
    Boolean(draft.operationType) &&
    Boolean(draft.freightMode) &&
    (!needsSubtype || Boolean(draft.shipmentSubtype));

  const showFullEditableSections =
    step1Complete && (!isPackingMode || expandPackingDetails);

  const allowedIncoterms = useMemo(
    () => getAllowedIncotermsForDraft(draft),
    [draft.operationType, draft.freightMode, draft.destinationType, draft.originCountry, draft.destinationCountry]
  );

  // Auto-correct incoterm if operation/mode/country changes invalidate current choice
  useEffect(() => {
    if (allowedIncoterms.length > 0 && !allowedIncoterms.includes(draft.incoterm)) {
      onUpdate("incoterm", allowedIncoterms[0]);
    }
  }, [allowedIncoterms, draft.incoterm]);

  const hasError = (field: string) =>
    showValidationErrors && completeness.missingFields.includes(field);

  const handleSelectOperation = (op: OperationType) => {
    onUpdate("operationType", op);
    const compCountry = findCountryByEnName(draft.companyLocation)?.code || "EG";
    if (op === "import") {
      onUpdate("destinationCountry", compCountry);
      if (draft.originCountry === compCountry) {
        onUpdate("originCountry", compCountry === "CN" ? "EG" : "CN");
      }
    } else if (op === "export") {
      onUpdate("originCountry", compCountry);
      if (draft.destinationCountry === compCountry) {
        onUpdate("destinationCountry", compCountry === "AE" ? "SA" : "AE");
      }
    }
  };

  const handleCompanyLocationChange = (countryEn: string) => {
    onUpdate("companyLocation", countryEn);
    const iso = findCountryByEnName(countryEn)?.code || "EG";
    if (draft.operationType === "export") {
      onUpdate("originCountry", iso);
      onUpdate("originLocation", "");
      onUpdate("originCodes", []);
    } else {
      onUpdate("destinationCountry", iso);
      onUpdate("destinationLocation", "");
      onUpdate("destinationCodes", []);
    }
  };

  const handleSelectMode = (fm: FreightMode) => {
    onUpdate("freightMode", fm);
    // Clear selected ports/airports when switching transport mode so mismatched port/airport isn't kept
    onUpdate("originLocation", "");
    onUpdate("originCodes", []);
    onUpdate("destinationLocation", "");
    onUpdate("destinationCodes", []);
    if (fm === "road") {
      onUpdate("destinationType", "address");
    } else {
      onUpdate("destinationType", "port");
    }
    if (fm === "air") {
      onUpdate("shipmentSubtype", "");
    } else if (fm === "sea" && draft.shipmentSubtype !== "FCL" && draft.shipmentSubtype !== "LCL") {
      onUpdate("shipmentSubtype", "");
    } else if (fm === "road" && draft.shipmentSubtype !== "FTL" && draft.shipmentSubtype !== "LTL") {
      onUpdate("shipmentSubtype", "");
    }
  };

  // Auto-calculate CBM when L×W×H dimensions are edited
  const handleDimensionChange = (
    field: "dimLength" | "dimWidth" | "dimHeight" | "dimUnit",
    val: string
  ) => {
    if (field === "dimUnit") {
      onUpdate("dimUnit", val as "cm" | "mm" | "m");
    } else {
      onUpdate(field, val);
    }
    const nextL = field === "dimLength" ? val : draft.dimLength;
    const nextW = field === "dimWidth" ? val : draft.dimWidth;
    const nextH = field === "dimHeight" ? val : draft.dimHeight;
    const nextU = (field === "dimUnit" ? val : draft.dimUnit) as "cm" | "mm" | "m";
    const cbm = computeCbmFromDimensions(nextL, nextW, nextH, nextU);
    if (cbm !== null) {
      onUpdate("volumeCbm", String(cbm));
    }
  };

  const updateContainerQty = (id: string, delta: number) => {
    const next = draft.containers.map((c) =>
      c.id === id ? { ...c, qty: Math.max(1, c.qty + delta) } : c
    );
    onUpdate("containers", next);
  };

  const updateContainerSize = (id: string, size: ContainerSpecRow["size"]) => {
    const next = draft.containers.map((c) => (c.id === id ? { ...c, size } : c));
    onUpdate("containers", next);
  };

  const addContainerRow = () => {
    onUpdate("containers", [
      ...draft.containers,
      { id: `c-${Date.now()}`, size: "20' GP", qty: 1 },
    ]);
  };

  const removeContainerRow = (id: string) => {
    if (draft.containers.length <= 1) return;
    onUpdate(
      "containers",
      draft.containers.filter((c) => c.id !== id)
    );
  };

  // Live Air chargeable weight calculation (L×W×H/6000 == CBM × 166.67)
  const airChargeableKg = (() => {
    const actual = parseFloat(draft.weightKg) || 0;
    const vol = (parseFloat(draft.volumeCbm) || 0) * 166.67;
    const maxW = Math.max(actual, vol);
    return maxW > 0 ? Math.round(maxW) : null;
  })();

  return (
    <div className="w-full max-w-[1180px] h-[100dvh] sm:h-[min(860px,92dvh)] rounded-none sm:rounded-[20px] overflow-hidden bg-[#f4f7fb] shadow-[0px_24px_64px_rgba(6,21,41,0.34)] border-0 sm:border border-white/80 flex flex-col">
      {/* ── TOP POPUP HEADER ── */}
      <div className="bg-white px-5 sm:px-[24px] py-[14px] border-b border-[#e2e8f0] flex flex-wrap items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="h-[36px] px-3 rounded-[8px] text-[14px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 transition-colors cursor-pointer shrink-0"
        >
          {t("Back", "رجوع")}
        </button>

        <div className="flex-1 min-w-[200px]">
          <h2 className="text-[19px] font-bold leading-[24px] text-[#061426]">
            {t("New freight request", "طلب شحن جديد")}
          </h2>
          <p className="text-[12.5px] font-medium text-[#4e5e75]">
            {isPackingMode
              ? t(
                  `From your packing list · ${companyName}`,
                  `من قائمة التعبئة · ${companyName}`
                )
              : t(
                  `Filling in manually · ${companyName}`,
                  `إدخال يدوي · ${companyName}`
                )}
          </p>
        </div>

        {/* Switch to shortcuts */}
        <div className="hidden md:flex items-center gap-2 text-[12.5px]">
          <span className="text-[#4e5e75] font-medium">
            {t("Switch to:", "التبديل إلى:")}
          </span>
          {isPackingMode ? (
            <button
              type="button"
              onClick={onSwitchToManual}
              className="h-[34px] px-3 rounded-[8px] text-[13px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <img src={newRequestAsset("icon-request-edit.svg")} alt="" width={14} height={14} className="w-[14px] h-[14px] invert-[0.3]" />
              <span>{t("Fill in manually", "إدخال يدوي")}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSwitchToPackingList}
              className="h-[34px] px-3 rounded-[8px] text-[13px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <img src={newRequestAsset("icon-upload1.svg")} alt="" width={14} height={14} className="w-[14px] h-[14px]" />
              <span>{t("Upload packing list", "رفع قائمة تعبئة")}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSwitchToPrevious}
            className="h-[34px] px-3 rounded-[8px] text-[13px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>{t("Use a previous shipment", "شحنة سابقة")}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onCloseAttempt}
          aria-label={t("Close", "إغلاق")}
          className="w-[40px] h-[40px] rounded-[10px] border border-[#dce4ef] bg-white hover:bg-slate-50 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <img src={newRequestAsset("icon-x.svg")} alt="" width={16} height={16} className="w-[16px] h-[16px]" />
        </button>
      </div>

      {/* ── BODY: SCROLLABLE FORM COLUMN (LEFT) + PINNED-ACTION SUMMARY SIDEBAR (RIGHT) ── */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT FORM COLUMN */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain spider-scroll p-4 sm:p-[24px] pb-10 space-y-[18px]">
          {isLimitReached && (
            <div className="rounded-[12px] bg-[#fffbeb] border border-[#f5d08b] px-4 py-3 text-[13px] font-semibold text-[#8a5a00]">
              {t(
                `Monthly limit reached (${monthlyLimit}/${monthlyLimit} non-converted requests). You can still save this request as a draft and submit once an active request converts or your limit resets.`,
                `تم بلوغ الحد الشهري (${monthlyLimit}/${monthlyLimit} طلبات غير محوّلة). يمكنك حفظ هذا الطلب كمسودة وإرساله فور اعتماد أحد طلباتك أو تجديد الرصيد.`
              )}
            </div>
          )}

          {showValidationErrors && !completeness.isComplete && (
            <div className="rounded-[12px] bg-[#fef2f2] border border-[#fecaca] px-4 py-3 text-[13px] font-semibold text-[#b42318]">
              {t(
                "Please complete all highlighted required fields before submitting.",
                "يرجى استكمال الحقول المطلوبة المميّزة قبل الإرسال."
              )}
            </div>
          )}

          {/* PACKING LIST EXTRACTED SUMMARY CARD (Figma 1250:65629) */}
          {isPackingMode && (
            <div className="bg-white rounded-[16px] border border-[#dce4ef] p-[22px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] space-y-4">
              <div>
                <h3 className="text-[16px] font-bold text-[#061426]">
                  {t("Read from your packing list", "تمت القراءة من قائمة التعبئة")}
                </h3>
                <p className="text-[12.5px] font-medium text-[#4e5e75]">
                  {t(
                    "Check these details. Edit any of them before sending.",
                    "راجع هذه التفاصيل، ويمكنك تعديل أي منها قبل الإرسال."
                  )}
                </p>
              </div>

              {/* Green File Pill */}
              <input
                ref={replaceInputRef}
                type="file"
                accept=".pdf,.xlsx,.xls,.csv,.txt,.json,.png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onReplacePackingFile(f);
                  e.target.value = "";
                }}
              />
              <div className="rounded-[12px] bg-[#ecfdf3] border border-[#a6f4c5] px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-[34px] h-[34px] rounded-[9px] bg-[#13734d] text-white font-bold text-[15px] flex items-center justify-center shrink-0">
                    ✓
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-bold text-[#061426] truncate">
                      {draft.packingListFileName || "Packing_List.csv"}
                    </p>
                    <p className="text-[12px] font-semibold text-[#13734d]">
                      {draft.packingListExtracted
                        ? t(
                            `Auto-extracted (${draft.packingListExtractedFields.join(", ") || "cargo details"}) · Containers & payment terms must be confirmed manually`,
                            `تم استخراج البيانات تلقائياً (${draft.packingListExtractedFields.join("، ") || "تفاصيل البضاعة"}) · يرجى تأكيد الحاويات وشروط الدفع يدوياً`
                          )
                        : t(
                            "File attached for operations review · please confirm route, cargo & container details below",
                            "تم إرفاق الملف لمراجعة فريق العمليات · يرجى استكمال تفاصيل المسار والبضاعة والحاويات أدناه"
                          )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => replaceInputRef.current?.click()}
                  className="text-[13px] font-bold text-[#0050c4] hover:underline shrink-0 cursor-pointer"
                >
                  {t("Replace file", "استبدال الملف")}
                </button>
              </div>

              {/* 3x3 Extracted Fields Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3 text-[12.5px] pt-1">
                <div>
                  <p className="text-[#4e5e75] font-medium">{t("Company location", "موقع الشركة")}</p>
                  <p className="font-bold text-[#061426]">{draft.companyLocation}</p>
                </div>
                <div>
                  <p className="text-[#4e5e75] font-medium">{t("Destination", "الوجهة")}</p>
                  <p className="font-bold text-[#061426]">{draft.destinationLocation}</p>
                </div>
                <div>
                  <p className="text-[#4e5e75] font-medium">{t("Incoterm", "شرط التسليم")}</p>
                  <p className="font-bold text-[#061426]">{draft.incoterm}</p>
                </div>
                <div>
                  <p className="text-[#4e5e75] font-medium">{t("Departure ports", "موانئ التحميل")}</p>
                  <p className="font-bold text-[#061426]">{draft.originLocation}</p>
                </div>
                <div>
                  <p className="text-[#4e5e75] font-medium">{t("Commodity", "البضاعة")}</p>
                  <p className="font-bold text-[#061426]">{draft.commodity}</p>
                </div>
                <div>
                  <p className="text-[#4e5e75] font-medium">{t("HS code", "رمز HS")}</p>
                  <p className="font-bold text-[#061426] font-mono">{draft.hsCode || "—"}</p>
                </div>
                <div>
                  <p className="text-[#4e5e75] font-medium">{t("Cargo ready date", "تاريخ جاهزية البضاعة")}</p>
                  <p className="font-bold text-[#061426]">{draft.cargoReadyDate || "—"}</p>
                </div>
                <div>
                  <p className="text-[#4e5e75] font-medium">{t("Dangerous / refrigerated", "خطرة / مبردة")}</p>
                  <p className="font-bold text-[#061426]">
                    {draft.isDangerous ? t("Yes", "نعم") : t("No", "لا")} /{" "}
                    {draft.isRefrigerated ? t("Yes", "نعم") : t("No", "لا")}
                  </p>
                </div>
                <div>
                  <p className="text-[#4e5e75] font-medium">{t("Cargo volume", "حجم الشحنة")}</p>
                  <p className="font-bold text-[#061426]">
                    {draft.volumeCbm ? `${draft.volumeCbm} CBM` : "—"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setExpandPackingDetails((v) => !v)}
                  className="text-[13px] font-bold text-[#0050c4] hover:underline cursor-pointer"
                >
                  {expandPackingDetails
                    ? t("Hide editable details", "إخفاء التفاصيل القابلة للتعديل")
                    : t("Edit these details", "تعديل هذه التفاصيل")}
                </button>
                <button
                  type="button"
                  onClick={onSwitchToManual}
                  className="text-[13px] font-bold text-[#0050c4] hover:underline cursor-pointer"
                >
                  {t("Fill in manually instead", "التحويل للإدخال اليدوي")}
                </button>
              </div>
            </div>
          )}

          {/* ── CARD 1: SHIPMENT (Operation Type → Freight Mode → FCL/LCL or FTL/LTL) ── */}
          <div className="bg-white rounded-[16px] border border-[#dce4ef] p-[22px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] space-y-[18px]">
            {/* Top Row: Section Heading + Optional Shipment Code */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <SectionBadge num={1} />
                <div>
                  <h3 className="text-[15.5px] font-bold text-[#061426] leading-tight">
                    {t("Shipment", "الشحنة")}
                  </h3>
                  <p className="text-[12px] font-medium text-[#4e5e75]">
                    {isPackingMode
                      ? t(
                          "Not in a packing list: operation, freight mode and type",
                          "غير مذكور في قائمة التعبئة: نوع العملية ووسيلة الشحن والنوع"
                        )
                      : t("Start with the operation type", "ابدأ بنوع العملية")}
                  </p>
                </div>
              </div>

              <div className="sm:w-[260px]">
                <label className="block text-[12px] font-bold text-[#061426] mb-1">
                  {t("Your shipment code (optional)", "كود الشحنة الخاص بك (اختياري)")}
                </label>
                <input
                  type="text"
                  value={draft.shipmentCode}
                  onChange={(e) => onUpdate("shipmentCode", e.target.value)}
                  placeholder="e.g. ATL-2026-118"
                  className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] focus:border-[#0062e6] focus:outline-none text-[13px] font-semibold text-[#061426]"
                />
              </div>
            </div>

            {/* Operation Type Tiles */}
            <div>
              <p className="text-[12.5px] font-bold text-[#061426] mb-2">
                {t("Operation type", "نوع العملية")}{" "}
                <span className="text-rose-500">*</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                {[
                  {
                    id: "import" as const,
                    titleEn: "Import",
                    titleAr: "استيراد",
                    subEn: "Goods coming in to your country",
                    subAr: "بضائع قادمة إلى بلدك",
                    icon: newRequestAsset("icon-arrow-down-left.svg"),
                    tileBg:
                      draft.operationType === "import"
                        ? "bg-[#0e4282]"
                        : "bg-[#8aa5c9]",
                  },
                  {
                    id: "export" as const,
                    titleEn: "Export",
                    titleAr: "تصدير",
                    subEn: "Goods going out of your country",
                    subAr: "بضائع صادرة من بلدك",
                    icon: newRequestAsset("icon-arrow-up-right.svg"),
                    tileBg:
                      draft.operationType === "export"
                        ? "bg-[#5b52e8]"
                        : "bg-[#9b96f2]",
                  },
                ].map((opt) => {
                  const selected = draft.operationType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectOperation(opt.id)}
                      className={`p-[14px] rounded-[12px] border-[1.5px] flex items-center gap-3 text-start transition-all cursor-pointer ${
                        selected
                          ? "border-[#0062e6] bg-[#f4f8ff] shadow-[0px_4px_12px_rgba(0,98,230,0.1)]"
                          : "border-[#dce4ef] bg-white hover:border-[#94aac8]"
                      }`}
                    >
                      <span
                        className={`w-[42px] h-[42px] rounded-[10px] ${opt.tileBg} flex items-center justify-center shrink-0 transition-colors`}
                      >
                        <img src={opt.icon} alt="" width={18} height={18} className="w-[18px] h-[18px]" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14.5px] font-bold text-[#061426]">
                          {t(opt.titleEn, opt.titleAr)}
                        </p>
                        <p className="text-[12px] font-medium text-[#4e5e75] truncate">
                          {t(opt.subEn, opt.subAr)}
                        </p>
                      </div>
                      <span
                        className={`w-[20px] h-[20px] rounded-full border-[1.5px] flex items-center justify-center shrink-0 ${
                          selected
                            ? "border-[#0062e6] bg-[#0062e6] text-white text-[11px]"
                            : "border-[#cbd5e1]"
                        }`}
                      >
                        {selected ? "✓" : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Freight Mode (unlocks after Operation Type) */}
            {draft.operationType && (
              <div>
                <p className="text-[12.5px] font-bold text-[#061426] mb-2">
                  {t("Freight mode", "وسيلة الشحن")}{" "}
                  <span className="text-rose-500">*</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-[12px]">
                  {[
                    {
                      id: "sea" as const,
                      titleEn: "Sea freight",
                      titleAr: "شحن بحري",
                      subEn: "Container vessel",
                      subAr: "سفينة حاويات",
                      img: newRequestAsset("image-sea.webp"),
                    },
                    {
                      id: "air" as const,
                      titleEn: "Air freight",
                      titleAr: "شحن جوي",
                      subEn: "Cargo aircraft",
                      subAr: "طائرة شحن",
                      img: newRequestAsset("image-air.webp"),
                    },
                    {
                      id: "road" as const,
                      titleEn: "Road freight",
                      titleAr: "شحن بري",
                      subEn: "Truck & trailer",
                      subAr: "شاحنة ومقطورة",
                      img: newRequestAsset("image-road.webp"),
                    },
                  ].map((m) => {
                    const selected = draft.freightMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectMode(m.id)}
                        className={`p-[12px] rounded-[12px] border-[1.5px] flex items-center justify-between gap-2 text-start transition-all cursor-pointer ${
                          selected
                            ? "border-[#0062e6] bg-[#f4f8ff]"
                            : "border-[#dce4ef] bg-white hover:border-[#94aac8]"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-bold text-[#061426]">
                            {t(m.titleEn, m.titleAr)}
                          </p>
                          <p className="text-[11.5px] font-medium text-[#4e5e75] truncate">
                            {t(m.subEn, m.subAr)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <img
                            src={m.img}
                            alt=""
                            className="w-[46px] h-[30px] object-contain mix-blend-multiply"
                          />
                          <span
                            className={`w-[18px] h-[18px] rounded-full border-[1.5px] flex items-center justify-center text-[10px] ${
                              selected
                                ? "border-[#0062e6] bg-[#0062e6] text-white"
                                : "border-[#cbd5e1]"
                            }`}
                          >
                            {selected ? "✓" : ""}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Subtype: Sea (FCL / LCL) or Road (FTL / LTL) */}
            {draft.operationType && needsSubtype && (
              <div>
                <p className="text-[12.5px] font-bold text-[#061426] mb-2">
                  {draft.freightMode === "sea"
                    ? t("Sea shipment type", "نوع الشحن البحري")
                    : t("Road shipment type", "نوع الشحن البري")}{" "}
                  <span className="text-rose-500">*</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                  {(draft.freightMode === "sea"
                    ? [
                        {
                          id: "FCL" as ShipmentSubtype,
                          title: "FCL",
                          subEn: "Full container load",
                          subAr: "حاوية كاملة",
                          img: newRequestAsset("image.webp"),
                        },
                        {
                          id: "LCL" as ShipmentSubtype,
                          title: "LCL",
                          subEn: "Shared container",
                          subAr: "شحنة جزئية (حاوية مشتركة)",
                          img: newRequestAsset("image-lcl.webp"),
                        },
                      ]
                    : [
                        {
                          id: "FTL" as ShipmentSubtype,
                          title: "FTL",
                          subEn: "Full truck load",
                          subAr: "شاحنة كاملة",
                          img: newRequestAsset("image-road.webp"),
                        },
                        {
                          id: "LTL" as ShipmentSubtype,
                          title: "LTL",
                          subEn: "Shared truck load",
                          subAr: "شحنة جزئية",
                          img: newRequestAsset("image-road.webp"),
                        },
                      ]
                  ).map((st) => {
                    const selected = draft.shipmentSubtype === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onUpdate("shipmentSubtype", st.id)}
                        className={`p-[14px] rounded-[12px] border-[1.5px] flex items-center justify-between gap-3 text-start transition-all cursor-pointer ${
                          selected
                            ? "border-[#0062e6] bg-[#f4f8ff]"
                            : "border-[#dce4ef] bg-white hover:border-[#94aac8]"
                        }`}
                      >
                        <div>
                          <p className="text-[14px] font-bold text-[#061426]">
                            {st.title}
                          </p>
                          <p className="text-[12px] font-medium text-[#4e5e75]">
                            {t(st.subEn, st.subAr)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <img
                            src={st.img}
                            alt=""
                            className="w-[54px] h-[34px] object-contain mix-blend-multiply"
                          />
                          <span
                            className={`w-[18px] h-[18px] rounded-full border-[1.5px] flex items-center justify-center text-[10px] ${
                              selected
                                ? "border-[#0062e6] bg-[#0062e6] text-white"
                                : "border-[#cbd5e1]"
                            }`}
                          >
                            {selected ? "✓" : ""}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* LOCKED NEXT-STEP HINT BAR (Figma 1249:65296 / 1249:65342) */}
          {!step1Complete && (
            <div className="rounded-[12px] border border-dashed border-[#cbd5e1] bg-white/60 px-4 py-3.5 flex items-center gap-2.5 text-[13px] font-medium text-[#4e5e75]">
              <img src={newRequestAsset("icon-lock.svg")} alt="" width={16} height={16} className="w-[16px] h-[16px] shrink-0" />
              <span>
                {!draft.operationType
                  ? t(
                      "Freight mode appears after you choose Import or Export.",
                      "تظهر وسيلة الشحن بعد اختيار استيراد أو تصدير."
                    )
                  : !draft.freightMode
                  ? t(
                      "Shipment type and the rest of the form appear after you choose a freight mode.",
                      "يظهر نوع الشحنة وبقية النموذج بعد اختيار وسيلة الشحن."
                    )
                  : t(
                      "Route, Incoterm, and cargo details appear after you choose the shipment type.",
                      "تظهر تفاصيل المسار وشرط التسليم والبضاعة بعد اختيار نوع الشحنة."
                    )}
              </span>
            </div>
          )}

          {/* ── CARD 2: ROUTE & INCOTERM ── */}
          {showFullEditableSections && (
            <div className="bg-white rounded-[16px] border border-[#dce4ef] p-[22px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] space-y-[16px]">
              <div className="flex items-center gap-3">
                <SectionBadge num={2} />
                <div>
                  <h3 className="text-[15.5px] font-bold text-[#061426]">
                    {t("Route & Incoterm", "المسار وشروط التسليم (Incoterm)")}
                  </h3>
                  <p className="text-[12px] font-medium text-[#4e5e75]">
                    {t(
                      "Where the cargo goes and where your supplier hands it over",
                      "مسار الشحنة ونقطة التسليم المتفق عليها مع المورّد"
                    )}
                  </p>
                </div>
              </div>

              {/* Row 1: Company Location + Destination Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-bold text-[#061426] mb-1">
                    {t("Company location", "موقع الشركة")} *
                  </label>
                  <select
                    value={draft.companyLocation}
                    onChange={(e) => handleCompanyLocationChange(e.target.value)}
                    className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-semibold text-[#061426]"
                  >
                    {ALL_WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.en}>
                        {t(c.en, c.ar)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-bold text-[#061426] mb-1">
                    {t("Destination type", "نوع الوجهة")} *
                  </label>
                  <div className="grid grid-cols-2 p-1 rounded-[8px] bg-[#edf2f8] h-[38px]">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdate("destinationType", "port");
                        onUpdate("destinationLocation", "");
                        onUpdate("destinationCodes", []);
                      }}
                      className={`rounded-[6px] text-[12px] font-bold transition-colors cursor-pointer ${
                        draft.destinationType === "port"
                          ? "bg-white text-[#061426] shadow-2xs"
                          : "text-[#4e5e75]"
                      }`}
                    >
                      {draft.freightMode === "air"
                        ? t("Airport", "مطار")
                        : draft.freightMode === "road"
                        ? t("Arrival hub / city", "مدينة / نقطة وصول")
                        : t("Seaport", "ميناء بحري")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdate("destinationType", "address");
                        onUpdate("destinationLocation", "");
                        onUpdate("destinationCodes", []);
                      }}
                      className={`rounded-[6px] text-[12px] font-bold transition-colors cursor-pointer ${
                        draft.destinationType === "address"
                          ? "bg-white text-[#061426] shadow-2xs"
                          : "text-[#4e5e75]"
                      }`}
                    >
                      {t("Final address", "عنوان نهائي")}
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 2: Origin Country + Dynamic Origin Seaports / Airports / Cities */}
              {(() => {
                const originCountryObj = ALL_WORLD_COUNTRIES.find(
                  (c) => c.code === draft.originCountry
                );
                const destCountryObj = ALL_WORLD_COUNTRIES.find(
                  (c) => c.code === draft.destinationCountry
                );
                const originLocType =
                  draft.freightMode === "air"
                    ? "airport"
                    : draft.freightMode === "road"
                    ? "city"
                    : "port";
                const destLocType =
                  draft.destinationType === "address" || draft.freightMode === "road"
                    ? "city"
                    : draft.freightMode === "air"
                    ? "airport"
                    : "port";

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Origin Block */}
                    <div className="space-y-2.5 p-3 rounded-[12px] bg-[#f8fafd] border border-[#e2e8f0]">
                      <div>
                        <label className="block text-[12px] font-bold text-[#061426] mb-1">
                          {t("Origin country", "دولة التحميل / المنشأ")} *
                        </label>
                        <select
                          value={draft.originCountry}
                          onChange={(e) => {
                            onUpdate("originCountry", e.target.value);
                            onUpdate("originLocation", "");
                            onUpdate("originCodes", []);
                          }}
                          className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-semibold text-[#061426]"
                        >
                          {ALL_WORLD_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {t(c.en, c.ar)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[12px] font-bold text-[#061426] mb-1">
                          {originLocType === "airport"
                            ? t("Origin airport(s)", "مطار / مطارات التحميل")
                            : originLocType === "city"
                            ? t("Origin city / pickup point", "مدينة / نقطة التحميل")
                            : t("Origin seaport(s)", "ميناء / موانئ التحميل")}{" "}
                          *
                        </label>
                        <PortAirportPicker
                          countryCode={draft.originCountry}
                          countryEnName={originCountryObj?.en}
                          locationType={originLocType}
                          value={draft.originLocation}
                          onChange={(val, codes) => {
                            onUpdate("originLocation", val);
                            if (codes) onUpdate("originCodes", codes);
                          }}
                          placeholder={
                            originLocType === "airport"
                              ? t("Search airports in selected country…", "ابحث في مطارات الدولة المختارة…")
                              : originLocType === "city"
                              ? t("Search city or type pickup address…", "ابحث عن مدينة أو اكتب عنوان التحميل…")
                              : t("Search seaports in selected country…", "ابحث في موانئ الدولة المختارة…")
                          }
                          hasError={hasError("originLocation")}
                          multiSelect={originLocType !== "city"}
                          maxSelections={3}
                        />
                      </div>
                    </div>

                    {/* Destination Block */}
                    <div className="space-y-2.5 p-3 rounded-[12px] bg-[#f8fafd] border border-[#e2e8f0]">
                      <div>
                        <label className="block text-[12px] font-bold text-[#061426] mb-1">
                          {t("Destination country", "دولة الوصول / الوجهة")} *
                        </label>
                        <select
                          value={draft.destinationCountry}
                          onChange={(e) => {
                            onUpdate("destinationCountry", e.target.value);
                            onUpdate("destinationLocation", "");
                            onUpdate("destinationCodes", []);
                          }}
                          className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-semibold text-[#061426]"
                        >
                          {ALL_WORLD_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {t(c.en, c.ar)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[12px] font-bold text-[#061426] mb-1">
                          {draft.destinationType === "address"
                            ? t("Final delivery address / city", "عنوان التسليم النهائي / المدينة")
                            : destLocType === "airport"
                            ? t("Destination airport(s)", "مطار / مطارات الوصول")
                            : destLocType === "city"
                            ? t("Destination city / hub", "مدينة / نقطة الوصول")
                            : t("Destination seaport(s)", "ميناء / موانئ الوصول")}{" "}
                          *
                        </label>
                        {draft.destinationType === "address" ? (
                          <input
                            type="text"
                            value={draft.destinationLocation}
                            onChange={(e) => {
                              onUpdate("destinationLocation", e.target.value);
                              onUpdate("destinationCodes", []);
                            }}
                            placeholder={t(
                              "Enter full delivery address, warehouse or city…",
                              "اكتب عنوان التسليم النهائي أو المخزن أو المدينة…"
                            )}
                            className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-semibold text-[#061426] placeholder:font-medium placeholder:text-[#64748b] focus:outline-none bg-white transition-colors ${
                              hasError("destinationLocation")
                                ? "border-rose-500 bg-rose-50/40"
                                : "border-[#c9d5e6] focus:border-[#0062e6]"
                            }`}
                          />
                        ) : (
                          <PortAirportPicker
                            countryCode={draft.destinationCountry}
                            countryEnName={destCountryObj?.en}
                            locationType={destLocType}
                            value={draft.destinationLocation}
                            onChange={(val, codes) => {
                              onUpdate("destinationLocation", val);
                              if (codes) onUpdate("destinationCodes", codes);
                            }}
                            placeholder={
                              destLocType === "airport"
                                ? t("Search airports in selected country…", "ابحث في مطارات الدولة المختارة…")
                                : destLocType === "city"
                                ? t("Search city / hub in selected country…", "ابحث عن المدينة / نقطة الوصول…")
                                : t("Search seaports in selected country…", "ابحث في موانئ الدولة المختارة…")
                            }
                            hasError={hasError("destinationLocation")}
                            multiSelect={destLocType !== "city"}
                            maxSelections={3}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Row 3: Dynamic Mode/Direction Incoterms + Live Explanation */}
              <div>
                <label className="block text-[12px] font-bold text-[#061426] mb-1.5">
                  {t("Supplier contract / Incoterm", "شرط التسليم (Incoterm)")} *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {allowedIncoterms.map((inc) => (
                    <button
                      key={inc}
                      type="button"
                      onClick={() => onUpdate("incoterm", inc)}
                      className={`h-[32px] px-3 rounded-[7px] text-[12px] font-bold border transition-colors cursor-pointer ${
                        draft.incoterm === inc
                          ? "border-[#0062e6] bg-[#e8f1ff] text-[#0050c4]"
                          : "border-[#d0d9e6] bg-white text-[#33445c] hover:bg-slate-50"
                      }`}
                    >
                      {inc}
                    </button>
                  ))}
                </div>
                {draft.incoterm && INCOTERM_HELP[draft.incoterm] && (
                  <p className="mt-1.5 text-[11.5px] font-medium text-[#4e5e75]">
                    <span className="font-bold text-[#1d4f91]">{draft.incoterm}:</span>{" "}
                    {isArabic
                      ? INCOTERM_HELP[draft.incoterm].ar
                      : INCOTERM_HELP[draft.incoterm].en}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ── CARD 3: CARGO, CONTAINERS & SPECIAL HANDLING ── */}
          {showFullEditableSections && (
            <div className="bg-white rounded-[16px] border border-[#dce4ef] p-[22px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] space-y-[16px]">
              <div className="flex items-center gap-3">
                <SectionBadge num={3} />
                <div>
                  <h3 className="text-[15.5px] font-bold text-[#061426]">
                    {t("Cargo & Equipment", "البضاعة والمعدات")}
                  </h3>
                  <p className="text-[12px] font-medium text-[#4e5e75]">
                    {t(
                      "Commodity, quantities, weight and special handling requirements",
                      "وصف البضاعة، الكميات، الوزن ومتطلبات المناولة الخاصة"
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_136px_168px] gap-3 sm:gap-4">
                <div className="min-w-0">
                  <label className="block text-[12px] font-bold text-[#061426] mb-1">
                    {t("Commodity description", "وصف البضاعة")} *
                  </label>
                  <input
                    type="text"
                    value={draft.commodity}
                    onChange={(e) => onUpdate("commodity", e.target.value)}
                    placeholder={t("e.g. Furniture components", "مثال: مكونات أثاث")}
                    className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-semibold text-[#061426] focus:outline-none ${
                      hasError("commodity")
                        ? "border-rose-500 bg-rose-50/40"
                        : "border-[#c9d5e6] focus:border-[#0062e6]"
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-bold text-[#061426] mb-1 whitespace-nowrap">
                    {t("HS Code", "رمز HS")}
                  </label>
                  <input
                    type="text"
                    value={draft.hsCode}
                    onChange={(e) => onUpdate("hsCode", e.target.value)}
                    placeholder="9403.60"
                    className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] focus:border-[#0062e6] focus:outline-none text-[13px] font-mono text-[#061426]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-bold text-[#061426] mb-1 whitespace-nowrap">
                    {t("Cargo Ready Date", "تاريخ الجاهزية")}
                  </label>
                  <input
                    type="date"
                    value={draft.cargoReadyDate}
                    onChange={(e) => onUpdate("cargoReadyDate", e.target.value)}
                    className="w-full h-[38px] px-2.5 rounded-[8px] border border-[#c9d5e6] focus:border-[#0062e6] focus:outline-none text-[13px] font-semibold text-[#061426]"
                  />
                </div>
              </div>

              {/* Sea FCL Container Rows */}
              {draft.freightMode === "sea" && draft.shipmentSubtype === "FCL" && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[12.5px] font-bold text-[#061426]">
                      {t("Containers", "الحاويات")} *
                    </span>
                    <button
                      type="button"
                      onClick={addContainerRow}
                      className="text-[12.5px] font-bold text-[#0050c4] hover:underline cursor-pointer"
                    >
                      + {t("Add container type", "إضافة نوع حاوية")}
                    </button>
                  </div>
                  {draft.containers.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-wrap items-center gap-3 p-3 rounded-[10px] bg-[#f8fafd] border border-[#dce4ef]"
                    >
                      <select
                        value={row.size}
                        onChange={(e) =>
                          updateContainerSize(
                            row.id,
                            e.target.value as ContainerSpecRow["size"]
                          )
                        }
                        className="h-[36px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-bold text-[#061426]"
                      >
                        {CONTAINER_SIZES.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateContainerQty(row.id, -1)}
                          className="w-[30px] h-[30px] rounded-[7px] border border-[#c9d5e6] bg-white font-bold text-[#061426] hover:bg-slate-50 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-8 text-center font-mono font-bold text-[13.5px] text-[#061426]">
                          {row.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateContainerQty(row.id, 1)}
                          className="w-[30px] h-[30px] rounded-[7px] border border-[#c9d5e6] bg-white font-bold text-[#061426] hover:bg-slate-50 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      {draft.containers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeContainerRow(row.id)}
                          className="ms-auto text-[12px] font-bold text-rose-600 hover:underline cursor-pointer"
                        >
                          {t("Remove", "حذف")}
                        </button>
                      )}
                    </div>
                  ))}
                  {/* FCL Extras: Requested Free Time + Overweight */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[12px] font-bold text-[#061426] mb-1">
                        {t("Requested free time (days, optional)", "أيام السماح المطلوبة (اختياري)")}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={draft.freeTimeDays}
                        onChange={(e) => onUpdate("freeTimeDays", e.target.value)}
                        placeholder="e.g. 14"
                        className="w-full h-[36px] px-3 rounded-[8px] border border-[#c9d5e6] text-[13px] font-mono text-[#061426]"
                      />
                    </div>
                    <label className="flex items-center justify-between gap-2 px-3 h-[36px] mt-auto rounded-[8px] border border-[#dce4ef] bg-[#f8fafd] cursor-pointer">
                      <span className="text-[12.5px] font-bold text-[#061426]">
                        {t("Overweight container cargo", "حمولة زائدة للكونتينر (Overweight)")}
                      </span>
                      <input
                        type="checkbox"
                        checked={draft.overweight}
                        onChange={(e) => onUpdate("overweight", e.target.checked)}
                        className="w-4 h-4 accent-[#0062e6]"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Road FTL Truck Type + Pickup / Delivery Dates */}
              {draft.freightMode === "road" && draft.shipmentSubtype === "FTL" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[12px] font-bold text-[#061426] mb-1">
                        {t("Truck type", "نوع الشاحنة")}
                      </label>
                      <select
                        value={draft.truckType}
                        onChange={(e) => onUpdate("truckType", e.target.value)}
                        className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-semibold text-[#061426]"
                      >
                        <option value="Curtainsider">Curtainsider</option>
                        <option value="Box truck">Box truck</option>
                        <option value="Flatbed">Flatbed</option>
                        <option value="Reefer truck">Reefer truck</option>
                        <option value="Lowbed">Lowbed (Oversized)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[12px] font-bold text-[#061426] mb-1">
                        {t("Gross weight (kg)", "الوزن الإجمالي (كجم)")}
                      </label>
                      <input
                        type="number"
                        value={draft.weightKg}
                        onChange={(e) => onUpdate("weightKg", e.target.value)}
                        placeholder="2100"
                        className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] text-[13px] font-mono text-[#061426]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[12px] font-bold text-[#061426] mb-1">
                        {t("Required pickup date (optional)", "تاريخ التحميل المطلوب (اختياري)")}
                      </label>
                      <input
                        type="date"
                        value={draft.pickupDate}
                        onChange={(e) => onUpdate("pickupDate", e.target.value)}
                        className="w-full h-[36px] px-3 rounded-[8px] border border-[#c9d5e6] text-[13px] font-semibold text-[#061426]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-bold text-[#061426] mb-1">
                        {t("Required delivery date (optional)", "تاريخ التسليم المطلوب (اختياري)")}
                      </label>
                      <input
                        type="date"
                        value={draft.deliveryDate}
                        onChange={(e) => onUpdate("deliveryDate", e.target.value)}
                        className="w-full h-[36px] px-3 rounded-[8px] border border-[#c9d5e6] text-[13px] font-semibold text-[#061426]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Air / LCL / LTL Weight, Dimensions → CBM, Packaging & Priority */}
              {(draft.freightMode === "air" ||
                draft.shipmentSubtype === "LCL" ||
                draft.shipmentSubtype === "LTL") && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[12px] font-bold text-[#061426] mb-1">
                        {t("Actual weight (kg)", "الوزن الفعلي (كجم)")} *
                      </label>
                      <input
                        type="number"
                        value={draft.weightKg}
                        onChange={(e) => onUpdate("weightKg", e.target.value)}
                        placeholder="320"
                        className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-mono text-[#061426] ${
                          hasError("weightKg")
                            ? "border-rose-500 bg-rose-50/40"
                            : "border-[#c9d5e6]"
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-bold text-[#061426] mb-1">
                        {t("Volume (CBM)", "الحجم (متر مكعب CBM)")}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={draft.volumeCbm}
                        onChange={(e) => onUpdate("volumeCbm", e.target.value)}
                        placeholder="0.96"
                        className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] text-[13px] font-mono text-[#061426]"
                      />
                    </div>
                    {draft.freightMode === "air" ? (
                      <div className="rounded-[10px] bg-[#eff6ff] border border-[#cde0fc] px-3 py-2 flex flex-col justify-center">
                        <span className="text-[11px] font-bold text-[#1d4f91]">
                          {t("Chargeable weight", "الوزن القابل للشحن")}
                        </span>
                        <span className="text-[15px] font-extrabold font-mono text-[#061426]">
                          {airChargeableKg ? `${airChargeableKg} kg` : "—"}
                        </span>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-[12px] font-bold text-[#061426] mb-1">
                          {t("Packaging type", "نوع التعبئة")}
                        </label>
                        <select
                          value={draft.packagingType}
                          onChange={(e) =>
                            onUpdate(
                              "packagingType",
                              e.target.value as NewRequestDraftState["packagingType"]
                            )
                          }
                          className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-semibold text-[#061426]"
                        >
                          <option value="">{t("Select…", "اختر…")}</option>
                          <option value="Pallets">{t("Pallets", "بالتات")}</option>
                          <option value="Cartons">{t("Cartons", "كراتين")}</option>
                          <option value="Crates">{t("Crates / Boxes", "صناديق خشبية")}</option>
                          <option value="Drums">{t("Drums", "براميل")}</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Dimensions L × W × H (auto-computes CBM & Air Chargeable Weight) */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 p-3 rounded-[10px] bg-[#f8fafd] border border-[#e2e8f0]">
                    <div>
                      <label className="block text-[11px] font-bold text-[#4e5e75] mb-1">
                        {t("Length (L)", "الطول")}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={draft.dimLength}
                        onChange={(e) => handleDimensionChange("dimLength", e.target.value)}
                        placeholder="120"
                        className="w-full h-[34px] px-2.5 rounded-[7px] border border-[#c9d5e6] bg-white text-[12.5px] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#4e5e75] mb-1">
                        {t("Width (W)", "العرض")}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={draft.dimWidth}
                        onChange={(e) => handleDimensionChange("dimWidth", e.target.value)}
                        placeholder="80"
                        className="w-full h-[34px] px-2.5 rounded-[7px] border border-[#c9d5e6] bg-white text-[12.5px] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#4e5e75] mb-1">
                        {t("Height (H)", "الارتفاع")}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={draft.dimHeight}
                        onChange={(e) => handleDimensionChange("dimHeight", e.target.value)}
                        placeholder="100"
                        className="w-full h-[34px] px-2.5 rounded-[7px] border border-[#c9d5e6] bg-white text-[12.5px] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#4e5e75] mb-1">
                        {t("Unit", "الوحدة")}
                      </label>
                      <select
                        value={draft.dimUnit}
                        onChange={(e) => handleDimensionChange("dimUnit", e.target.value)}
                        className="w-full h-[34px] px-2 rounded-[7px] border border-[#c9d5e6] bg-white text-[12.5px] font-bold"
                      >
                        <option value="cm">cm</option>
                        <option value="mm">mm</option>
                        <option value="m">m</option>
                      </select>
                    </div>
                    <label className="flex items-center justify-between gap-2 px-2.5 h-[34px] mt-auto rounded-[7px] border border-[#dce4ef] bg-white cursor-pointer">
                      <span className="text-[11.5px] font-bold text-[#061426]">
                        {t("Stackable", "قابل للرص")}
                      </span>
                      <input
                        type="checkbox"
                        checked={draft.stackable}
                        onChange={(e) => onUpdate("stackable", e.target.checked)}
                        className="w-3.5 h-3.5 accent-[#0062e6]"
                      />
                    </label>
                  </div>

                  {/* Air Priority selector */}
                  {draft.freightMode === "air" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-bold text-[#061426] mb-1">
                          {t("Air service priority", "أولوية الشحن الجوي")}
                        </label>
                        <select
                          value={draft.airPriority}
                          onChange={(e) =>
                            onUpdate(
                              "airPriority",
                              e.target.value as NewRequestDraftState["airPriority"]
                            )
                          }
                          className="w-full h-[36px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-semibold"
                        >
                          <option value="high">{t("High / Express", "سريع (Express)")}</option>
                          <option value="medium">{t("Medium / Standard", "قياسي (Standard)")}</option>
                          <option value="low">{t("Low / Deferred", "اقتصادي (Deferred)")}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[12px] font-bold text-[#061426] mb-1">
                          {t("Packaging type", "نوع التعبئة")}
                        </label>
                        <select
                          value={draft.packagingType}
                          onChange={(e) =>
                            onUpdate(
                              "packagingType",
                              e.target.value as NewRequestDraftState["packagingType"]
                            )
                          }
                          className="w-full h-[36px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-semibold"
                        >
                          <option value="">{t("Select…", "اختر…")}</option>
                          <option value="Pallets">{t("Pallets", "بالتات")}</option>
                          <option value="Cartons">{t("Cartons", "كراتين")}</option>
                          <option value="Crates">{t("Crates / Boxes", "صناديق")}</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Special Cargo: Dangerous + Refrigerated (Figma 1324:60281) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div className="rounded-[12px] border border-[#dce4ef] p-3 space-y-2">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-[13px] font-bold text-[#061426]">
                      {t("Dangerous goods (DG)", "بضائع خطرة (DG)")}
                    </span>
                    <input
                      type="checkbox"
                      checked={draft.isDangerous}
                      onChange={(e) => onUpdate("isDangerous", e.target.checked)}
                      className="w-4 h-4 accent-[#0062e6]"
                    />
                  </label>
                  {draft.isDangerous && (
                    <input
                      type="text"
                      value={draft.dgUnClass}
                      onChange={(e) => onUpdate("dgUnClass", e.target.value)}
                      placeholder={t("UN Number / IMO Class (e.g. UN 1993 · Class 3) *", "رقم UN / فئة الخطورة *")}
                      className={`w-full h-[34px] px-3 rounded-[7px] border text-[12.5px] ${
                        hasError("dgUnClass")
                          ? "border-rose-500 bg-rose-50/40"
                          : "border-[#c9d5e6]"
                      }`}
                    />
                  )}
                </div>

                <div className="rounded-[12px] border border-[#dce4ef] p-3 space-y-2">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-[13px] font-bold text-[#061426]">
                      {t("Refrigerated cargo", "بضاعة مبردة")}
                    </span>
                    <input
                      type="checkbox"
                      checked={draft.isRefrigerated}
                      onChange={(e) => onUpdate("isRefrigerated", e.target.checked)}
                      className="w-4 h-4 accent-[#0062e6]"
                    />
                  </label>
                  {draft.isRefrigerated && (
                    <input
                      type="text"
                      value={draft.temperatureC}
                      onChange={(e) => onUpdate("temperatureC", e.target.value)}
                      placeholder={t("Required temperature °C (e.g. +2°C to +8°C) *", "درجة الحرارة المطلوبة (°C) *")}
                      className={`w-full h-[34px] px-3 rounded-[7px] border text-[12.5px] ${
                        hasError("temperatureC")
                          ? "border-rose-500 bg-rose-50/40"
                          : "border-[#c9d5e6]"
                      }`}
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── CARD 4: SERVICE & TERMS ── */}
          {showFullEditableSections && (
            <div className="bg-white rounded-[16px] border border-[#dce4ef] p-[22px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] space-y-[14px]">
              <div className="flex items-center gap-3">
                <SectionBadge num={4} />
                <div>
                  <h3 className="text-[15.5px] font-bold text-[#061426]">
                    {t("Service & Terms", "الخدمة والشروط")}
                  </h3>
                  <p className="text-[12px] font-medium text-[#4e5e75]">
                    {t(
                      "Routing preference, payment terms and notes for Spider operations",
                      "تفضيل المسار وشروط الدفع والملاحظات لفريق العمليات"
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[12px] font-bold text-[#061426] mb-1">
                    {t("Routing preference", "تفضيل المسار")}
                  </label>
                  <select
                    value={draft.routingPreference}
                    onChange={(e) =>
                      onUpdate(
                        "routingPreference",
                        e.target.value as NewRequestDraftState["routingPreference"]
                      )
                    }
                    className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-semibold"
                  >
                    <option value="both">{t("Direct or Transit", "مباشر أو ترانزيت")}</option>
                    <option value="direct">{t("Direct only", "مباشر فقط")}</option>
                    <option value="transit">{t("Transit acceptable", "ترانزيت")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-bold text-[#061426] mb-1">
                    {t("Payment terms", "شروط الدفع")}
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={draft.paymentTerms}
                      onChange={(e) =>
                        onUpdate(
                          "paymentTerms",
                          e.target.value as NewRequestDraftState["paymentTerms"]
                        )
                      }
                      className="flex-1 h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-semibold"
                    >
                      <option value="cash">{t("Cash", "كاش")}</option>
                      <option value="credit">{t("Credit", "آجل")}</option>
                    </select>
                    {draft.paymentTerms === "credit" && (
                      <input
                        type="number"
                        min={7}
                        max={180}
                        value={draft.creditDays}
                        onChange={(e) => onUpdate("creditDays", e.target.value)}
                        title={t("Credit days", "أيام الأجل")}
                        placeholder="30d"
                        className="w-[74px] h-[38px] px-2.5 rounded-[8px] border border-[#c9d5e6] bg-white text-[12.5px] font-mono font-bold text-[#061426]"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-bold text-[#061426] mb-1">
                    {draft.freightMode === "air"
                      ? t("Air Waybill", "بوليصة الشحن الجوي")
                      : draft.freightMode === "road"
                      ? t("Road Waybill (CMR)", "بوليصة النقل البري")
                      : t("Bill of Lading", "بوليصة الشحن")}
                  </label>
                  {draft.freightMode === "sea" || !draft.freightMode ? (
                    <select
                      value={draft.blType}
                      onChange={(e) =>
                        onUpdate(
                          "blType",
                          e.target.value as NewRequestDraftState["blType"]
                        )
                      }
                      className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] font-semibold"
                    >
                      <option value="Original B/L">Original B/L</option>
                      <option value="Telex Release">Telex Release</option>
                      <option value="Sea Waybill">Sea Waybill</option>
                    </select>
                  ) : (
                    <div className="h-[38px] px-3 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafd] flex items-center text-[12.5px] font-semibold text-[#4e5e75]">
                      {draft.freightMode === "air"
                        ? t("Standard Air Waybill (AWB)", "بوليصة شحن جوي قياسية (AWB)")
                        : t("Standard Road Consignment Note", "مستند شحن بري (CMR)")}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-bold text-[#061426] mb-1">
                  {t("Notes (optional)", "ملاحظات إضافية (اختياري)")}
                </label>
                <textarea
                  rows={2}
                  value={draft.notes}
                  onChange={(e) => onUpdate("notes", e.target.value)}
                  placeholder={t(
                    "Any special instructions for carriers or free-time requirements...",
                    "أي تعليمات خاصة للناقلين أو متطلبات أيام السماح..."
                  )}
                  className="w-full px-3 py-2 rounded-[8px] border border-[#c9d5e6] focus:border-[#0062e6] focus:outline-none text-[13px]"
                />
              </div>
            </div>
          )}
        </div>

        {/* RIGHT STICKY SUMMARY PANEL (Desktop lg+) */}
        <NewRequestSummarySidebar
          draft={draft}
          completeness={completeness}
          isLimitReached={isLimitReached}
          onReviewAndSubmit={onReviewAndSubmit}
          onSaveDraft={onSaveDraft}
        />
      </div>

      {/* ── PINNED MOBILE / TABLET STICKY ACTION BAR (< lg) — Buttons NEVER disappear below viewport ── */}
      <div className="lg:hidden shrink-0 bg-white/95 border-t border-[#dce4ef] px-4 pt-2.5 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(6,21,41,0.08)] flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <span
            className={`text-[11.5px] font-bold truncate ${
              completeness.isComplete ? "text-[#13734d]" : "text-[#4e5e75]"
            }`}
          >
            {isArabic ? completeness.hintAr : completeness.hintEn}
          </span>
          <span className="text-[11.5px] font-extrabold font-mono text-[#061426] shrink-0">
            {completeness.percent}%
          </span>
        </div>
        <div className="h-[4px] w-full rounded-full bg-[#e2e8f0] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              completeness.isComplete ? "bg-[#13734d]" : "bg-[#0062e6]"
            }`}
            style={{ width: `${completeness.percent}%` }}
          />
        </div>
        <div className="flex items-center gap-2.5 pt-0.5">
          <button
            type="button"
            onClick={onSaveDraft}
            className="h-[42px] px-4 rounded-[8px] border-[1.5px] border-[#061529] bg-white active:bg-slate-100 text-[13.5px] font-bold text-[#061426] shrink-0 cursor-pointer"
          >
            {t("Save draft", "حفظ مسودة")}
          </button>
          <button
            type="button"
            disabled={isLimitReached}
            onClick={onReviewAndSubmit}
            className={`flex-1 h-[42px] px-4 rounded-[8px] text-[13.5px] font-bold transition-all ${
              isLimitReached
                ? "bg-[#e2e8f0] text-[#64748b] cursor-not-allowed"
                : completeness.isComplete
                ? "bg-[#f1a037] active:bg-[#e19127] text-[#061529] shadow-[0px_4px_12px_rgba(241,160,55,0.28)] cursor-pointer"
                : "bg-[#f5d5a7] text-[#8a6d43] cursor-pointer"
            }`}
          >
            {isLimitReached
              ? t("Monthly limit reached", "تم بلوغ الحد الشهري")
              : t("Review & submit", "مراجعة وإرسال")}
          </button>
        </div>
      </div>
    </div>
  );
}
