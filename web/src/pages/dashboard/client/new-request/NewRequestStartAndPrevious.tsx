/**
 * @file src/pages/dashboard/client/new-request/NewRequestStartAndPrevious.tsx
 * @description Exact Figma `Popup · 0 · Choose how to start` (1248:64499 / 1309:60888)
 *              & `Popup · 0b · Use a previous shipment` (1248:64543 / 1309:60957).
 */

import React, { useMemo, useRef, useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import {
  clientHomeAsset,
  ClientHomeRequestCardModel,
  ClientTransportMode,
} from "../home/clientHome.types";
import { newRequestAsset } from "./newRequestPopup.types";

interface ChooseStartProps {
  onStartManual: () => void;
  onUploadPackingList: (file: File | null) => void;
  onChoosePrevious: () => void;
  onClose: () => void;
  mostRecent?: ClientHomeRequestCardModel;
  hasPreviousShipments?: boolean;
}

export function NewRequestChooseStart({
  onStartManual,
  onUploadPackingList,
  onChoosePrevious,
  onClose,
  mostRecent,
  hasPreviousShipments = true,
}: ChooseStartProps) {
  const { isArabic, t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFilePick = (file?: File | null) => {
    onUploadPackingList(file || null);
  };

  return (
    <div className="w-full max-w-[1180px] max-h-[100dvh] sm:max-h-[92dvh] rounded-none sm:rounded-[20px] overflow-hidden bg-[#f4f7fb] shadow-[0px_24px_64px_rgba(6,21,41,0.32)] border-0 sm:border border-white/80 flex flex-col my-auto">
      {/* Header */}
      <div className="shrink-0 bg-white px-5 sm:px-[28px] py-[16px] sm:py-[20px] border-b border-[#e2e8f0] flex items-center justify-between gap-4">
        <div className="flex flex-col gap-[2px]">
          <h2 className="text-[20px] font-bold leading-[28px] text-[#061426]">
            {t("New freight request", "طلب شحن جديد")}
          </h2>
          <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
            {t(
              "How would you like to start? You can switch at any time.",
              "كيف تفضل البدء؟ يمكنك التبديل في أي وقت."
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("Close", "إغلاق")}
          className="w-[40px] h-[40px] rounded-[10px] border border-[#dce4ef] bg-white hover:bg-slate-50 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <img src={newRequestAsset("icon-x.svg")} alt="" width={16} height={16} className="w-[16px] h-[16px]" />
        </button>
      </div>

      {/* Body: 3 Option Cards (Scrollable on Mobile/Small Screens) */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain spider-scroll p-4 sm:p-[28px] pb-[max(24px,env(safe-area-inset-bottom))] grid grid-cols-1 md:grid-cols-3 gap-[16px] sm:gap-[20px]">
        {/* Option 1: Fill in manually */}
        <div className="bg-white rounded-[16px] border border-[#dce4ef] p-[24px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] flex flex-col justify-between min-h-[340px]">
          <div className="flex flex-col gap-[14px]">
            <div
              className="w-[52px] h-[52px] rounded-[14px] flex items-center justify-center shadow-[0px_6px_14px_rgba(11,35,73,0.22)]"
              style={{
                backgroundImage:
                  "linear-gradient(145deg, rgb(25,52,96) 0%, rgb(10,23,48) 100%)",
              }}
            >
              <img
                src={newRequestAsset("icon-request-edit.svg")}
                alt=""
                width={24}
                height={24}
                className="w-[24px] h-[24px]"
              />
            </div>
            <div>
              <h3 className="text-[17px] font-bold text-[#061426] leading-snug">
                {t("Fill in manually", "إدخال البيانات يدوياً")}
              </h3>
              <p className="mt-1.5 text-[13px] font-medium text-[#4e5e75] leading-[19px]">
                {t(
                  "Enter the shipment details yourself on one page, section by section.",
                  "أدخل تفاصيل الشحنة بنفسك في صفحة واحدة، قسماً بعد قسم."
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartManual}
            className="mt-6 w-full h-[40px] rounded-[8px] border-[1.5px] border-[#061529] bg-white hover:bg-slate-50 text-[14px] font-bold text-[#061426] transition-colors cursor-pointer"
          >
            {t("Start manually", "البدء يدوياً")}
          </button>
        </div>

        {/* Option 2: Upload packing list */}
        <div className="bg-white rounded-[16px] border border-[#dce4ef] p-[24px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] flex flex-col justify-between min-h-[340px]">
          <div className="flex flex-col gap-[14px]">
            <div
              className="w-[52px] h-[52px] rounded-[14px] flex items-center justify-center shadow-[0px_6px_14px_rgba(37,99,235,0.26)]"
              style={{
                backgroundImage:
                  "linear-gradient(145deg, rgb(37,99,235) 0%, rgb(79,70,229) 100%)",
              }}
            >
              <img
                src={newRequestAsset("icon-upload.svg")}
                alt=""
                width={24}
                height={24}
                className="w-[24px] h-[24px]"
              />
            </div>
            <div>
              <h3 className="text-[17px] font-bold text-[#061426] leading-snug">
                {t("Upload packing list", "رفع قائمة التعبئة (Packing List)")}
              </h3>
              <p className="mt-1.5 text-[13px] font-medium text-[#4e5e75] leading-[19px]">
                {t(
                  "We read the cargo details from your packing list. You only complete what it doesn't include.",
                  "نقرأ تفاصيل البضاعة تلقائياً من قائمة التعبئة، وتستكمل فقط البيانات الناقصة."
                )}
              </p>
            </div>

            {/* Interactive Drop Zone */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.xlsx,.xls,.csv,.png,.jpg,.jpeg"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFilePick(e.dataTransfer.files?.[0]);
              }}
              className={`w-full rounded-[12px] border-[1.5px] border-dashed py-[16px] px-4 flex flex-col items-center justify-center gap-[5px] transition-colors cursor-pointer ${
                isDragging
                  ? "border-[#0062e6] bg-[#e6f0ff]"
                  : "border-[#93b8f3] bg-[#f4f8ff] hover:bg-[#ebf3ff]"
              }`}
            >
              <img
                src={newRequestAsset("icon-upload1.svg")}
                alt=""
                width={20}
                height={20}
                className="w-[20px] h-[20px]"
              />
              <span className="text-[12.5px] font-bold text-[#0050c4]">
                {t("Drag your packing list here", "اسحب قائمة التعبئة هنا")}
              </span>
              <span className="text-[11.5px] font-medium text-[#4e5e75]">
                {t("or browse your files", "أو تصفح ملفاتك")}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-6 w-full h-[40px] rounded-[8px] bg-[#f1a037] hover:bg-[#e19127] active:scale-[0.985] text-[14px] font-bold text-[#061529] shadow-[0px_4px_12px_rgba(241,160,55,0.28)] transition-all cursor-pointer"
          >
            {t("Upload packing list", "رفع قائمة التعبئة")}
          </button>
        </div>

        {/* Option 3: Use a previous shipment */}
        <div className="bg-white rounded-[16px] border border-[#dce4ef] p-[24px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] flex flex-col justify-between min-h-[340px]">
          <div className="flex flex-col gap-[14px]">
            <div
              className="w-[52px] h-[52px] rounded-[14px] flex items-center justify-center shadow-[0px_6px_14px_rgba(14,82,150,0.24)]"
              style={{
                backgroundImage:
                  "linear-gradient(145deg, rgb(14,102,181) 0%, rgb(9,54,107) 100%)",
              }}
            >
              <img
                src={newRequestAsset("icon-clock.svg")}
                alt=""
                width={24}
                height={24}
                className="w-[24px] h-[24px]"
              />
            </div>
            <div>
              <h3 className="text-[17px] font-bold text-[#061426] leading-snug">
                {t("Use a previous shipment", "استخدام شحنة سابقة")}
              </h3>
              <p className="mt-1.5 text-[13px] font-medium text-[#4e5e75] leading-[19px]">
                {t(
                  "Search your past shipments, copy one and change only what's different.",
                  "ابحث في شحناتك السابقة وانسخ إحداها وعدّل فقط ما تغيّر."
                )}
              </p>
            </div>

            {/* Most recent shipment preview pill */}
            {mostRecent ? (
              <div className="rounded-[10px] border border-[#dce4ef] bg-[#f8fafd] px-[13px] py-[11px]">
                <p className="text-[12px] font-bold text-[#061426]">
                  {t(`Most recent: ${mostRecent.code}`, `الأحدث: ${mostRecent.code}`)}
                </p>
                <p className="text-[11.5px] font-medium text-[#4e5e75] mt-0.5 truncate">
                  {isArabic
                    ? `${mostRecent.originAr} ← ${mostRecent.destinationAr} · ${
                        mostRecent.mode === "air"
                          ? "جوي"
                          : mostRecent.mode === "road"
                          ? "بري"
                          : "بحري"
                      } ${mostRecent.subMode || ""}`
                    : `${mostRecent.originEn} → ${mostRecent.destinationEn} · ${
                        mostRecent.mode === "air"
                          ? "Air"
                          : mostRecent.mode === "road"
                          ? "Road"
                          : "Sea"
                      } ${mostRecent.subMode || ""}`}
                </p>
              </div>
            ) : (
              <div className="rounded-[10px] border border-dashed border-[#dce4ef] bg-[#f8fafd] px-[13px] py-[11px]">
                <p className="text-[12px] font-semibold text-[#4e5e75]">
                  {t(
                    "Your past shipments will appear here after your first request.",
                    "ستظهر شحناتك السابقة هنا بعد إرسال أول طلب شحن."
                  )}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!hasPreviousShipments || !mostRecent}
            onClick={onChoosePrevious}
            className="mt-6 w-full h-[40px] rounded-[8px] border-[1.5px] border-[#061529] bg-white hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed text-[14px] font-bold text-[#061426] transition-colors cursor-pointer"
          >
            {t("Choose a shipment", "اختر شحنة")}
          </button>
        </div>
      </div>
    </div>
  );
}

interface PreviousShipmentPickerProps {
  shipments: ClientHomeRequestCardModel[];
  onBack: () => void;
  onCancel: () => void;
  onSelectShipment: (shipment: ClientHomeRequestCardModel) => void;
}

export function NewRequestPreviousPicker({
  shipments,
  onBack,
  onCancel,
  onSelectShipment,
}: PreviousShipmentPickerProps) {
  const { isArabic, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<"all" | ClientTransportMode>("all");
  const [selectedId, setSelectedId] = useState<string>(shipments[0]?.id || "");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shipments.filter((s) => {
      if (modeFilter !== "all" && s.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.reference.toLowerCase().includes(q) ||
        s.originEn.toLowerCase().includes(q) ||
        s.destinationEn.toLowerCase().includes(q) ||
        s.cargoNameEn.toLowerCase().includes(q) ||
        s.cargoNameAr.includes(q)
      );
    });
  }, [shipments, query, modeFilter]);

  const selectedItem =
    filtered.find((s) => s.id === selectedId) || filtered[0] || null;

  const modeThumb: Record<ClientTransportMode, string> = {
    sea: clientHomeAsset("transport-image-sea-png-locked-asset.webp"),
    road: clientHomeAsset("transport-image-road-png-locked-asset.webp"),
    air: clientHomeAsset("transport-image-air-png-locked-asset.webp"),
  };

  const modeBand: Record<ClientTransportMode, string> = {
    sea: clientHomeAsset("shipment-band.webp"),
    road: clientHomeAsset("shipment-band1.webp"),
    air: clientHomeAsset("shipment-band2.webp"),
  };

  return (
    <div className="w-full max-w-[1180px] h-[100dvh] sm:h-auto sm:max-h-[90dvh] rounded-none sm:rounded-[20px] overflow-hidden bg-[#f4f7fb] shadow-[0px_24px_64px_rgba(6,21,41,0.32)] border-0 sm:border border-white/80 flex flex-col my-auto">
      {/* Header */}
      <div className="shrink-0 bg-white px-4 sm:px-[28px] py-[14px] sm:py-[18px] border-b border-[#e2e8f0] flex items-center gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onBack}
          className="h-[36px] px-3 rounded-[8px] text-[14px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 transition-colors cursor-pointer shrink-0"
        >
          {t("Back", "رجوع")}
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="text-[20px] font-bold leading-[28px] text-[#061426]">
            {t("Use a previous shipment", "استخدام شحنة سابقة")}
          </h2>
          <p className="text-[13px] font-medium text-[#4e5e75] truncate">
            {t(
              "Pick a shipment to copy its details into a new request. You can change anything before sending.",
              "اختر شحنة لنسخ تفاصيلها في طلب جديد. يمكنك تعديل أي بيان قبل الإرسال."
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label={t("Close", "إغلاق")}
          className="w-[40px] h-[40px] rounded-[10px] border border-[#dce4ef] bg-white hover:bg-slate-50 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <img src={newRequestAsset("icon-x.svg")} alt="" width={16} height={16} className="w-[16px] h-[16px]" />
        </button>
      </div>

      {/* Search & Mode Filter */}
      <div className="px-6 sm:px-[28px] pt-[18px] pb-[12px] flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
        <div className="flex-1">
          <label className="block text-[12px] font-bold text-[#061426] mb-1.5">
            {t("Search", "بحث")}
          </label>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              "Search by request ID, route, cargo or your shipment code",
              "ابحث برقم الطلب أو المسار أو البضاعة أو كود الشحنة"
            )}
            className="w-full h-[40px] px-4 rounded-[10px] bg-white border-[1.5px] border-[#0062e6]/70 focus:border-[#0062e6] focus:outline-none text-[13.5px] text-[#061426]"
          />
        </div>
        <div className="flex items-center gap-[6px] shrink-0">
          {(["all", "sea", "air", "road"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`h-[34px] px-[14px] rounded-full text-[12.5px] font-bold border transition-colors cursor-pointer ${
                modeFilter === m
                  ? "bg-[#e8f1ff] border-[#0062e6] text-[#0050c4]"
                  : "bg-white border-[#d0d9e6] text-[#33445c] hover:bg-slate-50"
              }`}
            >
              {m === "all"
                ? t("All", "الكل")
                : m === "sea"
                ? t("Sea", "بحري")
                : m === "air"
                ? t("Air", "جوي")
                : t("Road", "بري")}
            </button>
          ))}
        </div>
      </div>

      {/* Selectable Shipment List */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain spider-scroll px-4 sm:px-[28px] pb-4 space-y-2.5">
        <p className="text-[12px] font-semibold text-[#4e5e75]">
          {t("Recent shipments", "الشحنات الأخيرة")}
        </p>

        {filtered.map((s) => {
          const isSel = selectedItem?.id === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedId(s.id)}
              className={`w-full text-start rounded-[16px] p-[4px] transition-all cursor-pointer ${
                isSel
                  ? "bg-[#0062e6]/12 ring-2 ring-[#0062e6]"
                  : "hover:bg-white/70"
              }`}
            >
              <div className="flex flex-col md:flex-row items-stretch rounded-[14px] overflow-hidden bg-white border border-[#dce4ef] shadow-xs">
                <div className="flex items-center gap-3 px-4 py-3 md:w-[230px] shrink-0">
                  <div className="w-[74px] h-[50px] overflow-hidden shrink-0">
                    <img
                      src={modeThumb[s.mode]}
                      alt=""
                      className="w-full h-full object-contain mix-blend-multiply"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-bold text-[#061426] truncate">
                      {s.code}
                    </p>
                    <p className="text-[11px] font-mono text-[#2e6bff] truncate">
                      {s.reference}
                    </p>
                    <p className="text-[11px] font-mono text-[#061426] truncate">
                      {s.specsLines[0]}
                    </p>
                  </div>
                </div>

                <div className="relative flex-1 px-4 py-3 flex flex-col justify-center gap-1 overflow-hidden border-t md:border-t-0 md:border-s border-[#e2e8f0]">
                  <img
                    src={modeBand[s.mode]}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover opacity-70 pointer-events-none"
                  />
                  <div className="relative z-10 flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-bold text-[#061426]">
                      {s.mode === "sea"
                        ? t("Sea Freight", "شحن بحري")
                        : s.mode === "air"
                        ? t("Air Freight", "شحن جوي")
                        : t("Road Freight", "شحن بري")}{" "}
                      · {s.direction === "Export" ? t("Export", "تصدير") : t("Import", "استيراد")}
                      {s.subMode ? ` · ${s.subMode}` : ""}
                    </span>
                    <span className="text-[#4e5e75] truncate max-w-[180px]">
                      {isArabic ? s.cargoNameAr : s.cargoNameEn}
                    </span>
                  </div>
                  <div className="relative z-10 flex items-center gap-3 text-[15px] font-bold text-[#061426]">
                    <span className="truncate">
                      {isArabic ? s.originAr : s.originEn}
                    </span>
                    <span className="text-[#4e5e75] font-normal">
                      {isArabic ? "←" : "→"}
                    </span>
                    <span className="truncate">
                      {isArabic ? s.destinationAr : s.destinationEn}
                    </span>
                  </div>
                </div>

                <div className="px-4 py-3 md:w-[200px] shrink-0 flex items-center justify-end border-t md:border-t-0 md:border-s border-[#e2e8f0] bg-slate-50/60">
                  <span className="px-2.5 py-1 rounded-full bg-[#e8edf4] text-[10.5px] font-bold uppercase tracking-wider text-[#33445c]">
                    {isArabic ? s.statusLabelAr : s.statusLabelEn}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Footer */}
      <div className="shrink-0 bg-white px-4 sm:px-[28px] py-[14px] pb-[max(14px,env(safe-area-inset-bottom))] border-t border-[#e2e8f0] flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] font-semibold text-[#4e5e75]">
          {selectedItem
            ? t(
                `1 shipment selected · ${selectedItem.code}`,
                `تم اختيار شحنة واحدة · ${selectedItem.code}`
              )
            : t("Select a shipment to copy", "اختر شحنة للنسخ")}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="h-[40px] px-4 rounded-[8px] text-[14px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 transition-colors cursor-pointer"
          >
            {t("Cancel", "إلغاء")}
          </button>
          <button
            type="button"
            disabled={!selectedItem}
            onClick={() => selectedItem && onSelectShipment(selectedItem)}
            className="h-[40px] px-5 rounded-[8px] bg-[#f1a037] hover:bg-[#e19127] disabled:opacity-50 text-[14px] font-bold text-[#061529] shadow-[0px_4px_12px_rgba(241,160,55,0.28)] transition-all cursor-pointer"
          >
            {t("Use this shipment", "استخدام هذه الشحنة")}
          </button>
        </div>
      </div>
    </div>
  );
}
