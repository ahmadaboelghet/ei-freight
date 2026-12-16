/**
 * @file src/pages/dashboard/ClientDashboard.tsx
 * @description Comprehensive, pixel-perfect Client Workspace matching the EI Freight prototype:
 *              - Exact 4 Tabs:
 *                1. الرئيسية (Home / Quotation Action Banner + Limit Alert + Requests + Savings)
 *                2. طلباتي (My Requests with Search & Transport Mode Filters)
 *                3. لوحة المعلومات (Information Dashboard with 4 Metric Cards + Recent Activity + Savings)
 *                4. الحساب (Company Profile Banner + Verified KYC Details)
 *              - Interactive Quote Comparison & RFQ Detail Modal
 *              - Backed by live Firebase Firestore subscriptions & fallback seed data
 */

import React, { useState, useEffect, useMemo, Suspense, lazy } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  subscribeToRfqs,
  subscribeToLocations,
  awardQuote,
  INITIAL_SEEDED_RFQS,
} from "../../services/rfqService";
import { registerMasterLocations } from "../../services/portAirportService";
import { RfqRecord } from "../../types/domain";
import { SpiderClientHomeView } from "./client/home/SpiderClientHomeView";
import {
  FIGMA_CLIENT_HOME_REQUESTS,
  mapRfqToClientCard,
} from "./client/home/clientHome.types";
import { ClientHomeToastKind } from "./client/home/ClientHomeStateOverlays";
import {
  ClientHomeLoadingSkeleton,
  ClientRequestDetailSkeleton,
} from "./client/shared/ClientSystemStates";
import {
  computeClientMonthlyQuota,
  computeClientValidSavings,
  getClientVisibleQuotes,
  loadClientDrafts,
  SavedClientDraft,
  useClientNotifications,
} from "./client/shared/clientLogic";

const SpiderMyRequestsView = lazy(() =>
  import("./client/my-requests/SpiderMyRequestsView").then((m) => ({
    default: m.SpiderMyRequestsView,
  }))
);
const SpiderRequestDetailView = lazy(() =>
  import("./client/request-detail/SpiderRequestDetailView").then((m) => ({
    default: m.SpiderRequestDetailView,
  }))
);
const SpiderClientAccountView = lazy(() =>
  import("./client/account/SpiderClientAccountView").then((m) => ({
    default: m.SpiderClientAccountView,
  }))
);
const SpiderOffersForYouView = lazy(() =>
  import("./client/offers/SpiderOffersForYouView").then((m) => ({
    default: m.SpiderOffersForYouView,
  }))
);
const SpiderNewRequestPopup = lazy(() =>
  import("./client/new-request/SpiderNewRequestPopup").then((m) => ({
    default: m.SpiderNewRequestPopup,
  }))
);
import { IconClose, IconClock, IconStar } from "../../components/ui/Icons";
import { clsx } from "clsx";

