/**
 * @file src/pages/dashboard/client/request-detail/RequestDetailDialogs.tsx
 * @description 100% Figma-matched 4 Glass Action Dialogs for Client Request Detail (1154:129519):
 *              1. ConfirmOfferSelectionDialog (1154:134221)
 *              2. RequestClarificationDialog (1154:134842 + 1165:1617 Other selected)
 *              3. DeclineAllOffersDialog (1154:135439)
 *              4. CancelRequestDialog (1154:136029)
 */

import React, { useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import {
  CompareOfferModel,
  formatMoney,
  requestDetailAsset,
} from "./requestDetail.types";

const DIALOG_GLASS_STYLE = {
  backgroundImage:
    "linear-gradient(142deg, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.4) 50%), linear-gradient(90deg, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.88) 100%)",
};

/* ─────────────────────────────────────────────────────────────
   1. CONFIRM OFFER SELECTION DIALOG (Figma 1154:134221)
───────────────────────────────────────────────────────────── */
interface ConfirmOfferSelectionDialogProps {
  offer: CompareOfferModel | null;
  originLabel: string;
  destinationLabel: string;
  submitting?: boolean;
  onClose: () => void;
  onConfirm: (offer: CompareOfferModel) => void;
}

export function ConfirmOfferSelectionDialog({
  offer,
  originLabel,
  destinationLabel,
  submitting = false,
  onClose,
  onConfirm,
}: ConfirmOfferSelectionDialogProps) {
  const { isArabic, t } = useLanguage();
  if (!offer) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-[#061529]/60 backdrop-blur-[4px] overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-[520px] max-h-[92dvh] my-auto overflow-y-auto overscroll-contain spider-scroll rounded-[18px] p-[20px] sm:p-[24px] pb-[max(20px,env(safe-area-inset-bottom))] backdrop-blur-[14px] border border-white/95 shadow-[2px_16px_40px_rgba(6,21,41,0.28)] flex flex-col gap-[18px]"
        style={DIALOG_GLASS_STYLE}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-[4px]">
            <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#0f64ae]">
              {t("Confirm offer selection", "تأكيد اختيار العرض")}
            </span>
            <h3 className="text-[20px] font-bold leading-[28px] tracking-[-0.1px] text-[#061426]">
              {isArabic ? offer.labelAr : offer.labelEn} · {offer.carrierName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "إغلاق")}
            className="w-[36px] h-[36px] rounded-[8px] hover:bg-black/5 flex items-center justify-center text-[#4e5e75] text-[18px] font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Route summary */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-[12px] bg-[#061529] text-white text-[13px] font-bold">
          <span className="truncate">{originLabel}</span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#0c2340] text-[#8cc7ff] text-[11px] font-semibold shrink-0">
            {offer.isDirect
              ? t("Direct", "مباشر")
              : t(
                  `via ${offer.transitViaEn}`,
                  `عبر ${offer.transitViaAr}`
                )}
          </span>
          <span className="truncate text-end">{destinationLabel}</span>
        </div>

        {/* Prices */}
        <div className="flex flex-col gap-[8px]">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[14px] font-medium text-[#182436]">
              {t("Freight Price", "سعر الشحن")}
            </span>
            <span className="text-[20px] font-bold leading-[28px] tracking-[-0.1px] text-[#061426]">
              {formatMoney(offer.freightCurrency, offer.freightAmount)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[14px] font-medium text-[#182436]">
              {t("Discharge Cost", "رسوم التفريغ")}
            </span>
            <span className="text-[14px] font-bold text-[#061426] font-mono">
              {formatMoney(offer.dischargeCurrency, offer.dischargeAmount)}
            </span>
          </div>
        </div>

        {/* Notice */}
        <div className="rounded-[8px] border border-white/95 bg-white/75 px-[16px] py-[12px] flex items-start gap-[12px] shadow-[2px_8px_22px_rgba(10,31,61,0.06)]">
          <span className="w-[20px] h-[20px] rounded-full bg-[#e8f1ff] text-[#1d4f91] flex items-center justify-center text-[12px] font-bold shrink-0 mt-0.5">
            i
          </span>
          <div className="flex flex-col gap-[2px]">
            <p className="text-[14px] font-bold leading-[22px] text-[#1d4f91]">
              {t(
                "Only this offer will be selected.",
                "سيتم اختيار هذا العرض فقط."
              )}
            </p>
            <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
              {t(
                "The other options will remain visible for reference.",
                "ستظل العروض الأخرى ظاهرة للرجوع إليها فقط."
              )}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-[12px]">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="h-[40px] px-[20px] rounded-[8px] text-[14px] font-bold text-[#0050c4] hover:bg-[#dbe9ff]/50 transition-colors cursor-pointer"
          >
            {t("Back", "رجوع")}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onConfirm(offer)}
            className="h-[40px] px-[24px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] disabled:opacity-60 text-[#061529] text-[14px] font-bold inline-flex items-center gap-[8px] transition-all active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(241,160,55,0.3)]"
          >
            <img
              src={requestDetailAsset("icon-check-navy.svg")}
              alt=""
              width={16}
              height={16}
              className="w-[16px] h-[16px]"
            />
            <span>
              {submitting
                ? t("Confirming…", "جارٍ التأكيد…")
                : t("Confirm selection", "تأكيد الاختيار")}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   2. REQUEST CLARIFICATION DIALOG (Figma 1154:134842)
───────────────────────────────────────────────────────────── */
const CLARIFICATION_REASONS = [
  {
    id: "better_price",
    en: "I have a better offer at a certain price",
    ar: "لدي عرض أفضل بسعر محدد",
  },
  {
    id: "change_route",
    en: "I want to change the route",
    ar: "أرغب في تغيير المسار أو الميناء",
  },
  {
    id: "change_crd",
    en: "I want to change the cargo ready date",
    ar: "أرغب في تعديل تاريخ جاهزية البضاعة",
  },
  {
    id: "postpone",
    en: "I want to postpone the shipment",
    ar: "أرغب في تأجيل الشحنة",
  },
  {
    id: "more_offers",
    en: "I want more offers",
    ar: "أرغب في الحصول على عروض إضافية",
  },
  {
    id: "change_cargo",
    en: "I want to change the cargo details",
    ar: "أرغب في تعديل تفاصيل البضاعة",
  },
  {
    id: "change_completely",
    en: "I want to change the request completely",
    ar: "أرغب في تغيير الطلب بالكامل",
  },
  { id: "other", en: "Other", ar: "سبب آخر" },
];

interface RequestClarificationDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: string, comment: string) => void;
}

export function RequestClarificationDialog({
  open,
  onClose,
  onSubmit,
}: RequestClarificationDialogProps) {
  const { isArabic, t } = useLanguage();
  const [selectedReason, setSelectedReason] = useState("change_route");
  const [comment, setComment] = useState("");

  if (!open) return null;

  const isOther = selectedReason === "other";
  const canSubmit = !isOther || comment.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-[#061529]/60 backdrop-blur-[4px] overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-[520px] max-h-[92dvh] my-auto rounded-[18px] backdrop-blur-[14px] border border-white/95 shadow-[2px_16px_40px_rgba(6,21,41,0.28)] flex flex-col overflow-hidden"
        style={DIALOG_GLASS_STYLE}
      >
        {/* Header (Pinned) */}
        <div className="shrink-0 px-[20px] sm:px-[24px] pt-[20px] sm:pt-[22px] pb-[12px] border-b border-white/70 flex items-center justify-between gap-4">
          <h3 className="text-[20px] font-bold leading-[28px] tracking-[-0.1px] text-[#061426]">
            {t("Request clarification", "طلب توضيح")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "إغلاق")}
            className="w-[36px] h-[36px] rounded-[8px] hover:bg-black/5 flex items-center justify-center text-[#4e5e75] text-[18px] font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Reasons + Comment */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain spider-scroll px-[20px] sm:px-[24px] py-[14px] flex flex-col gap-[14px]">

        <p className="text-[14px] font-medium text-[#182436]">
          {t("Choose the reason for your request", "اختر سبب طلب التوضيح")}
        </p>

        {/* 8 Radio Reasons */}
        <div className="flex flex-col gap-[6px]">
          {CLARIFICATION_REASONS.map((r) => {
            const active = selectedReason === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedReason(r.id)}
                className={`w-full text-start flex items-center gap-[10px] px-[12px] py-[9px] rounded-[10px] border transition-all cursor-pointer ${
                  active
                    ? "bg-[#eaf1ff] border-[#2f6bff] border-[1.5px] font-semibold text-[#061426]"
                    : "bg-white/75 border-[#d5deea] font-medium text-[#061426] hover:bg-white"
                }`}
              >
                <span
                  className={`w-[16px] h-[16px] rounded-full border-2 flex items-center justify-center shrink-0 ${
                    active ? "border-[#2f6bff]" : "border-[#94aac8]"
                  }`}
                >
                  {active && (
                    <span className="w-[8px] h-[8px] rounded-full bg-[#2f6bff]" />
                  )}
                </span>
                <span className="text-[13px]">
                  {isArabic ? r.ar : r.en}
                </span>
              </button>
            );
          })}
        </div>

        {/* Comment Field */}
        <div className="flex flex-col gap-[6px]">
          <label className="text-[13px] font-semibold text-[#061426]">
            {isOther
              ? t("Explain your request (required)", "اشرح طلبك (مطلوب)")
              : t("Add a comment (optional)", "أضف ملاحظة (اختياري)")}
          </label>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t(
              "e.g. Can Offer 2 load from Ningbo Port instead of Shanghai Port?",
              "مثال: هل يمكن للعرض 2 الشحن من ميناء نينغبو بدلاً من شنغهاي؟"
            )}
            className="w-full rounded-[8px] border-[1.5px] border-white bg-white/80 px-[14px] py-[10px] text-[14px] font-medium text-[#061426] placeholder:text-[#4e5e75] shadow-[2px_8px_22px_rgba(10,31,61,0.06)] focus:outline-none focus:border-[#2f6bff]"
          />
        </div>

        </div>

        {/* Pinned Footer Actions */}
        <div className="shrink-0 px-[20px] sm:px-[24px] py-[14px] pb-[max(14px,env(safe-area-inset-bottom))] border-t border-white/80 bg-white/80 flex items-center justify-end gap-[12px]">
          <button
            type="button"
            onClick={onClose}
            className="h-[40px] px-[20px] rounded-[8px] text-[14px] font-bold text-[#0050c4] hover:bg-[#dbe9ff]/50 transition-colors cursor-pointer"
          >
            {t("Back", "رجوع")}
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => onSubmit(selectedReason, comment.trim())}
            className="h-[40px] px-[24px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c4] disabled:opacity-50 text-white text-[14px] font-bold transition-all active:scale-95 cursor-pointer"
          >
            {t("Request clarification", "إرسال طلب التوضيح")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   3. DECLINE ALL OFFERS DIALOG (Figma 1154:135439)
───────────────────────────────────────────────────────────── */
interface DeclineAllOffersDialogProps {
  open: boolean;
  requestCode: string;
  offersCount: number;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeclineAllOffersDialog({
  open,
  requestCode,
  offersCount,
  onClose,
  onConfirm,
}: DeclineAllOffersDialogProps) {
  const { t } = useLanguage();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#061529]/60 backdrop-blur-[4px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-[480px] rounded-[18px] p-[24px] backdrop-blur-[14px] border border-white/95 shadow-[2px_16px_40px_rgba(6,21,41,0.28)] flex flex-col gap-[12px]"
        style={DIALOG_GLASS_STYLE}
      >
        <h3 className="text-[16px] font-bold leading-[24px] text-[#061426]">
          {t("Decline all offers?", "رفض جميع العروض؟")}
        </h3>
        <p className="text-[14px] font-medium leading-[22px] text-[#182436]">
          {t(
            `All ${offersCount} offers for ${requestCode} will be declined, and our team can source again.`,
            `سيتم رفض جميع العروض (${offersCount}) للطلب ${requestCode}، ويمكن لفريقنا إعادة البحث عن عروض جديدة.`
          )}
        </p>
        <div className="flex items-center justify-end gap-[12px] pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[40px] px-[20px] rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] transition-colors cursor-pointer"
          >
            {t("Back", "رجوع")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-[40px] px-[20px] rounded-[8px] bg-white/85 border-[1.5px] border-white text-[14px] font-bold text-[#b42318] hover:bg-[#fef2f2] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] transition-colors cursor-pointer"
          >
            {t("Decline all offers", "رفض كل العروض")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   4. CANCEL REQUEST DIALOG (Figma 1154:136029)
───────────────────────────────────────────────────────────── */
interface CancelRequestDialogProps {
  open: boolean;
  requestCode: string;
  onClose: () => void;
  onConfirm: () => void;
}

export function CancelRequestDialog({
  open,
  requestCode,
  onClose,
  onConfirm,
}: CancelRequestDialogProps) {
  const { t } = useLanguage();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#061529]/60 backdrop-blur-[4px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-[480px] rounded-[18px] p-[24px] backdrop-blur-[14px] border border-white/95 shadow-[2px_16px_40px_rgba(6,21,41,0.28)] flex flex-col gap-[12px]"
        style={DIALOG_GLASS_STYLE}
      >
        <h3 className="text-[16px] font-bold leading-[24px] text-[#061426]">
          {t("Cancel this request?", "إلغاء هذا الطلب؟")}
        </h3>
        <p className="text-[14px] font-medium leading-[22px] text-[#182436]">
          {t(
            `${requestCode} will be cancelled and moved to History. This cannot be undone.`,
            `سيتم إلغاء الطلب ${requestCode} ونقله إلى السجل. لا يمكن التراجع عن هذا الإجراء.`
          )}
        </p>
        <div className="flex items-center justify-end gap-[12px] pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[40px] px-[20px] rounded-[8px] bg-white/85 border-[1.5px] border-white text-[14px] font-bold text-[#061426] hover:bg-white shadow-[2px_8px_22px_rgba(10,31,61,0.08)] transition-colors cursor-pointer"
          >
            {t("Keep request", "الإبقاء على الطلب")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-[40px] px-[20px] rounded-[8px] bg-white/85 border-[1.5px] border-white text-[14px] font-bold text-[#b42318] hover:bg-[#fef2f2] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] transition-colors cursor-pointer"
          >
            {t("Cancel request", "إلغاء الطلب")}
          </button>
        </div>
      </div>
    </div>
  );
}
