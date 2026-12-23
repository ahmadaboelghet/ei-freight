/**
 * @file src/pages/dashboard/provider/ProviderMatchedRfqsTab.tsx
 * @description 100% Figma-matched Provider (Glass) / Matched RFQs (P3)
 *              (Figma section 1393:14991: Default, Filtered Mode, Filtered No Results,
 *               Empty state, EN + AR).
 *              - Header with total available RFQs count
 *              - Search input + Mode dropdown pill + Active filter chips + Clear all
 *              - Glass Ticket Cards (88px) with QUOTE DUE (violet) & SUBMITTED (warm taupe)
 *              - Shared Live updates right panel (#061529)
 */

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { ProviderMatchedRfq } from "./types";
import { clientHomeAsset } from "../client/home/clientHome.types";
import { ProviderLiveUpdatesPanel } from "./ProviderGlassShell";
import { IconSearch } from "../../../components/ui/Icons";
import { PaginationBar } from "../../../components/ui/PaginationBar";
import { usePagination } from "../../../hooks/usePagination";

interface ProviderMatchedRfqsTabProps {
  rfqs: ProviderMatchedRfq[];
  onOpenQuote: (rfq: ProviderMatchedRfq) => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

export function ProviderMatchedRfqsTab({
  rfqs,
  onOpenQuote,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
}: ProviderMatchedRfqsTabProps) {
  const { t, isArabic } = useLanguage();
  const [modeFilter, setModeFilter] = useState<string>("all");
  const [modeMenuOpen, setModeMenuOpen] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>("");

  useEffect(() => {
    if (!modeMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModeMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modeMenuOpen]);

  const filteredRfqs = rfqs.filter((rfq) => {
    const matchesMode = modeFilter === "all" || rfq.mode === modeFilter;
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      rfq.id.toLowerCase().includes(term) ||
      rfq.route.toLowerCase().includes(term) ||
      rfq.origin.toLowerCase().includes(term) ||
      rfq.destination.toLowerCase().includes(term) ||
      rfq.cargo.toLowerCase().includes(term);

    return matchesMode && matchesSearch;
  });

  const activeFiltersCount =
    (searchTerm.trim() ? 1 : 0) + (modeFilter !== "all" ? 1 : 0);

  const pagination = usePagination(filteredRfqs, {
    initialPageSize: 10,
    resetKey: `${modeFilter}|${searchTerm}`,
  });

  const clearAllFilters = () => {
    setSearchTerm("");
    setModeFilter("all");
  };

  const modeDisplayLabel = (mode: string) => {
    switch (mode) {
      case "sea":
        return t("Sea", "بحري");
      case "air":
        return t("Air", "جوي");
      case "road":
        return t("Road", "بري");
      case "multimodal":
        return t("Multimodal", "متعدد الوسائط");
      default:
        return t("All modes", "كل الوسائل");
    }
  };

  return (
    <div
      className="max-w-[1440px] mx-auto px-4 sm:px-[32px] py-[24px] flex flex-col gap-[20px]"
      dir={isArabic ? "rtl" : "ltr"}
    >
      {/* Page Header */}
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-extrabold leading-[36px] tracking-[-0.28px] text-[#061426]">
          {t("Matched RFQs", "الطلبات المطابقة")}
        </h1>
        <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75] mt-1">
          {t(
            `${rfqs.length} requests available in this workspace.`,
            `${rfqs.length} طلبات متاحة في مساحة العمل.`
          )}
        </p>
      </div>

      {/* 2-Column Body: Cards + Live Updates */}
      <div className="flex flex-col xl:flex-row items-start gap-[20px]">
        {/* LEFT COLUMN */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-[16px]">
          {/* Filters Bar */}
          <div className="flex flex-col gap-[10px]">
            <div className="flex flex-wrap items-center gap-[8px]">
              {/* Search Box */}
              <div className="relative w-full sm:w-[320px] h-[40px] bg-white border border-[#8fa3bd] focus-within:border-[#0062e6] rounded-[8px] px-[12px] flex items-center gap-[8px]">
                <span className="text-[#4e5e75] shrink-0">
                  <IconSearch size={17} />
                </span>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t(
                    "Search by RFQ, route, or cargo…",
                    "ابحث برقم الطلب أو المسار أو البضاعة…"
                  )}
                  className="flex-1 min-w-0 bg-transparent text-[13.5px] font-medium text-[#061426] placeholder:text-[#4e5e75] focus:outline-none"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    aria-label={t("Clear search", "مسح البحث")}
                    className="text-[#4e5e75] hover:text-[#061426] font-bold text-sm px-1 cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>

              {/* Mode Filter Pill + Open Menu (Figma 1956:17086) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setModeMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={modeMenuOpen}
                  aria-label={t("Filter by transport mode", "تصفية حسب وسيلة الشحن")}
                  className={`h-[32px] px-[12px] rounded-full border text-[13px] font-semibold inline-flex items-center gap-[4px] cursor-pointer transition-colors ${
                    modeFilter !== "all"
                      ? "bg-[#e8f1ff] border-[#3f9beb] text-[#0050c4]"
                      : "bg-white border-[#d0d9e6] text-[#182436] hover:border-[#8fa3bd]"
                  }`}
                >
                  <span>
                    {modeFilter === "all"
                      ? t("All modes", "كل الوسائل")
                      : `${t("Mode:", "الوسيلة:")} ${modeDisplayLabel(modeFilter)}`}
                  </span>
                  <svg
                    className={`size-[16px] transition-transform ${
                      modeMenuOpen ? "rotate-180" : ""
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </button>

                {modeMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setModeMenuOpen(false)}
                    />
                    <div
                      role="listbox"
                      className="absolute top-[calc(100%+6px)] start-0 z-40 w-[220px] bg-white border border-[#e3e9f1] rounded-[12px] p-[6px] shadow-[0px_8px_24px_0px_rgba(6,20,51,0.16)] flex flex-col gap-[2px]"
                    >
                      {[
                        { value: "all", en: "All modes", ar: "كل الوسائل" },
                        { value: "sea", en: "Sea", ar: "بحري" },
                        { value: "air", en: "Air", ar: "جوي" },
                        { value: "road", en: "Road", ar: "بري" },
                      ].map((opt) => {
                        const selected = modeFilter === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              setModeFilter(opt.value);
                              setModeMenuOpen(false);
                            }}
                            className={`w-full px-[12px] py-[8px] rounded-[8px] flex items-center gap-[8px] text-[14px] font-medium cursor-pointer transition-colors text-start ${
                              selected
                                ? "bg-[#dbe9ff] text-[#0f64ae]"
                                : "text-[#061426] hover:bg-[#f2f5fa]"
                            }`}
                          >
                            <span className="flex-1 truncate">
                              {t(opt.en, opt.ar)}
                            </span>
                            {selected && (
                              <svg
                                className="size-[16px] shrink-0 text-[#0f64ae]"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={2.2}
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M5 13l4 4L19 7"
                                />
                              </svg>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Active Filter Chips Row */}
            {activeFiltersCount > 0 && (
              <div className="flex flex-wrap items-center gap-[8px] text-[12.5px]">
                <span className="font-semibold text-[#4e5e75]">
                  {t(
                    `Active filters: ${activeFiltersCount}`,
                    `عوامل التصفية النشطة: ${activeFiltersCount}`
                  )}
                </span>

                {searchTerm.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e8f1ff] border border-[#3f9beb]/60 text-[#0050c4] font-semibold cursor-pointer hover:bg-[#dcebff]"
                  >
                    <span>
                      {t(`Search: "${searchTerm.trim()}"`, `بحث: "${searchTerm.trim()}"`)}
                    </span>
                    <span className="font-bold">×</span>
                  </button>
                )}

                {modeFilter !== "all" && (
                  <button
                    type="button"
                    onClick={() => setModeFilter("all")}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e8f1ff] border border-[#3f9beb]/60 text-[#0050c4] font-semibold cursor-pointer hover:bg-[#dcebff]"
                  >
                    <span>
                      {t("Mode:", "الوسيلة:")} {modeDisplayLabel(modeFilter)}
                    </span>
                    <span className="font-bold">×</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="font-bold text-[#0050c4] hover:underline px-1 cursor-pointer"
                >
                  {t("Clear all", "مسح الكل")}
                </button>
              </div>
            )}
          </div>

          {/* Cards List or Empty/No-Results */}
          {filteredRfqs.length > 0 ? (
            <div className="flex flex-col gap-[10px]">
              {pagination.pageItems.map((rfq) => {
                const isSubmitted = rfq.hasSubmitted;
                const transportImg =
                  rfq.mode === "air"
                    ? clientHomeAsset("transport-image-air-png-locked-asset.webp")
                    : rfq.mode === "road"
                    ? clientHomeAsset("transport-image-road-png-locked-asset.webp")
                    : clientHomeAsset("transport-image-sea-png-locked-asset.webp");

                const bandBg =
                  rfq.mode === "air"
                    ? clientHomeAsset("shipment-band2.webp")
                    : rfq.mode === "road"
                    ? clientHomeAsset("shipment-band1.webp")
                    : clientHomeAsset("shipment-band.webp");

                const modeTitle =
                  rfq.mode === "air"
                    ? t("Air Freight", "شحن جوي")
                    : rfq.mode === "road"
                    ? t("Road Freight", "شحن بري")
                    : t("Sea Freight", "شحن بحري");

                return (
                  <div key={rfq.id} className="relative py-1">
                    {/* Stage Accent Rail */}
                    <div
                      className={`hidden sm:block absolute start-0 top-[28px] bottom-[28px] w-[3px] rounded-ee-[3px] rounded-se-[3px] z-10 ${
                        isSubmitted ? "bg-[#c4a28b]" : "bg-[#6f5bd3]"
                      }`}
                    />

                    <div
                      onClick={() => onOpenQuote(rfq)}
                      className="w-full rounded-[20px] backdrop-blur-[12px] border border-white/95 shadow-[1px_2px_4px_rgba(10,31,61,0.05),3px_10px_26px_rgba(10,31,61,0.1)] hover:shadow-[2px_12px_30px_rgba(10,31,61,0.14)] transition-all overflow-hidden flex flex-col lg:flex-row lg:h-[88px] cursor-pointer"
                      style={{
                        backgroundImage:
                          "linear-gradient(175deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 38%), linear-gradient(90deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.62) 100%)",
                      }}
                    >
                      {/* Zone 1: Mode Thumbnail + Reference + Weight */}
                      <div className="flex items-center gap-[10px] px-[14px] py-2.5 lg:py-0 lg:w-[235px] shrink-0">
                        <div className="w-[74px] h-[50px] overflow-hidden shrink-0 mix-blend-multiply">
                          <img
                            src={transportImg}
                            alt={modeTitle}
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex flex-col gap-[2px]">
                          <p className="text-[14px] font-bold tracking-[0.14px] text-[#061426] truncate">
                            {rfq.id}
                          </p>
                          <p className="font-mono text-[12px] font-medium tracking-[-0.4px] text-[#061426] truncate">
                            {rfq.weight}
                          </p>
                        </div>
                      </div>

                      {/* Ticket Divider + Notches */}
                      <div className="hidden lg:block relative w-px h-full bg-white/80 shrink-0">
                        <img
                          src={clientHomeAsset("ticket-notch.svg")}
                          alt=""
                          className="absolute -top-[6px] -left-[7.5px] w-[16px] h-[12px]"
                        />
                        <img
                          src={clientHomeAsset("ticket-notch.svg")}
                          alt=""
                          className="absolute -bottom-[6px] -left-[7.5px] w-[16px] h-[12px]"
                        />
                      </div>

                      {/* Zone 2: Shipment Band */}
                      <div className="relative flex-1 min-w-0 px-4 lg:px-[22px] py-2.5 lg:py-0 flex flex-col justify-center gap-[4px] overflow-hidden">
                        <div aria-hidden className="absolute inset-0 pointer-events-none">
                          <img
                            src={bandBg}
                            alt=""
                            decoding="async"
                            className="w-full h-full object-cover opacity-90"
                          />
                          <div className="absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-transparent" />
                        </div>

                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-[6px] text-[13.5px] font-bold text-[#061426]">
                            <img
                              src={clientHomeAsset("icon-ship.svg")}
                              alt=""
                              width={17}
                              height={17}
                              className="w-[17px] h-[17px]"
                            />
                            {modeTitle}
                          </span>
                          <span className="inline-flex items-center gap-[6px] text-[12.5px] font-medium text-[#182436] truncate max-w-[200px]">
                            <img
                              src={clientHomeAsset("icon-cargo.svg")}
                              alt=""
                              width={15}
                              height={15}
                              className="w-[15px] h-[15px] shrink-0"
                            />
                            <span className="truncate">{rfq.cargo}</span>
                          </span>
                        </div>

                        <div className="relative z-10 flex items-center gap-[12px] sm:gap-[16px]">
                          <p className="text-[15px] sm:text-[17px] font-bold tracking-[-0.09px] text-[#061426] truncate max-w-[38%]">
                            {rfq.origin}
                          </p>
                          <div className="flex-1 min-w-[60px] flex items-center gap-1">
                            <span className="w-[7px] h-[7px] rounded-full border-2 border-[#061426] bg-white shrink-0" />
                            <div className="flex-1 h-[2px] bg-[#061426]/65" />
                            <span className="w-[32px] h-[32px] rounded-full bg-white border border-[#d0d9e6] shadow-xs flex items-center justify-center shrink-0">
                              <img
                                src={clientHomeAsset("icon-ship.svg")}
                                alt=""
                                width={16}
                                height={16}
                                className="w-[16px] h-[16px]"
                              />
                            </span>
                            <div className="flex-1 border-t-[2px] border-dashed border-[#6b7f9e]" />
                            <span className="w-[7px] h-[7px] rounded-full bg-[#061426] shrink-0" />
                          </div>
                          <p className="text-[15px] sm:text-[17px] font-bold tracking-[-0.09px] text-[#061426] truncate max-w-[38%] text-end">
                            {rfq.destination}
                          </p>
                        </div>
                      </div>

                      {/* Ticket Divider + Notches */}
                      <div className="hidden lg:block relative w-px h-full bg-white/80 shrink-0">
                        <img
                          src={clientHomeAsset("ticket-notch.svg")}
                          alt=""
                          className="absolute -top-[6px] -left-[7.5px] w-[16px] h-[12px]"
                        />
                        <img
                          src={clientHomeAsset("ticket-notch.svg")}
                          alt=""
                          className="absolute -bottom-[6px] -left-[7.5px] w-[16px] h-[12px]"
                        />
                      </div>

                      {/* Zone 3: Status & CTA */}
                      <div
                        className="px-4 lg:px-[18px] py-2.5 lg:py-0 lg:w-[245px] shrink-0 flex flex-row lg:flex-col items-center lg:items-start justify-between lg:justify-center gap-[5px]"
                        style={{
                          backgroundImage:
                            "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.5) 100%)",
                        }}
                      >
                        <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#e8edf4] border border-[#7e8794]/25 text-[10.5px] font-bold tracking-[0.8px] uppercase text-[#33445c]">
                          <span className="w-[5px] h-[5px] bg-[#64748b] shrink-0" />
                          {isSubmitted
                            ? t("SUBMITTED", "تم التقديم")
                            : t("QUOTE DUE", "بانتظار عرضك")}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenQuote(rfq);
                          }}
                          className="lg:w-full h-[32px] px-[18px] rounded-[8px] border border-white/70 text-[13.5px] font-bold text-[#142033] transition-all cursor-pointer shadow-[2px_6px_7px_rgba(10,31,61,0.12)]"
                          style={{
                            backgroundImage: isSubmitted
                              ? "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 50%), linear-gradient(172deg, rgb(225, 203, 187) 0%, rgb(215, 187, 167) 84%)"
                              : "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 50%), linear-gradient(172deg, rgb(188, 173, 237) 0%, rgb(169, 150, 232) 84%)",
                          }}
                        >
                          {isSubmitted
                            ? t("View", "عرض")
                            : t("Quote", "قدّم عرضًا")}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              <PaginationBar
                page={pagination.page}
                totalPages={pagination.totalPages}
                totalItems={pagination.totalItems}
                pageSize={pagination.pageSize}
                startIndex={pagination.startIndex}
                endIndex={pagination.endIndex}
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
                pageSizeOptions={[10, 20, 50]}
                itemLabelEn="RFQs"
                itemLabelAr="طلب"
                hasMore={hasMore}
                loadingMore={loadingMore}
                onLoadMore={onLoadMore}
              />
            </div>
          ) : rfqs.length === 0 ? (
            <div className="bg-white/85 backdrop-blur-[10px] rounded-[18px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] py-16 px-6 flex flex-col items-center justify-center text-center gap-2.5">
              <div className="w-[44px] h-[44px] rounded-[12px] bg-[#eef2f7] flex items-center justify-center text-[#64748b] text-lg">
                ☰
              </div>
              <p className="text-[15px] font-bold text-[#061426]">
                {t("No matching requests", "لا توجد طلبات مطابقة")}
              </p>
              <p className="text-[13px] font-medium text-[#4e5e75]">
                {t(
                  "There is nothing in this queue yet.",
                  "لا توجد طلبات في هذه القائمة حتى الآن."
                )}
              </p>
            </div>
          ) : (
            <div className="bg-white/85 backdrop-blur-[10px] rounded-[18px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] py-16 px-6 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-[44px] h-[44px] rounded-[12px] bg-[#eef2f7] flex items-center justify-center text-[#4e5e75]">
                <IconSearch size={20} />
              </div>
              <p className="text-[15px] font-bold text-[#061426]">
                {t("No matching records", "لا توجد نتائج مطابقة")}
              </p>
              <p className="text-[13px] font-medium text-[#4e5e75]">
                {t(
                  "Adjust or clear one or more filters.",
                  "عدّل أو امسح أحد عوامل التصفية."
                )}
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="h-[38px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13px] font-bold text-[#061426] hover:bg-[#eef2f7] transition-colors cursor-pointer"
              >
                {t("Clear all filters", "مسح كل الفلاتر")}
              </button>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: SHARED LIVE UPDATES PANEL */}
        <ProviderLiveUpdatesPanel
          onAction={() => {
            if (rfqs[0]) onOpenQuote(rfqs[0]);
          }}
        />
      </div>
    </div>
  );
}
