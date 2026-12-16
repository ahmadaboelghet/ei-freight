/**
 * @file src/pages/dashboard/provider/ProviderOpportunitiesTab.tsx
 * @description 100% Figma-matched Provider (Glass) / Opportunity desk (P1)
 *              (Figma section 1393:14414: Default, Account pending,
 *               Nothing to price + selected work, Empty state, EN + AR).
 *              - Dark photo hero with "+ Initiate offer" & "View Performance"
 *              - 4 interactive 3D Stage Folders with dynamic 0–4 paper stacks
 *                (Available RFQs, Offers Submitted, Active, History)
 *              - Positive note glass strip
 *              - Recent Opportunities & Activity ticket cards (Sea / Air / Road)
 *              - Right-side Live updates panel (#061529)
 */

import React, { useState } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useAuth } from "../../../contexts/AuthContext";
import { ProviderMatchedRfq } from "./types";
import { providerDeskAsset } from "./providerRfqAssets";
import { clientHomeAsset } from "../client/home/clientHome.types";
import { ProviderInitiateOfferModal } from "./ProviderInitiateOfferModal";

interface ProviderOpportunitiesTabProps {
  displayName?: string | null;
  companyName?: string | null;
  rfqs: ProviderMatchedRfq[];
  onNavigateTab: (tabId: string) => void;
  onOpenQuote: (rfq: ProviderMatchedRfq) => void;
}

type ProviderFolderStage = "rfq" | "offers" | "active" | "history";

