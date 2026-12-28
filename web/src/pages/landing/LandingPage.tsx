/**
 * @file src/pages/landing/LandingPage.tsx
 * @description Official Spider 3D Globe Landing Page (AR RTL + EN LTR).
 *              Integrates the developer handoff markup and scoped `.lp.lp3` styles with a
 *              lazy-loaded Three.js WebGL driver (`./globe/driver`), clean SPA unmount lifecycle,
 *              and the existing Firebase / Demo `AuthOverlayHost`.
 */

import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { useAuthModalController } from "../../features/auth/hooks/useAuthModalController";
import {
  AuthOverlayHost,
  preloadAuthModals,
} from "../../features/auth/components/AuthOverlayHost";
import { AuthModalView } from "../../features/auth/domain/auth.types";
import type { LandingGlobeCopy } from "./globe/driver";
import "./globe/landing-globe.css";

interface LandingPageProps {
  initialAuthView?: AuthModalView;
}

const landingAsset = (path: string) =>
  `${import.meta.env.BASE_URL}spider-landing/${path}`;

const lpImg = (path: string, width: number, height: number) => (
  <img
    src={landingAsset(`landing/${path}`)}
    alt=""
    width={width}
    height={height}
    aria-hidden="true"
  />
);

// Matches handoff `lpIntroPlayed`: intro animation plays only on first visit in the session.
let lpIntroPlayed = false;

