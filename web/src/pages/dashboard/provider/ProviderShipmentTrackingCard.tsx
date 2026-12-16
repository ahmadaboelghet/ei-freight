/**
 * @file src/pages/dashboard/provider/ProviderShipmentTrackingCard.tsx
 * @description Selected / In Execution Shipment Tracking & B/L Release card
 *              with inline carrier tracking update form persisted to Firestore.
 */

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { ProviderMatchedRfq } from "./types";

interface ProviderShipmentTrackingCardProps {
  rfq: ProviderMatchedRfq;
  onUpdateTracking?: (
    rfqId: string,
    tracking: NonNullable<ProviderMatchedRfq["tracking"]>
  ) => Promise<void> | void;
  onToast: (msg: string) => void;
}

export function ProviderShipmentTrackingCard({
  rfq,
  onUpdateTracking,
  onToast,
}: ProviderShipmentTrackingCardProps) {
  const { t } = useLanguage();

  const [localTracking, setLocalTracking] = useState<
    NonNullable<ProviderMatchedRfq["tracking"]>
  >(() => ({
    status: rfq.tracking?.status || "departed",
    atdOrEtd: rfq.tracking?.atdOrEtd || "02 Nov 2026",
    plannedEtd: rfq.tracking?.plannedEtd || rfq.quote?.etd || "01 Nov 2026",
    etaOrAta: rfq.tracking?.etaOrAta || "22 Nov 2026",
    blStatus: rfq.tracking?.blStatus || "pending",
    blDate: rfq.tracking?.blDate || "",
  }));
  const [isEditingTracking, setIsEditingTracking] = useState(false);
  const [savingTracking, setSavingTracking] = useState(false);

  useEffect(() => {
    setLocalTracking({
      status: rfq.tracking?.status || "departed",
      atdOrEtd: rfq.tracking?.atdOrEtd || "02 Nov 2026",
      plannedEtd: rfq.tracking?.plannedEtd || rfq.quote?.etd || "01 Nov 2026",
      etaOrAta: rfq.tracking?.etaOrAta || "22 Nov 2026",
      blStatus: rfq.tracking?.blStatus || "pending",
      blDate: rfq.tracking?.blDate || "",
    });
    setIsEditingTracking(false);
  }, [rfq.id, rfq.tracking]);

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTracking(true);
    try {
      await onUpdateTracking?.(rfq.id, localTracking);
      setIsEditingTracking(false);
      onToast(
        t(
          "Shipment dates & B/L status updated.",
          "تم تحديث تواريخ الشحنة وحالة البوليصة."
        )
      );
    } catch {
      onToast(
        t(
          "Could not save tracking update. Please try again.",
          "تعذر حفظ التحديث. حاول مرة أخرى."
        )
      );
    } finally {
      setSavingTracking(false);
    }
  };

  return (
    <div className="bg-white/90 border border-[#d0d9e6] rounded-[16px] p-[18px] shadow-[2px_8px_22px_rgba(10,31,61,0.06)] flex flex-col gap-[14px]">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <h3 className="text-[15px] font-extrabold text-[#061426]">
            {t("Shipment dates", "تواريخ الشحنة")}
          </h3>
          <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#e8f1ff] text-[#0050c4] text-[11px] font-bold uppercase tracking-[0.6px]">
            <span className="w-[6px] h-[6px] bg-[#0062e6]" />
            {localTracking.status === "arrived"
              ? t("ARRIVED", "وصلت")
              : localTracking.status === "scheduled"
              ? t("SCHEDULED", "مجدولة")
              : t("DEPARTED", "غادرت")}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsEditingTracking((v) => !v)}
          className="h-[30px] px-3 rounded-[8px] border border-[#aabacf] bg-white hover:border-[#061529] text-[12px] font-bold text-[#061426] cursor-pointer"
        >
          {isEditingTracking
            ? t("Cancel", "إلغاء")
            : t("Update dates / B/L", "تحديث التواريخ / البوليصة")}
        </button>
      </div>

      {isEditingTracking ? (
        <form onSubmit={handleSaveTracking} className="flex flex-col gap-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-semibold text-[#4e5e75]">
                {t("Shipment Status", "حالة الشحنة")}
              </span>
              <select
                value={localTracking.status}
                onChange={(e) =>
                  setLocalTracking((prev) => ({
                    ...prev,
                    status: e.target.value as
                      | "scheduled"
                      | "departed"
                      | "arrived",
                  }))
                }
                className="h-[36px] px-2.5 rounded-[8px] border border-[#c6d1e0] bg-white text-[13px] font-semibold text-[#061426]"
              >
                <option value="scheduled">{t("Scheduled", "مجدولة")}</option>
                <option value="departed">{t("Departed", "غادرت")}</option>
                <option value="arrived">{t("Arrived", "وصلت")}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-semibold text-[#4e5e75]">
                {t("B/L Release Status", "حالة بوليصة الشحن")}
              </span>
              <select
                value={localTracking.blStatus}
                onChange={(e) =>
                  setLocalTracking((prev) => ({
                    ...prev,
                    blStatus: e.target.value as "pending" | "released",
                  }))
                }
                className="h-[36px] px-2.5 rounded-[8px] border border-[#c6d1e0] bg-white text-[13px] font-semibold text-[#061426]"
              >
                <option value="pending">
                  {t("Pending release", "بانتظار الإصدار")}
                </option>
                <option value="released">{t("Released", "صادرة")}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-semibold text-[#4e5e75]">
                {t("Departure · ATD / ETD", "المغادرة · ATD / ETD")}
              </span>
              <input
                type="text"
                value={localTracking.atdOrEtd}
                onChange={(e) =>
                  setLocalTracking((prev) => ({
                    ...prev,
                    atdOrEtd: e.target.value,
                  }))
                }
                className="h-[36px] px-2.5 rounded-[8px] border border-[#c6d1e0] bg-white text-[13px] font-semibold text-[#061426]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-semibold text-[#4e5e75]">
                {t("Arrival · ETA / ATA", "الوصول · ETA / ATA")}
              </span>
              <input
                type="text"
                value={localTracking.etaOrAta}
                onChange={(e) =>
                  setLocalTracking((prev) => ({
                    ...prev,
                    etaOrAta: e.target.value,
                  }))
                }
                className="h-[36px] px-2.5 rounded-[8px] border border-[#c6d1e0] bg-white text-[13px] font-semibold text-[#061426]"
              />
            </label>
            {localTracking.blStatus === "released" && (
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-[11.5px] font-semibold text-[#4e5e75]">
                  {t("B/L Release Date", "تاريخ إصدار البوليصة")}
                </span>
                <input
                  type="text"
                  placeholder="18 Nov 2026"
                  value={localTracking.blDate || ""}
                  onChange={(e) =>
                    setLocalTracking((prev) => ({
                      ...prev,
                      blDate: e.target.value,
                    }))
                  }
                  className="h-[36px] px-2.5 rounded-[8px] border border-[#c6d1e0] bg-white text-[13px] font-semibold text-[#061426]"
                />
              </label>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={savingTracking}
              className="h-[34px] px-4 rounded-[8px] bg-[#061529] hover:bg-[#0d2444] text-[12.5px] font-bold text-white cursor-pointer disabled:opacity-60"
            >
              {savingTracking
                ? t("Saving...", "جاري الحفظ...")
                : t("Save tracking update", "حفظ التحديث")}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-3 border-b border-[#e8edf4]">
            <div>
              <p className="text-[12px] font-medium text-[#4e5e75]">
                {t("Departure · ATD", "المغادرة · ATD")}
              </p>
              <p className="text-[14px] font-extrabold text-[#061426] mt-0.5">
                {localTracking.atdOrEtd}
              </p>
              <p className="text-[12px] font-medium text-[#4e5e75]">
                {t("Actual · planned", "فعلي · مخطط")}{" "}
                {localTracking.plannedEtd || "01 Nov 2026"}
              </p>
            </div>
            <div>
              <p className="text-[12px] font-medium text-[#4e5e75]">
                {t("Arrival · ETA", "الوصول · ETA")}
              </p>
              <p className="text-[14px] font-extrabold text-[#061426] mt-0.5">
                {localTracking.etaOrAta}
              </p>
              <p className="text-[12px] font-medium text-[#4e5e75]">
                {t("Estimated", "تقديري")}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[12px] font-medium text-[#4e5e75]">
                {t("B/L release status", "حالة إصدار بوليصة الشحن")}
              </p>
              <p className="text-[13.5px] font-bold text-[#061426] mt-0.5">
                {localTracking.blStatus === "pending"
                  ? t("Pending release", "بانتظار الإصدار")
                  : t(
                      `Released on ${localTracking.blDate || "18 Nov 2026"}`,
                      `صدرت بتاريخ ${localTracking.blDate || "18 نوفمبر 2026"}`
                    )}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[11px] font-bold uppercase tracking-[0.6px] ${
                localTracking.blStatus === "pending"
                  ? "bg-[#fff4dc] text-[#8a5a00]"
                  : "bg-[#e8f7ee] text-[#13734d]"
              }`}
            >
              <span
                className={`w-[6px] h-[6px] ${
                  localTracking.blStatus === "pending"
                    ? "bg-[#8a5a00]"
                    : "bg-[#1f9d55]"
                }`}
              />
              {localTracking.blStatus === "pending"
                ? t("PENDING", "معلق")
                : t("RELEASED", "صادرة")}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
