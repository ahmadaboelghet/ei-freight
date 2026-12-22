/**
 * @file src/pages/landing/spider/SpiderProvidersModesFaqFooter.tsx
 * @description 100% Pixel-Matched sections:
 *              - Section 5: For providers (Figma 2050:116115 — 560×620 photo, frosted glass floaters)
 *              - Section 6: Freight modes (Figma 2050:116139 — 400×440 cards, orange-icon hover panel)
 *              - Section 7: FAQ (Figma 2050:116165)
 *              - Section 8: Closing CTA Banner (Figma 2050:116183)
 *              - Section 9: Footer with Contact Actions (Figma 2050:116191)
 */

import React from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { RegistrationRole } from "../../../features/auth/domain/auth.types";

const asset = (name: string) => `${import.meta.env.BASE_URL}spider/${name}`;

interface SpiderProvidersModesFaqFooterProps {
  onOpenSignIn: () => void;
  onOpenRegister: (presetRole?: RegistrationRole) => void;
}

export const SpiderProvidersModesFaqFooter = React.memo(function SpiderProvidersModesFaqFooter({
  onOpenSignIn,
  onOpenRegister,
}: SpiderProvidersModesFaqFooterProps) {
  const { t, isArabic } = useLanguage();

  const providerTiles = [
    {
      en: "RFQs matched to your modes, services and countries.",
      ar: "طلبات مطابقة لأنماطك وخدماتك ودولك.",
    },
    {
      en: "Grow your client base and get new shipping opportunities.",
      ar: "وسّع قاعدة عملائك واحصل على فرص شحن جديدة.",
    },
    {
      en: "Submit more than one offer per request and update them while quoting is open.",
      ar: "قدّم أكثر من عرض للطلب الواحد، وعدّلها ما دام التسعير مفتوحًا.",
    },
    {
      en: "Track your submitted offers and their outcomes.",
      ar: "تابع عروضك المقدَّمة ونتائجها.",
    },
  ];

  const providerTypes = [
    { en: "Freight forwarders", ar: "وكلاء الشحن" },
    { en: "Carriers", ar: "الناقلون" },
    { en: "NVOCCs", ar: "NVOCC" },
    { en: "Booking agents", ar: "وكلاء الحجز" },
    { en: "Consolidators", ar: "المجمِّعون" },
  ];

  const freightModes = [
    {
      id: "sea",
      photo: "mode-sea.webp",
      iconHover: "mode-ship.svg",
      iconBelow: "mode-ship1.svg",
      titleEn: "Sea freight",
      titleAr: "شحن بحري",
      subEn: "FCL · LCL",
      subAr: "FCL · LCL",
      noteEn: "Import and export",
      noteAr: "استيراد وتصدير",
    },
    {
      id: "air",
      photo: "mode-air.webp",
      iconHover: "mode-plane.svg",
      iconBelow: "mode-plane1.svg",
      titleEn: "Air freight",
      titleAr: "شحن جوي",
      subEn: "Actual and volumetric weight",
      subAr: "الوزن الفعلي والحجمي",
      noteEn: "Import and export",
      noteAr: "استيراد وتصدير",
    },
    {
      id: "road",
      photo: "mode-road.webp",
      iconHover: "mode-truck.svg",
      iconBelow: "mode-truck1.svg",
      titleEn: "Road freight",
      titleAr: "شحن بري",
      subEn: "FTL · LTL",
      subAr: "FTL · LTL",
      noteEn: "Import and export",
      noteAr: "استيراد وتصدير",
    },
  ];

  const faqs = [
    {
      qEn: "Who can use the platform?",
      qAr: "من يمكنه استخدام المنصة؟",
      aEn: "Shippers, both businesses and individuals, and freight service providers.",
      aAr: "الشاحنون من الشركات والأفراد، ومقدمو خدمات الشحن.",
    },
    {
      qEn: "Which shipments can I request?",
      qAr: "ما أنواع الشحنات التي تغطيها المنصة؟",
      aEn: "Import and export by sea (FCL or LCL), air, road (FTL or LTL), including dangerous and refrigerated cargo.",
      aAr: "استيراد وتصدير، بحرًا (FCL أو LCL) أو جوًا أو برًا (FTL أو LTL)، بما فيها البضائع الخطرة والمبرّدة.",
    },
    {
      qEn: "Can I compare offers in different currencies?",
      qAr: "هل يمكنني استلام العروض بأكثر من عملة؟",
      aEn: "Yes. Each offer keeps its own currency; we don’t convert currencies or combine them into one total.",
      aAr: "نعم. يحتفظ كل عرض بعملته، ولا نحوّل العملات ولا نجمعها في إجمالي واحد.",
    },
    {
      qEn: "How does a provider join?",
      qAr: "كيف ينضم مقدمو الخدمة؟",
      aEn: "Choose “Join as a provider”, register your company and capabilities, and upload the signed agreement. Quoting opens once our team approves the account.",
      aAr: "اختر «انضم كمقدم خدمة»، وسجّل شركتك وقدراتها، وارفع الاتفاقية الموقّعة. يُفتح التسعير بعد موافقة فريقنا على الحساب.",
    },
  ];

  return (
    <>
      {/* ════════════════════════════════════════════════════════
          SECTION 5: FOR PROVIDERS (EXACT FIGMA 560×620 MEDIA + FROSTED FLOATERS)
         ════════════════════════════════════════════════════════ */}
      <section
        id="for-providers"
        className="w-full py-[96px] px-5 sm:px-10 lg:px-[96px] border-t border-white/[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(150.34deg, rgb(14, 51, 102) 0%, rgb(6, 21, 50) 71.43%)",
        }}
      >
        <div className="max-w-[1248px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-[64px] items-center">
          {/* Start Photo: Exact 560×620 rounded-[28px] with frosted glass floaters */}
          <div className="spider-reveal lg:col-span-5 relative">
            <div className="relative rounded-[28px] overflow-hidden shadow-[0px_24px_48px_0px_rgba(0,0,0,0.35)]">
              <img
                src={asset("providers-photo.webp")}
                alt={t("Freight provider workspace", "مساحة عمل مقدم الخدمة")}
                loading="lazy"
                decoding="async"
                className="w-full h-[460px] lg:h-[620px] object-cover"
              />
            </div>

            {/* Top-Start Frosted Floater: New RFQ matched */}
            <div className="absolute top-[48px] -start-3 sm:-start-[36px] backdrop-blur-[10px] bg-white/90 border border-white rounded-[18px] px-[18px] py-[16px] shadow-[0px_16px_36px_0px_rgba(5,20,46,0.28)] w-[250px] flex flex-col gap-[8px]">
              <div className="flex items-center gap-[8px]">
                <span className="w-[8px] h-[8px] rounded-full bg-[#0062e6] shrink-0" />
                <span className="text-[13px] font-bold text-[#061426] leading-[1.4]">
                  {t("New RFQ matched", "طلب أسعار جديد مطابق")}
                </span>
              </div>
              <span className="font-mono font-semibold text-[12px] text-[#4e5e75]">
                EIF-2481
              </span>
              <span className="text-[13px] font-semibold text-[#182436] leading-[1.4]">
                {t(
                  "Shanghai → Alexandria · Sea FCL",
                  "شنغهاي ← الإسكندرية · بحري FCL"
                )}
              </span>
            </div>

            {/* Bottom-End Frosted Floater: Offer submitted */}
            <div className="absolute bottom-[48px] -end-3 sm:-end-[24px] backdrop-blur-[10px] bg-white/90 border border-white rounded-[18px] px-[18px] py-[16px] shadow-[0px_16px_36px_0px_rgba(5,20,46,0.28)] min-w-[210px] flex flex-col gap-[8px]">
              <div className="flex items-center gap-[8px]">
                <span className="w-[22px] h-[22px] rounded-full bg-[#13734d] flex items-center justify-center shrink-0">
                  <img
                    src={asset("providers-check.svg")}
                    alt=""
                    className="w-[14px] h-[14px] brightness-0 invert"
                  />
                </span>
                <span className="text-[13px] font-bold text-[#061426] leading-[1.4]">
                  {t("Offer submitted", "تم تقديم العرض")}
                </span>
              </div>
              <span className="text-[12px] font-medium text-[#4e5e75] leading-[1.4]">
                {t("Awaiting client selection", "بانتظار اختيار العميل")}
              </span>
            </div>
          </div>

          {/* End: Two-Stage Heading + 2x2 Feature Tiles + Provider Pills + Shield Note + CTA */}
          <div className="lg:col-span-7 flex flex-col gap-[24px]">
            <div className="spider-heading-reveal flex flex-col gap-[14px]">
              <h2 className="spider-heading-stage1 text-[36px] md:text-[52px] font-extrabold text-white leading-[1.2] tracking-[-0.015em]">
                {t("For service providers", "لمقدمي الخدمة")}
              </h2>
              <p className="spider-heading-stage2 text-[22px] md:text-[30px] font-bold text-[#dce5f0] leading-[1.35]">
                {t(
                  "Receive requests that match what you do.",
                  "استقبل طلبات تناسب ما تقدّمه."
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[16px]">
              {providerTiles.map((tile, idx) => (
                <div
                  key={idx}
                  className={`spider-provider-tile spider-reveal spider-reveal-d${idx} rounded-[18px] p-[20px] min-h-[136px] bg-white/[0.06] border border-white/[0.14] flex flex-col gap-[12px]`}
                >
                  <div className="w-[36px] h-[36px] rounded-[10px] bg-[#f1a037]/[0.16] flex items-center justify-center shrink-0">
                    <img
                      src={asset("providers-check.svg")}
                      alt=""
                      className="w-[20px] h-[20px]"
                    />
                  </div>
                  <p className="text-[15px] font-semibold text-white leading-[1.45]">
                    {isArabic ? tile.ar : tile.en}
                  </p>
                </div>
              ))}
            </div>

            {/* Provider Classification Pills */}
            <div className="spider-reveal flex flex-wrap items-center gap-[8px]">
              {providerTypes.map((pt, idx) => (
                <span
                  key={idx}
                  className="px-[12px] py-[6px] rounded-full bg-white/[0.08] border border-white/[0.18] text-[13px] font-semibold text-[#dce5f0] leading-[1.4]"
                >
                  {isArabic ? pt.ar : pt.en}
                </span>
              ))}
            </div>

            {/* Shield Verification Note */}
            <div className="spider-reveal flex items-center gap-[8px] text-[13px] font-medium text-[#94aac8]">
              <img
                src={asset("providers-shield.svg")}
                alt=""
                className="w-[18px] h-[18px] shrink-0"
              />
              <span>
                {t(
                  "Our team reviews provider accounts before quoting opens.",
                  "يراجع فريقنا حسابات مقدمي الخدمة قبل فتح التسعير."
                )}
              </span>
            </div>

            {/* CTA */}
            <div className="spider-reveal">
              <button
                type="button"
                onClick={() => onOpenRegister("provider")}
                className="spider-btn-accent h-[40px] px-[24px] rounded-[8px] text-[14px] font-bold inline-flex items-center justify-center cursor-pointer"
              >
                {t("Join as a provider", "انضم كمقدم خدمة")}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          SECTION 6: FREIGHT MODES (EXACT 400×440 PORTRAIT CARDS + ORANGE-ICON HOVER PANEL)
         ════════════════════════════════════════════════════════ */}
      <section
        id="freight-modes"
        className="w-full bg-white py-[96px] px-5 sm:px-10 lg:px-[96px]"
      >
        <div className="max-w-[1248px] mx-auto flex flex-col gap-[32px]">
          {/* Section Header — Two-Stage Staggered Reveal (52px ExtraBold) */}
          <div className="spider-heading-reveal flex flex-col gap-[12px] max-w-2xl">
            <h2 className="spider-heading-stage1 text-[36px] md:text-[52px] font-extrabold text-[#061426] leading-[1.2] tracking-[-0.015em]">
              {t("Freight modes", "أنماط الشحن")}
            </h2>
            <p className="spider-heading-stage2 text-[16px] font-medium text-[#4e5e75] leading-[24px]">
              {t(
                "Import and export across every mode.",
                "استيراد وتصدير في كل الأنماط."
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-[24px]">
            {freightModes.map((mode, idx) => (
              <div
                key={mode.id}
                tabIndex={0}
                className="spider-reveal group flex flex-col gap-[16px] focus:outline-none"
                style={{ transitionDelay: `${idx * 80}ms` }}
              >
                {/* Exact Figma 440px Portrait Photo + Smart-Animate 250ms Hover Details Panel */}
                <div className="spider-card-hover relative h-[380px] sm:h-[440px] rounded-[24px] overflow-hidden shadow-[0px_12px_28px_0px_rgba(10,31,61,0.14)] bg-[#061429]">
                  <img
                    src={asset(mode.photo)}
                    alt={isArabic ? mode.titleAr : mode.titleEn}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 group-focus-within:scale-105"
                  />

                  {/* Slide-up Details Panel — Exact Figma Smart Animate 250ms + Orange 36×36 Icon Box */}
                  <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 group-focus-within:translate-y-0 transition-transform duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] backdrop-blur-[8px] bg-gradient-to-b from-[rgba(10,37,80,0.78)] to-[rgba(6,21,41,0.92)] px-[24px] pt-[22px] pb-[24px] flex flex-col gap-[8px]">
                    <div className="flex items-center gap-[10px]">
                      <div className="w-[36px] h-[36px] rounded-[10px] bg-[#f1a037] flex items-center justify-center shrink-0">
                        <img
                          src={asset(mode.iconHover)}
                          alt=""
                          className="w-[20px] h-[20px]"
                        />
                      </div>
                      <span className="text-[20px] font-bold text-white leading-none">
                        {isArabic ? mode.titleAr : mode.titleEn}
                      </span>
                    </div>
                    <p className="text-[15px] font-semibold text-white">
                      {isArabic ? mode.subAr : mode.subEn}
                    </p>
                    <p className="text-[13px] font-medium text-[#c9d6e8]">
                      {isArabic ? mode.noteAr : mode.noteEn}
                    </p>
                  </div>
                </div>

                {/* Clean Label under Photo (Exact Figma 20px Blue Icon + 18px Bold + 14px Medium) */}
                <div className="px-[4px] flex flex-col gap-[4px]">
                  <div className="flex items-center gap-[8px]">
                    <img
                      src={asset(mode.iconBelow)}
                      alt=""
                      className="w-[20px] h-[20px] shrink-0"
                    />
                    <h3 className="text-[18px] font-bold text-[#061426] leading-snug">
                      {isArabic ? mode.titleAr : mode.titleEn}
                    </h3>
                  </div>
                  <p className="text-[14px] font-medium text-[#4e5e75]">
                    {isArabic ? mode.subAr : mode.subEn}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          SECTION 7: FAQ (EXACT FIGMA #eef2f8 SPLIT)
         ════════════════════════════════════════════════════════ */}
      <section
        id="faq"
        className="w-full bg-[#eef2f8] py-[96px] px-5 sm:px-10 lg:px-[96px]"
      >
        <div className="max-w-[1248px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-[36px] items-start">
          <div className="spider-heading-reveal lg:col-span-4 flex flex-col gap-[12px]">
            <h2 className="spider-heading-stage1 text-[36px] md:text-[52px] font-extrabold text-[#061426] leading-[1.2] tracking-[-0.015em]">
              {t("Frequently asked questions", "أسئلة شائعة")}
            </h2>
            <p className="spider-heading-stage2 text-[16px] font-medium text-[#4e5e75] leading-[24px]">
              {t(
                "Short answers to the most common questions.",
                "إجابات قصيرة عن الأسئلة الأكثر شيوعًا."
              )}
            </p>
          </div>

          <div className="lg:col-span-8">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                className="spider-faq-row spider-reveal border-b border-[#d0d9e6] py-[24px] flex flex-col gap-[8px]"
                style={{ transitionDelay: `${idx * 80}ms` }}
              >
                <h3 className="text-[16px] font-bold text-[#061426] leading-[24px]">
                  {isArabic ? faq.qAr : faq.qEn}
                </h3>
                <p className="text-[14px] font-medium text-[#33445c] leading-[22px]">
                  {isArabic ? faq.aAr : faq.aEn}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          SECTION 8: CLOSING CTA BAND
         ════════════════════════════════════════════════════════ */}
      <section className="w-full bg-white pb-[96px] pt-[48px] px-5 sm:px-10 lg:px-[96px]">
        <div className="max-w-[1248px] mx-auto">
          <div
            className="spider-reveal relative rounded-[18px] border border-white/[0.12] overflow-hidden p-[48px] text-center shadow-[0px_24px_56px_0px_rgba(6,21,50,0.28)]"
            style={{
              backgroundImage:
                "linear-gradient(168.32deg, rgb(14, 51, 102) 0%, rgb(6, 21, 50) 71.43%)",
            }}
          >
            <img
              src={asset("closing-glow.svg")}
              alt=""
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-[261px] w-[520px] h-[520px] max-w-none"
            />

            <div className="relative z-10 flex flex-col items-center gap-[24px]">
              <h2 className="text-[32px] sm:text-[44px] font-extrabold text-white leading-[48px] tracking-[-0.88px]">
                {t("Ready for your next shipment?", "جاهز لشحنتك القادمة؟")}
              </h2>
              <p className="text-[16px] font-medium text-[#94aac8] leading-[24px]">
                {t(
                  "Send your request now, or join our provider network.",
                  "أرسل طلبك الآن، أو انضم إلى شبكة مقدمي الخدمة."
                )}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-[12px]">
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  className="spider-btn-accent h-[40px] px-[24px] rounded-[8px] text-[14px] font-bold inline-flex items-center justify-center cursor-pointer"
                >
                  {t("Request a quote", "اطلب عرض سعر")}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenRegister("provider")}
                  className="spider-btn-primary h-[40px] px-[24px] rounded-[8px] text-[14px] font-bold inline-flex items-center justify-center cursor-pointer"
                >
                  {t("Join as a provider", "انضم كمقدم خدمة")}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          SECTION 9: FOOTER
         ════════════════════════════════════════════════════════ */}
      <footer
        className="w-full py-[40px] px-5 sm:px-10 lg:px-[96px]"
        style={{
          backgroundImage:
            "linear-gradient(173.74deg, rgb(14, 51, 102) 0%, rgb(6, 21, 50) 71.43%)",
        }}
      >
        <div className="max-w-[1248px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex flex-col gap-[12px] items-start">
            <div className="flex items-center gap-[10px]">
              <img
                src={asset("logo-mark.svg")}
                alt="Spider"
                className="w-[28px] h-[28px]"
              />
              <span className="font-['Inter','Plus_Jakarta_Sans',system-ui,sans-serif] font-semibold text-[16px] text-white">
                Spider
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById("what-we-provide")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="text-[14px] font-semibold text-white underline underline-offset-2 hover:text-[#9fc3ff] transition-colors cursor-pointer"
            >
              {t("About Us", "من نحن")}
            </button>
            <p className="text-[12px] font-semibold text-[#94aac8] leading-[16px]">
              {t("© 2026. All rights reserved.", "© 2026. جميع الحقوق محفوظة.")}
            </p>
          </div>

          <div className="flex flex-col gap-[12px]">
            <p className="text-[13px] font-semibold text-white leading-[18px]">
              {t("Contact our team", "تواصل مع فريقنا")}
            </p>
            <div className="flex flex-wrap items-center gap-[12px]">
              <a
                href="https://wa.me/201000000000"
                target="_blank"
                rel="noreferrer"
                className="spider-card-hover bg-white border border-[#d0d9e6] h-[48px] ps-[8px] pe-[20px] rounded-full inline-flex items-center gap-[12px]"
              >
                <span className="w-[32px] h-[32px] rounded-full bg-[#00a884] flex items-center justify-center shrink-0">
                  <img
                    src={asset("icon-whatsapp.svg")}
                    alt=""
                    className="w-[18px] h-[18px]"
                  />
                </span>
                <span className="text-[14px] font-bold text-[#061426] leading-[22px]">
                  {t("WhatsApp", "واتساب")}
                </span>
              </a>

              <a
                href="tel:+201000000000"
                className="spider-card-hover bg-white border border-[#d0d9e6] h-[48px] ps-[8px] pe-[20px] rounded-full inline-flex items-center gap-[12px]"
              >
                <span className="w-[32px] h-[32px] rounded-full bg-[#0062e6] flex items-center justify-center shrink-0">
                  <img
                    src={asset("icon-call.svg")}
                    alt=""
                    className="w-[18px] h-[18px]"
                  />
                </span>
                <span className="text-[14px] font-bold text-[#061426] leading-[22px]">
                  {t("Call us", "اتصل بنا")}
                </span>
              </a>

              <a
                href="mailto:support@eifreight.com"
                className="spider-card-hover bg-white border border-[#d0d9e6] h-[48px] ps-[8px] pe-[20px] rounded-full inline-flex items-center gap-[12px]"
              >
                <span className="w-[32px] h-[32px] rounded-full bg-[#8a5a00] flex items-center justify-center shrink-0">
                  <img
                    src={asset("icon-email.svg")}
                    alt=""
                    className="w-[18px] h-[18px]"
                  />
                </span>
                <span className="text-[14px] font-bold text-[#061426] leading-[22px]">
                  {t("Email", "البريد الإلكتروني")}
                </span>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
});
