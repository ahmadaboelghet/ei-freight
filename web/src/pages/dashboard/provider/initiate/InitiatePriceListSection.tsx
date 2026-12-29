/**
 * @file src/pages/dashboard/provider/initiate/InitiatePriceListSection.tsx
 * @description Available Price List section: Manual entry rate table & Upload rate sheet dropzone.
 */

import React from "react";
import { providerInitiateAsset } from "../providerRfqAssets";
import {
  GLASS_CARD_STYLE,
  GlassInputField,
  PriceListRow,
} from "./initiateOfferShared";

interface InitiatePriceListSectionProps {
  t: (en: string, ar: string) => string;
  priceListMode: "manual" | "upload";
  setPriceListMode: (mode: "manual" | "upload") => void;
  priceListRows: PriceListRow[];
  setPriceListRows: React.Dispatch<React.SetStateAction<PriceListRow[]>>;
  editingRowId: string | null;
  setEditingRowId: (id: string | null) => void;
  uploadedSheet: { name: string; meta: string } | null;
  setUploadedSheet: (sheet: { name: string; meta: string } | null) => void;
  priceListName: string;
  setPriceListName: (v: string) => void;
  priceListValidFrom: string;
  setPriceListValidFrom: (v: string) => void;
  priceListValidUntil: string;
  setPriceListValidUntil: (v: string) => void;
  priceListNotes: string;
  setPriceListNotes: (v: string) => void;
  priceSheetFileRef: React.RefObject<HTMLInputElement>;
  handleAddPriceListRow: () => void;
  handleDuplicatePriceListRow: (row: PriceListRow) => void;
  handleUpdatePriceListRow: (
    id: string,
    field: keyof PriceListRow,
    value: string
  ) => void;
}

