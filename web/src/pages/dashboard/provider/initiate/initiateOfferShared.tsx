/**
 * @file src/pages/dashboard/provider/initiate/initiateOfferShared.tsx
 * @description Shared types, glass card primitives, sidebar guide, and confirmation view
 *              for the Provider Initiate Offer flow.
 */

import React from "react";
import { providerInitiateAsset } from "../providerRfqAssets";

export type ProactiveOfferType =
  | "spot_rate"
  | "space_on_hand"
  | "cancelled_booking"
  | "price_list";

export interface RateLine {
  id: string;
  containerType: string;
  quantity: string;
  rate: string;
  currency: string;
}

export interface PriceListRow {
  id: string;
  origin: string;
  destination: string;
  mode: string;
  unit: string;
  price: string;
  currency: string;
  validUntil: string;
  service: string;
}

export interface SubmittedOfferSummary {
  offerCode: string;
  typeLabel: string;
  routeLabel: string;
}

export const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(161deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.66) 100%)",
};

export function GlassInputField({
  label,
  value,
  onChange,
  helper,
  error,
  placeholder,
  className = "",
}: {
  label?: string;
  value: string;
  onChange: (val: string) => void;
  helper?: string;
  error?: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-[6px] items-start w-full ${className}`}>
      {label ? (
        <label className="font-semibold text-[13px] leading-[normal] text-[#182436]">
          {label}
        </label>
      ) : null}
      <div
        className={`relative h-[46px] w-full rounded-[12px] border bg-[#ffffffc7] shadow-[inset_0px_1px_2px_0px_rgba(10,31,61,0.06)] transition-colors ${
          error
            ? "border-[#dc2626] ring-2 ring-[#dc2626]/15"
            : "border-[#c9d5e6] focus-within:border-[#2f6bff] focus-within:ring-2 focus-within:ring-[#2f6bff]/15"
        }`}
      >
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full h-full px-[14px] bg-transparent font-medium text-[14px] text-[#061426] placeholder:text-[#8094b0] focus:outline-none rounded-[12px]"
        />
      </div>
      {error ? (
        <p className="font-medium text-[12px] text-[#dc2626]">{error}</p>
      ) : helper ? (
        <p className="font-medium text-[12px] text-[#4e5e75]">{helper}</p>
      ) : null}
    </div>
  );
}

export function WhatHappensNextCard({
  t,
}: {
  t: (en: string, ar: string) => string;
}) {
  const steps = [
    {
      num: "1",
      active: true,
      title: t("You submit", "تُرسل العرض"),
      desc: t(
        "Your offer goes to Spider, not directly to clients.",
        "يصل عرضك إلى Spider وليس إلى العملاء مباشرة."
      ),
    },
    {
      num: "2",
      active: false,
      title: t("Admin review", "مراجعة الإدارة"),
      desc: t(
        "Our team checks it and may ask for changes.",
        "يراجعه فريقنا وقد يطلب تعديلات."
      ),
    },
    {
      num: "3",
      active: false,
      title: t("Client matching", "مطابقة العملاء"),
      desc: t(
        "Approved offers go to clients whose shipping preferences fit.",
        "تُرسل العروض المعتمدة إلى العملاء الذين تناسبهم تفضيلات الشحن."
      ),
    },
    {
      num: "4",
      active: false,
      title: t("Client response", "رد العميل"),
      desc: t(
        "Interested clients reply through Spider.",
        "يرد العملاء المهتمون عبر Spider."
      ),
    },
  ];

  return (
    <aside
      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full lg:w-[320px] shrink-0"
      style={GLASS_CARD_STYLE}
    >
      <h2 className="font-bold text-[16px] text-[#061426]">
        {t("What happens next", "ماذا يحدث بعد ذلك")}
      </h2>
      {steps.map((step) => (
        <div key={step.num} className="flex items-start gap-[12px] w-full">
          <div
            className={`size-[26px] rounded-[13px] flex items-center justify-center shrink-0 font-extrabold text-[12px] ${
              step.active
                ? "bg-[#c4a28b] text-white"
                : "bg-[#c4a28b2e] text-[#7a5640]"
            }`}
          >
            {step.num}
          </div>
          <div className="flex flex-col gap-[2px] min-w-0">
            <span className="font-bold text-[14px] text-[#142033]">
              {step.title}
            </span>
            <span className="font-medium text-[12px] text-[#4e5d72] leading-[1.4]">
              {step.desc}
            </span>
          </div>
        </div>
      ))}
    </aside>
  );
}

export function SubmittedOfferConfirmationCard({
  summary,
  t,
  onBackToDesk,
  onInitiateAnother,
}: {
  summary: SubmittedOfferSummary;
  t: (en: string, ar: string) => string;
  onBackToDesk: () => void;
  onInitiateAnother: () => void;
}) {
  return (
    <div
      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] px-[24px] py-[48px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col items-center gap-[16px] text-center w-full"
      style={GLASS_CARD_STYLE}
    >
      <div className="bg-[#e6f5ee] rounded-[28px] size-[56px] flex items-center justify-center shrink-0">
        <img
          src={providerInitiateAsset("icon-success-check.svg")}
          alt=""
          className="size-[28px]"
        />
      </div>

      <h2 className="font-extrabold text-[22px] text-[#061426]">
        {t("Offer sent for review", "تم إرسال العرض للمراجعة")}
      </h2>

      <p className="font-medium text-[14px] text-[#182436] max-w-[560px]">
        {t(
          "Spider will review your offer. If it is approved, we share it with clients whose shipping preferences match. We will notify you about the result.",
          "سيراجع Spider عرضك. وفي حال اعتماده، نشاركه مع العملاء الذين تتطابق تفضيلات شحنهم، وسنُخطرك بالنتيجة."
        )}
      </p>

      <div className="bg-[#f1f5fa] rounded-[12px] px-[18px] py-[14px] flex flex-wrap items-start justify-center gap-[20px] sm:gap-[28px] text-start">
        <div className="flex flex-col gap-[2px]">
          <span className="font-semibold text-[12px] text-[#4e5d72]">
            {t("Offer", "العرض")}
          </span>
          <span className="font-bold text-[14px] text-[#142033]">
            {summary.offerCode}
          </span>
        </div>
        <div className="flex flex-col gap-[2px]">
          <span className="font-semibold text-[12px] text-[#4e5d72]">
            {t("Type", "النوع")}
          </span>
          <span className="font-bold text-[14px] text-[#142033]">
            {summary.typeLabel}
          </span>
        </div>
        <div className="flex flex-col gap-[2px]">
          <span className="font-semibold text-[12px] text-[#4e5d72]">
            {t("Route", "المسار")}
          </span>
          <span className="font-bold text-[14px] text-[#142033]">
            {summary.routeLabel}
          </span>
        </div>
        <div className="flex flex-col gap-[2px]">
          <span className="font-semibold text-[12px] text-[#4e5d72]">
            {t("Status", "الحالة")}
          </span>
          <span className="font-bold text-[14px] text-[#7a5640]">
            {t("Awaiting admin review", "بانتظار مراجعة الإدارة")}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-[12px] pt-[4px]">
        <button
          type="button"
          onClick={onBackToDesk}
          className="h-[40px] px-[24px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white font-bold text-[14px] cursor-pointer transition-colors"
        >
          {t("Back to desk", "العودة إلى فرص التسعير")}
        </button>
        <button
          type="button"
          onClick={onInitiateAnother}
          className="h-[40px] px-[24px] rounded-[8px] bg-[#f59e0b] hover:bg-[#d97706] text-[#061529] font-bold text-[14px] cursor-pointer transition-colors"
        >
          {t("+ Initiate another offer", "+ بدء عرض آخر")}
        </button>
      </div>
    </div>
  );
}
