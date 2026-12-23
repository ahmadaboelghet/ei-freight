import React, { useState, useRef, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  useRoleNotifications,
  PlatformNotification,
} from "../../services/notificationService";
import {
  subscribeToRfqs,
  subscribeToClients,
  subscribeToProviders,
  subscribeToAllProactiveOffers,
} from "../../services/rfqService";
import { DEMO_ACCOUNTS } from "../../pages/auth/LoginPage";
import { IconBell, IconLogout } from "../ui/Icons";

const LOGO_URL = `${import.meta.env.BASE_URL}spider/logo-mark.svg`;

export interface BreadcrumbSegment {
  label: string;
  onClick?: () => void;
}

export function AdminSubHeaderBar({
  breadcrumbs,
  rightSlot,
}: {
  breadcrumbs: BreadcrumbSegment[];
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="w-full bg-[#091c34] border-b border-white/10 text-white">
      <div className="max-w-[1440px] mx-auto min-h-[44px] px-4 sm:px-8 py-1.5 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex items-center gap-2 text-[12px]">
          {breadcrumbs.map((seg, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={`${seg.label}-${idx}`}>
                {idx > 0 && <span className="text-[#6d86a6]">›</span>}
                {seg.onClick && !isLast ? (
                  <button
                    type="button"
                    onClick={seg.onClick}
                    className="text-[#8fa7c4] hover:text-white transition-colors cursor-pointer"
                  >
                    {seg.label}
                  </button>
                ) : (
                  <span
                    className={
                      isLast
                        ? "font-semibold text-white"
                        : "text-[#8fa7c4]"
                    }
                  >
                    {seg.label}
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </nav>
        {rightSlot && <div className="flex items-center">{rightSlot}</div>}
      </div>
    </div>
  );
}

export function AdminGlassTopHeader() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, logout, loginAsDemo } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const isOperations =
    (user?.role === "staff" || user?.internalRole === "operations") &&
    user?.role !== "admin" &&
    user?.internalRole !== "super_admin";

  const { notifications, unreadCount, markOneRead, markAllRead } =
    useRoleNotifications({
      uid: user?.uid,
      role: isOperations ? "staff" : "admin",
    });

  const activeTab = searchParams.get("tab") || "dashboard";
  const [rfqCount, setRfqCount] = useState<number>(0);
  const [amendmentCount, setAmendmentCount] = useState<number>(0);
  const [pendingRegCount, setPendingRegCount] = useState<number>(0);
  const [pendingOfferCount, setPendingOfferCount] = useState<number>(0);
  const [showNotif, setShowNotif] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubRfqs = subscribeToRfqs((list) => {
      setRfqCount(list.length);
      setAmendmentCount(
        list.filter((r) => {
          const st = r.amendmentRequest?.status;
          return (
            st === "pending_authorization" ||
            st === "editing_approved" ||
            st === "pending_review" ||
            st === "returned_for_correction"
          );
        }).length
      );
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
    const unsubProactive = subscribeToAllProactiveOffers((list) => {
      setPendingOfferCount(
        list.filter(
          (o) =>
            o.offerType !== "price_list" &&
            o.status === "pending_admin_review"
        ).length
      );
    });
    return () => {
      unsubRfqs();
      unsubClients();
      unsubProviders();
      unsubProactive();
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node))
        setShowNotif(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node))
        setShowAccount(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const navItems: {
    id: string;
    labelEn: string;
    labelAr: string;
    badge?: number;
  }[] = isOperations
    ? [
        { id: "dashboard", labelEn: "Operations desk", labelAr: "مكتب العمليات" },
        { id: "requests", labelEn: "RFQ pipeline", labelAr: "مسار الطلبات" },
        {
          id: "amendments",
          labelEn: "Amendment requests",
          labelAr: "طلبات التعديل",
          badge: amendmentCount,
        },
        { id: "providers", labelEn: "Providers", labelAr: "مزودو الخدمة" },
        { id: "clients", labelEn: "Clients", labelAr: "العملاء" },
        { id: "account", labelEn: "Account", labelAr: "الحساب" },
      ]
    : [
        { id: "dashboard", labelEn: "Command center", labelAr: "مركز القيادة" },
        { id: "analytics", labelEn: "Analytics", labelAr: "التحليلات" },
        {
          id: "requests",
          labelEn: "RFQ pipeline",
          labelAr: "مسار الطلبات",
          badge: rfqCount,
        },
        {
          id: "provider-offers",
          labelEn: "Provider offers",
          labelAr: "عروض المزودين",
          badge: pendingOfferCount,
        },
        {
          id: "registrations",
          labelEn: "Registration requests",
          labelAr: "طلبات التسجيل",
          badge: pendingRegCount,
        },
        { id: "providers", labelEn: "Providers", labelAr: "مزودو الخدمة" },
        { id: "clients", labelEn: "Clients", labelAr: "العملاء" },
        {
          id: "locations",
          labelEn: "Locations & countries",
          labelAr: "المواقع والدول",
        },
      ];

  const handleTabSelect = (id: string) => {
    setSearchParams({ tab: id });
  };

  const handleOpenNotification = (n: PlatformNotification) => {
    markOneRead(n.id);
    setShowNotif(false);
    if (n.type?.includes("kyc") || n.type?.includes("account") || n.type?.includes("reg")) {
      setSearchParams({ tab: "registrations" });
    } else if (n.entityId) {
      setSearchParams({ tab: "requests", rfqId: n.entityId });
    } else {
      setSearchParams({ tab: "requests" });
    }
  };

  const formatNotifDate = (ms?: number) => {
    if (!ms) return "";
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const initials = isOperations
    ? "OP"
    : (user?.displayName || user?.email || "IA")
        .split(/[\s@._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase() || "")
        .join("") || "IA";

  return (
    <header className="fixed top-0 inset-x-0 z-40 h-[64px] bg-[#061426] border-b border-white/10 text-white">
      <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-4">
        {/* Brand + Nav */}
        <div className="flex items-center gap-7 min-w-0">
          <button
            type="button"
            onClick={() => handleTabSelect("dashboard")}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-[8px] bg-[#1a3353] border border-white/10 flex items-center justify-center">
              <img
                src={LOGO_URL}
                alt="Spider"
                className="w-4 h-4 brightness-0 invert opacity-90"
              />
            </span>
            <span className="text-[16px] font-bold tracking-tight text-white">
              Spider
            </span>
          </button>

          <nav className="hidden xl:flex items-center gap-1 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSelect(item.id)}
                  className={`relative h-[64px] px-3.5 flex items-center gap-2 text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? "text-white font-bold"
                      : "text-[#9cb1c9] font-medium hover:text-white"
                  }`}
                >
                  <span>{lang === "ar" ? item.labelAr : item.labelEn}</span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#1a3352] text-[#d6e4f5] leading-none">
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

          {/* Notifications (Figma 1410:22589) */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setShowNotif((v) => !v)}
              aria-label={t("Notifications", "الإشعارات")}
              className="relative w-9 h-9 rounded-full flex items-center justify-center text-[#c5d4e6] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <IconBell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#3f9beb] ring-2 ring-[#061426]" />
              )}
            </button>

            {showNotif && (
              <div className="absolute end-0 mt-2 w-[340px] rounded-[16px] bg-white text-[#061426] shadow-[0_20px_48px_rgba(6,20,38,0.22)] border border-[#e2e8f0] overflow-hidden z-50">
                <div className="px-4 py-3.5 border-b border-[#e9eef5] flex items-center justify-between">
                  <span className="text-[14px] font-extrabold text-[#061426]">
                    {t("Notifications", "الإشعارات")}
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => markAllRead()}
                      className="text-[12px] font-bold text-[#0062e6] hover:underline cursor-pointer"
                    >
                      {t("Mark all read", "تحديد الكل كمقروء")}
                    </button>
                  )}
                </div>
                <div className="max-h-[360px] overflow-y-auto divide-y divide-[#eef2f7]">
                  {notifications.length === 0 ? (
                    <p className="p-6 text-center text-[12px] text-[#64748b]">
                      {t("No notifications yet", "لا توجد إشعارات حتى الآن")}
                    </p>
                  ) : (
                    notifications.slice(0, 10).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => handleOpenNotification(n)}
                        className={`relative w-full text-start px-4 py-3.5 hover:bg-[#f8fafc] transition-colors cursor-pointer ${
                          !n.read ? "bg-[#eef5ff]" : "bg-white"
                        }`}
                      >
                        {!n.read && (
                          <span className="absolute top-4 end-4 w-2 h-2 rounded-full bg-[#3f9beb]" />
                        )}
                        <p className="text-[13px] font-bold text-[#061426] pe-4">
                          {lang === "ar" ? n.titleAr || n.title : n.title}
                        </p>
                        <p className="text-[12px] text-[#475569] mt-1 leading-[18px] line-clamp-2">
                          {lang === "ar" ? n.bodyAr || n.body : n.body}
                        </p>
                        <p className="text-[11px] text-[#64748b] mt-1.5">
                          {formatNotifDate(n.createdAtMs)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Account Avatar */}
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => setShowAccount((v) => !v)}
              aria-label={t("Account menu", "قائمة الحساب")}
              className="w-9 h-9 rounded-full bg-[#3f9beb] text-[#061426] text-[12px] font-extrabold flex items-center justify-center shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
            >
              {initials}
            </button>

            {showAccount && (
              <div className="absolute end-0 mt-2 w-[240px] rounded-[16px] bg-white text-[#061426] shadow-[0_20px_48px_rgba(6,20,38,0.22)] border border-[#e2e8f0] overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#f1f5f9]">
                  <p className="text-[13px] font-bold truncate">
                    {user?.displayName || "Admin"}
                  </p>
                  <p className="text-[11px] text-[#64748b] truncate">
                    {user?.email}
                  </p>
                </div>

                {DEMO_ACCOUNTS && DEMO_ACCOUNTS.length > 0 && (
                  <div className="py-1.5 border-b border-[#f1f5f9]">
                    <p className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                      {t("Switch workspace", "تبديل الحساب")}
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
                            internalRole:
                              "internalRole" in acc ? acc.internalRole : undefined,
                          });
                          setShowAccount(false);
                          navigate("/dashboard");
                        }}
                        className="w-full text-start px-4 py-1.5 text-[12px] text-[#334155] hover:bg-[#f8fafc] flex items-center justify-between cursor-pointer"
                      >
                        <span className="truncate">{acc.company}</span>
                        <span className="text-[10px] font-semibold uppercase text-[#64748b]">
                          {acc.role}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowAccount(false);
                    handleTabSelect(isOperations ? "account" : "demo");
                  }}
                  className="w-full text-start px-4 py-2.5 text-[12px] font-medium text-[#061426] hover:bg-[#f8fafc] cursor-pointer"
                >
                  {isOperations
                    ? t("Operations profile", "ملف العمليات")
                    : t("Demo & Seed Controls", "أدوات التجربة والبيانات")}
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
                isActive
                  ? "bg-[#0062e6] text-white"
                  : "text-[#9cb1c9] hover:text-white"
              }`}
            >
              {lang === "ar" ? item.labelAr : item.labelEn}
              {typeof item.badge === "number" && item.badge > 0
                ? ` (${item.badge})`
                : ""}
            </button>
          );
        })}
      </div>
    </header>
  );
}

export function AdminGlassFooter() {
  const [, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();

  const isOperations =
    (user?.role === "staff" || user?.internalRole === "operations") &&
    user?.role !== "admin" &&
    user?.internalRole !== "super_admin";

  const links = isOperations
    ? [
        { id: "dashboard", labelEn: "Operations desk", labelAr: "مكتب العمليات" },
        { id: "requests", labelEn: "RFQ pipeline", labelAr: "مسار الطلبات" },
        { id: "providers", labelEn: "Providers", labelAr: "مزودو الخدمة" },
        { id: "clients", labelEn: "Clients", labelAr: "العملاء" },
        { id: "account", labelEn: "Account", labelAr: "الحساب" },
      ]
    : [
        { id: "dashboard", labelEn: "Command center", labelAr: "مركز القيادة" },
        { id: "analytics", labelEn: "Analytics", labelAr: "التحليلات" },
        { id: "requests", labelEn: "RFQ pipeline", labelAr: "مسار الطلبات" },
        {
          id: "registrations",
          labelEn: "Registration requests",
          labelAr: "طلبات التسجيل",
        },
        { id: "providers", labelEn: "Providers", labelAr: "مزودو الخدمة" },
        { id: "clients", labelEn: "Clients", labelAr: "العملاء" },
        {
          id: "locations",
          labelEn: "Locations & countries",
          labelAr: "المواقع والدول",
        },
      ];

  return (
    <footer className="bg-[#061426] text-[#9cb1c9] border-t border-white/10 mt-14">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-7 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-[7px] bg-[#1a3353] flex items-center justify-center">
              <img
                src={LOGO_URL}
                alt="Spider"
                className="w-3.5 h-3.5 brightness-0 invert opacity-90"
              />
            </span>
            <span className="text-[15px] font-bold text-white">Spider</span>
            <span className="px-3.5 py-1 rounded-full bg-[#0f243e] border border-white/10 text-[11px] font-medium text-[#c5d4e6]">
              {t(
                "Sea · Air · Road — Import and export",
                "بحري · جوي · بري — استيراد وتصدير"
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-[12px] font-medium text-[#c5d4e6]">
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

        <div className="pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-[#7f97b2]">
          <span>
            {t("© 2026. All rights reserved.", "© 2026. جميع الحقوق محفوظة.")}
          </span>
          <button
            type="button"
            onClick={toggleLanguage}
            className="text-[#c5d4e6] hover:text-white transition-colors cursor-pointer"
          >
            {lang === "ar" ? "English" : "العربية"}
          </button>
        </div>
      </div>
    </footer>
  );
}
