/**
 * @file src/features/auth/components/ShippingPreferencesDialog.tsx
 * @description 100% Pixel-Matched Figma 1707:4760 ("Shipping preferences popup · EN + AR")
 *              consisting of:
 *              - `ShippingPreferencesTrigger` (Empty dashed 1751:36294 & Added summary 1751:36304)
 *              - `ShippingPreferencesDialog` (Nothing selected 1752:5419, Import 1752:5638,
 *                Export 1809:22057, Both 1752:5868)
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import {
  ClientShippingPreferences,
  ShippingDirection,
  ShippingMode,
} from "../domain/auth.types";
import { GlassButton } from "./GlassPrimitives";

const asset = (name: string) => `${import.meta.env.BASE_URL}spider/${name}`;

interface CountryItem {
  code: string;
  en: string;
  ar: string;
}

const FREIGHT_COUNTRIES: CountryItem[] = [
  { code: "CN", en: "China", ar: "الصين" },
  { code: "TR", en: "Türkiye", ar: "تركيا" },
  { code: "DE", en: "Germany", ar: "ألمانيا" },
  { code: "SA", en: "Saudi Arabia", ar: "السعودية" },
  { code: "AE", en: "United Arab Emirates", ar: "الإمارات" },
  { code: "EG", en: "Egypt", ar: "مصر" },
  { code: "IT", en: "Italy", ar: "إيطاليا" },
  { code: "IN", en: "India", ar: "الهند" },
  { code: "US", en: "United States", ar: "الولايات المتحدة" },
  { code: "GB", en: "United Kingdom", ar: "المملكة المتحدة" },
  { code: "FR", en: "France", ar: "فرنسا" },
  { code: "ES", en: "Spain", ar: "إسبانيا" },
  { code: "NL", en: "Netherlands", ar: "هولندا" },
  { code: "KR", en: "South Korea", ar: "كوريا الجنوبية" },
  { code: "JP", en: "Japan", ar: "اليابان" },
  { code: "VN", en: "Vietnam", ar: "فيتنام" },
  { code: "TH", en: "Thailand", ar: "تايلاند" },
  { code: "MY", en: "Malaysia", ar: "ماليزيا" },
  { code: "ID", en: "Indonesia", ar: "إندونيسيا" },
  { code: "BR", en: "Brazil", ar: "البرازيل" },
  { code: "JO", en: "Jordan", ar: "الأردن" },
  { code: "KW", en: "Kuwait", ar: "الكويت" },
  { code: "QA", en: "Qatar", ar: "قطر" },
  { code: "OM", en: "Oman", ar: "عُمان" },
  { code: "MA", en: "Morocco", ar: "المغرب" },
  { code: "KE", en: "Kenya", ar: "كينيا" },
  { code: "ZA", en: "South Africa", ar: "جنوب أفريقيا" },
  { code: "PL", en: "Poland", ar: "بولندا" },
  { code: "BE", en: "Belgium", ar: "بلجيكا" },
  { code: "GR", en: "Greece", ar: "اليونان" },
];

export function hasShippingPreferences(
  prefs: ClientShippingPreferences
): boolean {
  return Boolean(
    prefs.direction ||
      prefs.preferredModes.length > 0 ||
      prefs.importOriginCountries.length > 0 ||
      prefs.exportDestinationCountries.length > 0
  );
}

function getCountryLabel(enName: string, isArabic: boolean): string {
  if (!isArabic) return enName;
  const found = FREIGHT_COUNTRIES.find((c) => c.en === enName);
  return found ? found.ar : enName;
}

/* ═══════════════════════════════════════════════════════════════════════
   1. SHIPPING PREFERENCES TRIGGER (Figma 1751:36294 Empty / 1751:36304 Added)
   ═══════════════════════════════════════════════════════════════════════ */
interface ShippingPreferencesTriggerProps {
  preferences: ClientShippingPreferences;
  onOpen: () => void;
}

