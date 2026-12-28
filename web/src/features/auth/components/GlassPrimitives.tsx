/**
 * @file src/features/auth/components/GlassPrimitives.tsx
 * @description Exact Figma 1090:613 ("Auth glass components" — Theme=Clear) UI primitives:
 *              - GlassModalSurface (1096:1834)
 *              - GlassField (1097:1847 / 1097:1852 / 1097:1857)
 *              - GlassButton (1090:630 Primary / 1102:1855 Clear)
 *              - GlassCheckbox (1097:1862 / 1097:1865)
 *              - GlassChoiceCard (1097:1870 / 1097:1879 / 1097:1888)
 *              - GlassDocumentRow (1211:2963 / 1212:3039)
 */

import React, { useState, useRef, useId } from "react";
import { UploadedDocumentMeta } from "../domain/auth.types";

/* ── Glass Modal Surface (Exact Figma 1096:1834 Clear Glass) ── */
interface GlassModalSurfaceProps {
  children: React.ReactNode;
  className?: string;
}

export function GlassModalSurface({
  children,
  className = "",
}: GlassModalSurfaceProps) {
  return (
    <div
      className={`relative rounded-[24px] border border-white/50 shadow-[0px_24px_48px_0px_rgba(0,5,20,0.45)] overflow-hidden ${className}`}
    >
      {/* Exact Figma Clear Glass Surface Layer (GPU-friendly: relies on outer scrim blur to avoid double backdrop-filter lag) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none rounded-[24px]"
        style={{
          backgroundImage:
            "linear-gradient(131.29deg, rgba(255, 255, 255, 0.17) 0%, rgba(255, 255, 255, 0.04) 45.83%, rgba(255, 255, 255, 0.015) 83.33%), linear-gradient(90deg, rgba(11, 28, 54, 0.78) 0%, rgba(11, 28, 54, 0.78) 100%)",
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/* ── Glass Close Button (36×36 Circle) ── */
export function GlassCloseButton({
  onClick,
  ariaLabel,
}: {
  onClick: () => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="w-[36px] h-[36px] rounded-full bg-white/[0.08] hover:bg-white/[0.18] border border-white/[0.25] text-white/90 hover:text-white flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 active:scale-95"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M4.5 4.5L13.5 13.5M13.5 4.5L4.5 13.5" />
      </svg>
    </button>
  );
}

/* ── Glass Field (Exact Figma 1097:1847 Clear Input) ── */
interface GlassFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "password" | "tel";
  placeholder?: string;
  helper?: string;
  error?: string;
  required?: boolean;
  autoComplete?: string;
  dir?: "ltr" | "rtl";
}

export function GlassField({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  helper,
  error,
  required,
  autoComplete,
  dir,
}: GlassFieldProps) {
  const fieldId = useId();
  const [focused, setFocused] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  const isPassword = type === "password";
  const resolvedType = isPassword ? (showPwd ? "text" : "password") : type;

  const borderClass = error
    ? "border-[1.5px] border-[#ff8a73] shadow-[0px_0px_0px_3px_rgba(255,138,115,0.25)]"
    : focused
    ? "border-[1.5px] border-[#7aa8ff] shadow-[0px_0px_0px_3px_rgba(77,139,255,0.25)]"
    : "border border-white/[0.24] shadow-[inset_0px_1px_2px_0px_rgba(0,0,0,0.12)]";

  return (
    <div className="flex flex-col gap-[6px] w-full">
      <label
        htmlFor={fieldId}
        className="text-[13px] font-semibold text-white/[0.92] leading-snug"
      >
        {label}
        {required && <span className="text-[#9cc2ff] ms-0.5">*</span>}
      </label>

      <div
        className={`relative h-[46px] rounded-[12px] flex items-center px-[14px] transition-all duration-150 ${borderClass}`}
        style={{
          backgroundImage: focused
            ? "linear-gradient(90deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.08) 100%), linear-gradient(90deg, rgba(6,20,42,0.44) 0%, rgba(6,20,42,0.44) 100%)"
            : "linear-gradient(90deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.06) 100%), linear-gradient(90deg, rgba(6,20,42,0.34) 0%, rgba(6,20,42,0.34) 100%)",
        }}
      >
        <input
          id={fieldId}
          type={resolvedType}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          dir={dir}
          className="w-full bg-transparent text-[14px] font-medium text-white placeholder:text-white/40 focus:outline-none"
        />

        {isPassword && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowPwd((v) => !v)}
            className="ms-2 text-white/60 hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label={showPwd ? "Hide password" : "Show password"}
          >
            {showPwd ? (
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        )}
      </div>

      {error ? (
        <p className="text-[12px] font-medium text-[#ff9b87] leading-snug">
          {error}
        </p>
      ) : helper ? (
        <p className="text-[12px] font-medium text-white/[0.62] leading-snug">
          {helper}
        </p>
      ) : null}
    </div>
  );
}

/* ── Glass Button (Exact Figma 1090:630 Primary & 1102:1855 Clear) ── */
interface GlassButtonProps {
  children: React.ReactNode;
  variant?: "primary" | "clear";
  type?: "button" | "submit";
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}

export function GlassButton({
  children,
  variant = "primary",
  type = "button",
  onClick,
  disabled = false,
  loading = false,
  className = "",
}: GlassButtonProps) {
  const isPrimary = variant === "primary";

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`relative h-[48px] w-full px-[20px] rounded-[12px] border border-solid flex items-center justify-center gap-2 text-[15px] font-bold text-white transition-all duration-[180ms] ease-out cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.97] active:duration-[100ms] ${
        isPrimary
          ? "border-white/[0.45] shadow-[0px_6px_14px_rgba(0,51,122,0.34),inset_0px_1px_0px_rgba(255,255,255,0.28)] hover:brightness-110"
          : "border-white/[0.32] shadow-[0px_2px_6px_rgba(0,5,20,0.18),inset_0px_1px_0px_rgba(255,255,255,0.25)] hover:bg-white/[0.08]"
      } ${className}`}
      style={
        isPrimary
          ? {
              backgroundImage:
                "linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(180deg, rgb(26, 124, 245) 0%, rgb(0, 82, 199) 100%)",
            }
          : {
              backgroundImage:
                "linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 60%), linear-gradient(90deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.12) 100%)",
            }
      }
    >
      {loading && (
        <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
      )}
      <span>{children}</span>
    </button>
  );
}

