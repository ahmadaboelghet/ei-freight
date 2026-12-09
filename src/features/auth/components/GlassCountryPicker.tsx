/**
 * @file src/features/auth/components/GlassCountryPicker.tsx
 * @description 100% Pixel-Matched Figma Country Picker (4047:32536 EN / 4047:33032 AR):
 *              - Dark glass trigger input with error state ("Select a country.")
 *              - Crisp white floating searchable dropdown ("Search in Arabic or English...")
 *              - Country rows displaying Name + Calling Code (e.g. "Egypt +20", "Saudi Arabia +966")
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import {
  findCountryByEnName,
  REGISTRATION_COUNTRIES,
} from "../domain/countries";

interface GlassCountryPickerProps {
  label: string;
  required?: boolean;
  value: string;
  onSelect: (countryEnName: string) => void;
  error?: string;
}

export function GlassCountryPicker({
  label,
  required,
  value,
  onSelect,
  error,
}: GlassCountryPickerProps) {
  const { t, isArabic } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selectedCountry = useMemo(() => findCountryByEnName(value), [value]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const timer = window.setTimeout(() => searchRef.current?.focus(), 20);
    const onOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEsc, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEsc, true);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return REGISTRATION_COUNTRIES;
    return REGISTRATION_COUNTRIES.filter(
      (c) =>
        c.en.toLowerCase().includes(q) ||
        c.ar.includes(query.trim()) ||
        c.dialCode.includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div ref={containerRef} className="w-full flex flex-col gap-[6px] relative">
      <label className="text-[13px] font-semibold text-white/[0.92] leading-tight">
        {label}
        {required && <span className="text-[#9cc2ff] ms-0.5">*</span>}
      </label>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`w-full h-[46px] px-[14px] rounded-[12px] text-start text-[14px] font-medium flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer ${
          error
            ? "bg-[rgba(11,28,54,0.48)] border-[1.5px] border-[#ff8a73]"
            : open
            ? "bg-[rgba(11,28,54,0.52)] border-[1.5px] border-[#6aa5ff] ring-2 ring-[#2f6bff]/30"
            : "bg-[rgba(11,28,54,0.42)] border border-white/[0.24] hover:border-white/[0.42]"
        }`}
      >
        <span
          className={`truncate ${
            selectedCountry ? "text-white" : "text-white/[0.58]"
          }`}
        >
          {selectedCountry
            ? isArabic
              ? selectedCountry.ar
              : selectedCountry.en
            : t("Select country", "اختر الدولة")}
        </span>
        <svg
          width="15"
          height="15"
          viewBox="0 0 16 16"
          fill="none"
          className={`shrink-0 text-white/65 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        >
          <path
            d="M4 6l4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {error && (
        <p className="text-[12px] font-medium text-[#ff9b87] leading-snug">
          {error}
        </p>
      )}

      {/* White Floating Country Picker Dropdown (Exact Figma 4047:32536) */}
      {open && (
        <div
          role="listbox"
          className="absolute top-[74px] inset-x-0 z-50 bg-white rounded-[14px] shadow-[0px_20px_48px_rgba(0,5,20,0.48)] border border-slate-200/90 p-[8px] flex flex-col gap-[4px]"
        >
          {/* Search Input */}
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              "Search in Arabic or English...",
              "ابحث بالعربية أو الإنجليزية..."
            )}
            className="w-full px-[10px] py-[8px] text-[13.5px] font-medium text-[#061426] placeholder:text-slate-400 bg-transparent border-b border-slate-100 outline-none"
          />

          {/* Scrollable Country List */}
          <div className="max-h-[210px] overflow-y-auto flex flex-col gap-[2px] pt-[2px]">
            {filtered.length === 0 ? (
              <div className="px-[10px] py-[10px] text-[13px] text-slate-400">
                {t("No matching country", "لا توجد دولة مطابقة")}
              </div>
            ) : (
              filtered.map((country) => {
                const isSelected = country.en === value;
                return (
                  <button
                    key={country.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelect(country.en);
                      setOpen(false);
                    }}
                    className={`w-full px-[12px] py-[9px] rounded-[10px] text-start text-[14px] flex items-center gap-[8px] transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#eef4ff] text-[#061426] font-semibold"
                        : "text-[#061426] hover:bg-slate-100 font-medium"
                    }`}
                  >
                    <span>{isArabic ? country.ar : country.en}</span>
                    <span
                      dir="ltr"
                      className="text-[#061426]/75 font-medium text-[13.5px]"
                    >
                      {country.dialCode}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
