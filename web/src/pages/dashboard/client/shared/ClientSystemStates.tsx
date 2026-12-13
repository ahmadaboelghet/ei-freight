/**
 * @file src/pages/dashboard/client/shared/ClientSystemStates.tsx
 * @description 100% Figma-matched `Client / System states — loading & errors (EN + AR)`
 *              (Figma Section 1344:61297):
 *              - `ClientErrorPanel` (1345:70378) — Failed to load Home / Request detail
 *              - `ClientSubmitErrorBanner` (1346:48355) — New request submit failed (entries kept)
 *              - `SpiderButtonSpinner` (264:2318) — 3/4-arc spinner respecting prefers-reduced-motion
 *              - `ClientHomeLoadingSkeleton` — Frosted glass skeleton for Client Home
 *              - `ClientRequestDetailSkeleton` (1345:53783) — Frosted glass skeleton for Request Detail
 */

import React from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";

/** 3/4-arc Loading Spinner (Figma 264:2318) respecting prefers-reduced-motion. */
export function SpiderButtonSpinner({
  className = "w-[16px] h-[16px] text-[#061529]",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={`${className} motion-safe:animate-spin shrink-0`}
    >
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="2"
      />
      <path
        d="M14 8a6 6 0 0 0-6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Full-region Glass Error Panel (Figma 1345:70378). */
interface ClientErrorPanelProps {
  scope?: "home" | "detail";
  onRetry: () => void;
  onBack?: () => void;
}

export function ClientErrorPanel({
  scope = "home",
  onRetry,
  onBack,
}: ClientErrorPanelProps) {
  const { t } = useLanguage();

  const title =
    scope === "detail"
      ? t("We couldn’t load this request", "تعذّر تحميل تفاصيل هذا الطلب")
      : t("We couldn’t load your requests", "تعذّر تحميل طلباتك");

  const message = t(
    "Check your internet connection and try again. Nothing you saved has been lost.",
    "تحقق من اتصالك بالإنترنت وحاول مرة أخرى. لم يُفقد أي شيء قمت بحفظه."
  );

  return (
    <div
      role="alert"
      className="w-full max-w-[560px] mx-auto my-8 rounded-[20px] bg-white/95 border border-[#e4e9f0] p-[32px] sm:p-[40px] shadow-[0px_12px_28px_rgba(6,20,38,0.08)] flex flex-col items-center gap-[12px] text-center"
    >
      <div className="w-[48px] h-[48px] rounded-full bg-[#feeceb] flex items-center justify-center shrink-0">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-[#b42318]"
        >
          <path
            d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <h2 className="text-[20px] font-bold leading-[28px] text-[#061426] mt-1">
        {title}
      </h2>

      <p className="text-[14px] font-medium leading-[22px] text-[#4e5e75] max-w-[440px]">
        {message}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-[12px] pt-[12px]">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="h-[40px] px-[20px] rounded-[8px] bg-white border border-[#d0d9e6] hover:bg-[#f2f5fa] text-[#061426] text-[14px] font-bold transition-colors cursor-pointer"
          >
            {t("Back to My orders", "العودة لطلباتي")}
          </button>
        ) : (
          <a
            href="mailto:ops@spiderfreight.com"
            className="h-[40px] px-[24px] rounded-[8px] bg-[#0062e6] hover:bg-[#0050c4] text-white text-[14px] font-bold inline-flex items-center justify-center transition-colors"
          >
            {t("Contact us", "تواصل معنا")}
          </a>
        )}
        <button
          type="button"
          onClick={onRetry}
          className="h-[40px] px-[24px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[14px] font-bold transition-all active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(241,160,55,0.28)]"
        >
          {t("Try again", "حاول مرة أخرى")}
        </button>
      </div>
    </div>
  );
}

/** Inline Submit Failed Banner (entries kept) for New Request Popup (Figma 1346:48355). */
export function ClientSubmitErrorBanner({
  message,
  onRetry,
  onDismiss,
}: {
  message?: string | null;
  onRetry?: () => void;
  onDismiss?: () => void;
}) {
  const { t } = useLanguage();
  if (!message) return null;

  return (
    <div
      role="alert"
      className="w-full rounded-[12px] bg-[#feeceb] border border-[#f5c2bf] px-[16px] py-[12px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-[10px] min-w-0">
        <span className="w-[20px] h-[20px] rounded-full bg-[#b42318] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
          !
        </span>
        <div className="flex flex-col gap-0.5 min-w-0">
          <p className="text-[13.5px] font-bold text-[#7a160f]">
            {t(
              "We couldn’t submit your request",
              "تعذّر إرسال طلب الشحن"
            )}
          </p>
          <p className="text-[12.5px] font-medium text-[#912018]">
            {t(
              "Your entries have been kept. Check your connection and try again.",
              "تم الاحتفاظ بجميع البيانات التي أدخلتها. تحقق من اتصالك وحاول مرة أخرى."
            )}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="h-[34px] px-[14px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[12.5px] font-bold cursor-pointer"
          >
            {t("Try again", "حاول مرة أخرى")}
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={t("Dismiss", "إغلاق")}
            className="w-[28px] h-[28px] rounded-[6px] hover:bg-black/5 text-[#912018] text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}

/** Frosted Glass Loading Skeleton for Client Home (with GPU Shimmer sweep) */
export function ClientHomeLoadingSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading workspace"
      className="w-full max-w-[1440px] mx-auto px-4 sm:px-[32px] py-[24px] flex flex-col gap-[24px]"
    >
      {/* Hero Skeleton */}
      <div className="spider-shimmer w-full h-[260px] rounded-[24px] bg-[#061529]/15 border border-white/70 backdrop-blur-[8px]" />

      {/* Two-Column Body */}
      <div className="flex flex-col xl:flex-row gap-[20px] items-start">
        <div className="flex-1 w-full flex flex-col gap-[14px]">
          <div className="spider-shimmer h-[24px] w-[220px] rounded-[8px] bg-white/80" />
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="spider-shimmer h-[136px] w-full rounded-[20px] bg-white/75 border border-white/90 shadow-[2px_8px_22px_rgba(10,31,61,0.06)]"
            />
          ))}
        </div>
        <div className="w-full xl:w-[256px] shrink-0 flex flex-col gap-[16px]">
          <div className="spider-shimmer h-[340px] w-full rounded-[20px] bg-[#061529]/15 border border-white/70" />
          <div className="spider-shimmer h-[130px] w-full rounded-[20px] bg-white/75 border border-white/90" />
        </div>
      </div>
    </div>
  );
}

/** Frosted Glass Loading Skeleton for Request Detail (Figma 1345:53783) */
export function ClientRequestDetailSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading request details"
      className="w-full flex flex-col"
    >
      <div className="w-full h-[40px] bg-[#0c2340]" />
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-[24px] py-[24px] flex flex-col gap-[20px]">
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-2">
            <div className="spider-shimmer h-[32px] w-[240px] rounded-[8px] bg-white/80" />
            <div className="spider-shimmer h-[18px] w-[360px] max-w-full rounded-[6px] bg-white/65" />
          </div>
          <div className="spider-shimmer h-[40px] w-[130px] rounded-[8px] bg-white/80" />
        </div>
        <div className="spider-shimmer h-[180px] w-full rounded-[18px] bg-[#061529]/20" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-[16px]">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="spider-shimmer h-[420px] rounded-[18px] bg-white/75 border border-white"
            />
          ))}
        </div>
        <div className="spider-shimmer h-[200px] w-full rounded-[18px] bg-white/75 border border-white" />
      </div>
    </div>
  );
}
