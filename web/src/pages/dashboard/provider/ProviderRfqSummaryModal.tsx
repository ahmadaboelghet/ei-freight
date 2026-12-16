/**
 * @file src/pages/dashboard/provider/ProviderRfqSummaryModal.tsx
 * @description 100% Figma-matched Provider (Glass) / RFQ summary modal
 *              (Figma section 1718:14752: Default, Edited & Copied, EN + AR).
 *              - Suggested email subject (editable)
 *              - Email text (editable English rate-request email template, with Edited badge)
 *              - Reset to original, Copied to clipboard pill, Copy subject, Copy text
 */

import React, { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useBodyScrollLock } from "../../../hooks/useBodyScrollLock";
import { ProviderMatchedRfq, ProviderRfqContainerSpec } from "./types";
import { providerInitiateAsset } from "./providerRfqAssets";

interface ProviderRfqSummaryModalProps {
  rfq: ProviderMatchedRfq;
  containerRows: ProviderRfqContainerSpec[];
  onClose: () => void;
}

export function ProviderRfqSummaryModal({
  rfq,
  containerRows,
  onClose,
}: ProviderRfqSummaryModalProps) {
  const { t, isArabic } = useLanguage();
  useBodyScrollLock(true);

  const equipmentText = useMemo(() => {
    if (containerRows.length > 0) {
      return containerRows.map((c) => `${c.quantity} × ${c.label}`).join(", ");
    }
    return rfq.containerType || rfq.weight || "1 × 40′ HC";
  }, [containerRows, rfq.containerType, rfq.weight]);

  const defaultSubject = useMemo(
    () =>
      `Freight Rate Request – ${rfq.origin} to ${rfq.destination} – ${equipmentText}`,
    [rfq.origin, rfq.destination, equipmentText]
  );

  const defaultBody = useMemo(() => {
    const modeName =
      rfq.mode === "sea"
        ? "Sea Freight"
        : rfq.mode === "air"
        ? "Air Freight"
        : "Road Freight";
    const operationLabel =
      rfq.operationType === "export" ? "Export" : "Import";
    const deliveryLabel =
      rfq.deliveryType === "address"
        ? "Final delivery address"
        : "Airport / Port";
    const originLine = rfq.originCode
      ? `${rfq.origin} (${rfq.originCode})`
      : rfq.origin;
    const destLine = [
      rfq.destinationCode
        ? `${rfq.destination} (${rfq.destinationCode})`
        : rfq.destination,
      rfq.destinationCountry,
    ]
      .filter(Boolean)
      .join(", ");

    const departureOptions = [
      originLine,
      ...(rfq.alsoAcceptedOrigins || []),
    ].filter(Boolean);

    return [
      "Dear Team,",
      "",
      "Please provide your best freight rate for the following shipment:",
      "",
      `Operation: ${operationLabel}`,
      `Mode: ${modeName}`,
      `Shipment Type: ${rfq.shipmentType || "FCL"}`,
      `Delivery Type: ${deliveryLabel}`,
      "",
      `Port of Loading: ${originLine}`,
      `Destination: ${destLine}`,
      `Incoterm: ${rfq.incoterm || "FOB"}`,
      `Routing Preference: ${rfq.routingPreference || "Direct or transit"}`,
      `Service Preference: ${rfq.servicePreference || "Liner or NVOCC"}`,
      `Containers: ${equipmentText}`,
      `Commodity: ${rfq.cargo || "General cargo"}`,
      `Gross Weight: ${rfq.weight || "—"}`,
      `Dangerous Goods: ${rfq.dangerousGoods ? "Yes" : "No"}`,
      `Temperature Control: ${rfq.temperatureControl || "Not required"}`,
      `Cargo Ready Date: ${rfq.cargoReadyDate || "28 Oct 2026"}`,
      "",
      "Acceptable Departure Options:",
      ...departureOptions.map((opt) => `- ${opt}`),
      "",
      "Best regards",
    ].join("\n");
  }, [rfq, equipmentText]);

  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState(defaultBody);
  const [copiedFlag, setCopiedFlag] = useState(false);

  useEffect(() => {
    setSubject(defaultSubject);
    setBody(defaultBody);
  }, [defaultSubject, defaultBody]);

  const isEdited = subject !== defaultSubject || body !== defaultBody;

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for restricted clipboard environments
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopiedFlag(true);
    window.setTimeout(() => setCopiedFlag(false), 3000);
  };

  const handleReset = () => {
    setSubject(defaultSubject);
    setBody(defaultBody);
    setCopiedFlag(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050d1f]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto overscroll-contain"
      dir={isArabic ? "rtl" : "ltr"}
      onClick={onClose}
    >
      <div
        className="backdrop-blur-[14px] bg-[#fffffff7] rounded-[18px] p-[24px] shadow-[0px_24px_48px_0px_rgba(3,13,31,0.28)] w-full max-w-[720px] flex flex-col gap-[14px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Head */}
        <div className="flex items-center justify-between gap-[10px] w-full">
          <div className="flex flex-col gap-[4px] min-w-0">
            <h2 className="font-extrabold text-[20px] text-[#061426] leading-[1.2]">
              {rfq.id} · {t("Request summary", "ملخص الطلب")}
            </h2>
            <p className="font-medium text-[13px] text-[#182436]">
              {t(
                "Edit the text before you copy it.",
                "عدّل النص قبل نسخه. البريد يُرسل بالإنجليزية."
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "إغلاق")}
            className="bg-[#f1f5fa] hover:bg-[#e2e8f0] rounded-[18px] size-[36px] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <img
              src={providerInitiateAsset("icon-x.svg")}
              alt=""
              className="size-[16px]"
            />
          </button>
        </div>

        {/* Suggested email subject */}
        <div className="flex flex-col gap-[6px] w-full">
          <label className="font-semibold text-[13px] text-[#142033]">
            {t("Suggested email subject", "عنوان البريد المقترح")}
          </label>
          <input
            type="text"
            dir="ltr"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="bg-white border border-[#c9d4e3] focus:border-[#2f6bff] focus:outline-none rounded-[10px] px-[12px] py-[11px] font-semibold text-[13px] text-[#142033] w-full"
          />
        </div>

        {/* Email text */}
        <div className="flex flex-col gap-[6px] w-full">
          <div className="flex items-center justify-between gap-[8px] w-full">
            <label className="font-semibold text-[13px] text-[#142033]">
              {t("Email text", "نص البريد")}
            </label>
            {isEdited && (
              <span className="font-bold text-[12px] text-[#8a5a00]">
                {t("Edited", "مُعدَّل")}
              </span>
            )}
          </div>
          <textarea
            dir="ltr"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className={`bg-white rounded-[10px] px-[14px] py-[12px] h-[300px] sm:h-[360px] w-full font-medium text-[13px] leading-[20px] text-[#142033] resize-none focus:outline-none transition-colors ${
              isEdited
                ? "border-[1.5px] border-[#2f6bff]"
                : "border border-[#c9d4e3] focus:border-[#2f6bff]"
            }`}
          />
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-[12px] w-full pt-[2px]">
          <button
            type="button"
            onClick={handleReset}
            className="h-[40px] px-[20px] rounded-[8px] font-bold text-[14px] text-[#0050c4] hover:bg-[#eef6ff] cursor-pointer transition-colors"
          >
            {t("Reset to original", "إعادة تعيين للأصل")}
          </button>

          <div className="flex-1" />

          {copiedFlag && (
            <div className="bg-[#e6f5ee] rounded-full px-[12px] py-[8px] inline-flex items-center gap-[6px] shrink-0">
              <svg
                className="size-[14px] text-[#1f7a4a] shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M5 13l4 4L19 7"
                />
              </svg>
              <span className="font-bold text-[12px] text-[#1f7a4a] whitespace-nowrap">
                {t("Copied to clipboard", "تم النسخ")}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => copyToClipboard(subject)}
            className="h-[40px] px-[20px] sm:px-[24px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white font-bold text-[14px] cursor-pointer transition-colors whitespace-nowrap"
          >
            {t("Copy subject", "نسخ العنوان")}
          </button>

          <button
            type="button"
            onClick={() => copyToClipboard(body)}
            className="h-[40px] px-[20px] sm:px-[24px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white font-bold text-[14px] cursor-pointer transition-colors whitespace-nowrap"
          >
            {t("Copy text", "نسخ النص")}
          </button>
        </div>
      </div>
    </div>
  );
}
