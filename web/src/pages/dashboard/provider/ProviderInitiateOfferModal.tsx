/**
 * @file src/pages/dashboard/provider/ProviderInitiateOfferModal.tsx
 * @description Figma-matched "Initiate offer" modal (node 1742:16536) for Cycle B
 *              proactive provider offers:
 *              - Step 1: Choose offer type (Spot Rate, Space on Hand, Cancelled Booking, Available Price List)
 *              - Step 2: Fill route, mode, rate/capacity, validity, and submit for Admin review
 */

import React, { useState } from "react";
import { submitProactiveOffer } from "../../../services/rfq/mutations";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useAuth } from "../../../contexts/AuthContext";
import { useBodyScrollLock } from "../../../hooks/useBodyScrollLock";
import { providerDeskAsset } from "./providerRfqAssets";

export type ProactiveOfferType =
  | "spot_rate"
  | "space_on_hand"
  | "cancelled_booking"
  | "price_list";

interface ProviderInitiateOfferModalProps {
  onClose: () => void;
  onSubmitted?: (title: string) => void;
  onSelectOfferType?: (type: ProactiveOfferType) => void;
}

export function ProviderInitiateOfferModal({
  onClose,
  onSubmitted,
  onSelectOfferType,
}: ProviderInitiateOfferModalProps) {
  const { t, isArabic } = useLanguage();
  const { user, firebaseUser } = useAuth();
  const isRealAccount = Boolean(firebaseUser);
  useBodyScrollLock(true);

  const [selectedType, setSelectedType] = useState<ProactiveOfferType | null>(
    null
  );
  const [mode, setMode] = useState<"sea" | "air" | "road">("sea");
  const [origin, setOrigin] = useState(
    isRealAccount ? "" : "Shanghai Port, China"
  );
  const [destination, setDestination] = useState(
    isRealAccount ? "" : "Alexandria Port, Egypt"
  );
  const [rate, setRate] = useState(isRealAccount ? "" : "1850");
  const [currency, setCurrency] = useState("USD");
  const [capacity, setCapacity] = useState("2 × 40' HC");
  const [validUntil, setValidUntil] = useState("2026-11-15");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const offerTypes: Array<{
    id: ProactiveOfferType;
    titleEn: string;
    titleAr: string;
    descEn: string;
    descAr: string;
    infoEn: string;
    infoAr: string;
    ctaEn: string;
    ctaAr: string;
    icon: string;
    tileBg: string;
    primary?: boolean;
  }> = [
    {
      id: "spot_rate",
      titleEn: "Spot Rate",
      titleAr: "سعر فوري",
      descEn: "Share freight rates that are available right now.",
      descAr: "شارك أسعار الشحن المتاحة حاليًا.",
      infoEn: "Rate per container, kg or truck",
      infoAr: "سعر لكل حاوية أو كجم أو شاحنة",
      ctaEn: "Start a spot rate",
      ctaAr: "بدء سعر فوري",
      icon: providerDeskAsset("icon-pricing.svg"),
      tileBg: "linear-gradient(135deg, rgb(64, 82, 115) 14%, rgb(15, 31, 64) 86%)",
      primary: true,
    },
    {
      id: "space_on_hand",
      titleEn: "Space on Hand",
      titleAr: "مساحة متاحة",
      descEn: "Offer capacity you have available on a sailing or route.",
      descAr: "اعرض السعة المتوفرة لديك على رحلة أو مسار.",
      infoEn: "Capacity, departure date and price",
      infoAr: "السعة وتاريخ المغادرة والسعر",
      ctaEn: "Offer space",
      ctaAr: "عرض مساحة",
      icon: providerDeskAsset("icon-container-tile.svg"),
      tileBg: "linear-gradient(135deg, rgb(16, 97, 178) 14%, rgb(8, 62, 117) 86%)",
    },
    {
      id: "cancelled_booking",
      titleEn: "Cancelled Booking",
      titleAr: "حجز ملغى",
      descEn: "Offer released booking space at a discounted rate.",
      descAr: "اعرض مساحة حجز متاحة بسعر مخفّض.",
      infoEn: "This is not a shipment cancellation",
      infoAr: "هذا ليس إلغاءً لشحنة",
      ctaEn: "Offer booking space",
      ctaAr: "عرض مساحة الحجز",
      icon: providerDeskAsset("icon-calendar-tile.svg"),
      tileBg: "linear-gradient(135deg, rgb(64, 82, 115) 14%, rgb(15, 31, 64) 86%)",
    },
    {
      id: "price_list",
      titleEn: "Available Price List",
      titleAr: "قائمة أسعار متاحة",
      descEn: "Upload a rate sheet or enter your current rates.",
      descAr: "ارفع جدول أسعار أو أدخل أسعارك الحالية.",
      infoEn: "",
      infoAr: "",
      ctaEn: "Add a price list",
      ctaAr: "إضافة قائمة أسعار",
      icon: providerDeskAsset("icon-documents-tile.svg"),
      tileBg: "linear-gradient(135deg, rgb(0, 98, 230) 14%, rgb(79, 69, 229) 86%)",
    },
  ];

  const activeMeta = offerTypes.find((o) => o.id === selectedType);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedType) return;
    setSubmitting(true);

    try {
      const offerCode = `OFR-2026-${String(Math.floor(100 + Math.random() * 899)).padStart(4, "0")}`;
      await submitProactiveOffer({
        offerCode,
        offerType: selectedType,
        providerId:
          firebaseUser?.uid || user?.uid || "provider-silkroute",
        providerCompany: isRealAccount
          ? user?.companyName || user?.displayName || "Service Provider"
          : user?.companyName || "SilkRoute Forwarding",
        mode,
        portOfLoading: origin.trim(),
        portOfDischarge: destination.trim(),
        rateLines: rate.trim()
          ? [
              {
                id: "line-1",
                equipment: capacity.trim() || "Standard",
                currency,
                rate: rate.trim(),
                notes: notes.trim() || undefined,
              },
            ]
          : undefined,
        status: "pending_admin_review",
        createdAt: new Date().toISOString(),
      });
    } catch {
      // Demo / offline fallback still succeeds gracefully
    } finally {
      setSubmitting(false);
      onSubmitted?.(
        activeMeta
          ? isArabic
            ? activeMeta.titleAr
            : activeMeta.titleEn
          : t("Offer", "العرض")
      );
      onClose();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050d1f]/55 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto overscroll-contain"
      dir={isArabic ? "rtl" : "ltr"}
    >
      <div className="w-full max-w-[1180px] max-h-[92dvh] my-auto bg-[#f6f9fd] rounded-[24px] shadow-[0_28px_64px_rgba(6,20,38,0.35)] border border-white/80 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-[28px] pt-[20px] pb-[16px] border-b border-[#d9e3f0] flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-[20px] sm:text-[22px] font-extrabold text-[#061426] leading-tight">
              {selectedType
                ? isArabic
                  ? `${activeMeta?.titleAr}`
                  : `Initiate offer · ${activeMeta?.titleEn}`
                : t("Initiate offer", "بدء عرض")}
            </h2>
            <p className="text-[13px] font-medium text-[#4e5e75] mt-0.5">
              {t(
                "What would you like to offer? Spider reviews every offer before any client sees it.",
                "ماذا تريد أن تعرض؟ تراجع Spider كل عرض قبل أن يراه أي عميل."
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "إغلاق")}
            className="w-[40px] h-[40px] rounded-[8px] bg-white border border-[#aabacf] hover:bg-[#eef2f7] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <img
              src={providerDeskAsset("icon-x.svg")}
              alt=""
              width={20}
              height={20}
              className="w-[20px] h-[20px]"
            />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain spider-scroll px-5 sm:px-[28px] pt-[24px] pb-[28px]">
          {!selectedType ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[20px]">
              {offerTypes.map((card) => (
                <div
                  key={card.id}
                  className="rounded-[18px] border border-white/95 p-[24px] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col gap-[14px] min-h-[340px]"
                  style={{
                    backgroundImage:
                      "linear-gradient(125deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.72) 100%)",
                  }}
                >
                  <div
                    className="w-[52px] h-[52px] rounded-[15px] flex items-center justify-center shrink-0"
                    style={{ backgroundImage: card.tileBg }}
                  >
                    <img
                      src={card.icon}
                      alt=""
                      width={24}
                      height={24}
                      className="w-[24px] h-[24px]"
                    />
                  </div>

                  <div className="flex flex-col gap-[6px]">
                    <h3 className="text-[18px] font-bold text-[#061426]">
                      {isArabic ? card.titleAr : card.titleEn}
                    </h3>
                    <p className="text-[13px] font-medium text-[#4e5e75] leading-[19px]">
                      {isArabic ? card.descAr : card.descEn}
                    </p>
                  </div>

                  <div className="bg-white/80 border border-[#d9e3f0] rounded-[12px] px-[12px] py-[10px] min-h-[45px] flex items-center">
                    {(isArabic ? card.infoAr : card.infoEn) ? (
                      <p className="text-[12.5px] font-semibold text-[#061426]">
                        {isArabic ? card.infoAr : card.infoEn}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex-1" />

                  <button
                    type="button"
                    onClick={() => {
                      if (onSelectOfferType) {
                        onSelectOfferType(card.id);
                      } else {
                        setSelectedType(card.id);
                      }
                    }}
                    className={`w-full h-[40px] rounded-[8px] text-[14px] font-bold transition-all cursor-pointer ${
                      card.primary
                        ? "bg-[#f1a037] hover:bg-[#e59225] text-[#061529] shadow-[0_2px_8px_rgba(241,160,55,0.28)]"
                        : "bg-white border-[1.5px] border-[#061529] hover:bg-[#eef2f7] text-[#061426]"
                    }`}
                  >
                    {isArabic ? card.ctaAr : card.ctaEn}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setSelectedType(null)}
                  className="text-[13px] font-bold text-[#0050c4] hover:underline cursor-pointer"
                >
                  {isArabic ? "← تغيير نوع العرض" : "← Change offer type"}
                </button>
                <span className="text-[12px] font-semibold text-[#4e5e75]">
                  {t(
                    "Admin reviews before publishing to clients",
                    "يتم مراجعته من الإدارة قبل النشر للعملاء"
                  )}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(["sea", "air", "road"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`h-[38px] rounded-[8px] text-[13px] font-bold border cursor-pointer ${
                      mode === m
                        ? "bg-[#0062e6] text-white border-[#0062e6]"
                        : "bg-white text-[#061426] border-[#aabacf]"
                    }`}
                  >
                    {m === "sea"
                      ? t("Sea Freight", "شحن بحري")
                      : m === "air"
                      ? t("Air Freight", "شحن جوي")
                      : t("Road Freight", "شحن بري")}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-semibold text-[#061426] mb-1">
                    {t("Origin port / city *", "ميناء / مدينة التحرك *")}
                  </label>
                  <input
                    type="text"
                    required
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    className="w-full h-[40px] px-3.5 rounded-[8px] bg-white border-[1.5px] border-[#aabacf] focus:border-[#0062e6] focus:outline-none text-[14px] font-bold text-[#061426]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#061426] mb-1">
                    {t("Destination port / city *", "ميناء / مدينة الوصول *")}
                  </label>
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="w-full h-[40px] px-3.5 rounded-[8px] bg-white border-[1.5px] border-[#aabacf] focus:border-[#0062e6] focus:outline-none text-[14px] font-bold text-[#061426]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[13px] font-semibold text-[#061426] mb-1">
                    {t("Offered rate *", "السعر المعروض *")}
                  </label>
                  <div className="h-[40px] px-2 bg-white border-[1.5px] border-[#aabacf] rounded-[8px] flex items-center gap-2">
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="bg-[#f2f5fa] rounded px-2 py-1 font-mono text-[12px] font-medium focus:outline-none"
                    >
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="EGP">EGP</option>
                    </select>
                    <input
                      type="number"
                      required
                      min={1}
                      value={rate}
                      onChange={(e) => setRate(e.target.value)}
                      dir="ltr"
                      className="flex-1 min-w-0 bg-transparent font-mono text-[14px] font-bold text-right focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#061426] mb-1">
                    {t("Capacity / Equipment *", "السعة / المعدات *")}
                  </label>
                  <input
                    type="text"
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="w-full h-[40px] px-3.5 rounded-[8px] bg-white border-[1.5px] border-[#aabacf] focus:border-[#0062e6] focus:outline-none text-[14px] font-bold text-[#061426]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#061426] mb-1">
                    {t("Valid until *", "صالح حتى *")}
                  </label>
                  <input
                    type="date"
                    required
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full h-[40px] px-3.5 rounded-[8px] bg-white border-[1.5px] border-[#aabacf] focus:border-[#0062e6] focus:outline-none text-[14px] font-bold text-[#061426]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-[#061426] mb-1">
                  {t("Notes / Schedule", "ملاحظات / جدول الإبحار")}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t(
                    "Sailing date, free time, or special terms…",
                    "موعد الإبحار، فترة السماح، أو شروط خاصة…"
                  )}
                  className="w-full rounded-[8px] bg-white border-[1.5px] border-[#aabacf] p-3 text-[13.5px] font-medium focus:border-[#0062e6] focus:outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-[40px] px-5 rounded-[8px] bg-white border border-[#aabacf] text-[13px] font-bold text-[#061426] hover:bg-[#eef2f7] cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-[40px] px-6 rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[14px] font-bold cursor-pointer disabled:opacity-60"
                >
                  {submitting
                    ? t("Submitting…", "جارٍ الإرسال…")
                    : t("Submit for review", "إرسال للمراجعة")}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
