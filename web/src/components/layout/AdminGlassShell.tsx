import React, { useState, useRef, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { useRoleNotifications } from "../../services/notificationService";
import { subscribeToRfqs, subscribeToClients, subscribeToProviders } from "../../services/rfqService";
import { IconBell, IconLogout } from "../ui/Icons";

const LOGO_URL = `${import.meta.env.BASE_URL}spider/logo-mark.svg`;

export function AdminGlassTopHeader() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const { notifications, unreadCount, markOneRead, markAllRead } = useRoleNotifications({
    uid: user?.uid,
    role: "admin",
  });

  const activeTab = searchParams.get("tab") || "dashboard";
  const [rfqCount, setRfqCount] = useState<number>(0);
  const [pendingRegCount, setPendingRegCount] = useState<number>(0);
  const [showNotif, setShowNotif] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubRfqs = subscribeToRfqs((list) => {
      setRfqCount(list.length);
    });
    let pendingClients = 0;
    let pendingProviders = 0;
    const unsubClients = subscribeToClients((list) => {
      pendingClients = list.filter((c) => c.status === "pending_approval").length;
      setPendingRegCount(pendingClients + pendingProviders);
    });
    const unsubProviders = subscribeToProviders((list) => {
      pendingProviders = list.filter((p) => p.status === "pending_approval").length;
      setPendingRegCount(pendingClients + pendingProviders);
    });
    return () => {
      unsubRfqs();
      unsubClients();
      unsubProviders();
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotif(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setShowAccount(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const navItems: { id: string; labelEn: string; labelAr: string; badge?: number }[] = [
    { id: "dashboard", labelEn: "Command center", labelAr: "مركز القيادة" },
    { id: "analytics", labelEn: "Analytics", labelAr: "التحليلات" },
    { id: "requests", labelEn: "RFQ pipeline", labelAr: "مسار الطلبات", badge: rfqCount },
    { id: "registrations", labelEn: "Registration requests", labelAr: "طلبات التسجيل", badge: pendingRegCount },
    { id: "providers", labelEn: "Providers", labelAr: "مزودو الخدمة" },
    { id: "clients", labelEn: "Clients", labelAr: "العملاء" },
    { id: "locations", labelEn: "Locations & countries", labelAr: "المواقع والدول" },
  ];

  const handleTabSelect = (id: string) => {
    setSearchParams({ tab: id });
  };

  const initials = (user?.displayName || user?.email || "IA")
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || "")
    .join("") || "IA";

  return (
    <header className="fixed top-0 inset-x-0 z-40 h-[64px] bg-[#061426] border-b border-white/10 text-white">
      <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Brand + Nav */}
        <div className="flex items-center gap-6 min-w-0">
          <button
            type="button"
            onClick={() => handleTabSelect("dashboard")}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-[8px] bg-[#163150] border border-white/10 flex items-center justify-center">
              <img src={LOGO_URL} alt="Spider" className="w-4 h-4 brightness-0 invert" />
            </span>
            <span className="text-[16px] font-bold tracking-tight text-white">Spider</span>
          </button>

          <nav className="hidden xl:flex items-center gap-1 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSelect(item.id)}
                  className={`relative h-[64px] px-3 flex items-center gap-2 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isActive ? "text-white font-semibold" : "text-[#9cb1c9] hover:text-white"
                  }`}
                >
                  <span>{lang === "ar" ? item.labelAr : item.labelEn}</span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#1a3352] text-[#d6e4f5]">
                      {item.badge}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute bottom-0 inset-x-2 h-[2.5px] bg-[#3f9beb] rounded-t-full" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-[#c5d4e6] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {lang === "ar" ? "English" : "العربية"}
          </button>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setShowNotif((v) => !v)}
              aria-label={t("Notifications", "الإشعارات")}
              className="relative w-9 h-9 rounded-full flex items-center justify-center text-[#c5d4e6] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <IconBell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#ef4444] ring-2 ring-[#061426]" />
              )}
            </button>

            {showNotif && (
              <div className="absolute end-0 mt-2 w-[320px] rounded-2xl bg-white text-[#061426] shadow-2xl border border-[#e2e8f0] overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#f1f5f9] flex items-center justify-between">
                  <span className="text-[13px] font-bold">{t("Notifications", "الإشعارات")}</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => markAllRead()}
                      className="text-[11px] font-semibold text-[#0062e6] hover:underline cursor-pointer"
                    >
                      {t("Mark all read", "تحديد الكل كمقروء")}
                    </button>
                  )}
                </div>
                <div className="max-h-[300px] overflow-y-auto divide-y divide-[#f1f5f9]">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-center text-[12px] text-[#64748b]">
                      {t("No notifications yet", "لا توجد إشعارات")}
                    </p>
                  ) : (
                    notifications.slice(0, 8).map((n: any) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markOneRead(n.id);
                          setShowNotif(false);
                        }}
                        className={`w-full text-start px-4 py-3 hover:bg-[#f8fafc] transition-colors cursor-pointer ${
                          !n.read ? "bg-[#eff6ff]/60" : ""
                        }`}
                      >
                        <p className="text-[12px] font-semibold text-[#061426]">{n.title}</p>
                        <p className="text-[11px] text-[#64748b] mt-0.5 line-clamp-2">{n.body}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Account */}
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => setShowAccount((v) => !v)}
              className="w-9 h-9 rounded-full bg-[#3f9beb] text-[#061426] text-[12px] font-extrabold flex items-center justify-center shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
            >
              {initials}
            </button>

            {showAccount && (
              <div className="absolute end-0 mt-2 w-[220px] rounded-2xl bg-white text-[#061426] shadow-2xl border border-[#e2e8f0] overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#f1f5f9]">
                  <p className="text-[13px] font-bold truncate">{user?.displayName || "Admin"}</p>
                  <p className="text-[11px] text-[#64748b] truncate">{user?.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowAccount(false);
                    handleTabSelect("demo");
                  }}
                  className="w-full text-start px-4 py-2.5 text-[12px] font-medium text-[#061426] hover:bg-[#f8fafc] cursor-pointer"
                >
                  {t("Demo & Seed Controls", "أدوات التجربة والبيانات")}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setShowAccount(false);
                    await logout();
                    navigate("/login");
                  }}
                  className="w-full text-start px-4 py-2.5 text-[12px] font-semibold text-[#dc2626] hover:bg-[#fef2f2] flex items-center gap-2 border-t border-[#f1f5f9] cursor-pointer"
                >
                  <IconLogout className="w-4 h-4" />
                  <span>{t("Sign out", "تسجيل الخروج")}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile / Tablet compact tab bar */}
      <div className="xl:hidden bg-[#0a1d36] border-b border-white/10 px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabSelect(item.id)}
              className={`px-3 py-1 rounded-full text-[12px] font-semibold whitespace-nowrap cursor-pointer ${
                isActive ? "bg-[#0062e6] text-white" : "text-[#9cb1c9] hover:text-white"
              }`}
            >
              {lang === "ar" ? item.labelAr : item.labelEn}
              {typeof item.badge === "number" && item.badge > 0 ? ` (${item.badge})` : ""}
            </button>
          );
        })}
      </div>
    </header>
  );
}

