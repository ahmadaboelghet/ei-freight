/**
 * @file src/pages/dashboard/client/home/ClientHomeHero.tsx
 * @description 100% Figma-matched Client Home Hero (1131:113357):
 *              - Dark maritime photo + scrim + radial vignette + light streak
 *              - 4 interactive 3D Glassmorphic Stage Folders (Requests, Quotations, Active, History)
 *              - Primary Sky-Blue "New freight request" CTA + 3 glowing contact circles
 */

import React from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { clientHomeAsset, ClientStage } from "./clientHome.types";

interface ClientHomeHeroProps {
  counts: Record<ClientStage, number>;
  activeStageFilter: ClientStage | "all";
  onSelectStage: (stage: ClientStage) => void;
  onNewRequest: () => void;
}

interface StageFolderProps {
  stage: ClientStage;
  title: string;
  count: number;
  subtitleLine1: string;
  subtitleLine2: string;
  selected: boolean;
  onClick: () => void;
}

function StageFolderCard({
  stage,
  title,
  count,
  subtitleLine1,
  subtitleLine2,
  selected,
  onClick,
}: StageFolderProps) {
  const palette = {
    request: {
      tab: clientHomeAsset("folder-tab.svg"),
      back: "from-[#a8c4ff] to-[#8fb4ff] shadow-[0.8px_1.6px_3.2px_rgba(27,65,148,0.08),2.4px_7.9px_17.3px_rgba(27,65,148,0.15)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.06) 55%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(154,187,255,0.72) 0%, rgba(154,187,255,0.72) 100%)",
      pocketShadow: "shadow-[0px_-1.6px_7.9px_rgba(27,65,148,0.1)]",
      ring: "ring-2 ring-[#8cc7ff] ring-offset-2 ring-offset-[#0a2142]",
    },
    quotation: {
      tab: clientHomeAsset("folder-tab1.svg"),
      back: "from-[#eed38d] to-[#e9c66d] shadow-[0.8px_1.6px_3.2px_rgba(102,88,54,0.08),2.4px_7.9px_17.3px_rgba(102,88,54,0.15)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.06) 55%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(235,204,124,0.72) 0%, rgba(235,204,124,0.72) 100%)",
      pocketShadow: "shadow-[0px_-1.6px_7.9px_rgba(102,88,54,0.1)]",
      ring: "ring-2 ring-[#eed38d] ring-offset-2 ring-offset-[#0a2142]",
    },
    active: {
      tab: clientHomeAsset("folder-tab3.svg"),
      back: "from-[#a3dfb9] to-[#84d3a2] shadow-[0.8px_1.6px_3.2px_rgba(30,77,51,0.08),2.4px_7.9px_17.3px_rgba(30,77,51,0.15)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.06) 55%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(147,217,173,0.72) 0%, rgba(147,217,173,0.72) 100%)",
      pocketShadow: "shadow-[0px_-1.6px_7.9px_rgba(30,77,51,0.1)]",
      ring: "ring-2 ring-[#84d3a2] ring-offset-2 ring-offset-[#0a2142]",
    },
    history: {
      tab: clientHomeAsset("folder-tab2.svg"),
      back: "from-[#b0bbc9] to-[#9aa8ba] shadow-[0.8px_1.6px_3.2px_rgba(51,69,96,0.08),2.4px_7.9px_17.3px_rgba(51,69,96,0.15)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.06) 55%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(164,177,193,0.72) 0%, rgba(164,177,193,0.72) 100%)",
      pocketShadow: "shadow-[0px_-1.6px_7.9px_rgba(51,69,96,0.1)]",
      ring: "ring-2 ring-[#cbd5e1] ring-offset-2 ring-offset-[#0a2142]",
    },
  }[stage];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-full max-w-[212px] h-[142px] sm:h-[156px] lg:h-[170px] text-start cursor-pointer transition-transform duration-200 ease-out hover:-translate-y-1.5 focus:outline-none rounded-[18px] sm:rounded-[20px] ${
        selected ? palette.ring : ""
      }`}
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

      {/* Dynamic Peeking Papers: 0 -> empty, 1 -> 1 sheet, 2 -> 2 sheets, 3 -> 3 sheets, 4+ -> 4 sheets */}
      {(() => {
        const paperCount = Math.min(4, Math.max(0, count));
        if (paperCount === 0) return null;

        const fanLayouts: Record<
          1 | 2 | 3 | 4,
          Array<{ pos: string; hover: string }>
        > = {
          1: [
            {
              pos: "start-[42px] sm:start-[58px] top-[20px] -rotate-[3deg]",
              hover: "group-hover:-translate-y-2",
            },
          ],
          2: [
            {
              pos: "start-[22px] sm:start-[32px] top-[20px] -rotate-[6deg]",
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
              pos: "start-[68px] sm:start-[92px] top-[22px] rotate-[7deg]",
              hover: "group-hover:-translate-y-2.5",
            },
          ],
        };

        const slots = fanLayouts[paperCount as 1 | 2 | 3 | 4];

        if (stage === "request") {
          const svgs = [
            clientHomeAsset("paper-client-requests.svg"),
            clientHomeAsset("paper3.svg"),
            clientHomeAsset("paper2.svg"),
            clientHomeAsset("paper1.svg"),
          ];
          // Always show the primary request paper on top (last slot), with backing papers behind it
          const selectedSvgs = svgs.slice(0, paperCount).reverse();
          return (
            <div className="absolute inset-x-0 top-[10px] h-[106px] pointer-events-none overflow-hidden">
              {slots.map((slot, idx) => (
                <img
                  key={idx}
                  src={selectedSvgs[idx]}
                  alt=""
                  className={`absolute ${slot.pos} w-[78px] h-[96px] transition-transform duration-200 ${slot.hover}`}
                />
              ))}
            </div>
          );
        }

        const accentColor =
          stage === "quotation"
            ? "#d69e2e"
            : stage === "active"
            ? "#1fa37a"
            : "#64748b";
        const badgeGlyph =
          stage === "quotation" ? "$" : stage === "active" ? "✓" : "■";

        return (
          <div className="absolute inset-x-0 top-[10px] h-[106px] pointer-events-none overflow-hidden">
            {slots.map((slot, idx) => {
              const isFront = idx === slots.length - 1;
              return (
                <div
                  key={idx}
                  className={`absolute ${slot.pos} w-[80px] h-[98px] bg-white border border-[#e3e8ef] rounded-[8px] shadow-[0px_2.4px_7.9px_rgba(15,31,51,0.12)] p-[8px] transition-transform duration-200 ${slot.hover}`}
                >
                  <div className="flex items-center gap-[4px] mb-[6px]">
                    <span
                      className="text-[9.5px] font-extrabold leading-none"
                      style={{ color: accentColor }}
                    >
                      {badgeGlyph}
                    </span>
                    <span
                      className="h-[4px] w-[26px] rounded-full"
                      style={{ backgroundColor: accentColor }}
                    />
                  </div>
                  {stage === "quotation" && isFront ? (
                    <>
                      <div className="space-y-[4px] text-[6.3px] font-mono text-[#4a5870]">
                        <div className="flex items-center justify-between">
                          <span className="h-[3px] w-[24px] rounded-full bg-[#d9dfe8]" />
                          <span>1,250</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="h-[3px] w-[24px] rounded-full bg-[#d9dfe8]" />
                          <span>2,980</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="h-[3px] w-[24px] rounded-full bg-[#d9dfe8]" />
                          <span>1,650</span>
                        </div>
                      </div>
                      <div className="h-px bg-[#d5dce6] my-[4px]" />
                      <div className="flex items-center justify-between text-[6.5px] font-bold">
                        <span className="text-[#142033]">Total</span>
                        <span className="font-mono text-[#d69e2e]">$5,880</span>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-[5px]">
                      <div className="h-[3.5px] w-[52px] rounded-full bg-[#d9dfe8]" />
                      <div className="h-[3.5px] w-[42px] rounded-full bg-[#e4e9f0]" />
                      <div className="h-[3.5px] w-[48px] rounded-full bg-[#d9dfe8]" />
                      <div className="h-px bg-[#e3e8ef] my-[4px]" />
                      <div
                        className="h-[4px] w-[30px] rounded-full opacity-75"
                        style={{ backgroundColor: accentColor }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* Frosted Glass Front Pocket */}
      <div
        className={`absolute inset-x-[4.7px] top-[53px] sm:top-[60px] lg:top-[65.4px] bottom-[4.7px] rounded-[14px] sm:rounded-[17.3px] backdrop-blur-[5px] border border-white/75 ${palette.pocketShadow}`}
        style={{ backgroundImage: palette.pocketBg }}
      />

      {/* Folder Typography */}
      <div className="absolute inset-x-[14px] sm:inset-x-[18px] top-[62px] sm:top-[70px] lg:top-[76px] bottom-[8px] sm:bottom-[10px] flex flex-col justify-between pointer-events-none">
        <div>
          <p className="text-[12px] sm:text-[13px] lg:text-[14px] font-bold leading-[16px] lg:leading-[19px] text-[#142033]">
            {title}
          </p>
          <p className="text-[21px] sm:text-[24px] lg:text-[26px] font-extrabold leading-[26px] lg:leading-[31px] tracking-[-0.35px] text-[#142033] mt-[1px]">
            {count}
          </p>
        </div>
        <div className="text-[9.5px] sm:text-[10.5px] lg:text-[11px] font-semibold leading-[11px] lg:leading-[12.6px] text-[#2c3a50]">
          <p className="truncate">{subtitleLine1}</p>
          <p className="truncate">{subtitleLine2}</p>
        </div>
      </div>
    </button>
  );
}

export function ClientHomeHero({
  counts,
  activeStageFilter,
  onSelectStage,
  onNewRequest,
}: ClientHomeHeroProps) {
  const { t } = useLanguage();

  const folders: Array<{
    stage: ClientStage;
    title: string;
    sub1: string;
    sub2: string;
  }> = [
    {
      stage: "request",
      title: t("Requests", "الطلبات"),
      sub1: t("Submitted,", "تم إرسالها،"),
      sub2: t("in review or collecting offers", "قيد المراجعة أو جمع العروض"),
    },
    {
      stage: "quotation",
      title: t("Quotations", "عروض الأسعار"),
      sub1: t("Offers ready to", "عروض جاهزة"),
      sub2: t("compare and choose", "للمقارنة والاختيار"),
    },
    {
      stage: "active",
      title: t("Active", "الشحنات النشطة"),
      sub1: t("Offer selected ·", "تم اختيار العرض ·"),
      sub2: t("shipment in progress", "الشحنة قيد التنفيذ"),
    },
    {
      stage: "history",
      title: t("History", "السجل"),
      sub1: t("Completed,", "مكتملة،"),
      sub2: t("cancelled or expired", "ملغاة أو منتهية"),
    },
  ];

  const contactChannels = [
    {
      id: "whatsapp",
      label: t("WhatsApp", "واتساب"),
      href: "https://wa.me/201000000000",
      bg: "bg-[#1faf63] hover:bg-[#23c46f]",
      glow: "hover:shadow-[0px_0px_20px_rgba(31,175,99,0.55)]",
      icon: clientHomeAsset("icon-whatsapp.svg"),
    },
    {
      id: "call",
      label: t("Call us", "اتصل بنا"),
      href: "tel:+201000000000",
      bg: "bg-[#2563eb] hover:bg-[#3474ff]",
      glow: "hover:shadow-[0px_0px_20px_rgba(37,99,235,0.55)]",
      icon: clientHomeAsset("icon-telephone.svg"),
    },
    {
      id: "email",
      label: t("Email", "البريد"),
      href: "mailto:support@eifreight.com",
      bg: "bg-[#c98a1e] hover:bg-[#db9924]",
      glow: "hover:shadow-[0px_0px_20px_rgba(201,138,30,0.55)]",
      icon: clientHomeAsset("icon-mail.svg"),
    },
  ];

  return (
    <section className="relative w-full rounded-[24px] overflow-hidden border border-white/45 shadow-[1px_3px_3px_rgba(10,31,61,0.08),4px_16px_18px_rgba(10,31,61,0.2)] px-6 sm:px-[36px] py-[32px]">
      {/* Background Photo + Dark Scrim + Vignette + Light Streak */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none bg-[#071a34]">
        <img
          src={clientHomeAsset("photo.webp")}
          alt=""
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-[#061529]/60" />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 85% 75% at 50% 50%, rgba(5,15,33,0) 60%, rgba(5,15,33,0.38) 100%)",
          }}
        />
        <img
          src={clientHomeAsset("light-streak.svg")}
          alt=""
          className="absolute end-[20px] bottom-[8px] w-[420px] h-[120px] opacity-85 pointer-events-none"
        />
      </div>

      {/* Hero Foreground Grid */}
      <div className="relative z-10 flex flex-col xl:flex-row items-stretch gap-8 xl:gap-[40px]">
        {/* Left: Heading + 4 Interactive 3D Folders */}
        <div className="flex-1 min-w-0 flex flex-col gap-[28px]">
          <div className="flex flex-col gap-[8px] text-white">
            <h1 className="text-[32px] sm:text-[40px] font-extrabold leading-[1.2] sm:leading-[48px] tracking-[-0.8px]">
              {t("New freight quotation", "طلب عرض سعر شحن جديد")}
            </h1>
            <p className="text-[15px] sm:text-[16px] font-medium leading-[24px] text-white/90">
              {t(
                "Request a reviewed freight price in a few clear steps.",
                "اطلب عرض سعر شحن مراجَع في خطوات واضحة وبسيطة."
              )}
            </p>
          </div>

          {/* 4 Stage Folders */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 justify-items-center xl:justify-items-start">
            {folders.map((f) => (
              <StageFolderCard
                key={f.stage}
                stage={f.stage}
                title={f.title}
                count={counts[f.stage]}
                subtitleLine1={f.sub1}
                subtitleLine2={f.sub2}
                selected={activeStageFilter === f.stage}
                onClick={() => onSelectStage(f.stage)}
              />
            ))}
          </div>
        </div>

        {/* Right: Primary New Freight Request CTA + Direct Contact Channels */}
        <div className="xl:w-[392px] shrink-0 xl:border-s xl:border-[#5ea4ea]/30 xl:ps-[40px] py-[8px] flex flex-col items-center justify-center gap-[22px]">
          <button
            type="button"
            onClick={onNewRequest}
            className="w-full h-[60px] px-[16px] rounded-[12px] bg-[#8cc7ff] hover:bg-[#a6d4ff] active:scale-[0.985] shadow-[0px_2px_3px_rgba(5,15,38,0.2),0px_0px_24px_rgba(140,199,255,0.28)] flex items-center justify-center gap-[10px] transition-all duration-200 cursor-pointer"
          >
            <span className="w-[28px] h-[28px] rounded-[14px] bg-[#0e3366] flex items-center justify-center shrink-0">
              <img
                src={clientHomeAsset("icon-plus.svg")}
                alt=""
                width={16}
                height={16}
                className="w-[16px] h-[16px]"
              />
            </span>
            <span className="text-[18px] font-bold text-[#061426] whitespace-nowrap">
              {t("New freight request", "طلب شحن جديد")}
            </span>
          </button>

          {/* Contact Divider */}
          <div className="w-full flex items-center gap-[14px]">
            <div className="flex-1 h-px bg-white/35" />
            <span className="text-[15px] font-semibold text-white/92 whitespace-nowrap">
              {t("Or contact us directly", "أو تواصل معنا مباشرة")}
            </span>
            <div className="flex-1 h-px bg-white/35" />
          </div>

          {/* Contact Channels: White Pills on Mobile (390px, Figma 1160:59200), Glowing Circles on md+ */}
          <div className="md:hidden w-full flex flex-col gap-[8px]">
            <div className="grid grid-cols-2 gap-[8px] w-full">
              {contactChannels.slice(0, 2).map((ch) => (
                <a
                  key={ch.id}
                  href={ch.href}
                  target={ch.id === "whatsapp" ? "_blank" : undefined}
                  rel={ch.id === "whatsapp" ? "noreferrer" : undefined}
                  className="h-[48px] px-[12px] rounded-full bg-white border border-[#d0d9e6] flex items-center justify-center gap-[10px] shadow-sm active:scale-95 transition-transform"
                >
                  <span
                    className={`w-[32px] h-[32px] rounded-full ${ch.bg} flex items-center justify-center shrink-0`}
                  >
                    <img src={ch.icon} alt="" width={18} height={18} className="w-[18px] h-[18px]" />
                  </span>
                  <span className="text-[14px] font-bold text-[#061426] whitespace-nowrap">
                    {ch.label}
                  </span>
                </a>
              ))}
            </div>
            {contactChannels[2] && (
              <a
                href={contactChannels[2].href}
                className="h-[48px] w-full px-[16px] rounded-full bg-white border border-[#d0d9e6] flex items-center justify-center gap-[10px] shadow-sm active:scale-95 transition-transform"
              >
                <span
                  className={`w-[32px] h-[32px] rounded-full ${contactChannels[2].bg} flex items-center justify-center shrink-0`}
                >
                  <img
                    src={contactChannels[2].icon}
                    alt=""
                    width={18}
                    height={18}
                    className="w-[18px] h-[18px]"
                  />
                </span>
                <span className="text-[14px] font-bold text-[#061426] whitespace-nowrap">
                  {contactChannels[2].label}
                </span>
              </a>
            )}
          </div>

          <div className="hidden md:flex w-full items-start justify-between px-[10px] max-w-[340px]">
            {contactChannels.map((ch) => (
              <a
                key={ch.id}
                href={ch.href}
                target={ch.id === "whatsapp" ? "_blank" : undefined}
                rel={ch.id === "whatsapp" ? "noreferrer" : undefined}
                className="group flex flex-col items-center gap-[10px]"
              >
                <span
                  className={`w-[60px] h-[60px] rounded-[30px] ${ch.bg} ${ch.glow} shadow-[0px_2px_6px_rgba(5,15,38,0.2)] flex items-center justify-center transition-all duration-200 group-hover:scale-105`}
                >
                  <img
                    src={ch.icon}
                    alt=""
                    width={28}
                    height={28}
                    className="w-[28px] h-[28px]"
                  />
                </span>
                <span className="text-[15px] font-bold text-white whitespace-nowrap">
                  {ch.label}
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