export function InitiatePriceListSection({
  t,
  priceListMode,
  setPriceListMode,
  priceListRows,
  setPriceListRows,
  editingRowId,
  setEditingRowId,
  uploadedSheet,
  setUploadedSheet,
  priceListName,
  setPriceListName,
  priceListValidFrom,
  setPriceListValidFrom,
  priceListValidUntil,
  setPriceListValidUntil,
  priceListNotes,
  setPriceListNotes,
  priceSheetFileRef,
  handleAddPriceListRow,
  handleDuplicatePriceListRow,
  handleUpdatePriceListRow,
}: InitiatePriceListSectionProps) {
  return (
  <div
    className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[16px] w-full"
    style={GLASS_CARD_STYLE}
  >
    <div className="flex flex-col gap-[2px]">
      <h2 className="font-bold text-[16px] text-[#061426]">
        {t("Price list", "قائمة الأسعار")}
      </h2>
      <p className="font-medium text-[12px] text-[#4e5d72]">
        {priceListMode === "manual"
          ? t(
              "Enter your port-to-port rates directly or duplicate and edit lines.",
              "أدخل أسعارك من ميناء لميناء مباشرة أو انسخ وعدّل الصفوف."
            )
          : t(
              "Upload your existing rate sheet.",
              "ارفع ملف جدول الأسعار الحالي."
            )}
      </p>
    </div>

    {/* Toolbar */}
    <div className="flex flex-wrap items-center justify-between gap-[12px] w-full">
      <div className="flex flex-wrap items-center gap-[8px]">
        <button
          type="button"
          onClick={() => setPriceListMode("manual")}
          className={`inline-flex items-center gap-[8px] pl-[14px] pr-[16px] py-[10px] rounded-[12px] border text-[14px] cursor-pointer transition-all ${
            priceListMode === "manual"
              ? "bg-[#e3edfd] border-[#2f6bff] border-[1.5px] font-bold text-[#0b3ea8]"
              : "bg-[#ffffffe6] border-[#d0d9e6] font-semibold text-[#142033]"
          }`}
        >
          {priceListMode === "manual" && (
            <img
              src={providerInitiateAsset("chip-check.svg")}
              alt=""
              className="size-[16px]"
            />
          )}
          <span>{t("Manual entry", "إدخال يدوي")}</span>
        </button>

        <button
          type="button"
          onClick={() => setPriceListMode("upload")}
          className={`inline-flex items-center gap-[8px] pl-[14px] pr-[16px] py-[10px] rounded-[12px] border text-[14px] cursor-pointer transition-all ${
            priceListMode === "upload"
              ? "bg-[#e3edfd] border-[#2f6bff] border-[1.5px] font-bold text-[#0b3ea8]"
              : "bg-[#ffffffe6] border-[#d0d9e6] font-semibold text-[#142033]"
          }`}
        >
          {priceListMode === "upload" && (
            <img
              src={providerInitiateAsset("chip-check.svg")}
              alt=""
              className="size-[16px]"
            />
          )}
          <span>{t("Upload file", "رفع ملف")}</span>
        </button>
      </div>

      {priceListMode === "manual" && (
        <div className="flex flex-wrap items-center gap-[8px]">
          <button
            type="button"
            onClick={() => setPriceListMode("upload")}
            className="h-[40px] px-[20px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white font-bold text-[14px] cursor-pointer transition-colors"
          >
            {t("Upload rate sheet", "رفع ملف الأسعار")}
          </button>
          <button
            type="button"
            onClick={handleAddPriceListRow}
            className="h-[40px] px-[20px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white font-bold text-[14px] cursor-pointer transition-colors"
          >
            {t("+ Add entry", "+ إضافة صف")}
          </button>
        </div>
      )}
    </div>

    {priceListMode === "manual" ? (
      /* Editable Rate Table */
      <div className="bg-[#ffffffb3] border border-[#d5dde8] rounded-[12px] overflow-x-auto w-full">
        <div className="min-w-[1050px]">
          <div className="bg-[#f1f5fa] px-[12px] py-[10px] grid grid-cols-[190px_190px_90px_130px_100px_80px_110px_150px_1fr] gap-2 font-bold text-[12px] text-[#4e5d72]">
            <span>{t("Origin", "المنشأ")}</span>
            <span>{t("Destination", "الوجهة")}</span>
            <span>{t("Mode", "الوسيلة")}</span>
            <span>{t("Container / unit", "الحاوية / الوحدة")}</span>
            <span>{t("Price", "السعر")}</span>
            <span>{t("Currency", "العملة")}</span>
            <span>{t("Valid until", "صالح حتى")}</span>
            <span>{t("Service", "الخدمة")}</span>
            <span />
          </div>

          {priceListRows.map((row) => {
            const isEditing = editingRowId === row.id;
            return (
              <div
                key={row.id}
                className={`border-t border-[#e3e9f1] px-[12px] py-[8px] grid grid-cols-[190px_190px_90px_130px_100px_80px_110px_150px_1fr] gap-2 items-center ${
                  isEditing ? "bg-[#eef3fd]" : ""
                }`}
              >
                {isEditing ? (
                  <>
                    <input
                      type="text"
                      value={row.origin}
                      onChange={(e) =>
                        handleUpdatePriceListRow(
                          row.id,
                          "origin",
                          e.target.value
                        )
                      }
                      className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                    />
                    <input
                      type="text"
                      value={row.destination}
                      onChange={(e) =>
                        handleUpdatePriceListRow(
                          row.id,
                          "destination",
                          e.target.value
                        )
                      }
                      className="bg-white border-[1.5px] border-[#2f6bff] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                    />
                    <input
                      type="text"
                      value={row.mode}
                      onChange={(e) =>
                        handleUpdatePriceListRow(
                          row.id,
                          "mode",
                          e.target.value
                        )
                      }
                      className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                    />
                    <input
                      type="text"
                      value={row.unit}
                      onChange={(e) =>
                        handleUpdatePriceListRow(
                          row.id,
                          "unit",
                          e.target.value
                        )
                      }
                      className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                    />
                    <input
                      type="text"
                      value={row.price}
                      onChange={(e) =>
                        handleUpdatePriceListRow(
                          row.id,
                          "price",
                          e.target.value
                        )
                      }
                      className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                    />
                    <input
                      type="text"
                      value={row.currency}
                      onChange={(e) =>
                        handleUpdatePriceListRow(
                          row.id,
                          "currency",
                          e.target.value
                        )
                      }
                      className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                    />
                    <input
                      type="text"
                      value={row.validUntil}
                      onChange={(e) =>
                        handleUpdatePriceListRow(
                          row.id,
                          "validUntil",
                          e.target.value
                        )
                      }
                      className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                    />
                    <input
                      type="text"
                      value={row.service}
                      onChange={(e) =>
                        handleUpdatePriceListRow(
                          row.id,
                          "service",
                          e.target.value
                        )
                      }
                      className="bg-white border border-[#c9d4e3] rounded-[8px] px-[8px] py-[6px] text-[12px] font-semibold text-[#142033] w-full"
                    />
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-[13px] text-[#142033] truncate">
                      {row.origin}
                    </span>
                    <span className="font-semibold text-[13px] text-[#142033] truncate">
                      {row.destination}
                    </span>
                    <span className="font-semibold text-[13px] text-[#142033]">
                      {row.mode}
                    </span>
                    <span className="font-semibold text-[13px] text-[#142033]">
                      {row.unit}
                    </span>
                    <span className="font-bold text-[13px] text-[#142033]">
                      {row.price}
                    </span>
                    <span className="font-semibold text-[13px] text-[#142033]">
                      {row.currency}
                    </span>
                    <span className="font-semibold text-[13px] text-[#142033]">
                      {row.validUntil}
                    </span>
                    <span className="font-semibold text-[13px] text-[#142033] truncate">
                      {row.service}
                    </span>
                  </>
                )}

                {/* Row actions */}
                <div className="flex items-center justify-end gap-[4px]">
                  <button
                    type="button"
                    onClick={() => handleDuplicatePriceListRow(row)}
                    title={t("Duplicate", "نسخ")}
                    className="bg-white border border-[#d5dde8] hover:border-[#2f6bff] rounded-[8px] size-[32px] flex items-center justify-center cursor-pointer"
                  >
                    <svg
                      className="size-[15px] text-[#33445c]"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.8}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingRowId(isEditing ? null : row.id)
                    }
                    title={isEditing ? t("Done", "تم") : t("Edit", "تعديل")}
                    className={`border rounded-[8px] size-[32px] flex items-center justify-center cursor-pointer ${
                      isEditing
                        ? "bg-[#2f6bff] border-[#2f6bff] text-white"
                        : "bg-white border-[#d5dde8] hover:border-[#2f6bff] text-[#33445c]"
                    }`}
                  >
                    <svg
                      className="size-[15px]"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.8}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPriceListRows((prev) =>
                        prev.filter((r) => r.id !== row.id)
                      )
                    }
                    title={t("Delete", "حذف")}
                    className="bg-white border border-[#d5dde8] hover:border-[#dc2626] rounded-[8px] size-[32px] flex items-center justify-center cursor-pointer"
                  >
                    <img
                      src={providerInitiateAsset("icon-x.svg")}
                      alt=""
                      className="size-[15px]"
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    ) : (
      /* Upload File Mode */
      <div className="flex flex-col gap-[14px] w-full">
        <input
          ref={priceSheetFileRef}
          type="file"
          accept=".xlsx,.xls,.csv,.pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 10 * 1024 * 1024) {
              alert(
                t(
                  "File exceeds the 10 MB limit. Please select a smaller file.",
                  "حجم الملف يتجاوز الحد الأقصى 10 ميجابايت. يرجى اختيار ملف أصغر."
                )
              );
              e.target.value = "";
              return;
            }
            setUploadedSheet({
              name: f.name,
              meta: `${Math.max(1, Math.round(f.size / 1024))} KB · ${t(
                "uploaded just now",
                "تم الرفع الآن"
              )}`,
            });
          }}
        />

        <button
          type="button"
          onClick={() => priceSheetFileRef.current?.click()}
          className="bg-[#f2f5fa] border border-dashed border-[#d0d9e6] hover:border-[#2f6bff] rounded-[14px] p-[24px] flex flex-col items-center justify-center gap-[8px] w-full cursor-pointer transition-colors"
        >
          <svg
            className="size-[24px] text-[#4e5e75]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.75}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
            />
          </svg>
          <div className="flex items-center gap-[4px] text-[14px]">
            <span className="font-medium text-[#061426]">
              {t(
                "Drag and drop files here, or",
                "اسحب الملفات وأفلتها هنا، أو"
              )}
            </span>
            <span className="font-bold text-[#0050c4]">
              {t("Choose file", "اختر ملفًا")}
            </span>
          </div>
          <span className="font-semibold text-[12px] text-[#4e5e75]">
            {t(
              ".xlsx, .xls, .csv, or .pdf, maximum 10 MB per file.",
              ".xlsx أو .xls أو .csv أو .pdf، بحد أقصى 10 ميجابايت لكل ملف."
            )}
          </span>
        </button>

        {uploadedSheet && (
          <div className="bg-[#ffffffe6] border border-[#d5dde8] rounded-[12px] px-[14px] py-[12px] flex items-center gap-[12px] w-full">
            <svg
              className="size-[20px] text-[#2f6bff] shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.8}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <div className="flex-1 min-w-0 flex flex-col gap-[2px]">
              <span className="font-bold text-[14px] text-[#142033] truncate">
                {uploadedSheet.name}
              </span>
              <span className="font-medium text-[12px] text-[#4e5d72]">
                {uploadedSheet.meta}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setUploadedSheet(null)}
              className="h-[36px] px-[16px] rounded-[8px] font-bold text-[13px] text-[#061426] hover:bg-[#e8edf4] cursor-pointer transition-colors"
            >
              {t("Remove", "حذف")}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-[14px] w-full">
          <GlassInputField
            label={t("Price list name", "اسم قائمة الأسعار")}
            value={priceListName}
            onChange={setPriceListName}
          />
          <GlassInputField
            label={t("Valid from", "صالح من")}
            value={priceListValidFrom}
            onChange={setPriceListValidFrom}
          />
          <GlassInputField
            label={t("Valid until", "صالح حتى")}
            value={priceListValidUntil}
            onChange={setPriceListValidUntil}
          />
        </div>

        <GlassInputField
          label={t(
            "Notes for Spider (optional)",
            "ملاحظات لـ Spider (اختياري)"
          )}
          value={priceListNotes}
          onChange={setPriceListNotes}
        />

        <p className="font-medium text-[12px] text-[#4e5d72]">
          {t(
            "Accepted: .xlsx, .xls, .csv, .pdf · up to 10 MB",
            "الملفات المقبولة: .xlsx, .xls, .csv, .pdf · حتى 10 ميجابايت"
          )}
        </p>
      </div>
    )}
  </div>
  );
}
