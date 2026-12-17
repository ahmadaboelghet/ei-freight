import React, { useMemo, useState } from "react";
import { RfqRecord, ShipmentMode } from "../../../types/domain";
import { ClientProfile, ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import {
  IconSearch,
  IconPlus,
  IconShip,
  IconPlane,
  IconTruck,
  IconClock,
  IconShield,
  IconPipeline,
} from "../../../components/ui/Icons";

interface AdminCommandCenterTabProps {
  rfqs: RfqRecord[];
  clients: ClientProfile[];
  providers: ProviderProfile[];
  loading?: boolean;
  onOpenRfq: (rfq: RfqRecord) => void;
  onNavigateTab: (tab: string, stageFilter?: string) => void;
  onOpenCreateRfq: () => void;
}

const HERO_BG = `${import.meta.env.BASE_URL}spider/hero-photo.webp`;

function daysBetween(dateStr?: string): number {
  if (!dateStr) return 0;
  const ts = new Date(dateStr).getTime();
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)));
}

function ModeIcon({ mode, className = "w-3.5 h-3.5" }: { mode: ShipmentMode; className?: string }) {
  if (mode === "air") return <IconPlane className={className} />;
  if (mode === "road") return <IconTruck className={className} />;
  return <IconShip className={className} />;
}

