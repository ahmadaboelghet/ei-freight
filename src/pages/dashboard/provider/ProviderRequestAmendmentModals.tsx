/**
 * @file src/pages/dashboard/provider/ProviderRequestAmendmentModals.tsx
 * @description 100% Figma-matched Provider (Glass) / Request amendment · offer reconfirmation
 *              (Figma section 4395:19204, EN + AR):
 *              - RequestUpdateCard (Warning banner + Request/Change rows + version history link)
 *              - OfferRevisionBadge (Pending Reconfirmation / Reconfirmed / Updated)
 *              - ReconfirmOfferDialog (540px confirmation dialog)
 *              - ReviewUpdatedOfferDialog (720px diff review dialog before submitting v2)
 *              - OfferHistoryDialog (600px version timeline dialog)
 *              - RequestVersionHistoryDialog (600px RFQ version timeline dialog)
 */

import React from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useBodyScrollLock } from "../../../hooks/useBodyScrollLock";
import { ProviderMatchedRfq, ProviderQuoteDetail } from "./types";

/* ── Shared Change Row (Figma 4367:18252 / 4386:18341) ── */
export function AmendmentChangeRow({
  field,
  previous,
  updated,
  type = "modified",
}: {
  field: string;
  previous: string;
  updated: string;
  type?: "modified" | "added";
}) {
  const { t, isArabic } = useLanguage();
  const isAdded = type === "added";

  return (
    <div className="border-b border-[#e3e8f0] py-[10px] flex flex-col sm:flex-row sm:items-center gap-[8px] sm:gap-[12px] w-full">
      <span className="font-semibold text-[13px] text-[#2c3a50] sm:w-[170px] shrink-0">
        {field}
      </span>

      <div className="flex-1 min-w-0 flex items-center gap-[8px] sm:gap-[12px]">
        <div
          className={`flex-1 min-w-0 rounded-[8px] px-[12px] py-[8px] flex flex-col gap-[2px] ${
            isAdded ? "bg-[#e8edf4]" : "bg-[#fdeceb]"
          }`}
        >
          <span
            className={`font-bold text-[11px] tracking-[0.44px] ${
              isAdded ? "text-[#46566a]" : "text-[#b42318]"
            }`}
          >
            {isAdded
              ? t("Not provided", "غير متوفر")
              : t("Previous", "السابق")}
          </span>
          <span className="font-semibold text-[14px] text-[#061426] truncate">
            {previous}
          </span>
        </div>

        <span className="font-bold text-[14px] text-[#4e5e75] shrink-0">
          {isArabic ? "←" : "→"}
        </span>

        <div className="flex-1 min-w-0 bg-[#e6f5ee] rounded-[8px] px-[12px] py-[8px] flex flex-col gap-[2px]">
          <span className="font-bold text-[11px] tracking-[0.44px] text-[#13734d]">
            {isAdded ? t("Added", "مُضاف") : t("Updated", "المُحدَّث")}
          </span>
          <span className="font-semibold text-[14px] text-[#061426] truncate">
            {updated}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── Request Update Card (Left Intelligence Column) ── */
export function RequestUpdateCard({
  rfq,
  onOpenVersionHistory,
}: {
  rfq: ProviderMatchedRfq;
  onOpenVersionHistory: () => void;
}) {
  const { t } = useLanguage();
  if (!rfq.amendment) return null;

  const verStr = String(rfq.versionNumber ?? 2).padStart(2, "0");
  const fields = rfq.amendment.changedFields;

  return (
    <div className="bg-white border border-[#e3e8f0] rounded-[16px] px-[16px] py-[14px] flex flex-col gap-[10px] w-full shadow-[2px_8px_22px_0px_rgba(10,31,61,0.06)]">
      {/* Warning Banner */}
      <div className="bg-[#fff4dc] rounded-[8px] px-[16px] py-[12px] flex items-start gap-[12px] w-full">
        <svg
          className="size-[20px] text-[#8a5a00] shrink-0 mt-0.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
          />
        </svg>
        <div className="flex flex-col gap-[2px] min-w-0">
          <p className="font-bold text-[14px] leading-[22px] text-[#8a5a00]">
            {t(
              `${rfq.id} was updated · Version ${verStr}`,
              `تم تحديث ${rfq.id} · الإصدار ${verStr}`
            )}
          </p>
          <p className="font-medium text-[13px] leading-[18px] text-[#182436]">
            {t(
              `Published ${rfq.amendment.publishedAtEn} · ${fields.length} fields changed. Review the changes, then reconfirm or update each of your offers.`,
              `نُشر في ${rfq.amendment.publishedAtAr} · تم تعديل ${fields.length} حقول. راجع التغييرات، ثم أعد تأكيد أو حدّث كل عرض من عروضك.`
            )}
          </p>
        </div>
      </div>

      {/* Changed fields */}
      <div className="flex flex-col w-full">
        {fields.map((f, idx) => (
          <AmendmentChangeRow
            key={`${f.fieldEn}-${idx}`}
            field={t(f.fieldEn, f.fieldAr)}
            previous={t(f.previousEn, f.previousAr)}
            updated={t(f.updatedEn, f.updatedAr)}
            type={f.type || "modified"}
          />
        ))}
      </div>

      <div>
        <button
          type="button"
          onClick={onOpenVersionHistory}
          className="h-[36px] px-[12px] rounded-[8px] font-bold text-[13.5px] text-[#0050c4] hover:bg-[#eef6ff] cursor-pointer transition-colors"
        >
          {t("Request version history", "سجل إصدارات الطلب")}
        </button>
      </div>
    </div>
  );
}

/* ── Offer Revision Status Badge ── */
export function OfferRevisionBadge({
  revisionStatus,
  version = 1,
}: {
  revisionStatus?: "pending_reconfirmation" | "reconfirmed" | "updated";
  version?: number;
}) {
  const { t } = useLanguage();
  if (!revisionStatus) return null;

  const verStr = String(version).padStart(2, "0");

  if (revisionStatus === "reconfirmed") {
    return (
      <span className="bg-[#e6f5ee] inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full shrink-0">
        <span className="bg-[#13734d] size-[6px] shrink-0" />
        <span className="font-bold text-[11px] leading-[16px] tracking-[0.88px] uppercase text-[#13734d] whitespace-nowrap">
          {t(`Reconfirmed · V${verStr}`, `مؤكد · الإصدار ${verStr}`)}
        </span>
      </span>
    );
  }

  if (revisionStatus === "updated") {
    return (
      <span className="bg-[#e8f1ff] inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full shrink-0">
        <span className="bg-[#1d4f91] size-[6px] shrink-0" />
        <span className="font-bold text-[11px] leading-[16px] tracking-[0.88px] uppercase text-[#1d4f91] whitespace-nowrap">
          {t(`Updated · V${verStr}`, `مُحدَّث · الإصدار ${verStr}`)}
        </span>
      </span>
    );
  }

  return (
    <span className="bg-[#fff4dc] inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full shrink-0">
      <span className="bg-[#8a5a00] size-[6px] shrink-0" />
      <span className="font-bold text-[11px] leading-[16px] tracking-[0.88px] uppercase text-[#8a5a00] whitespace-nowrap">
        {t("Pending Reconfirmation", "بانتظار إعادة التأكيد")}
      </span>
    </span>
  );
}

/* ── 03 · Dialog · Reconfirm offer (540px) ── */
export function ReconfirmOfferDialog({
  offerIndex,
  requestVersion = 1,
  onCancel,
  onConfirm,
}: {
  offerIndex: number;
  requestVersion?: number;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t, isArabic } = useLanguage();
  useBodyScrollLock(true);
  const verStr = String(requestVersion).padStart(2, "0");

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050d1f]/55 backdrop-blur-xs flex items-center justify-center p-4"
      dir={isArabic ? "rtl" : "ltr"}
      onClick={onCancel}
    >
      <div
        className="bg-white rounded-[18px] p-[24px] shadow-[0px_24px_64px_0px_rgba(6,21,41,0.24)] w-full max-w-[540px] flex flex-col gap-[14px]"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-bold text-[18px] text-[#142033]">
          {t(
            `Reconfirm Offer #${offerIndex} for Version ${verStr}?`,
            `إعادة تأكيد العرض #${offerIndex} للإصدار ${verStr}؟`
          )}
        </h3>

        <p className="font-medium text-[14px] text-[#2c3a50]">
          •{" "}
          {t(
            "Your price, schedule and terms stay exactly as submitted.",
            "يبقى السعر والجدول والشروط كما أُرسلت تمامًا."
          )}
        </p>
        <p className="font-medium text-[14px] text-[#2c3a50]">
          •{" "}
          {t(
            `The offer is linked to request Version ${verStr} and the reconfirmation time is recorded.`,
            `يُربط العرض بإصدار الطلب ${verStr} ويُسجَّل وقت إعادة التأكيد.`
          )}
        </p>
        <p className="font-medium text-[14px] text-[#2c3a50]">
          •{" "}
          {t(
            "Spider Admin and Operations are notified.",
            "يتم إبلاغ مسؤولي Spider وفريق العمليات."
          )}
        </p>

        <div className="flex flex-wrap items-center justify-end gap-[10px] pt-[4px] w-full">
          <button
            type="button"
            onClick={onCancel}
            className="h-[40px] px-[20px] rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
          >
            {t("Cancel", "إلغاء")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-[44px] px-[24px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[14px] font-bold text-[#061529] cursor-pointer"
          >
            {t("Reconfirm Offer", "إعادة تأكيد العرض")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── 06 · Dialog · Review updated offer (720px) ── */
export function ReviewUpdatedOfferDialog({
  offerIndex,
  prevVersion,
  nextVersion,
  requestVersion = 1,
  changes,
  onBackToEditing,
  onSubmitUpdated,
}: {
  offerIndex: number;
  prevVersion: number;
  nextVersion: number;
  requestVersion?: number;
  changes: Array<{ field: string; previous: string; updated: string }>;
  onBackToEditing: () => void;
  onSubmitUpdated: () => void;
}) {
  const { t, isArabic } = useLanguage();
  useBodyScrollLock(true);
  const reqVerStr = String(requestVersion).padStart(2, "0");

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050d1f]/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      dir={isArabic ? "rtl" : "ltr"}
      onClick={onBackToEditing}
    >
      <div
        className="bg-white rounded-[18px] p-[24px] shadow-[0px_24px_64px_0px_rgba(6,21,41,0.24)] w-full max-w-[720px] flex flex-col gap-[14px] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-bold text-[18px] text-[#142033]">
          {t(
            `Review updated Offer #${offerIndex}`,
            `مراجعة العرض المحدَّث #${offerIndex}`
          )}
        </h3>

        <p className="font-medium text-[13px] text-[#4e5e75]">
          {t(
            `Offer version ${prevVersion} (request Version 01) → offer version ${nextVersion} (request Version ${reqVerStr})`,
            `إصدار العرض ${prevVersion} (إصدار الطلب 01) ← إصدار العرض ${nextVersion} (إصدار الطلب ${reqVerStr})`
          )}
        </p>

        <div className="flex flex-col w-full max-h-[340px] overflow-y-auto pr-1">
          {changes.map((c, idx) => (
            <AmendmentChangeRow
              key={`${c.field}-${idx}`}
              field={c.field}
              previous={c.previous}
              updated={c.updated}
            />
          ))}
        </div>

        <div className="bg-[#e8f1ff] rounded-[8px] px-[16px] py-[12px] flex items-start gap-[12px] w-full">
          <svg
            className="size-[20px] text-[#1d4f91] shrink-0 mt-0.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <div className="flex flex-col gap-[2px] min-w-0">
            <span className="font-bold text-[14px] text-[#1d4f91]">
              {t("What happens next", "ماذا يحدث بعد ذلك")}
            </span>
            <p className="font-medium text-[13px] text-[#182436]">
              {t(
                `Offer #${offerIndex} version ${nextVersion} replaces the pending reconfirmation. Spider Admin and Operations are notified. Existing review and quotation rules still apply.`,
                `يحل العرض #${offerIndex} الإصدار ${nextVersion} محل انتظار إعادة التأكيد. يتم إبلاغ مسؤولي Spider وفريق العمليات، وتستمر قواعد المراجعة والتسعير المعتادة.`
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-[10px] pt-[4px] w-full">
          <button
            type="button"
            onClick={onBackToEditing}
            className="h-[40px] px-[20px] rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
          >
            {t("Back to editing", "العودة للتعديل")}
          </button>
          <button
            type="button"
            onClick={onSubmitUpdated}
            className="h-[44px] px-[24px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[14px] font-bold text-[#061529] cursor-pointer"
          >
            {t("Submit Updated Offer", "إرسال العرض المحدَّث")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── 08 · Dialog · Offer history (600px) ── */
export function OfferHistoryDialog({
  offerIndex,
  offer,
  onClose,
}: {
  offerIndex: number;
  offer: ProviderQuoteDetail;
  onClose: () => void;
}) {
  const { t, isArabic } = useLanguage();
  useBodyScrollLock(true);

  const historyRows = offer.history || [
    ...(offer.offerVersion && offer.offerVersion > 1
      ? [
          {
            version: offer.offerVersion,
            price: offer.totalPrice,
            currency: offer.currency || "USD",
            arrivalPort: offer.arrivalPort || "Port Said",
            transitDays: offer.transitDays,
            metaEn:
              "15 Dec 2026, 15:40 · Updated against request Version 02",
            metaAr: "15 ديسمبر 2026، 15:40 · محدَّث مقابل إصدار الطلب 02",
            isCurrent: true,
          },
        ]
      : []),
    {
      version: 1,
      price: offer.totalPrice,
      currency: offer.currency || "USD",
      arrivalPort: offer.arrivalPort || "Alexandria Port",
      transitDays: offer.transitDays,
      metaEn: "25 Oct 2026, 13:15 · Submitted against request Version 01",
      metaAr: "25 أكتوبر 2026، 13:15 · مُقدَّم مقابل إصدار الطلب 01",
      isCurrent: !offer.offerVersion || offer.offerVersion === 1,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050d1f]/55 backdrop-blur-xs flex items-center justify-center p-4"
      dir={isArabic ? "rtl" : "ltr"}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[18px] p-[24px] shadow-[0px_24px_64px_0px_rgba(6,21,41,0.24)] w-full max-w-[600px] flex flex-col gap-[12px]"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-bold text-[18px] text-[#142033]">
          {t(
            `Offer #${offerIndex} · history`,
            `العرض #${offerIndex} · السجل`
          )}
        </h3>
        <p className="font-medium text-[13px] text-[#4e5e75]">
          {t(
            `Reference #${offerIndex} stays the same. Reconfirming does not create a new commercial version.`,
            `يبقى المرجع #${offerIndex} كما هو. إعادة التأكيد لا تُنشئ إصدارًا تجاريًا جديدًا.`
          )}
        </p>

        <div className="flex flex-col w-full">
          {historyRows.map((row) => (
            <div
              key={row.version}
              className="border-b border-[#e3e8f0] py-[14px] flex gap-[14px] items-start w-full"
            >
              <span
                className={`mt-1 size-[10px] rounded-full shrink-0 ${
                  row.isCurrent ? "bg-[#13734d]" : "bg-[#1d4f91]"
                }`}
              />
              <div className="flex-1 min-w-0 flex flex-col gap-[4px]">
                <div className="flex flex-wrap items-center gap-[8px]">
                  <span className="font-bold text-[15px] text-[#061426]">
                    {t(
                      `Offer version ${row.version}`,
                      `إصدار العرض ${row.version}`
                    )}
                  </span>
                  <span
                    className={`px-[8px] py-[2px] rounded-full font-semibold text-[11px] ${
                      row.isCurrent
                        ? "bg-[#e6f5ee] text-[#13734d]"
                        : "bg-[#e8f1ff] text-[#1d4f91]"
                    }`}
                  >
                    {row.isCurrent
                      ? t("Current", "الحالي")
                      : t("Original request", "الطلب الأصلي")}
                  </span>
                  <span className="font-semibold text-[12px] text-[#2c3a50]">
                    {`${row.currency} ${row.price.toLocaleString("en-US")} · ${row.arrivalPort} · ${row.transitDays} ${t("days", "يومًا")}`}
                  </span>
                </div>
                <span className="font-medium text-[13px] text-[#4e5e75]">
                  {t(row.metaEn, row.metaAr)}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end w-full pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-[40px] px-[20px] rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
          >
            {t("Close", "إغلاق")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Request Version History Dialog (600px) ── */
export function RequestVersionHistoryDialog({
  rfq,
  onClose,
}: {
  rfq: ProviderMatchedRfq;
  onClose: () => void;
}) {
  const { t, isArabic } = useLanguage();
  useBodyScrollLock(true);
  const effectiveVer = rfq.versionNumber ?? (rfq.amendment ? 2 : 1);
  const verStr = String(effectiveVer).padStart(2, "0");
  const fieldsCount = rfq.amendment?.changedFields.length || 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050d1f]/55 backdrop-blur-xs flex items-center justify-center p-4"
      dir={isArabic ? "rtl" : "ltr"}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[18px] p-[24px] shadow-[0px_24px_64px_0px_rgba(6,21,41,0.24)] w-full max-w-[600px] flex flex-col gap-[12px]"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-bold text-[18px] text-[#142033]">
          {t(
            `${rfq.id} · Request version history`,
            `${rfq.id} · سجل إصدارات الطلب`
          )}
        </h3>

        <div className="flex flex-col w-full">
          <div className="border-b border-[#e3e8f0] py-[14px] flex gap-[14px] items-start w-full">
            <span className="mt-1 size-[10px] rounded-full bg-[#13734d] shrink-0" />
            <div className="flex-1 min-w-0 flex flex-col gap-[4px]">
              <div className="flex flex-wrap items-center gap-[8px]">
                <span className="font-bold text-[15px] text-[#061426]">
                  {t(`Version ${verStr}`, `الإصدار ${verStr}`)}
                </span>
                <span className="bg-[#e6f5ee] text-[#13734d] px-[8px] py-[2px] rounded-full font-semibold text-[11px]">
                  {t("Current", "الحالي")}
                </span>
                <span className="font-semibold text-[12px] text-[#2c3a50]">
                  {t(`${fieldsCount} fields changed`, `تعديل ${fieldsCount} حقول`)}
                </span>
              </div>
              <span className="font-medium text-[13px] text-[#4e5e75]">
                {rfq.amendment
                  ? t(rfq.amendment.publishedAtEn, rfq.amendment.publishedAtAr)
                  : t("15 Dec 2026, 14:10", "15 ديسمبر 2026، 14:10")}
              </span>
            </div>
          </div>

          <div className="border-b border-[#e3e8f0] py-[14px] flex gap-[14px] items-start w-full">
            <span className="mt-1 size-[10px] rounded-full bg-[#1d4f91] shrink-0" />
            <div className="flex-1 min-w-0 flex flex-col gap-[4px]">
              <div className="flex flex-wrap items-center gap-[8px]">
                <span className="font-bold text-[15px] text-[#061426]">
                  {t("Version 01", "الإصدار 01")}
                </span>
                <span className="bg-[#e8f1ff] text-[#1d4f91] px-[8px] py-[2px] rounded-full font-semibold text-[11px]">
                  {t("Original request", "الطلب الأصلي")}
                </span>
              </div>
              <span className="font-medium text-[13px] text-[#4e5e75]">
                {t("25 Oct 2026, 09:00 · Published", "25 أكتوبر 2026، 09:00 · تم النشر")}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end w-full pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-[40px] px-[20px] rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
          >
            {t("Close", "إغلاق")}
          </button>
        </div>
      </div>
    </div>
  );
}