export function ShippingPreferencesTrigger({
  preferences,
  onOpen,
}: ShippingPreferencesTriggerProps) {
  const { t, isArabic } = useLanguage();
  const isAdded = hasShippingPreferences(preferences);

  const summaryLine = useMemo(() => {
    const parts: string[] = [];

    if (preferences.direction) {
      if (preferences.direction === "import") {
        parts.push(isArabic ? "استيراد" : "Import");
      } else if (preferences.direction === "export") {
        parts.push(isArabic ? "تصدير" : "Export");
      } else {
        parts.push(isArabic ? "استيراد وتصدير" : "Import & Export");
      }
    }

    if (preferences.preferredModes.length > 0) {
      const modeNames = preferences.preferredModes.map((m) => {
        if (m === "sea") return isArabic ? "بحري" : "Sea";
        if (m === "air") return isArabic ? "جوي" : "Air";
        return isArabic ? "بري" : "Road";
      });
      parts.push(modeNames.join(isArabic ? "، " : ", "));
    }

    const uniqueCountries = new Set<string>([
      ...(preferences.direction === "import" || preferences.direction === "both"
        ? preferences.importOriginCountries
        : []),
      ...(preferences.direction === "export" || preferences.direction === "both"
        ? preferences.exportDestinationCountries
        : []),
    ]);
    const countryCount = uniqueCountries.size;
    if (countryCount > 0) {
      parts.push(
        isArabic
          ? countryCount === 1
            ? "دولة واحدة"
            : countryCount === 2
            ? "دولتان"
            : `${countryCount} دول`
          : countryCount === 1
          ? "1 country"
          : `${countryCount} countries`
      );
    }

    return parts.join(" · ");
  }, [preferences, isArabic]);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`w-full min-h-[52px] px-[14px] py-[10px] rounded-[12px] flex items-center gap-[12px] text-start transition-all duration-[180ms] ease-out cursor-pointer group ${
        isAdded
          ? "bg-[rgba(6,20,42,0.42)] border border-solid border-[rgba(47,123,198,0.55)] hover:border-[rgba(127,177,227,0.85)] hover:bg-[rgba(6,20,42,0.54)]"
          : "bg-[rgba(6,20,42,0.26)] border border-dashed border-white/[0.3] hover:border-white/[0.55] hover:bg-[rgba(6,20,42,0.38)]"
      }`}
    >
      {/* 30×30 Icon Tile */}
      <div
        className={`w-[30px] h-[30px] rounded-[9px] flex items-center justify-center shrink-0 transition-colors duration-[200ms] ${
          isAdded
            ? "bg-[rgba(47,123,198,0.9)]"
            : "bg-[rgba(47,123,198,0.18)] group-hover:bg-[rgba(47,123,198,0.28)]"
        }`}
      >
        <img
          src={asset(isAdded ? "pref-check-tile.svg" : "pref-filter.svg")}
          alt=""
          width={16}
          height={16}
          className="w-[16px] h-[16px] shrink-0"
        />
      </div>

      {/* Text Stack */}
      <div className="flex-1 min-w-0 flex flex-col gap-[1px]">
        <span className="text-[14px] font-bold text-white leading-tight truncate">
          {isAdded
            ? t("Shipping preferences added", "تمت إضافة تفضيلات الشحن")
            : t(
                "Shipping Preferences (Optional)",
                "تفضيلات الشحن (اختياري)"
              )}
        </span>
        <span className="text-[12px] font-medium text-white/[0.66] leading-tight truncate">
          {isAdded
            ? summaryLine
            : t(
                "Help us suggest relevant freight offers",
                "ساعدنا في اقتراح عروض الشحن الأنسب لك"
              )}
        </span>
      </div>

      {/* Trailing CTA + Chevron */}
      <div className="flex items-center gap-[4px] shrink-0">
        {isAdded && (
          <span className="text-[13px] font-bold text-[#7fb1e3] group-hover:text-white transition-colors">
            {t("Edit", "تعديل")}
          </span>
        )}
        <img
          src={asset("pref-chevron-right.svg")}
          alt=""
          width={16}
          height={16}
          className={`w-[16px] h-[16px] shrink-0 transition-transform duration-150 ${
            isArabic
              ? "rotate-180 group-hover:-translate-x-0.5"
              : "group-hover:translate-x-0.5"
          }`}
        />
      </div>
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   2. GLASS COUNTRY MULTI-SELECT (Exact Figma 1752:5662 / 1707:4751)
   ═══════════════════════════════════════════════════════════════════════ */
interface CountryMultiSelectProps {
  label: string;
  hint: string;
  selected: string[];
  onChange: (next: string[]) => void;
}

