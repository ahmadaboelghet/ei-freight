/**
 * @file src/pages/dashboard/client/home/ClientHomeSidebar.tsx
 * @description Exact Figma 256px Client Home Right Sidebar:
 *              1. LiveUpdatesPanel (1456:64198) — dark navy frosted card, pulsing live dot, 4 latest updates
 *              2. MonthlyAllowanceCard (1131:113384) — remaining free requests + glossy recessed bar
 *              3. YourSavingsCard (1131:113390) — Total Valid Savings (Freight Price only, zero FX conversion)
 */

import React from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import {
  clientHomeAsset,
  ClientLiveNotification,
  ClientStage,
} from "./clientHome.types";

interface ClientHomeSidebarProps {
  notifications: ClientLiveNotification[];
  onNotificationClick: (notif: ClientLiveNotification) => void;
  onViewAllNotifications: () => void;
  remainingRequests: number;
  monthlyLimit: number;
  validSavingsLabel?: string | null;
}

const STAGE_RAIL: Record<ClientStage, string> = {
  quotation: "border-s-[#d69e2e]",
  request: "border-s-[#2f6bff]",
  active: "border-s-[#1fa37a]",
  history: "border-s-[#64748b]",
};

export interface LiveUpdatesPanelProps {
  notifications: ClientLiveNotification[];
  onNotificationClick: (notif: ClientLiveNotification) => void;
  onViewAllNotifications: () => void;
}

export const LiveUpdatesPanel = React.memo(function LiveUpdatesPanel({
  notifications,
  onNotificationClick,
  onViewAllNotifications,
}: LiveUpdatesPanelProps) {
  const { isArabic, t } = useLanguage();
  return (
    <div
      className="w-full rounded-[20px] border border-[#8cc7ff]/45 overflow-hidden pt-[16px] pb-[14px] flex flex-col gap-[10px] shadow-[0px_0px_18px_rgba(13,140,97,0.18),0px_14px_30px_rgba(6,20,38,0.28)]"
      style={{
        backgroundImage:
          "linear-gradient(123.18deg, rgb(11,42,81) 14.28%, rgb(6,20,38) 85.71%)",
      }}
      aria-live="polite"
    >
      {/* Header */}
      <div className="px-[16px] pb-[8px] flex items-center gap-[8px]">
        <img
          src={clientHomeAsset("live-dot.svg")}
          alt=""
          width={14}
          height={14}
          className="w-[14px] h-[14px] shrink-0 motion-safe:animate-pulse"
        />
        <p className="flex-1 text-[14px] font-bold leading-[20px] text-white">
          {t("Live updates", "التحديثات المباشرة")}
        </p>
        <span className="text-[11px] font-semibold leading-[16px] text-[#8cc7ff] whitespace-nowrap">
          {t("Auto-updating", "تحديث تلقائي")}
        </span>
      </div>

      {/* Feed (Latest 4 items) */}
      <div className="px-[10px] flex flex-col gap-[8px]">
        {notifications.slice(0, 4).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNotificationClick(item)}
            className={`w-full text-start bg-white hover:bg-[#f8fbff] border-s-4 ${STAGE_RAIL[item.stage]} rounded-[12px] px-[14px] py-[11px] shadow-[0px_2px_6px_rgba(0,0,0,0.12)] flex items-start gap-[10px] transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer`}
          >
            <div className="flex-1 min-w-0">
              <p className="text-[13.5px] font-bold leading-[20px] text-[#061426]">
                {isArabic ? item.titleAr : item.titleEn}
              </p>
              <p className="text-[12.5px] font-medium leading-[17.5px] text-[#182436] mt-0.5">
                {isArabic ? item.bodyAr : item.bodyEn}
              </p>
              <p className="text-[11.5px] font-semibold leading-[16px] text-[#4e5e75] mt-0.5">
                {isArabic ? item.timeAr : item.timeEn}
              </p>
            </div>
            {item.unread && (
              <img
                src={clientHomeAsset(
                  item.stage === "quotation"
                    ? "unread-marker.svg"
                    : "unread-marker1.svg"
                )}
                alt=""
                width={8}
                height={8}
                className="w-[8px] h-[8px] shrink-0 mt-1"
              />
            )}
          </button>
        ))}
      </div>

      {/* Footer */}
      <div className="px-[16px] pt-[6px]">
        <button
          type="button"
          onClick={onViewAllNotifications}
          className="text-[12px] font-bold leading-[18px] text-[#8cc7ff] hover:text-white transition-colors cursor-pointer"
        >
          {t("View all notifications »", "عرض كل الإشعارات «")}
        </button>
      </div>
    </div>
  );
});

