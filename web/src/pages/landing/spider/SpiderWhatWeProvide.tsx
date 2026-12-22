/**
 * @file src/pages/landing/spider/SpiderWhatWeProvide.tsx
 * @description 100% Pixel-Matched "What We Provide" section (Figma 2050:115929 EN / 2050:116370 AR).
 *              Uses a responsive 3-column CSS Grid (Clients | Center Phone & 3D Stage | Providers)
 *              over the exact Figma split SVG backgrounds, halo rings, and connection paths,
 *              guaranteeing ZERO text/illustration overlap at 1280px, 1366px, 1440px, and 1920px in EN & AR.
 */

import React, { useEffect, useRef, useState } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";

const asset = (name: string) => `${import.meta.env.BASE_URL}spider/${name}`;

export const SpiderWhatWeProvide = React.memo(function SpiderWhatWeProvide() {
  const { t, isArabic } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const [isInView, setIsInView] = useState(false);

  // Only run infinite float/halo GPU animations when section is actually visible
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => setIsInView(entries[0]?.isIntersecting ?? false),
      { threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const clientFeatures = [
    {
      icon: "wwp-request-edit.svg",
      titleEn: "One Request, Multiple Options",
      titleAr: "طلب واحد، خيارات متعددة",
      descEn:
        "The first and widest network of service providers that fit your request.",
      descAr: "أول وأوسع شبكة مقدمي خدمات مناسبين لطلبك",
    },
    {
      icon: "wwp-layers.svg",
      titleEn: "Reviewed Quotations",
      titleAr: "عروض أسعار مُراجعة",
      descEn:
        "Human review tailored to your request and your shipment history.",
      descAr: "مراجعة بشرية بما يناسب طلبك وتاريخ طلباتك السابقة",
    },
    {
      icon: "wwp-telephone.svg",
      titleEn: "Less Chasing",
      titleAr: "متابعات أقل",
      descEn: "No more endless calls, emails, or manual follow-ups.",
      descAr:
        "وفّر وقت المكالمات والمتابعات واعرف آخر مستجدات شحنتك بضغطة واحدة.",
    },
    {
      icon: "wwp-chart.svg",
      titleEn: "Clearer Decisions",
      titleAr: "قرارات أكثر وضوحًا",
      descEn: "Compare price, transit time, route, and service in one place.",
      descAr: "قارن الأسعار ومدد الشحن والمسارات والخدمات في مكان واحد.",
    },
  ];

  const providerFeatures = [
    {
      icon: "wwp-search.svg",
      titleEn: "Relevant RFQs",
      titleAr: "طلبات شحن مناسبة",
      descEn:
        "Receive freight opportunities that match your services and capabilities.",
      descAr: "استقبل طلبات الشحن التي تتوافق مع خدماتك وإمكانياتك.",
    },
    {
      icon: "wwp-globe.svg",
      titleEn: "New Business Reach",
      titleAr: "الوصول إلى أسواق جديدة",
      descEn:
        "Get access to new clients and markets you may not reach directly.",
      descAr: "تواصل مع عملاء وأسواق جديدة قد يصعب الوصول إليها مباشرةً.",
    },
    {
      icon: "wwp-quotation.svg",
      titleEn: "Structured Quoting",
      titleAr: "تقديم عروض منظم",
      descEn:
        "Submit your offers easily with a clear and professional process.",
      descAr: "قدّم عروض أسعارك بسهولة من خلال آلية واضحة واحترافية.",
    },
    {
      icon: "wwp-approved.svg",
      titleEn: "More Chances to Win",
      titleAr: "فرص أكبر للفوز بالأعمال",
      descEn:
        "Compete for real business opportunities in a fair and organized way.",
      descAr: "نافس على فرص أعمال حقيقية بطريقة عادلة ومنظمة.",
    },
  ];

  return (
    <section
      ref={sectionRef}
      id="what-we-provide"
      className="relative w-full overflow-hidden bg-[#0a2550]"
    >
      {/* ── DESKTOP 3-COLUMN EXACT FIGMA COMPOSITION (min-h 880px) ── */}
      <div className="hidden lg:block relative w-full min-h-[880px]">
        {/* Split Exact SVG Backgrounds (Client Start half / Provider End half) */}
        <div
          className={`absolute inset-y-0 ${
            isArabic ? "left-1/2 right-0" : "left-0 right-1/2"
          }`}
        >
          <img
            src={asset("wwp-client-bg.svg")}
            alt=""
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
        </div>
        <div
          className={`absolute inset-y-0 ${
            isArabic ? "left-0 right-1/2" : "left-1/2 right-0"
          }`}
        >
          <img
            src={asset("wwp-provider-bg.svg")}
            alt=""
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
        </div>

        {/* Hero Transition Top Gradient */}
        <div className="absolute top-0 inset-x-0 h-[120px] bg-gradient-to-b from-[rgba(11,42,87,0.22)] to-transparent pointer-events-none" />

        {/* Concentric Halo + Rings + Connection Paths SVG centered behind the grid */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={asset("wwp-phone-halo.svg")}
            alt=""
            loading="lazy"
            decoding="async"
            className={`${isInView ? "spider-halo-pulse" : ""} absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px]`}
          />
          <img
            src={asset("wwp-halo-ring.svg")}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[330px] h-[330px]"
          />
          <img
            src={asset("wwp-halo-ring1.svg")}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[430px] h-[430px]"
          />
          <img
            src={asset("wwp-connection-paths.svg")}
            alt=""
            loading="lazy"
            decoding="async"
            className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1440px] h-[920px] max-w-none ${
              isArabic ? "-scale-x-100" : ""
            }`}
          />
        </div>

        {/* ── SPLIT-COLOR CENTERED TWO-STAGE REVEAL HEADER (50% vertical seam via bg-clip-text) ── */}
        <div className="spider-heading-reveal relative z-20 pt-[56px] pb-[10px] w-full flex flex-col items-center">
          <div className="w-full flex flex-col gap-[12px] select-none items-center">
            <h2
              className={`spider-heading-stage1 w-full text-center font-extrabold leading-[1.2] tracking-[-0.02em] bg-clip-text text-transparent ${
                isArabic ? "text-[42px] xl:text-[46px]" : "text-[44px] xl:text-[52px]"
              }`}
              style={{
                backgroundImage: isArabic
                  ? "linear-gradient(90deg, #ffffff 0%, #ffffff 50%, #071b3a 50%, #071b3a 100%)"
                  : "linear-gradient(90deg, #071b3a 0%, #071b3a 50%, #ffffff 50%, #ffffff 100%)",
              }}
            >
              {t("What We Provide", "ماذا نقدم؟")}
            </h2>
            <p
              className="spider-heading-stage2 w-full text-center text-[17px] xl:text-[19px] font-medium leading-[1.45] bg-clip-text text-transparent"
              style={{
                backgroundImage: isArabic
                  ? "linear-gradient(90deg, rgba(255,255,255,0.78) 0%, rgba(255,255,255,0.78) 50%, #33445c 50%, #33445c 100%)"
                  : "linear-gradient(90deg, #33445c 0%, #33445c 50%, rgba(255,255,255,0.78) 50%, rgba(255,255,255,0.78) 100%)",
              }}
            >
              {t(
                "One platform creating value for both sides of freight.",
                "منصة واحدة تقدم قيمة حقيقية لطرفي منظومة الشحن."
              )}
            </p>
          </div>

          {/* Centered Blue Accent Bar (Stage 2) */}
          <div className="spider-heading-stage2 mt-[14px] w-[72px] h-[4px] rounded-[2px] bg-gradient-to-r from-[#2f7bc6] to-[#2f6bff]" />
        </div>

        {/* 3-Column Non-Overlapping Grid inside max-w-[1440px] */}
        <div className="relative z-10 max-w-[1440px] mx-auto px-7 xl:px-[64px] pt-[36px] pb-[96px] grid grid-cols-[275px_1fr_275px] xl:grid-cols-[310px_1fr_310px] items-center gap-4 min-h-[720px]">
          {/* ── COLUMN 1: FOR OUR CLIENTS ── */}
          <div className="spider-reveal relative z-20 flex flex-col gap-[36px]">
            <div className="flex flex-col gap-[8px] xl:min-h-[134px]">
              <h3 className="text-[28px] xl:text-[30px] font-extrabold leading-[1.25] text-[#061426]">
                {t("For Our Clients", "لعملائنا الأعزاء")}
              </h3>
              <p className="text-[15px] xl:text-[16px] font-medium leading-[1.5] text-[#33445c]">
                {t(
                  "Everything you need to plan, compare, and manage your shipments in one place.",
                  "كل ما تحتاجه لتخطيط شحناتك ومقارنتها وإدارتها في مكان واحد."
                )}
              </p>
            </div>

            <div className="flex flex-col gap-[26px]">
              {clientFeatures.map((item, idx) => (
                <div
                  key={idx}
                  className="spider-card-hover flex items-start gap-[14px] p-2 -mx-2 rounded-2xl hover:bg-white/60"
                >
                  <div className="w-[52px] h-[52px] rounded-[15px] bg-white/[0.86] border border-white shadow-[0_8px_20px_rgba(29,79,168,0.14)] flex items-center justify-center shrink-0">
                    <img
                      src={asset(item.icon)}
                      alt=""
                      className="w-[24px] h-[24px]"
                    />
                  </div>
                  <div>
                    <h4 className="text-[17px] font-bold text-[#061426] leading-[1.35]">
                      {isArabic ? item.titleAr : item.titleEn}
                    </h4>
                    <p className="text-[14px] font-medium text-[#33445c] leading-[1.5] mt-1">
                      {isArabic ? item.descAr : item.descEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── COLUMN 2: CENTER PHONE + 3D ILLUSTRATIONS + FLOATING CARDS ── */}
          <div className="relative h-[580px] flex items-center justify-center pointer-events-none">
            {/* Client 3D Illustration (Start-Top) */}
            <img
              src={asset("wwp-client-illus.webp")}
              alt=""
              loading="lazy"
              decoding="async"
              style={{
                left: isArabic ? "calc(50% + 194px)" : "calc(50% - 194px)",
              }}
              className={`-translate-x-1/2 absolute top-[30px] w-[156px] xl:w-[192px] h-[146px] xl:h-[176px] object-contain ${
                isArabic ? "-scale-x-100" : ""
              }`}
            />

            {/* Floating "Freight Request" Card — Exact Figma 4deg tilt, 3 green-check rows, blue send circle */}
            <div
              style={{
                left: isArabic ? "calc(50% + 194px)" : "calc(50% - 194px)",
              }}
              className="-translate-x-1/2 absolute top-[218px]"
            >
              <div
                className={`${isInView ? "spider-float-a" : ""} ${
                  isArabic ? "-rotate-[4deg]" : "rotate-[4deg]"
                } bg-white/[0.94] backdrop-blur-[8px] border border-white rounded-[14px] p-[12px] w-[140px] shadow-[0px_14px_30px_0px_rgba(6,32,74,0.22)] flex flex-col gap-[8px]`}
              >
                <div className="flex items-center gap-[7px]">
                  <div className="w-[22px] h-[22px] rounded-[7px] bg-[#2f6bff] flex items-center justify-center shrink-0">
                    <img
                      src={asset("wwp-documents.svg")}
                      alt=""
                      className="w-[13px] h-[13px]"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-[#061426] leading-none whitespace-nowrap">
                    {t("Freight Request", "طلب شحن")}
                  </span>
                </div>

                {/* 3 Checkmark Progress Rows */}
                <div className="flex flex-col gap-[7px] pt-0.5">
                  <div className="flex items-center gap-[6px]">
                    <img
                      src={asset("wwp-check1.svg")}
                      alt=""
                      className="w-[11px] h-[11px] shrink-0"
                    />
                    <div className="h-[5px] w-[70px] rounded-[3px] bg-[rgba(201,211,225,0.85)]" />
                  </div>
                  <div className="flex items-center gap-[6px]">
                    <img
                      src={asset("wwp-check1.svg")}
                      alt=""
                      className="w-[11px] h-[11px] shrink-0"
                    />
                    <div className="h-[5px] w-[54px] rounded-[3px] bg-[rgba(201,211,225,0.85)]" />
                  </div>
                  <div className="flex items-center gap-[6px]">
                    <img
                      src={asset("wwp-check1.svg")}
                      alt=""
                      className="w-[11px] h-[11px] shrink-0"
                    />
                    <div className="h-[5px] w-[62px] rounded-[3px] bg-[rgba(201,211,225,0.85)]" />
                  </div>
                </div>

                {/* Footer: Blue Send Circle with arrowUpRight (rotated -90deg in AR per 2050:116517) */}
                <div className="flex justify-end pt-1">
                  <div className="w-[22px] h-[22px] rounded-full bg-[#2f6bff] shadow-[0px_4px_10px_0px_rgba(47,107,255,0.35)] flex items-center justify-center">
                    <img
                      src={asset("wwp-arrow-up-right.svg")}
                      alt=""
                      className={`w-[12px] h-[12px] ${
                        isArabic ? "-rotate-90" : ""
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Cargo Container 3D Illustration (Start-Bottom) */}
            <img
              src={asset("wwp-cargo-illus.webp")}
              alt=""
              loading="lazy"
              decoding="async"
              style={{
                left: isArabic ? "calc(50% + 190px)" : "calc(50% - 190px)",
              }}
              className={`-translate-x-1/2 absolute bottom-[18px] w-[148px] xl:w-[172px] h-[116px] xl:h-[132px] object-contain ${
                isArabic ? "-scale-x-100" : ""
              }`}
            />

            {/* Floating "RFQ Opportunity" 3-Layer Stacked Card (End-Top) */}
            <div
              style={{
                left: isArabic ? "calc(50% - 192px)" : "calc(50% + 192px)",
              }}
              className="-translate-x-1/2 absolute top-[54px] w-[144px] h-[112px]"
            >
              {/* Back Ghost Layer 2 */}
              <div
                className={`absolute inset-0 rounded-[14px] bg-white/[0.17] border border-white/[0.35] ${
                  isArabic
                    ? "-translate-x-[14px] -translate-y-[12px]"
                    : "translate-x-[14px] -translate-y-[12px]"
                }`}
              />
              {/* Middle Ghost Layer 1 */}
              <div
                className={`absolute inset-0 rounded-[14px] bg-white/[0.30] border border-white/[0.60] ${
                  isArabic
                    ? "-translate-x-[7px] -translate-y-[6px]"
                    : "translate-x-[7px] -translate-y-[6px]"
                }`}
              />
              {/* Front Glass Card */}
              <div className={`${isInView ? "spider-float-b" : ""} relative w-full h-full bg-white/[0.94] backdrop-blur-[8px] border border-white rounded-[14px] p-[12px] shadow-[0px_14px_30px_0px_rgba(6,32,74,0.22)] flex flex-col justify-between`}>
                <div className="flex items-center gap-[7px]">
                  <div className="w-[22px] h-[22px] rounded-[7px] bg-[#0e4f8f] flex items-center justify-center shrink-0">
                    <img
                      src={asset("wwp-offer1.svg")}
                      alt=""
                      className="w-[13px] h-[13px]"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-[#061426] leading-none whitespace-nowrap">
                    {t("RFQ Opportunity", "فرصة طلب سعر")}
                  </span>
                </div>

                <div className="flex flex-col gap-[6px]">
                  <div className="h-[5px] w-[78px] rounded-[3px] bg-[rgba(201,211,225,0.85)]" />
                  <div className="h-[5px] w-[58px] rounded-[3px] bg-[rgba(201,211,225,0.85)]" />
                </div>

                {/* Footer: Green Matched Check Circle */}
                <div className="flex justify-end">
                  <div className="w-[22px] h-[22px] rounded-full bg-[#1fa37a] shadow-[0px_4px_10px_0px_rgba(31,163,122,0.35)] flex items-center justify-center">
                    <img
                      src={asset("wwp-check.svg")}
                      alt=""
                      className="w-[12px] h-[12px]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Provider 3D Illustration (End-Middle) */}
            <img
              src={asset("wwp-provider-illus.webp")}
              alt=""
              loading="lazy"
              decoding="async"
              style={{
                left: isArabic ? "calc(50% - 196px)" : "calc(50% + 196px)",
              }}
              className={`-translate-x-1/2 absolute top-[210px] w-[172px] xl:w-[210px] h-[146px] xl:h-[172px] object-contain ${
                isArabic ? "-scale-x-100" : ""
              }`}
            />

            {/* EXACT FIGMA 232×476 MOBILE MOCKUP */}
            <div
              className="relative z-10 w-[224px] xl:w-[232px] h-[460px] xl:h-[476px] rounded-[40px] border-[1.5px] border-[rgba(191,214,255,0.55)] overflow-hidden shadow-[0px_0px_48px_0px_rgba(91,155,255,0.28),0px_34px_64px_0px_rgba(3,16,38,0.42)]"
              style={{
                backgroundImage:
                  "linear-gradient(115.98deg, rgb(27, 47, 82) 0%, rgb(10, 23, 48) 71.43%)",
              }}
            >
              <div className="absolute inset-[5.5px] rounded-[33px] bg-[#f2f5fa] overflow-hidden">
                {/* App Header */}
                <div className="absolute inset-x-0 top-0 h-[184px] bg-gradient-to-b from-[#11305e] to-[#0a1f40]">
                  <span className="absolute left-[22px] top-[14px] text-[10px] font-bold text-white leading-none">
                    9:41
                  </span>
                  <div className="absolute left-1/2 -translate-x-1/2 top-[9px] w-[64px] h-[18px] rounded-[9px] bg-[#03070f]" />
                  <div className="absolute right-[42px] top-[18px] w-[3px] h-[4px] rounded-[1px] bg-white" />
                  <div className="absolute right-[37px] top-[16px] w-[3px] h-[6px] rounded-[1px] bg-white" />
                  <div className="absolute right-[32px] top-[14px] w-[3px] h-[8px] rounded-[1px] bg-white" />
                  <div className="absolute right-[12px] top-[14px] w-[16px] h-[8px] rounded-[2.5px] bg-white" />

                  <div className="absolute left-1/2 -translate-x-1/2 top-[74px] flex items-center gap-[11px]">
                    <img
                      src={asset("logo-mark.svg")}
                      alt="Spider"
                      className="w-[32px] h-[32px]"
                    />
                    <span className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-semibold text-[18.45px] text-white">
                      Spider
                    </span>
                  </div>
                </div>

                {/* Rounded-top App Body */}
                <div className="absolute inset-x-0 top-[162px] bottom-0 rounded-t-[22px] bg-[#f2f5fa] flex flex-col justify-between overflow-hidden">
                  <div className="px-[12px] pt-[20px] space-y-[10px]">
                    <div className="bg-white border border-[#e3e9f1] h-[50px] rounded-[14px] px-[12px] shadow-[0px_4px_12px_rgba(11,42,85,0.08)] flex items-center gap-[8px]">
                      <div className="w-[30px] h-[30px] rounded-[9px] bg-[rgba(47,107,255,0.12)] flex items-center justify-center shrink-0">
                        <img
                          src={asset("wwp-container.svg")}
                          alt=""
                          className="w-[17px] h-[17px]"
                        />
                      </div>
                      <span className="flex-1 text-[11.5px] font-bold text-[#061426] leading-tight">
                        {t("Freight Request", "طلب شحن")}
                      </span>
                      <img
                        src={asset("wwp-chevron.svg")}
                        alt=""
                        className={`w-[14px] h-[14px] ${
                          isArabic ? "rotate-180" : ""
                        }`}
                      />
                    </div>

                    <div className="bg-white border border-[#e3e9f1] h-[50px] rounded-[14px] px-[12px] shadow-[0px_4px_12px_rgba(11,42,85,0.08)] flex items-center gap-[8px]">
                      <div className="w-[30px] h-[30px] rounded-[9px] bg-[rgba(14,79,143,0.12)] flex items-center justify-center shrink-0">
                        <img
                          src={asset("wwp-offer.svg")}
                          alt=""
                          className="w-[17px] h-[17px]"
                        />
                      </div>
                      <span className="flex-1 text-[11.5px] font-bold text-[#061426] leading-tight">
                        {t("RFQ Opportunity", "فرصة طلب سعر")}
                      </span>
                      <img
                        src={asset("wwp-chevron.svg")}
                        alt=""
                        className={`w-[14px] h-[14px] ${
                          isArabic ? "rotate-180" : ""
                        }`}
                      />
                    </div>

                    {/* Activity Placeholder Card (exact Figma 2050:116035) */}
                    <div className="bg-white/70 border border-[#e3e9f1] h-[58px] rounded-[14px] px-[13px] py-[13px] flex flex-col justify-between">
                      <div className="h-[7px] w-[96px] rounded-[3px] bg-[rgba(201,211,225,0.9)]" />
                      <div className="h-[5px] w-[140px] rounded-[3px] bg-[rgba(201,211,225,0.6)]" />
                      <div className="h-[5px] w-[110px] rounded-[3px] bg-[rgba(201,211,225,0.6)]" />
                    </div>
                  </div>

                  {/* Bottom Tab Bar + iOS Home Indicator */}
                  <div className="bg-white border-t border-[#e3e9f1] pt-[12px] pb-[8px] px-7 flex flex-col items-center gap-[10px]">
                    <div className="w-full flex items-center justify-between">
                      <img
                        src={asset("wwp-tab0.svg")}
                        alt=""
                        className="w-[20px] h-[20px]"
                      />
                      <img
                        src={asset("wwp-tab1.svg")}
                        alt=""
                        className="w-[20px] h-[20px]"
                      />
                      <img
                        src={asset("wwp-tab2.svg")}
                        alt=""
                        className="w-[20px] h-[20px]"
                      />
                    </div>
                    <div className="w-[72px] h-[4px] rounded-[2px] bg-[rgba(11,20,36,0.85)]" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── COLUMN 3: FOR PROFESSIONAL SERVICE PROVIDERS ── */}
          <div className="spider-reveal relative z-20 flex flex-col gap-[36px]">
            <div className="flex flex-col gap-[8px] xl:min-h-[134px]">
              <h3 className="text-[28px] xl:text-[30px] font-extrabold leading-[1.25] text-white">
                {t(
                  "For Professional Service Providers",
                  "لمقدمي الخدمات المحترفين"
                )}
              </h3>
              <p className="text-[15px] xl:text-[16px] font-medium leading-[1.5] text-white/[0.78]">
                {t(
                  "Relevant opportunities, and greater potential to win new business.",
                  "فرص مناسبة، وإمكانيات أكبر للفوز بأعمال جديدة."
                )}
              </p>
            </div>

            <div className="flex flex-col gap-[26px]">
              {providerFeatures.map((item, idx) => (
                <div
                  key={idx}
                  className="spider-card-hover flex items-start gap-[14px] p-2 -mx-2 rounded-2xl hover:bg-white/[0.06]"
                >
                  <div className="w-[52px] h-[52px] rounded-[15px] bg-white/[0.07] border border-white/[0.16] backdrop-blur-[6px] flex items-center justify-center shrink-0">
                    <img
                      src={asset(item.icon)}
                      alt=""
                      className="w-[24px] h-[24px]"
                    />
                  </div>
                  <div>
                    <h4 className="text-[17px] font-bold text-white leading-[1.35]">
                      {isArabic ? item.titleAr : item.titleEn}
                    </h4>
                    <p className="text-[14px] font-medium text-white/75 leading-[1.5] mt-1">
                      {isArabic ? item.descAr : item.descEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── MOBILE / TABLET STACKED FALLBACK (< lg) ── */}
      <div className="lg:hidden grid grid-cols-1">
        <div className="spider-heading-reveal bg-[#eef5fd] pt-12 pb-6 px-6 text-center">
          <h2 className="spider-heading-stage1 text-[34px] font-extrabold text-[#071b3a]">
            {t("What We Provide", "ماذا نقدم؟")}
          </h2>
          <p className="spider-heading-stage2 mt-2 text-[15px] font-medium text-[#33445c]">
            {t(
              "One platform creating value for both sides of freight.",
              "منصة واحدة تقدم قيمة حقيقية لطرفي منظومة الشحن."
            )}
          </p>
          <div className="spider-heading-stage2 mt-3 mx-auto w-[72px] h-[4px] rounded-[2px] bg-gradient-to-r from-[#2f7bc6] to-[#2f6bff]" />
        </div>
        <div
          className="py-12 px-6 sm:px-10"
          style={{
            background: "linear-gradient(155deg, #eef5fd 0%, #d2e6fb 100%)",
          }}
        >
          <h2 className="text-[28px] font-extrabold text-[#061426]">
            {t("For Our Clients", "لعملائنا")}
          </h2>
          <p className="mt-1.5 text-[14px] text-[#2a3b55] font-medium">
            {t(
              "One request. Better freight decisions.",
              "طلب واحد، وقرارات شحن أفضل."
            )}
          </p>
          <div className="mt-7 space-y-4">
            {clientFeatures.map((item, idx) => (
              <div key={idx} className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/90 border border-[#c8dffc] flex items-center justify-center shrink-0">
                  <img
                    src={asset(item.icon)}
                    alt=""
                    className="w-[18px] h-[18px]"
                  />
                </div>
                <div>
                  <h3 className="text-[14px] font-bold text-[#061426]">
                    {isArabic ? item.titleAr : item.titleEn}
                  </h3>
                  <p className="text-[13px] text-[#3b4e68] mt-0.5">
                    {isArabic ? item.descAr : item.descEn}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          className="py-16 px-6 sm:px-10"
          style={{
            background: "linear-gradient(160deg, #0b2349 0%, #041026 100%)",
          }}
        >
          <h2 className="text-[28px] font-extrabold text-white">
            {t(
              "For Professional Service Providers",
              "لمقدمي الخدمات المحترفين"
            )}
          </h2>
          <p className="mt-1.5 text-[14px] text-white/75 font-medium">
            {t(
              "Qualified opportunities. More chances to win.",
              "فرص مناسبة، وإمكانيات أكبر للفوز بأعمال جديدة."
            )}
          </p>
          <div className="mt-7 space-y-4">
            {providerFeatures.map((item, idx) => (
              <div key={idx} className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/[0.09] border border-white/[0.16] flex items-center justify-center shrink-0">
                  <img
                    src={asset(item.icon)}
                    alt=""
                    className="w-[18px] h-[18px]"
                  />
                </div>
                <div>
                  <h3 className="text-[14px] font-bold text-white">
                    {isArabic ? item.titleAr : item.titleEn}
                  </h3>
                  <p className="text-[13px] text-[#9cb2cf] mt-0.5">
                    {isArabic ? item.descAr : item.descEn}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});