export function AdminGlassFooter() {
  const [, setSearchParams] = useSearchParams();
  const { lang, toggleLanguage, t } = useLanguage();

  const links = [
    { id: "dashboard", labelEn: "Command center", labelAr: "مركز القيادة" },
    { id: "analytics", labelEn: "Analytics", labelAr: "التحليلات" },
    { id: "requests", labelEn: "RFQ pipeline", labelAr: "مسار الطلبات" },
    { id: "registrations", labelEn: "Registration requests", labelAr: "طلبات التسجيل" },
    { id: "providers", labelEn: "Providers", labelAr: "مزودو الخدمة" },
    { id: "clients", labelEn: "Clients", labelAr: "العملاء" },
    { id: "locations", labelEn: "Locations & countries", labelAr: "المواقع والدول" },
  ];

  return (
    <footer className="bg-[#061426] text-[#9cb1c9] border-t border-white/10 mt-12">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-[7px] bg-[#163150] flex items-center justify-center">
              <img src={LOGO_URL} alt="Spider" className="w-3.5 h-3.5 brightness-0 invert" />
            </span>
            <span className="text-[14px] font-bold text-white">Spider</span>
            <span className="px-3 py-1 rounded-full bg-[#0f243e] border border-white/10 text-[11px] font-medium text-[#c5d4e6]">
              {t("Sea · Air · Road — Import and export", "بحري · جوي · بري — استيراد وتصدير")}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[12px]">
            {links.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  setSearchParams({ tab: l.id });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="hover:text-white transition-colors cursor-pointer"
              >
                {lang === "ar" ? l.labelAr : l.labelEn}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-white/10 flex items-center justify-between text-[11px]">
          <span>{t("© 2026. All rights reserved.", "© 2026. جميع الحقوق محفوظة.")}</span>
          <button
            type="button"
            onClick={toggleLanguage}
            className="hover:text-white transition-colors cursor-pointer"
          >
            {lang === "ar" ? "English" : "العربية"}
          </button>
        </div>
      </div>
    </footer>
  );
}