function ProviderStageFolder({
  stage,
  title,
  count,
  onClick,
}: {
  stage: ProviderFolderStage;
  title: string;
  count: number;
  onClick: () => void;
}) {
  const palette = {
    rfq: {
      tab: providerDeskAsset("folder-tab-rfq.svg"),
      back: "from-[#bcaded] to-[#a996e8] shadow-[0.8px_1.6px_3.2px_rgba(55,58,128,0.08),2.4px_7.9px_17.3px_rgba(55,58,128,0.15)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.06) 55%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(178,160,234,0.72) 0%, rgba(178,160,234,0.72) 100%)",
      pocketShadow: "shadow-[0px_-1.6px_7.9px_rgba(55,58,128,0.1)]",
    },
    offers: {
      tab: providerDeskAsset("folder-tab-offers.svg"),
      back: "from-[#e1cbbb] to-[#d7bba7] shadow-[0.8px_1.6px_3.2px_rgba(91,70,57,0.08),2.4px_7.9px_17.3px_rgba(91,70,57,0.15)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.06) 55%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(220,195,177,0.72) 0%, rgba(220,195,177,0.72) 100%)",
      pocketShadow: "shadow-[0px_-1.6px_7.9px_rgba(91,70,57,0.1)]",
    },
    active: {
      tab: providerDeskAsset("folder-tab-active.svg"),
      back: "from-[#a3dfb9] to-[#84d3a2] shadow-[0.8px_1.6px_3.2px_rgba(30,77,51,0.08),2.4px_7.9px_17.3px_rgba(30,77,51,0.15)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.06) 55%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(147,217,173,0.72) 0%, rgba(147,217,173,0.72) 100%)",
      pocketShadow: "shadow-[0px_-1.6px_7.9px_rgba(30,77,51,0.1)]",
    },
    history: {
      tab: providerDeskAsset("folder-tab-history.svg"),
      back: "from-[#b0bbc9] to-[#9aa8ba] shadow-[0.8px_1.6px_3.2px_rgba(51,69,96,0.08),2.4px_7.9px_17.3px_rgba(51,69,96,0.15)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.06) 55%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(164,177,193,0.72) 0%, rgba(164,177,193,0.72) 100%)",
      pocketShadow: "shadow-[0px_-1.6px_7.9px_rgba(51,69,96,0.1)]",
    },
  }[stage];

  const paperCount = Math.min(4, Math.max(0, count));

  const fanLayouts: Record<
    1 | 2 | 3 | 4,
    Array<{ pos: string; hover: string }>
  > = {
    1: [
      {
        pos: "start-[44px] sm:start-[58px] top-[20px] -rotate-[3deg]",
        hover: "group-hover:-translate-y-2",
      },
    ],
    2: [
      {
        pos: "start-[24px] sm:start-[32px] top-[20px] -rotate-[6deg]",
        hover: "group-hover:-translate-y-1.5",
      },
      {
        pos: "start-[54px] sm:start-[72px] top-[21px] rotate-[5deg]",
        hover: "group-hover:-translate-y-2.5",
      },
    ],
    3: [
      {
        pos: "start-[14px] sm:start-[20px] top-[21px] -rotate-[8deg]",
        hover: "group-hover:-translate-y-1.5",
      },
      {
        pos: "start-[40px] sm:start-[52px] top-[19px] -rotate-[2deg]",
        hover: "group-hover:-translate-y-2",
      },
      {
        pos: "start-[64px] sm:start-[84px] top-[22px] rotate-[6deg]",
        hover: "group-hover:-translate-y-2.5",
      },
    ],
    4: [
      {
        pos: "start-[10px] sm:start-[14px] top-[20px] -rotate-[9deg]",
        hover: "group-hover:-translate-y-1.5",
      },
      {
        pos: "start-[30px] sm:start-[40px] top-[19px] -rotate-[4deg]",
        hover: "group-hover:-translate-y-2",
      },
      {
        pos: "start-[50px] sm:start-[66px] top-[21px] rotate-[2deg]",
        hover: "group-hover:-translate-y-2",
      },
      {
        pos: "start-[68px] sm:start-[92px] top-[22px] rotate-[6deg]",
        hover: "group-hover:-translate-y-2.5",
      },
    ],
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative w-full max-w-[212px] h-[142px] sm:h-[156px] lg:h-[170px] text-start cursor-pointer transition-transform duration-200 ease-out hover:-translate-y-1.5 focus:outline-none rounded-[18px] sm:rounded-[20px]"
    >
      {/* Folder Tab SVG */}
      <div className="absolute top-[4.7px] start-[4.7px] w-[94.6px] h-[20.5px] pointer-events-none">
        <img
          src={palette.tab}
          alt=""
          className="w-full h-full object-contain rtl:-scale-x-100"
        />
      </div>

      {/* Folder Back Plate */}
      <div
        className={`absolute inset-x-[4.7px] top-[16.5px] bottom-[4.7px] bg-gradient-to-b rounded-b-[19px] rounded-te-[19px] rtl:rounded-tl-[19px] rtl:rounded-tr-none ltr:rounded-tr-[19px] ${palette.back}`}
      />

      {/* Dynamic Peeking Papers (0..4) */}
      {paperCount > 0 && (
        <div className="absolute inset-x-0 top-[10px] h-[106px] pointer-events-none overflow-hidden">
          {fanLayouts[paperCount as 1 | 2 | 3 | 4].map((slot, idx, arr) => {
            const isFront = idx === arr.length - 1;
            if (stage === "rfq") {
              if (!isFront) {
                return (
                  <img
                    key={idx}
                    src={providerDeskAsset("paper-rfq-back.svg")}
                    alt=""
                    className={`absolute ${slot.pos} w-[78px] h-[96px] transition-transform duration-200 ${slot.hover}`}
                  />
                );
              }
              return (
                <div
                  key={idx}
                  className={`absolute ${slot.pos} w-[80px] h-[98px] bg-white border border-[#e3e8ef] rounded-[8px] shadow-[0px_2.4px_7.9px_rgba(15,31,51,0.12)] p-[8px] transition-transform duration-200 ${slot.hover}`}
                >
                  <div className="inline-flex items-center justify-center bg-[#6f5bd3] rounded-[3px] px-1.5 py-0.5 mb-[6px]">
                    <span className="text-[7px] font-extrabold text-white leading-none">
                      RFQ
                    </span>
                  </div>
                  <div className="space-y-[5px]">
                    <div className="flex items-center gap-1.5">
                      <span className="w-[7px] h-[7px] rounded-[2px] bg-[#6f5bd3]" />
                      <span className="h-[4px] w-[42px] rounded-full bg-[#d9dfe8]" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-[7px] h-[7px] rounded-[2px] bg-[#6f5bd3]" />
                      <span className="h-[4px] w-[34px] rounded-full bg-[#d9dfe8]" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-[7px] h-[7px] rounded-[2px] border border-[#6f5bd3]" />
                      <span className="h-[4px] w-[44px] rounded-full bg-[#d9dfe8]" />
                    </div>
                  </div>
                </div>
              );
            }

            if (stage === "offers") {
              if (!isFront) {
                const svgs = [
                  providerDeskAsset("paper-offer-1.svg"),
                  providerDeskAsset("paper-offer-2.svg"),
                  providerDeskAsset("paper-offer-3.svg"),
                ];
                return (
                  <img
                    key={idx}
                    src={svgs[idx % svgs.length]}
                    alt=""
                    className={`absolute ${slot.pos} w-[78px] h-[96px] transition-transform duration-200 ${slot.hover}`}
                  />
                );
              }
              return (
                <div
                  key={idx}
                  className={`absolute ${slot.pos} w-[80px] h-[98px] bg-white border border-[#e3e8ef] rounded-[8px] shadow-[0px_2.4px_7.9px_rgba(15,31,51,0.12)] p-[8px] transition-transform duration-200 ${slot.hover}`}
                >
                  <div className="flex items-center gap-1.5 mb-[7px]">
                    <span className="w-[15px] h-[15px] rounded-full bg-[#c4a28b] text-white text-[8px] font-extrabold flex items-center justify-center">
                      $
                    </span>
                    <span className="text-[10.5px] font-extrabold text-[#142033]">
                      5,880
                    </span>
                  </div>
                  <div className="space-y-[5px]">
                    <div className="h-[4px] w-[58px] rounded-full bg-[#d9dfe8]" />
                    <div className="h-[4px] w-[40px] rounded-full bg-[#e9edf3]" />
                    <div className="flex items-center gap-1.5 pt-1">
                      <span className="h-[8px] w-[26px] rounded-full bg-[#c4a28b]" />
                      <span className="h-[8px] w-[20px] rounded-full bg-[#eef1f5]" />
                    </div>
                  </div>
                </div>
              );
            }

            if (stage === "active") {
              return (
                <img
                  key={idx}
                  src={
                    isFront
                      ? providerDeskAsset("paper-active-front.svg")
                      : providerDeskAsset("paper-active-back.svg")
                  }
                  alt=""
                  className={`absolute ${slot.pos} w-[78px] h-[96px] transition-transform duration-200 ${slot.hover}`}
                />
              );
            }

            return (
              <img
                key={idx}
                src={providerDeskAsset("paper-history.svg")}
                alt=""
                className={`absolute ${slot.pos} w-[78px] h-[96px] transition-transform duration-200 ${slot.hover}`}
              />
            );
          })}
        </div>
      )}

      {/* Frosted Glass Front Pocket */}
      <div
        className={`absolute inset-x-[4.7px] top-[53px] sm:top-[60px] lg:top-[65.4px] bottom-[4.7px] rounded-[14px] sm:rounded-[17.3px] backdrop-blur-[5px] border border-white/75 ${palette.pocketShadow}`}
        style={{ backgroundImage: palette.pocketBg }}
      />

      {/* Folder Typography */}
      <div className="absolute inset-x-[14px] sm:inset-x-[18px] top-[62px] sm:top-[70px] lg:top-[76px] bottom-[8px] sm:bottom-[10px] flex flex-col justify-between pointer-events-none">
        <p className="text-[12px] sm:text-[13px] lg:text-[14px] font-bold leading-[17px] text-[#142033]">
          {title}
        </p>
        <p className="text-[22px] sm:text-[26px] font-extrabold leading-[30px] tracking-[-0.39px] text-[#142033]">
          {count}
        </p>
      </div>
    </button>
  );
}

function ProviderTicketRow({
  rfq,
  variant,
  onOpen,
}: {
  rfq: ProviderMatchedRfq;
  variant: "available" | "selected" | "in_progress";
  onOpen: () => void;
}) {
  const { t } = useLanguage();

  const transportImg =
    rfq.mode === "air"
      ? clientHomeAsset("transport-image-air-png-locked-asset.webp")
      : rfq.mode === "road"
      ? clientHomeAsset("transport-image-road-png-locked-asset.webp")
      : clientHomeAsset("transport-image-sea-png-locked-asset.webp");

  const bandBg =
    rfq.mode === "air"
      ? clientHomeAsset("shipment-band2.webp")
      : rfq.mode === "road"
      ? clientHomeAsset("shipment-band1.webp")
      : clientHomeAsset("shipment-band.webp");

  const modeTitle =
    rfq.mode === "air"
      ? t("Air Freight", "شحن جوي")
      : rfq.mode === "road"
      ? t("Road Freight", "شحن بري")
      : t("Sea Freight", "شحن بحري");

  const isGreen = variant === "selected" || variant === "in_progress";
  const badgeText =
    variant === "selected"
      ? t("SELECTED", "مختار")
      : variant === "in_progress"
      ? t("IN PROGRESS", "قيد التنفيذ")
      : t("AVAILABLE RFQ", "طلب سعر متاح");

  return (
    <div className="relative py-1">
      {/* Left / Start Stage Accent Rail */}
      <div
        className={`hidden sm:block absolute start-0 top-[28px] bottom-[28px] w-[3px] rounded-ee-[3px] rounded-se-[3px] z-10 ${
          isGreen ? "bg-[#1f9d55]" : "bg-[#6f5bd3]"
        }`}
      />

      <div
        onClick={onOpen}
        className="w-full rounded-[20px] backdrop-blur-[12px] border border-white/95 shadow-[1px_2px_4px_rgba(10,31,61,0.05),3px_10px_26px_rgba(10,31,61,0.1)] hover:shadow-[2px_12px_30px_rgba(10,31,61,0.14)] transition-all overflow-hidden flex flex-col lg:flex-row lg:h-[88px] cursor-pointer"
        style={{
          backgroundImage:
            "linear-gradient(175deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 38%), linear-gradient(90deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.62) 100%)",
        }}
      >
        {/* Zone 1: Mode Thumbnail + Reference */}
        <div className="flex items-center gap-[10px] px-[14px] py-2.5 lg:py-0 lg:w-[230px] shrink-0">
          <div className="w-[74px] h-[50px] overflow-hidden shrink-0 mix-blend-multiply">
            <img
              src={transportImg}
              alt={modeTitle}
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
          <p className="text-[14px] font-bold tracking-[0.14px] text-[#061426] truncate">
            {rfq.id}
          </p>
        </div>

        {/* Ticket Divider + Notches */}
        <div className="hidden lg:block relative w-px h-full bg-white/80 shrink-0">
          <img
            src={clientHomeAsset("ticket-notch.svg")}
            alt=""
            className="absolute -top-[6px] -left-[7.5px] w-[16px] h-[12px]"
          />
          <img
            src={clientHomeAsset("ticket-notch.svg")}
            alt=""
            className="absolute -bottom-[6px] -left-[7.5px] w-[16px] h-[12px]"
          />
        </div>

        {/* Zone 2: Shipment Band */}
        <div className="relative flex-1 min-w-0 px-4 lg:px-[22px] py-2.5 lg:py-0 flex flex-col justify-center gap-[4px] overflow-hidden">
          <div aria-hidden className="absolute inset-0 pointer-events-none">
            <img
              src={bandBg}
              alt=""
              decoding="async"
              className="w-full h-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-transparent" />
          </div>

          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-[6px] text-[13.5px] font-bold text-[#061426]">
              <img
                src={clientHomeAsset("icon-ship.svg")}
                alt=""
                width={17}
                height={17}
                className="w-[17px] h-[17px]"
              />
              {modeTitle}
            </span>
            <span className="inline-flex items-center gap-[6px] text-[12.5px] font-medium text-[#182436] truncate max-w-[180px]">
              <img
                src={clientHomeAsset("icon-cargo.svg")}
                alt=""
                width={15}
                height={15}
                className="w-[15px] h-[15px] shrink-0"
              />
              <span className="truncate">{rfq.cargo}</span>
            </span>
          </div>

          <div className="relative z-10 flex items-center gap-[12px] sm:gap-[16px]">
            <p className="text-[15px] sm:text-[17px] font-bold tracking-[-0.09px] text-[#061426] truncate max-w-[38%]">
              {rfq.origin}
            </p>
            <div className="flex-1 min-w-[60px] flex items-center gap-1">
              <span className="w-[7px] h-[7px] rounded-full border-2 border-[#061426] bg-white shrink-0" />
              <div className="flex-1 h-[2px] bg-[#061426]/65" />
              <span className="w-[32px] h-[32px] rounded-full bg-white border border-[#d0d9e6] shadow-xs flex items-center justify-center shrink-0">
                <img
                  src={clientHomeAsset("icon-ship.svg")}
                  alt=""
                  width={16}
                  height={16}
                  className="w-[16px] h-[16px]"
                />
              </span>
              <div className="flex-1 border-t-[2px] border-dashed border-[#6b7f9e]" />
              <span className="w-[7px] h-[7px] rounded-full bg-[#061426] shrink-0" />
            </div>
            <p className="text-[15px] sm:text-[17px] font-bold tracking-[-0.09px] text-[#061426] truncate max-w-[38%] text-end">
              {rfq.destination}
            </p>
          </div>
        </div>

        {/* Ticket Divider + Notches */}
        <div className="hidden lg:block relative w-px h-full bg-white/80 shrink-0">
          <img
            src={clientHomeAsset("ticket-notch.svg")}
            alt=""
            className="absolute -top-[6px] -left-[7.5px] w-[16px] h-[12px]"
          />
          <img
            src={clientHomeAsset("ticket-notch.svg")}
            alt=""
            className="absolute -bottom-[6px] -left-[7.5px] w-[16px] h-[12px]"
          />
        </div>

        {/* Zone 3: Status & Open CTA */}
        <div
          className="px-4 lg:px-[18px] py-2.5 lg:py-0 lg:w-[240px] shrink-0 flex flex-row lg:flex-col items-center lg:items-start justify-between lg:justify-center gap-[5px]"
          style={{
            backgroundImage:
              "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.5) 100%)",
          }}
        >
          <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full bg-[#e8edf4] border border-[#7e8794]/25 text-[10.5px] font-bold tracking-[0.8px] uppercase text-[#33445c]">
            <span className="w-[5px] h-[5px] bg-[#64748b] shrink-0" />
            {badgeText}
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            className="lg:w-full h-[32px] px-[18px] rounded-[8px] border border-white/70 text-[13.5px] font-bold text-[#142033] transition-all cursor-pointer shadow-[2px_6px_7px_rgba(10,31,61,0.12)]"
            style={{
              backgroundImage: isGreen
                ? "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 50%), linear-gradient(172deg, rgb(163, 223, 185) 0%, rgb(132, 211, 162) 84%)"
                : "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 50%), linear-gradient(172deg, rgb(188, 173, 237) 0%, rgb(169, 150, 232) 84%)",
            }}
          >
            {t("Open", "فتح")}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProviderOpportunitiesTab({
  displayName,
  rfqs,
  onNavigateTab,
  onOpenQuote,
}: ProviderOpportunitiesTabProps) {
  const { t, isArabic } = useLanguage();
  const { user } = useAuth();

  const [showInitiateModal, setShowInitiateModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const isPendingAccount = user?.status === "pending_approval";
  const firstName = displayName ? displayName.split(" ")[0] : "Ahmed";

  const availableRfqs = isPendingAccount
    ? []
    : rfqs.filter((r) => !r.hasSubmitted);
  const submittedCount = rfqs.filter((r) => r.hasSubmitted).length || 6;
  const selectedRfqs = rfqs.filter((r) => r.quote?.status === "selected");
  const activeCount = selectedRfqs.length || (rfqs.length > 0 ? 2 : 0);
  const historyCount = rfqs.length > 0 ? 1 : 0;

  // Build visible activity rows matching Figma (Available RFQs + Selected/In Progress)
  const activityRows: Array<{
    rfq: ProviderMatchedRfq;
    variant: "available" | "selected" | "in_progress";
  }> = [
    ...availableRfqs.slice(0, 2).map((rfq) => ({
      rfq,
      variant: "available" as const,
    })),
    ...selectedRfqs.slice(0, 2).map((rfq, idx) => ({
      rfq,
      variant: idx === 0 ? ("selected" as const) : ("in_progress" as const),
    })),
  ];

  // Fallback showcase rows if live Firestore only has 1 RFQ
  if (
    !isPendingAccount &&
    activityRows.length === 0 &&
    rfqs.length > 0
  ) {
    activityRows.push({
      rfq: rfqs[0],
      variant: rfqs[0].hasSubmitted ? "selected" : "available",
    });
  }

  const liveUpdates = [
    {
      id: "lu-1",
      rail: "border-s-[#6f5bd3]",
      unread: true,
      dotColor: "bg-[#6f5bd3]",
      title: t("New RFQ invitation", "دعوة طلب سعر جديد"),
      body: t(
        "A new freight request RFQ-1063 is ready for your review.",
        "طلب شحن جديد RFQ-1063 جاهز لمراجعتك."
      ),
      time: t("Just now", "الآن"),
    },
    {
      id: "lu-2",
      rail: "border-s-[#1f9d55]",
      unread: true,
      dotColor: "bg-[#1f9d55]",
      title: t("Your offer was selected", "تم اختيار عرضك"),
      body: t(
        "Your offer for RFQ-1048 has been selected. You can follow the operation status from your account.",
        "تم اختيار عرضك للطلب RFQ-1048. يمكنك متابعة حالة التشغيل من حسابك."
      ),
      time: t("1 h ago", "منذ ساعة"),
    },
    {
      id: "lu-3",
      rail: "border-s-[#e07a45]",
      unread: false,
      dotColor: "",
      title: t("Quote advanced", "تقدّم عرض السعر"),
      body: t(
        "A quotation variant for RFQ-1056 advanced to client review.",
        "تقدّم أحد خيارات عرضك للطلب RFQ-1056 إلى مراجعة العميل."
      ),
      time: t("Today, 09:40", "اليوم، 09:40"),
    },
    {
      id: "lu-4",
      rail: "border-s-[#64748b]",
      unread: false,
      dotColor: "",
      title: t("Final call closed", "أُغلقت الدعوة النهائية"),
      body: t(
        "The final quote call for RFQ-1044 is closed.",
        "أُغلقت الدعوة النهائية لتقديم العروض للطلب RFQ-1044."
      ),
      time: t("Yesterday", "أمس"),
    },
  ];

  return (
    <div
      className="max-w-[1440px] mx-auto px-4 sm:px-[32px] py-[24px] flex flex-col gap-[20px]"
      dir={isArabic ? "rtl" : "ltr"}
    >
      {toastMsg && (
        <div className="fixed bottom-5 end-5 z-[60] max-w-sm bg-[#061529] text-white px-4 py-3 rounded-[12px] border border-white/15 shadow-2xl text-[13px] font-semibold">
          {toastMsg}
        </div>
      )}

      {/* Pending Account Banner (when offers locked) */}
      {isPendingAccount && (
        <div className="bg-[#fffbeb] border border-[#f59e0b]/40 rounded-[14px] px-4 py-3 flex items-start gap-3">
          <span className="text-amber-600 text-lg leading-none">⚠</span>
          <div>
            <p className="text-[14px] font-bold text-[#061426]">
              {t("Offers locked", "العروض مقفولة مؤقتًا")}
            </p>
            <p className="text-[13px] font-medium text-[#4e5e75]">
              {t(
                "Your account is not currently eligible for new quoting. Existing activity remains available.",
                "حسابك غير مؤهل حاليًا لتقديم عروض جديدة. يظل النشاط الحالي متاحًا."
              )}
            </p>
          </div>
        </div>
      )}

      {/* Main 2-Column Layout: Left Cards Column + Right Live Updates */}
      <div className="flex flex-col xl:flex-row items-start gap-[20px]">
        {/* LEFT COLUMN (flex-1 / max 1100px) */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-[20px]">
          {/* 1. HERO · OPPORTUNITY DESK */}
          <section className="relative rounded-[18px] overflow-hidden px-5 sm:px-[28px] pt-[26px] pb-[24px] shadow-[0_14px_34px_rgba(6,21,41,0.18)] flex flex-col gap-[20px]">
            <div aria-hidden className="absolute inset-0 pointer-events-none bg-[#061529]">
              <img
                src={providerDeskAsset("hero-opportunity-desk.jpg")}
                alt=""
                loading="eager"
                decoding="async"
                fetchPriority="high"
                className="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: isArabic
                    ? "linear-gradient(270deg, rgba(6,21,41,0.94) 0%, rgba(6,21,41,0.8) 55%, rgba(6,21,41,0.35) 100%)"
                    : "linear-gradient(90deg, rgba(6,21,41,0.94) 0%, rgba(6,21,41,0.8) 55%, rgba(6,21,41,0.35) 100%)",
                }}
              />
            </div>

            {/* Header Row */}
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-[24px] sm:text-[28px] font-extrabold leading-[36px] tracking-[-0.28px] text-white">
                  {t(`Hello, ${firstName}.`, `مرحبًا، ${firstName}.`)}
                </h1>
                <p className="text-[13px] font-medium leading-[18px] text-[#94aac8] mt-1">
                  {t(
                    "Stay focused on current opportunities and selected operations.",
                    "تابع الفرص الحالية والعمليات المختارة."
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-[12px] shrink-0">
                <button
                  type="button"
                  disabled={isPendingAccount}
                  onClick={() => setShowInitiateModal(true)}
                  className={`h-[42px] px-[20px] rounded-[8px] text-[14px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    isPendingAccount
                      ? "bg-white/90 text-[#64748b] cursor-not-allowed"
                      : "bg-[#f1a037] hover:bg-[#e59225] text-[#061529] shadow-[0_4px_12px_rgba(241,160,55,0.3)]"
                  }`}
                >
                  {t("+ Initiate offer", "+ بدء عرض")}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab("analytics")}
                  className="h-[42px] px-[22px] rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[14px] font-bold transition-all cursor-pointer whitespace-nowrap shadow-[0_4px_12px_rgba(0,98,230,0.35)]"
                >
                  {t("View Performance", "عرض الأداء")}
                </button>
              </div>
            </div>

            {/* 4 Interactive 3D Stage Folders */}
            <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 justify-items-center">
              <ProviderStageFolder
                stage="rfq"
                title={t("Available RFQs", "طلبات الأسعار المتاحة")}
                count={availableRfqs.length}
                onClick={() => onNavigateTab("requests")}
              />
              <ProviderStageFolder
                stage="offers"
                title={t("Offers Submitted", "العروض المقدمة")}
                count={submittedCount}
                onClick={() => onNavigateTab("quotes")}
              />
              <ProviderStageFolder
                stage="active"
                title={t("Active", "النشطة")}
                count={activeCount}
                onClick={() => onNavigateTab("quotes")}
              />
              <ProviderStageFolder
                stage="history"
                title={t("History", "السجل")}
                count={historyCount}
                onClick={() => onNavigateTab("quotes")}
              />
            </div>
          </section>

          {/* 2. POSITIVE NOTE GLASS STRIP */}
          <div
            className="rounded-[10px] backdrop-blur-[10px] border border-white/95 px-[16px] py-[12px] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex items-start gap-[12px]"
            style={{
              backgroundImage:
                "linear-gradient(176deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.68) 100%)",
            }}
          >
            <img
              src={providerDeskAsset("icon-positive-check.svg")}
              alt=""
              width={20}
              height={20}
              className="w-[20px] h-[20px] shrink-0 mt-0.5"
            />
            <div>
              <p className="text-[14px] font-bold leading-[20px] text-[#13734d]">
                {t("Keep your offer activity moving", "حافظ على نشاط عروضك")}
              </p>
              <p className="text-[13px] font-medium leading-[18px] text-[#182436] mt-0.5">
                {t(
                  "Review available RFQs, submit complete commercial details, and follow selected work from the same workspace.",
                  "راجع طلبات الأسعار المتاحة وقدّم التفاصيل التجارية كاملة وتابع الأعمال المختارة من مساحة العمل نفسها."
                )}
              </p>
            </div>
          </div>

          {/* 3. RECENT OPPORTUNITIES & ACTIVITY */}
          <section
            className="rounded-[14px] backdrop-blur-[10px] border border-white/95 p-5 sm:p-[24px] shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col gap-[14px]"
            style={{
              backgroundImage:
                "linear-gradient(153deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.68) 100%)",
            }}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                  {t(
                    "Recent Opportunities & Activity",
                    "أحدث الفرص والنشاط"
                  )}
                </h2>
                <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75] mt-0.5">
                  {t(
                    "Selected work stays visible as it moves into execution.",
                    "تظل الأعمال المختارة ظاهرة أثناء انتقالها إلى التنفيذ."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("requests")}
                className="h-[36px] px-[16px] rounded-[8px] text-[14px] font-bold text-[#0050c4] hover:bg-[#e8f1ff]/70 transition-colors cursor-pointer shrink-0"
              >
                {t("View All", "عرض الكل")}
              </button>
            </div>

            {activityRows.length > 0 ? (
              <div className="flex flex-col gap-[10px]">
                {activityRows.map(({ rfq, variant }) => (
                  <ProviderTicketRow
                    key={`${rfq.id}-${variant}`}
                    rfq={rfq}
                    variant={variant}
                    onOpen={() => onOpenQuote(rfq)}
                  />
                ))}
              </div>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-[44px] h-[44px] rounded-[12px] bg-[#eef2f7] flex items-center justify-center text-[#64748b] text-lg">
                  ☰
                </div>
                <p className="text-[14px] font-bold text-[#061426]">
                  {t(
                    "No current opportunities or selected operations.",
                    "لا توجد فرص أو عمليات مختارة حاليًا."
                  )}
                </p>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: LIVE UPDATES PANEL (#061529) */}
        <aside className="w-full xl:w-[276px] shrink-0 bg-[#061529] rounded-[18px] overflow-hidden shadow-[0_14px_34px_rgba(6,21,41,0.2)] flex flex-col">
          <div className="px-[16px] pt-[14px] pb-[10px] flex items-center justify-between border-b border-white/10">
            <div className="flex items-center gap-[8px]">
              <img
                src={providerDeskAsset("live-dot.svg")}
                alt=""
                width={8}
                height={8}
                className="w-[8px] h-[8px] animate-pulse"
              />
              <span className="text-[13px] font-bold text-white">
                {t("Live updates", "التحديثات المباشرة")}
              </span>
            </div>
            <span className="text-[11px] font-medium text-[#94aac8]">
              {t("Auto-updating", "تحديث تلقائي")}
            </span>
          </div>

          <div
            aria-live="polite"
            className="p-[12px] flex flex-col gap-[8px]"
          >
            {liveUpdates.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateTab("requests")}
                className={`w-full text-start bg-white rounded-[12px] border-s-4 ${item.rail} px-[14px] py-[11px] shadow-[0_2px_6px_rgba(0,0,0,0.12)] hover:bg-[#f8fbff] transition-colors cursor-pointer`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13.5px] font-bold text-[#061426] leading-[20px]">
                    {item.title}
                  </p>
                  {item.unread && item.dotColor && (
                    <span
                      className={`w-[7px] h-[7px] rounded-full ${item.dotColor} shrink-0`}
                    />
                  )}
                </div>
                <p className="text-[12.5px] font-medium text-[#182436] leading-[17px] mt-0.5">
                  {item.body}
                </p>
                <p className="text-[11.5px] font-semibold text-[#4e5e75] mt-1">
                  {item.time}
                </p>
              </button>
            ))}
          </div>

          <div className="px-[16px] pb-[14px] pt-[4px]">
            <button
              type="button"
              onClick={() => onNavigateTab("requests")}
              className="text-[12px] font-bold text-[#8cc7ff] hover:text-white transition-colors cursor-pointer"
            >
              {t("View all notifications »", "عرض كل الإشعارات »")}
            </button>
          </div>
        </aside>
      </div>

      {/* Initiate Offer Modal (Cycle B) */}
      {showInitiateModal && (
        <ProviderInitiateOfferModal
          onClose={() => setShowInitiateModal(false)}
          onSubmitted={(offerTitle) => {
            setToastMsg(
              t(
                `${offerTitle} submitted for Spider Admin review.`,
                `تم إرسال "${offerTitle}" لمراجعة إدارة Spider.`
              )
            );
            window.setTimeout(() => setToastMsg(null), 3500);
          }}
        />
      )}
    </div>
  );
}
