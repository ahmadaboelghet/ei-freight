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

  // Continuous smooth auto-scroll every 2.8s (only when visible, not hovered, and no Auth modal open)
  useEffect(() => {
    if (!isInView || isPaused || isModalOpen) return;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 5);
    }, 2800);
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
        "المسار والشحنة وشروط التسليم (Incoterm) في نموذج واحد، بحراً أو جواً أو براً.",
    },
    {
      num: "02",
      photo: "hiw-card2.webp",
      icon: "hiw-matching.svg",
      titleEn: "We match providers",
      titleAr: "نطابق مقدمي الخدمة",
      captionEn:
        "Our operations team routes your RFQ to verified providers fitted to your corridor.",
      captionAr:
        "يوجه فريق العمليات طلبك إلى مقدمي الخدمة المعتمدين المناسبين لمسار شحنتك.",
    },
    {
      num: "03",
      photo: "hiw-card3.webp",
      icon: "hiw-quotation.svg",
      titleEn: "Compare reviewed offers",
      titleAr: "قارن العروض المراجَعة",
      captionEn:
        "Every quotation is checked for completeness and presented side by side.",
      captionAr:
        "يتم مراجعة كل عرض سعر بدقة وعرضه جنباً إلى جنب لتسهيل المقارنة.",
    },
    {
      num: "04",
      photo: "hiw-card4.webp",
      icon: "hiw-approved.svg",
      titleEn: "Choose the best offer",
      titleAr: "اختر العرض الأفضل",
      captionEn:
        "Award the quotation that best balances price, transit time and free time.",
      captionAr:
        "اعتمد العرض الأنسب الذي يحقق أفضل توازن بين السعر ومدة الترانزيت وأيام السماح.",
    },
    {
      num: "05",
      photo: "hiw-card5.webp",
      icon: "hiw-transit.svg",
      titleEn: "We coordinate, you track",
      titleAr: "ننسّق وأنت تتابع",
      captionEn:
        "Follow shipment execution, milestones and documents from pickup to delivery.",
      captionAr:
        "تابع تنفيذ الشحنة ومراحلها ومستنداتها لحظة بلحظة حتى التسليم النهائي.",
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
        <div className="max-w-[1248px] mx-auto flex flex-col gap-[32px]">
          {/* Section Header — 52px ExtraBold */}
          <div className="spider-reveal flex flex-col gap-[12px] max-w-2xl">
            <h2 className="text-[38px] sm:text-[52px] font-extrabold text-[#061426] leading-[1.15] tracking-[-0.78px]">
              {t("Why the platform", "لماذا المنصة")}
            </h2>
            <p className="text-[16px] font-medium text-[#33445c] leading-[24px]">
              {t(
                "Built for cost-effective, strong and clear freight decisions",
                "مصممة لقرارات شحن واضحة وقوية وفعّالة من حيث التكلفة."
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-[24px]">
            {/* Start Tall Photo Card (404×584 proportion) */}
            <div className="spider-card-hover spider-reveal lg:col-span-4 lg:row-span-2 relative rounded-[24px] overflow-hidden min-h-[460px] lg:h-[584px] shadow-[0px_14px_34px_rgba(6,21,50,0.12)] bg-[#0b2349]">
              <img
                src={asset("why-expert-photo.webp")}
                alt={t("Offers reviewed by experts", "عروض يراجعها خبراء")}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#061429]/70 via-transparent to-transparent" />

              {/* Bottom Floating White Card */}
              <div className="absolute bottom-[16px] inset-x-[16px] bg-white rounded-[18px] p-[22px] shadow-[0px_12px_32px_rgba(6,21,50,0.16)] border border-slate-100">
                <div className="w-[38px] h-[38px] rounded-[11px] bg-[#0062e6] flex items-center justify-center mb-[14px] shadow-xs">
                  <img
                    src={asset("why-check.svg")}
                    alt=""
                    className="w-[18px] h-[18px] brightness-0 invert"
                  />
                </div>
                <h3 className="text-[18px] font-extrabold text-[#061426] leading-snug">
                  {t("Offers reviewed by experts", "عروض يراجعها خبراء")}
                </h3>
                <p className="mt-1.5 text-[13.5px] text-[#4a5d75] leading-[1.55]">
                  {t(
                    "Our team checks every offer against your request before it reaches you, so you only compare what fits.",
                    "يراجع فريقنا كل عرض مقابل طلبك قبل أن يصلك، فتقارن فقط ما يناسبك."
                  )}
                </p>
              </div>
            </div>

            {/* Top-End Wide White Card: Clear, comparable prices (820×280 proportion) */}
            <div
              className="spider-card-hover spider-reveal lg:col-span-8 lg:min-h-[280px] bg-white rounded-[24px] p-[28px] border border-[#dce4ef] shadow-[0px_8px_24px_rgba(6,21,50,0.05)] flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
              style={{ transitionDelay: "80ms" }}
            >
              <div className="max-w-[270px]">
                <div className="w-[42px] h-[42px] rounded-[12px] bg-[#0b2349] flex items-center justify-center mb-[16px]">
                  <img
                    src={asset("why-currency.svg")}
                    alt=""
                    className="w-[20px] h-[20px]"
                  />
                </div>
                <h3 className="text-[20px] font-extrabold text-[#061426]">
                  {t("Clear, comparable prices", "أسعار واضحة وسهلة المقارنة")}
                </h3>
                <p className="mt-2 text-[13.5px] text-[#4a5d75] leading-[1.55]">
                  {t(
                    "Price, transit time, free time and validity side by side, so the best option is obvious.",
                    "السعر ومدة الشحن والأيام المجانية والصلاحية جنباً إلى جنب، ليصبح الخيار الأفضل بوضوح."
                  )}
                </p>
              </div>

              {/* Structured Offers Comparison Table (CSS Grid rows — crisp unclipped rounded border) */}
              <div className="w-full md:flex-1 overflow-x-auto">
                <div className="min-w-[340px] flex flex-col gap-[8px] text-[12.5px]">
                  {/* Header Row */}
                  <div className="grid grid-cols-5 items-center px-3 pb-1 text-[#64748b] font-semibold">
                    <span />
                    <span>{t("Price", "السعر")}</span>
                    <span>{t("Transit time", "مدة الشحن")}</span>
                    <span>{t("Free time", "الأيام المجانية")}</span>
                    <span>{t("Validity", "الصلاحية")}</span>
                  </div>

                  {/* Offer 1 */}
                  <div className="grid grid-cols-5 items-center px-3 py-2.5 rounded-[12px] bg-[#f8fafc] border border-transparent text-[#33445c]">
                    <span className="font-semibold">{t("Offer 1", "عرض 1")}</span>
                    <span className="font-bold text-[#061426]" dir="ltr">$1,920</span>
                    <span>26 {t("days", "يوم")}</span>
                    <span>10 {t("days", "أيام")}</span>
                    <span>5 {t("days", "أيام")}</span>
                  </div>

                  {/* Offer 2 — Highlighted with crisp full rounded border */}
                  <div className="grid grid-cols-5 items-center px-3 py-2.5 rounded-[12px] bg-[#eff6ff] border border-[#0062e6] text-[#061426]">
                    <span className="font-bold text-[#0062e6]">{t("Offer 2", "عرض 2")}</span>
                    <span className="font-extrabold text-[#0062e6]" dir="ltr">$1,850</span>
                    <span className="font-semibold">24 {t("days", "يوم")}</span>
                    <span className="font-semibold">14 {t("days", "يوم")}</span>
                    <span className="font-semibold">7 {t("days", "أيام")}</span>
                  </div>

                  {/* Offer 3 */}
                  <div className="grid grid-cols-5 items-center px-3 py-2.5 rounded-[12px] bg-[#f8fafc] border border-transparent text-[#33445c]">
                    <span className="font-semibold">{t("Offer 3", "عرض 3")}</span>
                    <span className="font-bold text-[#061426]" dir="ltr">$2,040</span>
                    <span>21 {t("days", "يوم")}</span>
                    <span>7 {t("days", "أيام")}</span>
                    <span>10 {t("days", "أيام")}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom-Middle Navy Card: Your details stay protected (398×280) */}
            <div
              className="spider-card-hover spider-reveal lg:col-span-4 lg:min-h-[280px] rounded-[24px] p-[28px] text-white flex flex-col justify-between shadow-[0px_14px_34px_rgba(6,21,50,0.18)]"
              style={{
                background:
                  "linear-gradient(155deg, rgb(14, 51, 102) 0%, rgb(6, 21, 50) 78%)",
                transitionDelay: "160ms",
              }}
            >
              <div className="w-[42px] h-[42px] rounded-[12px] bg-white/10 border border-white/15 flex items-center justify-center">
                <img
                  src={asset("why-lock.svg")}
                  alt=""
                  className="w-[20px] h-[20px]"
                />
              </div>
              <div className="mt-8">
                <h3 className="text-[20px] font-extrabold text-white">
                  {t("Your details stay protected", "بياناتك محمية")}
                </h3>
                <p className="mt-2 text-[13.5px] text-[#94aac8] leading-[1.55]">
                  {t(
                    "Your data stays protected, with fewer calls.",
                    "بياناتك محمية ومكالمات أقل."
                  )}
                </p>
              </div>
            </div>

            {/* Bottom-End White Card: Every shipment in one place (398×280) */}
            <div
              className="spider-card-hover spider-reveal lg:col-span-4 lg:min-h-[280px] bg-white rounded-[24px] p-[28px] border border-[#dce4ef] shadow-[0px_8px_24px_rgba(6,21,50,0.05)] flex flex-col justify-between"
              style={{ transitionDelay: "240ms" }}
            >
              <div>
                <div className="w-[42px] h-[42px] rounded-[12px] bg-[#0b2349] flex items-center justify-center mb-[16px]">
                  <img
                    src={asset("why-layers.svg")}
                    alt=""
                    className="w-[20px] h-[20px]"
                  />
                </div>
                <h3 className="text-[20px] font-extrabold text-[#061426]">
                  {t("Every shipment in one place", "كل شحناتك في مكان واحد")}
                </h3>
                <p className="mt-2 text-[13.5px] text-[#4a5d75] leading-[1.55]">
                  {t(
                    "Follow each request from submission to delivery: offers, decision, status and history.",
                    "تابع كل طلب من الإرسال حتى التسليم: العروض والقرار والحالة والسجل."
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-5">
                {[
                  { en: "Offers", ar: "العروض", active: true },
                  { en: "Decision", ar: "القرار", active: true },
                  { en: "Status", ar: "الحالة", active: true },
                  { en: "History", ar: "السجل", active: false },
                ].map((pill, idx) => (
                  <span
                    key={idx}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-bold ${
                      pill.active
                        ? "bg-[#eff6ff] text-[#0062e6] border border-[#cde0fc]"
                        : "bg-slate-100 text-slate-500 border border-slate-200"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        pill.active ? "bg-[#0062e6]" : "bg-slate-400"
                      }`}
                    />
                    {isArabic ? pill.ar : pill.en}
                  </span>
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
          {/* Section Header — 52px ExtraBold */}
          <div className="spider-reveal mb-[36px] flex flex-col items-center gap-[12px]">
            <span className="inline-block px-3.5 py-1 rounded-full bg-white/[0.08] border border-white/[0.16] text-[12px] font-bold text-[#93c5fd] tracking-wide">
              {t("For clients", "للعملاء")}
            </span>
            <h2 className="text-[38px] sm:text-[52px] font-extrabold text-white leading-[1.15] tracking-[-0.78px]">
              {t("How it works", "كيف تعمل المنصة")}
            </h2>
            <p className="text-[16px] font-medium text-[#94aac8]">
              {t(
                "From request to execution in five steps.",
                "من إرسال الطلب حتى التنفيذ في خمس خطوات."
              )}
            </p>
          </div>

          {/* Grander Coverflow Stage matching Figma 577px proportions */}
          <div className="spider-reveal relative h-[400px] sm:h-[460px] flex items-center justify-center">
            {/* Prev Button */}
            <button
              type="button"
              onClick={handlePrev}
              aria-label={t("Previous step", "الخطوة السابقة")}
              className="absolute start-0 sm:start-2 z-30 w-[44px] h-[44px] rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition cursor-pointer"
            >
              <span className="text-xl leading-none">
                {isArabic ? "›" : "‹"}
              </span>
            </button>

            {/* 5 Coverflow Cards */}
            <div className="relative w-full h-full flex items-center justify-center">
              {steps.map((step, idx) => {
                const offset = getOffset(idx);
                const isCenter = offset === 0;
                const absOffset = Math.abs(offset);
                const dirSign = isArabic ? -1 : 1;
                const translateX = offset * 205 * dirSign;
                const scale = isCenter ? 1 : absOffset === 1 ? 0.84 : 0.7;
                const opacity = isCenter ? 1 : absOffset === 1 ? 0.7 : 0.38;
                const zIndex = 20 - absOffset * 5;

                return (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    onMouseEnter={() => isCenter && setIsPaused(true)}
                    onMouseLeave={() => isCenter && setIsPaused(false)}
                    style={{
                      transform: `translate3d(${translateX}px, 0, 0) scale(${scale})`,
                      opacity,
                      zIndex,
                      transition:
                        "transform 600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms ease-out",
                    }}
                    className={`absolute w-[280px] sm:w-[350px] h-[360px] sm:h-[430px] rounded-[24px] overflow-hidden cursor-pointer text-start focus:outline-none ${
                      isCenter
                        ? "ring-2 ring-[#3b82f6]/75 shadow-[0_28px_68px_rgba(0,0,0,0.68)]"
                        : "shadow-xl hover:opacity-90"
                    }`}
                  >
                    <img
                      src={asset(step.photo)}
                      alt={isArabic ? step.titleAr : step.titleEn}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#061429]/95 via-[#061429]/30 to-transparent" />
                    <div className="absolute bottom-[22px] inset-x-[22px]">
                      <span className="text-[11px] font-bold tracking-widest uppercase text-[#94aac8]">
                        {t(`STEP ${step.num}`, `الخطوة ${step.num}`)}
                      </span>
                      <div className="mt-2 flex items-center gap-[10px]">
                        <div className="w-[32px] h-[32px] rounded-[10px] bg-[#0062e6] flex items-center justify-center shrink-0">
                          <img
                            src={asset(step.icon)}
                            alt=""
                            className="w-[16px] h-[16px] brightness-0 invert"
                          />
                        </div>
                        <span className="text-[16px] sm:text-[18px] font-extrabold text-white leading-tight">
                          {isArabic ? step.titleAr : step.titleEn}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Next Button */}
            <button
              type="button"
              onClick={handleNext}
              aria-label={t("Next step", "الخطوة التالية")}
              className="absolute end-0 sm:end-2 z-30 w-[44px] h-[44px] rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition cursor-pointer"
            >
              <span className="text-xl leading-none">
                {isArabic ? "‹" : "›"}
              </span>
            </button>
          </div>

          {/* Active Step Caption */}
          <p className="mt-6 text-[15px] text-[#b4c6de] font-medium max-w-xl mx-auto">
            {isArabic
              ? steps[activeStep].captionAr
              : steps[activeStep].captionEn}
          </p>

          {/* Dot Indicators with live animated progress bar (≥28px touch target for Accessibility 100) */}
          <div className="mt-2 flex items-center justify-center gap-1">
            {steps.map((s, idx) => {
              const isActive = idx === activeStep;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  aria-label={isArabic ? s.titleAr : s.titleEn}
                  className="min-w-[28px] min-h-[28px] px-1 flex items-center justify-center cursor-pointer focus:outline-none"
                >
                  <span
                    className={`relative block h-[6px] rounded-full overflow-hidden transition-colors duration-200 ${
                      isActive
                        ? "w-[32px] bg-white/25"
                        : "w-[6px] bg-white/25 hover:bg-white/45"
                    }`}
                  >
                    {isActive && isInView && (
                      <span
                        key={`prog-${activeStep}-${isPaused ? "p" : "r"}`}
                        className={`absolute inset-0 rounded-full bg-[#3b82f6] ${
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
