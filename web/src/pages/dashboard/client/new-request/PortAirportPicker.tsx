/**
 * @file src/pages/dashboard/client/new-request/PortAirportPicker.tsx
 * @description Controlled searchable Seaport / Airport / City combobox backed by
 *              `portAirportService` (instant bilingual hubs + live global UN/LOCODE & IATA API).
 *              Supports single or multi-select across one or multiple allowed location types
 *              (e.g. Road arrival: ["city", "port", "airport"], Road departure: ["city", "port"])
 *              and preserves exact selection order (`selectedLocations[0]` drives Export hub checks).
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { ALL_WORLD_COUNTRIES } from "../../../../features/auth/domain/countries";
import {
  fetchLocationsForCountry,
  getInstantLocationsForCountry,
  TradeLocation,
  TradeLocationType,
} from "../../../../services/portAirportService";
import { SelectedTradeLocation } from "./newRequestFormLogic";

interface PortAirportPickerProps {
  countryCode: string;
  countryEnName?: string;
  locationTypes: TradeLocationType | TradeLocationType[];
  selectedLocations: SelectedTradeLocation[];
  onChangeLocations: (next: SelectedTradeLocation[]) => void;
  placeholder: string;
  hasError?: boolean;
  multiSelect?: boolean;
  maxSelections?: number;
  disabled?: boolean;
  highlightFirstAsHubRule?: boolean;
}

function toSelected(loc: TradeLocation): SelectedTradeLocation {
  return {
    id: loc.id,
    code: loc.code || loc.id,
    nameEn: loc.nameEn,
    nameAr: loc.nameAr || loc.nameEn,
    type: loc.type,
    countryCode: loc.countryCode,
  };
}

function isSameLocation(a: SelectedTradeLocation, b: TradeLocation | SelectedTradeLocation): boolean {
  if (a.id && b.id && a.id === b.id) return true;
  if (a.code && b.code && a.code.length >= 3 && a.code.toUpperCase() === b.code.toUpperCase()) {
    return true;
  }
  return a.nameEn.toLowerCase() === b.nameEn.toLowerCase() && a.type === b.type;
}

export function PortAirportPicker({
  countryCode,
  countryEnName,
  locationTypes,
  selectedLocations,
  onChangeLocations,
  placeholder,
  hasError = false,
  multiSelect = true,
  maxSelections = 10,
  disabled = false,
  highlightFirstAsHubRule = false,
}: PortAirportPickerProps) {
  const { isArabic, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [options, setOptions] = useState<TradeLocation[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const countryObj = useMemo(
    () => ALL_WORLD_COUNTRIES.find((c) => c.code === countryCode),
    [countryCode]
  );

  const closeDropdown = (returnFocus = false) => {
    setOpen(false);
    setQuery("");
    setActiveIndex(-1);
    if (returnFocus) {
      inputRef.current?.focus();
    }
  };

  const typesKey = Array.isArray(locationTypes) ? locationTypes.join(",") : locationTypes;
  const typesList = useMemo<TradeLocationType[]>(
    () => typesKey.split(",").filter(Boolean) as TradeLocationType[],
    [typesKey]
  );

  // Merge instant + remote locations for every allowed location type
  useEffect(() => {
    let cancelled = false;
    if (!countryCode) {
      setOptions([]);
      return;
    }

    const mergeUnique = (lists: TradeLocation[][]): TradeLocation[] => {
      const seen = new Set<string>();
      const out: TradeLocation[] = [];
      for (const list of lists) {
        for (const loc of list) {
          const key = `${loc.type}:${(loc.code || loc.id).toUpperCase()}:${loc.nameEn.toLowerCase()}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push(loc);
        }
      }
      return out;
    };

    const instant = mergeUnique(
      typesList.map((lt) => getInstantLocationsForCountry(countryCode, lt))
    );
    setOptions(instant);
    setLoadingRemote(true);

    Promise.all(
      typesList.map((lt) => fetchLocationsForCountry(countryCode, lt, countryEnName))
    )
      .then((results) => {
        if (!cancelled) {
          setOptions(mergeUnique(results));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRemote(false);
      });

    return () => {
      cancelled = true;
    };
  }, [countryCode, countryEnName, typesList]);

  // Close dropdown on outside click and clear search text
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rawQ = query.trim();
    if (!q) return options.slice(0, 75);
    const countryEn = (countryObj?.en || countryEnName || "").toLowerCase();
    const countryAr = countryObj?.ar || "";
    return options
      .filter(
        (loc) =>
          loc.nameEn.toLowerCase().includes(q) ||
          loc.nameAr.includes(rawQ) ||
          loc.code.toLowerCase().includes(q) ||
          loc.countryCode.toLowerCase().includes(q) ||
          (countryEn && countryEn.includes(q)) ||
          (countryAr && countryAr.includes(rawQ)) ||
          loc.type.toLowerCase().includes(q)
      )
      .slice(0, 75);
  }, [options, query, countryObj, countryEnName]);

  const handleSelectOption = (loc: TradeLocation) => {
    if (!multiSelect) {
      onChangeLocations([toSelected(loc)]);
      closeDropdown(false);
      return;
    }

    const exists = selectedLocations.some((s) => isSameLocation(s, loc));
    if (!exists && selectedLocations.length < maxSelections) {
      onChangeLocations([...selectedLocations, toSelected(loc)]);
    }
    // v3.0 Section 4: close dropdown immediately after each pick; user clicks again to add another
    closeDropdown(false);
  };

  const handleRemoveChip = (target: SelectedTradeLocation) => {
    onChangeLocations(selectedLocations.filter((s) => !isSameLocation(s, target)));
  };

  const getTypeBadge = (locType: TradeLocationType) => {
    if (locType === "airport") {
      return {
        label: t("Airport", "مطار"),
        cls: "bg-indigo-50 text-indigo-700 border-indigo-200",
      };
    }
    if (locType === "city") {
      return {
        label: t("City", "مدينة"),
        cls: "bg-amber-50 text-amber-800 border-amber-200",
      };
    }
    return {
      label: t("Port", "ميناء"),
      cls: "bg-sky-50 text-sky-800 border-sky-200",
    };
  };

  const singleDisplayValue =
    !multiSelect && selectedLocations[0]
      ? `${isArabic ? selectedLocations[0].nameAr : selectedLocations[0].nameEn}${
          selectedLocations[0].code && selectedLocations[0].type !== "city"
            ? ` (${selectedLocations[0].code})`
            : ""
        }`
      : "";

  const headerTypeSummary = typesList
    .map((lt) =>
      lt === "airport"
        ? t("airports", "مطارات")
        : lt === "city"
        ? t("cities", "مدن")
        : t("seaports", "موانئ")
    )
    .join(" / ");

  const showTypeBadge = typesList.length > 1;

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          disabled={disabled || !countryCode}
          value={open ? query : multiSelect ? "" : singleDisplayValue}
          onFocus={() => {
            if (!disabled && countryCode && !open) {
              setOpen(true);
              setActiveIndex(-1);
              if (!multiSelect) setQuery("");
            }
          }}
          onClick={() => {
            if (!disabled && countryCode && !open) {
              setOpen(true);
              setActiveIndex(-1);
              if (!multiSelect) setQuery("");
            }
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
            if (!open) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (!open) {
                setOpen(true);
                setActiveIndex(filteredOptions.length > 0 ? 0 : -1);
                return;
              }
              if (filteredOptions.length > 0) {
                setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
              }
              return;
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              if (!open) {
                setOpen(true);
                setActiveIndex(filteredOptions.length > 0 ? filteredOptions.length - 1 : -1);
                return;
              }
              if (filteredOptions.length > 0) {
                setActiveIndex((prev) =>
                  prev <= 0 ? filteredOptions.length - 1 : prev - 1
                );
              }
              return;
            }
            if (e.key === "Enter" && open && filteredOptions.length > 0) {
              e.preventDefault();
              const targetIdx = activeIndex >= 0 && activeIndex < filteredOptions.length ? activeIndex : 0;
              handleSelectOption(filteredOptions[targetIdx]);
              return;
            }
            if (e.key === "Escape" && open) {
              e.preventDefault();
              e.stopPropagation();
              closeDropdown(true);
            }
          }}
          placeholder={
            !countryCode
              ? t("Select a country first", "اختر الدولة أولاً")
              : multiSelect && selectedLocations.length > 0
              ? selectedLocations.length >= maxSelections
                ? t(`Max ${maxSelections} selected`, `الحد الأقصى ${maxSelections} مواقع`)
                : t(
                    `Search to add another (${selectedLocations.length}/${maxSelections})…`,
                    `ابحث لإضافة موقع آخر (${selectedLocations.length}/${maxSelections})…`
                  )
              : placeholder
          }
          className={`w-full h-[38px] ps-3 pe-8 rounded-[8px] border text-[13px] font-semibold text-[#061426] placeholder:font-medium placeholder:text-[#64748b] focus:outline-none transition-colors ${
            disabled || !countryCode
              ? "bg-slate-100 border-[#dce4ef] cursor-not-allowed text-[#64748b]"
              : hasError
              ? "bg-rose-50/40 border-rose-500"
              : "bg-white border-[#c9d5e6] focus:border-[#0062e6]"
          }`}
        />
        <button
          type="button"
          disabled={disabled || !countryCode}
          onClick={() => {
            if (open) closeDropdown(true);
            else {
              setOpen(true);
              setActiveIndex(-1);
              inputRef.current?.focus();
            }
          }}
          aria-label={t("Toggle locations", "عرض المواقع")}
          className="absolute top-1/2 -translate-y-1/2 end-2 text-[#4e5e75] hover:text-[#061426] p-0.5 cursor-pointer disabled:cursor-not-allowed"
        >
          {loadingRemote ? (
            <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-[#c9d5e6] border-t-[#0062e6] animate-spin" />
          ) : (
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`transition-transform ${open ? "rotate-180" : ""}`}
            >
              <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>

      {/* Selected Chips (Multi-select) */}
      {multiSelect && selectedLocations.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {selectedLocations.map((loc, idx) => {
            const badge = getTypeBadge(loc.type);
            const label = isArabic ? loc.nameAr : loc.nameEn;
            return (
              <span
                key={`${loc.id}-${idx}`}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] border text-[11.5px] font-bold max-w-full ${
                  highlightFirstAsHubRule && idx === 0
                    ? "bg-[#dbeafe] border-[#60a5fa] text-[#0b3ea8]"
                    : "bg-[#eef4ff] border-[#c4d8f6] text-[#0b3ea8]"
                }`}
              >
                {showTypeBadge && (
                  <span
                    className={`px-1 py-[1px] rounded border text-[9.5px] font-bold ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                )}
                <span className="truncate">{label}</span>
                {loc.code && loc.type !== "city" && loc.code !== loc.countryCode && (
                  <span className="font-mono text-[10px] opacity-75" dir="ltr">
                    {loc.code}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoveChip(loc)}
                  aria-label={t(`Remove ${label}`, `إزالة ${label}`)}
                  className="text-[#0b3ea8]/75 hover:text-[#061426] font-bold ms-0.5 cursor-pointer"
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Controlled Dropdown List */}
      {open && countryCode && (
        <div className="absolute z-40 mt-1 w-full max-h-[250px] overflow-y-auto rounded-[10px] bg-white border border-[#c9d5e6] shadow-[0_12px_28px_rgba(10,31,61,0.16)] p-1.5 space-y-0.5">
          <div className="px-2.5 py-1 flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-[#64748b] border-b border-slate-100 mb-1">
            <span>
              {t(
                `${options.length} ${headerTypeSummary} (${countryCode})`,
                `${options.length} ${headerTypeSummary} (${countryCode})`
              )}
            </span>
            {loadingRemote && (
              <span className="text-[#0062e6] normal-case font-semibold">
                {t("Syncing global list…", "جارٍ جلب القائمة…")}
              </span>
            )}
          </div>

          {filteredOptions.length === 0 ? (
            <div className="px-2.5 py-3 text-[12px] font-medium text-[#4e5e75]">
              {loadingRemote
                ? t("Loading locations…", "جارٍ تحميل المواقع…")
                : t("No results", "لا توجد نتائج")}
            </div>
          ) : (
            filteredOptions.map((loc, idx) => {
              const isSelected = selectedLocations.some((s) => isSameLocation(s, loc));
              const isActive = idx === activeIndex;
              const badge = getTypeBadge(loc.type);
              return (
                <button
                  key={`${loc.type}-${loc.id}`}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelectOption(loc)}
                  className={`w-full text-start px-2.5 py-1.5 rounded-[7px] flex items-center justify-between gap-2 text-[12.5px] transition-colors cursor-pointer ${
                    isSelected
                      ? isActive
                        ? "bg-[#dbeafe] text-[#0b3ea8] font-bold"
                        : "bg-[#e8f1ff] text-[#0b3ea8] font-bold"
                      : isActive
                      ? "bg-[#f2f5fa] text-[#061426] font-semibold"
                      : "text-[#061426] font-medium hover:bg-[#f2f5fa]"
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {showTypeBadge && (
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9.5px] font-bold shrink-0 ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    )}
                    <span className="truncate">{isArabic ? loc.nameAr : loc.nameEn}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {loc.code && loc.type !== "city" && loc.code !== loc.countryCode && (
                      <span
                        dir="ltr"
                        className="px-1.5 py-0.5 rounded bg-slate-100 text-[#4e5e75] font-mono text-[10.5px] font-bold"
                      >
                        {loc.code}
                      </span>
                    )}
                    {isSelected && <span className="text-[#0062e6]">✓</span>}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
