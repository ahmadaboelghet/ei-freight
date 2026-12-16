/**
 * @file src/pages/dashboard/client/home/ClientTopHeaderAndFooter.tsx
 * @description 100% Figma-matched Sticky Dark Frosted Top Header (223:404)
 *              & Dark Navy Frosted Client Footer (1131:113396) with GlassContactPills (842:80399).
 */

import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../../contexts/AuthContext";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { DEMO_ACCOUNTS } from "../../../auth/LoginPage";
import { clientHomeAsset, ClientLiveNotification } from "./clientHome.types";
import { prefetchClientTab } from "../../../../utils/prefetch";

interface SpiderClientTopHeaderProps {
  unreadCount?: number;
  notifications?: ClientLiveNotification[];
  onNotificationClick?: (notif: ClientLiveNotification) => void;
  onMarkAllRead?: () => void;
}

export function SpiderClientTopHeader({
  unreadCount = 2,
  notifications = [],
  onNotificationClick,
  onMarkAllRead,
}: SpiderClientTopHeaderProps) {
  const { user, firebaseUser, logout, loginAsDemo } = useAuth();
  const isRealAccount = Boolean(firebaseUser);
  const { lang, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "dashboard";

  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [localNotifs, setLocalNotifs] = useState<ClientLiveNotification[]>(notifications);
  const menuRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalNotifs(notifications);
  }, [notifications]);

  const effectiveUnread = isRealAccount
    ? localNotifs.filter((n) => n.unread).length
    : localNotifs.filter((n) => n.unread).length || (localNotifs.length === 0 ? unreadCount : 0);

  const handleMarkAllRead = () => {
    setLocalNotifs((prev) => prev.map((n) => ({ ...n, unread: false })));
    onMarkAllRead?.();
  };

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
    { id: "dashboard", en: "Home", ar: "الرئيسية" },
    { id: "requests", en: "My orders", ar: "طلباتي" },
    { id: "offers", en: "Offers for you", ar: "عروض لك" },
    { id: "analytics", en: "Insights", ar: "الإحصائيات" },
    { id: "account", en: "Account", ar: "الحساب" },
  ];

  const initials = (() => {
    const name = (user?.displayName || "Nour Hassan").trim();
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase() || "NH";
  })();

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate("/");
  };

  return (
    <header
      className="fixed top-0 inset-x-0 z-50 h-[64px] backdrop-blur-[12px] border-b border-white/10 shadow-[0px_6px_11px_rgba(10,31,61,0.18)]"
      style={{
        backgroundImage:
          "linear-gradient(177.45deg, rgba(8, 29, 56, 0.94) 0%, rgba(6, 21, 43, 0.9) 83.33%)",
      }}
    >
      <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-[32px] flex items-center gap-4 sm:gap-[24px]">
        {/* Mobile Menu Toggle (< md, 390px breakpoint) */}
        <button
          type="button"
          onClick={() => setMobileNavOpen((o) => !o)}
          aria-label={t("Toggle navigation menu", "فتح قائمة التنقل")}
          aria-expanded={mobileNavOpen}
          className="md:hidden w-[36px] h-[36px] rounded-[8px] hover:bg-white/10 flex flex-col items-center justify-center gap-[4.5px] shrink-0 cursor-pointer"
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

        {/* Brand Logo — always "Spider" per Figma Brand/Logo spec */}
        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            navigate("/dashboard?tab=dashboard");
          }}
          className="flex items-center gap-[10px] shrink-0 cursor-pointer focus:outline-none"
        >
          <img
            src={clientHomeAsset("logo-mark-slot-temporary-placeholder.svg")}
            alt="Spider"
            width={28}
            height={28}
            className="w-[28px] h-[28px] shrink-0"
          />
          <span className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-semibold text-[16px] text-white leading-none">
            Spider
          </span>
        </button>

        {/* Main Navigation (Desktop & Tablet >= md) */}
        <nav aria-label="Client navigation" className="hidden md:flex items-center gap-[4px] overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => prefetchClientTab(item.id)}
                onFocus={() => prefetchClientTab(item.id)}
                onClick={() => navigate(`/dashboard?tab=${item.id}`)}
                className={`h-[64px] px-[12px] flex items-center text-[14px] font-bold leading-[22px] whitespace-nowrap transition-colors relative cursor-pointer focus:outline-none ${
                  isActive
                    ? "text-white"
                    : "text-[#94aac8] hover:text-white"
                }`}
              >
                {lang === "ar" ? item.ar : item.en}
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
        <div className="relative shrink-0" ref={bellRef}>
          <button
            type="button"
            onClick={() => setBellOpen((o) => !o)}
            aria-label={t("Notifications", "الإشعارات")}
            className="relative w-[32px] h-[32px] rounded-full hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
          >
            <img
              src={clientHomeAsset("notifications.svg")}
              alt=""
              width={20}
              height={20}
              className="w-[20px] h-[20px]"
            />
            {effectiveUnread > 0 && (
              <span className="absolute top-[4px] end-[4px] w-[7px] h-[7px] rounded-full bg-[#3f9beb] ring-2 ring-[#081d38]" />
            )}
          </button>

          {/* Exact Figma Light Frosted Notifications Popover (1131:116682 EN / 1143:10101 AR) */}
          {bellOpen && (
            <div
              className="absolute end-0 mt-2.5 w-[340px] max-w-[calc(100vw-24px)] rounded-[16px] backdrop-blur-[16px] border border-white/95 shadow-[0px_18px_42px_rgba(10,31,61,0.24)] overflow-hidden z-50 text-[#061426]"
              style={{
                backgroundImage:
                  "linear-gradient(167deg, rgba(255,255,255,0.92) 0%, rgba(242,246,252,0.94) 100%)",
              }}
            >
              <div className="flex items-center justify-between px-[16px] py-[12px] border-b border-[#d0d9e6]/70">
                <span className="text-[16px] font-bold leading-[24px] text-[#061426]">
                  {t("Notifications", "الإشعارات")}
                </span>
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[13px] font-bold text-[#0050c4] hover:text-[#003b94] px-2 py-1 rounded-[6px] hover:bg-[#0050c4]/8 transition-colors cursor-pointer"
                >
                  {t("Mark all read", "تحديد الكل كمقروء")}
                </button>
              </div>
              <div className="divide-y divide-[#d0d9e6]/60 max-h-[300px] overflow-y-auto">
                {localNotifs.length === 0 ? (
                  <p className="text-[13px] text-[#4e5e75] py-6 text-center font-medium">
                    {t("All caught up!", "لا توجد إشعارات جديدة.")}
                  </p>
                ) : (
                  localNotifs.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setLocalNotifs((prev) =>
                          prev.map((x) => (x.id === n.id ? { ...x, unread: false } : x))
                        );
                        setBellOpen(false);
                        onNotificationClick?.(n);
                      }}
                      className={`w-full text-start px-[16px] py-[12px] flex items-start gap-[12px] transition-colors cursor-pointer ${
                        n.unread
                          ? "bg-white/80 hover:bg-white"
                          : "bg-white/40 hover:bg-white/75"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-bold leading-[20px] text-[#061426]">
                          {lang === "ar" ? n.titleAr : n.titleEn}
                        </p>
                        <p className="text-[13px] font-medium leading-[18px] text-[#182436] mt-0.5">
                          {lang === "ar" ? n.bodyAr : n.bodyEn}
                        </p>
                        <p className="text-[12px] font-semibold leading-[16px] text-[#4e5e75] mt-1">
                          {lang === "ar" ? n.timeAr : n.timeEn}
                        </p>
                      </div>
                      {n.unread && (
                        <span className="w-[8px] h-[8px] rounded-full bg-[#2f6bff] shrink-0 mt-1.5" />
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Account Avatar Circle (NH) + Quick Switcher / Sign Out */}
        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={t("Account menu", "قائمة الحساب")}
            className="w-[32px] h-[32px] rounded-[16px] bg-[#3f9beb] hover:bg-[#5eb0f5] text-[#061529] text-[12px] font-semibold leading-[16px] flex items-center justify-center transition-colors cursor-pointer"
          >
            {initials}
          </button>

          {menuOpen && (
            <div className="absolute end-0 mt-2 w-[264px] rounded-[16px] bg-white border border-[#d0d9e6] shadow-2xl p-2 z-50 text-[#061426]">
              <div className="px-3 py-2 border-b border-slate-100">
                <p className="text-[13px] font-bold truncate">
                  {user?.displayName || "Nour Hassan"}
                </p>
                <p className="text-[11px] text-[#4e5e75] truncate font-mono">
                  {user?.email || "nour@atlashomeware.com"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  navigate("/dashboard?tab=account");
                }}
                className="w-full text-start px-3 py-2 mt-1 rounded-[10px] text-[12.5px] font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {t("Account settings", "إعدادات الحساب")}
              </button>

              <div className="mt-1 pt-1.5 border-t border-slate-100">
                <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {t("Switch Demo Role", "تبديل الحساب التجريبي")}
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
                    }}
                    className="w-full text-start px-3 py-1.5 rounded-[8px] text-[12px] hover:bg-slate-100 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-semibold truncate">{acc.name}</span>
                    <span className="text-[10px] font-bold text-[#0f64ae] shrink-0">
                      {lang === "ar" ? acc.badgeAr : acc.badge}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-1 pt-1.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-start px-3 py-2 rounded-[10px] text-[12.5px] font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  {t("Sign out", "تسجيل الخروج")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      {/* Mobile Navigation Drawer (< md, 390px) */}
      {mobileNavOpen && (
        <div
          className="md:hidden border-t border-white/10 px-4 py-3 flex flex-col gap-1 shadow-[0_14px_30px_rgba(6,21,43,0.4)]"
          style={{
            backgroundImage:
              "linear-gradient(177.45deg, rgba(8, 29, 56, 0.98) 0%, rgba(6, 21, 43, 0.98) 100%)",
          }}
        >
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  navigate(`/dashboard?tab=${item.id}`);
                }}
                className={`w-full text-start px-3 py-2.5 rounded-[10px] text-[14px] font-bold transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[#3f9beb]/20 text-white border border-[#3f9beb]/40"
                    : "text-[#94aac8] hover:bg-white/5 hover:text-white"
                }`}
              >
                {lang === "ar" ? item.ar : item.en}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}

/** Exact Figma Glass / Contact Pill (842:80399) */
function GlassContactPill({
  channel,
  label,
  href,
}: {
  channel: "whatsapp" | "call" | "email";
  label: string;
  href: string;
}) {
  const config = {
    whatsapp: {
      bg: "#00a884",
      glow: "shadow-[0px_0px_9px_0px_rgba(0,168,132,0.4)]",
      icon: clientHomeAsset("glyph.svg"),
    },
    call: {
      bg: "#0062e6",
      glow: "shadow-[0px_0px_9px_0px_rgba(0,98,230,0.4)]",
      icon: clientHomeAsset("glyph1.svg"),
    },
    email: {
      bg: "#8a5a00",
      glow: "shadow-[0px_0px_9px_0px_rgba(138,90,0,0.4)]",
      icon: clientHomeAsset("glyph2.svg"),
    },
  }[channel];

  return (
    <a
      href={href}
      target={channel === "whatsapp" ? "_blank" : undefined}
      rel={channel === "whatsapp" ? "noreferrer" : undefined}
      className="group inline-flex items-center gap-[10px] h-[48px] ps-[8px] pe-[18px] rounded-full border border-white/45 backdrop-blur-[8px] shadow-[2px_8px_18px_rgba(3,13,31,0.28)] hover:border-white/75 hover:-translate-y-0.5 transition-all duration-200"
      style={{
        backgroundImage:
          "linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 60%), linear-gradient(90deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.13) 100%)",
      }}
    >
      <span
        className={`relative w-[32px] h-[32px] rounded-full flex items-center justify-center shrink-0 ${config.glow}`}
        style={{ backgroundColor: config.bg }}
      >
        <img src={config.icon} alt="" width={18} height={18} className="w-[18px] h-[18px]" />
        <span className="absolute inset-0 rounded-full shadow-[inset_0px_1px_0px_rgba(255,255,255,0.3)] pointer-events-none" />
      </span>
      <span className="text-[14px] font-bold text-white whitespace-nowrap">{label}</span>
    </a>
  );
}

export function SpiderClientFooter() {
  const { lang, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();

  return (
    <footer
      className="relative w-full border-t border-white/[0.16] pt-[56px] pb-[28px] px-5 sm:px-[32px] overflow-hidden"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 520px 180px at 28% 14%, rgba(16,97,178,0.16), transparent), linear-gradient(164.36deg, rgba(8,29,56,0.96) 0%, rgba(5,18,42,0.98) 83.33%)",
      }}
    >
      <div className="max-w-[1376px] mx-auto flex flex-col gap-[36px] relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 items-start">
          {/* Column 1: Brand + About */}
          <div className="lg:col-span-5 flex flex-col gap-[16px] items-start">
            <div className="flex items-center gap-[10px]">
              <img
                src={clientHomeAsset("logo-mark-slot-temporary-placeholder.svg")}
                alt="Spider"
                width={28}
                height={28}
                className="w-[28px] h-[28px]"
              />
              <span className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-semibold text-[16px] text-white">
                Spider
              </span>
            </div>
            <p className="text-[14px] font-medium leading-[22px] text-[#a9bad2] max-w-[380px]">
              {t(
                "Send your shipment once. Our team matches it with approved freight providers, reviews every offer and sends you the options worth comparing.",
                "أرسل شحنتك مرة واحدة. يطابق فريقنا طلبك مع مقدمي شحن معتمدين، ويراجع كل عرض ويرسل لك أفضل الخيارات للمقارنة."
              )}
            </p>
            <div className="inline-flex items-center px-[12px] py-[7px] rounded-full bg-white/[0.06] border border-white/[0.28]">
              <span className="text-[12px] font-bold text-white whitespace-nowrap">
                {t(
                  "Sea · Air · Road — import and export",
                  "بحري · جوي · بري — استيراد وتصدير"
                )}
              </span>
            </div>
          </div>

          {/* Column 2: Platform */}
          <div className="lg:col-span-2 flex flex-col gap-[14px] items-start">
            <p className="text-[12px] font-bold uppercase tracking-[0.96px] text-[#8cc7ff]">
              {t("Platform", "المنصة")}
            </p>
            {[
              { tab: "dashboard", en: "Home", ar: "الرئيسية" },
              { tab: "requests", en: "My orders", ar: "طلباتي" },
              { tab: "analytics", en: "Insights", ar: "الإحصائيات" },
              { tab: "account", en: "Account", ar: "الحساب" },
            ].map((lnk) => (
              <button
                key={lnk.tab}
                type="button"
                onClick={() => navigate(`/dashboard?tab=${lnk.tab}`)}
                className="text-[14px] font-semibold text-[#d3deec] hover:text-white transition-colors cursor-pointer"
              >
                {lang === "ar" ? lnk.ar : lnk.en}
              </button>
            ))}
          </div>

          {/* Column 3: About */}
          <div className="lg:col-span-2 flex flex-col gap-[14px] items-start">
            <p className="text-[12px] font-bold uppercase tracking-[0.96px] text-[#8cc7ff]">
              {t("About", "عن المنصة")}
            </p>
            {[
              { en: "How it works", ar: "كيف تعمل المنصة" },
              { en: "For providers", ar: "لمقدمي الخدمة" },
              { en: "Freight modes", ar: "أنواع الشحن" },
              { en: "FAQ", ar: "الأسئلة الشائعة" },
            ].map((lnk) => (
              <button
                key={lnk.en}
                type="button"
                onClick={() => navigate("/")}
                className="text-[14px] font-semibold text-[#d3deec] hover:text-white transition-colors cursor-pointer"
              >
                {lang === "ar" ? lnk.ar : lnk.en}
              </button>
            ))}
          </div>

          {/* Column 4: Contact us */}
          <div className="lg:col-span-3 flex flex-col gap-[12px] items-start">
            <p className="text-[12px] font-bold uppercase tracking-[0.96px] text-[#8cc7ff]">
              {t("Contact us", "تواصل معنا")}
            </p>
            <p className="text-[14px] font-medium text-[#a9bad2]">
              {t("Contact our team", "تواصل مع فريقنا")}
            </p>
            <div className="flex flex-col gap-[8px] items-start pt-0.5">
              <GlassContactPill
                channel="whatsapp"
                label={t("WhatsApp", "واتساب")}
                href="https://wa.me/201000000000"
              />
              <GlassContactPill
                channel="call"
                label={t("Call us", "اتصل بنا")}
                href="tel:+201000000000"
              />
              <GlassContactPill
                channel="email"
                label={t("Email", "البريد الإلكتروني")}
                href="mailto:support@eifreight.com"
              />
            </div>
          </div>
        </div>

        {/* Divider */}
        <div
          className="h-px w-full"
          style={{
            backgroundImage:
              "linear-gradient(179.96deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 83.33%)",
          }}
        />

        {/* Legal Row */}
        <div className="flex items-center justify-between gap-4 text-[13px]">
          <p className="font-medium text-[#8094b0]">
            {t("© 2026. All rights reserved.", "© 2026. جميع الحقوق محفوظة.")}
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
