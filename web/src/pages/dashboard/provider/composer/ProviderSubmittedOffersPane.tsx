/**
 * @file src/pages/dashboard/provider/composer/ProviderSubmittedOffersPane.tsx
 * @description Mode A view inside the Quotation Terminal: submitted offers list,
 *              Best Available Rate benchmark card, expand/collapse details, and
 *              amendment reconfirmation / edit / history / withdraw actions.
 */

import { useLanguage } from "../../../../contexts/LanguageContext";
import { providerRfqAsset } from "../providerRfqAssets";
import { OfferRevisionBadge } from "../ProviderRequestAmendmentModals";
import type { ProviderMatchedRfq, ProviderQuoteDetail } from "../types";
import { formatMoney } from "./providerOfferComposerHelpers";

interface ProviderSubmittedOffersPaneProps {
  rfq: ProviderMatchedRfq;
  localOffers: ProviderQuoteDetail[];
  isPricingLocked: boolean;
  isSelectedExecution: boolean;
  isSinglePriceMode: boolean;
  expandedOfferId: string | null;
  effectiveRequestVersion: number;
  onToggleExpand: (id: string | null) => void;
  onStartNewOffer: () => void;
  onLoadExistingOffer: (offer: ProviderQuoteDetail) => void;
  onReconfirmTarget: (target: { offer: ProviderQuoteDetail; indexNum: number }) => void;
  onHistoryTarget: (target: { offer: ProviderQuoteDetail; indexNum: number }) => void;
  onWithdrawTarget: (target: { offer: ProviderQuoteDetail; indexNum: number }) => void;
}