export function AdminCommandCenterTab({
  rfqs,
  clients,
  providers,
  loading = false,
  onOpenRfq,
  onNavigateTab,
  onOpenCreateRfq,
}: AdminCommandCenterTabProps) {
  const { lang, t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"oldest" | "newest">("oldest");
  const [activeFilter, setActiveFilter] = useState<"all" | "admin" | "others">("all");

  const filteredRfqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rfqs;
    return rfqs.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        (r.clientCompany || "").toLowerCase().includes(q) ||
        (r.origin || "").toLowerCase().includes(q) ||
        (r.destination || "").toLowerCase().includes(q)
    );
  }, [rfqs, searchQuery]);

  // 6 Stage Folder counts
  const stageCounts = useMemo(() => {
    const request = filteredRfqs.filter((r) => r.stage === "request").length;
    const rfq = filteredRfqs.filter((r) => r.stage === "rfq").length;
    const offer = filteredRfqs.filter((r) => r.stage === "offer").length;
    const quotation = filteredRfqs.filter((r) => r.stage === "quotation").length;
    const active = filteredRfqs.filter((r) =>
      ["approved", "in_progress"].includes(r.stage)
    ).length;
    const history = filteredRfqs.filter((r) => r.stage === "history").length;
    return { request, rfq, offer, quotation, active, history };
  }, [filteredRfqs]);

  const sortFn = (a: RfqRecord, b: RfqRecord) => {
    const ta = new Date(a.createdAt).getTime() || 0;
    const tb = new Date(b.createdAt).getTime() || 0;
    return sortOrder === "oldest" ? ta - tb : tb - ta;
  };

  const requestsCol = useMemo(
    () =>
      filteredRfqs
        .filter((r) => r.stage === "request")
        .sort(sortFn)
        .slice(0, 4),
    [filteredRfqs, sortOrder]
  );

  const offersCol = useMemo(
    () =>
      filteredRfqs
        .filter((r) => r.stage === "offer")
        .sort(sortFn)
        .slice(0, 4),
    [filteredRfqs, sortOrder]
  );

  const quotationsCol = useMemo(
    () =>
      filteredRfqs
        .filter((r) => r.stage === "quotation")
        .sort(sortFn)
        .slice(0, 4),
    [filteredRfqs, sortOrder]
  );

  const activeTableRfqs = useMemo(() => {
    const open = filteredRfqs.filter((r) => r.stage !== "history");
    if (activeFilter === "admin") {
      return open
        .filter((r) => ["request", "offer"].includes(r.stage))
        .slice(0, 6);
    }
    if (activeFilter === "others") {
      return open
        .filter((r) => !["request", "offer"].includes(r.stage))
        .slice(0, 6);
    }
    return open.slice(0, 6);
  }, [filteredRfqs, activeFilter]);

  const waitingBreakdown = useMemo(() => {
    return {
      providerQuotes: filteredRfqs.filter((r) => r.stage === "rfq").length,
      clientDecision: filteredRfqs.filter((r) => r.stage === "quotation").length,
      clientClarification: filteredRfqs.filter((r) => r.status === "clarification_required").length,
      inExecution: filteredRfqs.filter((r) =>
        ["approved", "in_progress"].includes(r.stage)
      ).length,
      clientDraft: filteredRfqs.filter((r) => r.status === "draft").length,
    };
  }, [filteredRfqs]);

  const pendingClients = useMemo(
    () => clients.filter((c) => c.status === "pending_approval").length,
    [clients]
  );
  const pendingProviders = useMemo(
    () => providers.filter((p) => p.status === "pending_approval").length,
    [providers]
  );

  const adminActionCount = stageCounts.offer + stageCounts.request;

  const todayLabel = new Date().toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const folders = [
    {
      key: "request",
      title: t("Request", "الطلبات"),
      count: stageCounts.request,
      sub: t("New requests", "طلبات جديدة"),
      bg: "from-[#d8e8ff] to-[#bcd6ff]",
      tabBg: "bg-[#8ab8ff]",
      stage: "PENDING_ADMIN_REVIEW",
    },
    {
      key: "rfq",
      title: t("RFQ", "تسعير"),
      count: stageCounts.rfq,
      sub: t("Released for pricing", "مرسلة للمزودين"),
      bg: "from-[#e8dcff] to-[#d4bfff]",
      tabBg: "bg-[#b48eff]",
      stage: "DISPATCHED_TO_PROVIDERS",
    },
    {
      key: "offer",
      title: t("Offer", "العروض"),
      count: stageCounts.offer,
      sub: t("Offers submitted", "عروض مقدمة"),
      bg: "from-[#f5e3d3] to-[#ebd0b8]",
      tabBg: "bg-[#d4a882]",
      stage: "QUOTES_RECEIVED",
    },
    {
      key: "quotation",
      title: t("Quotation", "عروض الأسعار"),
      count: stageCounts.quotation,
      sub: t("Sent to clients", "مرسلة للعملاء"),
      bg: "from-[#fde9b8] to-[#fad784]",
      tabBg: "bg-[#f5b938]",
      stage: "OFFERS_SENT_TO_CLIENT",
    },
    {
      key: "active",
      title: t("Active", "نشطة"),
      count: stageCounts.active,
      sub: t("Offer selected · active", "قيد التنفيذ"),
      bg: "from-[#d3f3df] to-[#b5e8c9]",
      tabBg: "bg-[#5ecb8a]",
      stage: "IN_EXECUTION",
    },
    {
      key: "history",
      title: t("History", "السجل"),
      count: stageCounts.history,
      sub: t("Closed records", "سجلات مغلقة"),
      bg: "from-[#e2e8f0] to-[#cbd5e1]",
      tabBg: "bg-[#94a3b8]",
      stage: "COMPLETED",
    },
  ];

  const renderStatusPill = (stage: string) => {
    switch (stage) {
      case "PENDING_ADMIN_REVIEW":
        if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-6 animate-pulse">
        <div className="h-9 w-64 rounded-full bg-white/70" />
        <div className="h-[260px] rounded-[20px] bg-[#0a1d36]/20" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
        </div>
      </div>
    );
  }

  return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fee2e2] text-[#b91c1c]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ef4444]" />
            {t("MANUAL SOURCING", "توجيه يدوي")}
          </span>
        );
      case "QUOTES_RECEIVED":
      case "COMMERCIAL_REVIEW":
        if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-6 animate-pulse">
        <div className="h-9 w-64 rounded-full bg-white/70" />
        <div className="h-[260px] rounded-[20px] bg-[#0a1d36]/20" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
        </div>
      </div>
    );
  }

  return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#b45309]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
            {t("COMMERCIAL REVIEW", "مراجعة تجارية")}
          </span>
        );
      case "DISPATCHED_TO_PROVIDERS":
        if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-6 animate-pulse">
        <div className="h-9 w-64 rounded-full bg-white/70" />
        <div className="h-[260px] rounded-[20px] bg-[#0a1d36]/20" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
        </div>
      </div>
    );
  }

  return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ede9fe] text-[#6d28d9]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#8b5cf6]" />
            {t("AWAITING QUOTES", "بانتظار العروض")}
          </span>
        );
      case "OFFERS_SENT_TO_CLIENT":
        if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-6 animate-pulse">
        <div className="h-9 w-64 rounded-full bg-white/70" />
        <div className="h-[260px] rounded-[20px] bg-[#0a1d36]/20" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
        </div>
      </div>
    );
  }

  return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef9c3] text-[#a16207]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#eab308]" />
            {t("OFFERS SENT", "تم إرسال العروض")}
          </span>
        );
      default:
        if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-6 animate-pulse">
        <div className="h-9 w-64 rounded-full bg-white/70" />
        <div className="h-[260px] rounded-[20px] bg-[#0a1d36]/20" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
        </div>
      </div>
    );
  }

  return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#dcfce7] text-[#15803d]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]" />
            {t("IN EXECUTION", "قيد التنفيذ")}
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-6 animate-pulse">
        <div className="h-9 w-64 rounded-full bg-white/70" />
        <div className="h-[260px] rounded-[20px] bg-[#0a1d36]/20" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-6">
      {/* Breadcrumb & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
          <span>{t("Admin", "الإدارة")}</span>
          <span>›</span>
          <span className="font-semibold text-[#061426]">{t("Command center", "مركز القيادة")}</span>
        </div>

        <div className="relative w-full sm:w-[280px]">
          <IconSearch className="w-4 h-4 text-[#9cb1c9] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("Search ID, client, route…", "ابحث بالرقم، العميل، المسار…")}
            className="w-full h-9 ps-9 pe-3 rounded-full bg-[#0a1d36] text-white placeholder-[#9cb1c9] text-[12px] border border-white/10 focus:outline-none focus:ring-2 focus:ring-[#3f9beb]"
          />
        </div>
      </div>

      {/* Hero Command Center Card */}
      <section className="relative rounded-[20px] overflow-hidden shadow-lg border border-white/20">
        <img
          src={HERO_BG}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(6,20,38,0.88) 0%, rgba(10,29,54,0.78) 60%, rgba(6,20,38,0.92) 100%)",
          }}
        />

        <div className="relative z-10 p-5 sm:p-7 space-y-6">
          {/* Top Hero Row */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-[24px] sm:text-[28px] font-extrabold text-white tracking-tight">
                {t("Command center", "مركز القيادة")}
              </h1>
              <p className="text-[13px] text-[#c5d4e6] mt-1">
                {adminActionCount === 0
                  ? t(
                      `${todayLabel} · Nothing needs your action right now`,
                      `${todayLabel} · لا توجد عناصر تحتاج إجراءك حالياً`
                    )
                  : `${todayLabel} · ${t(
                      `${adminActionCount} items need your action · ${stageCounts.quotation} quotation awaiting client`,
                      `${adminActionCount} عناصر تحتاج إجراءك · ${stageCounts.quotation} عروض بانتظار العميل`
                    )}`}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab("requests")}
                className="h-10 px-5 rounded-[10px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <IconPipeline className="w-4 h-4" />
                <span>{t("Open pipeline", "فتح المسار")}</span>
              </button>
              <button
                type="button"
                onClick={onOpenCreateRfq}
                className="h-10 px-5 rounded-[10px] bg-[#f5a623] hover:bg-[#e09416] text-[#061426] text-[13px] font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <IconPlus className="w-4 h-4" />
                <span>{t("Create RFQ", "إنشاء طلب")}</span>
              </button>
            </div>
          </div>

          {/* Lifecycle Header */}
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#9cb1c9]">
            <span className="font-bold text-[#6fb4f7]">{t("RFQ LIFECYCLE", "دورة حياة الطلبات")}</span>
            <span>
              {t(
                `${filteredRfqs.length} requests · each counted once, in its current stage`,
                `${filteredRfqs.length} طلب · يُحسب كل طلب مرة واحدة في مرحلته الحالية`
              )}
            </span>
          </div>

          {/* 6 Stage Folders */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {folders.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => onNavigateTab("requests", f.stage)}
                className="group text-start relative pt-3 transition-transform hover:-translate-y-0.5 cursor-pointer"
              >
                {/* Folder Tab */}
                <div className={`w-16 h-3.5 rounded-t-[8px] ${f.tabBg} ms-2`} />
                {/* Folder Body */}
                <div
                  className={`rounded-[14px] rounded-tl-none bg-gradient-to-br ${f.bg} p-4 shadow-md border border-white/60 text-[#061426] min-h-[112px] flex flex-col justify-between`}
                >
                  <div className="text-[13px] font-bold text-[#061426]/85">{f.title}</div>
                  <div>
                    <div className="text-[28px] font-extrabold leading-none">{f.count}</div>
                    <div className="text-[11px] text-[#334155] mt-1.5 truncate">{f.sub}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Requests, offers and quotations */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-extrabold text-[#061426]">
              {t("Requests, offers and quotations", "الطلبات والعروض وعروض الأسعار")}
            </h2>
            <p className="text-[12px] text-[#64748b]">
              {t(
                "Open items in each stage · sorted by how long they have been waiting",
                "العناصر المفتوحة في كل مرحلة · مرتبة حسب مدة الانتظار"
              )}
            </p>
          </div>

          <div className="inline-flex rounded-[10px] bg-white border border-[#cbd5e1] p-1">
            <button
              type="button"
              onClick={() => setSortOrder("oldest")}
              className={`px-3 py-1.5 rounded-[7px] text-[12px] font-semibold transition-colors cursor-pointer ${
                sortOrder === "oldest" ? "bg-[#061426] text-white" : "text-[#475569] hover:text-[#061426]"
              }`}
            >
              {t("Oldest first", "الأقدم أولاً")}
            </button>
            <button
              type="button"
              onClick={() => setSortOrder("newest")}
              className={`px-3 py-1.5 rounded-[7px] text-[12px] font-semibold transition-colors cursor-pointer ${
                sortOrder === "newest" ? "bg-[#061426] text-white" : "text-[#475569] hover:text-[#061426]"
              }`}
            >
              {t("Newest first", "الأحدث أولاً")}
            </button>
          </div>
        </div>

        {/* 3 Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {[
            {
              title: t("Requests", "الطلبات"),
              count: stageCounts.request,
              sub: t("Awaiting admin review", "بانتظار مراجعة الإدارة"),
              items: requestsCol,
              tint: "bg-[#f4f8ff] border-[#dbeafe]",
              footer: t("View all requests in pipeline »", "عرض كل الطلبات في المسار »"),
              stage: "PENDING_ADMIN_REVIEW",
            },
            {
              title: t("Offers", "العروض"),
              count: stageCounts.offer,
              sub: t("Provider offers to review", "عروض المزودين للمراجعة"),
              items: offersCol,
              tint: "bg-[#fdf7f2] border-[#fed7aa]",
              footer: t("View all offers in pipeline »", "عرض كل العروض في المسار »"),
              stage: "QUOTES_RECEIVED",
            },
            {
              title: t("Quotations", "عروض الأسعار"),
              count: stageCounts.quotation,
              sub: t("Sent to clients", "مرسلة للعملاء"),
              items: quotationsCol,
              tint: "bg-[#fefcf0] border-[#fde68a]",
              footer: t("View all quotations in pipeline »", "عرض كل عروض الأسعار »"),
              stage: "OFFERS_SENT_TO_CLIENT",
            },
          ].map((col) => (
            <div
              key={col.title}
              className={`rounded-[16px] border ${col.tint} p-4 flex flex-col justify-between gap-3`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-bold text-[#061426]">{col.title}</span>
                      <span className="text-[12px] font-bold text-[#64748b]">{col.count}</span>
                    </div>
                    <p className="text-[11px] text-[#64748b]">{col.sub}</p>
                  </div>
                  <span className="text-[11px] text-[#64748b]">
                    {sortOrder === "oldest" ? t("Oldest first", "الأقدم أولاً") : t("Newest first", "الأحدث أولاً")}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#64748b] px-1">
                  <span>{t("CLIENT · ROUTE", "العميل · المسار")}</span>
                  <span>{t("WAITING", "الانتظار")}</span>
                </div>

                <div className="space-y-2.5">
                  {col.items.length === 0 ? (
                    <div className="rounded-[12px] bg-white/70 border border-white p-6 text-center text-[12px] text-[#64748b]">
                      {t("No open items in this stage", "لا توجد عناصر مفتوحة في هذه المرحلة")}
                    </div>
                  ) : (
                    col.items.map((r) => {
                      const days = daysBetween(r.createdAt);
                      if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-6 animate-pulse">
        <div className="h-9 w-64 rounded-full bg-white/70" />
        <div className="h-[260px] rounded-[20px] bg-[#0a1d36]/20" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
        </div>
      </div>
    );
  }

  return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => onOpenRfq(r)}
                          className="w-full text-start rounded-[12px] bg-gradient-to-r from-[#e6f4fa] to-[#d9eef8] hover:from-[#dbeeff] hover:to-[#cde6f7] border border-white/90 p-3 shadow-sm transition-all flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-[13px] font-bold text-[#061426] truncate">
                              {r.clientCompany || t("Client", "عميل")}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#334155]">
                              <span className="truncate max-w-[95px]">{r.origin}</span>
                              <span className="text-[#64748b]">···</span>
                              <ModeIcon mode={r.mode} className="w-3.5 h-3.5 text-[#061426] shrink-0" />
                              <span className="text-[#64748b]">···</span>
                              <span className="truncate max-w-[95px]">{r.destination}</span>
                            </div>
                            <div className="text-[10px] text-[#64748b] truncate">
                              {r.id} · {r.stage.replace(/_/g, " ").toLowerCase()}
                            </div>
                          </div>

                          <div className="text-end shrink-0">
                            <div className="text-[12px] font-extrabold text-[#061426]">
                              {days === 0 ? t("Today", "اليوم") : `${days} d`}
                            </div>
                            <div className="text-[10px] text-[#64748b]">
                              {t("open", "مفتوح")} ›
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab("requests", col.stage)}
                className="text-start text-[12px] font-bold text-[#0062e6] hover:underline pt-1 cursor-pointer"
              >
                {col.footer}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Split: Active RFQs Table + Right Insights */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Active RFQs Table */}
        <div className="lg:col-span-8 rounded-[16px] bg-white/85 backdrop-blur-md border border-white shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h3 className="text-[16px] font-extrabold text-[#061426]">
                {t("Active RFQs", "الطلبات النشطة")}
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-[#e2e8f0] text-[#061426] text-[11px] font-bold">
                {filteredRfqs.filter((r) => r.stage !== "history").length}
              </span>
            </div>

            <div className="inline-flex rounded-[10px] bg-[#f1f5f9] p-1">
              {[
                { id: "all" as const, label: t("All", "الكل") },
                { id: "admin" as const, label: t("Waiting on admin", "بانتظار الإدارة") },
                { id: "others" as const, label: t("Waiting on others", "بانتظار الآخرين") },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-3 py-1 rounded-[7px] text-[12px] font-semibold transition-colors cursor-pointer ${
                    activeFilter === tab.id ? "bg-[#061426] text-white" : "text-[#475569] hover:text-[#061426]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                  <th className="py-2.5 pe-3 text-start">{t("REFERENCE", "المرجع")}</th>
                  <th className="py-2.5 px-3 text-start">{t("ROUTE", "المسار")}</th>
                  <th className="py-2.5 px-3 text-start">{t("STATUS", "الحالة")}</th>
                  <th className="py-2.5 px-3 text-start">{t("WAITING ON", "بانتظار")}</th>
                  <th className="py-2.5 px-3 text-start">{t("LAST ACTIVITY", "آخر نشاط")}</th>
                  <th className="py-2.5 ps-3 text-end"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[12px]">
                {activeTableRfqs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#64748b]">
                      {t("No matching active RFQs", "لا توجد طلبات نشطة مطابقة")}
                    </td>
                  </tr>
                ) : (
                  activeTableRfqs.map((r) => {
                    const isAdminSourcing = r.stage === "request";
                    const isAdminReview = r.stage === "offer";
                    const waitingOn =
                      isAdminSourcing || isAdminReview
                        ? t("Admin", "الإدارة")
                        : r.stage === "rfq"
                        ? t("Providers", "المزودون")
                        : r.stage === "quotation" || r.status === "clarification_required"
                        ? t("Client", "العميل")
                        : t("Execution", "التنفيذ");
                    const days = daysBetween(r.createdAt);

                    if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-6 animate-pulse">
        <div className="h-9 w-64 rounded-full bg-white/70" />
        <div className="h-[260px] rounded-[20px] bg-[#0a1d36]/20" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
          <div className="h-[260px] rounded-[16px] bg-white/70" />
        </div>
      </div>
    );
  }

  return (
                      <tr key={r.id} className="hover:bg-[#f8fafc] transition-colors">
                        <td className="py-3 pe-3">
                          <div className="font-bold text-[#061426]">{r.id}</div>
                          <div className="text-[11px] text-[#64748b] truncate max-w-[130px]">
                            {r.clientCompany}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 text-[#061426] font-medium">
                            <ModeIcon mode={r.mode} className="w-3.5 h-3.5 text-[#0062e6] shrink-0" />
                            <span className="truncate max-w-[160px]">
                              {r.origin} {t("to", "إلى")} {r.destination}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3">{renderStatusPill(r.stage)}</td>
                        <td className="py-3 px-3 text-[#334155] font-medium">{waitingOn}</td>
                        <td className="py-3 px-3 text-[#64748b]">
                          {days === 0 ? t("Today", "اليوم") : `${days} d`}
                        </td>
                        <td className="py-3 ps-3 text-end">
                          {isAdminSourcing ? (
                            <button
                              type="button"
                              onClick={() => onOpenRfq(r)}
                              className="px-3 py-1.5 rounded-[8px] bg-[#f5a623] hover:bg-[#e09416] text-[#061426] text-[11px] font-bold whitespace-nowrap cursor-pointer"
                            >
                              {t("Source providers", "توجيه للمزودين")}
                            </button>
                          ) : isAdminReview ? (
                            <button
                              type="button"
                              onClick={() => onOpenRfq(r)}
                              className="px-3 py-1.5 rounded-[8px] bg-[#f5a623] hover:bg-[#e09416] text-[#061426] text-[11px] font-bold whitespace-nowrap cursor-pointer"
                            >
                              {t("Review offers", "مراجعة العروض")}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenRfq(r)}
                              className="text-[12px] font-bold text-[#0062e6] hover:underline whitespace-nowrap cursor-pointer"
                            >
                              {t("Open »", "فتح »")}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Insights & Waiting on others */}
        <div className="lg:col-span-4 space-y-4">
          {/* Expiring quotation alert */}
          <div className="rounded-[14px] bg-[#fef9e7] border border-[#fde68a] p-4 flex items-start gap-3">
            <IconClock className="w-4 h-4 text-[#b45309] mt-0.5 shrink-0" />
            <div>
              <p className="text-[13px] font-bold text-[#061426]">
                {t(
                  `${stageCounts.quotation} quotation(s) awaiting client`,
                  `${stageCounts.quotation} عروض أسعار بانتظار العميل`
                )}
              </p>
              <p className="text-[11px] text-[#64748b] mt-0.5">
                {t("Monitor validity dates in RFQ pipeline", "تابع تواريخ الصلاحية في مسار الطلبات")}
              </p>
            </div>
          </div>

          {/* Waiting on others dark card */}
          <div className="rounded-[16px] bg-[#061426] text-white p-5 space-y-3.5 shadow-md">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-bold">{t("Waiting on others", "بانتظار الآخرين")}</h3>
              <span className="text-[13px] font-extrabold text-[#3f9beb]">
                {waitingBreakdown.providerQuotes +
                  waitingBreakdown.clientDecision +
                  waitingBreakdown.clientClarification +
                  waitingBreakdown.inExecution +
                  waitingBreakdown.clientDraft}
              </span>
            </div>

            <div className="space-y-2.5 text-[12px]">
              {[
                { label: t("Provider quotes", "عروض المزودين"), count: waitingBreakdown.providerQuotes },
                { label: t("Client decision", "قرار العميل"), count: waitingBreakdown.clientDecision },
                { label: t("Client clarification", "توضيح العميل"), count: waitingBreakdown.clientClarification },
                { label: t("In execution", "قيد التنفيذ"), count: waitingBreakdown.inExecution },
                { label: t("Client draft", "مسودة العميل"), count: waitingBreakdown.clientDraft },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between text-[#c5d4e6]">
                  <span>{row.label}</span>
                  <span className="font-bold text-white">{row.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Accounts awaiting approval */}
          <div className="rounded-[14px] bg-white/85 border border-white shadow-sm p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#eff6ff] text-[#0062e6] flex items-center justify-center shrink-0">
                <IconShield className="w-4 h-4" />
              </span>
              <div>
                <p className="text-[13px] font-bold text-[#061426]">
                  {t("Accounts awaiting approval", "حسابات بانتظار الموافقة")}
                </p>
                <p className="text-[11px] text-[#64748b]">
                  {t(
                    `${pendingClients} clients · ${pendingProviders} service providers`,
                    `${pendingClients} عملاء · ${pendingProviders} مزودي خدمة`
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("registrations")}
              className="px-3 py-1.5 rounded-[8px] border border-[#cbd5e1] bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] cursor-pointer"
            >
              {t("Review", "مراجعة")}
            </button>
          </div>

          {/* Recent activity */}
          <div className="rounded-[14px] bg-white/85 border border-white shadow-sm p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[#061426]">{t("Recent activity", "النشاط الأخير")}</h3>
            <div className="space-y-2.5 text-[12px]">
              {filteredRfqs.slice(0, 4).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onOpenRfq(r)}
                  className="w-full text-start flex items-start gap-3 hover:bg-[#f8fafc] p-1.5 -mx-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  <span className="text-[11px] text-[#64748b] w-14 shrink-0">
                    {daysBetween(r.createdAt) === 0
                      ? t("Today", "اليوم")
                      : `${daysBetween(r.createdAt)}d`}
                  </span>
                  <span className="text-[#061426] leading-snug">
                    <span className="font-semibold">{r.clientCompany}</span> — {r.id} (
                    {r.stage.replace(/_/g, " ").toLowerCase()})
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
