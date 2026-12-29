/**
 * @file src/features/auth/components/RegistrationGlassModal.tsx
 * @description 100% Pixel-Matched Figma Multi-Step Registration Glass Modal (1091:650):
 *              - 600px centered Clear Dark Glass modal over blurred Landing Page
 *              - Top Chrome: Back chevron + 3-step (Client) or 4-step (Provider) Progress Bar + Close button
 *              - Step 1: Role Selection (Client vs Service Provider)
 *              - Step 2A: Client Account Type (Personal, Logistics Freelancer, Business)
 *              - Step 2B: Provider Category (Freight Forwarder, Carrier, Booking Agent, NVOCC, Consolidator)
 *              - Step 3: Complete Details, Capabilities, Countries & Document Uploads per track
 *              - Step 4: Confirmation / Admin Review Celebration Screen
 */

import React, { useRef, useState, useLayoutEffect } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import {
  ClientAccountType,
  ProviderCapability,
  ProviderCategory,
  ShippingMode,
} from "../domain/auth.types";
import { AuthModalController } from "../hooks/useAuthModalController";
import {
  GlassButton,
  GlassCheckbox,
  GlassChoiceCard,
  GlassCloseButton,
  GlassDocumentRow,
  GlassField,
  GlassModalSurface,
} from "./GlassPrimitives";
import { ShippingPreferencesTrigger } from "./ShippingPreferencesDialog";
import { GlassCountryPicker } from "./GlassCountryPicker";

interface RegistrationGlassModalProps {
  controller: AuthModalController;
}

const CAPABILITIES: ProviderCapability[] = [
  "FCL",
  "LCL",
  "FTL",
  "LTL",
  "Reefer",
  "Dangerous Goods",
  "Oversized Cargo",
  "Flat Rack",
  "Open Top",
  "Ro-Ro",
  "Air Standard",
  "Air Express",
];

const NETWORK_COUNTRIES = [
  "China",
  "United Arab Emirates",
  "Egypt",
  "Saudi Arabia",
  "Turkey",
  "Germany",
  "Italy",
  "India",
  "United States",
];

/* Exact Figma Registration SVG icons (downloaded from Figma 1752:5332 / 5341 / 5351) */
const RegFigmaIcon = ({ file }: { file: string }) => (
  <img
    src={`${import.meta.env.BASE_URL}spider/${file}`}
    alt=""
    width={24}
    height={24}
    className="w-[24px] h-[24px] shrink-0"
  />
);