export function ProviderSubmittedOffersPane({
  rfq,
  localOffers,
  isPricingLocked,
  isSelectedExecution,
  isSinglePriceMode,
  expandedOfferId,
  effectiveRequestVersion,
  onToggleExpand,
  onStartNewOffer,
  onLoadExistingOffer,
  onReconfirmTarget,
  onHistoryTarget,
  onWithdrawTarget,
}: ProviderSubmittedOffersPaneProps) {
  const { t, isArabic } = useLanguage();

  return (
    <div className="flex flex-col gap-[14px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#0f64ae]">
            {t("Quotation terminal", "منصة التسعير")}
          </span>
          <h2 className="text-[20px] font-bold leading-[28px] tracking-[-0.1px] text-[#061426]">
            {t("Offers", "العروض المقدمة")}
          </h2>
          <p className="text-[12.5px] font-medium text-[#4e5e75] mt-0.5">
            {t(
              "Each submitted offer is one independent route, service, schedule, and price.",
              "كل عرض مقدم يمثل مسارًا وخدمة وجدولًا وسعرًا مستقلًا."
            )}
          </p>
        </div>

        {!isPricingLocked && (
          <button
            type="button"
            onClick={onStartNewOffer}
            className="h-[40px] px-[18px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[14px] font-bold transition-all cursor-pointer whitespace-nowrap shadow-[0_2px_8px_rgba(241,160,55,0.28)]"
          >
            {t("+ Add New Offer", "+ إضافة عرض جديد")}
          </button>
        )}
      </div>

      {/* Benchmark · Best available rate (shown ONLY when shared by Admin) */}
      {localOffers.length > 0 && !isSelectedExecution && rfq.bestAvailableRate && (
        <div className="bg-gradient-to-r from-[#0c2340] to-[#14305a] border border-[#9cc2ff59] rounded-[14px] px-[20px] py-[18px] shadow-[0px_10px_24px_0px_#050f242e] flex flex-col gap-[10px] w-full">
          <div className="flex flex-wrap items-center gap-[8px] w-full">
            <img
              src={providerRfqAsset("icon-info-light.svg")}
              alt=""
              className="size-[16px] shrink-0"
            />
            <span className="font-bold text-[11px] tracking-[0.66px] text-[#9cc2ff]">
              {t(
                "BEST AVAILABLE RATE · SHARED BY Spider",
                "أفضل سعر متاح · من Spider"
              )}
            </span>
            {rfq.bestAvailableRate.sharedAt && (
              <span className="font-medium text-[12px] text-[#c9d6e8]">
                {new Date(rfq.bestAvailableRate.sharedAt).toLocaleString()}
              </span>
            )}
          </div>

          <p className="font-extrabold text-[20px] sm:text-[22px] leading-[1.2] text-white">
            {t(
              `Best Available Rate — ${rfq.bestAvailableRate.currency} ${rfq.bestAvailableRate.price.toLocaleString("en-US")}`,
              `أفضل سعر متاح — ${rfq.bestAvailableRate.currency} ${rfq.bestAvailableRate.price.toLocaleString("en-US")}`
            )}
          </p>

          <p className="font-semibold text-[14px] text-[#dce5f0]">
            {`${rfq.bestAvailableRate.routing === "direct" ? t("Direct", "مباشر") : t("Indirect", "غير مباشر")} · ${rfq.bestAvailableRate.originPort} → ${rfq.bestAvailableRate.destinationPort} · ${rfq.bestAvailableRate.transitTime}`}
          </p>

          {rfq.bestAvailableRate.tags && rfq.bestAvailableRate.tags.length > 0 && (
            <div className="flex flex-wrap gap-[6px]">
              {rfq.bestAvailableRate.tags.map((tag) => (
                <span
                  key={tag}
                  className="bg-[#ffffff24] border border-[#ffffff33] rounded-[8px] px-[10px] py-[5px] font-semibold text-[13px] text-white"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div className="border-t border-[#ffffff24] pt-[10px] flex flex-wrap items-center justify-between gap-[12px] w-full">
            <p className="font-medium text-[13px] text-[#dce5f0]">
              {t(
                `Your latest offer is ${localOffers[0].currency || "USD"} ${localOffers[0].totalPrice.toLocaleString("en-US")} (Offer #${localOffers.length}).`,
                `آخر عرض قدّمته ${localOffers[0].currency || "USD"} ${localOffers[0].totalPrice.toLocaleString("en-US")} (العرض رقم ${localOffers.length}).`
              )}
            </p>
            {!isPricingLocked && (
              <button
                type="button"
                onClick={() => onLoadExistingOffer(localOffers[0])}
                className="h-[40px] px-[20px] rounded-[8px] bg-[#0c2340] hover:bg-[#133258] border-[1.5px] border-[#1c375c] text-white font-bold text-[14px] cursor-pointer transition-colors shrink-0"
              >
                {t("Revise offer", "تعديل العرض")}
              </button>
            )}
          </div>
        </div>
      )}

      {localOffers.length === 0 ? (
        <div className="bg-white/80 border border-[#d0d9e6] rounded-[14px] p-8 text-center flex flex-col items-center gap-3">
          <p className="text-[14px] font-bold text-[#061426]">
            {t("No active offers on this RFQ", "لا توجد عروض نشطة على هذا الطلب")}
          </p>
          {!isPricingLocked && (
            <button
              type="button"
              onClick={onStartNewOffer}
              className="h-[40px] px-5 rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[13.5px] font-bold cursor-pointer"
            >
              {t("+ Add New Offer", "+ إضافة عرض جديد")}
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-[12px]">
          {localOffers.map((offer, idx) => {
            const offerNum = localOffers.length - idx;
            const offerKey = offer.id || String(idx);
            const isExpanded = expandedOfferId === offerKey;
            const isWin = offer.status === "selected";
            const offerRoute =
              offer.departurePort && offer.arrivalPort
                ? `${offer.departurePort.split(",")[0]} ${isArabic ? "إلى" : "to"} ${offer.arrivalPort.split(",")[0]}`
                : `${rfq.origin} ${isArabic ? "إلى" : "to"} ${rfq.destination}`;

            return (
              <div
                key={offerKey}
                className="bg-white border border-[#d0d9e6] rounded-[14px] shadow-[0_2px_10px_rgba(10,31,61,0.05)] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => onToggleExpand(isExpanded ? null : offerKey)}
                  className="w-full px-[16px] py-[14px] flex items-start justify-between gap-3 text-start hover:bg-[#f8fbff] transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-[10px] min-w-0">
                    <span className="text-[13px] font-extrabold text-[#4e5e75] mt-0.5 shrink-0">
                      #{offerNum}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-extrabold text-[#061426] truncate">
                        {offerRoute}
                      </p>
                      <p className="text-[12px] font-medium text-[#4e5e75] mt-0.5">
                        {offer.routingType === "direct"
                          ? t("Direct", "مباشر")
                          : t("Transit", "ترانزيت")}{" "}
                        ·{" "}
                        {offer.serviceType === "nvocc"
                          ? "NVOCC"
                          : t("Liner", "خط ملاحي")}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-[6px] px-[10px] py-[2px] rounded-full text-[10.5px] font-bold uppercase tracking-[0.6px] ${
                            isWin
                              ? "bg-[#e8f7ee] text-[#13734d]"
                              : "bg-[#f3ece7] text-[#6e523f]"
                          }`}
                        >
                          <span
                            className={`w-[5px] h-[5px] ${
                              isWin ? "bg-[#1f9d55]" : "bg-[#c4a28b]"
                            }`}
                          />
                          {isWin
                            ? t("SELECTED", "مختار")
                            : t("SUBMITTED", "تم التقديم")}
                        </span>
                        <OfferRevisionBadge
                          revisionStatus={
                            offer.revisionStatus ||
                            (rfq.amendment
                              ? "pending_reconfirmation"
                              : undefined)
                          }
                          version={
                            offer.revisionStatus === "reconfirmed"
                              ? offer.reconfirmedVersion ??
                                effectiveRequestVersion
                              : offer.offerVersion ?? 1
                          }
                        />
                      </div>
                    </div>
                  </div>

                  <div className="text-end shrink-0">
                    <p
                      className="font-mono text-[15px] font-bold text-[#061426]"
                      dir="ltr"
                    >
                      {offer.currency || "USD"} {formatMoney(offer.freightRate)}
                    </p>
                    <p className="text-[12px] font-medium text-[#4e5e75] mt-0.5">
                      {offer.etd ? `ETD ${offer.etd} · ` : ""}
                      {offer.transitDays} {t("days", "يومًا")}
                    </p>
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-[#e8edf4] px-[16px] py-[14px] flex flex-col gap-[12px] bg-[#fcfdff]">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-[12.5px]">
                      <div>
                        <p className="text-[#4e5e75] font-medium">
                          {t("Route", "المسار")}
                        </p>
                        <p className="text-[#061426] font-bold mt-0.5">
                          {offerRoute}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#4e5e75] font-medium">
                          {t("Routing / service", "المسار / الخدمة")}
                        </p>
                        <p className="text-[#061426] font-bold mt-0.5">
                          {offer.routingType === "direct"
                            ? t("Direct", "مباشر")
                            : t("Transit", "ترانزيت")}{" "}
                          ·{" "}
                          {offer.serviceType === "nvocc"
                            ? "NVOCC"
                            : t("Liner", "خط ملاحي")}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#4e5e75] font-medium">
                          {rfq.mode === "air"
                            ? t("Airline", "شركة الطيران")
                            : t("Shipping Line", "الخط الملاحي")}
                        </p>
                        <p className="text-[#061426] font-bold mt-0.5">
                          {offer.shippingLine || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#4e5e75] font-medium">ETD</p>
                        <p className="text-[#061426] font-bold mt-0.5">
                          {offer.etd || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#4e5e75] font-medium">
                          {t("Transit Time", "مدة النقل")}
                        </p>
                        <p className="text-[#061426] font-bold mt-0.5">
                          {offer.transitDays} {t("days", "يومًا")}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#4e5e75] font-medium">
                          {t("Freight Price", "سعر الشحن")}
                        </p>
                        <p
                          className="font-mono text-[#061426] font-bold mt-0.5"
                          dir="ltr"
                        >
                          {offer.currency || "USD"} {formatMoney(offer.freightRate)}
                        </p>
                      </div>
                      {!isSinglePriceMode && (
                        <div>
                          <p className="text-[#4e5e75] font-medium">
                            {t("Discharge Cost", "رسوم التفريغ")}
                          </p>
                          <p
                            className="font-mono text-[#061426] font-bold mt-0.5"
                            dir="ltr"
                          >
                            USD {formatMoney(offer.destCharges ?? 0)}
                          </p>
                        </div>
                      )}
                      <div>
                        <p className="text-[#4e5e75] font-medium">
                          {t("Free Time", "فترة السماح")}
                        </p>
                        <p className="text-[#061426] font-bold mt-0.5">
                          {offer.freeTimeDays ?? 14} {t("days", "يومًا")}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#4e5e75] font-medium">
                          {t("Validity", "الصلاحية")}
                        </p>
                        <p className="text-[#061426] font-bold mt-0.5">
                          {offer.validUntil}
                        </p>
                      </div>
                    </div>

                    {offer.carrierNotes && (
                      <div className="text-[12.5px]">
                        <p className="text-[#4e5e75] font-medium">
                          {t("Notes", "ملاحظات")}
                        </p>
                        <p className="text-[#061426] font-semibold mt-0.5">
                          {offer.carrierNotes}
                        </p>
                      </div>
                    )}

                    {!isPricingLocked && (
                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        {(offer.revisionStatus ||
                          (rfq.amendment
                            ? "pending_reconfirmation"
                            : undefined)) === "pending_reconfirmation" && (
                          <button
                            type="button"
                            onClick={() =>
                              onReconfirmTarget({ offer, indexNum: offerNum })
                            }
                            className="h-[36px] px-4 rounded-[8px] bg-[#061529] hover:bg-[#0d2444] text-[13px] font-bold text-white cursor-pointer"
                          >
                            {t("Reconfirm Offer", "إعادة تأكيد العرض")}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onLoadExistingOffer(offer)}
                          className="h-[36px] px-4 rounded-[8px] bg-white border border-[#aabacf] hover:border-[#061529] text-[13px] font-bold text-[#061426] cursor-pointer"
                        >
                          {t("Edit Offer", "تعديل العرض")}
                        </button>
                        {(rfq.amendment ||
                          (offer.offerVersion && offer.offerVersion > 1) ||
                          (offer.history && offer.history.length > 0)) && (
                          <button
                            type="button"
                            onClick={() =>
                              onHistoryTarget({ offer, indexNum: offerNum })
                            }
                            className="h-[36px] px-4 rounded-[8px] bg-white border border-[#aabacf] hover:border-[#061529] text-[13px] font-bold text-[#061426] cursor-pointer"
                          >
                            {t("Offer history", "سجل العرض")}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onWithdrawTarget({ offer, indexNum: offerNum })
                          }
                          className="h-[36px] px-4 rounded-[8px] bg-white border border-[#e4b4b0] hover:bg-rose-50 text-[13px] font-bold text-[#b42318] cursor-pointer"
                        >
                          {t("Withdraw offer", "سحب العرض")}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
