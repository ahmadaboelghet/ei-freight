/**
 * @file src/pages/dashboard/provider/composer/ProviderRfqShipmentIntelligencePane.tsx
 * @description Left / Start pane showing anonymized double-blind shipment intelligence,
 *              route card, cargo specs, client preferences, and attachments.
 */

import { useLanguage } from "../../../../contexts/LanguageContext";
import { providerRfqAsset } from "../providerRfqAssets";
import { RequestUpdateCard } from "../ProviderRequestAmendmentModals";
import type { ProviderMatchedRfq } from "../types";

export interface RfqAttachmentDoc {
  name: string;
  sizeLabel: string;
  url?: string;
}

interface ProviderRfqShipmentIntelligencePaneProps {
  rfq: ProviderMatchedRfq;
  isSelectedExecution: boolean;
  hasAnyOffer: boolean;
  modeShort: string;
  subtypeLabel: string;
  operationLabel: string;
  routeThumbSrc: string;
  equipmentSummary: string;
  rfqDocuments: RfqAttachmentDoc[];
  copySuccess: boolean;
  onCopySummary: () => void;
  onOpenVersionHistory: () => void;
  onToast: (msg: string) => void;
}

export function ProviderRfqShipmentIntelligencePane({
  rfq,
  isSelectedExecution,
  hasAnyOffer,
  modeShort,
  subtypeLabel,
  operationLabel,
  routeThumbSrc,
  equipmentSummary,
  rfqDocuments,
  copySuccess,
  onCopySummary,
  onOpenVersionHistory,
  onToast,
}: ProviderRfqShipmentIntelligencePaneProps) {
  const { t, lang } = useLanguage();

  return (
    <section className="px-4 sm:px-[20px] py-[16px] lg:py-[20px] flex flex-col gap-[14px]">
      {/* Header · RFQ */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-[6px]">
          <div className="flex flex-wrap items-center gap-[12px]">
            <h1 className="text-[22px] font-extrabold leading-[32px] tracking-[-0.22px] text-[#061426]">
              {rfq.id}
            </h1>
            <span
              className={`inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full ${
                isSelectedExecution
                  ? "bg-[#e8f7ee]"
                  : hasAnyOffer
                  ? "bg-[#f3ece7]"
                  : "bg-[#e8edf4]"
              }`}
            >
              <span
                className={`w-[6px] h-[6px] shrink-0 ${
                  isSelectedExecution
                    ? "bg-[#1f9d55]"
                    : hasAnyOffer
                    ? "bg-[#c4a28b]"
                    : "bg-[#8a6fdc]"
                }`}
              />
              <span
                className={`text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase ${
                  isSelectedExecution
                    ? "text-[#13734d]"
                    : hasAnyOffer
                    ? "text-[#6e523f]"
                    : "text-[#5b3fb0]"
                }`}
              >
                {isSelectedExecution
                  ? t("IN EXECUTION", "قيد التنفيذ")
                  : hasAnyOffer
                  ? t("SUBMITTED", "تم التقديم")
                  : t("AWAITING YOUR OFFER", "بانتظار عرضك")}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#eef2f7] text-[#334155] text-[11px] font-bold">
              {t("Client identity protected", "هوية العميل محمية")}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-[16px] gap-y-1 text-[13px] font-medium leading-[18px] text-[#4e5e75]">
            <span className="inline-flex items-center gap-[8px]">
              <img
                src={providerRfqAsset("icon-ship.svg")}
                alt=""
                width={16}
                height={16}
                className="w-[16px] h-[16px] shrink-0"
              />
              <span>
                {modeShort}
                {rfq.mode !== "air" ? ` · ${subtypeLabel}` : ""} ·{" "}
                {operationLabel}
              </span>
            </span>
            <span className="inline-flex items-center gap-[8px]">
              <img
                src={providerRfqAsset("icon-clock.svg")}
                alt=""
                width={16}
                height={16}
                className="w-[16px] h-[16px] shrink-0"
              />
              <span>
                {t("Received", "تم الاستلام")}{" "}
                {rfq.createdAt
                  ? new Date(rfq.createdAt).toLocaleString(
                      lang === "ar" ? "ar-EG" : "en-GB",
                      {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    )
                  : t("25 Oct 2026, 09:00", "25 أكتوبر 2026، 09:00")}
              </span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onCopySummary}
          className="h-[40px] px-[20px] bg-white hover:bg-[#f2f5fa] active:scale-[0.99] border-[1.5px] border-[#061529] rounded-[8px] text-[13px] font-bold leading-[22px] text-[#061426] transition-all cursor-pointer shrink-0"
        >
          {copySuccess
            ? t("Copied ✓", "تم النسخ ✓")
            : t("Copy request summary", "نسخ ملخص الطلب")}
        </button>
      </div>

      {rfq.amendment && (
        <RequestUpdateCard
          rfq={rfq}
          onOpenVersionHistory={onOpenVersionHistory}
        />
      )}

      {/* Route Intelligence Glass Card */}
      <div
        className="rounded-[18px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] overflow-hidden"
        style={{
          backgroundImage:
            "linear-gradient(166.5deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
        }}
      >
        <div className="px-[16px] pt-[14px] pb-[12px] flex flex-col gap-[12px]">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-[14px]">
            <div className="w-[76px] h-[76px] rounded-[12px] overflow-hidden shrink-0 bg-[#08214d] hidden sm:block">
              <img
                src={routeThumbSrc}
                alt={modeShort}
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex-1 min-w-0 grid grid-cols-[1fr_auto_1fr] items-center gap-[10px] sm:gap-[12px]">
              <div className="min-w-0 flex flex-col gap-[4px] items-start">
                <div className="flex items-center gap-[6px]">
                  <img
                    src={providerRfqAsset("icon-route-node.svg")}
                    alt=""
                    width={12}
                    height={12}
                    className="w-[12px] h-[12px] shrink-0"
                  />
                  <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
                    {t("From", "من")}
                  </span>
                </div>
                <p className="text-[15px] font-bold leading-[22px] text-[#061426] truncate w-full">
                  {rfq.origin}
                </p>
                <p className="text-[12.5px] font-medium leading-[18px] text-[#4e5e75] line-clamp-2">
                  {rfq.originCountry || t("China", "الصين")}
                  {rfq.alsoAcceptedOrigins && rfq.alsoAcceptedOrigins.length > 0
                    ? ` · ${t("also accepted:", "مقبول أيضًا:")} ${rfq.alsoAcceptedOrigins.join(", ")}`
                    : ""}
                </p>
              </div>

              <div className="w-[100px] sm:w-[144px] flex flex-col items-center gap-[8px] shrink-0">
                <div className="w-full flex items-center">
                  <div className="flex-1 border-t-[2.5px] border-dashed border-[#aabacf]" />
                  <div className="w-[32px] h-[32px] rounded-full bg-[#061529] flex items-center justify-center shrink-0">
                    <img
                      src={providerRfqAsset("icon-ship-white.svg")}
                      alt=""
                      width={16}
                      height={16}
                      className="w-[16px] h-[16px]"
                    />
                  </div>
                  <div className="flex-1 border-t-[2.5px] border-dashed border-[#aabacf]" />
                </div>
                <span className="inline-flex items-center px-[12px] py-[4px] rounded-full bg-[#e8f1ff] text-[12px] font-semibold leading-[16px] text-[#0050c4] whitespace-nowrap">
                  {rfq.mode === "air"
                    ? modeShort
                    : `${modeShort} · ${subtypeLabel}`}
                </span>
              </div>

              <div className="min-w-0 flex flex-col gap-[4px] items-end text-end">
                <div className="flex items-center gap-[6px]">
                  <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
                    {t("To", "إلى")}
                  </span>
                  <img
                    src={providerRfqAsset("icon-route-node.svg")}
                    alt=""
                    width={12}
                    height={12}
                    className="w-[12px] h-[12px] shrink-0"
                  />
                </div>
                <p className="text-[15px] font-bold leading-[22px] text-[#061426] truncate w-full">
                  {rfq.destination}
                </p>
                <p className="text-[12.5px] font-medium leading-[18px] text-[#4e5e75] line-clamp-2">
                  {rfq.destinationCountry || t("Egypt", "مصر")} ·{" "}
                  {rfq.deliveryType === "address"
                    ? t("final address delivery", "تسليم في العنوان")
                    : rfq.mode === "air"
                    ? t("airport delivery", "تسليم في المطار")
                    : t("seaport delivery", "تسليم في الميناء")}
                </p>
              </div>
            </div>
          </div>

          {/* Key Facts Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 pt-2 border-t border-[#d0d9e6]/55">
            <div className="sm:pe-[14px] flex flex-col gap-[4px]">
              <div className="flex items-center gap-[6px]">
                <img
                  src={providerRfqAsset("icon-incoterm.svg")}
                  alt=""
                  width={14}
                  height={14}
                  className="w-[14px] h-[14px] shrink-0"
                />
                <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
                  {t("Incoterm", "شرط التسليم")}
                </span>
              </div>
              <p className="text-[13px] font-bold leading-[22px] text-[#061426] truncate">
                {rfq.incoterm || "FOB"} · {rfq.origin}
              </p>
            </div>

            <div className="sm:px-[14px] sm:border-s sm:border-[#d0d9e6] flex flex-col gap-[4px]">
              <div className="flex items-center gap-[6px]">
                <img
                  src={providerRfqAsset("icon-container.svg")}
                  alt=""
                  width={14}
                  height={14}
                  className="w-[14px] h-[14px] shrink-0"
                />
                <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
                  {rfq.mode === "air"
                    ? t("Packages", "الطرود")
                    : t("Equipment", "المعدات")}
                </span>
              </div>
              <p className="text-[13px] font-bold leading-[22px] text-[#061426] truncate">
                {equipmentSummary}
              </p>
            </div>

            <div className="sm:ps-[14px] sm:border-s sm:border-[#d0d9e6] flex flex-col gap-[4px]">
              <div className="flex items-center gap-[6px]">
                <img
                  src={providerRfqAsset("icon-calendar.svg")}
                  alt=""
                  width={14}
                  height={14}
                  className="w-[14px] h-[14px] shrink-0"
                />
                <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
                  {t("Cargo ready", "جاهزية البضاعة")}
                </span>
              </div>
              <p className="text-[13px] font-bold leading-[22px] text-[#061426] truncate">
                {rfq.cargoReadyDate || t("28 Oct 2026", "28 أكتوبر 2026")}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Cargo Specifications */}
      <div className="flex flex-col">
        <div className="flex items-center gap-[8px] pb-[10px] border-b-2 border-[#061426]">
          <img
            src={providerRfqAsset("icon-cargo.svg")}
            alt=""
            width={18}
            height={18}
            className="w-[18px] h-[18px] shrink-0"
          />
          <h2 className="text-[15px] font-bold leading-[24px] text-[#061426]">
            {t("Cargo", "البضاعة")}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 text-[13px]">
          {[
            {
              label: t("Commodity", "البضاعة"),
              value: rfq.cargo,
              mono: false,
            },
            {
              label: t("HS code", "رمز HS"),
              value: rfq.hsCode || "9403.60",
              mono: true,
            },
            {
              label: t("Gross weight", "الوزن الإجمالي"),
              value: rfq.weight || `${rfq.weightKg.toLocaleString()} kg`,
              mono: true,
            },
            {
              label: t("Overweight", "وزن زائد"),
              value: rfq.overweight ? t("Yes", "نعم") : t("No", "لا"),
              mono: false,
            },
            {
              label: t("Dangerous goods", "مواد خطرة"),
              value: rfq.dangerousGoods ? t("Yes", "نعم") : t("No", "لا"),
              mono: false,
            },
            {
              label: t("Temperature control", "التحكم بالحرارة"),
              value:
                rfq.temperatureControl || t("Not required", "غير مطلوب"),
              mono: false,
            },
          ].map((row) => (
            <div
              key={row.label}
              className="flex items-center gap-[12px] py-[7px] sm:pe-4 border-b border-[#d0d9e6]"
            >
              <span className="w-[130px] shrink-0 font-medium text-[#4e5e75]">
                {row.label}
              </span>
              <span
                className={`flex-1 min-w-0 truncate text-[#061426] ${
                  row.mono ? "font-mono font-medium" : "font-bold"
                }`}
              >
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Client Preferences */}
      <div className="flex flex-col">
        <div className="flex items-center gap-[8px] pb-[10px] border-b-2 border-[#061426]">
          <img
            src={providerRfqAsset("icon-user.svg")}
            alt=""
            width={18}
            height={18}
            className="w-[18px] h-[18px] shrink-0"
          />
          <h2 className="text-[15px] font-bold leading-[24px] text-[#061426]">
            {t("Client preferences", "تفضيلات العميل")}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 text-[13px]">
          <div className="flex items-center gap-[12px] py-[7px] sm:pe-4 border-b border-[#d0d9e6]">
            <span className="w-[130px] shrink-0 font-medium text-[#4e5e75]">
              {t("Routing", "المسار")}
            </span>
            <span className="flex-1 min-w-0 font-bold text-[#061426] truncate">
              {rfq.routingPreference ||
                t("Direct or transit", "مباشر أو ترانزيت")}
            </span>
          </div>
          {rfq.mode !== "air" && (
            <div className="flex items-center gap-[12px] py-[7px] sm:pe-4 border-b border-[#d0d9e6]">
              <span className="w-[130px] shrink-0 font-medium text-[#4e5e75]">
                {t("FCL service", "خدمة FCL")}
              </span>
              <span className="flex-1 min-w-0 font-bold text-[#061426] truncate">
                {rfq.servicePreference ||
                  t("Liner or NVOCC", "خط ملاحي أو NVOCC")}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Documents */}
      <div className="flex flex-col gap-[8px]">
        <p className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#4e5e75]">
          {t("Documents", "المستندات")}
        </p>
        <div className="flex flex-col gap-2">
          {rfqDocuments.map((docItem) => (
            <button
              key={docItem.name}
              type="button"
              onClick={() => {
                if (docItem.url) {
                  window.open(docItem.url, "_blank", "noopener,noreferrer");
                } else {
                  onToast(
                    t(
                      `Opening ${docItem.name}…`,
                      `جارٍ فتح المستند ${docItem.name}…`
                    )
                  );
                }
              }}
              className="w-full rounded-[14px] backdrop-blur-[10px] border border-white/95 px-[16px] py-[10px] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] hover:border-[#3f9beb]/60 transition-all flex items-center gap-[12px] cursor-pointer text-start"
              style={{
                backgroundImage:
                  "linear-gradient(176.6deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.66) 100%)",
              }}
            >
              <img
                src={providerRfqAsset("icon-doc-file.svg")}
                alt=""
                width={18}
                height={18}
                className="w-[18px] h-[18px] shrink-0"
              />
              <span className="flex-1 min-w-0 text-[13px] font-bold text-[#0050c4] truncate">
                {docItem.name}
              </span>
              <span className="text-[13px] font-medium text-[#4e5e75] whitespace-nowrap">
                {docItem.sizeLabel}
              </span>
              <img
                src={providerRfqAsset("icon-external.svg")}
                alt=""
                width={16}
                height={16}
                className="w-[16px] h-[16px] shrink-0"
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
