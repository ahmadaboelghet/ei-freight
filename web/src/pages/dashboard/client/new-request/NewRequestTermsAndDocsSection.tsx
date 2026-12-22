/**
 * @file src/pages/dashboard/client/new-request/NewRequestTermsAndDocsSection.tsx
 * @description Section 5 of the v2.0 Business Client Request Form:
 *              - Routing Preference (Air High/Medium locked to Direct; Low shows choices; hidden until Priority chosen)
 *              - Financial Terms (Bill of Lading Type for Sea ONLY, Payment Type Cash/Credit no default, Credit Days)
 *              - General Supporting Attachments (optional, multi-file PDF/JPG/JPEG/PNG/WEBP <= 10MB, preview/replace/remove)
 *              - Additional Notes (hidden for Air per Section 7)
 */

import React, { useRef, useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import {
  applyPaymentTermsChange,
  BillOfLadingOption,
  DraftFileItem,
  NewRequestDraftState,
  RoutingPreferenceOption,
  validateUploadFile,
} from "./newRequestFormLogic";

interface Props {
  draft: NewRequestDraftState;
  hasError: (field: string) => boolean;
  onReplaceDraft: (next: NewRequestDraftState) => void;
  onPatchDraft: (patch: Partial<NewRequestDraftState>) => void;
  onAddFile: (category: "general", file: File, item: DraftFileItem, replaceId?: string) => void;
  onRemoveFile: (category: "general", fileId: string) => void;
}

function SectionBadge({ num }: { num: number }) {
  return (
    <span className="w-[26px] h-[26px] rounded-full border-[1.5px] border-[#0062e6] text-[#0062e6] text-[12px] font-bold flex items-center justify-center shrink-0">
      {num}
    </span>
  );
}

export function NewRequestTermsAndDocsSection({
  draft,
  hasError,
  onReplaceDraft,
  onPatchDraft,
  onAddFile,
  onRemoveFile,
}: Props) {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceIdRef = useRef<string | undefined>(undefined);
  const [fileErrors, setFileErrors] = useState<string[]>([]);

  const isSea = draft.freightMode === "sea";
  const isAir = draft.freightMode === "air";
  const airAutoDirect =
    isAir && (draft.airPriority === "high" || draft.airPriority === "medium");
  const showRoutingChoices =
    !isAir || draft.airPriority === "low";

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const errors: string[] = [];
    const targetReplaceId = replaceIdRef.current;
    replaceIdRef.current = undefined;

    Array.from(fileList).forEach((file, idx) => {
      const check = validateUploadFile(file);
      if (!check.ok) {
        errors.push(t(check.errorEn, check.errorAr));
        return;
      }
      const item: DraftFileItem = {
        id:
          targetReplaceId && idx === 0
            ? targetReplaceId
            : `att-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        size: file.size,
        type: check.mime,
        category: "general",
        uploadedAt: new Date().toISOString(),
        status: "ready",
        available: true,
        visibility: "internal",
        previewUrl: URL.createObjectURL(file),
      };
      onAddFile("general", file, item, targetReplaceId && idx === 0 ? targetReplaceId : undefined);
    });
    setFileErrors(errors);
  };

  return (
    <div
      data-section-id="terms"
      className="bg-white rounded-[16px] border border-[#dce4ef] p-[22px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] space-y-[18px]"
    >
      <div className="flex items-center gap-3">
        <SectionBadge num={4} />
        <div>
          <h3 className="text-[15.5px] font-bold text-[#061426]">
            {t("Routing, Financial Terms & Attachments", "المسار والشروط المالية والمرفقات")}
          </h3>
          <p className="text-[12px] font-medium text-[#4e5e75]">
            {t(
              "Routing preference, payment terms, required documents, and notes.",
              "تفضيل المسار، شروط السداد، المستندات الداعمة والملاحظات."
            )}
          </p>
        </div>
      </div>

      {/* Routing Preference */}
      <div>
        <label className="block text-[12px] font-bold text-[#061426] mb-1.5">
          {t("Routing preference", "تفضيل المسار")}{" "}
          {(!isAir || draft.airPriority === "low") && (
            <span className="text-rose-500">*</span>
          )}
        </label>

        {isAir && !draft.airPriority ? (
          <p className="text-[12px] font-medium text-[#64748b] bg-[#f8fafd] border border-dashed border-[#cbd5e1] rounded-[8px] px-3 py-2">
            {t(
              "Select Air freight priority in Cargo details above to set routing preference.",
              "اختر أولوية الشحن الجوي في قسم البضاعة أعلاه لتحديد تفضيل المسار."
            )}
          </p>
        ) : airAutoDirect ? (
          <div className="rounded-[9px] bg-[#eef4ff] border border-[#c4d8f6] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-bold text-[#0b3ea8]">
              {t("Direct flight (automatic)", "رحلة مباشرة (تلقائي)")}
            </span>
            <span className="text-[11px] font-medium text-[#1d4f91]">
              {t(
                "High and Medium Air priority automatically require Direct routing.",
                "الأولوية العالية والمتوسطة في الشحن الجوي تتطلب مساراً مباشراً تلقائياً."
              )}
            </span>
          </div>
        ) : (
          showRoutingChoices && (
            <div
              className={`grid grid-cols-3 gap-2 sm:max-w-[440px] ${
                hasError("routingPreference") ? "p-1 rounded-[10px] ring-1 ring-rose-500" : ""
              }`}
            >
              {(
                [
                  { id: "direct", en: "Direct", ar: "مباشر" },
                  { id: "transit", en: "Transit", ar: "ترانزيت" },
                  { id: "both", en: "Both", ar: "كلاهما" },
                ] as Array<{ id: Exclude<RoutingPreferenceOption, "">; en: string; ar: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onPatchDraft({ routingPreference: opt.id })}
                  className={`h-[36px] rounded-[8px] border text-[12.5px] font-bold cursor-pointer transition-colors ${
                    draft.routingPreference === opt.id
                      ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                      : "border-[#cbd5e1] bg-white text-[#33445c] hover:border-[#94aac8]"
                  }`}
                >
                  {t(opt.en, opt.ar)}
                </button>
              ))}
            </div>
          )
        )}
      </div>

      {/* Financial Terms */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
        {/* Bill of Lading Type (Top-level Sea ONLY) */}
        {isSea && (
          <div>
            <label className="block text-[12px] font-bold text-[#061426] mb-1">
              {t("Bill of Lading Type", "نوع بوليصة الشحن")}{" "}
              <span className="text-rose-500">*</span>
            </label>
            <select
              value={draft.blType}
              onChange={(e) =>
                onPatchDraft({ blType: e.target.value as BillOfLadingOption })
              }
              className={`w-full h-[38px] px-3 rounded-[8px] border bg-white text-[13px] font-semibold focus:outline-none ${
                hasError("blType")
                  ? "border-rose-500 bg-rose-50/40"
                  : "border-[#c9d5e6] focus:border-[#0062e6]"
              }`}
            >
              <option value="">{t("Select B/L type…", "اختر نوع البوليصة…")}</option>
              <option value="original_bl">{t("Original B/L", "بوليصة أصلية (Original B/L)")}</option>
              <option value="sea_waybill">{t("Sea Waybill", "بوليصة بحرية (Sea Waybill)")}</option>
              <option value="telex_release">{t("Telex Release", "إفراج تلكس (Telex Release)")}</option>
            </select>
          </div>
        )}

        {/* Payment Type (All modes, no initial choice) */}
        <div>
          <label className="block text-[12px] font-bold text-[#061426] mb-1">
            {t("Payment type", "طريقة السداد")}{" "}
            <span className="text-rose-500">*</span>
          </label>
          <div
            className={`grid grid-cols-2 gap-2 ${
              hasError("paymentTerms") ? "p-1 rounded-[10px] ring-1 ring-rose-500" : ""
            }`}
          >
            <button
              type="button"
              onClick={() => onReplaceDraft(applyPaymentTermsChange(draft, "cash"))}
              className={`h-[38px] rounded-[8px] border text-[13px] font-bold cursor-pointer transition-colors ${
                draft.paymentTerms === "cash"
                  ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                  : "border-[#cbd5e1] bg-white text-[#33445c]"
              }`}
            >
              {t("Cash", "كاش")}
            </button>
            <button
              type="button"
              onClick={() => onReplaceDraft(applyPaymentTermsChange(draft, "credit"))}
              className={`h-[38px] rounded-[8px] border text-[13px] font-bold cursor-pointer transition-colors ${
                draft.paymentTerms === "credit"
                  ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                  : "border-[#cbd5e1] bg-white text-[#33445c]"
              }`}
            >
              {t("Credit", "آجل")}
            </button>
          </div>
        </div>

        {/* Credit Days (Credit only) */}
        {draft.paymentTerms === "credit" && (
          <div>
            <label className="block text-[12px] font-bold text-[#061426] mb-1">
              {t("Credit days", "مدة الائتمان (أيام)")}{" "}
              <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              dir="ltr"
              min={1}
              step={1}
              value={draft.creditDays}
              onChange={(e) => onPatchDraft({ creditDays: e.target.value })}
              placeholder="e.g. 30"
              className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-mono font-bold bg-white focus:outline-none ${
                hasError("creditDays")
                  ? "border-rose-500 bg-rose-50/40"
                  : "border-[#c9d5e6] focus:border-[#0062e6]"
              }`}
            />
            <p className="mt-1 text-[10.5px] font-medium text-[#64748b]">
              {t(
                "Period starts from receipt of the transport document.",
                "تبدأ المدة من تاريخ استلام مستند الشحن."
              )}
            </p>
          </div>
        )}
      </div>

      {/* General Attachments (optional, multi-file) */}
      <div className="rounded-[12px] bg-[#f8fafd] border border-[#dce4ef] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-[12.5px] font-bold text-[#061426]">
              {t("General attachments (optional)", "مرفقات عامة (اختياري)")}
            </h4>
            <p className="text-[11px] font-medium text-[#64748b]">
              {t(
                "Invoice, packing list, photos · PDF, JPG, JPEG, PNG, WEBP (max 10 MB per file). Internal visibility.",
                "فاتورة، قائمة تعبئة، صور · PDF, JPG, JPEG, PNG, WEBP (حد أقصى 10 ميجابايت). مرئية لفريق Spider فقط."
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              replaceIdRef.current = undefined;
              fileInputRef.current?.click();
            }}
            className="h-[34px] px-3 rounded-[8px] bg-white border border-[#cbd5e1] text-[12px] font-bold text-[#0050c4] hover:bg-[#f4f8ff] cursor-pointer"
          >
            + {t("Add files", "إضافة ملفات")}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={(e) => {
              handleFilesSelected(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {fileErrors.length > 0 && (
          <div className="space-y-1">
            {fileErrors.map((err, i) => (
              <p key={i} className="text-[11.5px] font-semibold text-rose-700">
                {err}
              </p>
            ))}
          </div>
        )}

        {draft.attachments.length > 0 && (
          <div className="space-y-1.5">
            {draft.attachments.map((file) => (
              <div
                key={file.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] bg-white border border-[#dce4ef] text-[12px]"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#061426] truncate">{file.name}</p>
                  <p className="text-[10.5px] text-[#64748b]">
                    {(file.size / 1024).toFixed(0)} KB
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  {file.previewUrl && (
                    <a
                      href={file.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0050c4] font-bold hover:underline"
                    >
                      {t("Preview", "معاينة")}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      replaceIdRef.current = file.id;
                      fileInputRef.current?.click();
                    }}
                    className="text-[#0050c4] font-bold hover:underline cursor-pointer"
                  >
                    {t("Replace", "استبدال")}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFile("general", file.id)}
                    className="text-rose-600 font-bold hover:underline cursor-pointer"
                  >
                    {t("Remove", "حذف")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Additional Requirements Notes (Hidden for Air per Section 7) */}
      {!isAir && (
        <div>
          <label className="block text-[12px] font-bold text-[#061426] mb-1">
            {t("Additional requirements / notes (optional)", "متطلبات أو ملاحظات إضافية (اختياري)")}
          </label>
          <textarea
            rows={2}
            value={draft.notes}
            onChange={(e) => onPatchDraft({ notes: e.target.value })}
            placeholder={t(
              "Any additional instructions for Spider operations…",
              "أي تعليمات إضافية لفريق Spider…"
            )}
            className="w-full px-3 py-2 rounded-[8px] border border-[#c9d5e6] bg-white text-[13px] focus:outline-none focus:border-[#0062e6]"
          />
        </div>
      )}
    </div>
  );
}
