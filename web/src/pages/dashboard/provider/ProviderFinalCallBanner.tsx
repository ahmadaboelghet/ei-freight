/**
 * @file src/pages/dashboard/provider/ProviderFinalCallBanner.tsx
 * @description Renders the Account Gate Banner, Final Call Closed Banner,
 *              or Active Final Call Live Countdown Banner in the Offer Composer.
 */

import React from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { UserStatus } from "../../../types/domain";
import { ProviderMatchedRfq } from "./types";
import { providerRfqAsset } from "./providerRfqAssets";

interface ProviderFinalCallBannerProps {
  rfq: ProviderMatchedRfq;
  userStatus?: UserStatus;
  isAccountLocked: boolean;
  isFinalCallClosed: boolean;
  isSelectedExecution: boolean;
  viewMode: "offers" | "composer";
  countdownText: string;
}

export function ProviderFinalCallBanner({
  rfq,
  userStatus,
  isAccountLocked,
  isFinalCallClosed,
  isSelectedExecution,
  viewMode,
  countdownText,
}: ProviderFinalCallBannerProps) {
  const { t } = useLanguage();

  if (isAccountLocked) {
    return (
      <div className="bg-[#fffbeb] border border-[#f59e0b]/45 rounded-[14px] px-[18px] py-[14px] flex items-start gap-3">
        <span className="text-amber-600 text-lg leading-none">⚠</span>
        <div>
          <p className="text-[14px] font-bold text-[#061426]">
            {t("Offers locked", "العروض مقفولة")}
          </p>
          <p className="text-[13px] font-medium text-[#4e5e75] mt-0.5">
            {userStatus === "suspended" || userStatus === "blocked"
              ? t(
                  "Your provider account is currently restricted. Submitting or editing quotes is disabled.",
                  "حساب مقدم الخدمة مقيد حاليًا. تقديم أو تعديل العروض معطل."
                )
              : t(
                  "Your account is pending verification. Submitting or editing quotes is disabled.",
                  "حسابك قيد المراجعة. تقديم أو تعديل العروض معطل مؤقتًا."
                )}
          </p>
        </div>
      </div>
    );
  }

  if (isFinalCallClosed && !isSelectedExecution) {
    return (
      <div className="bg-[#061529] rounded-[14px] px-[18px] sm:px-[20px] py-[16px] flex items-center justify-between gap-[14px] text-white">
        <div className="flex items-center gap-[12px] min-w-0">
          <img
            src={providerRfqAsset("icon-final-call.svg")}
            alt=""
            width={24}
            height={24}
            className="w-[24px] h-[24px] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-[14px] font-bold text-white">
              {t("Final call · Closed", "الجولة النهائية · مغلقة")}
            </p>
            <p className="text-[12.5px] font-medium text-[#94aac8] truncate">
              {rfq.finalCall?.bestOfferSummary
                ? t(
                    `Best commercial benchmark: ${rfq.finalCall.bestOfferSummary}`,
                    `أفضل معيار تجاري حالي: ${rfq.finalCall.bestOfferSummary}`
                  )
                : t(
                    "Pricing window has closed. Offers are now under commercial review.",
                    "تم إغلاق نافذة التسعير. العروض الآن قيد المراجعة التجارية."
                  )}
            </p>
          </div>
        </div>
        <span className="text-[18px] sm:text-[20px] font-bold text-white shrink-0">
          {t("Closed", "مغلق")}
        </span>
      </div>
    );
  }

  if (!isSelectedExecution && (viewMode === "composer" || rfq.finalCall?.active)) {
    return (
      <div className="bg-[#061529] rounded-[14px] px-[18px] sm:px-[20px] py-[16px] flex items-center gap-[14px] text-white">
        <img
          src={providerRfqAsset("icon-final-call.svg")}
          alt=""
          width={24}
          height={24}
          className="w-[24px] h-[24px] shrink-0"
        />
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-bold leading-[22px] text-white">
            {rfq.finalCallLockLabel ||
              t(
                "Final Call — pricing locks 27 Oct, 18:00",
                "الجولة النهائية — يُغلق التسعير 27 أكتوبر، 18:00"
              )}
          </p>
          <p className="text-[13px] font-medium leading-[18px] text-[#94aac8] mt-0.5">
            {rfq.finalCall?.bestOfferSummary
              ? t(
                  `Best current benchmark: ${rfq.finalCall.bestOfferSummary}`,
                  `أفضل معيار تجاري حالي: ${rfq.finalCall.bestOfferSummary}`
                )
              : rfq.finalCall?.note ||
                t(
                  "You can revise or withdraw until the Final Call closes.",
                  "يمكنك التعديل أو السحب حتى انتهاء الجولة النهائية."
                )}
          </p>
        </div>
        <div className="flex flex-col items-end shrink-0 whitespace-nowrap">
          <span
            className="font-mono font-semibold text-[22px] sm:text-[26px] leading-[30px] text-white"
            dir="ltr"
          >
            {countdownText}
          </span>
          <span className="text-[12px] font-semibold leading-[16px] text-[#94aac8]">
            {t("left", "متبقٍ")}
          </span>
        </div>
      </div>
    );
  }

  return null;
}
