/**
 * @file src/pages/dashboard/client/account/SpiderClientAccountView.tsx
 * @description 100% Figma-matched `Client / Account — Glass (EN + AR)` (Node 4026:51602):
 *              - Page Header (`Company profile` / `ملف الشركة`)
 *              - Card 1: `Profile hero` (4026:51604) — Company avatar, name, verified emerald StatusBadge, read-only note
 *              - Card 2: `Company details` (4026:51611) — 3-column verified contact grid
 *              - Card 3: `Shipping preferences` (4026:51622) — Single-select direction chips, multi-select freight mode chips,
 *                        searchable multi-select frequent import/export countries with removable tags, Save / Cancel actions
 *              - Card 4: `Additional company documents` (4026:51665) — 2-column drag-and-drop file pickers (PDF/Image <= 10 MB)
 *                        for Signed Agreement & Additional Company Document + Upload action
 *              - Full English (LTR) & Arabic (RTL) support with localStorage persistence
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../../../config/firebase";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { SpiderButtonSpinner } from "../shared/ClientSystemStates";
import {
  saveClientShippingPreferencesApi,
  uploadAndAttachCompanyDocumentApi,
} from "../../../../services/clientBackendService";
import { ALL_WORLD_COUNTRIES } from "../../../../features/auth/domain/countries";

// ── Types & Constants ────────────────────────────────────────────────────────

type ShippingDirection = "import" | "export" | "both";
type FreightMode = "sea" | "air" | "road";

const COUNTRY_CATALOG = ALL_WORLD_COUNTRIES;

interface StoredPreferences {
  direction: ShippingDirection;
  modes: FreightMode[];
  importCountries: string[];
  exportCountries: string[];
}

interface UploadedDocMeta {
  name: string;
  sizeLabel: string;
  uploadedAt: string;
}

interface StoredDocuments {
  commercialRegistration?: UploadedDocMeta | null;
  taxCard?: UploadedDocMeta | null;
  signedAgreement: UploadedDocMeta | null;
  supportingDocument: UploadedDocMeta | null;
}

const PREFS_STORAGE_KEY = "spider_client_shipping_prefs_v1";
const DOCS_STORAGE_KEY = "spider_client_account_docs_v1";
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per Figma File Upload spec (262:2026)

const EMPTY_PREFERENCES: StoredPreferences = {
  direction: "both",
  modes: [],
  importCountries: [],
  exportCountries: [],
};

const DEMO_DEFAULT_PREFERENCES: StoredPreferences = {
  direction: "both",
  modes: ["sea", "road"],
  importCountries: ["CN", "TR", "DE"],
  exportCountries: ["SA", "AE"],
};

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(167deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.66) 100%)",
};

const GLASS_CARD_CLASS =
  "backdrop-blur-[10px] border border-[#fffffff2] border-solid rounded-[14px] p-[20px] sm:p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] w-full";

export interface SpiderClientAccountViewProps {
  userId?: string;
  isDemoMode?: boolean;
  companyName?: string;
  primaryContact?: string;
  businessEmail?: string;
  country?: string;
  accountStatus?: string;
  isEmailVerified?: boolean;
  initialEditPreferences?: boolean;
  onProfileUpdated?: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ── Inline Crisp SVG Icons ───────────────────────────────────────────────────

function BuildingIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#182436" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 21h18" />
      <path d="M5 21V7l8-4v18" />
      <path d="M19 21V11l-6-4" />
      <path d="M9 9v.01" />
      <path d="M9 12v.01" />
      <path d="M9 15v.01" />
      <path d="M9 18v.01" />
    </svg>
  );
}

function CheckIcon({ className = "w-[14px] h-[14px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
    </svg>
  );
}

function SeaModeIcon({ active }: { active: boolean }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={active ? "#0b3ea8" : "#4e5e75"} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 20c2 0 3-1 4-1s2 1 4 1 3-1 4-1 2 1 4 1 2-1 4-1" />
      <path d="M4 17l-1-6h18l-1 6" />
      <path d="M12 4v7" />
      <path d="M8 7h8" />
    </svg>
  );
}

function AirModeIcon({ active }: { active: boolean }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={active ? "#0b3ea8" : "#4e5e75"} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
    </svg>
  );
}

function RoadModeIcon({ active }: { active: boolean }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={active ? "#0b3ea8" : "#4e5e75"} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <path d="M15 18H9" />
      <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
      <circle cx="17" cy="18" r="2" />
      <circle cx="7" cy="18" r="2" />
    </svg>
  );
}

function UploadCloudIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#182436" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" x2="12" y1="3" y2="15" />
    </svg>
  );
}

function UploadSmallIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" x2="12" y1="3" y2="15" />
    </svg>
  );
}

function RemoveTagIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M3 3l6 6M9 3l-6 6" />
    </svg>
  );
}

function ChevronDownIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="#4e5e75"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
      aria-hidden
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}

// ── Searchable Country Multi-Select Component ────────────────────────────────

interface CountryMultiSelectProps {
  label: string;
  selectedCodes: string[];
  onChange: (nextCodes: string[]) => void;
  isArabic: boolean;
  t: (en: string, ar: string) => string;
}

function CountryMultiSelect({
  label,
  selectedCodes,
  onChange,
  isArabic,
  t,
}: CountryMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRY_CATALOG;
    return COUNTRY_CATALOG.filter(
      (c) =>
        c.en.toLowerCase().includes(q) ||
        c.ar.includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [query]);

  const toggleCountry = (code: string) => {
    if (selectedCodes.includes(code)) {
      onChange(selectedCodes.filter((c) => c !== code));
    } else {
      onChange([...selectedCodes, code]);
    }
  };

  const getCountryName = (code: string) => {
    const item = COUNTRY_CATALOG.find((c) => c.code === code);
    if (!item) return code;
    return isArabic ? item.ar : item.en;
  };

  return (
    <div ref={containerRef} className="flex flex-col gap-[8px] w-full relative">
      <label className="text-[13px] font-semibold leading-[22px] text-[#061426]">
        {label}
      </label>

      {/* Searchable Combobox Trigger */}
      <div className="relative">
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          placeholder={t("Search and add countries...", "ابحث وأضف الدول...")}
          className="w-full h-[40px] ps-[12px] pe-[36px] rounded-[10px] bg-white/85 border border-[#d0d9e6] text-[13px] font-medium text-[#061426] placeholder:text-[#64748b] focus:outline-none focus:border-[#2f6bff] focus:ring-2 focus:ring-[#2f6bff]/15 transition-all"
        />
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={t("Toggle country list", "فتح قائمة الدول")}
          className="absolute top-1/2 -translate-y-1/2 end-[10px] p-1 text-[#4e5e75] hover:text-[#061426] cursor-pointer"
        >
          <ChevronDownIcon open={open} />
        </button>

        {/* Dropdown Menu */}
        {open && (
          <div className="absolute z-30 mt-1.5 w-full max-h-[220px] overflow-y-auto rounded-[12px] bg-white/95 backdrop-blur-md border border-[#d0d9e6] shadow-[0_12px_28px_rgba(10,31,61,0.14)] p-1.5">
            {filteredCountries.length === 0 ? (
              <p className="px-3 py-2.5 text-[12px] font-medium text-[#64748b]">
                {t("No matching countries", "لا توجد دول مطابقة")}
              </p>
            ) : (
              filteredCountries.map((country) => {
                const isSelected = selectedCodes.includes(country.code);
                return (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => toggleCountry(country.code)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#e3edfd] text-[#0b3ea8] font-semibold"
                        : "text-[#142033] hover:bg-[#f2f5fa]"
                    }`}
                  >
                    <span>{isArabic ? country.ar : country.en}</span>
                    {isSelected && <CheckIcon className="w-[14px] h-[14px] text-[#0b3ea8]" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Selected Glass Tags (Figma 1707:4759) */}
      {selectedCodes.length > 0 && (
        <div className="flex flex-wrap gap-[6px] pt-[2px]">
          {selectedCodes.map((code) => (
            <span
              key={code}
              className="inline-flex items-center gap-[6px] bg-[#eef3fa] border border-[#d0d9e6] rounded-[8px] ps-[10px] pe-[8px] py-[5px] text-[13px] font-semibold text-[#142033]"
            >
              <span>{getCountryName(code)}</span>
              <button
                type="button"
                onClick={() => toggleCountry(code)}
                aria-label={t(`Remove ${getCountryName(code)}`, `إزالة ${getCountryName(code)}`)}
                className="text-[#4e5e75] hover:text-[#061426] transition-colors cursor-pointer flex items-center justify-center"
              >
                <RemoveTagIcon />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// ── File Upload Drop Zone (Figma 262:2026 / 4026:51672) ──────────────────────

interface GlassFileDropZoneProps {
  label: string;
  pendingFile: File | null;
  uploadedDoc: UploadedDocMeta | null;
  error: string | null;
  onSelectFile: (file: File | null, errorMsg: string | null) => void;
  t: (en: string, ar: string) => string;
}

function GlassFileDropZone({
  label,
  pendingFile,
  uploadedDoc,
  error,
  onSelectFile,
  t,
}: GlassFileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const validateAndAccept = (file: File | undefined) => {
    if (!file) return;
    const allowedTypes = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/webp",
    ];
    const isAllowedExt = /\.(pdf|png|jpe?g|webp)$/i.test(file.name);
    if (!allowedTypes.includes(file.type) && !isAllowedExt) {
      onSelectFile(
        null,
        t(
          "Only PDF or image files (PNG, JPG, WEBP) are accepted.",
          "يُقبل فقط ملفات PDF أو الصور (PNG، JPG، WEBP)."
        )
      );
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      onSelectFile(
        null,
        t("Maximum file size is 10 MB per file.", "الحد الأقصى لحجم الملف هو 10 ميجابايت.")
      );
      return;
    }
    onSelectFile(file, null);
  };

  return (
    <div className="flex flex-col gap-[8px] w-full">
      <span className="text-[13px] font-semibold leading-[22px] text-[#061426]">
        {label}
      </span>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
        className="hidden"
        onChange={(e) => {
          validateAndAccept(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          validateAndAccept(e.dataTransfer.files?.[0]);
        }}
        style={GLASS_CARD_STYLE}
        className={`backdrop-blur-[10px] border border-dashed rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col items-center justify-center gap-[8px] w-full transition-all cursor-pointer ${
          error
            ? "border-[#dc2626] bg-[#fef2f2]/70"
            : isDragOver
              ? "border-[#2f6bff] bg-[#e3edfd]/60"
              : "border-[#c4d1e2] hover:border-[#2f6bff]/70"
        }`}
      >
        <UploadCloudIcon />

        <div className="flex flex-wrap items-center justify-center gap-[4px] text-[14px] leading-[24px]">
          <span className="font-medium text-[#061426]">
            {t("Drag and drop files here, or", "اسحب الملفات وأفلتها هنا، أو")}
          </span>
          <span className="font-bold text-[#0050c4] underline-offset-2 hover:underline">
            {t("choose a file", "اختر ملفًا")}
          </span>
        </div>

        <span className="text-[12px] font-medium text-[#4e5e75]">
          {t("PDF or images · Max 10 MB", "PDF أو صور · بحد أقصى 10 ميجابايت")}
        </span>
      </button>

      {/* Inline Validation Error */}
      {error && (
        <p className="text-[12px] font-semibold text-[#b91c1c]">{error}</p>
      )}

      {/* Pending File Preview */}
      {pendingFile && (
        <div className="flex items-center justify-between gap-2 px-[12px] py-[8px] rounded-[10px] bg-[#e3edfd]/80 border border-[#2f6bff]/30 text-[12px]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-[6px] h-[6px] rounded-[2px] bg-[#2f6bff] shrink-0" />
            <span className="font-semibold text-[#0b3ea8] truncate">
              {pendingFile.name}
            </span>
            <span className="text-[#4e5e75] shrink-0">
              ({formatFileSize(pendingFile.size)})
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectFile(null, null)}
            className="text-[#0b3ea8] hover:text-[#061426] font-bold shrink-0 cursor-pointer"
          >
            {t("Remove", "إزالة")}
          </button>
        </div>
      )}

      {/* Previously Uploaded File Badge */}
      {!pendingFile && uploadedDoc && (
        <div className="flex items-center justify-between gap-2 px-[12px] py-[8px] rounded-[10px] bg-[#e6f5ee]/90 border border-[#13734d]/25 text-[12px]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-[6px] h-[6px] bg-[#13734d] shrink-0" />
            <span className="font-semibold text-[#13734d] truncate">
              {uploadedDoc.name}
            </span>
            <span className="text-[#13734d]/80 shrink-0">
              ({uploadedDoc.sizeLabel})
            </span>
          </div>
          <span className="text-[11px] font-bold text-[#13734d] shrink-0">
            {t("Uploaded", "تم الرفع")}
          </span>
        </div>
      )}
    </div>
  );
}

// ── Main Account View ────────────────────────────────────────────────────────

export function SpiderClientAccountView({
  userId,
  isDemoMode = false,
  companyName = "Atlas Homeware",
  primaryContact = "Omar Farouk",
  businessEmail = "omar.farouk@example.com",
  country,
  accountStatus = "approved",
  isEmailVerified = true,
  initialEditPreferences = false,
  onProfileUpdated,
}: SpiderClientAccountViewProps) {
  const { isArabic, t } = useLanguage();
  const [isEditingPrefs, setIsEditingPrefs] = useState(initialEditPreferences);

  const prefsKey = `${PREFS_STORAGE_KEY}_${userId || "demo"}`;
  const docsKey = `${DOCS_STORAGE_KEY}_${userId || "demo"}`;
  const fallbackPrefs = isDemoMode ? DEMO_DEFAULT_PREFERENCES : EMPTY_PREFERENCES;

  useEffect(() => {
    if (initialEditPreferences) {
      setIsEditingPrefs(true);
    }
  }, [initialEditPreferences]);

  // Load persisted shipping preferences scoped to this user
  const loadSavedPrefs = (): StoredPreferences => {
    try {
      const raw = localStorage.getItem(prefsKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
        return {
          direction: parsed.direction || fallbackPrefs.direction,
          modes: Array.isArray(parsed.modes) ? parsed.modes : fallbackPrefs.modes,
          importCountries: Array.isArray(parsed.importCountries)
            ? parsed.importCountries
            : fallbackPrefs.importCountries,
          exportCountries: Array.isArray(parsed.exportCountries)
            ? parsed.exportCountries
            : fallbackPrefs.exportCountries,
        };
      }
    } catch {
      // Ignore storage errors
    }
    return fallbackPrefs;
  };

  const loadSavedDocs = (): StoredDocuments => {
    try {
      const raw = localStorage.getItem(docsKey);
      if (raw) return JSON.parse(raw) as StoredDocuments;
    } catch {
      // Ignore storage errors
    }
    return { signedAgreement: null, supportingDocument: null };
  };

  const [savedPrefs, setSavedPrefs] = useState<StoredPreferences>(loadSavedPrefs);
  const [draftPrefs, setDraftPrefs] = useState<StoredPreferences>(savedPrefs);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Documents state
  const [uploadedDocs, setUploadedDocs] = useState<StoredDocuments>(loadSavedDocs);

  // Hydrate live shippingPreferences & uploaded documents from Firestore `/users/{userId}`
  useEffect(() => {
    if (isDemoMode || !userId) return;
    let cancelled = false;
    getDoc(doc(db, "users", userId))
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const data = snap.data() as Record<string, unknown>;
        const sp = data.shippingPreferences as
          | {
              direction?: ShippingDirection | null;
              preferredModes?: FreightMode[];
              importOriginCountries?: string[];
              exportDestinationCountries?: string[];
            }
          | undefined;
        if (sp) {
          const hydrated: StoredPreferences = {
            direction: sp.direction || "both",
            modes: Array.isArray(sp.preferredModes) ? sp.preferredModes : [],
            importCountries: Array.isArray(sp.importOriginCountries)
              ? sp.importOriginCountries
              : [],
            exportCountries: Array.isArray(sp.exportDestinationCountries)
              ? sp.exportDestinationCountries
              : [],
          };
          setSavedPrefs(hydrated);
          setDraftPrefs(hydrated);
          try {
            localStorage.setItem(prefsKey, JSON.stringify(hydrated));
          } catch {
            // ignore
          }
        }

        const docsMap = data.documents as
          | Record<
              string,
              { fileName?: string; fileSizeBytes?: number; uploadedAtIso?: string }
            >
          | undefined;
        if (docsMap) {
          const nextDocs: StoredDocuments = {
            commercialRegistration: docsMap.commercial_registration?.fileName
              ? {
                  name: docsMap.commercial_registration.fileName,
                  sizeLabel: formatFileSize(docsMap.commercial_registration.fileSizeBytes || 0),
                  uploadedAt: docsMap.commercial_registration.uploadedAtIso || "",
                }
              : null,
            taxCard: docsMap.tax_card?.fileName
              ? {
                  name: docsMap.tax_card.fileName,
                  sizeLabel: formatFileSize(docsMap.tax_card.fileSizeBytes || 0),
                  uploadedAt: docsMap.tax_card.uploadedAtIso || "",
                }
              : null,
            signedAgreement: docsMap.signed_agreement?.fileName
              ? {
                  name: docsMap.signed_agreement.fileName,
                  sizeLabel: formatFileSize(docsMap.signed_agreement.fileSizeBytes || 0),
                  uploadedAt: docsMap.signed_agreement.uploadedAtIso || "",
                }
              : null,
            supportingDocument: docsMap.other_document?.fileName
              ? {
                  name: docsMap.other_document.fileName,
                  sizeLabel: formatFileSize(docsMap.other_document.fileSizeBytes || 0),
                  uploadedAt: docsMap.other_document.uploadedAtIso || "",
                }
              : null,
          };
          setUploadedDocs(nextDocs);
          try {
            localStorage.setItem(docsKey, JSON.stringify(nextDocs));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // Offline fallback keeps localStorage values
      });
    return () => {
      cancelled = true;
    };
  }, [isDemoMode, userId, prefsKey, docsKey]);
  const [pendingCr, setPendingCr] = useState<File | null>(null);
  const [pendingTaxCard, setPendingTaxCard] = useState<File | null>(null);
  const [crError, setCrError] = useState<string | null>(null);
  const [taxCardError, setTaxCardError] = useState<string | null>(null);
  const [pendingSignedAgreement, setPendingSignedAgreement] = useState<File | null>(null);
  const [pendingSupportingDoc, setPendingSupportingDoc] = useState<File | null>(null);
  const [signedAgreementError, setSignedAgreementError] = useState<string | null>(null);
  const [supportingDocError, setSupportingDocError] = useState<string | null>(null);
  const [uploadingDocs, setUploadingDocs] = useState(false);

  // Feedback toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const isDirty = useMemo(() => {
    return JSON.stringify(draftPrefs) !== JSON.stringify(savedPrefs);
  }, [draftPrefs, savedPrefs]);

  const toggleFreightMode = (mode: FreightMode) => {
    setDraftPrefs((prev) => {
      const exists = prev.modes.includes(mode);
      return {
        ...prev,
        modes: exists
          ? prev.modes.filter((m) => m !== mode)
          : [...prev.modes, mode],
      };
    });
  };

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    try {
      await saveClientShippingPreferencesApi({
        direction: draftPrefs.direction,
        preferredModes: draftPrefs.modes,
        importOriginCountries: draftPrefs.importCountries,
        exportDestinationCountries: draftPrefs.exportCountries,
      });
    } catch (err) {
      console.warn("[Account] Cloud sync skipped/failed, saving locally:", err);
    } finally {
      try {
        localStorage.setItem(prefsKey, JSON.stringify(draftPrefs));
      } catch {
        // Ignore quota errors
      }
      setSavedPrefs(draftPrefs);
      setSavingPrefs(false);
      setIsEditingPrefs(false);
      onProfileUpdated?.();
      showToast(
        t("Shipping preferences saved.", "تم حفظ تفضيلات الشحن بنجاح.")
      );
    }
  };

  const handleCancelPreferences = () => {
    setDraftPrefs(savedPrefs);
    setIsEditingPrefs(false);
    showToast(t("Changes discarded.", "تم التراجع عن التعديلات."));
  };

  const hasPendingFiles = Boolean(
    pendingCr || pendingTaxCard || pendingSignedAgreement || pendingSupportingDoc
  );

  const handleUploadDocuments = async () => {
    if (!hasPendingFiles) {
      showToast(
        t(
          "Please choose at least one document to upload.",
          "يرجى اختيار مستند واحد على الأقل للرفع."
        )
      );
      return;
    }
    setUploadingDocs(true);
    try {
      let crMeta = uploadedDocs.commercialRegistration ?? null;
      let taxMeta = uploadedDocs.taxCard ?? null;
      let signedMeta = uploadedDocs.signedAgreement;
      let supportingMeta = uploadedDocs.supportingDocument;

      if (pendingCr) {
        const res = await uploadAndAttachCompanyDocumentApi(
          "commercial_registration",
          pendingCr
        );
        crMeta = {
          name: res.fileName,
          sizeLabel: formatFileSize(res.fileSizeBytes),
          uploadedAt: res.uploadedAtIso,
        };
      }

      if (pendingTaxCard) {
        const res = await uploadAndAttachCompanyDocumentApi(
          "tax_card",
          pendingTaxCard
        );
        taxMeta = {
          name: res.fileName,
          sizeLabel: formatFileSize(res.fileSizeBytes),
          uploadedAt: res.uploadedAtIso,
        };
      }

      if (pendingSignedAgreement) {
        const res = await uploadAndAttachCompanyDocumentApi(
          "signed_agreement",
          pendingSignedAgreement
        );
        signedMeta = {
          name: res.fileName,
          sizeLabel: formatFileSize(res.fileSizeBytes),
          uploadedAt: res.uploadedAtIso,
        };
      }

      if (pendingSupportingDoc) {
        const res = await uploadAndAttachCompanyDocumentApi(
          "other_document",
          pendingSupportingDoc
        );
        supportingMeta = {
          name: res.fileName,
          sizeLabel: formatFileSize(res.fileSizeBytes),
          uploadedAt: res.uploadedAtIso,
        };
      }

      const nextDocs: StoredDocuments = {
        commercialRegistration: crMeta,
        taxCard: taxMeta,
        signedAgreement: signedMeta,
        supportingDocument: supportingMeta,
      };
      try {
        localStorage.setItem(docsKey, JSON.stringify(nextDocs));
      } catch {
        // Ignore quota errors
      }
      setUploadedDocs(nextDocs);
      setPendingCr(null);
      setPendingTaxCard(null);
      setPendingSignedAgreement(null);
      setPendingSupportingDoc(null);
      onProfileUpdated?.();
      showToast(
        t(
          "Company documents uploaded successfully.",
          "تم رفع مستندات الشركة بنجاح."
        )
      );
    } catch (err) {
      console.error("[Account] Document upload error:", err);
      showToast(
        t(
          "Upload failed. Please check your connection and try again.",
          "تعذر رفع المستندات. يرجى التحقق من الاتصال والمحاولة مجددًا."
        )
      );
    } finally {
      setUploadingDocs(false);
    }
  };

  const directionOptions: { id: ShippingDirection; label: string }[] = [
    { id: "import", label: t("Import", "استيراد") },
    { id: "export", label: t("Export", "تصدير") },
    { id: "both", label: t("Both", "كلاهما") },
  ];

  const modeOptions: { id: FreightMode; label: string }[] = [
    { id: "sea", label: t("Sea", "بحري") },
    { id: "air", label: t("Air", "جوي") },
    { id: "road", label: t("Road", "بري") },
  ];

  const resolvedCountry = country || t("Egypt", "مصر");

  const getCountryLabel = (code: string) => {
    const found = COUNTRY_CATALOG.find((c) => c.code === code);
    if (!found) return code;
    return isArabic ? found.ar : found.en;
  };

  const getDirectionSummary = (dir: ShippingDirection) => {
    if (dir === "import") return t("Import", "استيراد");
    if (dir === "export") return t("Export", "تصدير");
    return t("Import & Export", "استيراد وتصدير");
  };

  const getModeLabel = (mode: FreightMode) => {
    if (mode === "sea") return t("Sea", "بحري");
    if (mode === "air") return t("Air", "جوي");
    return t("Road", "بري");
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-[32px] py-[24px] flex flex-col gap-[24px]">
      {/* Emerald Glass Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 end-6 z-50 flex items-center gap-[10px] px-[18px] py-[12px] rounded-[12px] bg-[#061529]/95 backdrop-blur-md border border-white/15 text-white shadow-[0_12px_32px_rgba(6,21,41,0.32)]"
        >
          <span className="w-[8px] h-[8px] rounded-[2px] bg-[#16a34a] shrink-0" />
          <span className="text-[13px] font-bold">{toastMessage}</span>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          1. PAGE HEADER (Figma 4026:51603)
      ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-[4px]">
        <h1 className="text-[26px] sm:text-[28px] font-bold leading-[38px] sm:leading-[44px] text-[#061426]">
          {t("Company profile", "ملف الشركة")}
        </h1>
        <p className="text-[13px] font-medium leading-[22px] text-[#4e5e75]">
          {t(
            "Verified company details used by the brokerage team.",
            "بيانات الشركة الموثّقة المستخدمة بواسطة فريق الوساطة."
          )}
        </p>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. CARD 1 — PROFILE HERO (Figma 4026:51604)
      ───────────────────────────────────────────────────────────── */}
      <section
        style={GLASS_CARD_STYLE}
        className={`${GLASS_CARD_CLASS} flex flex-col sm:flex-row sm:items-center justify-between gap-[16px]`}
      >
        <div className="flex items-center gap-[16px]">
          {/* Company Avatar (Figma 262:2266 — 40px) */}
          <div className="w-[40px] h-[40px] rounded-full bg-[#f2f5fa] border border-[#d0d9e6] flex items-center justify-center shrink-0">
            <BuildingIcon />
          </div>

          <div className="flex flex-col gap-[6px]">
            <h2 className="text-[20px] font-bold leading-[28px] text-[#061426]">
              {companyName}
            </h2>

            {accountStatus === "pending_approval" ? (
              <div className="inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full bg-[#fff4dc] w-fit">
                <span className="w-[6px] h-[6px] bg-[#8a5a00] shrink-0" />
                <span className="text-[12px] font-bold leading-[20px] text-[#8a5a00]">
                  {t(
                    "Pending verification · Upload documents below",
                    "قيد التوثيق · يرجى رفع المستندات أدناه"
                  )}
                </span>
              </div>
            ) : accountStatus === "suspended" || accountStatus === "blocked" ? (
              <div className="inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full bg-[#fee4e2] w-fit">
                <span className="w-[6px] h-[6px] bg-[#b42318] shrink-0" />
                <span className="text-[12px] font-bold leading-[20px] text-[#b42318]">
                  {t("Account restricted", "الحساب مقيّد")}
                </span>
              </div>
            ) : (
              isEmailVerified && (
                <div className="inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full bg-[#e6f5ee] w-fit">
                  <span className="w-[6px] h-[6px] bg-[#13734d] shrink-0" />
                  <span className="text-[12px] font-bold leading-[20px] text-[#13734d]">
                    {t(
                      "Verified company account",
                      "حساب شركة موثّق ومعتمد"
                    )}
                  </span>
                </div>
              )
            )}
          </div>
        </div>

        <p className="text-[13px] font-medium leading-[22px] text-[#182436]">
          {t(
            "Company details are read-only on this page.",
            "بيانات الشركة للعرض فقط في هذه الصفحة."
          )}
        </p>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. CARD 2 — COMPANY DETAILS (Figma 4026:51611)
      ───────────────────────────────────────────────────────────── */}
      <section style={GLASS_CARD_STYLE} className={GLASS_CARD_CLASS}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-[24px]">
          <div className="flex flex-col gap-[4px]">
            <span className="text-[12px] font-semibold leading-[20px] text-[#4e5e75]">
              {t("Primary contact", "جهة الاتصال الرئيسية")}
            </span>
            <span className="text-[14px] font-bold leading-[24px] text-[#061426]">
              {primaryContact}
            </span>
          </div>

          <div className="flex flex-col gap-[4px]">
            <span className="text-[12px] font-semibold leading-[20px] text-[#4e5e75]">
              {t("Business email", "البريد الإلكتروني للعمل")}
            </span>
            <span
              dir="ltr"
              className={`text-[14px] font-bold leading-[24px] text-[#061426] ${
                isArabic ? "text-right" : "text-left"
              }`}
            >
              {businessEmail}
            </span>
          </div>

          <div className="flex flex-col gap-[4px]">
            <span className="text-[12px] font-semibold leading-[20px] text-[#4e5e75]">
              {t("Country", "الدولة")}
            </span>
            <span className="text-[14px] font-bold leading-[24px] text-[#061426]">
              {resolvedCountry}
            </span>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. CARD 3 — SHIPPING PREFERENCES
             View Mode (Figma 4026:51363) <-> Edit Mode (Figma 4026:51602)
      ───────────────────────────────────────────────────────────── */}
      <section
        style={GLASS_CARD_STYLE}
        className={`${GLASS_CARD_CLASS} flex flex-col gap-[18px]`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[16px]">
          <div className="flex flex-col gap-[4px]">
            <h3 className="text-[16px] font-bold leading-[26px] text-[#061426]">
              {t("Shipping preferences", "تفضيلات الشحن")}
            </h3>
            <p className="text-[13px] font-medium leading-[22px] text-[#182436]">
              {t(
                "Optional. Helps us share relevant freight offers with you and never restricts the requests you can submit.",
                "اختياري. تساعدنا على مشاركة عروض شحن مناسبة معك، ولا تقيّد الطلبات التي يمكنك إرسالها."
              )}
            </p>
          </div>

          {!isEditingPrefs && (
            <button
              type="button"
              onClick={() => {
                setDraftPrefs(savedPrefs);
                setIsEditingPrefs(true);
              }}
              className="inline-flex items-center justify-center h-[40px] px-[20px] rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] transition-colors shrink-0 self-start sm:self-center cursor-pointer"
            >
              {t("Edit preferences", "تعديل التفضيلات")}
            </button>
          )}
        </div>

        {!isEditingPrefs ? (
          /* ── VIEW MODE (Figma 4026:51391) — 4-Column Detail Grid ── */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[24px]">
            {/* 1. Shipping direction */}
            <div className="flex flex-col gap-[8px]">
              <span className="text-[12px] font-semibold text-[#4e5e75]">
                {t("Shipping direction", "اتجاه الشحن")}
              </span>
              <span className="text-[14px] font-bold text-[#061426]">
                {getDirectionSummary(savedPrefs.direction)}
              </span>
            </div>

            {/* 2. Preferred freight modes */}
            <div className="flex flex-col gap-[8px]">
              <span className="text-[12px] font-semibold text-[#4e5e75]">
                {t("Preferred freight modes", "أنماط الشحن المفضلة")}
              </span>
              <div className="flex flex-wrap gap-[6px]">
                {savedPrefs.modes.length > 0 ? (
                  savedPrefs.modes.map((m) => (
                    <span
                      key={m}
                      className="inline-flex items-center bg-[#eef3fa] border border-[#d0d9e6] rounded-[8px] px-[10px] py-[5px] text-[13px] font-semibold text-[#142033]"
                    >
                      {getModeLabel(m)}
                    </span>
                  ))
                ) : (
                  <span className="text-[13px] font-medium text-[#64748b]">—</span>
                )}
              </div>
            </div>

            {/* 3. Frequent import origins */}
            <div className="flex flex-col gap-[8px]">
              <span className="text-[12px] font-semibold text-[#4e5e75]">
                {t("Frequent import origins", "دول الاستيراد المتكررة")}
              </span>
              <div className="flex flex-wrap gap-[6px]">
                {savedPrefs.importCountries.length > 0 ? (
                  savedPrefs.importCountries.map((code) => (
                    <span
                      key={code}
                      className="inline-flex items-center bg-[#eef3fa] border border-[#d0d9e6] rounded-[8px] px-[10px] py-[5px] text-[13px] font-semibold text-[#142033]"
                    >
                      {getCountryLabel(code)}
                    </span>
                  ))
                ) : (
                  <span className="text-[13px] font-medium text-[#64748b]">—</span>
                )}
              </div>
            </div>

            {/* 4. Frequent export destinations */}
            <div className="flex flex-col gap-[8px]">
              <span className="text-[12px] font-semibold text-[#4e5e75]">
                {t("Frequent export destinations", "وجهات التصدير المتكررة")}
              </span>
              <div className="flex flex-wrap gap-[6px]">
                {savedPrefs.exportCountries.length > 0 ? (
                  savedPrefs.exportCountries.map((code) => (
                    <span
                      key={code}
                      className="inline-flex items-center bg-[#eef3fa] border border-[#d0d9e6] rounded-[8px] px-[10px] py-[5px] text-[13px] font-semibold text-[#142033]"
                    >
                      {getCountryLabel(code)}
                    </span>
                  ))
                ) : (
                  <span className="text-[13px] font-medium text-[#64748b]">—</span>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ── EDIT MODE (Figma 4026:51602) ── */
          <>
            {/* Option Chip Groups Row (Figma 4026:51627) */}
            <div className="flex flex-col lg:flex-row lg:items-start gap-[20px] lg:gap-[32px]">
              {/* Shipping Direction (Single Select) */}
              <div className="flex flex-col gap-[10px]">
                <div className="flex items-center gap-[8px]">
                  <span className="text-[13px] font-semibold text-[#061426]">
                    {t("Shipping direction", "اتجاه الشحن")}
                  </span>
                  <span className="text-[12px] font-medium text-[#4e5e75]">
                    {t("Choose one", "اختر واحدًا")}
                  </span>
                </div>

                <div className="flex flex-wrap gap-[8px]">
                  {directionOptions.map((opt) => {
                    const selected = draftPrefs.direction === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setDraftPrefs((prev) => ({ ...prev, direction: opt.id }))
                        }
                        className={`inline-flex items-center gap-[6px] h-[38px] px-[14px] rounded-[12px] text-[13px] font-semibold transition-all cursor-pointer ${
                          selected
                            ? "bg-[#e3edfd] border-[1.5px] border-[#2f6bff] text-[#0b3ea8] shadow-[0_2px_8px_rgba(47,107,255,0.14)]"
                            : "bg-white/90 border border-[#d0d9e6] text-[#142033] hover:bg-white hover:border-[#9eb3d1]"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && <CheckIcon className="w-[14px] h-[14px]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preferred Freight Modes (Multi Select) */}
              <div className="flex flex-col gap-[10px]">
                <div className="flex items-center gap-[8px]">
                  <span className="text-[13px] font-semibold text-[#061426]">
                    {t("Preferred freight modes", "أنماط الشحن المفضلة")}
                  </span>
                  <span className="text-[12px] font-medium text-[#4e5e75]">
                    {t("Select all that apply", "اختر كل ما ينطبق")}
                  </span>
                </div>

                <div className="flex flex-wrap gap-[8px]">
                  {modeOptions.map((opt) => {
                    const selected = draftPrefs.modes.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleFreightMode(opt.id)}
                        className={`inline-flex items-center gap-[6px] h-[38px] px-[14px] rounded-[12px] text-[13px] font-semibold transition-all cursor-pointer ${
                          selected
                            ? "bg-[#e3edfd] border-[1.5px] border-[#2f6bff] text-[#0b3ea8] shadow-[0_2px_8px_rgba(47,107,255,0.14)]"
                            : "bg-white/90 border border-[#d0d9e6] text-[#142033] hover:bg-white hover:border-[#9eb3d1]"
                        }`}
                      >
                        {opt.id === "sea" && <SeaModeIcon active={selected} />}
                        {opt.id === "air" && <AirModeIcon active={selected} />}
                        {opt.id === "road" && <RoadModeIcon active={selected} />}
                        <span>{opt.label}</span>
                        {selected && <CheckIcon className="w-[14px] h-[14px]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Frequent Import / Export Countries Grid (Figma 4026:51644) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-[20px]">
              <CountryMultiSelect
                label={t(
                  "Frequent import origin countries",
                  "دول منشأ الاستيراد المتكررة"
                )}
                selectedCodes={draftPrefs.importCountries}
                onChange={(next) =>
                  setDraftPrefs((prev) => ({ ...prev, importCountries: next }))
                }
                isArabic={isArabic}
                t={t}
              />

              <CountryMultiSelect
                label={t(
                  "Frequent export destination countries",
                  "دول وجهة التصدير المتكررة"
                )}
                selectedCodes={draftPrefs.exportCountries}
                onChange={(next) =>
                  setDraftPrefs((prev) => ({ ...prev, exportCountries: next }))
                }
                isArabic={isArabic}
                t={t}
              />
            </div>

            {/* Actions Row (Figma 4026:51662) */}
            <div className="flex flex-wrap items-center gap-[12px] pt-[4px]">
              <button
                type="button"
                disabled={savingPrefs}
                onClick={handleSavePreferences}
                className="inline-flex items-center justify-center gap-[8px] h-[40px] px-[24px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] disabled:opacity-70 text-[#061529] text-[14px] font-bold shadow-[0_4px_12px_rgba(241,160,55,0.28)] transition-all active:scale-[0.98] cursor-pointer"
              >
                {savingPrefs && <SpiderButtonSpinner />}
                <span>
                  {savingPrefs
                    ? t("Saving…", "جارٍ الحفظ…")
                    : t("Save preferences", "حفظ التفضيلات")}
                </span>
              </button>

              <button
                type="button"
                disabled={savingPrefs}
                onClick={handleCancelPreferences}
                className="inline-flex items-center justify-center h-[40px] px-[20px] rounded-[8px] text-[14px] font-bold text-[#061426] hover:bg-white/70 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
            </div>
          </>
        )}
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. CARD 4 — ADDITIONAL COMPANY DOCUMENTS (Figma 4026:51665)
      ───────────────────────────────────────────────────────────── */}
      <section
        style={GLASS_CARD_STYLE}
        className={`${GLASS_CARD_CLASS} flex flex-col gap-[16px]`}
      >
        <div className="flex flex-col gap-[4px]">
          <h3 className="text-[16px] font-bold leading-[26px] text-[#061426]">
            {t("Additional company documents", "مستندات شركة إضافية")}
          </h3>
          <p className="text-[13px] font-medium leading-[22px] text-[#182436]">
            {t(
              "You can upload a signed agreement or supporting company document at any time.",
              "يمكنك رفع اتفاقية موقعة أو مستند داعم للشركة في أي وقت."
            )}
          </p>
        </div>

        {/* 2-Column File Pickers (Spec Section 4: Commercial Registration, Tax Card, Signed Agreement, Other) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[16px]">
          <GlassFileDropZone
            label={t("Commercial Registration", "السجل التجاري")}
            pendingFile={pendingCr}
            uploadedDoc={uploadedDocs.commercialRegistration ?? null}
            error={crError}
            onSelectFile={(file, err) => {
              setPendingCr(file);
              setCrError(err);
            }}
            t={t}
          />

          <GlassFileDropZone
            label={t("Tax Card", "البطاقة الضريبية")}
            pendingFile={pendingTaxCard}
            uploadedDoc={uploadedDocs.taxCard ?? null}
            error={taxCardError}
            onSelectFile={(file, err) => {
              setPendingTaxCard(file);
              setTaxCardError(err);
            }}
            t={t}
          />

          <GlassFileDropZone
            label={t("Signed Agreement", "الاتفاقية الموقعة")}
            pendingFile={pendingSignedAgreement}
            uploadedDoc={uploadedDocs.signedAgreement}
            error={signedAgreementError}
            onSelectFile={(file, err) => {
              setPendingSignedAgreement(file);
              setSignedAgreementError(err);
            }}
            t={t}
          />

          <GlassFileDropZone
            label={t("Additional Company Document", "مستند شركة إضافي")}
            pendingFile={pendingSupportingDoc}
            uploadedDoc={uploadedDocs.supportingDocument}
            error={supportingDocError}
            onSelectFile={(file, err) => {
              setPendingSupportingDoc(file);
              setSupportingDocError(err);
            }}
            t={t}
          />
        </div>

        {/* Upload Selected Documents Button (Figma 4026:51676) */}
        <div className="pt-[2px]">
          <button
            type="button"
            disabled={uploadingDocs}
            onClick={handleUploadDocuments}
            style={GLASS_CARD_STYLE}
            className="backdrop-blur-[10px] inline-flex items-center justify-center gap-[8px] h-[40px] px-[20px] rounded-[8px] border-[1.5px] border-[#fffffff2] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] text-[14px] font-bold text-[#061426] hover:bg-white/90 disabled:opacity-60 transition-all active:scale-[0.98] cursor-pointer"
          >
            {uploadingDocs ? <SpiderButtonSpinner /> : <UploadSmallIcon />}
            <span>
              {uploadingDocs
                ? t("Uploading…", "جارٍ الرفع…")
                : t("Upload selected documents", "رفع المستندات المحددة")}
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
