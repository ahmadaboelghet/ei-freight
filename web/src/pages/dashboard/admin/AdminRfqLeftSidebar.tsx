import React from "react";
import { RfqRecord } from "../../../types/domain";
import { useLanguage } from "../../../contexts/LanguageContext";
import { clientHomeAsset } from "../client/home/clientHome.types";
import { IconCheck, IconPackage, IconUsers, IconFileText } from "../../../components/ui/Icons";

interface AdminRfqLeftSidebarProps {
  rfq: RfqRecord;
  onViewClientProfile?: () => void;
}

export function AdminRfqLeftSidebar({
  rfq,
  onViewClientProfile,
}: AdminRfqLeftSidebarProps) {
  const { lang, t } = useLanguage();

  const thumbUrl =
    rfq.mode === "air"
      ? clientHomeAsset("transport-image-air-png-locked-asset.webp")
      : rfq.mode === "road"
      ? clientHomeAsset("transport-image-road-png-locked-asset.webp")
      : clientHomeAsset("transport-image-sea-png-locked-asset.webp");

  const common = rfq.shipment?.common as Record<string, unknown> | undefined;
  const specific = rfq.shipment?.specific as Record<string, unknown> | undefined;
  const attachments = rfq.shipment?.attachments || [];

  const hsCode = String(common?.hsCode || "—");
  const isOverweight = Boolean(specific?.overweight);
  const isDangerous = Boolean(common?.isDangerousGoods || specific?.dangerousGoods);
  const tempControl =
    common?.temperatureControl || specific?.temperatureControl
      ? t("Required", "مطلوب")
      : t("Not required", "غير مطلوب");
  const routingPref = String(
    common?.routingPreference ||
      specific?.routingPreference ||
      t("Direct or transit", "مباشر أو ترانزيت")
  );
  const fclService = String(
    specific?.fclServiceType ||
      specific?.serviceType ||
      (rfq.mode === "sea" ? t("Liner or NVOCC", "خط ملاحي أو NVOCC") : "—")
  );
  const equipmentLabel = String(
    rfq.containerType ||
      specific?.equipmentSummary ||
      (rfq.shipmentType ? `${rfq.shipmentType}` : "—")
  );
  const readyDate = String(rfq.ready || common?.readyDate || "—");
  const modePill = `${rfq.mode === "air" ? t("Air", "جوي") : rfq.mode === "road" ? t("Road", "بري") : t("Sea", "بحري")}${
    rfq.shipmentType ? ` · ${rfq.shipmentType}` : ""
  }`;

  return (
    <div className="space-y-4">
      {/* Client Pill Card */}
      <div className="rounded-[14px] bg-white/95 border border-white shadow-[0_2px_12px_rgba(6,20,38,0.04)] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-[13.5px] font-extrabold text-[#061426] truncate">
            {rfq.clientCompany}
          </span>
          {rfq.clientName && (
            <span className="text-[12px] text-[#64748b] truncate">
              {rfq.clientName}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e6f7ee] text-[#15803d] text-[10.5px] font-bold">
            <IconCheck className="w-3 h-3" />
            {t("Approved", "معتمد")}
          </span>
        </div>
        {onViewClientProfile && (
          <button
            type="button"
            onClick={onViewClientProfile}
            className="text-[12px] font-bold text-[#0062e6] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>{t("Profile", "الملف")}</span>
            <span className="text-[11px]">↗</span>
          </button>
        )}
      </div>

      {/* Route & Mode Summary Card */}
      <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_16px_rgba(6,20,38,0.05)] p-4 space-y-4">
        <div className="flex items-start gap-3">
          <img
            src={thumbUrl}
            alt={rfq.mode}
            className="w-[46px] h-[46px] rounded-[10px] object-cover shrink-0 border border-[#e2e8f0]"
          />
          <div className="min-w-0 flex-1 space-y-2.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e8f2ff] text-[#0062e6] text-[11px] font-bold">
              <span>{lang === "ar" ? "←" : "→"}</span>
              <span>{modePill}</span>
            </span>

            <div className="grid grid-cols-2 gap-3 text-[12px]">
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#64748b]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0062e6]" />
                  <span>{t("FROM", "من")}</span>
                </div>
                <div className="font-bold text-[#061426] mt-0.5 leading-snug">
                  {rfq.origin}
                </div>
                {rfq.originCode && (
                  <div className="text-[10.5px] text-[#64748b] mt-0.5">
                    {rfq.originCode}
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#64748b]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0062e6]" />
                  <span>{t("TO", "إلى")}</span>
                </div>
                <div className="font-bold text-[#061426] mt-0.5 leading-snug">
                  {rfq.destination}
                </div>
                {rfq.destinationCode && (
                  <div className="text-[10.5px] text-[#64748b] mt-0.5">
                    {rfq.destinationCode}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#eef2f7] text-[11.5px]">
          <div>
            <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#64748b]">
              {t("INCOTERM", "شروط التسليم")}
            </div>
            <div className="font-bold text-[#061426] mt-0.5 leading-snug">
              {rfq.incoterm || "FOB"}
            </div>
          </div>
          <div>
            <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#64748b]">
              {t("EQUIPMENT", "المعدات")}
            </div>
            <div className="font-bold text-[#061426] mt-0.5 leading-snug">
              {equipmentLabel}
            </div>
          </div>
          <div>
            <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#64748b]">
              {t("CARGO READY", "جاهزية البضاعة")}
            </div>
            <div className="font-bold text-[#061426] mt-0.5 leading-snug">
              {readyDate}
            </div>
          </div>
        </div>
      </div>

      {/* Cargo Section (Figma 1410:24048) */}
      <div className="px-1 space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b-2 border-[#061426] text-[13px] font-extrabold text-[#061426]">
          <IconPackage className="w-4 h-4 text-[#061426]" />
          <span>{t("Cargo", "البضاعة")}</span>
        </div>

        <div className="divide-y divide-[#dce4ef] text-[12px]">
          <div className="grid grid-cols-2 gap-3 pb-2.5">
            <div>
              <div className="text-[11px] text-[#64748b]">
                {t("Commodity", "البضاعة")}
              </div>
              <div className="font-bold text-[#061426] mt-0.5">
                {rfq.cargo || "—"}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#64748b]">
                {t("HS code", "رمز HS")}
              </div>
              <div className="font-mono font-bold text-[#061426] mt-0.5">
                {hsCode}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 py-2.5">
            <div>
              <div className="text-[11px] text-[#64748b]">
                {t("Gross weight", "الوزن الإجمالي")}
              </div>
              <div className="font-mono font-bold text-[#061426] mt-0.5">
                {rfq.weight || (rfq.weightKg ? `${rfq.weightKg.toLocaleString()} kg` : "—")}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#64748b]">
                {t("Overweight", "وزن زائد")}
              </div>
              <div className="font-bold text-[#061426] mt-0.5">
                {isOverweight ? t("Yes", "نعم") : t("No", "لا")}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2.5">
            <div>
              <div className="text-[11px] text-[#64748b]">
                {t("Dangerous goods", "مواد خطرة")}
              </div>
              <div className="font-bold text-[#061426] mt-0.5">
                {isDangerous ? t("Yes", "نعم") : t("No", "لا")}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#64748b]">
                {t("Temperature control", "تحكم بالحرارة")}
              </div>
              <div className="font-bold text-[#061426] mt-0.5">{tempControl}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Client preferences Section */}
      <div className="px-1 space-y-3 pt-1">
        <div className="flex items-center gap-2 pb-2 border-b-2 border-[#061426] text-[13px] font-extrabold text-[#061426]">
          <IconUsers className="w-4 h-4 text-[#061426]" />
          <span>{t("Client preferences", "تفضيلات العميل")}</span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-[12px]">
          <div>
            <div className="text-[11px] text-[#64748b]">
              {t("Routing", "المسار")}
            </div>
            <div className="font-bold text-[#061426] mt-0.5 capitalize">
              {routingPref}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#64748b]">
              {rfq.mode === "sea"
                ? t("FCL service", "خدمة FCL")
                : t("Service", "الخدمة")}
            </div>
            <div className="font-bold text-[#061426] mt-0.5">{fclService}</div>
          </div>
        </div>

        {/* Documents */}
        <div className="space-y-1.5 pt-1">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748b]">
            {t("DOCUMENTS", "المستندات")}
          </div>
          {attachments.length === 0 ? (
            <div className="rounded-[10px] bg-white/80 border border-[#dce4ef] px-3 py-2.5 text-[11.5px] text-[#64748b]">
              {t("No documents attached", "لا توجد مستندات مرفقة")}
            </div>
          ) : (
            attachments.map((docItem, i) => (
              <div
                key={`${docItem.name}-${i}`}
                className="rounded-[10px] bg-white/95 border border-[#dce4ef] px-3 py-2.5 flex items-center justify-between gap-2 text-[12px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <IconFileText className="w-4 h-4 text-[#0062e6] shrink-0" />
                  <span className="font-bold text-[#0062e6] truncate">
                    {docItem.name}
                  </span>
                </div>
                <span className="text-[11px] text-[#64748b] shrink-0">
                  {docItem.type || "PDF"} ↗
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
