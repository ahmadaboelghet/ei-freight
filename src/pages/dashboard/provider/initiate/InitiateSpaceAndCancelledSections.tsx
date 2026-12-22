/**
 * @file src/pages/dashboard/provider/initiate/InitiateSpaceAndCancelledSections.tsx
 * @description Space on Hand & Cancelled Booking form sections (each includes the
 *              shared booking reference / S/O Number slot rendered by the parent).
 */

import React from "react";
import { GLASS_CARD_STYLE, GlassInputField } from "./initiateOfferShared";

interface InitiateSpaceOnHandSectionProps {
  t: (en: string, ar: string) => string;
  spaceUnit: string;
  setSpaceUnit: (v: string) => void;
  spaceCapacity: string;
  setSpaceCapacity: (v: string) => void;
  spaceEtd: string;
  setSpaceEtd: (v: string) => void;
  spaceAvailableUntil: string;
  setSpaceAvailableUntil: (v: string) => void;
  spacePrice: string;
  setSpacePrice: (v: string) => void;
  spaceCurrency: string;
  setSpaceCurrency: (v: string) => void;
  spaceTransit: string;
  setSpaceTransit: (v: string) => void;
  spaceCarrier: string;
  setSpaceCarrier: (v: string) => void;
  spaceConditions: string;
  setSpaceConditions: (v: string) => void;
  bookingReferenceSlot: React.ReactNode;
}

export function InitiateSpaceOnHandSection({
  t,
  spaceUnit,
  setSpaceUnit,
  spaceCapacity,
  setSpaceCapacity,
  spaceEtd,
  setSpaceEtd,
  spaceAvailableUntil,
  setSpaceAvailableUntil,
  spacePrice,
  setSpacePrice,
  spaceCurrency,
  setSpaceCurrency,
  spaceTransit,
  setSpaceTransit,
  spaceCarrier,
  setSpaceCarrier,
  spaceConditions,
  setSpaceConditions,
  bookingReferenceSlot,
}: InitiateSpaceOnHandSectionProps) {
  return (
    <>
      <div
        className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
        style={GLASS_CARD_STYLE}
      >
        <h2 className="font-bold text-[16px] text-[#061426]">
          {t("Available capacity", "السعة المتاحة")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px] w-full">
          <GlassInputField
            label={t("Container type / unit", "نوع الحاوية / الوحدة")}
            value={spaceUnit}
            onChange={setSpaceUnit}
          />
          <GlassInputField
            label={t("Available capacity", "السعة المتاحة")}
            value={spaceCapacity}
            onChange={setSpaceCapacity}
          />
          <GlassInputField
            label={t("Departure date (ETD)", "تاريخ المغادرة (ETD)")}
            value={spaceEtd}
            onChange={setSpaceEtd}
          />
          <GlassInputField
            label={t("Available until", "متاح حتى")}
            value={spaceAvailableUntil}
            onChange={setSpaceAvailableUntil}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px] w-full">
          <GlassInputField
            label={t("Price per container", "السعر لكل حاوية")}
            value={spacePrice}
            onChange={setSpacePrice}
          />
          <GlassInputField
            label={t("Currency", "العملة")}
            value={spaceCurrency}
            onChange={setSpaceCurrency}
          />
          <GlassInputField
            label={t("Transit time", "مدة العبور")}
            value={spaceTransit}
            onChange={setSpaceTransit}
          />
          <GlassInputField
            label={t("Carrier", "الخط الملاحي / الناقل")}
            value={spaceCarrier}
            onChange={setSpaceCarrier}
          />
        </div>
      </div>

      {bookingReferenceSlot}

      <div
        className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
        style={GLASS_CARD_STYLE}
      >
        <h2 className="font-bold text-[16px] text-[#061426]">
          {t("Service conditions", "شروط الخدمة")}
        </h2>
        <GlassInputField
          label={t("Conditions", "الشروط")}
          value={spaceConditions}
          onChange={setSpaceConditions}
        />
      </div>
    </>
  );
}

