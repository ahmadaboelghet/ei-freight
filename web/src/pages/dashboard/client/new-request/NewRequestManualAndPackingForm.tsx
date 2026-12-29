/**
 * @file src/pages/dashboard/client/new-request/NewRequestManualAndPackingForm.tsx
 * @description Progressive-disclosure Business Client Request Form (v2.0 spec + GEMINI.md):
 *              - Step 1: Operation Type -> Freight Mode (Sea / Air / Road) -> Subtype (FCL/LCL or FTL/LTL)
 *              - Step 2: Company Location, Physical Destination & Incoterm + Point/Departure
 *              - Steps 3 & 4 (revealed together once destinationType && incoterm exist):
 *                Cargo Specifications & Conditions + Routing, Financial Terms & Attachments
 *              - Clickable Incomplete/Invalid Fields Helper banner jumping smoothly to any section
 */

import React, { useEffect, useRef, useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import {
  applyModeChange,
  applyOperationTypeChange,
  applySubtypeChange,
  CompletenessResult,
  DraftFileItem,
  isRouteReadyForCargoDisclosure,
  newRequestAsset,
  NewRequestDraftState,
  ShipmentSubtype,
  ValidationIssue,
  ValidationSection,
} from "./newRequestPopup.types";
import { NewRequestSummarySidebar } from "./NewRequestSummarySidebar";
import { NewRequestRouteIncotermSection } from "./NewRequestRouteIncotermSection";
import { NewRequestCargoSection } from "./NewRequestCargoSection";
import { NewRequestTermsAndDocsSection } from "./NewRequestTermsAndDocsSection";

interface Props {
  mode: "manual" | "packing_list";
  companyName: string;
  draft: NewRequestDraftState;
  completeness: CompletenessResult;
  validationErrors: ValidationIssue[];
  showValidationErrors: boolean;
  focusSection: ValidationSection | null;
  onFocusSectionHandled: () => void;
  isLimitReached?: boolean;
  monthlyLimit?: number;
  onReplaceDraft: (next: NewRequestDraftState) => void;
  onPatchDraft: (patch: Partial<NewRequestDraftState>) => void;
  onAddFile: (
    category: "general" | "msds",
    file: File,
    item: DraftFileItem,
    replaceId?: string
  ) => void;
  onRemoveFile: (category: "general" | "msds", fileId: string) => void;
  onAddContainerPhoto: (
    rowId: string,
    file: File,
    item: DraftFileItem,
    replaceId?: string
  ) => void;
  onRemoveContainerPhoto: (rowId: string, fileId: string) => void;
  onBack: () => void;
  onSwitchToPackingList: () => void;
  onSwitchToManual: () => void;
  onSwitchToPrevious: () => void;
  onReplacePackingFile: (file: File) => void;
  onCloseAttempt: () => void;
  onReviewAndSubmit: () => void;
  onSaveDraft: () => void;
}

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
  validationErrors,
  showValidationErrors,
  focusSection,
  onFocusSectionHandled,
  isLimitReached = false,
  monthlyLimit = 2,
  onReplaceDraft,
  onPatchDraft,
  onAddFile,
  onRemoveFile,
  onAddContainerPhoto,
  onRemoveContainerPhoto,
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
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [expandPackingDetails, setExpandPackingDetails] = useState(
    () => mode === "packing_list" && !draft.packingListExtracted
  );

  useEffect(() => {
    if (mode === "packing_list" && !draft.packingListExtracted) {
      setExpandPackingDetails(true);
    }
  }, [mode, draft.packingListExtracted]);

  const scrollToSection = (section: ValidationSection) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const el = container.querySelector(`[data-section-id="${section}"]`);
    if (el && "scrollIntoView" in el) {
      (el as HTMLElement).scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  useEffect(() => {
    if (focusSection) {
      const timer = window.setTimeout(() => {
        scrollToSection(focusSection);
        onFocusSectionHandled();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [focusSection, onFocusSectionHandled]);

  const isPackingMode = mode === "packing_list";
  const needsSubtype = draft.freightMode === "sea" || draft.freightMode === "road";
  const step1Complete =
    Boolean(draft.operationType) &&
    Boolean(draft.freightMode) &&
    (!needsSubtype || Boolean(draft.shipmentSubtype));

  const showRouteSection = step1Complete && (!isPackingMode || expandPackingDetails);
  const showCargoAndTerms =
    showRouteSection && isRouteReadyForCargoDisclosure(draft);

  const errorFieldSet = new Set(validationErrors.map((e) => e.field));
  const hasError = (field: string) =>
    showValidationErrors && errorFieldSet.has(field);

  return (
    <div className="w-full max-w-[1180px] h-[100dvh] sm:h-[min(880px,92dvh)] rounded-none sm:rounded-[20px] overflow-hidden bg-[#f4f7fb] shadow-[0px_24px_64px_rgba(6,21,41,0.34)] border-0 sm:border border-white/80 flex flex-col">
      {/* ── TOP HEADER ── */}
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
                  `Spider Business Client Request · ${companyName}`,
                  `طلب شحن تجاري (Spider) · ${companyName}`
                )}
          </p>
        </div>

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
              <img
                src={newRequestAsset("icon-request-edit.svg")}
                alt=""
                width={14}
                height={14}
                className="w-[14px] h-[14px] invert-[0.3]"
              />
              <span>{t("Fill in manually", "إدخال يدوي")}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSwitchToPackingList}
              className="h-[34px] px-3 rounded-[8px] text-[13px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <img
                src={newRequestAsset("icon-upload1.svg")}
                alt=""
                width={14}
                height={14}
                className="w-[14px] h-[14px]"
              />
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
          <img
            src={newRequestAsset("icon-x.svg")}
            alt=""
            width={16}
            height={16}
            className="w-[16px] h-[16px]"
          />
        </button>
      </div>

      {/* ── BODY: SCROLLABLE FORM + STICKY SUMMARY SIDEBAR ── */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <div
          ref={scrollContainerRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain spider-scroll p-4 sm:p-[24px] pb-10 space-y-[18px]"
        >
          {isLimitReached && (
            <div className="rounded-[12px] bg-[#fffbeb] border border-[#f5d08b] px-4 py-3 text-[13px] font-semibold text-[#8a5a00]">
              {t(
                `Monthly limit reached (${monthlyLimit}/${monthlyLimit} non-converted requests). You can still save this request as a draft.`,
                `تم بلوغ الحد الشهري (${monthlyLimit}/${monthlyLimit} طلبات غير محوّلة). يمكنك حفظ الطلب كمسودة.`
              )}
            </div>
          )}

          {/* Incomplete / Invalid Fields Helper Banner */}
          {showValidationErrors && validationErrors.length > 0 && (
            <div className="rounded-[12px] bg-[#fef2f2] border border-[#fecaca] px-4 py-3 space-y-2">
              <p className="text-[13px] font-bold text-[#b42318]">
                {t(
                  `Please fix ${validationErrors.length} required field(s) before reviewing:`,
                  `يرجى استكمال ${validationErrors.length} حقول مطلوبة قبل المراجعة:`
                )}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {validationErrors.slice(0, 6).map((issue, idx) => (
                  <button
                    key={`${issue.field}-${idx}`}
                    type="button"
                    onClick={() => scrollToSection(issue.section)}
                    className="px-2.5 py-1 rounded-[7px] bg-white border border-rose-200 hover:bg-rose-50 text-[11.5px] font-semibold text-[#b42318] cursor-pointer text-start"
                  >
                    {isArabic ? issue.messageAr : issue.messageEn}
                  </button>
                ))}
                {validationErrors.length > 6 && (
                  <span className="px-2 py-1 text-[11.5px] font-semibold text-[#b42318]">
                    {t(
                      `+${validationErrors.length - 6} more`,
                      `+${validationErrors.length - 6} أخرى`
                    )}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Packing List Extracted Card */}
          {isPackingMode && (
            <div className="bg-white rounded-[16px] border border-[#dce4ef] p-[22px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] space-y-4">
              <div>
                <h3 className="text-[16px] font-bold text-[#061426]">
                  {t("Read from your packing list", "تمت القراءة من قائمة التعبئة")}
                </h3>
                <p className="text-[12.5px] font-medium text-[#4e5e75]">
                  {t(
                    "Verify extracted details and complete the required shipment fields below.",
                    "راجع البيانات المستخرجة واستكمل الحقول المطلوبة أدناه."
                  )}
                </p>
              </div>
              <input
                ref={replaceInputRef}
                type="file"
                accept=".pdf,.xlsx,.xls,.csv,.txt,.json,.png,.jpg,.jpeg,.webp"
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
                      {draft.packingListFileName || "Packing_List"}
                    </p>
                    <p className="text-[12px] font-semibold text-[#13734d]">
                      {draft.packingListExtracted
                        ? t(
                            `Extracted: ${draft.packingListExtractedFields.join(", ") || "cargo details"}`,
                            `المستخرج: ${draft.packingListExtractedFields.join("، ") || "تفاصيل البضاعة"}`
                          )
                        : t(
                            "File attached — complete shipment details below.",
                            "تم إرفاق الملف — استكمل تفاصيل الشحنة أدناه."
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
              <div className="flex flex-wrap items-center gap-5 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setExpandPackingDetails((v) => !v)}
                  className="text-[13px] font-bold text-[#0050c4] hover:underline cursor-pointer"
                >
                  {expandPackingDetails
                    ? t("Hide details", "إخفاء التفاصيل")
                    : t("Edit details", "تعديل التفاصيل")}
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

          {/* ── CARD 1: OPERATION → MODE (Sea/Air/Road) → SUBTYPE (FCL/LCL or FTL/LTL) ── */}
          <div
            data-section-id="shipment"
            className="bg-white rounded-[16px] border border-[#dce4ef] p-[22px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] space-y-[18px]"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <SectionBadge num={1} />
                <div>
                  <h3 className="text-[15.5px] font-bold text-[#061426] leading-tight">
                    {t("Shipment", "الشحنة")}
                  </h3>
                  <p className="text-[12px] font-medium text-[#4e5e75]">
                    {t(
                      "Choose direction, mode, and shipment type before route details.",
                      "اختر اتجاه الشحنة والوسيلة ونوع الشحنة قبل بيانات المسار."
                    )}
                  </p>
                </div>
              </div>

              <div className="sm:w-[250px]">
                <label className="block text-[12px] font-bold text-[#061426] mb-1">
                  {t("Your shipment code (optional)", "كود الشحنة الخاص بك (اختياري)")}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.shipmentCode}
                  onChange={(e) => onPatchDraft({ shipmentCode: e.target.value })}
                  placeholder="e.g. ATL-2026-118"
                  className="w-full h-[38px] px-3 rounded-[8px] border border-[#c9d5e6] focus:border-[#0062e6] focus:outline-none text-[13px] font-semibold text-[#061426]"
                />
              </div>
            </div>

            {/* Operation Type */}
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
                    subEn: "Goods coming into your country",
                    subAr: "بضائع قادمة إلى بلدك",
                    icon: newRequestAsset("icon-arrow-down-left.svg"),
                    tileBg:
                      draft.operationType === "import" ? "bg-[#0e4282]" : "bg-[#8aa5c9]",
                  },
                  {
                    id: "export" as const,
                    titleEn: "Export",
                    titleAr: "تصدير",
                    subEn: "Goods going out of your country",
                    subAr: "بضائع صادرة من بلدك",
                    icon: newRequestAsset("icon-arrow-up-right.svg"),
                    tileBg:
                      draft.operationType === "export" ? "bg-[#5b52e8]" : "bg-[#9b96f2]",
                  },
                ].map((opt) => {
                  const selected = draft.operationType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onReplaceDraft(applyOperationTypeChange(draft, opt.id))}
                      className={`p-[14px] rounded-[12px] border-[1.5px] flex items-center gap-3 text-start transition-all cursor-pointer ${
                        selected
                          ? "border-[#0062e6] bg-[#f4f8ff] shadow-[0px_4px_12px_rgba(0,98,230,0.1)]"
                          : hasError("operationType")
                          ? "border-rose-400 bg-rose-50/20"
                          : "border-[#dce4ef] bg-white hover:border-[#94aac8]"
                      }`}
                    >
                      <span
                        className={`w-[42px] h-[42px] rounded-[10px] ${opt.tileBg} flex items-center justify-center shrink-0 transition-colors`}
                      >
                        <img
                          src={opt.icon}
                          alt=""
                          width={18}
                          height={18}
                          className="w-[18px] h-[18px]"
                        />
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

            {/* Freight Mode (Sea / Air / Road ONLY per GEMINI.md) */}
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
                        onClick={() => onReplaceDraft(applyModeChange(draft, m.id))}
                        className={`p-[12px] rounded-[12px] border-[1.5px] flex items-center justify-between gap-2 text-start transition-all cursor-pointer ${
                          selected
                            ? "border-[#0062e6] bg-[#f4f8ff]"
                            : hasError("freightMode")
                            ? "border-rose-400 bg-rose-50/20"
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

            {/* Subtype: Sea (FCL / LCL) or Road (FTL / LTL) IMMEDIATELY BEFORE Route! */}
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
                        onClick={() => onReplaceDraft(applySubtypeChange(draft, st.id))}
                        className={`p-[14px] rounded-[12px] border-[1.5px] flex items-center justify-between gap-3 text-start transition-all cursor-pointer ${
                          selected
                            ? "border-[#0062e6] bg-[#f4f8ff]"
                            : hasError("shipmentSubtype")
                            ? "border-rose-400 bg-rose-50/20"
                            : "border-[#dce4ef] bg-white hover:border-[#94aac8]"
                        }`}
                      >
                        <div>
                          <p className="text-[14px] font-bold text-[#061426]">{st.title}</p>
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

          {/* Progressive Disclosure Hint 1 */}
          {!step1Complete && (
            <div className="rounded-[12px] border border-dashed border-[#cbd5e1] bg-white/70 px-4 py-3.5 flex items-center gap-2.5 text-[13px] font-medium text-[#4e5e75]">
              <img
                src={newRequestAsset("icon-lock.svg")}
                alt=""
                width={16}
                height={16}
                className="w-[16px] h-[16px] shrink-0"
              />
              <span>
                {!draft.operationType
                  ? t(
                      "Choose Import or Export to continue.",
                      "اختر استيراد أو تصدير للمتابعة."
                    )
                  : !draft.freightMode
                  ? t(
                      "Choose a freight mode (Sea, Air, or Road) to continue.",
                      "اختر وسيلة الشحن (بحري أو جوي أو بري) للمتابعة."
                    )
                  : t(
                      "Choose the shipment type before entering route and Incoterm details.",
                      "اختر نوع الشحنة أولاً قبل إدخال المسار وشرط التسليم."
                    )}
              </span>
            </div>
          )}

          {/* ── CARD 2: COMPANY LOCATION, DESTINATION & INCOTERM ── */}
          {showRouteSection && (
            <NewRequestRouteIncotermSection
              draft={draft}
              hasError={hasError}
              onReplaceDraft={onReplaceDraft}
              onPatchDraft={onPatchDraft}
            />
          )}

          {/* Progressive Disclosure Hint 2 (Cargo reveals once destinationType && incoterm exist) */}
          {showRouteSection && !showCargoAndTerms && (
            <div className="rounded-[12px] border border-dashed border-[#cbd5e1] bg-white/70 px-4 py-3.5 flex items-center gap-2.5 text-[13px] font-medium text-[#4e5e75]">
              <img
                src={newRequestAsset("icon-lock.svg")}
                alt=""
                width={16}
                height={16}
                className="w-[16px] h-[16px] shrink-0"
              />
              <span>
                {t(
                  "Cargo specifications, routing, financial terms, and attachments appear once destination type and Incoterm are selected.",
                  "تظهر تفاصيل البضاعة والمسار والشروط المالية والمرفقات بعد اختيار نوع الوجهة وشرط التسليم (Incoterm)."
                )}
              </span>
            </div>
          )}

          {/* ── CARDS 3 & 4: CARGO + ROUTING, FINANCIAL TERMS & ATTACHMENTS ── */}
          {showCargoAndTerms && (
            <>
              <NewRequestCargoSection
                draft={draft}
                hasError={hasError}
                onReplaceDraft={onReplaceDraft}
                onPatchDraft={onPatchDraft}
                onAddFile={(cat, file, item, repId) =>
                  onAddFile(cat, file, item, repId)
                }
                onRemoveFile={(cat, id) => onRemoveFile(cat, id)}
                onAddContainerPhoto={onAddContainerPhoto}
                onRemoveContainerPhoto={onRemoveContainerPhoto}
              />
              <NewRequestTermsAndDocsSection
                draft={draft}
                hasError={hasError}
                onReplaceDraft={onReplaceDraft}
                onPatchDraft={onPatchDraft}
                onAddFile={(cat, file, item, repId) =>
                  onAddFile(cat, file, item, repId)
                }
                onRemoveFile={(cat, id) => onRemoveFile(cat, id)}
              />
            </>
          )}
        </div>

        {/* Sticky Desktop Summary Sidebar */}
        <NewRequestSummarySidebar
          draft={draft}
          completeness={completeness}
          isLimitReached={isLimitReached}
          onReviewAndSubmit={onReviewAndSubmit}
          onSaveDraft={onSaveDraft}
        />
      </div>

      {/* ── PINNED MOBILE / TABLET STICKY ACTION BAR ── */}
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
            disabled={isLimitReached || !completeness.isComplete}
            onClick={onReviewAndSubmit}
            className={`flex-1 h-[42px] px-4 rounded-[8px] text-[13.5px] font-bold transition-all ${
              isLimitReached || !completeness.isComplete
                ? "bg-[#e2e8f0] text-[#64748b] cursor-not-allowed"
                : "bg-[#f1a037] active:bg-[#e19127] text-[#061529] shadow-[0px_4px_12px_rgba(241,160,55,0.28)] cursor-pointer"
            }`}
          >
            {isLimitReached
              ? t("Monthly limit reached", "تم بلوغ الحد الشهري")
              : t("Review request", "مراجعة الطلب")}
          </button>
        </div>
      </div>
    </div>
  );
}