export function LandingPage({ initialAuthView = "closed" }: LandingPageProps) {
  const { lang, isArabic, toggleLanguage, t } = useLanguage();
  const authModal = useAuthModalController(initialAuthView);
  const driverRef = useRef<typeof import("./globe/driver") | null>(null);
  const isFirstIntroRef = useRef<boolean | null>(null);
  if (isFirstIntroRef.current === null) {
    isFirstIntroRef.current = !lpIntroPlayed;
    lpIntroPlayed = true;
  }

  const L = useCallback((en: string, ar: string) => t(en, ar), [t]);

  const globeCopy = useMemo<LandingGlobeCopy>(() => {
    const offers: [string, string, string, string, string][] = [
      [
        t("Offer 1", "عرض 1"),
        "$1,920",
        t("26 days", "26 يوم"),
        t("10 days", "10 أيام"),
        t("5 days", "5 أيام"),
      ],
      [
        t("Offer 2", "عرض 2"),
        "$1,850",
        t("24 days", "24 يوم"),
        t("14 days", "14 يوم"),
        t("7 days", "7 أيام"),
      ],
      [
        t("Offer 3", "عرض 3"),
        "$2,040",
        t("21 days", "21 يوم"),
        t("7 days", "7 أيام"),
        t("10 days", "10 أيام"),
      ],
    ];
    const heads: [string, string, string, string] = [
      t("Price", "السعر"),
      t("Transit time", "مدة الشحن"),
      t("Free time", "الأيام المجانية"),
      t("Validity", "الصلاحية"),
    ];
    return {
      rtl: isArabic,
      client: t("Client", "العميل"),
      providers: t("Service providers", "مقدمو الخدمة"),
      offers,
      heads,
      freightRequest: t("Freight Request", "طلب شحن"),
      rfq: t("RFQ Opportunity", "فرصة طلب سعر"),
      chips: [t("Route", "المسار"), t("Cargo", "الشحنة"), "Incoterm"],
    };
  }, [isArabic, t]);

  // Lazy-load the Three.js globe driver as a separate async chunk and mount/remount on language change.
  useEffect(() => {
    let cancelled = false;
    void import("./globe/driver").then((mod) => {
      if (cancelled) return;
      driverRef.current = mod;
      mod.mountLandingGlobe(globeCopy);
      mod.setLandingGlobeAuthOpen(authModal.view !== "closed");
    });
    return () => {
      cancelled = true;
    };
    // authModal.view is synced in the dedicated effect below so opening/closing modals never remounts the scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [globeCopy]);

  // Keep `world.authOn` synced with our Auth overlay modal state.
  useEffect(() => {
    driverRef.current?.setLandingGlobeAuthOpen(authModal.view !== "closed");
  }, [authModal.view]);

  // Cleanly dispose WebGL renderer, canvas, RAF loop, and global listeners on route unmount.
  useEffect(() => {
    return () => {
      if (driverRef.current) {
        driverRef.current.unmountLandingGlobe();
        driverRef.current = null;
      }
    };
  }, []);

  const scrollToTop = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const scrollToMain = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const target = document.getElementById("lp-main");
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const scrollToSection = useCallback(
    (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    []
  );

  const clientsPts: [string, string, string][] = [
    [
      "ic-request-edit",
      L("One Request, Multiple Options", "طلب واحد، خيارات متعددة"),
      L(
        "The first and widest network of service providers that fit your request.",
        "أول وأوسع شبكة مقدمي خدمات مناسبين لطلبك"
      ),
    ],
    [
      "ic-layers",
      L("Reviewed Quotations", "عروض أسعار مُراجعة"),
      L(
        "Human review tailored to your request and your shipment history.",
        "مراجعة بشرية بما يناسب طلبك وتاريخ طلباتك السابقة"
      ),
    ],
    [
      "ic-telephone",
      L("Less Chasing", "متابعات أقل"),
      L(
        "No more endless calls, emails, or manual follow-ups.",
        "وفّر وقت المكالمات والمتابعات واعرف آخر مستجدات شحنتك بضغطة واحدة."
      ),
    ],
    [
      "ic-chart",
      L("Clearer Decisions", "قرارات أكثر وضوحًا"),
      L(
        "Compare price, transit time, route, and service in one place.",
        "قارن الأسعار ومدد الشحن والمسارات والخدمات في مكان واحد."
      ),
    ],
  ];

  const provPts: [string, string, string][] = [
    [
      "ic-search",
      L("Relevant RFQs", "طلبات شحن مناسبة"),
      L(
        "Receive freight opportunities that match your services and capabilities.",
        "استقبل طلبات الشحن التي تتوافق مع خدماتك وإمكانياتك."
      ),
    ],
    [
      "ic-globe",
      L("New Business Reach", "الوصول إلى أسواق جديدة"),
      L(
        "Get access to new clients and markets you may not reach directly.",
        "تواصل مع عملاء وأسواق جديدة قد يصعب الوصول إليها مباشرةً."
      ),
    ],
    [
      "ic-quotation",
      L("Structured Quoting", "تقديم عروض منظم"),
      L(
        "Submit your offers easily with a clear and professional process.",
        "قدّم عروض أسعارك بسهولة من خلال آلية واضحة واحترافية."
      ),
    ],
    [
      "ic-approved",
      L("More Chances to Win", "فرص أكبر للفوز بالأعمال"),
      L(
        "Compete for real business opportunities in a fair and organized way.",
        "نافس على فرص أعمال حقيقية بطريقة عادلة ومنظمة."
      ),
    ],
  ];

  const steps: [string, string][] = [
    [
      L("Send your request", "أرسل طلبك"),
      L(
        "Route, cargo and Incoterm in one form, by sea, air or road.",
        "المسار والشحنة وشرط التسليم (Incoterm) في نموذج واحد، بحرًا أو جوًا أو برًا."
      ),
    ],
    [
      L("We match providers", "نطابق مقدمي الخدمة"),
      L(
        "Our team reviews the request and invites approved providers that serve your route and mode.",
        "يراجع فريقنا الطلب ويدعو مقدمي الخدمة المعتمدين الذين يخدمون مسارك ونوع شحنتك."
      ),
    ],
    [
      L("Compare reviewed offers", "قارن العروض المراجَعة"),
      L(
        "Each offer shows price, transit time, free time and validity.",
        "يعرض كل من عرض السعر ومدة الشحن والفترة المجانية والصلاحية."
      ),
    ],
    [
      L("Choose the best offer", "اختر العرض الأنسب"),
      L(
        "Select one offer from the reviewed options that fits your price, timing and service.",
        "اختر عرضًا واحدًا من العروض المراجَعة يناسب السعر والتوقيت والخدمة."
      ),
    ],
    [
      L("We coordinate, you track", "ننسّق وأنت تتابع"),
      L(
        "Our team coordinates execution while you follow your shipment’s progress in one place.",
        "ينسّق فريقنا التنفيذ، وتتابع تقدّم شحنتك في مكان واحد."
      ),
    ],
  ];

  const offers = globeCopy.offers;
  const heads = globeCopy.heads;

  const modes: [string, string, string, string][] = [
    ["ship", L("Sea freight", "شحن بحري"), "FCL · LCL", L("Sea", "بحري")],
    [
      "plane",
      L("Air freight", "شحن جوي"),
      L("Actual and volumetric weight", "الوزن الفعلي والحجمي"),
      L("Air", "جوي"),
    ],
    ["truck", L("Road freight", "شحن بري"), "FTL · LTL", L("Road", "بري")],
  ];

  const faq: [string, string][] = [
    [
      L("Who can use the platform?", "من يمكنه استخدام المنصة؟"),
      L(
        "Shippers, both businesses and individuals, and freight service providers.",
        "الشاحنون من الشركات والأفراد، ومقدمو خدمات الشحن."
      ),
    ],
    [
      L("Which shipments can I request?", "ما الشحنات التي يمكنني طلبها؟"),
      L(
        "Import and export by sea (FCL or LCL), air, road (FTL or LTL), including dangerous and refrigerated cargo.",
        "استيراد وتصدير، بحرًا (FCL أو LCL) أو جوًا أو برًا (FTL أو LTL)، بما فيها البضائع الخطرة والمبرّدة."
      ),
    ],
    [
      L(
        "Can I compare offers in different currencies?",
        "هل يمكنني مقارنة عروض بعملات مختلفة؟"
      ),
      L(
        "Yes. Each offer keeps its own currency; we don’t convert currencies or combine them into one total.",
        "نعم. يحتفظ كل عرض بعملته، ولا نحوّل العملات ولا نجمعها في إجمالي واحد."
      ),
    ],
    [
      L("How does a provider join?", "كيف ينضم مقدم الخدمة؟"),
      L(
        "Choose “Join as a provider”, register your company and capabilities, and upload the signed agreement. Quoting opens once our team approves the account.",
        "اختر «انضم كمقدم خدمة»، وسجّل شركتك وقدراتها، وارفع الاتفاقية الموقّعة. يُفتح التسعير بعد موافقة فريقنا على الحساب."
      ),
    ],
  ];

  const navItems: [string, string][] = [
    ["lp-provide", L("What we provide", "ماذا نقدم")],
    ["lp-why", L("Why the platform", "لماذا المنصة")],
    ["lp-how", L("How it works", "كيف تعمل")],
    ["lp-providers", L("For providers", "لمقدمي الخدمة")],
    ["lp-modes", L("Freight modes", "أنماط الشحن")],
    ["lp-faq", L("FAQ", "الأسئلة الشائعة")],
  ];

  const heroTitle = L("All your shipments start here.", "كل شحناتك تبدأ من هنا.");
  const heroWords = heroTitle.split(" ");

  const renderBrandLogo = () => (
    <a
      className="lp-logo"
      href="#lp-top"
      dir="ltr"
      aria-label={L("Spider home", "الصفحة الرئيسية لـ Spider")}
      onClick={scrollToTop}
    >
      <picture>
        <source
          media="(max-width:360px)"
          srcSet={landingAsset("spider/spider-icon-reverse.svg")}
        />
        <img
          src={landingAsset("spider/spider-horizontal-reverse.svg")}
          width={149}
          height={36}
          alt=""
        />
      </picture>
      <span className="lp-sr">Spider</span>
    </a>
  );

  const renderCtas = (extraClass = "") => (
    <div className={`lp3-ctas${extraClass ? ` ${extraClass}` : ""}`}>
      <button
        type="button"
        className="lp-btn orange"
        data-lp="client"
        onMouseEnter={preloadAuthModals}
        onFocus={preloadAuthModals}
        onClick={authModal.openSignIn}
      >
        {L("Request a quote", "اطلب عرض سعر")}
      </button>
      <button
        type="button"
        className="lp-btn blue"
        data-lp="provider"
        onMouseEnter={preloadAuthModals}
        onFocus={preloadAuthModals}
        onClick={() => authModal.openRegister("provider")}
      >
        {L("Join as a provider", "انضم كمقدم خدمة")}
      </button>
    </div>
  );

  const renderPts = (list: [string, string, string][], base: number) =>
    list.map((p, i) => (
      <li
        key={p[0]}
        data-rv=""
        style={{ "--i": base + i } as React.CSSProperties}
      >
        <span className="lp3-ico">{lpImg(`wwp/${p[0]}.svg`, 22, 22)}</span>
        <span>
          <b>{p[1]}</b>
          <small>{p[2]}</small>
        </span>
      </li>
    ));

  return (
    <>
      <div
        className={`lp lp3${isFirstIntroRef.current ? " intro" : ""}`}
        id="lp-top"
        dir={isArabic ? "rtl" : "ltr"}
        data-lang={lang}
      >
        <a className="lp-skip" href="#lp-main" onClick={scrollToMain}>
          {L("Skip to content", "تخطَّ إلى المحتوى")}
        </a>

        <header className="lp-header">
          <div className="lp-wrap lp-header-in">
            {renderBrandLogo()}
            <nav
              className="lp-nav"
              aria-label={L("Landing page sections", "أقسام الصفحة")}
            >
              {navItems.map(([id, label]) => (
                <a key={id} href={`#${id}`} onClick={scrollToSection(id)}>
                  {label}
                </a>
              ))}
            </nav>
            <div className="lp-header-actions">
              <button
                type="button"
                className="lp-lang"
                id="lang"
                lang={isArabic ? "en" : "ar"}
                onClick={toggleLanguage}
              >
                {isArabic ? "English" : "العربية"}
              </button>
              <button
                type="button"
                className="lp-btn blue lp-signin"
                data-lp="login"
                onMouseEnter={preloadAuthModals}
                onFocus={preloadAuthModals}
                onClick={authModal.openSignIn}
              >
                {L("Sign in", "تسجيل الدخول")}
              </button>
            </div>
          </div>
        </header>

        <main id="lp-main" tabIndex={-1}>
          {/* 1. Hero */}
          <section className="lp3-hero" aria-labelledby="lp-hero-title">
            <div className="lp3-hero-in">
              <div className="lp3-hero-a">
                <h1 id="lp-hero-title">
                  {heroWords.map((word, i) => (
                    <React.Fragment key={`${word}-${i}`}>
                      <span className="w">
                        <span style={{ "--w": i } as React.CSSProperties}>
                          {word}
                        </span>
                      </span>
                      {i < heroWords.length - 1 ? " " : ""}
                    </React.Fragment>
                  ))}
                </h1>
                <p className="lp3-lead">
                  {L(
                    "Submit your request once and reach a broad network of logistics service providers across different service types, matched to the needs of your shipment — without dealing with dozens of emails and messages.",
                    "أرسل طلبك مرة واحدة ليصل إلى شبكة واسعة من مقدمي الخدمات اللوجستية بمختلف أنواع الخدمات، بما يتناسب مع احتياجات شحنتك دون التعامل مع عشرات الرسائل والمراسلات."
                  )}
                </p>
                {renderCtas()}
              </div>
              <div className="lp3-hero-b">
                <p className="lp3-lead two">
                  {L(
                    "Receive competitive offers, compare them easily, and choose the best service at the right price.",
                    "استقبل عروضًا تنافسية، وقارن بينها بسهولة، واختر أفضل خدمة بالسعر المناسب. وتابع تطور شحناتك يوميا في مكان واحد."
                  )}
                </p>
                <ul className="lp3-checks">
                  {[
                    L(
                      "No hassle, no emails, no calls.",
                      "لا إزعاج أو إيميلات أو مكالمات"
                    ),
                    L(
                      "Track your shipments and key insights.",
                      "متابعة تطور شحناتك وإحصائيات مهمة"
                    ),
                    L("Choose best offer.", "اختر أفضل عرض."),
                  ].map((item) => (
                    <li key={item}>
                      {lpImg("icon-check.svg", 18, 18)}
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="lp3-strip">
              <span>
                {lpImg("icon-ship.svg", 20, 20)}
                {modes[0][3]}
              </span>
              <span>
                {lpImg("icon-plane.svg", 20, 20)}
                {modes[1][3]}
              </span>
              <span>
                {lpImg("icon-truck.svg", 20, 20)}
                {modes[2][3]}
              </span>
              <small>{L("Import and export", "استيراد وتصدير")}</small>
            </div>

            <div
              className="lp3-spin"
              role="group"
              aria-label={L("Turn the globe", "تدوير الكرة الأرضية")}
            >
              <button
                type="button"
                data-spin="-1"
                aria-label={L("Turn left", "لف لليسار")}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 18 18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M11 4L6 9l5 5" />
                </svg>
              </button>
              <p dir={isArabic ? "rtl" : "ltr"}>
                {L("Drag to turn the globe", "اسحب الكرة لتدويرها")}
              </p>
              <button
                type="button"
                data-spin="0"
                hidden
                dir={isArabic ? "rtl" : "ltr"}
              >
                <i />
                {L("Back to Egypt", "العودة إلى مصر")}
              </button>
              <button
                type="button"
                data-spin="1"
                aria-label={L("Turn right", "لف لليمين")}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 18 18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M7 4l5 5-5 5" />
                </svg>
              </button>
            </div>
          </section>

          {/* 2. One point between both sides */}
          <section
            className="lp3-mid"
            id="lp-mid"
            data-steps="2"
            aria-labelledby="lp-mid-title"
          >
            <div className="lp3-pin">
              <div className="lp3-mid-in">
                <h2
                  id="lp-mid-title"
                  data-rv=""
                  style={{ "--i": 0 } as React.CSSProperties}
                >
                  {L("One point between both sides", "نقطة واحدة تجمع الطرفين")}
                </h2>
                <ol className="lp3-mid-steps">
                  {[
                    [
                      L("Without the platform", "بدون المنصة"),
                      L(
                        "Dozens of emails, calls and messages, with every provider separately.",
                        "عشرات الرسائل والمكالمات والمراسلات، مع كل مقدم خدمة على حدة."
                      ),
                    ],
                    [
                      L("With Spider", "مع Spider"),
                      L(
                        "One request from you. We reach the providers, collect their offers and review them.",
                        "طلب واحد منك، ونحن نصل إلى مقدمي الخدمة ونجمع عروضهم ونراجعها."
                      ),
                    ],
                  ].map(([title, desc], i) => (
                    <li key={i} data-step={i}>
                      <h3>{title}</h3>
                      <p>{desc}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </section>

          {/* 3. What We Provide */}
          <section
            className="lp3-provide"
            id="lp-provide"
            aria-labelledby="lp-provide-title"
          >
            <div className="lp3-pin">
              <div className="lp3-provide-head">
                <h2
                  id="lp-provide-title"
                  data-rv=""
                  style={{ "--i": 0 } as React.CSSProperties}
                >
                  {L("What We Provide", "ماذا نقدم؟")}
                </h2>
                <p data-rv="" style={{ "--i": 1 } as React.CSSProperties}>
                  {L(
                    "One platform creating value for both sides of freight.",
                    "منصة واحدة تقدم قيمة حقيقية لطرفي منظومة الشحن."
                  )}
                </p>
              </div>
              <div className="lp3-side">
                <h3 data-rv="" style={{ "--i": 1 } as React.CSSProperties}>
                  {L("For Our Clients", "لعملائنا")}
                </h3>
                <p data-rv="" style={{ "--i": 2 } as React.CSSProperties}>
                  {L(
                    "One request. Better freight decisions.",
                    "طلب واحد، وقرارات شحن أفضل."
                  )}
                </p>
                <ul>{renderPts(clientsPts, 3)}</ul>
              </div>
              <div className="lp3-side">
                <h3 data-rv="" style={{ "--i": 1 } as React.CSSProperties}>
                  {L(
                    "For Professional Service Providers",
                    "لمقدمي الخدمات المحترفين"
                  )}
                </h3>
                <p data-rv="" style={{ "--i": 2 } as React.CSSProperties}>
                  {L(
                    "Qualified opportunities. More chances to win.",
                    "فرص مناسبة، وإمكانيات أكبر للفوز بأعمال جديدة."
                  )}
                </p>
                <ul>{renderPts(provPts, 3)}</ul>
              </div>
            </div>
          </section>

          {/* 4. Why the platform */}
          <section
            className="lp3-why"
            id="lp-why"
            aria-labelledby="lp-why-title"
          >
            <div className="lp-wrap">
              <div className="lp3-head">
                <h2
                  id="lp-why-title"
                  data-rv=""
                  style={{ "--i": 0 } as React.CSSProperties}
                >
                  {L("Why the platform", "لماذا المنصة")}
                </h2>
                <p data-rv="" style={{ "--i": 1 } as React.CSSProperties}>
                  {L(
                    "Built for cost-effective, strong and clear freight decisions",
                    "مصممة لقرارت شحن إقتصادية وقوية وواضحة"
                  )}
                </p>
              </div>
              <div className="lp3-bento">
                <article
                  className="lp3-card photo"
                  data-tilt=""
                  data-rv=""
                  style={{ "--i": 0 } as React.CSSProperties}
                >
                  <img
                    src={landingAsset("landing/why.jpg")}
                    alt=""
                    loading="lazy"
                  />
                  <div className="lp3-glass">
                    <span className="lp3-tile">
                      {lpImg("why/ic-check.svg", 24, 24)}
                    </span>
                    <h3>
                      {L("Offers reviewed by experts", "عروض يراجعها خبراء")}
                    </h3>
                    <p>
                      {L(
                        "Our team checks every offer against your request before it reaches you, so you only compare what fits.",
                        "يراجع فريقنا كل عرض مقابل طلبك قبل أن يصلك، فتقارن فقط ما يناسبك."
                      )}
                    </p>
                  </div>
                </article>

                <article
                  className="lp3-card prices"
                  data-tilt=""
                  data-rv=""
                  style={{ "--i": 1 } as React.CSSProperties}
                >
                  <div>
                    <span className="lp3-tile">
                      {lpImg("why/ic-currency.svg", 24, 24)}
                    </span>
                    <h3>
                      {L(
                        "Clear, comparable prices",
                        "أسعار واضحة وسهلة المقارنة"
                      )}
                    </h3>
                    <p>
                      {L(
                        "Price, transit time, free time and validity side by side, so the best option is obvious.",
                        "السعر ومدة الشحن والأيام المجانية والصلاحية جنبًا إلى جنب، فيظهر الخيار الأفضل بوضوح."
                      )}
                    </p>
                  </div>
                  <table className="lp3-table">
                    <caption className="lp-sr">
                      {L("Example offer comparison", "مثال لمقارنة العروض")}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">
                          <span className="lp-sr">{L("Offer", "العرض")}</span>
                        </th>
                        {heads.map((h) => (
                          <th key={h} scope="col">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {offers.map((o, i) => (
                        <tr key={i} className={i === 1 ? "best" : undefined}>
                          <th scope="row">{o[0]}</th>
                          {o.slice(1).map((v, j) => (
                            <td key={j}>
                              <bdi>{v}</bdi>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </article>

                <article
                  className="lp3-card dark"
                  data-tilt=""
                  data-rv=""
                  style={{ "--i": 2 } as React.CSSProperties}
                >
                  <span className="lp3-tile glass">
                    {lpImg("why/ic-lock.svg", 30, 30)}
                  </span>
                  <div>
                    <h3>{L("Your details stay protected", "بياناتك محمية")}</h3>
                    <p>
                      {L(
                        "Your data stays protected, with fewer calls.",
                        "بياناتك محمية ومكالمات أقل"
                      )}
                    </p>
                  </div>
                </article>

                <article
                  className="lp3-card track"
                  data-tilt=""
                  data-rv=""
                  style={{ "--i": 3 } as React.CSSProperties}
                >
                  <span className="lp3-tile">
                    {lpImg("why/ic-layers.svg", 24, 24)}
                  </span>
                  <h3>
                    {L("Every shipment in one place", "كل شحناتك في مكان واحد")}
                  </h3>
                  <p>
                    {L(
                      "Follow each request from submission to delivery: offers, decision, status and history.",
                      "تابع كل طلب من الإرسال حتى التسليم: العروض والقرار والحالة والسجل."
                    )}
                  </p>
                  <div className="lp3-chips">
                    {[
                      L("Offers", "العروض"),
                      L("Decision", "القرار"),
                      L("Status", "الحالة"),
                    ].map((chip) => (
                      <React.Fragment key={chip}>
                        <span>
                          {lpImg("why/dot-blue.svg", 8, 8)}
                          {chip}
                        </span>
                        <em aria-hidden="true" />
                      </React.Fragment>
                    ))}
                    <span className="muted">
                      {lpImg("why/dot-gray.svg", 8, 8)}
                      {L("History", "السجل")}
                    </span>
                  </div>
                </article>
              </div>
            </div>
          </section>

          {/* 5. How it works */}
          <section
            className="lp3-how"
            id="lp-how"
            data-steps="5"
            aria-labelledby="lp-how-title"
          >
            <div className="lp3-pin">
              <div className="lp3-panel">
                <div className="lp3-head">
                  <span
                    className="lp3-pill"
                    data-rv=""
                    style={{ "--i": 0 } as React.CSSProperties}
                  >
                    {L("For clients", "للعملاء")}
                  </span>
                  <h2
                    id="lp-how-title"
                    data-rv=""
                    style={{ "--i": 1 } as React.CSSProperties}
                  >
                    {L("How it works", "كيف تعمل المنصة")}
                  </h2>
                  <p data-rv="" style={{ "--i": 2 } as React.CSSProperties}>
                    {L(
                      "From request to execution in five steps.",
                      "من الطلب إلى التنفيذ في خمس خطوات."
                    )}
                  </p>
                </div>
                <ol className="lp3-steps">
                  {steps.map(([title, desc], i) => (
                    <li key={i} data-step={i}>
                      <span className="n" aria-hidden="true">
                        0{i + 1}
                      </span>
                      <h3>
                        <small>
                          {L("STEP", "الخطوة")} 0{i + 1}
                        </small>
                        {title}
                      </h3>
                      <p>{desc}</p>
                    </li>
                  ))}
                </ol>
                <div
                  className="lp3-bar"
                  role="group"
                  aria-label={L("How it works", "كيف تعمل المنصة")}
                >
                  {steps.map(([title], i) => (
                    <button
                      key={i}
                      type="button"
                      data-step={i}
                      data-goto={i}
                      aria-label={`${L("Go to step", "انتقل إلى الخطوة")} ${
                        i + 1
                      }: ${title}`}
                    >
                      <i style={{ "--k": i } as React.CSSProperties} />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="lp-btn orange"
                  data-lp="client"
                  onMouseEnter={preloadAuthModals}
                  onFocus={preloadAuthModals}
                  onClick={authModal.openSignIn}
                >
                  {L("Request a quote", "اطلب عرض سعر")}
                </button>
              </div>
            </div>
          </section>

          {/* 6. For service providers */}
          <section
            className="lp3-prov"
            id="lp-providers"
            aria-labelledby="lp-prov-title"
          >
            <div className="lp3-prov-in">
              <div className="lp3-head">
                <h2
                  id="lp-prov-title"
                  data-rv=""
                  style={{ "--i": 0 } as React.CSSProperties}
                >
                  {L("For service providers", "لمقدمي الخدمة")}
                </h2>
                <p data-rv="" style={{ "--i": 1 } as React.CSSProperties}>
                  {L(
                    "Receive requests that match what you do.",
                    "استقبل طلبات تناسب ما تقدّمه."
                  )}
                </p>
              </div>
              <ul className="lp3-grid">
                {[
                  L(
                    "RFQs matched to your modes, services and countries.",
                    "طلبات مطابقة لأنماطك وخدماتك ودولك."
                  ),
                  L(
                    "Grow your client base and get new shipping opportunities.",
                    "وسّع قاعدة عملائك واحصل على فرص شحن جديدة."
                  ),
                  L(
                    "Submit more than one offer per request and update them while quoting is open.",
                    "قدّم أكثر من عرض للطلب الواحد، وعدّلها ما دام التسعير مفتوحًا."
                  ),
                  L(
                    "Track your submitted offers and their outcomes.",
                    "تابع عروضك المقدَّمة ونتائجها."
                  ),
                ].map((text, i) => (
                  <li
                    key={i}
                    data-tilt=""
                    data-rv=""
                    style={{ "--i": 2 + i } as React.CSSProperties}
                  >
                    <span>{lpImg("prov/ic-check-white.svg", 16, 16)}</span>
                    {text}
                  </li>
                ))}
              </ul>
              <ul
                className="lp3-tags"
                aria-label={L("Provider types", "أنواع مقدمي الخدمة")}
                data-rv=""
                style={{ "--i": 6 } as React.CSSProperties}
              >
                {[
                  L("Freight forwarders", "وكلاء الشحن"),
                  L("Carriers", "الناقلون"),
                  "NVOCCs",
                  L("Booking agents", "وكلاء الحجز"),
                  L("Consolidators", "المجمِّعون"),
                ].map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
              <p
                className="lp3-note"
                data-rv=""
                style={{ "--i": 7 } as React.CSSProperties}
              >
                {lpImg("prov/ic-shield.svg", 18, 18)}
                {L(
                  "Our team reviews provider accounts before quoting opens.",
                  "يراجع فريقنا حسابات مقدمي الخدمة قبل فتح التسعير."
                )}
              </p>
              <div data-rv="" style={{ "--i": 8 } as React.CSSProperties}>
                <button
                  type="button"
                  className="lp-btn orange"
                  data-lp="provider"
                  onMouseEnter={preloadAuthModals}
                  onFocus={preloadAuthModals}
                  onClick={() => authModal.openRegister("provider")}
                >
                  {L("Join as a provider", "انضم كمقدم خدمة")}
                </button>
              </div>
            </div>

            <div className="lp3-float" data-anchor="hero" aria-hidden="true">
              <b>
                <i />
                {L("New RFQ matched", "طلب أسعار جديد مطابق")}
              </b>
              <code>RFQ-2481</code>
              <span>
                {L(
                  "Shanghai → Alexandria · Sea FCL",
                  "شنغهاي ← الإسكندرية · بحري FCL"
                )}
              </span>
            </div>
            <div className="lp3-float ok" data-anchor="ship" aria-hidden="true">
              <em>{lpImg("prov/ic-check-white.svg", 14, 14)}</em>
              <b>{L("Offer submitted", "تم تقديم العرض")}</b>
              <small>
                {L("Awaiting client selection", "بانتظار اختيار العميل")}
              </small>
            </div>
          </section>

          {/* 7. Freight modes */}
          <section
            className="lp3-modes"
            id="lp-modes"
            data-steps="3"
            aria-labelledby="lp-modes-title"
          >
            <div className="lp3-pin">
              <div className="lp3-head">
                <h2
                  id="lp-modes-title"
                  data-rv=""
                  style={{ "--i": 0 } as React.CSSProperties}
                >
                  {L("Freight modes", "أنماط الشحن")}
                </h2>
                <p data-rv="" style={{ "--i": 1 } as React.CSSProperties}>
                  {L(
                    "Import and export across every mode.",
                    "استيراد وتصدير في كل الأنماط."
                  )}
                </p>
              </div>
              <ul className="lp3-mode-list">
                {modes.map((m, i) => (
                  <li key={m[0]} data-step={i}>
                    <h3>{m[1]}</h3>
                    <p>{m[2]}</p>
                    <small>{L("Import and export", "استيراد وتصدير")}</small>
                  </li>
                ))}
              </ul>
              <div
                className="lp3-tabs"
                role="group"
                aria-label={L("Freight modes", "أنماط الشحن")}
              >
                {modes.map((m, i) => (
                  <button
                    key={m[0]}
                    type="button"
                    data-step={i}
                    data-goto={i}
                  >
                    {lpImg(`modes/${m[0]}-white.svg`, 20, 20)}
                    {m[3]}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 8. FAQ */}
          <section
            className="lp3-faq"
            id="lp-faq"
            aria-labelledby="lp-faq-title"
          >
            <div className="lp-wrap">
              <div className="lp3-head">
                <h2
                  id="lp-faq-title"
                  data-rv=""
                  style={{ "--i": 0 } as React.CSSProperties}
                >
                  {L("Questions", "أسئلة شائعة")}
                </h2>
                <p data-rv="" style={{ "--i": 1 } as React.CSSProperties}>
                  {L(
                    "Short answers to common questions.",
                    "إجابات قصيرة عن الأسئلة الأكثر شيوعًا."
                  )}
                </p>
              </div>
              <dl>
                {faq.map(([q, a], i) => (
                  <div
                    key={i}
                    data-tilt=""
                    data-rv=""
                    style={{ "--i": 1 + i } as React.CSSProperties}
                  >
                    <dt>{q}</dt>
                    <dd>{a}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          {/* 9. Closing CTA */}
          <section
            className="lp3-closing"
            id="lp-closing"
            aria-labelledby="lp-close-title"
          >
            <h2
              id="lp-close-title"
              data-rv=""
              style={{ "--i": 0 } as React.CSSProperties}
            >
              {L("Ready for your next shipment?", "جاهز لشحنتك القادمة؟")}
            </h2>
            <p data-rv="" style={{ "--i": 1 } as React.CSSProperties}>
              {L(
                "Send your request now, or join our provider network.",
                "أرسل طلبك الآن، أو انضم إلى شبكة مقدمي الخدمة."
              )}
            </p>
            <div data-rv="" style={{ "--i": 2 } as React.CSSProperties}>
              {renderCtas("center")}
            </div>
          </section>
        </main>

        <footer className="lp-footer">
          <div className="lp-wrap lp-footer-in">
            <div>
              {renderBrandLogo()}
              <small>
                {L(
                  "© 2026. All rights reserved.",
                  "© 2026. جميع الحقوق محفوظة."
                )}
              </small>
              <small className="lp-credit">
                Map data: Natural Earth · City lights: GeoNames (CC BY 4.0)
              </small>
            </div>
            <div className="lp-contact">
              <span>{L("Contact our team", "تواصل مع فريقنا")}</span>
              <ul>
                {(
                  [
                    ["wa", "whatsapp", L("WhatsApp", "واتساب")],
                    ["call", "call", L("Call us", "اتصل بنا")],
                    ["mail", "email", L("Email", "البريد الإلكتروني")],
                  ] as const
                ).map(([cls, icon, label]) => (
                  <li key={cls} className={`pill ${cls}`}>
                    <span>{lpImg(`footer/${icon}.svg`, 18, 18)}</span>
                    {label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </footer>
      </div>

      {/* Integrated Dark Frosted-Glass Auth Modals over Landing */}
      <AuthOverlayHost controller={authModal} />
    </>
  );
}

export default LandingPage;