interface InitiateCancelledBookingSectionProps {
  t: (en: string, ar: string) => string;
  cancelCarrier: string;
  setCancelCarrier: (v: string) => void;
  cancelContainer: string;
  setCancelContainer: (v: string) => void;
  cancelCapacity: string;
  setCancelCapacity: (v: string) => void;
  cancelEtd: string;
  setCancelEtd: (v: string) => void;
  cancelOriginalRate: string;
  setCancelOriginalRate: (v: string) => void;
  cancelDiscountPrice: string;
  setCancelDiscountPrice: (v: string) => void;
  cancelCurrency: string;
  setCancelCurrency: (v: string) => void;
  cancelValidUntil: string;
  setCancelValidUntil: (v: string) => void;
  cancelTransit: string;
  setCancelTransit: (v: string) => void;
  cancelConditions: string;
  setCancelConditions: (v: string) => void;
  bookingReferenceSlot: React.ReactNode;
}

export function InitiateCancelledBookingSection({
  t,
  cancelCarrier,
  setCancelCarrier,
  cancelContainer,
  setCancelContainer,
  cancelCapacity,
  setCancelCapacity,
  cancelEtd,
  setCancelEtd,
  cancelOriginalRate,
  setCancelOriginalRate,
  cancelDiscountPrice,
  setCancelDiscountPrice,
  cancelCurrency,
  setCancelCurrency,
  cancelValidUntil,
  setCancelValidUntil,
  cancelTransit,
  setCancelTransit,
  cancelConditions,
  setCancelConditions,
  bookingReferenceSlot,
}: InitiateCancelledBookingSectionProps) {
  return (
    <>
      <div
        className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
        style={GLASS_CARD_STYLE}
      >
        <div className="flex flex-col gap-[2px]">
          <h2 className="font-bold text-[16px] text-[#061426]">
            {t("Booking details", "تفاصيل الحجز")}
          </h2>
          <p className="font-medium text-[12px] text-[#4e5d72]">
            {t(
              "Shared with clients only after admin approval",
              "تُشارك مع العملاء فقط بعد موافقة الإدارة"
            )}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px] w-full">
          <GlassInputField
            label={t("Carrier", "الناقل")}
            value={cancelCarrier}
            onChange={setCancelCarrier}
          />
          <GlassInputField
            label={t("Container type", "نوع الحاوية")}
            value={cancelContainer}
            onChange={setCancelContainer}
          />
          <GlassInputField
            label={t("Available capacity", "السعة المتاحة")}
            value={cancelCapacity}
            onChange={setCancelCapacity}
          />
          <GlassInputField
            label={t("Departure date (ETD)", "تاريخ المغادرة (ETD)")}
            value={cancelEtd}
            onChange={setCancelEtd}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px] w-full">
          <GlassInputField
            label={t("Original rate (optional)", "السعر الأصلي (اختياري)")}
            value={cancelOriginalRate}
            onChange={setCancelOriginalRate}
          />
          <GlassInputField
            label={t("Discounted price", "السعر المخفض")}
            value={cancelDiscountPrice}
            onChange={setCancelDiscountPrice}
          />
          <GlassInputField
            label={t("Currency", "العملة")}
            value={cancelCurrency}
            onChange={setCancelCurrency}
          />
          <GlassInputField
            label={t("Valid until", "صالح حتى")}
            value={cancelValidUntil}
            onChange={setCancelValidUntil}
          />
        </div>
        <div className="w-full sm:w-[236px]">
          <GlassInputField
            label={t("Transit time", "مدة العبور")}
            value={cancelTransit}
            onChange={setCancelTransit}
          />
        </div>
      </div>

      {bookingReferenceSlot}

      <div
        className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
        style={GLASS_CARD_STYLE}
      >
        <h2 className="font-bold text-[16px] text-[#061426]">
          {t("Conditions", "الشروط")}
        </h2>
        <GlassInputField
          label={t("Conditions", "الشروط")}
          value={cancelConditions}
          onChange={setCancelConditions}
        />
      </div>
    </>
  );
}
