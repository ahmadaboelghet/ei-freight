/**
 * @file src/pages/dashboard/client/my-requests/SpiderMyRequestsView.tsx
 * @description 100% Figma-matched `Client / My requests — Glass (EN + AR)` (Section 1149:6412):
 *              - Page Header (`My freight requests` + count + amber `New freight request` CTA)
 *              - Dark Navy `Requests summary` KPI Banner (Total / Offers to review / Active / Needs your action + Mode mix chips + multimodal strip visual)
 *              - Frosted Glass `Stage tabs` (`All`, `Requests`, `Quotations`, `Active`, `History`) with stage-tinted count badges
 *              - Glass `Filters` row (Search input + clear button, interactive `Mode` & `Status` FilterChips with active blue state, `Clear all` Ghost button)
 *              - `View` 3-way segmented switcher (`Medium`, `Small` [default], `Grid`)
 *              - Exact Empty (`1149:8439`) & No Results (`1149:8675`) glass states
 *              - Shared `256px` dark navy frosted `LiveUpdatesPanel` sidebar
 *              - Full English (LTR) & Arabic (RTL) support
 */

import React, { useMemo, useState, useRef, useEffect } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { RfqRecord } from "../../../../types/domain";
import {
  clientHomeAsset,
  ClientHomeRequestCardModel,
  ClientLiveNotification,
  ClientStage,
  ClientTransportMode,
  ClientViewMode,
  FIGMA_CLIENT_HOME_REQUESTS,
  INITIAL_CLIENT_LIVE_NOTIFICATIONS,
  mapRfqToClientCard,
} from "../home/clientHome.types";
import { ClientRequestTicketCard } from "../home/ClientRequestTicketCard";
import { LiveUpdatesPanel } from "../home/ClientHomeSidebar";
import { mapSavedDraftToCard, SavedClientDraft } from "../shared/clientLogic";
import { PaginationBar } from "../../../../components/ui/PaginationBar";
import { usePagination } from "../../../../hooks/usePagination";

const myRequestsAsset = (name: string) =>
  `${import.meta.env.BASE_URL}spider/my-requests/${name}`;

export interface SpiderMyRequestsViewProps {
  liveRfqs: RfqRecord[];
  savedDrafts?: SavedClientDraft[];
  notifications?: ClientLiveNotification[];
  isDemoMode?: boolean;
  onOpenRfq: (rfqId: string) => void;
  onResumeDraft?: (draft: SavedClientDraft) => void;
  onMarkNotificationRead?: (notifId: string) => void;
  onMarkAllNotificationsRead?: () => void;
  onNewRequest: () => void;
  initialStage?: ClientStage | "all";
  initialSearchQuery?: string;
  hasMoreRfqs?: boolean;
  loadingMoreRfqs?: boolean;
  onLoadMoreRfqs?: () => void;
}

type StageFilter = "all" | ClientStage;
type ModeFilter = "all" | ClientTransportMode;
type StatusFilter =
  | "all"
  | "collecting"
  | "clarification"
  | "offers_ready"
  | "approved"
  | "completed";

