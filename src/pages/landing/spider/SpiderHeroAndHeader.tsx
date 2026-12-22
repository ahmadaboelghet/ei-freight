/**
 * @file src/pages/landing/spider/SpiderHeroAndHeader.tsx
 * @description 100% Pixel-Matched Sticky Frosted-Glass Header (2050:116326)
 *              & Full-Bleed Hero (2050:116289 EN / 2050:116746 AR).
 */

import React from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { RegistrationRole } from "../../../features/auth/domain/auth.types";
import { preloadAuthModals } from "../../../features/auth/components/AuthOverlayHost";

const asset = (name: string) => `${import.meta.env.BASE_URL}spider/${name}`;

interface SpiderHeroAndHeaderProps {
  activeSection: string;
  onNavigateSection: (id: string) => void;
  onOpenSignIn: () => void;
  onOpenRegister: (presetRole?: RegistrationRole) => void;
}

const HERO_TEXT_SHADOW =
  "0px 1px 10px rgba(5, 20, 51, 0.55), 0px 0px 24px rgba(5, 20, 51, 0.35)";

export const SpiderHeroAndHeader = React.memo(function SpiderHeroAndHeader({
  activeSection,
  onNavigateSection,
  onOpenSignIn,
  onOpenRegister,
}: SpiderHeroAndHeaderProps) {
  const { lang, toggleLanguage, t, isArabic } = useLanguage();

  const navItems = [
    { id: "what-we-provide", en: "What we provide", ar: "ماذا نقدم" },
    { id: "why-platform", en: "Why the platform", ar: "لماذا المنصة" },
    { id: "how-it-works", en: "How it works", ar: "كيف تعمل" },
    { id: "for-providers", en: "For providers", ar: "لمقدمي الخدمة" },
    { id: "freight-modes", en: "Freight modes", ar: "أنماط الشحن" },
    { id: "faq", en: "FAQ", ar: "الأسئلة الشائعة" },
    { id: "about-us", targetId: "what-we-provide", en: "About Us", ar: "من نحن" },
  ];

  // Exact Figma proof points order (AR 2050:116758 vs EN 2050:116301)
  const proofPoints = isArabic
    ? [
        "اختر أفضل عرض.",
        "متابعة تطور شحناتك وإحصائيات مهمة",
        "لا إزعاج أو إيميلات أو مكالمات",
      ]
    : [
        "No hassle, no emails, no calls.",
        "Track your shipments and key insights.",
        "Choose best offer.",
      ];

  return (
    <>
      {/* ── STICKY FROSTED GLASS HEADER (64px · Figma #0614296b + blur 12px) ── */}
      <header className="fixed top-0 inset-x-0 z-50 h-[64px] backdrop-blur-[6px] lg:backdrop-blur-[12px] bg-[#061429]/[0.48] border-b border-white/[0.14]">
        <div className="max-w-[1440px] mx-auto h-full px-5 sm:px-10 lg:px-[96px] flex items-center justify-between gap-4">
          {/* Brand Logo — always "Spider" in EN & AR per Figma Brand/Logo spec */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex items-center gap-[10px] shrink-0 cursor-pointer focus:outline-none"
          >
            <img
              src={asset("logo-mark.svg")}
              alt="Spider"
              className="w-[28px] h-[28px] shrink-0"
            />
            <span className="font-['Inter','Plus_Jakarta_Sans',system-ui,sans-serif] font-semibold text-[16px] text-white leading-none">
              Spider
            </span>
          </button>

          {/* Main Navigation (7 items matching Figma 2050:116326 / 2050:116783) */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-[4px]"
          >
            {navItems.map((item) => {
              const scrollTarget = item.targetId ?? item.id;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigateSection(scrollTarget)}
                  className={`h-[64px] px-[12px] text-[13px] font-semibold leading-[22px] transition-colors relative cursor-pointer whitespace-nowrap focus:outline-none ${
                    isActive
                      ? "text-white"
                      : "text-white/95 hover:text-[#f1a037]"
                  }`}
                  style={{ textShadow: "0px 1px 8px rgba(5,20,46,0.35)" }}
                >
                  {isArabic ? item.ar : item.en}
                  {isActive && (
                    <span className="absolute bottom-0 inset-x-3 h-[2px] bg-[#f1a037] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-[16px] shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              className="text-[13px] font-semibold leading-[22px] text-white hover:text-[#f1a037] transition-colors cursor-pointer whitespace-nowrap focus:outline-none"
              style={{ textShadow: "0px 1px 8px rgba(5,20,46,0.35)" }}
            >
              {lang === "en" ? "العربية" : "English"}
            </button>

            <button
              type="button"
              onClick={onOpenSignIn}
              onMouseEnter={preloadAuthModals}
              onFocus={preloadAuthModals}
              className="spider-btn-primary h-[40px] px-[24px] rounded-[8px] text-[14px] font-bold leading-[22px] inline-flex items-center justify-center whitespace-nowrap cursor-pointer"
            >
              {t("Sign in", "تسجيل الدخول")}
            </button>
          </div>
        </div>
      </header>

      {/* ── HERO SECTION (Figma 2050:116289 EN / 2050:116746 AR — NEVER mirror bg in AR) ── */}
      <section className="relative min-h-[max(760px,100svh)] w-full overflow-hidden bg-[#08214d] flex flex-col justify-between pt-[64px]">
        {/* Full-bleed Aerial Port/Ship/Plane/Highway (LEFT) + Open Dark Ocean (RIGHT) in BOTH EN & AR */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <img
            src={asset("hero-photo-1x.webp")}
            srcSet={`${asset("hero-photo-sm.webp")} 640w, ${asset("hero-photo-1x.webp")} 1080w, ${asset("hero-photo.webp")} 1600w`}
            sizes="100vw"
            width={1080}
            height={608}
            alt=""
            loading="eager"
            decoding="async"
            {...({ fetchpriority: "high" } as React.ImgHTMLAttributes<HTMLImageElement>)}
            className="spider-hero-zoom w-full h-full object-cover object-left"
          />
          {/* Right-side navy gradient overlay (physical LTR direction in both EN & AR) */}
          <div
            className="hidden lg:block absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(90deg, rgba(6, 24, 58, 0) 0%, rgba(6, 24, 58, 0) 38%, rgba(6, 24, 58, 0.42) 62%, rgba(6, 24, 58, 0.62) 100%)",
            }}
          />
          {/* Stronger readability overlay on tablet/mobile viewports */}
          <div
            className="lg:hidden absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(180deg, rgba(6, 24, 58, 0.68) 0%, rgba(6, 24, 58, 0.78) 100%)",
            }}
          />
        </div>

        {/* Hero Main Content — Copy sits on the physical RIGHT side in BOTH EN & AR */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-5 sm:px-10 lg:px-[96px] py-[48px] flex-1 flex items-center">
          <div
            className={`w-full flex ${
              isArabic ? "lg:justify-start" : "lg:justify-end"
            }`}
          >
            <div
              className={`w-full flex flex-col gap-[24px] items-start text-start ${
                isArabic ? "max-w-[720px]" : "max-w-[580px]"
              }`}
            >
              {/* Headline */}
              <h1
                className={`spider-hero-rise-1 text-white font-extrabold ${
                  isArabic
                    ? "text-[38px] sm:text-[48px] lg:text-[56px] leading-[1.35] lg:leading-[76px]"
                    : "text-[40px] sm:text-[52px] lg:text-[60px] leading-[1.13] lg:leading-[68px] tracking-[-0.02em]"
                }`}
                style={{ textShadow: HERO_TEXT_SHADOW }}
              >
                {isArabic ? (
                  "كل شحناتك تبدأ من هنا."
                ) : (
                  <>
                    All your shipments
                    <br />
                    start here.
                  </>
                )}
              </h1>

              {/* Supporting Copy */}
              <div
                className={`spider-hero-rise-2 flex flex-col gap-[10px] max-w-[580px] text-[15px] sm:text-[16px] text-white font-medium ${
                  isArabic ? "leading-[28px]" : "leading-[24px]"
                }`}
                style={{ textShadow: HERO_TEXT_SHADOW }}
              >
                <p>
                  {t(
                    "Submit your request once and reach a broad network of logistics service providers across different service types, matched to the needs of your shipment — without dealing with dozens of emails and messages.",
                    "أرسل طلبك مرة واحدة ليصل إلى شبكة واسعة من مقدمي الخدمات اللوجستية بمختلف أنواع الخدمات، بما يتناسب مع احتياجات شحنتك دون التعامل مع عشرات الرسائل والمراسلات."
                  )}
                </p>
                <p>
                  {isArabic ? (
                    <>
                      استقبل عروضًا تنافسية، وقارن بينها بسهولة، واختر أفضل خدمة بالسعر المناسب.
                      <br />
                      وتابع تطور شحناتك يوميا في مكان واحد.
                    </>
                  ) : (
                    "Receive competitive offers, compare them easily, and choose the best service at the right price."
                  )}
                </p>
              </div>

              {/* Hero Actions — Accent (orange) primary + Primary (blue) secondary */}
              <div className="spider-hero-rise-3 flex flex-wrap items-center gap-[12px]">
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  onMouseEnter={preloadAuthModals}
                  onFocus={preloadAuthModals}
                  className="spider-btn-accent h-[40px] px-[24px] rounded-[8px] text-[14px] font-bold leading-[22px] inline-flex items-center justify-center whitespace-nowrap cursor-pointer"
                >
                  {t("Request a quote", "اطلب عرض سعر")}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenRegister("provider")}
                  onMouseEnter={preloadAuthModals}
                  onFocus={preloadAuthModals}
                  className="spider-btn-primary h-[40px] px-[24px] rounded-[8px] text-[14px] font-bold leading-[22px] inline-flex items-center justify-center whitespace-nowrap cursor-pointer"
                >
                  {t("Join as a provider", "انضم كمقدم خدمة")}
                </button>
              </div>

              {/* Proof Points Checklist */}
              <ul
                className="spider-hero-rise-4 flex flex-col gap-[8px]"
                style={{ textShadow: HERO_TEXT_SHADOW }}
              >
                {proofPoints.map((text, idx) => (
                  <li
                    key={idx}
                    className={`flex items-center gap-[8px] text-[15px] text-white font-semibold ${
                      isArabic ? "leading-[22px]" : "leading-[18px]"
                    }`}
                  >
                    <img
                      src={asset("hero-check.svg")}
                      alt=""
                      className="w-[18px] h-[18px] shrink-0"
                    />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Modes Strip — Frosted Glass matching Figma 2050:116311 / 2050:116768 */}
        <div className="spider-hero-strip relative z-10 w-full backdrop-blur-[4px] lg:backdrop-blur-[8px] bg-[#061429]/[0.48] border-t border-white/[0.18]">
          <div
            className={`max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-[96px] py-[20px] flex flex-wrap items-center gap-[32px] ${
              isArabic ? "lg:justify-end" : "justify-start"
            }`}
          >
            <div className="flex items-center gap-[8px]">
              <img
                src={asset("hero-ship.svg")}
                alt=""
                className="w-[20px] h-[20px] shrink-0"
              />
              <span className="text-[14px] font-bold leading-[22px] text-white">
                {t("Sea", "بحري")}
              </span>
            </div>
            <div className="flex items-center gap-[8px]">
              <img
                src={asset("hero-plane.svg")}
                alt=""
                className="w-[20px] h-[20px] shrink-0"
              />
              <span className="text-[14px] font-bold leading-[22px] text-white">
                {t("Air", "جوي")}
              </span>
            </div>
            <div className="flex items-center gap-[8px]">
              <img
                src={asset("hero-truck.svg")}
                alt=""
                className="w-[20px] h-[20px] shrink-0"
              />
              <span className="text-[14px] font-bold leading-[22px] text-white">
                {t("Road", "بري")}
              </span>
            </div>
            <span className="text-[13px] font-medium leading-[18px] text-[#94aac8]">
              {t("Import and export", "استيراد وتصدير")}
            </span>
          </div>
        </div>
      </section>
    </>
  );
});
