/**
 * @file src/pages/landing/spider/SpiderWhyAndHow.tsx
 * @description 100% Pixel-Matched "Why the platform" Bento Grid (2050:116084 / 2050:116525)
 *              & "How it works" 5-Card Coverflow Carousel (2050:116077 / 2050:116518).
 */

import React, { useState, useEffect, useRef } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";

const asset = (name: string) => `${import.meta.env.BASE_URL}spider/${name}`;

interface SpiderWhyAndHowProps {
  onOpenSignIn: () => void;
  isModalOpen?: boolean;
}

export const SpiderWhyAndHow = React.memo(function SpiderWhyAndHow({
  onOpenSignIn,
  isModalOpen = false,
}: SpiderWhyAndHowProps) {
  const { t, isArabic } = useLanguage();
  const [activeStep, setActiveStep] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const howItWorksRef = useRef<HTMLElement>(null);

  // Only run the 2.8s coverflow auto-scroll when #how-it-works is actually visible in the viewport
  useEffect(() => {
    const el = howItWorksRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => setIsInView(entries[0]?.isIntersecting ?? false),
      { threshold: 0.1 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Continuous smooth auto-scroll every 4s (exact Figma 4 s spec; paused when hidden/hovered/modal open/reduced-motion)
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !isInView || isPaused || isModalOpen) return;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 5);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isInView, isPaused, isModalOpen]);

  const steps = [
    {
      num: "01",
      photo: "hiw-card1.webp",
      icon: "hiw-request.svg",
      titleEn: "Send your request",
      titleAr: "أرسل طلبك",
      captionEn: "Route, cargo and Incoterm in one form, by sea, air or road.",
      captionAr:
        "المسار والشحنة وشرط التسليم (Incoterm) في نموذج واحد، بحرًا أو جوًا أو برًا.",
    },
    {
      num: "02",
      photo: "hiw-card2.webp",
      icon: "hiw-matching.svg",
      titleEn: "We match providers",
      titleAr: "نربطك بمقدمي الخدمة",
      captionEn:
        "Our operations team routes your RFQ to verified providers fitted to your corridor.",
      captionAr:
        "نوجّه طلبك إلى مقدمي الخدمة المطابقين للمسار والنمط دون مشاركة هويتك.",
    },
    {
      num: "03",
      photo: "hiw-card3.webp",
      icon: "hiw-quotation.svg",
      titleEn: "Compare reviewed offers",
      titleAr: "قارن العروض المُراجعة",
      captionEn:
        "Every quotation is checked for completeness and presented side by side.",
      captionAr:
        "نراجع كل عرض مقابل طلبك قبل أن يصلك، في صفحة مقارنة واضحة.",
    },
    {
      num: "04",
      photo: "hiw-card4.webp",
      icon: "hiw-approved.svg",
      titleEn: "Choose the best offer",
      titleAr: "اختر العرض الأنسب",
      captionEn:
        "Award the quotation that best balances price, transit time and free time.",
      captionAr:
        "اختر العرض المناسب من حيث السعر والمدة والشروط بضغطة واحدة.",
    },
    {
      num: "05",
      photo: "hiw-card5.webp",
      icon: "hiw-transit.svg",
      titleEn: "We coordinate, you track",
      titleAr: "ننسّق الشحنة، وأنت تتابع",
      captionEn:
        "Follow shipment execution, milestones and documents from pickup to delivery.",
      captionAr:
        "يتابع فريقنا التنفيذ وتظهر لك التحديثات والحالة في مكان واحد.",
    },
  ];

  const handlePrev = () =>
    setActiveStep((prev) => (prev - 1 + steps.length) % steps.length);
  const handleNext = () =>
    setActiveStep((prev) => (prev + 1) % steps.length);

  const getOffset = (index: number) => {
    let diff = index - activeStep;
    if (diff > 2) diff -= steps.length;
    if (diff < -2) diff += steps.length;
    return diff;
  };

  return (
    <>
      {/* ════════════════════════════════════════════════════════
          SECTION 3: WHY THE PLATFORM (EXACT FIGMA BENTO GRID)
         ════════════════════════════════════════════════════════ */}
      <section
        id="why-platform"
        className="w-full bg-gradient-to-b from-[#f4f7fb] to-[#e6edf7] py-[96px] px-5 sm:px-10 lg:px-[96px]"
      >
        <div className="max-w-[1248px] mx-auto flex flex-col gap-[24px]">
          {/* Section Header — Two-Stage Staggered Reveal (52px ExtraBold + 26px Bold + Burgundy Disclaimer) */}
          <div className="spider-heading-reveal flex flex-col gap-[14px] pb-[12px]">
            <h2 className="spider-heading-stage1 text-[36px] md:text-[52px] font-extrabold text-[#061426] leading-[1.2] tracking-[-0.015em]">
              {t("Why the platform", "لماذا المنصة")}
            </h2>
            <p className="spider-heading-stage2 text-[22px] md:text-[26px] font-bold text-[#33445c] leading-[1.35] max-w-[820px]">
              {t(
                "Built for cost-effective, strong and clear freight decisions",
                "مصممة لقرارات شحن اقتصادية وقوية وواضحة"
              )}
            </p>
            <p
              className={`spider-heading-stage2 font-medium text-[#8a1c2b] ${
                isArabic
                  ? "text-[14px] leading-[1.5] max-w-[968px]"
                  : "text-[12px] leading-[1.4] max-w-[1239px]"
              }`}
            >
              {isArabic
                ? "«تعمل Spider كمنصة وساطة مستقلة، وليست شركة شحن ولا تقوم بتنفيذ عمليات الشحن بنفسها. يتمثل دورها في ربط العملاء بشبكة واسعة من مقدمي خدمات الشحن الدولي، لتمكينهم من الوصول إلى خيارات متعددة وعروض تنافسية تجمع بين أفضل الأسعار وجودة الخدمة، مع إتاحة فرص أعمال جديدة لمقدمي خدمات الشحن الدولي.»"
                : "“Spider operates as an independent intermediary platform, not a shipping company, and does not carry out shipping operations itself. Its role is to connect customers with a broad network of international freight service providers, enabling them to access multiple options and competitive offers that combine the best prices with quality service, while creating new business opportunities for international freight service providers.”"}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-[24px]">
            {/* Start Tall Photo Card (404×584 proportion) */}
            <div className="spider-card-hover spider-reveal lg:col-span-4 lg:row-span-2 relative rounded-[28px] overflow-hidden min-h-[460px] lg:h-[584px] shadow-[0px_10px_28px_0px_rgba(10,31,61,0.08)] bg-[#0b2349]">
              <img
                src={asset("why-expert-photo.webp")}
                alt={t("Offers reviewed by experts", "عروض يراجعها خبراء")}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#061429]/55 via-transparent to-transparent" />

              {/* Bottom Floating Frosted Card (Figma 2055:11742) */}
              <div className="absolute bottom-[16px] inset-x-[16px] backdrop-blur-[10px] bg-white/[0.86] rounded-[20px] p-[22px] border border-white/90 flex flex-col gap-[10px]">
                <div className="w-[48px] h-[48px] rounded-[14px] bg-[#083f76] flex items-center justify-center shrink-0">
                  <img
                    src={asset("why-check.svg")}
                    alt=""
                    className="w-[24px] h-[24px] brightness-0 invert"
                  />
                </div>
                <h3 className="text-[20px] font-bold text-[#061426] leading-[1.35]">
                  {t("Offers reviewed by experts", "عروض يراجعها خبراء")}
                </h3>
                <p className="text-[14px] font-medium text-[#33445c] leading-[1.5]">
                  {t(
                    "Our team checks every offer against your request before it reaches you, so you only compare what fits.",
                    "يراجع فريقنا كل عرض مقابل طلبك قبل أن يصلك، فتقارن فقط ما يناسبك."
                  )}
                </p>
              </div>
            </div>

            {/* Top-End Wide White Card: Clear, comparable prices (820×280 proportion) */}
            <div
              className="spider-card-hover spider-reveal spider-reveal-d1 lg:col-span-8 lg:min-h-[280px] bg-white rounded-[28px] px-[24px] xl:px-[32px] py-[28px] shadow-[0px_10px_28px_0px_rgba(10,31,61,0.08)] flex flex-col md:flex-row items-start md:items-center justify-between gap-[20px] xl:gap-[32px]"
            >
              <div className="md:max-w-[220px] xl:max-w-[260px] flex flex-col gap-[10px]">
                <div className="w-[48px] h-[48px] rounded-[14px] bg-[#083f76] flex items-center justify-center shrink-0">
                  <img
                    src={asset("why-currency.svg")}
                    alt=""
                    className="w-[24px] h-[24px]"
                  />
                </div>
                <h3 className="text-[20px] font-bold text-[#061426] leading-[1.35]">
                  {t("Clear, comparable prices", "أسعار واضحة وسهلة المقارنة")}
                </h3>
                <p className="text-[14px] font-medium text-[#33445c] leading-[1.5]">
                  {t(
                    "Price, transit time, free time and validity side by side, so the best option is obvious.",
                    "السعر ومدة الشحن والأيام المجانية والصلاحية جنبًا إلى جنب، فيظهر الخيار الأفضل بوضوح."
                  )}
                </p>
              </div>

              {/* Structured Offers Comparison Table (IBM Plex Mono / tabular-nums on numbers only) */}
              <div className="w-full md:flex-1 overflow-x-auto">
                <div className="min-w-[330px] flex flex-col gap-[8px]">
                  {/* Header Row */}
                  <div
                    className={`grid grid-cols-[48px_68px_1fr_1.2fr_1fr] gap-[6px] items-center px-[12px] border-[1.5px] border-transparent text-[11px] font-semibold text-[#4e5e75] ${
                      isArabic ? "text-right" : "text-left"
                    }`}
                  >
                    <span />
                    <span className="whitespace-nowrap">{t("Price", "السعر")}</span>
                    <span className="whitespace-nowrap">{t("Transit time", "مدة الشحن")}</span>
                    <span className="whitespace-nowrap">{t("Free time", "الأيام المجانية")}</span>
                    <span className="whitespace-nowrap">{t("Validity", "الصلاحية")}</span>
                  </div>

                  {/* Offer 1 */}
                  <div
                    className={`grid grid-cols-[48px_68px_1fr_1.2fr_1fr] gap-[6px] items-center px-[12px] py-[11px] rounded-[12px] bg-[#f4f7fb] border-[1.5px] border-transparent text-[#33445c] ${
                      isArabic ? "text-right" : "text-left"
                    }`}
                  >
                    <span className="text-[12px] font-bold text-[#33445c] whitespace-nowrap">
                      {t("Offer 1", "عرض 1")}
                    </span>
                    <span className="text-[13px] font-semibold text-[#061426] whitespace-nowrap">
                      <bdi dir="ltr" className="font-mono tabular-nums">$1,920</bdi>
                    </span>
                    <span className={`tabular-nums text-[13px] font-semibold whitespace-nowrap ${isArabic ? "" : "font-mono"}`}>
                      26 {t("days", "يوم")}
                    </span>
                    <span className={`tabular-nums text-[13px] font-semibold whitespace-nowrap ${isArabic ? "" : "font-mono"}`}>
                      10 {t("days", "أيام")}
                    </span>
                    <span className={`tabular-nums text-[13px] font-semibold whitespace-nowrap ${isArabic ? "" : "font-mono"}`}>
                      5 {t("days", "أيام")}
                    </span>
                  </div>

                  {/* Offer 2 — Highlighted with 1.5px #0062e6 border */}
                  <div
                    className={`grid grid-cols-[48px_68px_1fr_1.2fr_1fr] gap-[6px] items-center px-[12px] py-[11px] rounded-[12px] bg-[#eef5ff] border-[1.5px] border-[#0062e6] text-[#33445c] ${
                      isArabic ? "text-right" : "text-left"
                    }`}
                  >
                    <span className="text-[12px] font-bold text-[#0062e6] whitespace-nowrap">
                      {t("Offer 2", "عرض 2")}
                    </span>
                    <span className="text-[13px] font-semibold text-[#061426] whitespace-nowrap">
                      <bdi dir="ltr" className="font-mono tabular-nums">$1,850</bdi>
                    </span>
                    <span className={`tabular-nums text-[13px] font-semibold whitespace-nowrap ${isArabic ? "" : "font-mono"}`}>
                      24 {t("days", "يوم")}
                    </span>
                    <span className={`tabular-nums text-[13px] font-semibold whitespace-nowrap ${isArabic ? "" : "font-mono"}`}>
                      14 {t("days", "يوم")}
                    </span>
                    <span className={`tabular-nums text-[13px] font-semibold whitespace-nowrap ${isArabic ? "" : "font-mono"}`}>
                      7 {t("days", "أيام")}
                    </span>
                  </div>

                  {/* Offer 3 */}
                  <div
                    className={`grid grid-cols-[48px_68px_1fr_1.2fr_1fr] gap-[6px] items-center px-[12px] py-[11px] rounded-[12px] bg-[#f4f7fb] border-[1.5px] border-transparent text-[#33445c] ${
                      isArabic ? "text-right" : "text-left"
                    }`}
                  >
                    <span className="text-[12px] font-bold text-[#33445c] whitespace-nowrap">
                      {t("Offer 3", "عرض 3")}
                    </span>
                    <span className="text-[13px] font-semibold text-[#061426] whitespace-nowrap">
                      <bdi dir="ltr" className="font-mono tabular-nums">$2,040</bdi>
                    </span>
                    <span className={`tabular-nums text-[13px] font-semibold whitespace-nowrap ${isArabic ? "" : "font-mono"}`}>
                      21 {t("days", "يوم")}
                    </span>
                    <span className={`tabular-nums text-[13px] font-semibold whitespace-nowrap ${isArabic ? "" : "font-mono"}`}>
                      7 {t("days", "أيام")}
                    </span>
                    <span className={`tabular-nums text-[13px] font-semibold whitespace-nowrap ${isArabic ? "" : "font-mono"}`}>
                      10 {t("days", "أيام")}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom-Middle Navy Card: Your details stay protected (398×280) */}
            <div
              className="spider-card-hover spider-reveal spider-reveal-d2 lg:col-span-4 lg:min-h-[280px] rounded-[28px] p-[28px] text-white flex flex-col justify-between shadow-[0px_10px_28px_0px_rgba(10,31,61,0.08)]"
              style={{
                backgroundImage:
                  "linear-gradient(137deg, rgb(12, 35, 64) 0%, rgb(29, 79, 145) 71.429%)",
              }}
            >
              <div className="w-[64px] h-[64px] rounded-[19px] bg-white/[0.12] border border-white/25 flex items-center justify-center">
                <img
                  src={asset("why-lock.svg")}
                  alt=""
                  className="w-[30px] h-[30px]"
                />
              </div>
              <div className="mt-8 flex flex-col gap-[10px]">
                <h3 className="text-[20px] font-bold text-white leading-[1.35]">
                  {t("Your details stay protected", "بياناتك محمية")}
                </h3>
                <p className="text-[14px] font-medium text-[#c9d6e8] leading-[1.5]">
                  {t(
                    "Your data stays protected, with fewer calls.",
                    "بياناتك محمية ومكالمات أقل"
                  )}
                </p>
              </div>
            </div>

            {/* Bottom-End White Card: Every shipment in one place (398×280) */}
            <div
              className="spider-card-hover spider-reveal spider-reveal-d3 lg:col-span-4 lg:min-h-[280px] bg-white rounded-[28px] p-[28px] shadow-[0px_10px_28px_0px_rgba(10,31,61,0.08)] flex flex-col justify-between"
            >
              <div className="flex flex-col gap-[10px]">
                <div className="w-[48px] h-[48px] rounded-[14px] bg-[#083f76] flex items-center justify-center shrink-0">
                  <img
                    src={asset("why-layers.svg")}
                    alt=""
                    className="w-[24px] h-[24px]"
                  />
                </div>
                <h3 className="text-[20px] font-bold text-[#061426] leading-[1.35]">
                  {t("Every shipment in one place", "كل شحناتك في مكان واحد")}
                </h3>
                <p className="text-[14px] font-medium text-[#33445c] leading-[1.5]">
                  {t(
                    "Follow each request from submission to delivery: offers, decision, status and history.",
                    "تابع كل طلب من الإرسال حتى التسليم: العروض والقرار والحالة والسجل."
                  )}
                </p>
              </div>

              {/* Connected Timeline Pills (Figma 2055:11797 — single crisp row with #c7dcff connectors) */}
              <div className="flex flex-wrap sm:flex-nowrap items-center mt-6">
                {[
                  { en: "Offers", ar: "العروض", active: true },
                  { en: "Decision", ar: "القرار", active: true },
                  { en: "Status", ar: "الحالة", active: true },
                  { en: "History", ar: "السجل", active: false },
                ].map((pill, idx, arr) => (
                  <React.Fragment key={pill.en}>
                    <span
                      className={`inline-flex items-center gap-[5px] px-[8px] py-[5px] rounded-full text-[11.5px] font-semibold whitespace-nowrap ${
                        pill.active
                          ? "bg-[#e8f1ff] text-[#0050c4]"
                          : "bg-[#f2f5fa] text-[#4e5e75]"
                      }`}
                    >
                      <span
                        className={`w-[6px] h-[6px] rounded-full shrink-0 ${
                          pill.active ? "bg-[#0062e6]" : "bg-[#94a3b8]"
                        }`}
                      />
                      {isArabic ? pill.ar : pill.en}
                    </span>
                    {idx < arr.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="w-[7px] h-[2px] bg-[#c7dcff] shrink-0"
                      />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          SECTION 4: HOW IT WORKS (EXACT FIGMA 5-CARD COVERFLOW)
         ════════════════════════════════════════════════════════ */}
      <section
        ref={howItWorksRef}
        id="how-it-works"
        className="w-full py-[96px] px-5 sm:px-10 lg:px-[96px] overflow-hidden"
        style={{
          backgroundImage:
            "linear-gradient(144.5deg, rgb(14, 51, 102) 0%, rgb(6, 21, 50) 71.43%)",
        }}
      >
        <div className="max-w-[1248px] mx-auto text-center">
          {/* Section Header — Two-Stage Reveal: Stage 1 (Orange Pill + Title) → Stage 2 (Subtitle) */}
          <div className="spider-heading-reveal mb-[28px] flex flex-col items-center gap-[16px]">
            <span className="spider-heading-stage1 inline-block px-[18px] py-[8px] rounded-full bg-[#f1a037]/[0.12] border border-[#f1a037]/[0.45] text-[16px] font-bold leading-[16px] text-[#f1a037]">
              {t("For clients", "للعملاء")}
            </span>
            <h2 className="spider-heading-stage1 text-[36px] md:text-[52px] font-extrabold text-white leading-[1.2] tracking-[-0.015em]">
              {t("How it works", "كيف تعمل المنصة")}
            </h2>
            <p className="spider-heading-stage2 text-[16px] font-medium text-white/[0.78] leading-[24px]">
              {t(
                "From request to execution in five steps.",
                "من الطلب إلى التنفيذ في خمس خطوات."
              )}
            </p>
          </div>

          {/* Exact Figma Coverflow Stage (577px desktop height, physical LTR arrow chevrons!) */}
          <div className="spider-reveal relative h-[400px] sm:h-[460px] flex items-center justify-center">
            {/* Physical LEFT Arrow Button (points LEFT < — NEVER bidi-mirrored Unicode!)
                In EN: Previous step | In AR: NEXT step (advances toward Card 2 on the left) */}
            <button
              type="button"
              dir="ltr"
              onClick={isArabic ? handleNext : handlePrev}
              aria-label={isArabic ? "الخطوة التالية" : "Previous step"}
              className="absolute left-0 z-30 w-[44px] h-[44px] sm:w-[52px] sm:h-[52px] rounded-full backdrop-blur-[6px] bg-white/10 hover:bg-white/20 border border-white/30 text-white flex items-center justify-center transition cursor-pointer"
            >
              <img
                src={asset("hiw-chevron-right.svg")}
                alt=""
                className="w-[20px] h-[20px] rotate-180 pointer-events-none"
              />
            </button>

            {/* 5 Coverflow Cards */}
            <div className="relative w-full h-full flex items-center justify-center">
              {steps.map((step, idx) => {
                const offset = getOffset(idx);
                const isCenter = offset === 0;
                const absOffset = Math.abs(offset);
                const dirSign = isArabic ? -1 : 1;
                const dist = absOffset === 0 ? 0 : absOffset === 1 ? 255 : 445;
                const translateX = Math.sign(offset) * dist * dirSign;
                const zIndex = 20 - absOffset * 5;
                const sizeClasses = isCenter
                  ? "w-[280px] sm:w-[340px] h-[360px] sm:h-[430px] rounded-[26px] border-[1.5px] border-white/50 shadow-[0px_28px_60px_0px_rgba(2,8,20,0.55)] opacity-100"
                  : absOffset === 1
                  ? "w-[230px] sm:w-[270px] h-[300px] sm:h-[350px] rounded-[22px] border border-white/[0.18] shadow-[0px_14px_30px_0px_rgba(2,8,20,0.35)] opacity-[0.92] hover:opacity-100"
                  : "w-[180px] sm:w-[210px] h-[240px] sm:h-[280px] rounded-[22px] border border-white/[0.18] shadow-[0px_14px_30px_0px_rgba(2,8,20,0.35)] opacity-75 hover:opacity-95";

                return (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    onMouseEnter={() => isCenter && setIsPaused(true)}
                    onMouseLeave={() => isCenter && setIsPaused(false)}
                    style={{
                      transform: `translate3d(${translateX}px, 0, 0)`,
                      zIndex,
                      transition:
                        "transform 600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms ease-out, width 500ms cubic-bezier(0.22, 1, 0.36, 1), height 500ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                    className={`absolute overflow-hidden cursor-pointer text-start focus:outline-none ${sizeClasses}`}
                  >
                    <img
                      src={asset(step.photo)}
                      alt={isArabic ? step.titleAr : step.titleEn}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                    <div
                      className={`absolute inset-0 bg-gradient-to-b ${
                        isCenter
                          ? "from-[#0a2550]/[0.05] via-[#071c3f]/[0.35] to-[#061532]/[0.95]"
                          : "from-[#0a2550]/[0.35] via-[#071c3f]/[0.6] to-[#061532]/[0.95]"
                      }`}
                    />
                    <div
                      className={`absolute inset-x-0 bottom-0 flex flex-col gap-[6px] ${
                        isCenter ? "px-[22px] pb-[22px]" : "px-[16px] pb-[16px]"
                      }`}
                    >
                      <span
                        className={`font-bold uppercase text-[#9fc3ff] ${
                          isCenter ? "text-[11px]" : "text-[10px]"
                        }`}
                      >
                        {t(`STEP ${step.num}`, `الخطوة ${step.num}`)}
                      </span>
                      <div className="flex items-center gap-[10px]">
                        <div
                          className={`rounded-[10px] flex items-center justify-center shrink-0 ${
                            isCenter
                              ? "w-[34px] h-[34px] bg-[#2f6bff]"
                              : "w-[28px] h-[28px] bg-white/[0.16]"
                          }`}
                        >
                          <img
                            src={asset(step.icon)}
                            alt=""
                            className={`brightness-0 invert ${
                              isCenter ? "w-[18px] h-[18px]" : "w-[15px] h-[15px]"
                            }`}
                          />
                        </div>
                        <span
                          className={`font-extrabold text-white leading-tight ${
                            isCenter ? "text-[18px] sm:text-[20px]" : "text-[14px] sm:text-[15px]"
                          }`}
                        >
                          {isArabic ? step.titleAr : step.titleEn}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Physical RIGHT Arrow Button (points RIGHT > — NEVER bidi-mirrored Unicode!)
                In EN: Next step | In AR: PREVIOUS step (returns toward Card 5 on the right) */}
            <button
              type="button"
              dir="ltr"
              onClick={isArabic ? handlePrev : handleNext}
              aria-label={isArabic ? "الخطوة السابقة" : "Next step"}
              className="absolute right-0 z-30 w-[44px] h-[44px] sm:w-[52px] sm:h-[52px] rounded-full backdrop-blur-[6px] bg-white/10 hover:bg-white/20 border border-white/30 text-white flex items-center justify-center transition cursor-pointer"
            >
              <img
                src={asset("hiw-chevron-right.svg")}
                alt=""
                className="w-[20px] h-[20px] pointer-events-none"
              />
            </button>
          </div>

          {/* Active Step Caption */}
          <p className="mt-6 text-[16px] text-white/[0.78] font-medium leading-[1.55] max-w-[640px] mx-auto">
            {isArabic
              ? steps[activeStep].captionAr
              : steps[activeStep].captionEn}
          </p>

          {/* Dot Indicators (Figma: active 26×8 #6fa8ff, inactive 8×8 white/35; RTL naturally starts Dot 1 on right) */}
          <div className="mt-3 flex items-center justify-center gap-0.5">
            {steps.map((s, idx) => {
              const isActive = idx === activeStep;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  aria-label={isArabic ? s.titleAr : s.titleEn}
                  className="min-w-[24px] min-h-[28px] px-[3px] flex items-center justify-center cursor-pointer focus:outline-none"
                >
                  <span
                    className={`relative block h-[8px] rounded-[4px] overflow-hidden transition-all duration-200 ${
                      isActive
                        ? "w-[26px] bg-white/30"
                        : "w-[8px] bg-white/35 hover:bg-white/55"
                    }`}
                  >
                    {isActive && isInView && (
                      <span
                        key={`prog-${activeStep}-${isPaused ? "p" : "r"}`}
                        className={`absolute inset-0 rounded-[4px] bg-[#6fa8ff] ${
                          isPaused ? "" : "spider-dot-progress"
                        }`}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* CTA Button */}
          <div className="mt-7">
            <button
              type="button"
              onClick={onOpenSignIn}
              className="spider-btn-accent h-[40px] px-[24px] rounded-[8px] text-[14px] font-bold inline-flex items-center justify-center cursor-pointer"
            >
              {t("Request a quote", "اطلب عرض سعر")}
            </button>
          </div>
        </div>
      </section>
    </>
  );
});