export const ClientHomeSidebar = React.memo(function ClientHomeSidebar({
  notifications,
  onNotificationClick,
  onViewAllNotifications,
  remainingRequests,
  monthlyLimit,
  validSavingsLabel,
}: ClientHomeSidebarProps) {
  const { t } = useLanguage();
  const safeLimit = Math.max(1, monthlyLimit);
  const safeRemaining = Math.max(0, Math.min(safeLimit, remainingRequests));
  // Exact Figma states: 0/2 -> 0% empty bar, 1/2 -> 74%, 2/2 -> 100% full bar
  const barWidthPct =
    safeRemaining === 0
      ? 0
      : safeRemaining === safeLimit
      ? 100
      : safeRemaining === 1 && safeLimit === 2
      ? 74
      : Math.round((safeRemaining / safeLimit) * 100);

  return (
    <aside className="w-full xl:w-[256px] shrink-0 flex flex-col gap-[16px]">
      {/* 1. LIVE UPDATES PANEL (Dark Navy Frosted Feed) */}
      <LiveUpdatesPanel
        notifications={notifications}
        onNotificationClick={onNotificationClick}
        onViewAllNotifications={onViewAllNotifications}
      />

      {/* 2 & 3. ALLOWANCE + SAVINGS (2-up side-by-side on Tablet 768px, stacked on Mobile 390px & Desktop 256px rail) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-[16px] w-full">
        {/* 2. MONTHLY ALLOWANCE CARD */}
      <div
        className="w-full rounded-[20px] p-[20px] backdrop-blur-[12px] border border-white/95 shadow-[1px_2px_4px_rgba(10,31,61,0.05),3px_10px_26px_rgba(10,31,61,0.1)] flex flex-col gap-[8px]"
        style={{
          backgroundImage:
            "linear-gradient(149.6deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 41.6%, rgba(255,255,255,0) 83.3%), linear-gradient(90deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.6) 100%)",
        }}
      >
        <p className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
          {t("Monthly allowance", "الرصيد الشهري")}
        </p>
        <p className="text-[14px] font-bold leading-[22px] text-[#061426]">
          {t(
            `Free requests remaining this month: ${safeRemaining}`,
            `الطلبات المجانية المتبقية هذا الشهر: ${safeRemaining}`
          )}
        </p>
        <p className="text-[12px] font-semibold leading-[16px] text-[#182436]">
          {t(
            `${safeRemaining} / ${safeLimit} available`,
            `${safeRemaining} / ${safeLimit} متاح`
          )}
        </p>

        {/* Glossy Recessed Progress Track */}
        <div className="relative h-[8px] w-full rounded-full overflow-hidden bg-[#dde4ee] shadow-[inset_0px_-1px_0px_rgba(255,255,255,0.9),inset_0px_1px_3px_rgba(10,31,61,0.18)] mt-0.5">
          <div
            className="h-full rounded-full shadow-[1px_2px_6px_rgba(14,82,150,0.35)] transition-all duration-300"
            style={{
              width: `${barWidthPct}%`,
              backgroundImage:
                "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 50%), linear-gradient(177.1deg, rgb(34,118,201) 0%, rgb(14,82,150) 83.33%)",
            }}
          />
        </div>
      </div>

      {/* 3. YOUR SAVINGS CARD */}
      <div
        className="w-full rounded-[20px] p-[20px] backdrop-blur-[12px] border border-white/95 shadow-[1px_2px_4px_rgba(10,31,61,0.05),3px_10px_26px_rgba(10,31,61,0.1)] flex flex-col gap-[8px]"
        style={{
          backgroundImage:
            "linear-gradient(139deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 41.6%, rgba(255,255,255,0) 83.3%), linear-gradient(90deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.6) 100%)",
        }}
      >
        <p className="text-[16px] font-bold leading-[24px] text-[#061426]">
          {t("Your savings", "توفيراتك")}
        </p>
        <p className="text-[12px] font-semibold leading-[16px] text-[#182436]">
          {t(
            "Compared only with client-facing prices in the same quotation batch.",
            "تُقارن فقط مع أسعار العروض المقدّمة للعميل ضمن نفس حزمة التسعير."
          )}
        </p>
        <p className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75] mt-1">
          {t("Total Valid Savings", "إجمالي التوفير الفعلي")}
        </p>
        <p className="text-[20px] font-bold leading-[28px] tracking-[-0.1px] text-[#4e5e75]">
          {validSavingsLabel || t("Unavailable", "غير متاح حالياً")}
        </p>
        <p className="text-[12px] font-semibold leading-[16px] text-[#182436]">
          {t(
            "Freight Price only. Discharge Cost is excluded and no FX conversion is applied.",
            "سعر الشحن فقط. لا يشمل رسوم التفريغ ولا يتم تحويل العملات."
          )}
        </p>
      </div>
      </div>
    </aside>
  );
});
