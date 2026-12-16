/**
 * @file src/pages/dashboard/client/home/ClientRequestTicketCard.tsx
 * @description 100% Figma-matched `Request Card · Approved` (1067:110992)
 *              supporting all 3 Client Home views:
 *                - `medium` (default 148px boarding-pass ticket card with notches & locked mode imagery)
 *                - `small` (compact slim row)
 *                - `grid` (3-up rectangular card)
 */

import React from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import {
  clientHomeAsset,
  ClientHomeRequestCardModel,
  ClientStage,
  ClientTransportMode,
  ClientViewMode,
} from "./clientHome.types";

interface ClientRequestTicketCardProps {
  item: ClientHomeRequestCardModel;
  viewMode: ClientViewMode;
  onAction: (item: ClientHomeRequestCardModel) => void;
}

const MODE_VISUALS: Record<
  ClientTransportMode,
  {
    transportImg: string;
    imgInsetClass: string;
    bandBg: string;
    headerIcon: string;
    markerIcon: string;
    labelEn: string;
    labelAr: string;
  }
> = {
  sea: {
    transportImg: clientHomeAsset("transport-image-sea-png-locked-asset.webp"),
    imgInsetClass: "inset-[-52%_-11%_-21%_-11%]",
    bandBg: clientHomeAsset("shipment-band.webp"),
    headerIcon: clientHomeAsset("icon-ship.svg"),
    markerIcon: clientHomeAsset("icon-ship1.svg"),
    labelEn: "Sea Freight",
    labelAr: "شحن بحري",
  },
  road: {
    transportImg: clientHomeAsset("transport-image-road-png-locked-asset.webp"),
    imgInsetClass: "inset-[-50%_-6%_-23%_-16%]",
    bandBg: clientHomeAsset("shipment-band1.webp"),
    headerIcon: clientHomeAsset("icon-truck.svg"),
    markerIcon: clientHomeAsset("icon-truck1.svg"),
    labelEn: "Road Freight",
    labelAr: "شحن بري",
  },
  air: {
    transportImg: clientHomeAsset("transport-image-air-png-locked-asset.webp"),
    imgInsetClass: "inset-[-16%_12%_-7%_0%]",
    bandBg: clientHomeAsset("shipment-band2.webp"),
    headerIcon: clientHomeAsset("icon-plane.svg"),
    markerIcon: clientHomeAsset("icon-plane1.svg"),
    labelEn: "Air Freight",
    labelAr: "شحن جوي",
  },
};

const STAGE_STYLES: Record<
  ClientStage,
  {
    accentBar: string;
    markerColor: string;
    buttonBg: string;
    buttonHoverBg: string;
    buttonShadow: string;
  }
> = {
  quotation: {
    accentBar: "bg-[#d69e2e]",
    markerColor: "bg-[#d69e2e]",
    buttonBg:
      "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 50%), linear-gradient(170.7deg, rgb(238,211,141) 0%, rgb(233,198,109) 83.33%)",
    buttonHoverBg:
      "linear-gradient(170.7deg, rgb(232,197,112) 0%, rgb(219,179,79) 83.33%)",
    buttonShadow: "shadow-[2px_6px_7px_rgba(107,72,6,0.14)]",
  },
  request: {
    accentBar: "bg-[#2f6bff]",
    markerColor: "bg-[#64748b]",
    buttonBg:
      "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 50%), linear-gradient(170.7deg, rgb(168,196,255) 0%, rgb(143,180,255) 83.33%)",
    buttonHoverBg:
      "linear-gradient(170.7deg, rgb(143,180,255) 0%, rgb(118,162,255) 83.33%)",
    buttonShadow: "shadow-[2px_6px_7px_rgba(27,65,148,0.14)]",
  },
  active: {
    accentBar: "bg-[#1fa37a]",
    markerColor: "bg-[#1fa37a]",
    buttonBg:
      "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 50%), linear-gradient(170.7deg, rgb(163,223,185) 0%, rgb(132,211,162) 83.33%)",
    buttonHoverBg:
      "linear-gradient(170.7deg, rgb(132,211,162) 0%, rgb(104,196,139) 83.33%)",
    buttonShadow: "shadow-[2px_6px_7px_rgba(30,77,51,0.14)]",
  },
  history: {
    accentBar: "bg-[#64748b]",
    markerColor: "bg-[#64748b]",
    buttonBg:
      "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 50%), linear-gradient(170.7deg, rgb(191,202,217) 0%, rgb(164,177,193) 83.33%)",
    buttonHoverBg:
      "linear-gradient(170.7deg, rgb(164,177,193) 0%, rgb(142,157,176) 83.33%)",
    buttonShadow: "shadow-[2px_6px_7px_rgba(51,69,96,0.14)]",
  },
};

