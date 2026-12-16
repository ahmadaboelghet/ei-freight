/**
 * @file src/pages/dashboard/client/new-request/PortAirportPicker.tsx
 * @description Searchable Seaport / Airport / City combobox backed by the 3-layer
 *              `portAirportService` (instant bilingual Master/Curated hubs + live global
 *              UN/LOCODE Seaports & IATA Airports API).
 *              Supports single or multi-select acceptable ports/airports (up to `maxSelections`)
 *              plus free-text custom location fallback, styled cleanly to match the Figma form.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import {
  fetchLocationsForCountry,
  formatTradeLocationLabel,
  getInstantLocationsForCountry,
  TradeLocation,
  TradeLocationType,
} from "../../../../services/portAirportService";

interface PortAirportPickerProps {
  countryCode: string;
  countryEnName?: string;
  locationType: TradeLocationType;
  value: string; // Comma-separated selected locations for clean compatibility
  onChange: (nextValue: string, selectedCodes?: string[]) => void;
  placeholder: string;
  hasError?: boolean;
  multiSelect?: boolean;
  maxSelections?: number;
}

export function PortAirportPicker({
  countryCode,
  countryEnName,
  locationType,
  value,
  onChange,
  placeholder,
  hasError = false,
  multiSelect = true,
  maxSelections = 3,
}: PortAirportPickerProps) {
  const { isArabic, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<TradeLocation[]>(() =>
    getInstantLocationsForCountry(countryCode, locationType)
  );
  const [loadingRemote, setLoadingRemote] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Parse selected items from comma-separated value
  const selectedLabels = useMemo(
    () =>
      value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [value]
  );

  // Load instant bilingual hubs + live global API seaports/airports when country or type changes
  useEffect(() => {
    let cancelled = false;
    if (!countryCode) {
      setOptions([]);
      return;
    }

    const instant = getInstantLocationsForCountry(countryCode, locationType);
    setOptions(instant);
    setLoadingRemote(true);

    fetchLocationsForCountry(countryCode, locationType, countryEnName)
      .then((all) => {
        if (!cancelled) {
          setOptions(all);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRemote(false);
      });

    return () => {
      cancelled = true;
    };
  }, [countryCode, countryEnName, locationType]);

  // Close dropdown on outside click
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 60);
    return options
      .filter(
        (loc) =>
          loc.nameEn.toLowerCase().includes(q) ||
          loc.nameAr.includes(query.trim()) ||
          loc.code.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [options, query]);

  const emitSelection = (labels: string[]) => {
    const matchedCodes = labels
      .map((lbl) => {
        const found = options.find(
          (o) =>
            formatTradeLocationLabel(o, false) === lbl ||
            formatTradeLocationLabel(o, true) === lbl ||
            o.nameEn === lbl ||
            o.nameAr === lbl
        );
        return found?.code || found?.id || "";
      })
      .filter(Boolean);
    onChange(labels.join(", "), matchedCodes);
  };

  const handleToggleOption = (loc: TradeLocation) => {
    const label = formatTradeLocationLabel(loc, isArabic);
    const altLabel = formatTradeLocationLabel(loc, !isArabic);

    if (!multiSelect) {
      emitSelection([label]);
      setQuery("");
      setOpen(false);
      return;
    }

    const exists = selectedLabels.some(
      (s) => s === label || s === altLabel || s === loc.nameEn || s === loc.nameAr
    );
    if (exists) {
      emitSelection(
        selectedLabels.filter(
          (s) => s !== label && s !== altLabel && s !== loc.nameEn && s !== loc.nameAr
        )
      );
    } else if (selectedLabels.length < maxSelections) {
      emitSelection([...selectedLabels, label]);
      setQuery("");
    }
  };

  const handleAddCustom = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    if (!multiSelect) {
      emitSelection([trimmed]);
    } else if (!selectedLabels.includes(trimmed) && selectedLabels.length < maxSelections) {
      emitSelection([...selectedLabels, trimmed]);
    }
    setQuery("");
    setOpen(false);
  };

  const handleRemoveChip = (lbl: string) => {
    emitSelection(selectedLabels.filter((s) => s !== lbl));
  };

  const typeLabel =
    locationType === "airport"
      ? t("airports", "مطارات")
      : locationType === "city"
      ? t("cities", "مدن")
      : t("seaports", "موانئ بحرية");

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Main Input */}
      <div className="relative">
        <input
          type="text"
          value={open ? query : multiSelect ? "" : value}
          onFocus={() => {
            setOpen(true);
            if (!multiSelect) setQuery(value);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
            if (!multiSelect) {
              onChange(e.target.value);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && query.trim()) {
              e.preventDefault();
              if (filteredOptions.length === 1) {
                handleToggleOption(filteredOptions[0]);
              } else {
                handleAddCustom();
              }
            }
          }}
          placeholder={
            multiSelect && selectedLabels.length > 0
              ? selectedLabels.length >= maxSelections
                ? t(`Max ${maxSelections} selected`, `الحد الأقصى ${maxSelections} مواقع`)
                : t(`Add another (${selectedLabels.length}/${maxSelections})…`, `أضف موقعاً آخر (${selectedLabels.length}/${maxSelections})…`)
              : placeholder
          }
          className={`w-full h-[38px] ps-3 pe-8 rounded-[8px] border text-[13px] font-semibold text-[#061426] placeholder:font-medium placeholder:text-[#64748b] focus:outline-none bg-white transition-colors ${
            hasError
              ? "border-rose-500 bg-rose-50/40"
              : "border-[#c9d5e6] focus:border-[#0062e6]"
          }`}
        />
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={t("Toggle locations", "عرض المواقع")}
          className="absolute top-1/2 -translate-y-1/2 end-2 text-[#4e5e75] hover:text-[#061426] p-0.5 cursor-pointer"
        >
          {loadingRemote ? (
            <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-[#c9d5e6] border-t-[#0062e6] animate-spin" />
          ) : (
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" className={`transition-transform ${open ? "rotate-180" : ""}`}>
              <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>

      {/* Selected Chips (Multi-select) */}
      {multiSelect && selectedLabels.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {selectedLabels.map((lbl) => (
            <span
              key={lbl}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#e8f1ff] border border-[#b9cff0] text-[11.5px] font-bold text-[#0b3ea8] max-w-full"
            >
              <span className="truncate">{lbl}</span>
              <button
                type="button"
                onClick={() => handleRemoveChip(lbl)}
                aria-label={t(`Remove ${lbl}`, `إزالة ${lbl}`)}
                className="text-[#0b3ea8]/75 hover:text-[#061426] font-bold ms-0.5 cursor-pointer"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Dropdown List */}
      {open && (
        <div className="absolute z-40 mt-1 w-full max-h-[240px] overflow-y-auto rounded-[10px] bg-white border border-[#c9d5e6] shadow-[0_12px_28px_rgba(10,31,61,0.16)] p-1.5 space-y-0.5">
          <div className="px-2.5 py-1 flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-[#64748b] border-b border-slate-100 mb-1">
            <span>
              {countryCode
                ? t(`${options.length} ${typeLabel} (${countryCode})`, `${options.length} ${typeLabel} (${countryCode})`)
                : t("Select a country first", "اختر الدولة أولاً")}
            </span>
            {loadingRemote && (
              <span className="text-[#0062e6] normal-case font-semibold">
                {t("Syncing global list…", "جارٍ جلب القائمة العالمية…")}
              </span>
            )}
          </div>

          {filteredOptions.length === 0 ? (
            <div className="px-2.5 py-2 text-[12px] text-[#4e5e75] space-y-1.5">
              <p>
                {loadingRemote
                  ? t("Loading ports & airports…", "جارٍ تحميل الموانئ والمطارات…")
                  : t("No exact match in directory.", "لا يوجد تطابق مباشر في الدليل.")}
              </p>
              {query.trim() && (
                <button
                  type="button"
                  onClick={handleAddCustom}
                  className="w-full text-start px-2.5 py-1.5 rounded-[7px] bg-[#e8f1ff] hover:bg-[#dbe9ff] text-[#0050c4] font-bold text-[12px] cursor-pointer"
                >
                  + {t(`Use "${query.trim()}"`, `استخدام "${query.trim()}"`)}
                </button>
              )}
            </div>
          ) : (
            <>
              {filteredOptions.map((loc) => {
                const label = formatTradeLocationLabel(loc, isArabic);
                const isSelected = selectedLabels.some(
                  (s) =>
                    s === label ||
                    s === formatTradeLocationLabel(loc, !isArabic) ||
                    s === loc.nameEn ||
                    s === loc.nameAr
                );
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => handleToggleOption(loc)}
                    className={`w-full text-start px-2.5 py-1.5 rounded-[7px] flex items-center justify-between gap-2 text-[12.5px] transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#e8f1ff] text-[#0b3ea8] font-bold"
                        : "text-[#061426] font-medium hover:bg-[#f2f5fa]"
                    }`}
                  >
                    <span className="truncate">
                      {isArabic ? loc.nameAr : loc.nameEn}
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {loc.code && loc.type !== "city" && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[#4e5e75] font-mono text-[10.5px] font-bold">
                          {loc.code}
                        </span>
                      )}
                      {isSelected && <span className="text-[#0062e6]">✓</span>}
                    </span>
                  </button>
                );
              })}

              {query.trim() &&
                !filteredOptions.some(
                  (o) =>
                    o.nameEn.toLowerCase() === query.trim().toLowerCase() ||
                    o.nameAr === query.trim()
                ) && (
                  <button
                    type="button"
                    onClick={handleAddCustom}
                    className="w-full text-start px-2.5 py-1.5 rounded-[7px] border-t border-slate-100 mt-1 text-[#0050c4] hover:bg-[#f2f5fa] font-bold text-[12px] cursor-pointer"
                  >
                    + {t(`Use custom: "${query.trim()}"`, `إضافة مخصص: "${query.trim()}"`)}
                  </button>
                )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