export function RegistrationGlassModal({
  controller,
}: RegistrationGlassModalProps) {
  const { t, isArabic } = useLanguage();
  const {
    step,
    regForm,
    fieldErrors,
    globalError,
    isLoading,
    closeRegistrationToSignIn,
    goBack,
    goNext,
    setRole,
    setClientType,
    setProviderCategory,
    updateRegField,
    toggleOperationScope,
    toggleShippingMode,
    toggleCapability,
    toggleNetworkCountry,
    attachDocument,
    removeDocument,
    setLegalModal,
    submitRegistration,
  } = controller;

  const isProvider = regForm.role === "provider";

  // Refs for each sliding pane so the modal smoothly morphs its height (exact Figma 420ms Smart Animate)
  const pane1Ref = useRef<HTMLDivElement>(null);
  const pane2Ref = useRef<HTMLDivElement>(null);
  const pane3Ref = useRef<HTMLDivElement>(null);
  const [viewportHeight, setViewportHeight] = useState<number | undefined>(
    undefined
  );

  // Measure active pane height BEFORE browser paint (zero 1-frame jump or mid-slide reflow!)
  useLayoutEffect(() => {
    const activeEl =
      step === 1
        ? pane1Ref.current
        : step === 2
        ? pane2Ref.current
        : pane3Ref.current;
    if (!activeEl) return;

    const maxH = Math.min(activeEl.scrollHeight, window.innerHeight * 0.78);
    setViewportHeight(maxH);
  }, [step, isProvider, regForm.clientType, regForm.providerCategory, fieldErrors, globalError]);

  const slideIndex = Math.min(Math.max(step - 1, 0), 2);
  const trackTransform = isArabic
    ? `translate3d(${slideIndex * 33.333333}%, 0, 0)`
    : `translate3d(-${slideIndex * 33.333333}%, 0, 0)`;

  // Progress steps match Figma 1091:656 & 4044:111947 (3 steps for Client / 4 steps for Provider)
  const progressSteps = isProvider
    ? [
        { en: "Account type", ar: "نوع الحساب" },
        { en: "Provider category", ar: "فئة مقدم الخدمة" },
        { en: "Company and capabilities", ar: "الشركة والقدرات" },
        { en: "Admin review", ar: "المراجعة" },
      ]
    : [
        { en: "Account type", ar: "نوع الحساب" },
        { en: "Account details", ar: "تفاصيل الحساب" },
        { en: "Confirmation", ar: "التأكيد" },
      ];

  // Map internal step (1..4) to active progress bar index
  const activeProgressIndex = isProvider
    ? step - 1
    : step === 1 || step === 2
    ? 0
    : step === 3
    ? 1
    : 2;

  const clientAccountTypes: {
    id: ClientAccountType;
    titleEn: string;
    titleAr: string;
    descEn: string;
    descAr: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "personal",
      titleEn: "Individual",
      titleAr: "فردي",
      descEn:
        "Request quotes for your personal shipments and choose the option that suits you best.",
      descAr:
        "اطلب عروض أسعار لشحناتك الشخصية واختر الخيار الأنسب لك.",
      icon: <RegFigmaIcon file="reg-user.svg" />,
    },
    {
      id: "freelancer",
      titleEn: "Logistics Freelancer",
      titleAr: "وسيط شحن مستقل",
      descEn:
        "For logistics professionals handling shipments for several companies.",
      descAr:
        "لمحترفي اللوجستيات الذين يديرون الشحنات لعدة شركات.",
      icon: <RegFigmaIcon file="reg-route.svg" />,
    },
    {
      id: "business",
      titleEn: "Business",
      titleAr: "شركة / أعمال",
      descEn:
        "For companies managing requests through a business account.",
      descAr:
        "للشركات التي تدير طلبات الشحن من خلال حساب تجاري.",
      icon: <RegFigmaIcon file="reg-building.svg" />,
    },
  ];

  const providerCategories: {
    id: ProviderCategory;
    titleEn: string;
    titleAr: string;
    descEn: string;
    descAr: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "freight_forwarder",
      titleEn: "Freight Forwarder",
      titleAr: "وكيل شحن",
      descEn: "Coordinate end-to-end freight solutions.",
      descAr: "تنسيق حلول الشحن المتكاملة من البداية للنهاية.",
      icon: <RegFigmaIcon file="reg-route.svg" />,
    },
    {
      id: "carrier",
      titleEn: "Carrier",
      titleAr: "ناقل مباشر",
      descEn: "Operate transport capacity and routes.",
      descAr: "تشغيل سعات وخطوط النقل المباشر.",
      icon: <RegFigmaIcon file="reg-truck.svg" />,
    },
    {
      id: "booking_agent",
      titleEn: "Booking Agent",
      titleAr: "وكيل حجز",
      descEn: "Manage bookings with carriers.",
      descAr: "إدارة الحجوزات مباشرة مع الناقلين.",
      icon: <RegFigmaIcon file="reg-documents.svg" />,
    },
    {
      id: "nvocc",
      titleEn: "NVOCC",
      titleAr: "NVOCC",
      descEn: "Offer ocean capacity without operating vessels.",
      descAr: "توفير سعات شحن بحري دون امتلاك السفن.",
      icon: <RegFigmaIcon file="reg-ship.svg" />,
    },
    {
      id: "consolidator",
      titleEn: "Consolidator",
      titleAr: "مُجمّع شحنات",
      descEn: "Combine smaller shipments into shared freight.",
      descAr: "تجميع الشحنات الصغيرة في شحنات مشتركة.",
      icon: <RegFigmaIcon file="reg-container.svg" />,
    },
  ];

  const categoryLabel =
    providerCategories.find((c) => c.id === regForm.providerCategory)?.[
      isArabic ? "titleAr" : "titleEn"
    ] || "";

  const handleDownloadAgreement = () => {
    const content = `SPIDER PLATFORM AGREEMENT\nAccount Type: ${
      isProvider ? `Service Provider (${categoryLabel})` : regForm.clientType
    }\n\nPlease sign, stamp (if applicable), and upload this agreement inside your Spider registration form.`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Spider_Platform_Agreement.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="w-full"
      onClick={(e) => e.stopPropagation()}
    >
      <GlassModalSurface className="w-full">
        {/* ── MODAL CHROME (64px): Back + Progress Bar + Close ── */}
        <div className="px-[24px] pt-[20px] pb-[14px] flex items-center justify-between gap-4 border-b border-white/[0.10]">
          {/* Back button — Exact Figma 1092:1565: occupies fixed slot, opacity:0 on R1 (step 1), fades to opacity:1 on R2/R3 */}
          <button
            type="button"
            onClick={goBack}
            tabIndex={step > 1 && step < 4 ? 0 : -1}
            aria-hidden={step <= 1 || step >= 4}
            className={`w-[56px] inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/80 hover:text-white transition-[opacity,color] duration-[400ms] ease-[cubic-bezier(0,0,0.58,1)] shrink-0 ${
              step > 1 && step < 4
                ? "opacity-100 cursor-pointer"
                : "opacity-0 pointer-events-none"
            }`}
          >
            <span className="text-base leading-none">
              {isArabic ? "›" : "‹"}
            </span>
            <span>{t("Back", "رجوع")}</span>
          </button>

          {/* Segmented Progress Bar */}
          <div className="flex-1 grid gap-[8px]" style={{ gridTemplateColumns: `repeat(${progressSteps.length}, minmax(0, 1fr))` }}>
            {progressSteps.map((s, idx) => {
              const isDoneOrActive = idx <= activeProgressIndex;
              return (
                <div key={s.en} className="flex flex-col gap-[6px]">
                  <div
                    className={`h-[4px] rounded-full transition-all duration-300 ${
                      isDoneOrActive ? "bg-[#3b82f6]" : "bg-white/[0.18]"
                    }`}
                  />
                  <span
                    className={`text-[10.5px] font-semibold leading-[1.25] transition-colors ${
                      idx === activeProgressIndex
                        ? "text-white"
                        : isDoneOrActive
                        ? "text-white/75"
                        : "text-white/45"
                    }`}
                  >
                    {isArabic ? s.ar : s.en}
                  </span>
                </div>
              );
            })}
          </div>

          <GlassCloseButton
            onClick={closeRegistrationToSignIn}
            ariaLabel={t("Close", "إغلاق")}
          />
        </div>

        {/* ── HORIZONTAL SLIDING STEPS VIEWPORT (100% GPU-composited translate3d, zero per-frame height reflow jank) ── */}
        <div
          style={{
            height: viewportHeight ? `${viewportHeight}px` : "auto",
          }}
          className="relative overflow-hidden"
        >
          <div
            style={{
              transform: trackTransform,
              transition: "transform 520ms cubic-bezier(0.16, 1, 0.3, 1)",
              willChange: "transform",
              backfaceVisibility: "hidden",
            }}
            className="flex w-[300%] items-start"
          >
            {/* ══════════════════════════════════════════════════
                PANE 1: ROLE SELECTION (CLIENT vs SERVICE PROVIDER)
               ══════════════════════════════════════════════════ */}
            <div
              ref={pane1Ref}
              className={`w-1/3 shrink-0 px-[28px] sm:px-[32px] py-[24px] transition-opacity duration-[380ms] ease-out ${
                step === 1 ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
            >
              <div className="flex flex-col gap-[22px]">
                <div className="flex flex-col gap-[6px]">
                  <h2 className="text-[26px] font-extrabold text-white leading-tight tracking-[-0.02em]">
                    {t("New registration", "تسجيل حساب جديد")}
                  </h2>
                  <p className="text-[14px] font-medium text-white/[0.74] leading-[1.5]">
                    {t(
                      "Get started on the platform and save your resources. Choose the account type that fits the way you work.",
                      "ابدأ الآن على المنصة ووفّر وقتك ومواردك. اختر نوع الحساب المناسب لطريقة عملك."
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                  <GlassChoiceCard
                    title={t("Client", "عميل / شاحن")}
                    description={t(
                      "Send one request to a wide network of shipping companies and choose the best option.",
                      "أرسل طلباً واحداً لشبكة واسعة من شركات الشحن واختر العرض الأنسب."
                    )}
                    icon={<RegFigmaIcon file="reg-client.svg" />}
                    selected={regForm.role === "client"}
                    onSelect={() => setRole("client")}
                  />
                  <GlassChoiceCard
                    title={t("Service Provider", "مقدم خدمة شحن")}
                    description={t(
                      "Access a large and active network of clients through one platform.",
                      "تواصل مع شبكة واسعة ونشطة من العملاء من خلال منصة واحدة."
                    )}
                    icon={<RegFigmaIcon file="reg-service-provider.svg" />}
                    selected={regForm.role === "provider"}
                    onSelect={() => setRole("provider")}
                  />
                </div>

                <GlassButton variant="primary" onClick={goNext}>
                  {t("Continue", "متابعة")}
                </GlassButton>
              </div>
            </div>

            {/* ══════════════════════════════════════════════════
                PANE 2: CLIENT ACCOUNT TYPE (2A) OR PROVIDER CATEGORY (2B)
               ══════════════════════════════════════════════════ */}
            <div
              ref={pane2Ref}
              className={`w-1/3 shrink-0 px-[20px] sm:px-[32px] py-[20px] sm:py-[24px] max-h-[calc(100dvh-120px)] sm:max-h-[76dvh] overflow-y-auto overscroll-contain spider-scroll transition-opacity duration-[380ms] ease-out ${
                step === 2 ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
            >
              {!isProvider ? (
                <div className="flex flex-col gap-[22px]">
                  <div className="flex flex-col gap-[6px]">
                    <span className="text-[11px] font-bold tracking-widest uppercase text-[#9cc2ff]">
                      {t("CLIENT REGISTRATION", "تسجيل عميل")}
                    </span>
                    <h2 className="text-[26px] font-extrabold text-white leading-tight tracking-[-0.02em]">
                      {t("Account type", "نوع الحساب")}
                    </h2>
                    <p className="text-[14px] font-medium text-white/[0.74]">
                      {t(
                        "Choose the account that best fits how you ship.",
                        "اختر نوع الحساب الأنسب لطبيعة شحناتك."
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-[12px]">
                    {clientAccountTypes.map((ct) => (
                      <GlassChoiceCard
                        key={ct.id}
                        compact
                        title={isArabic ? ct.titleAr : ct.titleEn}
                        description={isArabic ? ct.descAr : ct.descEn}
                        icon={ct.icon}
                        selected={regForm.clientType === ct.id}
                        onSelect={() =>
                          setClientType(
                            regForm.clientType === ct.id ? null : ct.id
                          )
                        }
                      />
                    ))}
                  </div>

                  {fieldErrors.stepSelection && (
                    <p className="text-[13px] font-semibold text-[#ff9c8f] leading-snug -mt-2">
                      {fieldErrors.stepSelection}
                    </p>
                  )}

                  <GlassButton variant="primary" onClick={goNext}>
                    {t("Continue", "متابعة")}
                  </GlassButton>
                </div>
              ) : (
                <div className="flex flex-col gap-[22px]">
                  <div className="flex flex-col gap-[6px]">
                    <span className="text-[11px] font-bold tracking-widest uppercase text-[#9cc2ff]">
                      {t("SERVICE PROVIDER", "مقدم خدمة شحن")}
                    </span>
                    <h2 className="text-[26px] font-extrabold text-white leading-tight tracking-[-0.02em]">
                      {t("Provider category", "فئة مقدم الخدمة")}
                    </h2>
                    <p className="text-[14px] font-medium text-white/[0.74]">
                      {t(
                        "Choose the category that best describes your work.",
                        "اختر التصنيف الذي يصف نشاط شركتك بدقة."
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-[12px]">
                    {providerCategories.map((cat) => (
                      <GlassChoiceCard
                        key={cat.id}
                        compact
                        title={isArabic ? cat.titleAr : cat.titleEn}
                        description={isArabic ? cat.descAr : cat.descEn}
                        icon={cat.icon}
                        selected={regForm.providerCategory === cat.id}
                        onSelect={() =>
                          setProviderCategory(
                            regForm.providerCategory === cat.id ? null : cat.id
                          )
                        }
                      />
                    ))}
                  </div>

                  {fieldErrors.stepSelection && (
                    <p className="text-[13px] font-semibold text-[#ff9c8f] leading-snug -mt-2">
                      {fieldErrors.stepSelection}
                    </p>
                  )}

                  <GlassButton variant="primary" onClick={goNext}>
                    {t("Continue", "متابعة")}
                  </GlassButton>
                </div>
              )}
            </div>

            {/* ══════════════════════════════════════════════════
                PANE 3: DYNAMIC DETAILS & DOCUMENTS FORM
               ══════════════════════════════════════════════════ */}
            <div
              ref={pane3Ref}
              className={`w-1/3 shrink-0 px-[20px] sm:px-[32px] pt-[20px] sm:pt-[24px] pb-0 max-h-[calc(100dvh-120px)] sm:max-h-[76dvh] overflow-y-auto overscroll-contain spider-scroll transition-opacity duration-[380ms] ease-out ${
                step === 3 ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
            >
              <form
                onSubmit={submitRegistration}
                noValidate
                className="flex flex-col gap-[20px]"
              >
              {/* Top Coral Validation Summary (Exact Figma 4044:111029 / 4044:111947) */}
              {globalError && (
                <p className="text-[13px] font-semibold text-[#ff9c8f] leading-snug -mb-2">
                  {globalError}
                </p>
              )}

              {/* Eyebrow + Title + Subtitle per Track */}
              <div className="flex flex-col gap-[6px]">
                <span className="text-[11px] font-bold tracking-widest uppercase text-[#9cc2ff]">
                  {isProvider
                    ? t(
                        `SERVICE PROVIDER · ${categoryLabel.toUpperCase()}`,
                        `مقدم خدمة · ${categoryLabel}`
                      )
                    : regForm.clientType === "freelancer"
                    ? t("CLIENT · LOGISTICS FREELANCER", "عميل · وسيط شحن مستقل")
                    : regForm.clientType === "business"
                    ? t("CLIENT · BUSINESS", "عميل · شركة")
                    : t("CLIENT · PERSONAL", "عميل · شخصي")}
                </span>
                <h2 className="text-[24px] sm:text-[26px] font-extrabold text-white leading-tight">
                  {isProvider
                    ? t("Provider registration", "تسجيل مقدم خدمة")
                    : regForm.clientType === "freelancer"
                    ? t("Create your freelancer account", "أنشئ حساب الوسيط المستقل")
                    : regForm.clientType === "business"
                    ? t("Register your company", "سجّل شركتك")
                    : t("Create your personal account", "أنشئ حسابك الشخصي")}
                </h2>
                <p className="text-[13.5px] font-medium text-white/[0.72]">
                  {isProvider
                    ? t(
                        "Complete the required company and verification details.",
                        "أكمل بيانات الشركة ومستندات التوثيق المطلوبة."
                      )
                    : regForm.clientType === "freelancer"
                    ? t(
                        "Register with your personal details. You can then request quotes for the companies you work with.",
                        "سجّل ببياناتك الشخصية لتتمكن من طلب عروض أسعار للشركات التي تتعامل معها."
                      )
                    : regForm.clientType === "business"
                    ? t(
                        "Create a business profile for your company freight requests.",
                        "أنشئ ملفاً تجارياً لإدارة طلبات شحن شركتك."
                      )
                    : t(
                        "Use your personal details to start requesting freight quotations.",
                        "استخدم بياناتك الشخصية للبدء في طلب عروض أسعار الشحن."
                      )}
                </p>
              </div>

              {/* ── PROVIDER TRACK FIELDS (Exact Figma 4044:111947) ── */}
              {isProvider ? (
                <div className="space-y-3.5">
                  <h3 className="text-[14px] font-bold text-white">
                    {t("Company & contact", "بيانات الشركة والتواصل")}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <GlassField
                      label={t("Company name", "اسم الشركة")}
                      required
                      value={regForm.companyName}
                      onChange={(v) => updateRegField("companyName", v)}
                      placeholder="BlueWave Logistics"
                      error={fieldErrors.companyName}
                    />
                    <GlassCountryPicker
                      label={t("Country", "الدولة")}
                      required
                      value={regForm.country}
                      onSelect={controller.selectCountry}
                      error={fieldErrors.country}
                    />
                    <GlassField
                      label={t("Representative first name", "الاسم الأول للممثل")}
                      required
                      value={regForm.firstName}
                      onChange={(v) => updateRegField("firstName", v)}
                      placeholder={t("Layla", "ليلى")}
                      error={fieldErrors.firstName}
                    />
                    <GlassField
                      label={t("Representative last name", "الاسم الأخير للممثل")}
                      required
                      value={regForm.lastName}
                      onChange={(v) => updateRegField("lastName", v)}
                      placeholder={t("Mansour", "منصور")}
                      error={fieldErrors.lastName}
                    />
                    <GlassField
                      label={t("Job title", "المسمى الوظيفي")}
                      required
                      value={regForm.jobTitle}
                      onChange={(v) => updateRegField("jobTitle", v)}
                      placeholder={t("Commercial Manager", "مدير تجاري")}
                      error={fieldErrors.jobTitle}
                    />
                    <GlassField
                      label={t("Email", "البريد الإلكتروني")}
                      type="email"
                      required
                      value={regForm.email}
                      onChange={(v) => updateRegField("email", v)}
                      placeholder="layla@bluewave-logistics.com"
                      helper={t(
                        "Business email recommended.",
                        "يُفضّل استخدام بريد الشركة الرسمي."
                      )}
                      error={fieldErrors.email}
                      dir="ltr"
                    />
                    <GlassField
                      label={t("Phone number", "رقم الهاتف")}
                      type="tel"
                      required
                      value={regForm.phone}
                      onChange={(v) => updateRegField("phone", v)}
                      placeholder="+971 4 555 0123"
                      error={fieldErrors.phone}
                      dir="ltr"
                    />
                    <GlassField
                      label={t(
                        "WhatsApp number (optional)",
                        "رقم واتساب (اختياري)"
                      )}
                      type="tel"
                      value={regForm.whatsapp}
                      onChange={(v) => updateRegField("whatsapp", v)}
                      placeholder="+971 50 555 0123"
                      dir="ltr"
                    />
                  </div>
                </div>
              ) : (
                /* ── CLIENT TRACK FIELDS (Exact Figma 4044:111029 + 4047:32536) ── */
                <div className="space-y-3.5">
                  {regForm.clientType === "business" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <GlassField
                        label={t("Company name", "اسم الشركة")}
                        required
                        value={regForm.companyName}
                        onChange={(v) => updateRegField("companyName", v)}
                        placeholder="Atlas Homeware"
                        error={fieldErrors.companyName}
                      />
                      <GlassField
                        label={t("Industry (optional)", "النشاط التجاري (اختياري)")}
                        value={regForm.industry}
                        onChange={(v) => updateRegField("industry", v)}
                        placeholder={t("Homeware & Retail", "أدوات منزلية وتجزئة")}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <GlassField
                      label={t("First name", "الاسم الأول")}
                      required
                      value={regForm.firstName}
                      onChange={(v) => updateRegField("firstName", v)}
                      placeholder={t("Omar", "عمر")}
                      error={fieldErrors.firstName}
                    />
                    <GlassField
                      label={t("Last name", "الاسم الأخير")}
                      required
                      value={regForm.lastName}
                      onChange={(v) => updateRegField("lastName", v)}
                      placeholder={t("Farouk", "فاروق")}
                      error={fieldErrors.lastName}
                    />
                    <GlassCountryPicker
                      label={t("Country", "الدولة")}
                      required
                      value={regForm.country}
                      onSelect={controller.selectCountry}
                      error={fieldErrors.country}
                    />
                    <GlassField
                      label={t("Email", "البريد الإلكتروني")}
                      type="email"
                      required
                      value={regForm.email}
                      onChange={(v) => updateRegField("email", v)}
                      placeholder="omar.farouk@gmail.com"
                      error={fieldErrors.email}
                      dir="ltr"
                    />
                    <GlassField
                      label={t("Phone number", "رقم الهاتف")}
                      type="tel"
                      required
                      value={regForm.phone}
                      onChange={(v) => updateRegField("phone", v)}
                      placeholder="+20 100 234 5678"
                      error={fieldErrors.phone}
                      dir="ltr"
                    />
                    <GlassField
                      label={t(
                        "WhatsApp number (optional)",
                        "رقم واتساب (اختياري)"
                      )}
                      type="tel"
                      value={regForm.whatsapp}
                      onChange={(v) => updateRegField("whatsapp", v)}
                      placeholder="+20"
                      dir="ltr"
                    />
                  </div>
                </div>
              )}

              {/* Optional Client Shipping Preferences Trigger (Figma 1707:4760 / 1752:5375) */}
              {!isProvider && (
                <ShippingPreferencesTrigger
                  preferences={regForm.shippingPreferences}
                  onOpen={controller.openShippingPrefsModal}
                />
              )}

              {/* Provider Capabilities & Scope (Figma 1212:2534) */}
              {isProvider && (
                <div className="space-y-4 pt-2 border-t border-white/[0.12]">
                  {/* Operation Scope */}
                  <div className="space-y-2">
                    <label className="text-[13px] font-semibold text-white/[0.92]">
                      {t("Operation scope", "نطاق العمليات")}{" "}
                      <span className="text-[#9cc2ff]">*</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {(["import", "export"] as const).map((sc) => {
                        const active = regForm.operationScopes.includes(sc);
                        return (
                          <button
                            key={sc}
                            type="button"
                            onClick={() => toggleOperationScope(sc)}
                            className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border transition-all cursor-pointer ${
                              active
                                ? "bg-[#2f6bff] border-[#7aa8ff] text-white"
                                : "bg-white/[0.06] border-white/[0.2] text-white/75 hover:bg-white/[0.12]"
                            }`}
                          >
                            {sc === "import"
                              ? t("Import", "استيراد")
                              : t("Export", "تصدير")}
                          </button>
                        );
                      })}
                    </div>
                    {fieldErrors.operationScopes && (
                      <p className="text-[12px] text-[#ff9b87]">
                        {fieldErrors.operationScopes}
                      </p>
                    )}
                  </div>

                  {/* Shipping Modes */}
                  <div className="space-y-2">
                    <label className="text-[13px] font-semibold text-white/[0.92]">
                      {t("Shipping modes", "وسائل الشحن")}{" "}
                      <span className="text-[#9cc2ff]">*</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { id: "sea", en: "Sea", ar: "بحري" },
                          { id: "air", en: "Air", ar: "جوي" },
                          { id: "road", en: "Road", ar: "بري" },
                        ] as { id: ShippingMode; en: string; ar: string }[]
                      ).map((m) => {
                        const active = regForm.shippingModes.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleShippingMode(m.id)}
                            className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border transition-all cursor-pointer ${
                              active
                                ? "bg-[#2f6bff] border-[#7aa8ff] text-white"
                                : "bg-white/[0.06] border-white/[0.2] text-white/75 hover:bg-white/[0.12]"
                            }`}
                          >
                            {isArabic ? m.ar : m.en}
                          </button>
                        );
                      })}
                    </div>
                    {fieldErrors.shippingModes && (
                      <p className="text-[12px] text-[#ff9b87]">
                        {fieldErrors.shippingModes}
                      </p>
                    )}
                  </div>

                  {/* Services / Capabilities (OPTIONAL) */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <label className="text-[13px] font-semibold text-white/[0.92]">
                        {t("Services / capabilities", "الخدمات والقدرات")}
                      </label>
                      <span className="px-2 py-0.5 rounded-full bg-white/[0.1] text-[10px] font-bold text-white/70">
                        {t("OPTIONAL", "اختياري")}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CAPABILITIES.map((cap) => {
                        const active = regForm.capabilities.includes(cap);
                        return (
                          <button
                            key={cap}
                            type="button"
                            onClick={() => toggleCapability(cap)}
                            className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold border transition-all cursor-pointer ${
                              active
                                ? "bg-[#2f6bff]/80 border-[#7aa8ff] text-white"
                                : "bg-white/[0.05] border-white/[0.18] text-white/70 hover:bg-white/[0.12]"
                            }`}
                          >
                            {cap}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Strong Shipping Network Countries */}
                  <div className="space-y-2">
                    <label className="text-[13px] font-semibold text-white/[0.92]">
                      {t(
                        "Countries with a strong shipping network",
                        "الدول التي تمتلك فيها شبكة شحن قوية"
                      )}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {NETWORK_COUNTRIES.map((country) => {
                        const active =
                          regForm.networkCountries.includes(country);
                        return (
                          <button
                            key={country}
                            type="button"
                            onClick={() => toggleNetworkCountry(country)}
                            className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold border transition-all cursor-pointer ${
                              active
                                ? "bg-[#2f6bff]/80 border-[#7aa8ff] text-white"
                                : "bg-white/[0.05] border-white/[0.18] text-white/70 hover:bg-white/[0.12]"
                            }`}
                          >
                            {country}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Agreement & Documents Section (Freelancer, Business, Provider) */}
              {(isProvider ||
                regForm.clientType === "freelancer" ||
                regForm.clientType === "business") && (
                <div className="space-y-3 pt-2 border-t border-white/[0.12]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <h3 className="text-[13px] font-bold text-white">
                        {isProvider
                          ? t("Verification documents", "مستندات التوثيق")
                          : regForm.clientType === "freelancer"
                          ? t("Freelancer agreement (PDF)", "اتفاقية الوسيط المستقل (PDF)")
                          : t("Company documents", "مستندات الشركة")}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isProvider
                            ? "bg-[#f1a037]/20 text-[#fbbf24] border border-[#f1a037]/40"
                            : "bg-white/[0.1] text-white/70"
                        }`}
                      >
                        {isProvider
                          ? t("ALL REQUIRED", "الكل مطلوب")
                          : t("OPTIONAL", "اختياري")}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownloadAgreement}
                      className="text-[12px] font-semibold text-[#9cc2ff] hover:text-white underline underline-offset-2 cursor-pointer"
                    >
                      {t("Download agreement", "تحميل الاتفاقية")}
                    </button>
                  </div>

                  <p className="text-[12px] text-white/[0.64] leading-relaxed">
                    {isProvider
                      ? t(
                          "All documents are required to submit your registration. Upload every file, including the signed agreement, before submitting for review.",
                          "جميع المستندات مطلوبة لإرسال طلب التسجيل. يرجى رفع كافة الملفات بما فيها الاتفاقية الموقعة قبل الإرسال للمراجعة."
                        )
                      : regForm.clientType === "freelancer"
                      ? t(
                          "Download the agreement, sign it and upload the signed copy.",
                          "قم بتحميل الاتفاقية وتوقيعها ثم رفع النسخة الموقعة."
                        )
                      : t(
                          "Documents are optional during registration and can be uploaded later from your profile. You can request quotes right away.",
                          "المستندات اختيارية أثناء التسجيل ويمكن رفعها لاحقاً من ملفك الشخصي. يمكنك طلب عروض الأسعار فوراً."
                        )}
                  </p>

                  <div className="space-y-2.5">
                    {(isProvider || regForm.clientType === "business") && (
                      <>
                        <GlassDocumentRow
                          title={t("Commercial Registration", "السجل التجاري")}
                          required={isProvider}
                          uploaded={regForm.documents.commercial_registration}
                          emptyLabel={
                            isProvider
                              ? t("Required · not uploaded yet", "مطلوب · لم يُرفع بعد")
                              : t("Optional · not uploaded yet", "اختياري · لم يُرفع بعد")
                          }
                          chooseLabel={t("Choose file", "اختر ملف")}
                          replaceLabel={t("Replace", "تغيير")}
                          onSelectFile={(f) =>
                            attachDocument("commercial_registration", f)
                          }
                          onRemove={() =>
                            removeDocument("commercial_registration")
                          }
                        />
                        <GlassDocumentRow
                          title={t(
                            "Tax Registration / Tax Card",
                            "البطاقة الضريبية"
                          )}
                          required={isProvider}
                          uploaded={regForm.documents.tax_card}
                          emptyLabel={
                            isProvider
                              ? t("Required · not uploaded yet", "مطلوب · لم يُرفع بعد")
                              : t("Optional · not uploaded yet", "اختياري · لم يُرفع بعد")
                          }
                          chooseLabel={t("Choose file", "اختر ملف")}
                          replaceLabel={t("Replace", "تغيير")}
                          onSelectFile={(f) => attachDocument("tax_card", f)}
                          onRemove={() => removeDocument("tax_card")}
                        />
                      </>
                    )}

                    {isProvider && (
                      <GlassDocumentRow
                        title={t(
                          "Relevant License Documents",
                          "التراخيص ذات الصلة"
                        )}
                        required
                        uploaded={regForm.documents.relevant_license}
                        emptyLabel={t(
                          "Required · not uploaded yet",
                          "مطلوب · لم يُرفع بعد"
                        )}
                        chooseLabel={t("Choose file", "اختر ملف")}
                        replaceLabel={t("Replace", "تغيير")}
                        onSelectFile={(f) =>
                          attachDocument("relevant_license", f)
                        }
                        onRemove={() => removeDocument("relevant_license")}
                      />
                    )}

                    <GlassDocumentRow
                      title={t("Signed Agreement", "الاتفاقية الموقعة")}
                      required={isProvider}
                      uploaded={regForm.documents.signed_agreement}
                      emptyLabel={
                        isProvider
                          ? t("Required · not uploaded yet", "مطلوب · لم يُرفع بعد")
                          : t("Not uploaded yet", "لم تُرفع بعد")
                      }
                      chooseLabel={t("Choose file", "اختر ملف")}
                      replaceLabel={t("Replace", "تغيير")}
                      onSelectFile={(f) =>
                        attachDocument("signed_agreement", f)
                      }
                      onRemove={() => removeDocument("signed_agreement")}
                    />
                  </div>
                </div>
              )}

              {/* Password Credentials */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-white/[0.12]">
                <GlassField
                  label={t("Password", "كلمة المرور")}
                  type="password"
                  required
                  value={regForm.password}
                  onChange={(v) => updateRegField("password", v)}
                  placeholder="••••••••"
                  helper={t("Minimum 8 characters.", "الحد الأدنى 8 أحرف.")}
                  error={fieldErrors.password}
                  autoComplete="new-password"
                />
                <GlassField
                  label={t("Confirm password", "تأكيد كلمة المرور")}
                  type="password"
                  required
                  value={regForm.confirmPassword}
                  onChange={(v) => updateRegField("confirmPassword", v)}
                  placeholder="••••••••"
                  error={fieldErrors.confirmPassword}
                  autoComplete="new-password"
                />
              </div>

              {/* Legal Checkbox with Interactive Overlay Triggers */}
              <GlassCheckbox
                checked={regForm.acceptedTerms}
                onChange={(v) => updateRegField("acceptedTerms", v)}
                error={fieldErrors.acceptedTerms}
                label={
                  <span>
                    {t("I agree to the ", "أوافق على ")}
                    <button
                      type="button"
                      onClick={() => setLegalModal("terms")}
                      className="text-[#9cc2ff] hover:text-white underline underline-offset-2 font-semibold cursor-pointer"
                    >
                      {t("Terms of Service", "شروط الخدمة")}
                    </button>
                    {t(" and ", " و ")}
                    <button
                      type="button"
                      onClick={() => setLegalModal("privacy")}
                      className="text-[#9cc2ff] hover:text-white underline underline-offset-2 font-semibold cursor-pointer"
                    >
                      {t("Privacy Policy", "سياسة الخصوصية")}
                    </button>
                    .
                  </span>
                }
              />

              {/* Pinned Sticky Submit Bar (always visible & clickable while scrolling on mobile & web) */}
              <div className="sticky bottom-0 -mx-[20px] sm:-mx-[32px] px-[20px] sm:px-[32px] pt-3 pb-[max(16px,env(safe-area-inset-bottom))] bg-[linear-gradient(180deg,rgba(8,26,54,0)_0%,rgba(8,26,54,0.92)_22%,rgba(8,26,54,0.98)_100%)]">
                <GlassButton type="submit" variant="primary" loading={isLoading}>
                  {isLoading
                    ? t("Submitting...", "جاري الإرسال...")
                    : isProvider
                    ? t("Submit for review", "إرسال للمراجعة")
                    : t("Create account", "إنشاء الحساب")}
                </GlassButton>
              </div>
            </form>
            </div>
          </div>
        </div>
      </GlassModalSurface>
    </div>
  );
}
