/**
 * @file src/pages/dashboard/client/home/ClientHomeStateOverlays.tsx
 * @description Exact Figma Client Home State Components (Section 1131:113352 EN + AR):
 *              - Warning Banner: Monthly limit reached (1131:114269 / 1143:5936)
 *              - Info Banner: Quotation access pending / Pending approval (1131:115881 / 1143:8312)
 *              - Empty State Card: No requests yet (1131:115069 / 1143:7721)
 *              - Floating Dark Glass Toast: Draft saved (1131:117502) & Request submitted (1306:60606)
 */

import React from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { clientHomeAsset } from "./clientHome.types";

export type ClientHomeToastKind = "draft_saved" | "request_submitted";

export function ClientHomeStatusBanner({
  variant,
}: {
  variant: "limit_reached" | "pending_approval";
}) {
  const { t } = useLanguage();
  const isWarning = variant === "limit_reached";

  return (
    <div
      role="status"
      className="w-full rounded-[14px] px-[18px] py-[14px] backdrop-blur-[12px] border border-white/95 shadow-[1px_2px_4px_rgba(10,31,61,0.05),3px_10px_24px_rgba(10,31,61,0.08)] flex items-start gap-[12px]"
      style={{
        backgroundImage: isWarning
          ? "linear-gradient(90deg, rgba(255,250,235,0.88) 0%, rgba(255,255,255,0.82) 100%)"
          : "linear-gradient(90deg, rgba(238,245,255,0.88) 0%, rgba(255,255,255,0.82) 100%)",
      }}
    >
      <img
        src={clientHomeAsset(
          isWarning ? "state-warning-icon.svg" : "state-info-icon.svg"
        )}
        alt=""
        width={20}
        height={20}
        className="w-[20px] h-[20px] shrink-0 mt-[1px]"
      />
      <div className="flex-1 min-w-0 flex flex-col gap-[2px]">
        <p
          className={`text-[14px] font-bold leading-[22px] ${
            isWarning ? "text-[#8a5a00]" : "text-[#1d4f91]"
          }`}
        >
          {isWarning
            ? t("Monthly limit reached", "تم الوصول إلى الحد الشهري")
            : t("Pending approval", "بانتظار الموافقة")}
        </p>
        <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
          {isWarning
            ? t(
                "You've reached the monthly non-converted request limit. It resets next month or when you proceed with an offer.",
                "لقد وصلت إلى الحد الشهري للطلبات غير المحوّلة. يُعاد ضبطه الشهر القادم أو عند المتابعة بأحد العروض."
              )
            : t(
                "You can create freight requests and view received offers now. Selecting an offer unlocks once your company documents are complete.",
                "يمكنك إنشاء طلبات الشحن واستعراض العروض المستلمة الآن. يتم تفعيل اختيار العرض فور استكمال مستندات الشركة."
              )}
        </p>
      </div>
    </div>
  );
}

export function ClientHomeEmptyStateCard({
  onNewRequest,
  isFilteredEmpty = false,
  onResetFilter,
}: {
  onNewRequest: () => void;
  isFilteredEmpty?: boolean;
  onResetFilter?: () => void;
}) {
  const { t } = useLanguage();

  return (
    <div
      className="w-full rounded-[20px] py-[44px] px-6 backdrop-blur-[12px] border border-white/95 shadow-[1px_2px_4px_rgba(10,31,61,0.05),3px_10px_26px_rgba(10,31,61,0.1)] flex flex-col items-center justify-center text-center gap-[10px]"
      style={{
        backgroundImage:
          "linear-gradient(172deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.88) 100%)",
      }}
    >
      <div className="w-[44px] h-[44px] rounded-[12px] bg-[#edf2f8] border border-[#dce4ef] flex items-center justify-center mb-1">
        <img
          src={clientHomeAsset("state-empty-list-icon.svg")}
          alt=""
          width={20}
          height={20}
          className="w-[20px] h-[20px]"
        />
      </div>
      <p className="text-[16px] font-bold leading-[24px] text-[#061426]">
        {isFilteredEmpty
          ? t("No shipments in this stage yet", "لا توجد شحنات في هذه المرحلة بعد")
          : t("No requests yet", "لا توجد طلبات بعد")}
      </p>
      <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
        {isFilteredEmpty
          ? t(
              "Switch to all requests or create a new freight request.",
              "اعرض جميع الطلبات أو أنشئ طلب شحن جديد."
            )
          : t(
              "Create your first freight request to begin.",
              "أنشئ أول طلب شحن للبدء."
            )}
      </p>
      <div className="mt-2 flex items-center gap-3">
        {isFilteredEmpty && onResetFilter && (
          <button
            type="button"
            onClick={onResetFilter}
            className="h-[40px] px-[18px] rounded-[8px] border border-[#c9d5e6] bg-white hover:bg-slate-50 text-[13.5px] font-bold text-[#061426] transition-colors cursor-pointer"
          >
            {t("Show all requests", "عرض جميع الطلبات")}
          </button>
        )}
        <button
          type="button"
          onClick={onNewRequest}
          className="h-[40px] px-[20px] rounded-[8px] bg-[#f1a037] hover:bg-[#e19127] active:scale-[0.98] text-[#061426] text-[14px] font-bold leading-[22px] shadow-[0px_4px_12px_rgba(241,160,55,0.3)] transition-all cursor-pointer"
        >
          {t("New RFQ request", "طلب عرض سعر جديد")}
        </button>
      </div>
    </div>
  );
}

export function ClientHomeGlassToast({
  kind,
  customMessage,
  onClose,
}: {
  kind?: ClientHomeToastKind | null;
  customMessage?: string | null;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  if (!kind && !customMessage) return null;

  const message =
    customMessage ||
    (kind === "draft_saved"
      ? t(
          "Draft saved. Continue it any time from New freight request → Drafts.",
          "تم حفظ المسودة. يمكنك متابعتها في أي وقت من طلب شحن جديد ← المسودات."
        )
      : t(
          "Your request has been received and is now being processed.",
          "تم استلام طلبك وجاري العمل عليه الآن."
        ));

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[76px] end-4 sm:end-[32px] z-[55] max-w-[calc(100vw-32px)] bg-[#061529]/95 backdrop-blur-[12px] border border-white/15 rounded-[12px] px-[16px] py-[12px] shadow-[0px_14px_30px_rgba(6,20,38,0.38)] flex items-center gap-[10px]"
    >
      <img
        src={clientHomeAsset("state-toast-check.svg")}
        alt=""
        width={20}
        height={20}
        className="w-[20px] h-[20px] shrink-0"
      />
      <p className="text-[13.5px] sm:text-[14px] font-medium leading-[22px] text-white">
        {message}
      </p>
      <button
        type="button"
        onClick={onClose}
        aria-label={t("Dismiss notification", "إغلاق الإشعار")}
        className="w-[24px] h-[24px] rounded-full hover:bg-white/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
      >
        <img
          src={clientHomeAsset("state-toast-close.svg")}
          alt=""
          width={14}
          height={14}
          className="w-[14px] h-[14px]"
        />
      </button>
    </div>
  );
}