export function SpiderMyRequestsView({
  liveRfqs,
  savedDrafts = [],
  notifications: propNotifications,
  isDemoMode = false,
  onOpenRfq,
  onResumeDraft,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onNewRequest,
  initialStage = "all",
  initialSearchQuery = "",
  hasMoreRfqs = false,
  loadingMoreRfqs = false,
  onLoadMoreRfqs,
}: SpiderMyRequestsViewProps) {
  const { isArabic, t } = useLanguage();

  const [activeStage, setActiveStage] = useState<StageFilter>(initialStage);
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [needsActionOnly, setNeedsActionOnly] = useState(false);
  const [viewMode, setViewMode] = useState<ClientViewMode>("small");

  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const modeMenuRef = useRef<HTMLDivElement>(null);
  const statusMenuRef = useRef<HTMLDivElement>(null);

  const [fallbackNotifications, setFallbackNotifications] = useState<ClientLiveNotification[]>(() =>
    isDemoMode ? INITIAL_CLIENT_LIVE_NOTIFICATIONS : []
  );
  const notifications = propNotifications ?? fallbackNotifications;

  useEffect(() => {
    if (initialSearchQuery) {
      setSearchQuery(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  // Close dropdown menus on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modeMenuRef.current && !modeMenuRef.current.contains(e.target as Node)) {
        setModeMenuOpen(false);
      }
      if (
        statusMenuRef.current &&
        !statusMenuRef.current.contains(e.target as Node)
      ) {
        setStatusMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Real accounts see ONLY their own live Firestore RFQs + local saved drafts; demo mode merges Figma showcase cards
  const allRequests = useMemo<ClientHomeRequestCardModel[]>(() => {
    const draftCards = savedDrafts.map(mapSavedDraftToCard);
    if (!isDemoMode) {
      return [...draftCards, ...liveRfqs.map(mapRfqToClientCard)];
    }
    const liveCards = liveRfqs
      .filter((r) => !r.id.startsWith("RFQ-1048"))
      .map(mapRfqToClientCard);
    const merged = [...draftCards, ...liveCards];
    for (const item of FIGMA_CLIENT_HOME_REQUESTS) {
      if (!merged.some((m) => m.code === item.code)) {
        merged.push(item);
      }
    }
    return merged;
  }, [liveRfqs, savedDrafts, isDemoMode]);

  // Stage counts
  const stageCounts = useMemo(() => {
    const counts = {
      all: allRequests.length,
      request: 0,
      quotation: 0,
      active: 0,
      history: 0,
    };
    for (const item of allRequests) {
      counts[item.stage] += 1;
    }
    return counts;
  }, [allRequests]);

  // Mode counts
  const modeCounts = useMemo(() => {
    const counts: Record<ClientTransportMode, number> = {
      sea: 0,
      air: 0,
      road: 0,
    };
    for (const item of allRequests) {
      counts[item.mode] += 1;
    }
    return counts;
  }, [allRequests]);

  const needsActionCount = useMemo(
    () =>
      allRequests.filter(
        (item) =>
          item.needsAction ||
          item.stage === "quotation" ||
          item.statusLabelEn.toLowerCase().includes("clarification")
      ).length,
    [allRequests]
  );

  // Filtered requests
  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRequests.filter((item) => {
      if (activeStage !== "all" && item.stage !== activeStage) return false;
      if (modeFilter !== "all" && item.mode !== modeFilter) return false;
      if (needsActionOnly) {
        const isActionable =
          item.needsAction ||
          item.stage === "quotation" ||
          item.statusLabelEn.toLowerCase().includes("clarification");
        if (!isActionable) return false;
      }
      if (statusFilter !== "all") {
        const st = item.statusLabelEn.toLowerCase();
        if (statusFilter === "collecting" && !st.includes("collect")) return false;
        if (statusFilter === "clarification" && !st.includes("clarification"))
          return false;
        if (statusFilter === "offers_ready" && !st.includes("offers ready"))
          return false;
        if (statusFilter === "approved" && !st.includes("approved")) return false;
        if (statusFilter === "completed" && item.stage !== "history") return false;
      }
      if (q) {
        const haystack = [
          item.code,
          item.reference,
          item.originEn,
          item.originAr,
          item.destinationEn,
          item.destinationAr,
          item.cargoNameEn,
          item.cargoNameAr,
          item.subMode || "",
          item.shippingLine || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    allRequests,
    activeStage,
    modeFilter,
    statusFilter,
    needsActionOnly,
    searchQuery,
  ]);

  const pagination = usePagination(filteredRequests, {
    initialPageSize: 10,
    resetKey: `${activeStage}|${modeFilter}|${statusFilter}|${needsActionOnly}|${searchQuery}`,
  });

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    modeFilter !== "all" ||
    statusFilter !== "all" ||
    needsActionOnly;

  const clearAllFilters = () => {
    setSearchQuery("");
    setModeFilter("all");
    setStatusFilter("all");
    setNeedsActionOnly(false);
    setActiveStage("all");
  };

  const handleCardAction = (item: ClientHomeRequestCardModel) => {
    if (item.isDraft && item.savedDraft && onResumeDraft) {
      onResumeDraft(item.savedDraft);
      return;
    }
    onOpenRfq(item.rawRfq?.id || item.id);
  };

  const handleNotificationClick = (notif: ClientLiveNotification) => {
    if (onMarkNotificationRead) {
      onMarkNotificationRead(notif.id);
    } else {
      setFallbackNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, unread: false } : n))
      );
    }
    if (notif.rfqId) onOpenRfq(notif.rfqId);
  };

  const modeLabelMap: Record<ClientTransportMode, string> = {
    sea: t("Sea", "بحري"),
    air: t("Air", "جوي"),
    road: t("Road", "بري"),
  };

  const statusLabelMap: Record<Exclude<StatusFilter, "all">, string> = {
    collecting: t("Awaiting quotes", "بانتظار العروض"),
    clarification: t("Clarification required", "مطلوب توضيح"),
    offers_ready: t("Offers ready", "العروض جاهزة"),
    approved: t("Approved", "تمت الموافقة"),
    completed: t("Completed", "مكتمل"),
  };

  const stageTabs: {
    id: StageFilter;
    label: string;
    count: number;
    badgeBg: string;
    badgeText: string;
  }[] = [
    {
      id: "all",
      label: t("All", "الكل"),
      count: stageCounts.all,
      badgeBg: "bg-[#eef6ff]",
      badgeText: "text-[#0f64ae]",
    },
    {
      id: "request",
      label: t("Requests", "الطلبات"),
      count: stageCounts.request,
      badgeBg: "bg-[#e8f0ff]",
      badgeText: "text-[#1f4fc4]",
    },
    {
      id: "quotation",
      label: t("Quotations", "عروض الأسعار"),
      count: stageCounts.quotation,
      badgeBg: "bg-[#fbf1d6]",
      badgeText: "text-[#6f5212]",
    },
    {
      id: "active",
      label: t("Active", "النشطة"),
      count: stageCounts.active,
      badgeBg: "bg-[#e4f5eb]",
      badgeText: "text-[#166c3c]",
    },
    {
      id: "history",
      label: t("History", "السجل"),
      count: stageCounts.history,
      badgeBg: "bg-[#eceff3]",
      badgeText: "text-[#475569]",
    },
  ];

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-[32px] py-[24px] flex flex-col gap-[24px]">
      {/* ─────────────────────────────────────────────────────────────
          1. PAGE HEADER (Figma 1149:6856)
      ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-[16px]">
        <div className="flex flex-col gap-[4px]">
          <h1 className="text-[26px] sm:text-[28px] font-extrabold leading-[36px] tracking-[-0.28px] text-[#061426]">
            {t("My freight requests", "طلبات الشحن الخاصة بي")}
          </h1>
          <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
            {t(
              `${allRequests.length} requests available in this workspace.`,
              `${allRequests.length} طلبات متاحة في مساحة العمل هذه.`
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onNewRequest}
          className="inline-flex items-center justify-center gap-[8px] h-[44px] px-[24px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[14px] font-bold leading-[22px] shadow-[0_4px_14px_rgba(241,160,55,0.32)] transition-all active:scale-95 cursor-pointer shrink-0"
        >
          <img
            src={myRequestsAsset("icon-plus.svg")}
            alt=""
            width={16}
            height={16}
            className="w-[16px] h-[16px]"
          />
          <span>{t("New freight request", "طلب شحن جديد")}</span>
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. REQUESTS SUMMARY DARK NAVY BANNER (Figma 1149:6857)
             Hidden automatically in Empty Workspace state (1149:8439)
      ───────────────────────────────────────────────────────────── */}
      {allRequests.length > 0 && (
        <div className="relative rounded-[20px] bg-[#061529] px-[20px] sm:px-[28px] py-[20px] overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-[20px] shadow-[0_12px_28px_rgba(6,21,41,0.18)]">
          {/* Decorative Multimodal Freight Image Anchor */}
          <div
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 end-0 w-[420px] overflow-hidden opacity-90"
          >
            <img
              src={myRequestsAsset("mode-multimodal-strip.webp")}
              alt=""
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="w-full h-full object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                backgroundImage: isArabic
                  ? "linear-gradient(270deg, #061529 0%, rgba(6,21,41,0.55) 70%, rgba(6,21,41,0.25) 100%)"
                  : "linear-gradient(90deg, #061529 0%, rgba(6,21,41,0.55) 70%, rgba(6,21,41,0.25) 100%)",
              }}
            />
          </div>

          {/* 4 Interactive KPI Metrics */}
          <div className="relative z-10 flex flex-wrap items-center gap-y-4">
            <button
              type="button"
              onClick={() => {
                setActiveStage("all");
                setNeedsActionOnly(false);
              }}
              className="flex flex-col gap-[4px] items-start pe-[24px] hover:opacity-85 transition-opacity cursor-pointer"
            >
              <span className="text-[12px] font-semibold leading-[16px] text-[#94aac8]">
                {t("Total requests", "إجمالي الطلبات")}
              </span>
              <span className="text-[28px] font-extrabold leading-[36px] tracking-[-0.28px] text-white">
                {stageCounts.all}
              </span>
            </button>

            <div className="hidden sm:block w-px h-[40px] bg-[#0c2340] shrink-0" />

            <button
              type="button"
              onClick={() => {
                setActiveStage("quotation");
                setNeedsActionOnly(false);
              }}
              className="flex flex-col gap-[4px] items-start sm:px-[24px] pe-[24px] hover:opacity-85 transition-opacity cursor-pointer"
            >
              <span className="inline-flex items-center gap-[6px] text-[12px] font-semibold leading-[16px] text-[#94aac8]">
                <img
                  src={clientHomeAsset("unread-marker.svg")}
                  alt=""
                  width={8}
                  height={8}
                  className="w-[8px] h-[8px]"
                />
                <span>{t("Offers to review", "عروض للمراجعة")}</span>
              </span>
              <span className="text-[28px] font-extrabold leading-[36px] tracking-[-0.28px] text-white">
                {stageCounts.quotation}
              </span>
            </button>

            <div className="hidden sm:block w-px h-[40px] bg-[#0c2340] shrink-0" />

            <button
              type="button"
              onClick={() => {
                setActiveStage("active");
                setNeedsActionOnly(false);
              }}
              className="flex flex-col gap-[4px] items-start sm:px-[24px] pe-[24px] hover:opacity-85 transition-opacity cursor-pointer"
            >
              <span className="inline-flex items-center gap-[6px] text-[12px] font-semibold leading-[16px] text-[#94aac8]">
                <img
                  src={myRequestsAsset("dot-active.svg")}
                  alt=""
                  width={8}
                  height={8}
                  className="w-[8px] h-[8px]"
                />
                <span>{t("Active shipments", "الشحنات النشطة")}</span>
              </span>
              <span className="text-[28px] font-extrabold leading-[36px] tracking-[-0.28px] text-white">
                {stageCounts.active}
              </span>
            </button>

            <div className="hidden sm:block w-px h-[40px] bg-[#0c2340] shrink-0" />

            <button
              type="button"
              onClick={() => {
                setActiveStage("all");
                setNeedsActionOnly((prev) => !prev);
              }}
              className="flex flex-col gap-[4px] items-start sm:px-[24px] hover:opacity-85 transition-opacity cursor-pointer"
            >
              <span className="inline-flex items-center gap-[6px] text-[12px] font-semibold leading-[16px] text-[#94aac8]">
                <img
                  src={myRequestsAsset("dot-action.svg")}
                  alt=""
                  width={8}
                  height={8}
                  className="w-[8px] h-[8px]"
                />
                <span>{t("Needs your action", "تحتاج إجراءك")}</span>
              </span>
              <span className="text-[28px] font-extrabold leading-[36px] tracking-[-0.28px] text-white">
                {needsActionCount}
              </span>
            </button>
          </div>

          {/* Right: By transport mode chips */}
          <div className="relative z-10 flex flex-col gap-[8px] items-start lg:items-end">
            <span className="text-[12px] font-semibold leading-[16px] text-[#94aac8]">
              {t("By transport mode", "حسب وسيلة النقل")}
            </span>
            <div className="flex flex-wrap items-center gap-[8px]">
              {modeCounts.sea > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setModeFilter((prev) => (prev === "sea" ? "all" : "sea"))
                  }
                  className={`inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full border text-[13px] font-semibold leading-[18px] transition-all cursor-pointer ${
                    modeFilter === "sea"
                      ? "bg-[#3f9beb] border-[#8cc7ff] text-[#061529]"
                      : "bg-[#e8f1ff] border-[#dbe9ff] text-[#1d4f91] hover:bg-white"
                  }`}
                >
                  <img
                    src={myRequestsAsset("icon-mode-sea.svg")}
                    alt=""
                    width={14}
                    height={14}
                    className="w-[14px] h-[14px]"
                  />
                  <span>
                    {t("Sea", "بحري")} · {modeCounts.sea}
                  </span>
                </button>
              )}
              {modeCounts.air > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setModeFilter((prev) => (prev === "air" ? "all" : "air"))
                  }
                  className={`inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full border text-[13px] font-semibold leading-[18px] transition-all cursor-pointer ${
                    modeFilter === "air"
                      ? "bg-[#3f9beb] border-[#8cc7ff] text-[#061529]"
                      : "bg-[#eef6ff] border-[#cfe4ff] text-[#0f64ae] hover:bg-white"
                  }`}
                >
                  <img
                    src={clientHomeAsset("icon-plane.svg")}
                    alt=""
                    width={14}
                    height={14}
                    className="w-[14px] h-[14px]"
                  />
                  <span>
                    {t("Air", "جوي")} · {modeCounts.air}
                  </span>
                </button>
              )}
              {modeCounts.road > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setModeFilter((prev) => (prev === "road" ? "all" : "road"))
                  }
                  className={`inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full border text-[13px] font-semibold leading-[18px] transition-all cursor-pointer ${
                    modeFilter === "road"
                      ? "bg-[#3f9beb] border-[#8cc7ff] text-[#061529]"
                      : "bg-[#fef6e7] border-[#f4ddb1] text-[#8a5a00] hover:bg-white"
                  }`}
                >
                  <img
                    src={clientHomeAsset("icon-truck.svg")}
                    alt=""
                    width={14}
                    height={14}
                    className="w-[14px] h-[14px]"
                  />
                  <span>
                    {t("Road", "بري")} · {modeCounts.road}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          3. BODY: CARDS COLUMN (max 1100px) + 256px LIVE UPDATES SIDEBAR
      ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col xl:flex-row items-start gap-[20px] w-full">
        {/* Main Column */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-[20px]">
          {/* Stage Tabs Glass Bar (Figma 1149:6859) */}
          <div className="w-full overflow-x-auto pb-1">
            <div
              className="inline-flex items-center gap-[4px] p-[4px] rounded-[8px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)]"
              style={{
                backgroundImage:
                  "linear-gradient(175deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.62) 100%)",
              }}
              role="tablist"
              aria-label={t("Request stages", "مراحل الطلبات")}
            >
              {stageTabs.map((tab) => {
                const isActive = activeStage === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveStage(tab.id)}
                    className={`inline-flex items-center gap-[8px] px-[12px] py-[8px] rounded-[8px] text-[13px] font-semibold leading-[18px] transition-all cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "bg-white border border-[#d0d9e6] text-[#061426] shadow-[0_1px_3px_rgba(10,31,61,0.08)]"
                        : "border border-transparent text-[#182436] hover:bg-white/50"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`inline-flex items-center justify-center h-[20px] px-[8px] rounded-full text-[12px] font-semibold leading-[16px] ${tab.badgeBg} ${tab.badgeText}`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filters Row (Figma 1149:6860 & 1149:8682) */}
          <div className="flex flex-wrap items-center gap-[8px] w-full">
            {/* Frosted Glass Search Input */}
            <div
              className="flex items-center gap-[8px] h-[40px] w-full sm:w-[320px] px-[12px] rounded-[8px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] focus-within:border-[#3f9beb] transition-colors"
              style={{
                backgroundImage:
                  "linear-gradient(173deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.62) 100%)",
              }}
            >
              <img
                src={myRequestsAsset("icon-search.svg")}
                alt=""
                width={18}
                height={18}
                className="w-[18px] h-[18px] shrink-0"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(
                  "Search by RFQ, route, or cargo…",
                  "ابحث برقم الطلب أو المسار أو البضاعة…"
                )}
                className="flex-1 min-w-0 bg-transparent text-[14px] font-medium text-[#061426] placeholder:text-[#4e5e75] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label={t("Clear search", "مسح البحث")}
                  className="p-0.5 rounded-full hover:bg-black/5 cursor-pointer shrink-0"
                >
                  <img
                    src={myRequestsAsset("icon-clear.svg")}
                    alt=""
                    width={16}
                    height={16}
                    className="w-[16px] h-[16px]"
                  />
                </button>
              )}
            </div>

            {/* Mode FilterChip */}
            <div className="relative" ref={modeMenuRef}>
              {modeFilter === "all" ? (
                <button
                  type="button"
                  onClick={() => {
                    setModeMenuOpen((v) => !v);
                    setStatusMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-[4px] h-[32px] px-[12px] rounded-full bg-white border border-[#d0d9e6] hover:border-[#3f9beb] text-[13px] font-semibold text-[#182436] transition-colors cursor-pointer"
                >
                  <span>{t("Mode", "الوسيلة")}</span>
                  <img
                    src={myRequestsAsset("icon-chevron.svg")}
                    alt=""
                    width={16}
                    height={16}
                    className="w-[16px] h-[16px]"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setModeFilter("all")}
                  className="inline-flex items-center gap-[6px] h-[32px] px-[12px] rounded-full bg-[#dbe9ff] border border-[#3f9beb] text-[13px] transition-colors cursor-pointer"
                >
                  <span className="font-semibold text-[#0f64ae]">
                    {t("Mode", "الوسيلة")}
                  </span>
                  <span className="font-bold text-[#061426]">
                    {modeLabelMap[modeFilter]}
                  </span>
                  <img
                    src={myRequestsAsset("icon-chip-close.svg")}
                    alt=""
                    width={16}
                    height={16}
                    className="w-[16px] h-[16px]"
                  />
                </button>
              )}

              {modeMenuOpen && (
                <div className="absolute start-0 mt-1.5 w-[160px] rounded-[12px] bg-white/95 backdrop-blur-md border border-[#d0d9e6] shadow-[0_12px_28px_rgba(10,31,61,0.16)] p-1.5 z-30 flex flex-col gap-0.5">
                  {(["all", "sea", "air", "road"] as ModeFilter[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setModeFilter(m);
                        setModeMenuOpen(false);
                      }}
                      className={`w-full text-start px-3 py-1.5 rounded-[8px] text-[13px] font-semibold transition-colors cursor-pointer ${
                        modeFilter === m
                          ? "bg-[#dbe9ff] text-[#061426]"
                          : "text-[#182436] hover:bg-[#f2f5fa]"
                      }`}
                    >
                      {m === "all"
                        ? t("All modes", "كل الوسائل")
                        : modeLabelMap[m]}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Status FilterChip */}
            <div className="relative" ref={statusMenuRef}>
              {statusFilter === "all" ? (
                <button
                  type="button"
                  onClick={() => {
                    setStatusMenuOpen((v) => !v);
                    setModeMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-[4px] h-[32px] px-[12px] rounded-full bg-white border border-[#d0d9e6] hover:border-[#3f9beb] text-[13px] font-semibold text-[#182436] transition-colors cursor-pointer"
                >
                  <span>{t("Status", "الحالة")}</span>
                  <img
                    src={myRequestsAsset("icon-chevron.svg")}
                    alt=""
                    width={16}
                    height={16}
                    className="w-[16px] h-[16px]"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStatusFilter("all")}
                  className="inline-flex items-center gap-[6px] h-[32px] px-[12px] rounded-full bg-[#dbe9ff] border border-[#3f9beb] text-[13px] transition-colors cursor-pointer"
                >
                  <span className="font-semibold text-[#0f64ae]">
                    {t("Status", "الحالة")}
                  </span>
                  <span className="font-bold text-[#061426]">
                    {statusLabelMap[statusFilter]}
                  </span>
                  <img
                    src={myRequestsAsset("icon-chip-close.svg")}
                    alt=""
                    width={16}
                    height={16}
                    className="w-[16px] h-[16px]"
                  />
                </button>
              )}

              {statusMenuOpen && (
                <div className="absolute start-0 mt-1.5 w-[210px] rounded-[12px] bg-white/95 backdrop-blur-md border border-[#d0d9e6] shadow-[0_12px_28px_rgba(10,31,61,0.16)] p-1.5 z-30 flex flex-col gap-0.5">
                  {(
                    [
                      "all",
                      "collecting",
                      "clarification",
                      "offers_ready",
                      "approved",
                      "completed",
                    ] as StatusFilter[]
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setStatusFilter(st);
                        setStatusMenuOpen(false);
                      }}
                      className={`w-full text-start px-3 py-1.5 rounded-[8px] text-[13px] font-semibold transition-colors cursor-pointer ${
                        statusFilter === st
                          ? "bg-[#dbe9ff] text-[#061426]"
                          : "text-[#182436] hover:bg-[#f2f5fa]"
                      }`}
                    >
                      {st === "all"
                        ? t("All statuses", "كل الحالات")
                        : statusLabelMap[st]}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Active "Needs your action" chip */}
            {needsActionOnly && (
              <button
                type="button"
                onClick={() => setNeedsActionOnly(false)}
                className="inline-flex items-center gap-[6px] h-[32px] px-[12px] rounded-full bg-[#dbe9ff] border border-[#3f9beb] text-[13px] cursor-pointer"
              >
                <span className="font-semibold text-[#0f64ae]">
                  {t("Filter", "تصفية")}
                </span>
                <span className="font-bold text-[#061426]">
                  {t("Needs action", "تحتاج إجراء")}
                </span>
                <img
                  src={myRequestsAsset("icon-chip-close.svg")}
                  alt=""
                  width={16}
                  height={16}
                  className="w-[16px] h-[16px]"
                />
              </button>
            )}

            <div className="flex-1 hidden sm:block" />

            {/* Clear all Ghost Button (Figma 1149:8682) */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="h-[40px] px-[16px] rounded-[8px] text-[14px] font-bold leading-[22px] text-[#0050c4] hover:bg-[#dbe9ff]/50 transition-colors cursor-pointer"
              >
                {t("Clear all", "مسح الكل")}
              </button>
            )}
          </div>

          {/* ─────────────────────────────────────────────────────────────
              REQUEST LIST / VIEW SWITCHER / EMPTY & NO RESULTS STATES
          ───────────────────────────────────────────────────────────── */}
          {allRequests.length === 0 ? (
            /* EMPTY WORKSPACE STATE (Figma 1149:8439) */
            <div
              className="w-full rounded-[14px] py-[24px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col items-center justify-center"
              style={{
                backgroundImage:
                  "linear-gradient(165deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.62) 100%)",
              }}
            >
              <div className="max-w-[480px] px-[24px] py-[40px] flex flex-col items-center gap-[12px] text-center">
                <div className="w-[48px] h-[48px] rounded-[8px] bg-[#eef6ff] flex items-center justify-center">
                  <img
                    src={myRequestsAsset("icon-empty-queue.svg")}
                    alt=""
                    width={24}
                    height={24}
                    className="w-[24px] h-[24px]"
                  />
                </div>
                <p className="text-[16px] font-bold leading-[24px] text-[#061426]">
                  {t("No matching requests", "لا توجد طلبات بعد")}
                </p>
                <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                  {t(
                    "There is nothing in this queue yet.",
                    "لا يوجد شيء في هذه القائمة حتى الآن."
                  )}
                </p>
                <button
                  type="button"
                  onClick={onNewRequest}
                  className="mt-1 h-[40px] px-[24px] rounded-[8px] bg-[#f1a037] hover:bg-[#e59225] text-[#061529] text-[14px] font-bold leading-[22px] transition-all active:scale-95 cursor-pointer"
                >
                  {t("New RFQ request", "طلب عرض سعر جديد")}
                </button>
              </div>
            </div>
          ) : filteredRequests.length === 0 ? (
            /* NO RESULTS STATE (Figma 1149:8675) */
            <div
              className="w-full rounded-[14px] py-[24px] backdrop-blur-[10px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] flex flex-col items-center justify-center"
              style={{
                backgroundImage:
                  "linear-gradient(165deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 50%), linear-gradient(90deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.62) 100%)",
              }}
            >
              <div className="max-w-[480px] px-[24px] py-[40px] flex flex-col items-center gap-[12px] text-center">
                <div className="w-[48px] h-[48px] rounded-[8px] bg-[#f2f5fa] flex items-center justify-center">
                  <img
                    src={myRequestsAsset("icon-no-results.svg")}
                    alt=""
                    width={24}
                    height={24}
                    className="w-[24px] h-[24px]"
                  />
                </div>
                <p className="text-[16px] font-bold leading-[24px] text-[#061426]">
                  {t("No matching requests", "لا توجد طلبات مطابقة")}
                </p>
                <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                  {t(
                    "Adjust or clear one or more filters.",
                    "عدّل أو امسح واحداً أو أكثر من الفلاتر."
                  )}
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-1 h-[40px] px-[20px] rounded-[8px] bg-white border-[1.5px] border-[#061529] hover:bg-[#f2f5fa] text-[#061426] text-[14px] font-bold leading-[22px] transition-all active:scale-95 cursor-pointer"
                >
                  {t("Clear all", "مسح الكل")}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-[14px] w-full">
              {/* View Switcher Toolbar (Figma 1153:12845) */}
              <div className="flex items-center justify-end gap-[10px]">
                <span className="text-[12px] font-semibold text-[#4e5e75]">
                  {t("View", "العرض")}
                </span>
                <div
                  className="inline-flex items-center gap-[2px] p-[4px] rounded-[12px] backdrop-blur-[8px] border border-white/95 shadow-[2px_6px_8px_rgba(10,31,61,0.08)]"
                  style={{
                    backgroundImage:
                      "linear-gradient(180deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.55) 100%)",
                  }}
                >
                  {/* Medium cards */}
                  <button
                    type="button"
                    onClick={() => setViewMode("medium")}
                    title={t("Medium cards", "بطاقات متوسطة")}
                    aria-label={t("Medium cards", "بطاقات متوسطة")}
                    className={`w-[40px] h-[32px] rounded-[9px] flex items-center justify-center transition-all cursor-pointer ${
                      viewMode === "medium"
                        ? "bg-white/95 border border-[#c9d5e6] shadow-[2px_4px_5px_rgba(10,31,61,0.14)]"
                        : "hover:bg-white/50"
                    }`}
                  >
                    <div className="relative w-[20px] h-[20px]">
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
                    </div>
                  </button>

                  {/* Small cards (default in My Requests) */}
                  <button
                    type="button"
                    onClick={() => setViewMode("small")}
                    title={t("Small cards", "بطاقات مضغوطة")}
                    aria-label={t("Small cards", "بطاقات مضغوطة")}
                    className={`w-[40px] h-[32px] rounded-[9px] flex items-center justify-center transition-all cursor-pointer ${
                      viewMode === "small"
                        ? "bg-white/95 border border-[#c9d5e6] shadow-[2px_4px_5px_rgba(10,31,61,0.14)]"
                        : "hover:bg-white/50"
                    }`}
                  >
                    <div className="relative w-[20px] h-[20px]">
                      {[3.5, 7.5, 11.5, 15.5].map((top) => (
                        <span
                          key={top}
                          style={{ top: `${top}px` }}
                          className={`absolute left-[2px] w-[16px] h-[2px] rounded-[1px] ${
                            viewMode === "small" ? "bg-[#1d4f91]" : "bg-[#4e5e75]"
                          }`}
                        />
                      ))}
                    </div>
                  </button>

                  {/* Grid cards */}
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    title={t("Grid cards", "عرض شبكي")}
                    aria-label={t("Grid cards", "عرض شبكي")}
                    className={`w-[40px] h-[32px] rounded-[9px] flex items-center justify-center transition-all cursor-pointer ${
                      viewMode === "grid"
                        ? "bg-white/95 border border-[#c9d5e6] shadow-[2px_4px_5px_rgba(10,31,61,0.14)]"
                        : "hover:bg-white/50"
                    }`}
                  >
                    <div className="relative w-[20px] h-[20px]">
                      {[3, 10.5].map((top) =>
                        [2, 7.6, 13.2].map((left) => (
                          <span
                            key={`${top}-${left}`}
                            style={{ top: `${top}px`, left: `${left}px` }}
                            className={`absolute w-[4.4px] h-[6.5px] rounded-[1.2px] ${
                              viewMode === "grid"
                                ? "bg-[#1d4f91]"
                                : "bg-[#4e5e75]"
                            }`}
                          />
                        ))
                      )}
                    </div>
                  </button>
                </div>
              </div>

              {/* Cards Container */}
              <div
                className={
                  viewMode === "grid"
                    ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[14px] w-full"
                    : "flex flex-col gap-[12px] w-full"
                }
              >
                {pagination.pageItems.map((item) => (
                  <ClientRequestTicketCard
                    key={item.id}
                    item={item}
                    viewMode={viewMode}
                    onAction={handleCardAction}
                  />
                ))}
              </div>
              <PaginationBar
                page={pagination.page}
                totalPages={pagination.totalPages}
                totalItems={pagination.totalItems}
                pageSize={pagination.pageSize}
                startIndex={pagination.startIndex}
                endIndex={pagination.endIndex}
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
                pageSizeOptions={[10, 20, 50]}
                itemLabelEn="requests"
                itemLabelAr="طلب"
                hasMore={hasMoreRfqs}
                loadingMore={loadingMoreRfqs}
                onLoadMore={onLoadMoreRfqs}
              />
            </div>
          )}
        </div>

        {/* Right 256px Live Updates Sidebar */}
        <aside className="w-full xl:w-[256px] shrink-0">
          <LiveUpdatesPanel
            notifications={notifications}
            onNotificationClick={handleNotificationClick}
            onViewAllNotifications={() => {
              if (onMarkAllNotificationsRead) {
                onMarkAllNotificationsRead();
              } else {
                setFallbackNotifications((prev) =>
                  prev.map((n) => ({ ...n, unread: false }))
                );
              }
            }}
          />
        </aside>
      </div>
    </div>
  );
}

export default SpiderMyRequestsView;