function GlassCountryMultiSelect({
  label,
  hint,
  selected,
  onChange,
}: CountryMultiSelectProps) {
  const { t, isArabic } = useLanguage();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FREIGHT_COUNTRIES.filter((c) => {
      if (!q) return true;
      return (
        c.en.toLowerCase().includes(q) ||
        c.ar.includes(q) ||
        c.code.toLowerCase().includes(q)
      );
    });
  }, [query]);

  const toggleCountry = (enName: string) => {
    if (selected.includes(enName)) {
      onChange(selected.filter((c) => c !== enName));
    } else {
      onChange([...selected, enName]);
    }
    setQuery("");
    inputRef.current?.focus();
  };

  const removeCountry = (enName: string) => {
    onChange(selected.filter((c) => c !== enName));
  };

  return (
    <div ref={containerRef} className="w-full flex flex-col gap-[10px] relative">
      {/* Label Row */}
      <div className="flex flex-wrap items-center gap-[8px]">
        <span className="text-[13px] font-semibold text-white/[0.92]">
          {label}
        </span>
        <span className="text-[12px] font-medium text-white/[0.55]">
          {hint}
        </span>
      </div>

      {/* Multi-select Glass Box */}
      <div
        onClick={() => {
          setOpen(true);
          inputRef.current?.focus();
        }}
        className={`w-full min-h-[44px] px-[12px] py-[9px] rounded-[12px] border border-solid flex items-center gap-[8px] cursor-text transition-colors duration-150 ${
          open
            ? "border-[rgba(156,194,255,0.75)] ring-2 ring-[#2f6bff]/25"
            : "border-white/[0.24] hover:border-white/[0.38]"
        }`}
        style={{
          backgroundImage:
            "linear-gradient(90deg, rgba(255, 255, 255, 0.06) 0%, rgba(255, 255, 255, 0.06) 100%), linear-gradient(90deg, rgba(6, 20, 42, 0.34) 0%, rgba(6, 20, 42, 0.34) 100%)",
        }}
      >
        <div className="flex-1 min-w-0 flex flex-wrap items-center gap-[6px]">
          {selected.map((countryEn) => (
            <span
              key={countryEn}
              className="inline-flex items-center gap-[6px] ps-[10px] pe-[8px] py-[5px] rounded-[8px] bg-white/[0.14] border border-white/[0.2] text-[13px] font-semibold text-white leading-none shrink-0"
            >
              <span>{getCountryLabel(countryEn, isArabic)}</span>
              <button
                type="button"
                aria-label={t(
                  `Remove ${countryEn}`,
                  `إزالة ${getCountryLabel(countryEn, true)}`
                )}
                onClick={(e) => {
                  e.stopPropagation();
                  removeCountry(countryEn);
                }}
                className="w-[14px] h-[14px] flex items-center justify-center rounded hover:bg-white/[0.18] transition-colors cursor-pointer"
              >
                <img
                  src={asset("pref-remove.svg")}
                  alt=""
                  width={12}
                  height={12}
                  className="w-[12px] h-[12px]"
                />
              </button>
            </span>
          ))}

          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !query && selected.length > 0) {
                removeCountry(selected[selected.length - 1]);
              }
            }}
            placeholder={t("Search countries…", "ابحث عن الدول…")}
            className="flex-1 min-w-[115px] bg-transparent outline-none text-[13px] font-medium text-white placeholder:text-white/[0.5] py-[2px]"
          />
        </div>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((prev) => !prev);
          }}
          className="w-[16px] h-[16px] shrink-0 flex items-center justify-center cursor-pointer"
          aria-label={t("Toggle countries list", "إظهار قائمة الدول")}
        >
          <img
            src={asset("pref-chevron-down.svg")}
            alt=""
            width={16}
            height={16}
            className={`w-[16px] h-[16px] transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {/* Dropdown Options List */}
      {open && (
        <div className="absolute top-full inset-x-0 mt-[6px] z-30 max-h-[188px] overflow-y-auto rounded-[12px] bg-[rgba(11,30,58,0.98)] border border-white/[0.2] shadow-[0px_16px_36px_rgba(0,5,20,0.65)] p-[6px] flex flex-col gap-[2px]">
          {filteredCountries.length === 0 ? (
            <div className="px-3 py-2 text-[12.5px] text-white/55">
              {t("No matching countries", "لا توجد دول مطابقة")}
            </div>
          ) : (
            filteredCountries.map((country) => {
              const isSelected = selected.includes(country.en);
              return (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => toggleCountry(country.en)}
                  className={`w-full px-3 py-2 rounded-[8px] text-start text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[rgba(47,107,255,0.32)] text-white font-semibold"
                      : "text-white/85 hover:bg-white/[0.08] font-medium"
                  }`}
                >
                  <span>{isArabic ? country.ar : country.en}</span>
                  {isSelected && (
                    <img
                      src={asset("pref-chip-check.svg")}
                      alt=""
                      width={14}
                      height={14}
                      className="w-[14px] h-[14px] shrink-0"
                    />
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   3. SHIPPING PREFERENCES DIALOG (Exact Figma 1752:5419 / 5638 / 22057 / 5868)
   ═══════════════════════════════════════════════════════════════════════ */
interface ShippingPreferencesDialogProps {
  open: boolean;
  initialPreferences: ClientShippingPreferences;
  onCancel: () => void;
  onSave: (prefs: ClientShippingPreferences) => void;
}

export function ShippingPreferencesDialog({
  open,
  initialPreferences,
  onCancel,
  onSave,
}: ShippingPreferencesDialogProps) {
  const { t, isArabic } = useLanguage();
  const [draft, setDraft] =
    useState<ClientShippingPreferences>(initialPreferences);

  useEffect(() => {
    if (open) {
      setDraft({
        direction: initialPreferences.direction,
        preferredModes: [...initialPreferences.preferredModes],
        importOriginCountries: [...initialPreferences.importOriginCountries],
        exportDestinationCountries: [
          ...initialPreferences.exportDestinationCountries,
        ],
      });
    }
  }, [open, initialPreferences]);

  if (!open) return null;

  const directions: { id: ShippingDirection; en: string; ar: string }[] = [
    { id: "import", en: "Import", ar: "استيراد" },
    { id: "export", en: "Export", ar: "تصدير" },
    { id: "both", en: "Both", ar: "كلاهما" },
  ];

  const freightModes: {
    id: ShippingMode;
    en: string;
    ar: string;
    icon: string;
  }[] = [
    { id: "sea", en: "Sea", ar: "بحري", icon: "pref-ship.svg" },
    { id: "air", en: "Air", ar: "جوي", icon: "pref-air.svg" },
    { id: "road", en: "Road", ar: "بري", icon: "pref-road.svg" },
  ];

  const handleSelectDirection = (dir: ShippingDirection) => {
    setDraft((prev) => ({
      ...prev,
      direction: prev.direction === dir ? null : dir,
    }));
  };

  const handleToggleMode = (mode: ShippingMode) => {
    setDraft((prev) => ({
      ...prev,
      preferredModes: prev.preferredModes.includes(mode)
        ? prev.preferredModes.filter((m) => m !== mode)
        : [...prev.preferredModes, mode],
    }));
  };

  const showImportCountries =
    draft.direction === "import" || draft.direction === "both";
  const showExportCountries =
    draft.direction === "export" || draft.direction === "both";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shipping-prefs-title"
      onClick={onCancel}
      className="spider-auth-scrim fixed inset-0 z-[80] bg-[rgba(4,12,28,0.62)] backdrop-blur-[4px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="spider-auth-card w-full max-w-[500px] max-h-[92dvh] my-auto backdrop-blur-[12px] bg-[rgba(11,30,58,0.94)] border border-white/[0.16] rounded-[20px] shadow-[0px_24px_56px_0px_rgba(0,5,20,0.5)] flex flex-col overflow-hidden"
      >
        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain spider-scroll p-[20px] sm:p-[24px] flex flex-col gap-[18px]">
        {/* Header */}
        <div className="flex flex-col gap-[4px]">
          <h3
            id="shipping-prefs-title"
            className="text-[20px] font-extrabold text-white leading-snug"
          >
            {t("Shipping preferences", "تفضيلات الشحن")}
          </h3>
          <p className="text-[13px] font-medium text-white/[0.66] leading-snug">
            {t(
              "Optional. You can change these later in your profile.",
              "اختياري. يمكنك تعديل هذه التفضيلات لاحقاً من ملفك الشخصي."
            )}
          </p>
        </div>

        {/* Group 1 · Shipping direction */}
        <div className="flex flex-col gap-[10px]">
          <div className="flex items-center gap-[8px]">
            <span className="text-[13px] font-semibold text-white/[0.92]">
              {t("Shipping direction", "اتجاه الشحن")}
            </span>
            <span className="text-[12px] font-medium text-white/[0.55]">
              {t("Choose one", "اختر واحداً")}
            </span>
          </div>

          <div className="flex flex-wrap gap-[8px]">
            {directions.map((item) => {
              const selected = draft.direction === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectDirection(item.id)}
                  className={`inline-flex items-center gap-[8px] ps-[14px] pe-[16px] py-[10px] rounded-[12px] text-[14px] leading-none transition-all duration-[220ms] ease-out cursor-pointer active:scale-[0.97] ${
                    selected
                      ? "bg-[rgba(47,107,255,0.38)] border-[1.5px] border-[rgba(156,194,255,0.9)] text-white font-bold"
                      : "bg-white/[0.08] border border-white/[0.24] text-white/90 font-semibold hover:bg-white/[0.14] hover:border-white/[0.4]"
                  }`}
                >
                  {selected && (
                    <img
                      src={asset("pref-chip-check.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0"
                    />
                  )}
                  <span>{isArabic ? item.ar : item.en}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Group 2 · Preferred freight modes */}
        <div className="flex flex-col gap-[10px]">
          <div className="flex items-center gap-[8px]">
            <span className="text-[13px] font-semibold text-white/[0.92]">
              {t("Preferred freight modes", "وسائل الشحن المفضلة")}
            </span>
            <span className="text-[12px] font-medium text-white/[0.55]">
              {t("Select all that apply", "اختر كل ما ينطبق")}
            </span>
          </div>

          <div className="flex flex-wrap gap-[8px]">
            {freightModes.map((mode) => {
              const selected = draft.preferredModes.includes(mode.id);
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleToggleMode(mode.id)}
                  className={`inline-flex items-center gap-[8px] ps-[14px] pe-[16px] py-[10px] rounded-[12px] text-[14px] leading-none transition-all duration-[220ms] ease-out cursor-pointer active:scale-[0.97] ${
                    selected
                      ? "bg-[rgba(47,107,255,0.38)] border-[1.5px] border-[rgba(156,194,255,0.9)] text-white font-bold"
                      : "bg-white/[0.08] border border-white/[0.24] text-white/90 font-semibold hover:bg-white/[0.14] hover:border-white/[0.4]"
                  }`}
                >
                  {selected && (
                    <img
                      src={asset("pref-chip-check.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px] shrink-0"
                    />
                  )}
                  <img
                    src={asset(mode.icon)}
                    alt=""
                    width={16}
                    height={16}
                    className="w-[16px] h-[16px] shrink-0"
                  />
                  <span>{isArabic ? mode.ar : mode.en}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Conditional Group 3 · Frequent import origin countries */}
        {showImportCountries && (
          <GlassCountryMultiSelect
            label={t(
              "Frequent import origin countries",
              "دول مصدر الاستيراد المتكررة"
            )}
            hint={t("Select all that apply", "اختر كل ما ينطبق")}
            selected={draft.importOriginCountries}
            onChange={(next) =>
              setDraft((prev) => ({ ...prev, importOriginCountries: next }))
            }
          />
        )}

        {/* Conditional Group 4 · Frequent export destination countries */}
        {showExportCountries && (
          <GlassCountryMultiSelect
            label={t(
              "Frequent export destination countries",
              "دول وجهة التصدير المتكررة"
            )}
            hint={t("Select all that apply", "اختر كل ما ينطبق")}
            selected={draft.exportDestinationCountries}
            onChange={(next) =>
              setDraft((prev) => ({
                ...prev,
                exportDestinationCountries: next,
              }))
            }
          />
        )}

        </div>

        {/* Pinned Footer Actions */}
        <div className="shrink-0 px-[20px] sm:px-[24px] py-[14px] pb-[max(14px,env(safe-area-inset-bottom))] border-t border-white/[0.12] bg-[rgba(8,24,48,0.96)] flex items-center gap-[12px]">
          <GlassButton variant="clear" onClick={onCancel} className="flex-1">
            {t("Cancel", "إلغاء")}
          </GlassButton>
          <GlassButton
            variant="primary"
            onClick={() => onSave(draft)}
            className="flex-1"
          >
            {t("Save preferences", "حفظ التفضيلات")}
          </GlassButton>
        </div>
      </div>
    </div>
  );
}
