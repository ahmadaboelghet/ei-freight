/**
 * @file src/pages/dashboard/ClientDashboard.tsx
 * @description Ultra-fast, lean Client Workspace orchestrator backed by the single shared
 *              `ClientWorkspaceContext` (zero duplicate Firestore listeners, instant IndexedDB
 *              cache hydration, idle/hover chunk prefetching, and resumable drafts).
 */

import React, { useState, useMemo, Suspense, lazy, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useClientWorkspace } from "../../contexts/ClientWorkspaceContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { awardQuote } from "../../services/rfqService";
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
  computeClientValidSavings,
  getClientVisibleQuotes,
  SavedClientDraft,
} from "./client/shared/clientLogic";
import { clsx } from "clsx";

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

export function ClientDashboard() {
  const { user, refreshProfile } = useAuth();
  const {
    isRealAccount,
    allRfqs,
    clientRfqs,
    loadingRfqs,
    hasMoreRfqs,
    loadingMoreRfqs,
    loadMoreRfqs,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    savedDrafts,
    reloadDrafts,
    quota,
    allTimeSavings,
  } = useClientWorkspace();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get("tab") || "dashboard";
  const initialSearchQuery = searchParams.get("q") || "";
  const selectedRfqId = searchParams.get("rfqId");

  const setTab = useCallback(
    (tab: "dashboard" | "requests" | "offers" | "analytics" | "account") => {
      setSearchParams({ tab });
    },
    [setSearchParams]
  );

  const selectedRfq = useMemo(() => {
    if (!selectedRfqId) return null;
    return allRfqs.find((r) => r.id === selectedRfqId) || null;
  }, [allRfqs, selectedRfqId]);

  const openRfqDetail = useCallback(
    (id: string) => {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("rfqId", id);
      setSearchParams(nextParams);
    },
    [searchParams, setSearchParams]
  );

  const closeRfqDetail = useCallback(() => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("rfqId");
    setSearchParams(nextParams);
  }, [searchParams, setSearchParams]);

  // Modals & UI feedback
  const [showCreateRfqModal, setShowCreateRfqModal] = useState(false);
  const [resumingDraft, setResumingDraft] = useState<SavedClientDraft | null>(null);
  const [homeToastKind, setHomeToastKind] = useState<ClientHomeToastKind | null>(null);
  const [savingsTimeFilter, setSavingsTimeFilter] = useState<"all" | "year" | "month">("all");

  const filteredSavings = useMemo(
    () => computeClientValidSavings(clientRfqs, savingsTimeFilter),
    [clientRfqs, savingsTimeFilter]
  );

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

  const previousShipmentsForPopup = useMemo(() => {
    const liveMapped = clientRfqs.map(mapRfqToClientCard);
    if (isRealAccount) return liveMapped;
    const ids = new Set(liveMapped.map((c) => c.id));
    return [
      ...liveMapped,
      ...FIGMA_CLIENT_HOME_REQUESTS.filter((f) => !ids.has(f.id)),
    ];
  }, [clientRfqs, isRealAccount]);

  const handleOpenNewRequest = useCallback(() => {
    setResumingDraft(null);
    setShowCreateRfqModal(true);
  }, []);

  const handleResumeDraft = useCallback((draft: SavedClientDraft) => {
    setResumingDraft(draft);
    setShowCreateRfqModal(true);
  }, []);

  const handleAwardQuote = useCallback(async (rfqId: string, quoteId: string) => {
    await awardQuote(rfqId, quoteId);
  }, []);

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
      {/* Selected Request Detail Workspace */}
      {selectedRfqId ? (
        loadingRfqs && isRealAccount ? (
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
          {/* TAB 1: Home */}
          {activeTab === "dashboard" &&
            (loadingRfqs && isRealAccount ? (
              <ClientHomeLoadingSkeleton />
            ) : (
              <SpiderClientHomeView
                liveRfqs={clientRfqs}
                savedDrafts={savedDrafts}
                notifications={notifications}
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

          {/* TAB 2: My Requests */}
          {activeTab === "requests" &&
            (loadingRfqs && isRealAccount ? (
              <ClientHomeLoadingSkeleton />
            ) : (
              <Suspense fallback={<ClientHomeLoadingSkeleton />}>
                <SpiderMyRequestsView
                  liveRfqs={clientRfqs}
                  savedDrafts={savedDrafts}
                  notifications={notifications}
                  isDemoMode={!isRealAccount}
                  onOpenRfq={openRfqDetail}
                  onResumeDraft={handleResumeDraft}
                  onMarkNotificationRead={markNotificationRead}
                  onMarkAllNotificationsRead={markAllNotificationsRead}
                  onNewRequest={handleOpenNewRequest}
                  initialSearchQuery={initialSearchQuery}
                  hasMoreRfqs={hasMoreRfqs}
                  loadingMoreRfqs={loadingMoreRfqs}
                  onLoadMoreRfqs={loadMoreRfqs}
                />
              </Suspense>
            ))}

          {/* TAB 2B: Offers for you */}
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

          {/* TAB 3: Insights / Information Dashboard */}
          {activeTab === "analytics" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  {t("Information Dashboard", "لوحة المعلومات")}
                </h1>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  {t(
                    "Usage and performance of your company requests.",
                    "استخدام وأداء طلبات شركتك."
                  )}
                </p>
              </div>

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
                    {t(
                      "Executed outside platform via EI Freight",
                      "تُستكمل خارج المنصة عبر EI Freight"
                    )}
                  </span>
                </div>
              </div>

              {/* Recent Activity */}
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
                              {rfq.id} ·{" "}
                              {rfq.cargo || t("General cargo", "بضائع عامة")}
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

              {/* Saved with EI Freight */}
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

                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    {(["all", "year", "month"] as const).map((filter) => (
                      <button
                        key={filter}
                        type="button"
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
                      {filteredSavings.formattedLabel ||
                        t("Not Available", "غير متاح")}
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

          {/* TAB 4: Account */}
          {activeTab === "account" && (
            <Suspense fallback={<ClientHomeLoadingSkeleton />}>
              <SpiderClientAccountView
                userId={user?.uid}
                isDemoMode={!isRealAccount}
                companyName={
                  user?.companyName ||
                  (isRealAccount
                    ? user?.displayName || user?.email || "My Account"
                    : "Atlas Homeware")
                }
                primaryContact={
                  user?.displayName ||
                  (isRealAccount ? user?.email || "—" : "Omar Farouk")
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

      {/* New Freight Request Popup */}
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
              reloadDrafts();
              setHomeToastKind("request_submitted");
              void refreshProfile();
            }}
            onDraftSaved={() => {
              setShowCreateRfqModal(false);
              setResumingDraft(null);
              reloadDrafts();
              setHomeToastKind("draft_saved");
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default ClientDashboard;
