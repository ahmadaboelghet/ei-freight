/**
 * @file src/pages/dashboard/client/new-request/NewRequestConfirmOverlays.tsx
 * @description Exact Figma Confirmation & Exit-Guard Dialogs:
 *              - Overlay · Confirm submit (1306:60570 EN / 1309:64205 AR)
 *              - Overlay · Discard request (1306:60588 EN / 1309:64245 AR)
 */

import React from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { SpiderButtonSpinner } from "../shared/ClientSystemStates";

export function ConfirmSubmitOverlay({
  isSubmitting,
  onBackToEdit,
  onConfirm,
}: {
  isSubmitting: boolean;
  onBackToEdit: () => void;
  onConfirm: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[1000] bg-[#051426]/55 backdrop-blur-[4px] flex items-center justify-center p-4 overscroll-contain"
    >
      <div className="w-full max-w-[480px] rounded-[18px] bg-white p-[24px] shadow-[0px_24px_64px_rgba(6,21,41,0.28)] flex flex-col gap-[12px]">
        <h3 className="text-[16px] font-bold leading-[24px] text-[#061426]">
          {t("Submit this request?", "هل تريد إرسال هذا الطلب؟")}
        </h3>
        <p className="text-[14px] font-medium leading-[22px] text-[#182436]">
          {t(
            "Our team will review it and start collecting offers. You can follow it in My orders.",
            "سيقوم فريقنا بمراجعته والبدء في جمع العروض. يمكنك متابعته في طلباتي."
          )}
        </p>
        <div className="flex items-center justify-end gap-[12px] pt-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onBackToEdit}
            className={`h-[40px] px-[20px] rounded-[8px] text-[14px] font-bold transition-colors ${
              isSubmitting
                ? "bg-[#f2f5fa] border-[1.5px] border-[#d0d9e6] text-[#4e5e75] cursor-not-allowed"
                : "bg-[#0062e6] hover:bg-[#0052c2] text-white cursor-pointer"
            }`}
          >
            {t("Back to edit", "العودة للتعديل")}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="h-[40px] px-[24px] rounded-[8px] bg-[#f1a037] hover:bg-[#e19127] text-[14px] font-bold text-[#061529] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isSubmitting && <SpiderButtonSpinner />}
            <span>
              {isSubmitting
                ? t("Submitting…", "جاري الإرسال…")
                : t("Confirm", "تأكيد الإرسال")}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function DiscardRequestOverlay({
  onSaveAsDraft,
  onKeepEditing,
  onDiscard,
}: {
  onSaveAsDraft: () => void;
  onKeepEditing: () => void;
  onDiscard: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[1000] bg-[#051426]/55 backdrop-blur-[4px] flex items-center justify-center p-4 overscroll-contain"
    >
      <div className="w-full max-w-[480px] rounded-[18px] bg-white p-[24px] shadow-[0px_24px_64px_rgba(6,21,41,0.28)] flex flex-col gap-[12px]">
        <h3 className="text-[16px] font-bold leading-[24px] text-[#061426]">
          {t("Discard this request?", "تجاهل هذا الطلب؟")}
        </h3>
        <p className="text-[14px] font-medium leading-[22px] text-[#182436]">
          {t(
            "The information you entered will not be saved.",
            "لن يتم حفظ البيانات التي قمت بإدخالها."
          )}
        </p>
        <div className="flex flex-wrap items-center gap-[10px] pt-2">
          <button
            type="button"
            onClick={onSaveAsDraft}
            className="h-[40px] px-[14px] rounded-[8px] text-[14px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 transition-colors cursor-pointer"
          >
            {t("Save as draft", "حفظ كمسودة")}
          </button>
          <div className="flex-1" />
          <button
            type="button"
            onClick={onKeepEditing}
            className="h-[40px] px-[18px] rounded-[8px] border-[1.5px] border-[#061529] bg-white hover:bg-slate-50 text-[14px] font-bold text-[#061426] transition-colors cursor-pointer"
          >
            {t("Keep editing", "متابعة التعديل")}
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="h-[40px] px-[18px] rounded-[8px] border-[1.5px] border-[#b42318] bg-white hover:bg-rose-50 text-[14px] font-bold text-[#b42318] transition-colors cursor-pointer"
          >
            {t("Discard request", "تجاهل الطلب")}
          </button>
        </div>
      </div>
    </div>
  );
}