export function ClientDashboard() {
  const { user, firebaseUser, refreshProfile } = useAuth();
  const isRealAccount = Boolean(firebaseUser);
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  // ── Tab Management ──
  // 5 tabs: dashboard (الرئيسية), requests (طلباتي), offers (عروض لك), analytics (لوحة المعلومات), account (الحساب)
  const activeTab = searchParams.get("tab") || "dashboard";
  const initialSearchQuery = searchParams.get("q") || "";

  const setTab = (
    tab: "dashboard" | "requests" | "offers" | "analytics" | "account"
  ) => {
    setSearchParams({ tab });
  };

  // Sync live Firestore Master Locations into portAirportService
  useEffect(() => {
    const unsub = subscribeToLocations((locs) => {
      registerMasterLocations(locs);
    });
    return unsub;
  }, []);

  // ── Live Firestore RFQs ──
  const [allRfqs, setAllRfqs] = useState<RfqRecord[]>(() =>
    firebaseUser ? [] : INITIAL_SEEDED_RFQS
  );
  const [loading, setLoading] = useState(() => Boolean(firebaseUser));

  useEffect(() => {
    // Demo mode: instant 0ms local showcase data (no Firestore round-trip)
    if (!firebaseUser || !user?.uid) {
      setAllRfqs(INITIAL_SEEDED_RFQS);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeToRfqs(
      (data) => {
        setAllRfqs(data);
        setLoading(false);
      },
      undefined,
      user.uid
    );
    return unsub;
  }, [firebaseUser, user?.uid]);

  // Filter RFQs for current Client:
  // - Real Firebase accounts see ONLY their own Firestore RFQs (starts clean at 0)
  // - Demo accounts see the Atlas Homeware showcase dataset
  const clientRfqs = useMemo(() => {
    if (isRealAccount) {
      if (!user?.uid) return [];
      return allRfqs.filter(
        (r) => r.client === user.uid || r.clientName === user.email
      );
    }

    const list = allRfqs.filter((r) => {
      if (user?.email && r.client === user.uid) return true;
      const comp = (r.clientCompany || "").toLowerCase();
      const name = (r.clientName || "").toLowerCase();
      return (
        r.client === "client-atlas" ||
        comp.includes("atlas") ||
        name.includes("nour") ||
        r.id.startsWith("REQ-P-") ||
        r.id === "RFQ-1048"
      );
    });
    return list.length > 0
      ? list
      : INITIAL_SEEDED_RFQS.filter((r) => r.client === "client-atlas" || r.id === "RFQ-1048");
  }, [allRfqs, user, isRealAccount]);

  // ── Selected RFQ Detail View ──
  const selectedRfqId = searchParams.get("rfqId");
  const selectedRfq = useMemo(() => {
    if (!selectedRfqId) return null;
    return allRfqs.find((r) => r.id === selectedRfqId) || null;
  }, [allRfqs, selectedRfqId]);

  const openRfqDetail = (id: string) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("rfqId", id);
    setSearchParams(nextParams);
  };

  const closeRfqDetail = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("rfqId");
    setSearchParams(nextParams);
  };

  // ── Modals & Interactive State ──
  const [selectedRfqModal, setSelectedRfqModal] = useState<RfqRecord | null>(null);
  const [showCreateRfqModal, setShowCreateRfqModal] = useState(false);
  const [resumingDraft, setResumingDraft] = useState<SavedClientDraft | null>(null);
  const [savedDrafts, setSavedDrafts] = useState<SavedClientDraft[]>(() =>
    loadClientDrafts(user?.uid)
  );
  const [quotesModalOpen, setQuotesModalOpen] = useState(false);
  const [awardingQuoteId, setAwardingQuoteId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [homeToastKind, setHomeToastKind] = useState<ClientHomeToastKind | null>(null);

  // Reload drafts when active user changes
  useEffect(() => {
    setSavedDrafts(loadClientDrafts(user?.uid));
  }, [user?.uid]);

  // Live Firestore notifications synced with Cloud Function markNotificationsRead
  const {
    notifications: clientNotifications,
    markOneRead: markNotificationRead,
    markAllRead: markAllNotificationsRead,
  } = useClientNotifications(user?.uid, !isRealAccount);

  // Savings time filter in "لوحة المعلومات"
  const [savingsTimeFilter, setSavingsTimeFilter] = useState<"all" | "year" | "month">("all");

  // Real dynamic Monthly Quota & Savings calculations (Prototype Business Rules)
  const quota = useMemo(
    () => computeClientMonthlyQuota(user, clientRfqs, isRealAccount),
    [user, clientRfqs, isRealAccount]
  );

  const allTimeSavings = useMemo(
    () => computeClientValidSavings(clientRfqs, "all"),
    [clientRfqs]
  );

  const filteredSavings = useMemo(
    () => computeClientValidSavings(clientRfqs, savingsTimeFilter),
    [clientRfqs, savingsTimeFilter]
  );

  // Live KPI counts for Insights tab
  const quotesReadyCount = useMemo(
    () =>
      clientRfqs.filter(
        (r) =>
          (r.status === "offers_sent" || r.offersSentToClient) &&
          getClientVisibleQuotes(r).length > 0 &&
          r.status !== "selected" &&
          r.status !== "awarded" &&
          r.status !== "in_progress" &&
          r.status !== "completed" &&
          r.status !== "cancelled"
      ).length,
    [clientRfqs]
  );

  const inProgressCount = useMemo(
    () =>
      clientRfqs.filter(
        (r) =>
          r.status === "selected" ||
          r.status === "awarded" ||
          r.status === "in_progress"
      ).length,
    [clientRfqs]
  );

  // Previous shipments for cloning inside New Request Popup (real RFQs for real users; showcase in demo)
  const previousShipmentsForPopup = useMemo(() => {
    const liveMapped = clientRfqs.map(mapRfqToClientCard);
    if (isRealAccount) return liveMapped;
    const ids = new Set(liveMapped.map((c) => c.id));
    return [
      ...liveMapped,
      ...FIGMA_CLIENT_HOME_REQUESTS.filter((f) => !ids.has(f.id)),
    ];
  }, [clientRfqs, isRealAccount]);

  const handleOpenNewRequest = () => {
    setResumingDraft(null);
    setShowCreateRfqModal(true);
  };

  const handleResumeDraft = (draft: SavedClientDraft) => {
    setResumingDraft(draft);
    setShowCreateRfqModal(true);
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleAwardQuote = async (rfqId: string, quoteId: string) => {
    setAwardingQuoteId(quoteId);
    try {
      await awardQuote(rfqId, quoteId);
      showToast(t("Quote successfully awarded!", "تم اعتماد وترسية عرض السعر بنجاح!"));
      setQuotesModalOpen(false);
      setSelectedRfqModal(null);
    } catch (err) {
      console.error(err);
      alert("Error awarding quote");
    } finally {
      setAwardingQuoteId(null);
    }
  };

  const renderModeBadge = (mode: string) => {
    switch (mode) {
      case "air":
        return <span className="inline-flex items-center gap-1 font-semibold text-slate-700">✈️ {t("Air", "جوي")}</span>;
      case "road":
        return <span className="inline-flex items-center gap-1 font-semibold text-slate-700">🚛 {t("Road", "بري")}</span>;
      default:
        return <span className="inline-flex items-center gap-1 font-semibold text-slate-700">⚓ {t("Sea", "بحري")}</span>;
    }
  };

  const isHomeCanvas =
    Boolean(selectedRfqId) ||
    activeTab === "dashboard" ||
    activeTab === "requests" ||
    activeTab === "offers" ||
    activeTab === "account";

  return (
    <div
      className={
        isHomeCanvas
          ? "w-full"
          : "space-y-8 max-w-[1376px] mx-auto px-4 sm:px-[32px] py-[28px] pb-16"
      }
    >
      {/* ── Toast Notification ── */}
      {toastMsg && (
        <div className="fixed bottom-6 end-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-slate-700 animate-bounce">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          <span className="text-sm font-bold">{toastMsg}</span>
        </div>
      )}

      {/* ── Selected Request Detail Workspace (Figma Section 1154:129519) ── */}
      {selectedRfqId ? (
        loading && isRealAccount ? (
          <ClientRequestDetailSkeleton />
        ) : (
          <Suspense fallback={<ClientRequestDetailSkeleton />}>
            <SpiderRequestDetailView
              rfqId={selectedRfqId}
              liveRfq={selectedRfq}
              isDemoMode={!isRealAccount}
              accountStatus={user?.status}
              onBack={closeRfqDetail}
              onNavigateToAccount={() => setSearchParams({ tab: "account" })}
              onQuickSearch={(q) => setSearchParams({ tab: "requests", q })}
              onAwardQuote={handleAwardQuote}
            />
          </Suspense>
        )
      ) : (
        <>
          {/* ─────────────────────────────────────────────────────────────
              TAB 1: الرئيسية (Spider Client Home — Figma 1131:113353)
          ───────────────────────────────────────────────────────────── */}
          {activeTab === "dashboard" &&
            (loading && isRealAccount ? (
              <ClientHomeLoadingSkeleton />
            ) : (
              <SpiderClientHomeView
                liveRfqs={clientRfqs}
                savedDrafts={savedDrafts}
                notifications={clientNotifications}
                isDemoMode={!isRealAccount}
                onOpenRfq={openRfqDetail}
                onResumeDraft={handleResumeDraft}
                onMarkNotificationRead={markNotificationRead}
                onNewRequest={handleOpenNewRequest}
                onViewAllRequests={() => setTab("requests")}
                remainingRequests={quota.remainingRequests}
                monthlyLimit={quota.monthlyLimit}
                validSavingsLabel={allTimeSavings.formattedLabel}
                accountStatus={user?.status}
                toastKind={homeToastKind}
                onDismissToast={() => setHomeToastKind(null)}
              />
            ))}

      {/* ─────────────────────────────────────────────────────────────
          TAB 2: طلباتي (Spider My Requests — Figma Section 1149:6412)
      ───────────────────────────────────────────────────────────── */}
      {activeTab === "requests" &&
        (loading && isRealAccount ? (
          <ClientHomeLoadingSkeleton />
        ) : (
          <Suspense fallback={<ClientHomeLoadingSkeleton />}>
            <SpiderMyRequestsView
              liveRfqs={clientRfqs}
              savedDrafts={savedDrafts}
              notifications={clientNotifications}
              isDemoMode={!isRealAccount}
              onOpenRfq={openRfqDetail}
              onResumeDraft={handleResumeDraft}
              onMarkNotificationRead={markNotificationRead}
              onMarkAllNotificationsRead={markAllNotificationsRead}
              onNewRequest={handleOpenNewRequest}
              initialSearchQuery={initialSearchQuery}
            />
          </Suspense>
        ))}

      {/* ─────────────────────────────────────────────────────────────
          TAB 2B: عروض لك (Spider Offers for you — Figma 4026:50687 / 4026:51043)
      ───────────────────────────────────────────────────────────── */}
      {activeTab === "offers" && (
        <Suspense fallback={<ClientHomeLoadingSkeleton />}>
          <SpiderOffersForYouView
            userId={user?.uid}
            isDemoMode={!isRealAccount}
            onEditPreferences={() =>
              setSearchParams({ tab: "account", editPrefs: "1" })
            }
          />
        </Suspense>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 3: لوحة المعلومات (Analytics / Information Dashboard)
      ───────────────────────────────────────────────────────────── */}
      {activeTab === "analytics" && (
        <div className="space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {t("Information Dashboard", "لوحة المعلومات")}
            </h1>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              {t("Usage and performance of your company requests.", "استخدام وأداء طلبات شركتك.")}
            </p>
          </div>

          {/* 4 Live Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 block mb-2">
                {t("Monthly Limit", "الحد الشهري")}
              </span>
              <div className="text-3xl font-black text-slate-900 tracking-tight">
                {quota.isUnlimited
                  ? t("Unlimited", "غير محدود")
                  : `${quota.monthlyUsed} / ${quota.monthlyLimit}`}
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {quota.isUnlimited
                  ? t("No monthly cap active", "لا يوجد حد شهري مفعل")
                  : t(
                      `${quota.remainingRequests} non-converted requests available`,
                      `${quota.remainingRequests} طلبات غير محوّلة متاحة`
                    )}
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 block mb-2">
                {t("Total Requests", "إجمالي الطلبات")}
              </span>
              <div className="text-3xl font-black text-slate-900 tracking-tight">
                {clientRfqs.length}
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {t("Visible to your company only", "مرئية لشركتك فقط")}
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 block mb-2">
                {t("Quotes Ready", "العروض جاهزة")}
              </span>
              <div className="text-3xl font-black text-slate-900 tracking-tight">
                {quotesReadyCount}
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {t("Anonymized & reviewed", "مجهولة الهوية وتمت مراجعتها")}
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 block mb-2">
                {t("In Progress", "قيد التنفيذ")}
              </span>
              <div className="text-3xl font-black text-slate-900 tracking-tight">
                {inProgressCount}
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {t("Executed outside platform via EI Freight", "تُستكمل خارج المنصة عبر EI Freight")}
              </span>
            </div>
          </div>

          {/* Section: النشاط الأخير (Live Recent Activity) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">
              {t("Recent Activity", "النشاط الأخير")}
            </h3>

            {clientRfqs.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                {t(
                  "No freight requests yet. Submit your first request to track live activity here.",
                  "لا توجد طلبات شحن بعد. أرسل أول طلب شحن لمتابعة النشاط المباشر هنا."
                )}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {clientRfqs.slice(0, 6).map((rfq) => {
                  const mapped = mapRfqToClientCard(rfq);
                  return (
                    <button
                      key={rfq.id}
                      type="button"
                      onClick={() => openRfqDetail(rfq.id)}
                      className="w-full flex items-center justify-between gap-3 text-xs py-2.5 hover:bg-slate-50 px-2 rounded-lg transition-colors text-start cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                        <span className="font-bold text-slate-800 truncate">
                          {rfq.id} · {rfq.cargo || t("General cargo", "بضائع عامة")}
                        </span>
                      </div>
                      <span className="text-slate-500 shrink-0 font-semibold">
                        {t(mapped.statusLabelEn, mapped.statusLabelAr)} ·{" "}
                        {rfq.createdAt ? rfq.createdAt.slice(0, 10) : rfq.created}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section: وفرت مع EI Freight with live multi-currency calculation */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {t("Saved with EI Freight", "وفرت مع EI Freight")}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    "Comparison based only on client rates within the same quotation batch.",
                    "مقارنة مبنية فقط على أسعار العميل في نفس دفعة عروض الأسعار."
                  )}
                </p>
              </div>

              {/* Time Filters */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {(["all", "year", "month"] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setSavingsTimeFilter(filter)}
                    className={clsx(
                      "px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer",
                      savingsTimeFilter === filter
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    {filter === "all"
                      ? t("All Time", "كل الوقت")
                      : filter === "year"
                      ? t("Year", "السنة")
                      : t("Month", "الشهر")}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-300 bg-emerald-50/20 p-5 space-y-3">
              <div>
                <span className="text-xs font-bold text-slate-500 block mb-1">
                  {t("Total Valid Savings", "إجمالي التوفير الصالح")}
                </span>
                <span className="text-2xl font-black text-emerald-600">
                  {filteredSavings.formattedLabel || t("Not Available", "غير متاح")}
                </span>
              </div>

              <div className="text-[11px] text-slate-500 leading-relaxed border-t border-emerald-200/60 pt-3 space-y-1">
                <p>
                  {t(
                    "Savings calculation is not available until the selected quote contains at least one comparison in the same currency within the sent batch.",
                    "لا يتوفر حساب التوفير حتى يحتوي عرض السعر المختار على مقارنة واحدة على الأقل بنفس العملة في الدفعة المرسلة."
                  )}
                </p>
                <p>
                  {t(
                    "Freight rate only; does not include terminal handling and no currency conversion is applied.",
                    "سعر الشحن فقط، لا تشمل الحسبة مصاريف التفريغ ولا يتم تطبيق تحويل عملات."
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 4: الحساب (Spider Client Account — Figma 4026:51363 View / 4026:51602 Edit)
      ───────────────────────────────────────────────────────────── */}
      {activeTab === "account" && (
        <Suspense fallback={<ClientHomeLoadingSkeleton />}>
          <SpiderClientAccountView
            userId={user?.uid}
            isDemoMode={!isRealAccount}
            companyName={
              user?.companyName ||
              (isRealAccount ? user?.displayName || user?.email || "My Account" : "Atlas Homeware")
            }
            primaryContact={
              user?.displayName || (isRealAccount ? user?.email || "—" : "Omar Farouk")
            }
            businessEmail={
              user?.email || (isRealAccount ? "—" : "omar.farouk@example.com")
            }
            country={user?.country || t("Egypt", "مصر")}
            accountStatus={user?.status}
            isEmailVerified
            initialEditPreferences={searchParams.get("editPrefs") === "1"}
            onProfileUpdated={() => {
              void refreshProfile();
            }}
          />
        </Suspense>
      )}
    </>
  )}

      {/* ─────────────────────────────────────────────────────────────
          QUOTE COMPARISON & RFQ DETAIL MODAL
      ───────────────────────────────────────────────────────────── */}
      {selectedRfqModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-black text-slate-900">{selectedRfqModal.id}</h3>
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold text-xs">
                    {renderModeBadge(selectedRfqModal.mode)}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedRfqModal.route || `${selectedRfqModal.origin} ➔ ${selectedRfqModal.destination}`}
                </p>
              </div>

              <button
                onClick={() => {
                  setSelectedRfqModal(null);
                  setQuotesModalOpen(false);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition"
              >
                <IconClose size={16} />
              </button>
            </div>

            {/* Cargo Details */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-slate-50 text-xs">
              <div>
                <span className="text-slate-400 block font-medium">{t("Cargo", "البضاعة")}</span>
                <span className="font-bold text-slate-800">{selectedRfqModal.cargo}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">{t("Weight", "الوزن")}</span>
                <span className="font-bold text-slate-800">{selectedRfqModal.weight || "—"}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">{t("Container", "نوع الحاوية")}</span>
                <span className="font-bold text-slate-800">{selectedRfqModal.containerType || "Standard"}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">{t("Status", "الحالة")}</span>
                <span className="font-bold text-blue-600">{selectedRfqModal.status}</span>
              </div>
            </div>

            {/* If RFQ-1048 or has quotes: Show Quotes Comparison */}
            {quotesModalOpen && selectedRfqModal.quotes && selectedRfqModal.quotes.length > 0 ? (
              <div className="space-y-4">
                <h4 className="font-extrabold text-sm text-slate-900">
                  {t("Received Carrier Quotations (3 Available)", "عروض الأسعار المتاحة للمقارنة (3 عروض)")}
                </h4>

                <div className="space-y-3">
                  {selectedRfqModal.quotes.map((q) => {
                    const isSelected = selectedRfqModal.selectedQuoteId === q.id;
                    return (
                      <div
                        key={q.id}
                        className={clsx(
                          "p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4",
                          isSelected
                            ? "border-emerald-500 bg-emerald-50/20"
                            : "border-slate-200 bg-white hover:border-blue-400"
                        )}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm text-slate-900">
                              {q.providerCompany || "Vetted Carrier"}
                            </span>
                            <div className="flex items-center text-amber-500 text-xs font-bold gap-1">
                              <IconStar size={12} />
                              <span>{q.rating}</span>
                            </div>
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-3">
                            <span className="flex items-center gap-1">
                              <IconClock size={12} />
                              {q.transitDays} {t("days transit", "يوم إبحار")}
                            </span>
                            <span>•</span>
                            <span>{q.routingType === "direct" ? t("Direct Line", "خط مباشر") : t("Transit", "ترانزيت")}</span>
                            <span>•</span>
                            <span>{t("Valid until", "صالح حتى")} {q.validUntil}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 justify-between sm:justify-end">
                          <div className="text-left rtl:text-right">
                            <span className="text-lg font-black text-slate-900">
                              ${q.sellingPrice || q.totalPrice} {q.currency}
                            </span>
                            <span className="text-[11px] text-slate-400 block">
                              {t("All-in Rate", "سعر شامل النولون")}
                            </span>
                          </div>

                          <button
                            disabled={awardingQuoteId === q.id || isSelected}
                            onClick={() => handleAwardQuote(selectedRfqModal.id, q.id)}
                            className={clsx(
                              "px-4 py-2 rounded-xl text-xs font-bold transition shadow-xs",
                              isSelected
                                ? "bg-emerald-600 text-white cursor-default"
                                : "bg-blue-600 hover:bg-blue-500 text-white"
                            )}
                          >
                            {isSelected
                              ? t("Awarded ✓", "تمت الترسية ✓")
                              : awardingQuoteId === q.id
                              ? t("Awarding...", "جارٍ الترسية...")
                              : t("Award Quote", "ترسية هذا العرض")}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-center py-6 text-slate-400 text-xs space-y-1">
                <p>{t("No finalized carrier quotes published for client view yet.", "لم يتم نشر عروض أسعار للعميل على هذا الطلب بعد.")}</p>
                <p>{t("Our operations team is currently matching and reviewing bids.", "فريق العمليات يقوم حالياً بمطابقة العروض ومراجعتها.")}</p>
              </div>
            )}

            {/* Modal Footer */}
            <div className="flex justify-end pt-2">
              <button
                onClick={() => {
                  setSelectedRfqModal(null);
                  setQuotesModalOpen(false);
                }}
                className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
              >
                {t("Close", "إغلاق")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SPIDER NEW FREIGHT REQUEST POPUP (Figma Section 1248:64424)
      ───────────────────────────────────────────────────────────── */}
      {showCreateRfqModal && (
        <Suspense fallback={null}>
          <SpiderNewRequestPopup
            open={showCreateRfqModal}
            previousShipments={previousShipmentsForPopup}
            initialDraft={resumingDraft}
            isLimitReached={quota.isLimitReached}
            monthlyLimit={quota.monthlyLimit}
            onClose={() => {
              setShowCreateRfqModal(false);
              setResumingDraft(null);
            }}
            onSubmitted={() => {
              setShowCreateRfqModal(false);
              setResumingDraft(null);
              setSavedDrafts(loadClientDrafts(user?.uid));
              setHomeToastKind("request_submitted");
              void refreshProfile();
            }}
            onDraftSaved={() => {
              setShowCreateRfqModal(false);
              setResumingDraft(null);
              setSavedDrafts(loadClientDrafts(user?.uid));
              setHomeToastKind("draft_saved");
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default ClientDashboard;