/* ── Glass Checkbox (Exact Figma 1097:1862 Clear) ── */
interface GlassCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  error?: string;
}

export function GlassCheckbox({
  checked,
  onChange,
  label,
  error,
}: GlassCheckboxProps) {
  return (
    <div className="flex flex-col gap-1">
      <label className="inline-flex items-start gap-[10px] cursor-pointer select-none">
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          onClick={() => onChange(!checked)}
          className={`mt-0.5 w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-all duration-150 cursor-pointer ${
            checked
              ? "bg-[#1a7cf5] border-[#7aa8ff] shadow-[0_0_0_2px_rgba(77,139,255,0.28)]"
              : error
              ? "bg-white/10 border-[#ff8a73]"
              : "bg-white/10 border-white/[0.45] hover:border-white/75"
          }`}
        >
          {checked && (
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              stroke="white"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2.5 6.2L5 8.6L9.5 3.5" />
            </svg>
          )}
        </button>
        <span className="text-[13px] font-medium text-white/[0.85] leading-snug">
          {label}
        </span>
      </label>
      {error && (
        <p className="text-[12px] font-medium text-[#ff9b87] ps-[28px]">
          {error}
        </p>
      )}
    </div>
  );
}

/* ── Glass Choice Card (Exact Figma 1097:1870 / 1097:1888 Clear) ── */
interface GlassChoiceCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  selected: boolean;
  onSelect: () => void;
  compact?: boolean;
}