function TicketDivider() {
  return (
    <div className="hidden lg:block bg-white/80 h-full relative shrink-0 w-px">
      <img
        src={clientHomeAsset("ticket-notch.svg")}
        alt=""
        className="absolute -translate-x-1/2 left-1/2 -top-[6px] w-[16px] h-[12px] pointer-events-none"
      />
      <img
        src={clientHomeAsset("ticket-notch.svg")}
        alt=""
        className="absolute -translate-x-1/2 left-1/2 -bottom-[6px] w-[16px] h-[12px] pointer-events-none"
      />
    </div>
  );
}

export const ClientRequestTicketCard = React.memo(function ClientRequestTicketCard({
  item,
  viewMode,
  onAction,
}: ClientRequestTicketCardProps) {
  const { isArabic, t } = useLanguage();
  const modeVis = MODE_VISUALS[item.mode];
  const stageStyle = STAGE_STYLES[item.stage];

  const origin = isArabic ? item.originAr : item.originEn;
  const destination = isArabic ? item.destinationAr : item.destinationEn;
  const cargo = isArabic ? item.cargoNameAr : item.cargoNameEn;
  const statusLabel = isArabic ? item.statusLabelAr : item.statusLabelEn;
  const ctaLabel = isArabic ? item.ctaLabelAr : item.ctaLabelEn;
  const modeLabel = isArabic ? modeVis.labelAr : modeVis.labelEn;
  const dirLabel =
    item.direction === "Export" ? t("Export", "تصدير") : t("Import", "استيراد");

  // ── VIEW 2: SMALL / SLIM BOARDING-PASS TICKET (Figma 1149:6853 & 4044:78997 / 79296) ──
  if (viewMode === "small") {
    const hasOperationalRow =
      item.stage === "active" &&
      Boolean(item.shippingLine || item.atd || item.eta || item.ata);

    return (
      <div className="relative py-[4px] w-full spider-ticket-cv">
        <div
          className="group relative flex flex-col lg:flex-row lg:items-center min-h-[88px] rounded-[20px] overflow-hidden backdrop-blur-[12px] border border-white/95 shadow-[1px_2px_4px_rgba(10,31,61,0.05),3px_10px_26px_rgba(10,31,61,0.1)] hover:shadow-[3px_14px_30px_rgba(10,31,61,0.16)] hover:-translate-y-0.5 transition-all duration-200"
          style={{
            backgroundImage:
              "linear-gradient(175.4deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 37.5%, rgba(255,255,255,0) 83.33%), linear-gradient(90deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.6) 100%)",
          }}
        >
          {/* Left 250px Mode Visual + Reference */}
          <div className="flex items-center gap-[10px] px-[14px] py-3 lg:py-2 lg:w-[250px] shrink-0">
            <div className="relative w-[78px] h-[52px] overflow-hidden shrink-0">
              <div className={`absolute ${modeVis.imgInsetClass} mix-blend-multiply`}>
                <img
                  src={modeVis.transportImg}
                  alt={modeLabel}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover pointer-events-none"
                />
              </div>
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-[2px]">
              <p className="text-[14px] font-bold leading-[1.25] tracking-[0.14px] text-[#061426] truncate">
                {item.code}
              </p>
              <p className="font-mono text-[11px] font-medium leading-tight text-[#2e6bff] truncate">
                {item.reference}
              </p>
              {item.specsLines[0] && (
                <p className="font-mono text-[12px] font-medium leading-[1.25] tracking-[-0.5px] text-[#061426] truncate">
                  {item.specsLines[0]}
                </p>
              )}
            </div>
          </div>

          <TicketDivider />

          {/* Middle Shipment Band */}
          <div className="relative flex-1 min-w-0 px-[20px] py-3 lg:py-2.5 flex flex-col justify-center gap-[5px]">
            <div aria-hidden className="absolute inset-0 pointer-events-none">
              <img
                src={modeVis.bandBg}
                alt=""
                loading="lazy"
                className="w-full h-full object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-transparent" />
            </div>

            {/* Header row: Mode + Tags + Cargo + CRD */}
            <div className="relative z-10 flex flex-wrap items-center gap-x-[12px] gap-y-1">
              <div className="flex items-center gap-[6px] shrink-0">
                <img
                  src={modeVis.headerIcon}
                  alt=""
                  width={18}
                  height={18}
                  className="w-[18px] h-[18px] shrink-0"
                />
                <span className="text-[14px] font-bold leading-[1.25] text-[#061426] whitespace-nowrap">
                  {modeLabel}
                </span>
              </div>

              <div className="flex items-center gap-[6px] shrink-0">
                <span className="px-[7px] py-[2px] rounded-[5px] bg-white/85 border border-[#d0d9e6] text-[12px] font-semibold leading-[1.25] text-[#182436]">
                  {dirLabel}
                </span>
                {item.subMode && (
                  <span className="px-[7px] py-[2px] rounded-[5px] bg-[#e8f1ff]/90 border border-[#b9cff0] text-[12px] font-semibold leading-[1.25] text-[#1d4f91]">
                    {item.subMode}
                  </span>
                )}
              </div>

              <div className="hidden sm:block flex-1 min-w-[8px]" />

              <div className="flex items-center gap-[6px] shrink-0 max-w-[200px]">
                <img
                  src={clientHomeAsset("icon-cargo.svg")}
                  alt=""
                  width={16}
                  height={16}
                  className="w-[16px] h-[16px] shrink-0"
                />
                <span className="text-[13px] font-medium leading-[1.25] text-[#182436] truncate">
                  {cargo}
                </span>
              </div>

              <div className="flex items-center gap-[5px] shrink-0 whitespace-nowrap">
                <span className="text-[11px] font-bold tracking-[0.66px] text-[#4e5e75]">
                  {t("CRD", "تاريخ الجاهزية")}
                </span>
                <span className="text-[13px] font-medium leading-[1.25] text-[#182436]">
                  {item.crd}
                </span>
              </div>
            </div>

            {/* Route Row */}
            <div className="relative z-10 flex items-center gap-[14px]">
              <p className="text-[17px] font-bold leading-[1.25] tracking-[-0.09px] text-[#061426] truncate max-w-[38%]">
                {origin}
              </p>

              <div className="flex-1 min-w-[80px] flex items-center gap-[4px]">
                <img
                  src={clientHomeAsset("ellipse.svg")}
                  alt=""
                  width={8}
                  height={8}
                  className="w-[7.65px] h-[7.65px] shrink-0"
                />
                <div className="flex-1 h-[1.5px] bg-[#1d4f91]/70 rounded-full" />
                <div className="w-[32px] h-[32px] rounded-full bg-white border border-[#d0d9e6] shadow-[1px_3px_4px_rgba(10,31,61,0.12)] flex items-center justify-center shrink-0">
                  <img
                    src={modeVis.markerIcon}
                    alt=""
                    width={16}
                    height={16}
                    className="w-[16px] h-[16px]"
                  />
                </div>
                <div className="flex-1 border-t-[1.5px] border-dashed border-[#94aac8]" />
                <img
                  src={clientHomeAsset("ellipse1.svg")}
                  alt=""
                  width={8}
                  height={8}
                  className="w-[7.65px] h-[7.65px] shrink-0"
                />
              </div>

              <p className="text-[17px] font-bold leading-[1.25] tracking-[-0.09px] text-[#061426] truncate max-w-[38%] text-end">
                {destination}
              </p>
            </div>

            {/* Operational Tracking Row (Active shipments: Shipping line · ATD · ETA / ATA) */}
            {hasOperationalRow && (
              <div className="relative z-10 flex flex-wrap items-center gap-x-[16px] gap-y-1 pt-0.5 text-[12.5px] leading-[1.25]">
                {item.shippingLine && (
                  <span className="inline-flex items-center gap-[5px]">
                    <span className="font-medium text-[#4e5e75] text-[12px]">
                      {t("Shipping line", "الخط الملاحي")}
                    </span>
                    <span className="font-semibold text-[#182436] text-[13px]">
                      {item.shippingLine}
                    </span>
                  </span>
                )}
                {item.atd && (
                  <span className="inline-flex items-center gap-[5px]">
                    <span className="font-bold text-[#4e5e75] text-[11px] tracking-[0.66px] uppercase">
                      ATD
                    </span>
                    <span className="font-semibold text-[#182436] text-[13px]">
                      {item.atd}
                    </span>
                  </span>
                )}
                {item.ata ? (
                  <span className="inline-flex items-center gap-[5px]">
                    <span className="font-bold text-[#166c3c] text-[11px] tracking-[0.66px] uppercase">
                      ATA
                    </span>
                    <span className="font-semibold text-[#182436] text-[13px]">
                      {item.ata}
                    </span>
                  </span>
                ) : (
                  item.eta && (
                    <span className="inline-flex items-center gap-[5px]">
                      <span className="font-bold text-[#4e5e75] text-[11px] tracking-[0.66px] uppercase">
                        ETA
                      </span>
                      <span className="font-semibold text-[#182436] text-[13px]">
                        {item.eta}
                      </span>
                    </span>
                  )
                )}
              </div>
            )}
          </div>

          <TicketDivider />

          {/* Right 260px Status & Action */}
          <div
            className="flex flex-col justify-center items-start gap-[6px] px-[20px] py-3 lg:py-2 lg:w-[260px] shrink-0"
            style={{
              backgroundImage:
                "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.5) 100%)",
            }}
          >
            <div className="inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full bg-[#e8edf4] border border-[#7e8794]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] max-w-full">
              <span className={`w-[6px] h-[6px] shrink-0 ${stageStyle.markerColor}`} />
              <span className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#33445c] truncate">
                {statusLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onAction(item)}
              className={`w-full h-[32px] px-[20px] rounded-[8px] border border-white/70 text-[14px] font-bold leading-[22px] text-[#142033] cursor-pointer transition-transform active:scale-95 ${stageStyle.buttonShadow}`}
              style={{ backgroundImage: stageStyle.buttonBg }}
            >
              {ctaLabel}
            </button>
          </div>
        </div>

        {/* Left Stage Accent Strip */}
        <div
          className={`absolute start-0 top-[28px] bottom-[28px] w-[3px] rounded-e-[3px] ${stageStyle.accentBar}`}
        />
      </div>
    );
  }

  // ── VIEW 3: RECTANGULAR 3-UP GRID CARD ──
  if (viewMode === "grid") {
    return (
      <div className="relative h-full">
        <div
          className="h-full flex flex-col rounded-[20px] overflow-hidden backdrop-blur-[12px] border border-white/95 shadow-[1px_2px_4px_rgba(10,31,61,0.05),3px_10px_24px_rgba(10,31,61,0.1)] hover:shadow-[3px_14px_30px_rgba(10,31,61,0.16)] hover:-translate-y-0.5 transition-all duration-200"
          style={{
            backgroundImage:
              "linear-gradient(172deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.72) 100%)",
          }}
        >
          {/* Top Visual Band */}
          <div className="relative p-4 pb-3 overflow-hidden">
            <img
              src={modeVis.bandBg}
              alt=""
              className="absolute inset-0 w-full h-full object-cover opacity-85 pointer-events-none"
            />
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <img src={modeVis.headerIcon} alt="" width={16} height={16} className="w-[16px] h-[16px]" />
                <span className="text-[13px] font-bold text-[#061426]">{item.code}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="px-[6px] py-[1.5px] rounded-[5px] bg-white/85 border border-[#d0d9e6] text-[11px] font-semibold text-[#182436]">
                  {dirLabel}
                </span>
                {item.subMode && (
                  <span className="px-[6px] py-[1.5px] rounded-[5px] bg-[#e8f1ff] border border-[#b9cff0] text-[11px] font-semibold text-[#1d4f91]">
                    {item.subMode}
                  </span>
                )}
              </div>
            </div>

            <div className="relative z-10 mt-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10.5px] font-semibold text-[#4e5e75]">{t("From", "من")}</p>
                <p className="text-[14.5px] font-bold text-[#061426] truncate">{origin}</p>
              </div>
              <span className="w-[28px] h-[28px] rounded-full bg-white border border-[#d0d9e6] shadow-xs flex items-center justify-center shrink-0">
                <img src={modeVis.markerIcon} alt="" width={14} height={14} className="w-[14px] h-[14px]" />
              </span>
              <div className="min-w-0 text-end">
                <p className="text-[10.5px] font-semibold text-[#4e5e75]">{t("To", "إلى")}</p>
                <p className="text-[14.5px] font-bold text-[#061426] truncate">{destination}</p>
              </div>
            </div>
          </div>

          {/* Bottom Specs + Action */}
          <div className="p-4 pt-3 flex-1 flex flex-col justify-between gap-3 bg-white/65 border-t border-white/80">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-mono text-[#2e6bff]">{item.reference}</span>
                <span className="text-[#4e5e75] font-semibold">CRD: {item.crd}</span>
              </div>
              <p className="text-[12px] font-medium text-[#182436] truncate">{cargo}</p>
              <p className="text-[11.5px] font-mono text-[#061426] truncate">
                {item.specsLines.join(" · ")}
              </p>
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#e8edf4] border border-[#7e8794]/25 max-w-full">
                <span className={`w-[5px] h-[5px] shrink-0 ${stageStyle.markerColor}`} />
                <span className="text-[10.5px] font-bold uppercase tracking-[0.6px] text-[#33445c] truncate">
                  {statusLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onAction(item)}
                className={`w-full h-[36px] rounded-[8px] border border-white/70 text-[13.5px] font-bold text-[#142033] cursor-pointer transition-transform active:scale-[0.98] ${stageStyle.buttonShadow}`}
                style={{ backgroundImage: stageStyle.buttonBg }}
              >
                {ctaLabel}
              </button>
            </div>
          </div>
        </div>
        <div
          className={`absolute start-0 top-[24px] bottom-[24px] w-[3px] rounded-e-[3px] ${stageStyle.accentBar}`}
        />
      </div>
    );
  }

  // ── VIEW 1 (DEFAULT): EXACT FIGMA 148px MEDIUM BOARDING-PASS TICKET CARD ──
  return (
    <div className="relative py-[4px] w-full spider-ticket-cv">
      <div
        className="group relative flex flex-col lg:flex-row lg:h-[148px] items-stretch overflow-hidden rounded-[20px] backdrop-blur-[12px] border border-white/95 shadow-[1px_2px_4px_rgba(10,31,61,0.05),3px_10px_26px_rgba(10,31,61,0.1)] hover:shadow-[2px_14px_32px_rgba(10,31,61,0.16)] hover:-translate-y-0.5 transition-all duration-200 w-full"
        style={{
          backgroundImage:
            "linear-gradient(172.33deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 37.5%, rgba(255,255,255,0) 83.33%), linear-gradient(90deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.6) 100%)",
        }}
      >
        {/* ZONE 1: Mode Visual + Reference (250px) */}
        <div className="flex items-center gap-[10px] ps-[16px] pe-[14px] py-3 lg:py-0 lg:w-[250px] shrink-0">
          <div className="relative w-[112px] h-[74px] overflow-hidden shrink-0">
            <div className={`absolute mix-blend-multiply ${modeVis.imgInsetClass}`}>
              <img
                src={modeVis.transportImg}
                alt=""
                loading="lazy"
                className="w-full h-full object-cover pointer-events-none"
              />
            </div>
          </div>

          <div className="flex-1 min-w-0 flex flex-col gap-[3px]">
            <p className="text-[14px] font-bold leading-[1.25] tracking-[0.14px] text-[#061426] truncate">
              {item.code}
            </p>
            <p className="font-mono text-[11px] font-medium text-[#2e6bff] truncate">
              {item.reference}
            </p>
            <div className="font-mono text-[11.5px] font-medium leading-[1.25] tracking-[-0.4px] text-[#061426]">
              {item.specsLines.map((line, idx) => (
                <p key={idx} className="truncate">
                  {line}
                </p>
              ))}
            </div>
          </div>
        </div>

        {/* Ticket Divider 1 */}
        <TicketDivider />

        {/* ZONE 2: Shipment Band (flex-1 with Sea/Road/Air atmospheric band background) */}
        <div className="relative flex-1 min-w-0 flex flex-col justify-center gap-[10px] px-4 lg:px-[22px] py-3 lg:py-0 overflow-hidden">
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
            <img
              src={modeVis.bandBg}
              alt=""
              loading="lazy"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-transparent" />
          </div>

          {/* Band Header Row: Mode + Tags + Cargo + CRD */}
          <div className="relative z-10 flex flex-wrap items-center gap-x-[12px] gap-y-1.5 w-full">
            <div className="flex items-center gap-[6px] shrink-0">
              <img
                src={modeVis.headerIcon}
                alt=""
                width={18}
                height={18}
                className="w-[18px] h-[18px] shrink-0"
              />
              <span className="text-[14px] font-bold leading-[1.25] text-[#061426] whitespace-nowrap">
                {modeLabel}
              </span>
            </div>

            <div className="flex items-center gap-[6px] shrink-0">
              <span className="px-[7px] py-[2px] rounded-[5px] bg-white/85 border border-[#d0d9e6] text-[12px] font-semibold leading-[1.25] text-[#182436] whitespace-nowrap">
                {dirLabel}
              </span>
              {item.subMode && (
                <span className="px-[7px] py-[2px] rounded-[5px] bg-[#e8f1ff]/90 border border-[#b9cff0] text-[12px] font-semibold leading-[1.25] text-[#1d4f91] whitespace-nowrap">
                  {item.subMode}
                </span>
              )}
            </div>

            <div className="flex-1 hidden sm:block" />

            <div className="flex items-center gap-[6px] min-w-0">
              <img
                src={clientHomeAsset("icon-cargo.svg")}
                alt=""
                width={16}
                height={16}
                className="w-[16px] h-[16px] shrink-0"
              />
              <span className="text-[13px] font-medium leading-[1.25] text-[#182436] max-w-[200px] truncate">
                {cargo}
              </span>
            </div>

            <div className="flex items-center gap-[5px] shrink-0 whitespace-nowrap">
              <span className="text-[11px] font-bold tracking-[0.66px] text-[#4e5e75]">
                CRD
              </span>
              <span
                className={`text-[13px] leading-[1.25] text-[#182436] ${
                  item.crd !== "—" ? "font-extrabold" : "font-medium"
                }`}
              >
                {item.crd}
              </span>
            </div>
          </div>

          {/* Band Route Row: Origin ↔ Connector + Mode Marker ↔ Destination */}
          <div className="relative z-10 flex items-center gap-[14px] w-full">
            <div className="flex flex-col gap-px shrink-0 max-w-[42%]">
              <span className="text-[11px] font-semibold leading-[1.25] text-[#4e5e75]">
                {t("From", "من")}
              </span>
              <span className="text-[16px] sm:text-[18px] font-bold leading-[1.25] tracking-[-0.09px] text-[#061426] truncate">
                {origin}
              </span>
            </div>

            {/* Route Connector */}
            <div className="flex-1 min-w-[60px] flex items-center gap-[4px]">
              <img
                src={clientHomeAsset("ellipse.svg")}
                alt=""
                className="w-[7.6px] h-[7.6px] shrink-0"
              />
              <div className="flex-1 h-[2px] bg-[#1d4f91]/70 rounded-full" />
              <div className="w-[34px] h-[34px] rounded-full bg-white border border-[#d0d9e6] shadow-[1px_3px_4px_rgba(10,31,61,0.12)] flex items-center justify-center shrink-0">
                <img
                  src={modeVis.markerIcon}
                  alt=""
                  width={17}
                  height={17}
                  className="w-[17px] h-[17px] rtl:-scale-x-100"
                />
              </div>
              <div className="flex-1 border-t-[2px] border-dashed border-[#94aac8]" />
              <img
                src={clientHomeAsset("ellipse1.svg")}
                alt=""
                className="w-[7.6px] h-[7.6px] shrink-0"
              />
            </div>

            <div className="flex flex-col gap-px items-end shrink-0 max-w-[40%]">
              <span className="text-[11px] font-semibold leading-[1.25] text-[#4e5e75]">
                {t("To", "إلى")}
              </span>
              <span className="text-[16px] sm:text-[18px] font-bold leading-[1.25] tracking-[-0.09px] text-[#061426] truncate">
                {destination}
              </span>
            </div>
          </div>

          {/* Optional Operational Info Row (e.g. Required delivery date) */}
          {item.requiredDeliveryDate && (
            <div className="relative z-10 flex items-center gap-[5px] text-[12px]">
              <span className="font-medium text-[#4e5e75]">
                {t("Required delivery date", "تاريخ التسليم المطلوب")}
              </span>
              <span className="text-[13px] font-semibold text-[#182436]">
                {item.requiredDeliveryDate}
              </span>
            </div>
          )}
        </div>

        {/* Ticket Divider 2 */}
        <TicketDivider />

        {/* ZONE 3: Status Badge & Stage Glass CTA (260px) */}
        <div
          className="flex flex-col justify-center gap-[10px] px-[20px] py-3 lg:py-0 lg:w-[260px] shrink-0 border-t lg:border-t-0 border-white/70"
          style={{
            backgroundImage:
              "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.5) 100%)",
          }}
        >
          {/* Status Badge (clean wrap for long statuses per Figma Status Badge spec) */}
          <div className="inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full bg-[#e8edf4] border border-[#7e8794]/25 shadow-[inset_0px_1px_0px_rgba(255,255,255,0.7)] max-w-full self-start">
            <span className={`w-[6px] h-[6px] shrink-0 ${stageStyle.markerColor}`} />
            <span className="text-[10.5px] font-bold leading-[15px] tracking-[0.7px] uppercase text-[#33445c] truncate">
              {statusLabel}
            </span>
          </div>

          {/* Stage Glass Action Button */}
          <button
            type="button"
            onClick={() => onAction(item)}
            className={`relative w-full h-[36px] px-[20px] rounded-[8px] border border-white/70 flex items-center justify-center cursor-pointer transition-all duration-200 hover:brightness-[0.97] active:scale-[0.985] ${stageStyle.buttonShadow}`}
            style={{ backgroundImage: stageStyle.buttonBg }}
          >
            <span className="text-[14px] font-bold leading-[22px] text-[#142033] whitespace-nowrap">
              {ctaLabel}
            </span>
            <span className="absolute inset-0 rounded-[8px] shadow-[inset_0px_1px_0px_rgba(255,255,255,0.25)] pointer-events-none" />
          </button>
        </div>
      </div>

      {/* Left/Start 3px Stage Accent Bar */}
      <div
        className={`absolute start-0 top-[28px] bottom-[28px] w-[3px] rounded-e-[3px] ${stageStyle.accentBar}`}
      />
    </div>
  );
});
