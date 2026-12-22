/**
 * @file src/pages/dashboard/provider/initiate/InitiateSpotRateSection.tsx
 * @description Spot Rate multi-line container rates grid + service details & conditions.
 */

import React from "react";
import { providerInitiateAsset } from "../providerRfqAssets";
import { GLASS_CARD_STYLE, GlassInputField, RateLine } from "./initiateOfferShared";

interface InitiateSpotRateSectionProps {
  t: (en: string, ar: string) => string;
  rateLines: RateLine[];
  setRateLines: React.Dispatch<React.SetStateAction<RateLine[]>>;
  spotValidFrom: string;
  setSpotValidFrom: (val: string) => void;
  spotValidUntil: string;
  setSpotValidUntil: (val: string) => void;
  spotTransitTime: string;
  setSpotTransitTime: (val: string) => void;
  spotRouting: string;
  setSpotRouting: (val: string) => void;
  spotConditions: string;
  setSpotConditions: (val: string) => void;
  onAddRateLine: () => void;
}

export function InitiateSpotRateSection({
  t,
  rateLines,
  setRateLines,
  spotValidFrom,
  setSpotValidFrom,
  spotValidUntil,
  setSpotValidUntil,
  spotTransitTime,
  setSpotTransitTime,
  spotRouting,
  setSpotRouting,
  spotConditions,
  setSpotConditions,
  onAddRateLine,
}: InitiateSpotRateSectionProps) {
  return (
    <>
      <div
        className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
        style={GLASS_CARD_STYLE}
      >
        <div className="flex flex-col gap-[2px]">
          <h2 className="font-bold text-[16px] text-[#061426]">
            {t("Rates", "الأسعار")}
          </h2>
          <p className="font-medium text-[12px] text-[#4e5d72]">
            {t(
              "Rate per container. Add a line for each container type.",
              "السعر لكل حاوية. أضف سطرًا لكل نوع حاوية."
            )}
          </p>
        </div>

        <div className="hidden sm:grid grid-cols-[1fr_120px_1fr_120px_40px] gap-[14px] px-[4px] font-semibold text-[12px] text-[#4e5d72]">
          <span>{t("Container type", "نوع الحاوية")}</span>
          <span>{t("Quantity", "الكمية")}</span>
          <span>{t("Rate per container", "السعر لكل حاوية")}</span>
          <span>{t("Currency", "العملة")}</span>
          <span />
        </div>

        {rateLines.map((line) => (
          <div
            key={line.id}
            className="grid grid-cols-1 sm:grid-cols-[1fr_120px_1fr_120px_40px] gap-[14px] items-center w-full"
          >
            <GlassInputField
              value={line.containerType}
              onChange={(val) =>
                setRateLines((prev) =>
                  prev.map((l) =>
                    l.id === line.id ? { ...l, containerType: val } : l
                  )
                )
              }
            />
            <GlassInputField
              value={line.quantity}
              onChange={(val) =>
                setRateLines((prev) =>
                  prev.map((l) =>
                    l.id === line.id ? { ...l, quantity: val } : l
                  )
                )
              }
            />
            <GlassInputField
              value={line.rate}
              onChange={(val) =>
                setRateLines((prev) =>
                  prev.map((l) =>
                    l.id === line.id ? { ...l, rate: val } : l
                  )
                )
              }
            />
            <GlassInputField
              value={line.currency}
              onChange={(val) =>
                setRateLines((prev) =>
                  prev.map((l) =>
                    l.id === line.id ? { ...l, currency: val } : l
                  )
                )
              }
            />
            <button
              type="button"
              onClick={() =>
                setRateLines((prev) =>
                  prev.length > 1
                    ? prev.filter((l) => l.id !== line.id)
                    : prev
                )
              }
              className="size-[40px] rounded-[8px] flex items-center justify-center hover:bg-white/60 cursor-pointer"
              title={t("Remove line", "حذف السطر")}
            >
              <img
                src={providerInitiateAsset("icon-x.svg")}
                alt=""
                className="size-[18px]"
              />
            </button>
          </div>
        ))}

        <div>
          <button
            type="button"
            onClick={onAddRateLine}
            className="h-[40px] px-[20px] rounded-[8px] font-bold text-[14px] text-[#061426] hover:bg-white/70 cursor-pointer transition-colors"
          >
            {t("+ Add container type", "+ إضافة نوع حاوية")}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[14px] w-full">
          <GlassInputField
            label={t("Valid from", "صالح من")}
            value={spotValidFrom}
            onChange={setSpotValidFrom}
          />
          <GlassInputField
            label={t("Valid until", "صالح حتى")}
            value={spotValidUntil}
            onChange={setSpotValidUntil}
          />
          <GlassInputField
            label={t("Transit time", "مدة العبور")}
            value={spotTransitTime}
            onChange={setSpotTransitTime}
          />
          <GlassInputField
            label={t("Routing", "المسار")}
            value={spotRouting}
            onChange={setSpotRouting}
          />
        </div>
      </div>

      <div
        className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] w-full"
        style={GLASS_CARD_STYLE}
      >
        <h2 className="font-bold text-[16px] text-[#061426]">
          {t("Service details and conditions", "تفاصيل الخدمة والشروط")}
        </h2>
        <GlassInputField
          label={t("Details", "التفاصيل")}
          value={spotConditions}
          onChange={setSpotConditions}
        />
      </div>
    </>
  );
}
