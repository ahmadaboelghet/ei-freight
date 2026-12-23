/**
 * @file src/pages/dashboard/client/home/SpiderClientHomeView.tsx
 * @description Master Client Home View (Figma 1131:113353):
 *              - Hero with 4 interactive 3D Stage Folders + New Request CTA + Contact channels
 *              - Freight Requests Activity section with 3-way Glass View Switcher (Medium | Small | Grid)
 *              - Right 256px Sidebar (Live Updates Panel + Monthly Allowance + Your Savings)
 */

import React, { useMemo, useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { RfqRecord } from "../../../../types/domain";
import {
  ClientHomeRequestCardModel,
  ClientLiveNotification,
  ClientStage,
  ClientViewMode,
  FIGMA_CLIENT_HOME_REQUESTS,
  INITIAL_CLIENT_LIVE_NOTIFICATIONS,
  mapRfqToClientCard,
} from "./clientHome.types";
import { ClientHomeHero } from "./ClientHomeHero";
import { ClientRequestTicketCard } from "./ClientRequestTicketCard";
import { ClientHomeSidebar } from "./ClientHomeSidebar";
import {
  ClientHomeEmptyStateCard,
  ClientHomeGlassToast,
  ClientHomeStatusBanner,
  ClientHomeToastKind,
} from "./ClientHomeStateOverlays";
import { mapSavedDraftToCard, SavedClientDraft } from "../shared/clientLogic";
import { PaginationBar } from "../../../../components/ui/PaginationBar";
import { usePagination } from "../../../../hooks/usePagination";

interface SpiderClientHomeViewProps {
  liveRfqs: RfqRecord[];
  savedDrafts?: SavedClientDraft[];
  notifications?: ClientLiveNotification[];
  isDemoMode?: boolean;
  onOpenRfq: (rfqId: string) => void;
  onResumeDraft?: (draft: SavedClientDraft) => void;
  onMarkNotificationRead?: (notifId: string) => void;
  onNewRequest: () => void;
  onViewAllRequests: () => void;
  remainingRequests?: number;
  monthlyLimit?: number;
  validSavingsLabel?: string | null;
  accountStatus?: string;
  toastKind?: ClientHomeToastKind | null;
  onDismissToast?: () => void;
}

export function SpiderClientHomeView({
  liveRfqs,
  savedDrafts = [],
  notifications: propNotifications,
  isDemoMode = false,
  onOpenRfq,
  onResumeDraft,
  onMarkNotificationRead,
  onNewRequest,
  onViewAllRequests,
  remainingRequests = 1,
  monthlyLimit = 2,
  validSavingsLabel = null,
  accountStatus,
  toastKind,
  onDismissToast,
}: SpiderClientHomeViewProps) {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<ClientViewMode>("medium");
  const [stageFilter, setStageFilter] = useState<ClientStage | "all">("all");
  const [fallbackNotifications, setFallbackNotifications] = useState<ClientLiveNotification[]>(() =>
    isDemoMode ? INITIAL_CLIENT_LIVE_NOTIFICATIONS : []
  );
  const notifications = propNotifications ?? fallbackNotifications;

  // Real accounts see ONLY their own live Firestore RFQs + local saved drafts; demo mode merges Figma showcase cards
  const requestCards: ClientHomeRequestCardModel[] = useMemo(() => {
    const draftCards = savedDrafts.map(mapSavedDraftToCard);
    if (!isDemoMode) {
      return [...draftCards, ...liveRfqs.map(mapRfqToClientCard)];
    }
    const showcaseIds = new Set(FIGMA_CLIENT_HOME_REQUESTS.map((r) => r.id));
    const userCreatedLive = liveRfqs
      .filter((r) => !showcaseIds.has(r.id) && r.id.startsWith("REQ-"))
      .map(mapRfqToClientCard);
    return [...draftCards, ...userCreatedLive, ...FIGMA_CLIENT_HOME_REQUESTS];
  }, [liveRfqs, savedDrafts, isDemoMode]);

  // Folder counts computed dynamically for real accounts (0/0/0/0 when brand new)
  const folderCounts: Record<ClientStage, number> = useMemo(() => {
    if (!isDemoMode) {
      const counts: Record<ClientStage, number> = {
        request: 0,
        quotation: 0,
        active: 0,
        history: 0,
      };
      for (const card of requestCards) {
        counts[card.stage] += 1;
      }
      return counts;
    }
    const extraRequests = requestCards.length - FIGMA_CLIENT_HOME_REQUESTS.length;
    return {
      request: 2 + Math.max(0, extraRequests),
      quotation: 1,
      active: 1,
      history: 0,
    };
  }, [requestCards, isDemoMode]);

  const visibleCards = useMemo(() => {
    if (stageFilter === "all") return requestCards;
    return requestCards.filter((c) => c.stage === stageFilter);
  }, [requestCards, stageFilter]);

  const homePagination = usePagination(visibleCards, {
    initialPageSize: 8,
    resetKey: stageFilter,
  });

  const handleToggleStage = (stage: ClientStage) => {
    setStageFilter((prev) => (prev === stage ? "all" : stage));
  };

  const handleCardAction = (card: ClientHomeRequestCardModel) => {
    if (card.isDraft && card.savedDraft && onResumeDraft) {
      onResumeDraft(card.savedDraft);
      return;
    }
    if (card.rawRfq) {
      onOpenRfq(card.rawRfq.id);
      return;
    }
    // Map showcase card to its own ID or an existing seeded RFQ detail workspace
    onOpenRfq(card.id || liveRfqs[0]?.id || "RFQ-1048");
  };

  const handleNotificationClick = (notif: ClientLiveNotification) => {
    if (onMarkNotificationRead) {
      onMarkNotificationRead(notif.id);
    } else {
      setFallbackNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, unread: false } : n))
      );
    }
    const matching = liveRfqs.find((r) => r.id === notif.rfqId);
    if (matching) {
      onOpenRfq(matching.id);
    } else if (notif.rfqId) {
      onOpenRfq(notif.rfqId);
    }
  };

  const isPendingApproval = accountStatus === "pending_approval";
  const isLimitReached = !isPendingApproval && remainingRequests <= 0;

  return (
    <div className="max-w-[1440px] mx-auto w-full px-4 sm:px-[32px] pt-[24px] pb-[56px] flex flex-col gap-[20px]">
      {/* Floating Dark Glass Toast (Draft saved / Request submitted) */}
      {toastKind && (
        <ClientHomeGlassToast
          kind={toastKind}
          onClose={() => onDismissToast?.()}
        />
      )}

      {/* 1. HERO BANNER WITH 4 INTERACTIVE 3D FOLDERS & NEW REQUEST CTA */}
      <ClientHomeHero
        counts={folderCounts}
        activeStageFilter={stageFilter}
        onSelectStage={handleToggleStage}
        onNewRequest={onNewRequest}
      />

      {/* 1B. CONTEXTUAL STATE BANNER (Pending approval OR Monthly limit reached) */}
      {isPendingApproval && <ClientHomeStatusBanner variant="pending_approval" />}
      {isLimitReached && <ClientHomeStatusBanner variant="limit_reached" />}

      {/* 2. MAIN TWO-COLUMN AREA: REQUEST LIST + RIGHT SIDEBAR (256px) */}
      <div className="flex flex-col xl:flex-row items-start gap-[20px] w-full">
        {/* LEFT COLUMN: SHIPMENT ACTIVITY & TICKET CARDS */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-[14px]">
          {/* Toolbar */}
          <div className="flex flex-wrap items-end justify-between gap-4 w-full">
            <div className="flex flex-col gap-[4px]">
              <p className="text-[11px] font-bold leading-[16px] tracking-[0.88px] uppercase text-[#0f64ae]">
                {t("Shipment activity", "نشاط الشحنات")}
              </p>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-[20px] font-bold leading-[28px] tracking-[-0.1px] text-[#061426]">
                  {t("Freight requests", "طلبات الشحن")}
                </h2>
                {stageFilter !== "all" && (
                  <button
                    type="button"
                    onClick={() => setStageFilter("all")}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0f64ae]/10 border border-[#0f64ae]/25 text-[11.5px] font-bold text-[#0f64ae] hover:bg-[#0f64ae]/15 transition-colors cursor-pointer"
                  >
                    <span>
                      {stageFilter === "request"
                        ? t("Requests", "الطلبات")
                        : stageFilter === "quotation"
                        ? t("Quotations", "عروض الأسعار")
                        : stageFilter === "active"
                        ? t("Active", "الشحنات النشطة")
                        : t("History", "السجل")}
                    </span>
                    <span aria-hidden="true">×</span>
                  </button>
                )}
              </div>
              <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                {t(
                  "Current and previous requests, newest first.",
                  "الطلبات الحالية والسابقة، مرتّبة من الأحدث للأقدم."
                )}
              </p>
            </div>

            {/* View Switcher (hidden on mobile < lg & when completely empty per Figma 1160:59225) + View All */}
            <div className="flex items-center gap-[12px]">
              {requestCards.length > 0 && (
              <div className="hidden lg:flex items-center gap-[10px]">
                <span className="text-[12px] font-semibold text-[#4e5e75]">
                  {t("View", "العرض")}
                </span>
                <div
                  role="group"
                  aria-label={t("Switch card layout", "تبديل طريقة العرض")}
                  className="flex items-center gap-[2px] p-[4px] rounded-[12px] backdrop-blur-[8px] border border-white/95 shadow-[2px_6px_8px_rgba(10,31,61,0.08)]"
                  style={{
                    backgroundImage:
                      "linear-gradient(180deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.55) 100%)",
                  }}
                >
                  {/* Medium Cards */}
                  <button
                    type="button"
                    onClick={() => setViewMode("medium")}
                    aria-label={t("Medium cards", "بطاقات متوسطة")}
                    aria-pressed={viewMode === "medium"}
                    className={`w-[40px] h-[32px] rounded-[9px] flex items-center justify-center transition-all cursor-pointer ${
                      viewMode === "medium"
                        ? "bg-white/95 border border-[#c9d5e6] shadow-[2px_4px_5px_rgba(10,31,61,0.14),inset_0px_1px_0px_rgba(255,255,255,0.9)]"
                        : "hover:bg-white/50"
                    }`}
                  >
                    <span className="relative w-[20px] h-[20px] block">
                      <span
                        className={`absolute left-[2px] top-[3px] w-[16px] h-[4px] rounded-[1.5px] ${
                          viewMode === "medium" ? "bg-[#1d4f91]" : "bg-[#4e5e75]"
                        }`}
                      />
                      <span
                        className={`absolute left-[2px] top-[8px] w-[16px] h-[4px] rounded-[1.5px] ${
                          viewMode === "medium" ? "bg-[#1d4f91]" : "bg-[#4e5e75]"
                        }`}
                      />
                      <span
                        className={`absolute left-[2px] top-[13px] w-[16px] h-[4px] rounded-[1.5px] ${
                          viewMode === "medium" ? "bg-[#1d4f91]" : "bg-[#4e5e75]"
                        }`}
                      />
                    </span>
                  </button>

                  {/* Small / Slim Cards */}
                  <button
                    type="button"
                    onClick={() => setViewMode("small")}
                    aria-label={t("Compact rows", "صفوف مختصرة")}
                    aria-pressed={viewMode === "small"}
                    className={`w-[40px] h-[32px] rounded-[9px] flex items-center justify-center transition-all cursor-pointer ${
                      viewMode === "small"
                        ? "bg-white/95 border border-[#c9d5e6] shadow-[2px_4px_5px_rgba(10,31,61,0.14),inset_0px_1px_0px_rgba(255,255,255,0.9)]"
                        : "hover:bg-white/50"
                    }`}
                  >
                    <span className="relative w-[20px] h-[20px] block">
                      {[3.5, 7.5, 11.5, 15.5].map((top) => (
                        <span
                          key={top}
                          style={{ top: `${top}px` }}
                          className={`absolute left-[2px] w-[16px] h-[2px] rounded-[1px] ${
                            viewMode === "small" ? "bg-[#1d4f91]" : "bg-[#4e5e75]"
                          }`}
                        />
                      ))}
                    </span>
                  </button>

                  {/* Rectangular 3-up Grid Cards */}
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    aria-label={t("Grid cards", "شبكة بطاقات")}
                    aria-pressed={viewMode === "grid"}
                    className={`w-[40px] h-[32px] rounded-[9px] flex items-center justify-center transition-all cursor-pointer ${
                      viewMode === "grid"
                        ? "bg-white/95 border border-[#c9d5e6] shadow-[2px_4px_5px_rgba(10,31,61,0.14),inset_0px_1px_0px_rgba(255,255,255,0.9)]"
                        : "hover:bg-white/50"
                    }`}
                  >
                    <span className="relative w-[20px] h-[20px] block">
                      {[3, 10.5].map((top) =>
                        [2, 7.6, 13.2].map((left) => (
                          <span
                            key={`${top}-${left}`}
                            style={{ top: `${top}px`, left: `${left}px` }}
                            className={`absolute w-[4.4px] h-[6.5px] rounded-[1.2px] ${
                              viewMode === "grid" ? "bg-[#1d4f91]" : "bg-[#4e5e75]"
                            }`}
                          />
                        ))
                      )}
                    </span>
                  </button>
                </div>
              </div>
              )}

              {/* View all Ghost Button */}
              <button
                type="button"
                onClick={onViewAllRequests}
                className="h-[40px] px-[16px] rounded-[8px] text-[14px] font-bold leading-[22px] text-[#0050c4] hover:bg-[#0050c4]/8 transition-colors cursor-pointer whitespace-nowrap"
              >
                {t("View all", "عرض الكل")}
              </button>
            </div>
          </div>

          {/* Request Cards Container */}
          {visibleCards.length === 0 ? (
            <ClientHomeEmptyStateCard
              onNewRequest={onNewRequest}
              isFilteredEmpty={requestCards.length > 0 && stageFilter !== "all"}
              onResetFilter={() => setStageFilter("all")}
            />
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[14px] w-full">
              {homePagination.pageItems.map((item) => (
                <ClientRequestTicketCard
                  key={item.id}
                  item={item}
                  viewMode="grid"
                  onAction={handleCardAction}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-[8px] w-full">
              {homePagination.pageItems.map((item) => (
                <ClientRequestTicketCard
                  key={item.id}
                  item={item}
                  viewMode={viewMode}
                  onAction={handleCardAction}
                />
              ))}
            </div>
          )}
          {visibleCards.length > 0 && (
            <PaginationBar
              page={homePagination.page}
              totalPages={homePagination.totalPages}
              totalItems={homePagination.totalItems}
              pageSize={homePagination.pageSize}
              startIndex={homePagination.startIndex}
              endIndex={homePagination.endIndex}
              onPageChange={homePagination.setPage}
              onPageSizeChange={homePagination.setPageSize}
              pageSizeOptions={[8, 16, 32]}
              itemLabelEn="requests"
              itemLabelAr="طلب"
            />
          )}
        </div>

        {/* RIGHT COLUMN: LIVE UPDATES + MONTHLY ALLOWANCE + YOUR SAVINGS */}
        <ClientHomeSidebar
          notifications={notifications}
          onNotificationClick={handleNotificationClick}
          onViewAllNotifications={onViewAllRequests}
          remainingRequests={remainingRequests}
          monthlyLimit={monthlyLimit}
          validSavingsLabel={validSavingsLabel}
        />
      </div>
    </div>
  );
}
