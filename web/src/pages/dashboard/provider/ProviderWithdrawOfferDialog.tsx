/**
 * @file src/pages/dashboard/provider/ProviderWithdrawOfferDialog.tsx
 * @description Withdraw Quotation Confirmation Dialog (Figma 1393:16286).
 */

import React from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useBodyScrollLock } from "../../../hooks/useBodyScrollLock";

interface ProviderWithdrawOfferDialogProps {
  rfqId: string;
  offerIndex: number;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ProviderWithdrawOfferDialog({
  rfqId,
  offerIndex,
  onCancel,
  onConfirm,
}: ProviderWithdrawOfferDialogProps) {
  const { t, isArabic } = useLanguage();
  useBodyScrollLock(true);

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#061529]/55 backdrop-blur-xs flex items-center justify-center p-4"
      dir={isArabic ? "rtl" : "ltr"}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-[440px] bg-white rounded-[20px] p-6 sm:p-7 shadow-[0_28px_64px_rgba(6,20,38,0.35)] border border-[#d0d9e6] flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-[19px] font-extrabold text-[#061426]">
          {t("Withdraw this quotation?", "سحب هذا العرض؟")}
        </h3>
        <p className="text-[13.5px] font-medium text-[#4e5e75] leading-[20px]">
          {t(
            `Offer #${offerIndex} will be withdrawn from ${rfqId} and no longer considered. Your other offers are not affected.`,
            `سيتم سحب العرض #${offerIndex} من الطلب ${rfqId} ولن يُؤخذ في الاعتبار. لن تتأثر عروضك الأخرى.`
          )}
        </p>
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13.5px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
          >
            {t("Keep offer", "الإبقاء على العرض")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#b42318] text-[13.5px] font-bold text-[#b42318] hover:bg-rose-50 cursor-pointer"
          >
            {t("Withdraw offer", "سحب العرض")}
          </button>
        </div>
      </div>
    </div>
  );
}