export function GlassChoiceCard({
  title,
  description,
  icon,
  selected,
  onSelect,
  compact = false,
}: GlassChoiceCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group relative w-full text-start rounded-[16px] border transition-[border-color,background-color,box-shadow,transform] duration-[300ms] ease-[cubic-bezier(0,0,0.58,1)] cursor-pointer flex flex-col justify-between focus:outline-none active:scale-[0.985] ${
        compact ? "p-[18px] min-h-[184px]" : "p-[18px] min-h-[184px]"
      } ${
        selected
          ? "border-[#7aa8ff] border-2 shadow-[0px_10px_20px_0px_rgba(0,5,20,0.3),inset_0px_0px_16px_0px_rgba(77,139,255,0.35),inset_0px_1px_0px_0px_rgba(255,255,255,0.22)]"
          : "border-white/[0.22] bg-white/[0.08] shadow-[0px_4px_10px_0px_rgba(0,5,20,0.16),inset_0px_1px_0px_0px_rgba(255,255,255,0.22)] hover:bg-white/[0.12] hover:border-white/[0.38]"
      }`}
      style={
        selected
          ? {
              backgroundImage:
                "linear-gradient(145deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(47, 107, 255, 0.26) 0%, rgba(47, 107, 255, 0.26) 100%)",
            }
          : {
              backgroundImage:
                "linear-gradient(145deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.06) 0%, rgba(255, 255, 255, 0.06) 100%)",
            }
      }
    >
      {/* Top Row: Exact Figma 44×44 Icon Tile + 22×22 Check Mark */}
      <div className="flex items-start justify-between w-full mb-3">
        <div
          className={`w-[44px] h-[44px] rounded-[12px] flex items-center justify-center transition-colors duration-[220ms] ${
            selected
              ? "bg-[#2f6bff] text-white"
              : "bg-white/[0.12] text-white/90 group-hover:bg-white/[0.18]"
          }`}
        >
          {icon}
        </div>

        <div
          className={`w-[22px] h-[22px] rounded-full flex items-center justify-center transition-all duration-[220ms] ${
            selected
              ? "bg-[#2f6bff] text-white"
              : "bg-white/[0.08] border border-white/[0.4]"
          }`}
        >
          {selected && (
            <img
              src={`${import.meta.env.BASE_URL}spider/reg-check.svg`}
              alt=""
              width={14}
              height={14}
              className="w-[14px] h-[14px]"
            />
          )}
        </div>
      </div>

      {/* Text Content */}
      <div>
        <h3
          className={`font-bold text-white leading-snug ${
            compact ? "text-[14.5px]" : "text-[16px]"
          }`}
        >
          {title}
        </h3>
        <p
          className={`mt-1.5 text-white/[0.74] font-medium leading-[1.48] ${
            compact ? "text-[12px]" : "text-[13px]"
          }`}
        >
          {description}
        </p>
      </div>
    </button>
  );
}

/* ── Glass Document Upload Row (Figma 1211:2963 / 1212:3039) ── */
interface GlassDocumentRowProps {
  title: string;
  required?: boolean;
  uploaded?: UploadedDocumentMeta;
  emptyLabel: string;
  chooseLabel: string;
  replaceLabel: string;
  onSelectFile: (file: File) => void;
  onRemove: () => void;
}

export function GlassDocumentRow({
  title,
  required,
  uploaded,
  emptyLabel,
  chooseLabel,
  replaceLabel,
  onSelectFile,
  onRemove,
}: GlassDocumentRowProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="rounded-[12px] border border-white/[0.18] bg-[rgba(6,20,42,0.34)] px-[14px] py-[12px] flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-[32px] h-[32px] rounded-full flex items-center justify-center shrink-0 ${
            uploaded
              ? "bg-[#1fa37a]/25 border border-[#1fa37a]/60 text-[#34d399]"
              : "bg-white/[0.08] border border-white/[0.18] text-white/60"
          }`}
        >
          {uploaded ? (
            <svg
              width="14"
              height="14"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2.5 6.2L5 8.6L9.5 3.5" />
            </svg>
          ) : (
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
          )}
        </div>

        <div className="min-w-0">
          <div className="text-[13px] font-bold text-white truncate">
            {title}
            {required && <span className="text-[#9cc2ff] ms-0.5">*</span>}
          </div>
          <div className="text-[11.5px] font-medium text-white/[0.62] truncate mt-0.5">
            {uploaded
              ? `${uploaded.fileName} · ${formatSize(uploaded.fileSizeBytes)}`
              : emptyLabel}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onSelectFile(file);
            e.target.value = "";
          }}
        />
        {uploaded && (
          <button
            type="button"
            onClick={onRemove}
            className="text-[11.5px] font-semibold text-white/60 hover:text-[#ff9b87] px-2 py-1 transition-colors cursor-pointer"
          >
            ×
          </button>
        )}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="h-[32px] px-3 rounded-[8px] bg-white/[0.10] hover:bg-white/[0.18] border border-white/[0.24] text-[12px] font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          {uploaded ? replaceLabel : chooseLabel}
        </button>
      </div>
    </div>
  );
}

/* ── Glass Alert Banner (Exact Figma 4036:32810 Error & 4036:36705 Amber Warning) ── */
interface GlassAlertBannerProps {
  tone: "error" | "warning";
  title: string;
  description: string;
}

export function GlassAlertBanner({
  tone,
  title,
  description,
}: GlassAlertBannerProps) {
  const isError = tone === "error";
  return (
    <div
      role="alert"
      className={`rounded-[12px] border px-[14px] py-[12px] flex items-start gap-[10px] shadow-xs ${
        isError
          ? "bg-[#fff5f5] border-[#f5c2c0] text-[#7f1d1d]"
          : "bg-[#fffbeb] border-[#f5d08a] text-[#78350f]"
      }`}
    >
      <span
        className={`mt-0.5 shrink-0 ${
          isError ? "text-[#dc2626]" : "text-[#d97706]"
        }`}
      >
        {isError ? (
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        ) : (
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold leading-snug">{title}</p>
        <p
          className={`text-[12px] font-medium leading-[1.45] mt-0.5 ${
            isError ? "text-[#991b1b]" : "text-[#92400e]"
          }`}
        >
          {description}
        </p>
      </div>
    </div>
  );
}
