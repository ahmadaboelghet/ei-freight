/**
 * @file src/pages/dashboard/provider/ProviderGlassShell.tsx
 * @description Figma-matched Provider (Glass) Top Header (1393:14204 / 1393:14413)
 *              and Dark Navy Frosted Provider Footer (1402:18313 / 1402:18475).
 *              Fully bilingual EN (LTR) / AR (RTL), interactive navigation,
 *              live matched-RFQ counter pill, notifications menu, and account switcher.
 */

import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../contexts/AuthContext";
import { useLanguage } from "../../../contexts/LanguageContext";
import { DEMO_ACCOUNTS } from "../../auth/LoginPage";
import { providerRfqAsset, providerDeskAsset } from "./providerRfqAssets";

interface ProviderGlassTopHeaderProps {
  matchedRfqCount?: number;
}

export function ProviderGlassTopHeader({
  matchedRfqCount = 4,
}: ProviderGlassTopHeaderProps) {
  const { user, logout, loginAsDemo } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const rawTab = searchParams.get("tab") || "opportunities";
  const currentTab =
    rawTab === "dashboard"
      ? "opportunities"
      : rawTab === "rfq-detail"
      ? "requests"
      : rawTab;

  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const navItems = [
    { id: "opportunities", en: "Opportunity desk", ar: "فرص التسعير" },
    { id: "analytics", en: "Analytics / Performance", ar: "الإحصائيات / الأداء" },
    {
      id: "requests",
      en: "Matched RFQs",
      ar: "الطلبات المطابقة",
      badge: matchedRfqCount,
    },
    { id: "quotes", en: "My quotations", ar: "عروض الأسعار" },
    { id: "capabilities", en: "Company profile", ar: "ملف الشركة" },
  ];

  const initials = (() => {
    const name = (user?.displayName || "Alex Salem").trim();
    const parts = name.split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase() || "AS";
  })();

  const handleNav = (id: string) => {
    setMobileNavOpen(false);
    navigate(`/dashboard?tab=${id}`);
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate("/");
  };

  return (
    <header className="fixed top-0 inset-x-0 z-50 h-[64px] bg-[#061529] border-b border-[#1c375c] shadow-[0px_6px_14px_rgba(6,21,41,0.22)]">
      <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-[32px] flex items-center gap-4 sm:gap-[24px]">
        {/* Mobile Hamburger (< lg) */}
        <button
          type="button"
          onClick={() => setMobileNavOpen((o) => !o)}
          aria-label={t("Toggle navigation menu", "فتح قائمة التنقل")}
          aria-expanded={mobileNavOpen}
          className="lg:hidden w-[36px] h-[36px] rounded-[8px] hover:bg-white/10 flex flex-col items-center justify-center gap-[4.5px] shrink-0 cursor-pointer"
        >
          <span
            className={`w-[18px] h-[2px] rounded-full bg-white transition-transform duration-200 ${
              mobileNavOpen ? "translate-y-[6.5px] rotate-45" : ""
            }`}
          />
          <span
            className={`w-[18px] h-[2px] rounded-full bg-white transition-opacity duration-200 ${
              mobileNavOpen ? "opacity-0" : ""
            }`}
          />
          <span
            className={`w-[18px] h-[2px] rounded-full bg-white transition-transform duration-200 ${
              mobileNavOpen ? "-translate-y-[6.5px] -rotate-45" : ""
            }`}
          />
        </button>

        {/* Brand / Logo — always "Spider" */}
        <button
          type="button"
          onClick={() => handleNav("opportunities")}
          className="flex items-center gap-[10px] shrink-0 cursor-pointer focus:outline-none"
        >
          <img
            src={providerRfqAsset("logo-mark.svg")}
            alt="Spider"
            width={28}
            height={28}
            className="w-[28px] h-[28px] shrink-0"
          />
          <span className="font-['Inter',system-ui,sans-serif] font-semibold text-[16px] text-white leading-none">
            Spider
          </span>
        </button>

        {/* Main Navigation (Desktop >= lg) */}
        <nav
          aria-label="Provider navigation"
          className="hidden lg:flex items-center gap-[4px] overflow-x-auto no-scrollbar"
        >
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`h-[64px] px-[12px] flex items-center gap-[8px] text-[14px] font-bold leading-[22px] whitespace-nowrap transition-colors relative cursor-pointer focus:outline-none ${
                  isActive ? "text-white" : "text-[#94aac8] hover:text-white"
                }`}
              >
                <span>{lang === "ar" ? item.ar : item.en}</span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="bg-[#3f9beb] text-[#061529] text-[12px] font-semibold leading-[16px] px-[8px] py-[2px] rounded-full">
                    {item.badge}
                  </span>
                )}
                {isActive && (
                  <span className="absolute bottom-0 inset-x-0 h-[3px] bg-[#3f9beb]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex-1" />

        {/* Language Toggle */}
        <button
          type="button"
          onClick={toggleLanguage}
          className="text-[13px] font-semibold leading-[22px] text-[#94aac8] hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          {lang === "ar" ? "English" : "العربية"}
        </button>

        {/* Notifications Bell */}
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={() => setBellOpen((o) => !o)}
            aria-label={t("Notifications", "الإشعارات")}
            className="relative w-[34px] h-[34px] rounded-full hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
          >
            <img
              src={providerRfqAsset("icon-notifications.svg")}
              alt=""
              width={20}
              height={20}
              className="w-[20px] h-[20px]"
            />
          </button>

          {bellOpen && (
            <div className="absolute end-0 mt-2 w-[310px] rounded-[16px] bg-white border border-[#d0d9e6] shadow-[0_18px_42px_rgba(6,21,41,0.22)] overflow-hidden z-50 text-[#061426]">
              <div className="px-4 py-3 border-b border-[#e8edf4] flex items-center justify-between">
                <span className="text-[13px] font-bold">
                  {t("Provider alerts", "تنبيهات مقدم الخدمة")}
                </span>
                <span className="text-[11px] font-semibold text-[#0050c4] bg-[#e8f1ff] px-2 py-0.5 rounded-full">
                  {t("Final Call active", "الجولة النهائية نشطة")}
                </span>
              </div>
              <div className="divide-y divide-[#eef2f7]">
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen(false);
                    navigate("/dashboard?tab=requests");
                  }}
                  className="w-full text-start px-4 py-3 hover:bg-[#f4f8ff] transition-colors cursor-pointer"
                >
                  <p className="text-[13px] font-bold text-[#061426]">
                    {t("Final Call opened on RFQ-1056", "بدأت الجولة النهائية على RFQ-1056")}
                  </p>
                  <p className="text-[12px] text-[#4e5e75] mt-0.5">
                    {t(
                      "Revise or submit your final rate before pricing locks.",
                      "عدّل أو أرسل سعرك النهائي قبل إغلاق التسعير."
                    )}
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Account Avatar Pill */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={t("Account menu", "قائمة الحساب")}
            className="w-[32px] h-[32px] rounded-full bg-[#3f9beb] hover:bg-[#5aadf5] text-[#061529] text-[12px] font-semibold flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            {initials}
          </button>

          {menuOpen && (
            <div className="absolute end-0 mt-2 w-[270px] rounded-[16px] bg-white border border-[#d0d9e6] shadow-[0_18px_42px_rgba(6,21,41,0.22)] overflow-hidden z-50 text-[#061426]">
              <div className="px-4 py-3 border-b border-[#e8edf4]">
                <p className="text-[13px] font-bold truncate">
                  {user?.displayName || "Tarek Mansour"}
                </p>
                <p className="text-[11.5px] font-medium text-[#4e5e75] truncate">
                  {user?.companyName || "SilkRoute Forwarding"}
                </p>
              </div>
              <div className="p-2 border-b border-[#e8edf4]">
                <p className="px-2 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#64748b]">
                  {t("Quick Demo Role Switch", "تبديل الحساب التجريبي")}
                </p>
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      loginAsDemo({
                        email: acc.email,
                        displayName: acc.name,
                        role: acc.role,
                        status: "approved",
                        companyName: acc.company,
                        clientType: "clientType" in acc ? acc.clientType : undefined,
                        internalRole: "internalRole" in acc ? acc.internalRole : undefined,
                      });
                      setMenuOpen(false);
                      navigate("/dashboard");
                    }}
                    className="w-full text-start px-2.5 py-1.5 rounded-[8px] text-[12px] font-semibold hover:bg-[#f2f5fa] flex items-center justify-between cursor-pointer"
                  >
                    <span className="truncate">{acc.name}</span>
                    <span className="text-[10px] font-bold uppercase text-[#0050c4] bg-[#e8f1ff] px-1.5 py-0.5 rounded">
                      {acc.role}
                    </span>
                  </button>
                ))}
              </div>
              <div className="p-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-start px-2.5 py-2 rounded-[8px] text-[12.5px] font-bold text-[#b42318] hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  {t("Sign out", "تسجيل الخروج")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden bg-[#061529] border-b border-[#1c375c] px-4 py-3 space-y-1 shadow-xl">
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full px-3 py-2.5 rounded-[10px] flex items-center justify-between text-[14px] font-bold transition-colors cursor-pointer ${
                  isActive
                    ? "bg-white/10 text-white"
                    : "text-[#94aac8] hover:bg-white/5 hover:text-white"
                }`}
              >
                <span>{lang === "ar" ? item.ar : item.en}</span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="bg-[#3f9beb] text-[#061529] text-[12px] font-semibold px-2 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}

export function ProviderGlassFooter() {
  const { lang, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const platformLinks = [
    { id: "opportunities", en: "Opportunity desk", ar: "فرص التسعير" },
    { id: "analytics", en: "Analytics / Performance", ar: "الإحصائيات / الأداء" },
    { id: "requests", en: "Matched RFQs", ar: "الطلبات المطابقة" },
    { id: "quotes", en: "My quotations", ar: "عروض الأسعار" },
    { id: "capabilities", en: "Company profile", ar: "ملف الشركة" },
  ];

  const aboutLinks = [
    { href: "/#how-it-works", en: "How it works", ar: "كيف تعمل" },
    { href: "/#providers", en: "For providers", ar: "لمقدمي الخدمة" },
    { href: "/#modes", en: "Freight modes", ar: "أنماط الشحن" },
    { href: "/#faq", en: "FAQ", ar: "الأسئلة الشائعة" },
  ];

  const contacts = [
    {
      label: t("WhatsApp", "واتساب"),
      href: "https://wa.me/201000000000",
      bg: "bg-[#00a884]",
      glow: "shadow-[0px_0px_9px_rgba(0,168,132,0.4)]",
      glyph: providerRfqAsset("glyph-whatsapp.svg"),
    },
    {
      label: t("Call us", "اتصل بنا"),
      href: "tel:+201000000000",
      bg: "bg-[#0062e6]",
      glow: "shadow-[0px_0px_9px_rgba(0,98,230,0.4)]",
      glyph: providerRfqAsset("glyph-call.svg"),
    },
    {
      label: t("Email", "البريد الإلكتروني"),
      href: "mailto:providers@eifreight.com",
      bg: "bg-[#8a5a00]",
      glow: "shadow-[0px_0px_9px_rgba(138,90,0,0.4)]",
      glyph: providerRfqAsset("glyph-email.svg"),
    },
  ];

  return (
    <footer className="relative w-full border-t border-white/15 overflow-hidden text-white">
      <div
        aria-hidden
        className="absolute inset-0 backdrop-blur-[12px] pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 40% 45% at 28% 15%, rgba(16,97,178,0.14) 0%, rgba(16,97,178,0) 100%), linear-gradient(164deg, rgba(8, 29, 56, 0.96) 0%, rgba(5, 18, 42, 0.98) 84%)",
        }}
      />

      <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-[32px] pt-[52px] pb-[28px] flex flex-col gap-[36px]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          {/* Column 1: About Spider */}
          <div className="flex flex-col gap-[16px] items-start">
            <div className="flex items-center gap-[10px]">
              <img
                src={providerRfqAsset("logo-mark.svg")}
                alt="Spider"
                width={28}
                height={28}
                className="w-[28px] h-[28px]"
              />
              <span className="font-['Inter',system-ui,sans-serif] font-semibold text-[16px] text-white">
                Spider
              </span>
            </div>
            <p className="text-[14px] font-medium leading-[22px] text-[#a9bad2] max-w-[360px]">
              {t(
                "Receive requests that match what you do. Track your submitted offers and their outcomes.",
                "استقبل طلبات تناسب ما تقدّمه. تابع عروضك المقدّمة ونتائجها."
              )}
            </p>
            <span className="inline-flex items-center px-[12px] py-[7px] rounded-full bg-white/5 border border-white/25 text-[12px] font-bold text-white">
              {t(
                "Sea · Air · Road — import and export",
                "بحري · جوي · بري — استيراد وتصدير"
              )}
            </span>
          </div>

          {/* Column 2: Platform */}
          <div className="flex flex-col gap-[14px] items-start">
            <p className="text-[12px] font-bold tracking-[0.96px] uppercase text-[#8cc7ff]">
              {t("Platform", "المنصة")}
            </p>
            {platformLinks.map((lnk) => (
              <button
                key={lnk.id}
                type="button"
                onClick={() => navigate(`/dashboard?tab=${lnk.id}`)}
                className="text-[14px] font-semibold text-[#d3deec] hover:text-white transition-colors cursor-pointer"
              >
                {lang === "ar" ? lnk.ar : lnk.en}
              </button>
            ))}
          </div>

          {/* Column 3: About */}
          <div className="flex flex-col gap-[14px] items-start">
            <p className="text-[12px] font-bold tracking-[0.96px] uppercase text-[#8cc7ff]">
              {t("About", "عن المنصة")}
            </p>
            {aboutLinks.map((lnk) => (
              <button
                key={lnk.href}
                type="button"
                onClick={() => navigate(lnk.href)}
                className="text-[14px] font-semibold text-[#d3deec] hover:text-white transition-colors cursor-pointer"
              >
                {lang === "ar" ? lnk.ar : lnk.en}
              </button>
            ))}
          </div>

          {/* Column 4: Contact Us Glass Pills */}
          <div className="flex flex-col gap-[12px] items-start">
            <p className="text-[12px] font-bold tracking-[0.96px] uppercase text-[#8cc7ff]">
              {t("Contact us", "تواصل معنا")}
            </p>
            <p className="text-[14px] font-medium text-[#a9bad2]">
              {t("Contact our team", "تواصل مع فريقنا")}
            </p>
            <div className="flex flex-col gap-[8px] items-start">
              {contacts.map((c) => (
                <a
                  key={c.label}
                  href={c.href}
                  target={c.href.startsWith("http") ? "_blank" : undefined}
                  rel="noreferrer"
                  className="h-[46px] inline-flex items-center gap-[10px] ps-[8px] pe-[18px] rounded-full border border-white/45 backdrop-blur-[8px] shadow-[2px_8px_18px_rgba(3,13,31,0.28)] hover:border-white/75 transition-all"
                  style={{
                    backgroundImage:
                      "linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 60%), linear-gradient(90deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.13) 100%)",
                  }}
                >
                  <span
                    className={`w-[32px] h-[32px] rounded-full ${c.bg} ${c.glow} flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]`}
                  >
                    <img
                      src={c.glyph}
                      alt=""
                      width={18}
                      height={18}
                      className="w-[18px] h-[18px]"
                    />
                  </span>
                  <span className="text-[14px] font-bold text-white whitespace-nowrap">
                    {c.label}
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Hairline Divider */}
        <div
          className="h-px w-full"
          style={{
            backgroundImage:
              "linear-gradient(90deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 84%)",
          }}
        />

        {/* Legal Row */}
        <div className="flex items-center justify-between text-[13px]">
          <p className="font-medium text-[#8094b0]">
            © 2026. {t("All rights reserved.", "جميع الحقوق محفوظة.")}
          </p>
          <button
            type="button"
            onClick={toggleLanguage}
            className="font-semibold text-[#c9d6e8] hover:text-white transition-colors cursor-pointer"
          >
            {lang === "ar" ? "English" : "العربية"}
          </button>
        </div>
      </div>
    </footer>
  );
}

export function ProviderLiveUpdatesPanel({
  onAction,
}: {
  onAction: () => void;
}) {
  const { t } = useLanguage();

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

      <div aria-live="polite" className="p-[12px] flex flex-col gap-[8px]">
        {liveUpdates.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={onAction}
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
          onClick={onAction}
          className="text-[12px] font-bold text-[#8cc7ff] hover:text-white transition-colors cursor-pointer"
        >
          {t("View all notifications »", "عرض كل الإشعارات »")}
        </button>
      </div>
    </aside>
  );
}
