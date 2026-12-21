/**
 * @file src/pages/dashboard/provider/ProviderShipmentTrackingCard.tsx
 * @description Read-only Shipment Tracking & Sea-only B/L Release status card.
 *              Per Spider domain rules, only Operations and Admin may update
 *              shipment tracking dates (ETD/ATD/ETA/ATA) and B/L release status.
 */

import { useLanguage } from "../../../contexts/LanguageContext";
import { ProviderMatchedRfq } from "./types";

interface ProviderShipmentTrackingCardProps {
  rfq: ProviderMatchedRfq;
  /** Kept optional for caller compatibility; tracking is strictly read-only for Providers. */
  onUpdateTracking?: (
    rfqId: string,
    tracking: NonNullable<ProviderMatchedRfq["tracking"]>
  ) => Promise<void> | void;
  onToast?: (msg: string) => void;
}

export function ProviderShipmentTrackingCard({
  rfq,
}: ProviderShipmentTrackingCardProps) {
  const { t } = useLanguage();

  const tracking: NonNullable<ProviderMatchedRfq["tracking"]> = {
    status: rfq.tracking?.status || "scheduled",
    atdOrEtd: rfq.tracking?.atdOrEtd || rfq.quote?.etd || "—",
    plannedEtd: rfq.tracking?.plannedEtd || rfq.quote?.etd || undefined,
    etaOrAta: rfq.tracking?.etaOrAta || "—",
    blStatus: rfq.tracking?.blStatus || "not_released",
    blDate: rfq.tracking?.blDate || "",
  };

  const isSeaFreight = rfq.mode === "sea";
  const isDeparted = tracking.status === "departed" || tracking.status === "arrived";
  const isArrived = tracking.status === "arrived";

  return (
    <div className="bg-white/90 border border-[#d0d9e6] rounded-[16px] p-[18px] shadow-[2px_8px_22px_rgba(10,31,61,0.06)] flex flex-col gap-[14px]">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <h3 className="text-[15px] font-extrabold text-[#061426]">
            {t("Shipment dates", "تواريخ الشحنة")}
          </h3>
          <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#e8f1ff] text-[#0050c4] text-[11px] font-bold uppercase tracking-[0.6px]">
            <span className="w-[6px] h-[6px] bg-[#0062e6]" />
            {isArrived
              ? t("ARRIVED", "وصلت")
              : tracking.status === "departed"
              ? t("DEPARTED", "غادرت")
              : t("SCHEDULED", "مجدولة")}
          </span>
        </div>
        <span className="text-[11px] font-semibold text-[#64748b]">
          {t("Updated by Spider team", "تُحدّث بواسطة فريق Spider")}
        </span>
      </div>

      <div
        className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${
          isSeaFreight ? "pb-3 border-b border-[#e8edf4]" : ""
        }`}
      >
        <div>
          <p className="text-[12px] font-medium text-[#4e5e75]">
            {isDeparted
              ? t("Departure · ATD", "المغادرة · ATD")
              : t("Departure · ETD", "المغادرة · ETD")}
          </p>
          <p className="text-[14px] font-extrabold text-[#061426] mt-0.5">
            {tracking.atdOrEtd}
          </p>
          <p className="text-[12px] font-medium text-[#4e5e75]">
            {isDeparted
              ? tracking.plannedEtd
                ? t(
                    `Actual · planned ${tracking.plannedEtd}`,
                    `فعلي · مخطط ${tracking.plannedEtd}`
                  )
                : t("Actual", "فعلي")
              : t("Estimated", "تقديري")}
          </p>
        </div>
        <div>
          <p className="text-[12px] font-medium text-[#4e5e75]">
            {isArrived
              ? t("Arrival · ATA", "الوصول · ATA")
              : t("Arrival · ETA", "الوصول · ETA")}
          </p>
          <p className="text-[14px] font-extrabold text-[#061426] mt-0.5">
            {tracking.etaOrAta}
          </p>
          <p className="text-[12px] font-medium text-[#4e5e75]">
            {isArrived ? t("Actual", "فعلي") : t("Estimated", "تقديري")}
          </p>
        </div>
      </div>

      {isSeaFreight && (
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium text-[#4e5e75]">
              {t("B/L release status", "حالة إصدار بوليصة الشحن")}
            </p>
            <p className="text-[13.5px] font-bold text-[#061426] mt-0.5">
              {tracking.blStatus === "released"
                ? tracking.blDate
                  ? t(
                      `Released on ${tracking.blDate}`,
                      `صدرت بتاريخ ${tracking.blDate}`
                    )
                  : t("Released", "صادرة")
                : tracking.blStatus === "pending"
                ? t("Pending release", "قيد الإصدار")
                : t("Not released", "غير مُصدَرة")}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[11px] font-bold uppercase tracking-[0.6px] shrink-0 ${
              tracking.blStatus === "released"
                ? "bg-[#e8f7ee] text-[#13734d]"
                : tracking.blStatus === "pending"
                ? "bg-[#fff4dc] text-[#8a5a00]"
                : "bg-[#eef2f7] text-[#475569]"
            }`}
          >
            <span
              className={`w-[6px] h-[6px] ${
                tracking.blStatus === "released"
                  ? "bg-[#1f9d55]"
                  : tracking.blStatus === "pending"
                  ? "bg-[#8a5a00]"
                  : "bg-[#64748b]"
              }`}
            />
            {tracking.blStatus === "released"
              ? t("RELEASED", "صادرة")
              : tracking.blStatus === "pending"
              ? t("PENDING RELEASE", "قيد الإصدار")
              : t("NOT RELEASED", "غير مُصدَرة")}
          </span>
        </div>
      )}
    </div>
  );
}
