import React, { useCallback, useMemo, useState } from "react";
import { RfqRecord, ShipmentMode } from "../../../types/domain";
import { ClientProfile, ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { providerDeskAsset } from "../provider/providerRfqAssets";
import { clientHomeAsset } from "../client/home/clientHome.types";
import {
  IconSearch,
  IconPlus,
  IconShip,
  IconPlane,
  IconTruck,
  IconClock,
  IconShield,
  IconPipeline,
  IconFileText,
  IconUsers,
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

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(156deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.42) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.78) 100%)",
};

function daysBetween(dateStr?: string): number {
  if (!dateStr) return 0;
  const ts = new Date(dateStr).getTime();
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)));
}

function shortDate(dateStr: string | undefined, lang: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "short",
  });
}

export function formatAdminStageReference(r: RfqRecord): string {
  const suffix = r.id.replace(/^(REQ|RFQ|QUO|OFFER|PROG|ORD)-[A-Z]?-?/i, "").slice(0, 8) || r.id;
  if (r.stage === "request") return r.id.startsWith("Req-") ? r.id : `Req-${suffix}`;
  if (r.stage === "rfq") return r.id.startsWith("RFQ-") ? r.id : `RFQ-${suffix}`;
  if (r.stage === "offer") return `Offer-${suffix}`;
  if (r.stage === "quotation") return `Quo-${suffix}`;
  if (r.stage === "approved" || r.stage === "in_progress") return `Prog-${suffix}`;
  return r.id;
}

function ModeIcon({
  mode,
  className = "w-3.5 h-3.5",
}: {
  mode: ShipmentMode;
  className?: string;
}) {
  if (mode === "air") return <IconPlane className={className} />;
  if (mode === "road") return <IconTruck className={className} />;
  return <IconShip className={className} />;
}

type AdminFolderKey =
  | "request"
  | "rfq"
  | "offer"
  | "quotation"
  | "active"
  | "history";

function AdminStageFolder({
  folderKey,
  title,
  count,
  subtitle,
  onClick,
}: {
  folderKey: AdminFolderKey;
  title: string;
  count: number;
  subtitle: string;
  onClick: () => void;
}) {
  const palette = {
    request: {
      tab: clientHomeAsset("folder-tab.svg"),
      back: "from-[#9bc0ff] to-[#7aa8fb] shadow-[0_8px_18px_rgba(37,99,235,0.22)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.16) 55%, rgba(255,255,255,0.06) 100%), linear-gradient(90deg, rgba(160,196,255,0.76) 0%, rgba(160,196,255,0.76) 100%)",
    },
    rfq: {
      tab: providerDeskAsset("folder-tab-rfq.svg"),
      back: "from-[#c2b2f2] to-[#ab96ea] shadow-[0_8px_18px_rgba(88,68,179,0.22)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.50) 0%, rgba(255,255,255,0.14) 55%, rgba(255,255,255,0.06) 100%), linear-gradient(90deg, rgba(186,169,239,0.76) 0%, rgba(186,169,239,0.76) 100%)",
    },
    offer: {
      tab: providerDeskAsset("folder-tab-offers.svg"),
      back: "from-[#e4ccba] to-[#d5b59d] shadow-[0_8px_18px_rgba(120,86,62,0.22)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.50) 0%, rgba(255,255,255,0.14) 55%, rgba(255,255,255,0.06) 100%), linear-gradient(90deg, rgba(222,197,178,0.78) 0%, rgba(222,197,178,0.78) 100%)",
    },
    quotation: {
      tab: clientHomeAsset("folder-tab1.svg"),
      back: "from-[#f9d889] to-[#f1c258] shadow-[0_8px_18px_rgba(180,126,22,0.22)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.50) 0%, rgba(255,255,255,0.14) 55%, rgba(255,255,255,0.06) 100%), linear-gradient(90deg, rgba(246,210,126,0.78) 0%, rgba(246,210,126,0.78) 100%)",
    },
    active: {
      tab: providerDeskAsset("folder-tab-active.svg"),
      back: "from-[#a7e3be] to-[#83d4a3] shadow-[0_8px_18px_rgba(30,107,65,0.22)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.50) 0%, rgba(255,255,255,0.14) 55%, rgba(255,255,255,0.06) 100%), linear-gradient(90deg, rgba(154,221,179,0.78) 0%, rgba(154,221,179,0.78) 100%)",
    },
    history: {
      tab: providerDeskAsset("folder-tab-history.svg"),
      back: "from-[#bcc7d6] to-[#9fb0c4] shadow-[0_8px_18px_rgba(51,69,96,0.22)]",
      pocketBg:
        "linear-gradient(180deg, rgba(255,255,255,0.50) 0%, rgba(255,255,255,0.14) 55%, rgba(255,255,255,0.06) 100%), linear-gradient(90deg, rgba(177,190,206,0.78) 0%, rgba(177,190,206,0.78) 100%)",
    },
  }[folderKey];

  const paperCount = Math.min(4, Math.max(0, count));
  const fanSlots: Record<1 | 2 | 3 | 4, string[]> = {
    1: ["start-[48px] top-[18px] -rotate-[2deg]"],
    2: [
      "start-[28px] top-[19px] -rotate-[6deg]",
      "start-[60px] top-[18px] rotate-[4deg]",
    ],
    3: [
      "start-[18px] top-[20px] -rotate-[8deg]",
      "start-[46px] top-[17px] -rotate-[1deg]",
      "start-[72px] top-[20px] rotate-[6deg]",
    ],
    4: [
      "start-[14px] top-[20px] -rotate-[9deg]",
      "start-[36px] top-[18px] -rotate-[3deg]",
      "start-[58px] top-[18px] rotate-[2deg]",
      "start-[78px] top-[21px] rotate-[7deg]",
    ],
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative w-full h-[146px] text-start cursor-pointer transition-transform duration-200 ease-out hover:-translate-y-1 focus:outline-none"
    >
      {/* Folder Tab SVG */}
      <div className="absolute top-[2px] start-[4px] w-[78px] h-[18px] pointer-events-none">
        <img
          src={palette.tab}
          alt=""
          className="w-full h-full object-contain rtl:-scale-x-100"
        />
      </div>

      {/* Folder Back Plate */}
      <div
        className={`absolute inset-x-[4px] top-[14px] bottom-[4px] bg-gradient-to-b rounded-b-[15px] ltr:rounded-tr-[15px] rtl:rounded-tl-[15px] ${palette.back}`}
      />

      {/* Dynamic Peeking Papers (0..4) */}
      {paperCount > 0 && (
        <div className="absolute inset-x-[4px] top-[8px] h-[82px] pointer-events-none overflow-hidden">
          {fanSlots[paperCount as 1 | 2 | 3 | 4].map((pos, idx, arr) => {
            const isFront = idx === arr.length - 1;
            return (
              <div
                key={idx}
                className={`absolute ${pos} w-[76px] h-[76px] bg-white/95 border border-[#e2e8f0] rounded-[7px] shadow-[0_2px_7px_rgba(6,20,38,0.14)] p-[7px] transition-transform duration-200 group-hover:-translate-y-1.5`}
              >
                {!isFront ? (
                  <div className="space-y-1.5 pt-1">
                    <div className="h-[3.5px] w-10 rounded-full bg-[#dce3ee]" />
                    <div className="h-[3.5px] w-7 rounded-full bg-[#e8edf5]" />
                  </div>
                ) : folderKey === "request" ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#2563eb]" />
                      <span className="h-[3.5px] w-9 rounded-full bg-[#cbd5e1]" />
                    </div>
                    <div className="h-[3px] w-11 rounded-full bg-[#e2e8f0]" />
                    <div className="h-[3px] w-8 rounded-full bg-[#e2e8f0]" />
                  </div>
                ) : folderKey === "rfq" ? (
                  <div className="space-y-1.5">
                    <span className="inline-block px-1.5 py-0.5 rounded-[3px] bg-[#6f5bd3] text-white text-[6.5px] font-extrabold leading-none">
                      RFQ
                    </span>
                    <div className="h-[3px] w-10 rounded-full bg-[#cbd5e1]" />
                    <div className="h-[3px] w-7 rounded-full bg-[#e2e8f0]" />
                  </div>
                ) : folderKey === "offer" ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1">
                      <span className="w-3.5 h-3.5 rounded-full bg-[#c4a28b] text-white text-[7px] font-extrabold flex items-center justify-center">
                        $
                      </span>
                      <span className="text-[8.5px] font-extrabold text-[#061426]">
                        5,880
                      </span>
                    </div>
                    <div className="h-[3px] w-10 rounded-full bg-[#dce3ee]" />
                  </div>
                ) : folderKey === "quotation" ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1">
                      <span className="px-1 py-0.5 rounded-[2px] bg-[#f59e0b] text-white text-[6px] font-extrabold leading-none">
                        $
                      </span>
                      <span className="h-[3.5px] w-8 rounded-full bg-[#fde68a]" />
                    </div>
                    <div className="h-[3px] w-10 rounded-full bg-[#e2e8f0]" />
                  </div>
                ) : folderKey === "active" ? (
                  <div className="space-y-1.5 pt-0.5">
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#1f9d55]" />
                      <span className="h-[2px] w-6 bg-[#86efac]" />
                      <span className="w-2 h-2 rounded-full bg-[#1f9d55]" />
                    </div>
                    <div className="h-[3px] w-10 rounded-full bg-[#dcfce7]" />
                  </div>
                ) : (
                  <div className="space-y-1.5 pt-0.5">
                    <div className="h-[3.5px] w-10 rounded-full bg-[#cbd5e1]" />
                    <div className="h-[3.5px] w-8 rounded-full bg-[#e2e8f0]" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Frosted Glass Front Pocket */}
      <div
        className="absolute inset-x-[4px] top-[46px] bottom-[4px] rounded-[14px] backdrop-blur-[6px] border border-white/75 shadow-[0_-2px_8px_rgba(6,20,38,0.08)]"
        style={{ backgroundImage: palette.pocketBg }}
      />

      {/* Folder Typography */}
      <div className="absolute inset-x-[15px] top-[55px] bottom-[11px] flex flex-col justify-between pointer-events-none">
        <p className="text-[13px] font-bold text-[#061426] leading-tight">
          {title}
        </p>
        <div>
          <p className="text-[26px] font-extrabold text-[#061426] leading-none tracking-tight">
            {count}
          </p>
          <p className="text-[10.5px] font-medium text-[#1e293b]/80 mt-1 truncate">
            {subtitle}
          </p>
        </div>
      </div>
    </button>
  );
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
  const [activeFilter, setActiveFilter] = useState<"all" | "admin" | "others">(
    "all"
  );

  const filteredRfqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rfqs;
    return rfqs.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        formatAdminStageReference(r).toLowerCase().includes(q) ||
        (r.clientCompany || "").toLowerCase().includes(q) ||
        (r.origin || "").toLowerCase().includes(q) ||
        (r.destination || "").toLowerCase().includes(q)
    );
  }, [rfqs, searchQuery]);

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

  const sortFn = useCallback(
    (a: RfqRecord, b: RfqRecord) => {
      const ta = new Date(a.createdAt).getTime() || 0;
      const tb = new Date(b.createdAt).getTime() || 0;
      return sortOrder === "oldest" ? ta - tb : tb - ta;
    },
    [sortOrder]
  );

  const requestsCol = useMemo(
    () =>
      filteredRfqs
        .filter((r) => r.stage === "request")
        .sort(sortFn)
        .slice(0, 4),
    [filteredRfqs, sortFn]
  );

  const offersCol = useMemo(
    () =>
      filteredRfqs
        .filter((r) => r.stage === "offer")
        .sort(sortFn)
        .slice(0, 4),
    [filteredRfqs, sortFn]
  );

  const quotationsCol = useMemo(
    () =>
      filteredRfqs
        .filter((r) => r.stage === "quotation")
        .sort(sortFn)
        .slice(0, 4),
    [filteredRfqs, sortFn]
  );

  const openRfqs = useMemo(
    () => filteredRfqs.filter((r) => r.stage !== "history"),
    [filteredRfqs]
  );

  const activeTableRfqs = useMemo(() => {
    if (activeFilter === "admin") {
      return openRfqs
        .filter((r) => ["request", "offer"].includes(r.stage))
        .slice(0, 6);
    }
    if (activeFilter === "others") {
      return openRfqs
        .filter((r) => !["request", "offer"].includes(r.stage))
        .slice(0, 6);
    }
    return openRfqs.slice(0, 6);
  }, [openRfqs, activeFilter]);

  const waitingGroups = useMemo(() => {
    const providerQuotes = filteredRfqs.filter((r) => r.stage === "rfq");
    const clientDecision = filteredRfqs.filter((r) => r.stage === "quotation");
    const clientClarification = filteredRfqs.filter(
      (r) => r.status === "clarification_required"
    );
    const inExecution = filteredRfqs.filter((r) =>
      ["approved", "in_progress"].includes(r.stage)
    );
    const clientDraft = filteredRfqs.filter((r) => r.status === "draft");
    return {
      providerQuotes,
      clientDecision,
      clientClarification,
      inExecution,
      clientDraft,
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

  const adminActionCount =
    stageCounts.offer +
    filteredRfqs.filter(
      (r) =>
        r.stage === "request" &&
        r.status !== "draft" &&
        r.status !== "clarification_required"
    ).length +
    pendingClients +
    pendingProviders;

  const todayLabel = new Date().toLocaleDateString(
    lang === "ar" ? "ar-EG" : "en-GB",
    {
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );

  const renderStatusPill = (r: RfqRecord) => {
    if (r.status === "admin_review" || r.status === "matching_exception" || r.stage === "request") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fde8e8] text-[#b91c1c]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#dc2626]" />
          {r.status === "clarification_required"
            ? t("CLIENT CLARIFICATION", "توضيح العميل")
            : r.status === "draft"
            ? t("CLIENT DRAFT", "مسودة العميل")
            : t("MANUAL SOURCING", "توجيه يدوي")}
        </span>
      );
    }
    if (r.stage === "offer") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#f3ece7] text-[#7c5338]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#9a6b4c]" />
          {t("COMMERCIAL REVIEW", "مراجعة تجارية")}
        </span>
      );
    }
    if (r.stage === "rfq") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ede9fe] text-[#5b21b6]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#7c3aed]" />
          {t("AWAITING QUOTES", "بانتظار العروض")}
        </span>
      );
    }
    if (r.stage === "quotation") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#d97706]" />
          {t("OFFERS SENT", "تم إرسال العروض")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#dcfce7] text-[#15803d]">
        <span className="w-1.5 h-1.5 rounded-[2px] bg-[#16a34a]" />
        {t("IN EXECUTION", "قيد التنفيذ")}
      </span>
    );
  };

  const humanCardStatus = (r: RfqRecord) => {
    if (r.status === "draft") return t("Client draft", "مسودة العميل");
    if (r.status === "clarification_required")
      return t("Client clarification", "توضيح العميل");
    if (r.status === "admin_review") return t("Admin review", "مراجعة الإدارة");
    if (r.status === "submitted") return t("Submitted", "مقدم");
    if (r.status === "commercial_review")
      return t("Commercial review", "مراجعة تجارية");
    if (r.status === "quotes_received")
      return t("Offers received", "تم استلام العروض");
    if (r.status === "client_declined_all")
      return t("All offers declined", "تم رفض جميع العروض");
    if (r.stage === "quotation")
      return t("Awaiting client", "بانتظار العميل");
    return r.status.replace(/_/g, " ");
  };

  const getBandBg = (mode: ShipmentMode) => {
    if (mode === "air") return clientHomeAsset("shipment-band2.webp");
    if (mode === "road") return clientHomeAsset("shipment-band1.webp");
    return clientHomeAsset("shipment-band.webp");
  };

  return (
    <div className="w-full">
      {/* Dark Sub-Header Breadcrumb + Search Bar (Figma 1410:20010) */}
      <AdminSubHeaderBar
        breadcrumbs={[
          { label: t("Admin", "الإدارة") },
          { label: t("Command center", "مركز القيادة") },
        ]}
        rightSlot={
          <div className="relative w-[240px] sm:w-[290px]">
            <IconSearch className="w-3.5 h-3.5 text-[#8fa7c4] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                "Search ID, client, route…",
                "ابحث بالرقم، العميل، المسار…"
              )}
              className="w-full h-[32px] ps-9 pe-3 rounded-full bg-[#132946] text-white placeholder-[#8fa7c4] text-[12px] border border-white/10 focus:outline-none focus:ring-1 focus:ring-[#3f9beb]"
            />
          </div>
        }
      />

      {loading ? (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6 animate-pulse">
          <div className="h-[290px] rounded-[20px] bg-[#0a1d36]/20" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="h-[280px] rounded-[16px] bg-white/70" />
            <div className="h-[280px] rounded-[16px] bg-white/70" />
            <div className="h-[280px] rounded-[16px] bg-white/70" />
          </div>
        </div>
      ) : (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-7">
          {/* Hero Command Center Card */}
          <section className="relative rounded-[20px] overflow-hidden shadow-[0_16px_40px_rgba(6,20,38,0.18)] border border-white/20">
            <img
              src={HERO_BG}
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(6,20,38,0.86) 0%, rgba(10,29,54,0.74) 55%, rgba(6,20,38,0.90) 100%)",
              }}
            />

            <div className="relative z-10 p-5 sm:p-7 space-y-6">
              {/* Top Hero Row */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-[26px] sm:text-[30px] font-extrabold text-white tracking-tight leading-tight">
                    {t("Command center", "مركز القيادة")}
                  </h1>
                  <p className="text-[13px] text-[#c5d4e6] mt-1">
                    {adminActionCount === 0
                      ? `${todayLabel} · ${t(
                          "Nothing needs your action right now",
                          "لا توجد عناصر تحتاج إجراءك حالياً"
                        )}`
                      : `${todayLabel} · ${t(
                          `${adminActionCount} items need your action · ${stageCounts.quotation} quotation expires this week`,
                          `${adminActionCount} عناصر تحتاج إجراءك · ${stageCounts.quotation} عرض سعر ينتهي هذا الأسبوع`
                        )}`}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigateTab("requests")}
                    className="h-10 px-5 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    <IconPipeline className="w-4 h-4" />
                    <span>{t("Open pipeline", "فتح المسار")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCreateRfq}
                    className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    <IconPlus className="w-4 h-4" />
                    <span>{t("Create RFQ", "إنشاء طلب")}</span>
                  </button>
                </div>
              </div>

              {/* Lifecycle Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-extrabold uppercase tracking-[0.08em] text-[#4ea3f5]">
                  {t("RFQ LIFECYCLE", "دورة حياة الطلبات")}
                </span>
                <span className="text-[#9cb1c9]">
                  {t(
                    `${filteredRfqs.length} requests · each counted once, in its current stage`,
                    `${filteredRfqs.length} طلب · يُحسب كل طلب مرة واحدة في مرحلته الحالية`
                  )}
                </span>
              </div>

              {/* 6 3D Frosted Glass Stage Folders */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                <AdminStageFolder
                  folderKey="request"
                  title={t("Request", "الطلبات")}
                  count={stageCounts.request}
                  subtitle={t("New requests", "طلبات جديدة")}
                  onClick={() => onNavigateTab("requests", "request")}
                />
                <AdminStageFolder
                  folderKey="rfq"
                  title={t("RFQ", "تسعير")}
                  count={stageCounts.rfq}
                  subtitle={t("Released for pricing", "مرسلة للتسعير")}
                  onClick={() => onNavigateTab("requests", "rfq")}
                />
                <AdminStageFolder
                  folderKey="offer"
                  title={t("Offer", "العروض")}
                  count={stageCounts.offer}
                  subtitle={t("Offers submitted", "عروض مقدمة")}
                  onClick={() => onNavigateTab("requests", "offer")}
                />
                <AdminStageFolder
                  folderKey="quotation"
                  title={t("Quotation", "عروض الأسعار")}
                  count={stageCounts.quotation}
                  subtitle={t("Sent to clients", "مرسلة للعملاء")}
                  onClick={() => onNavigateTab("requests", "quotation")}
                />
                <AdminStageFolder
                  folderKey="active"
                  title={t("Active", "نشطة")}
                  count={stageCounts.active}
                  subtitle={t(
                    "Offer selected · active coordination",
                    "عرض مختار · تنسيق نشط"
                  )}
                  onClick={() => onNavigateTab("requests", "in_progress")}
                />
                <AdminStageFolder
                  folderKey="history"
                  title={t("History", "السجل")}
                  count={stageCounts.history}
                  subtitle={t("Closed records", "سجلات مغلقة")}
                  onClick={() => onNavigateTab("requests", "history")}
                />
              </div>
            </div>
          </section>

          {/* Requests, offers and quotations */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-extrabold text-[#061426]">
                  {t(
                    "Requests, offers and quotations",
                    "الطلبات والعروض وعروض الأسعار"
                  )}
                </h2>
                <p className="text-[12px] text-[#64748b]">
                  {t(
                    "Open items in each stage · sorted by how long they have been waiting",
                    "العناصر المفتوحة في كل مرحلة · مرتبة حسب مدة الانتظار"
                  )}
                </p>
              </div>

              <div className="inline-flex rounded-[9px] bg-white border border-[#dbe3ef] p-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setSortOrder("oldest")}
                  className={`px-3.5 py-1.5 rounded-[7px] text-[12px] font-bold transition-colors cursor-pointer ${
                    sortOrder === "oldest"
                      ? "bg-[#061426] text-white"
                      : "text-[#475569] hover:text-[#061426]"
                  }`}
                >
                  {t("Oldest first", "الأقدم أولاً")}
                </button>
                <button
                  type="button"
                  onClick={() => setSortOrder("newest")}
                  className={`px-3.5 py-1.5 rounded-[7px] text-[12px] font-bold transition-colors cursor-pointer ${
                    sortOrder === "newest"
                      ? "bg-[#061426] text-white"
                      : "text-[#475569] hover:text-[#061426]"
                  }`}
                >
                  {t("Newest first", "الأحدث أولاً")}
                </button>
              </div>
            </div>

            {/* 3 Stage Columns */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {[
                {
                  key: "request",
                  title: t("Requests", "الطلبات"),
                  count: stageCounts.request,
                  countColor: "text-[#0062e6]",
                  barColor: "bg-[#0062e6]",
                  sub: t("Awaiting admin review", "بانتظار مراجعة الإدارة"),
                  items: requestsCol,
                  tint: "bg-[#f4f8ff]/90 border-[#d6e4f7]",
                  emptyTitle: t("No requests waiting", "لا توجد طلبات بالانتظار"),
                  emptySub: t(
                    "New client requests appear here for admin review.",
                    "تظهر طلبات العملاء الجديدة هنا لمراجعة الإدارة."
                  ),
                  footer: t(
                    "View all requests in pipeline »",
                    "عرض كل الطلبات في المسار »"
                  ),
                },
                {
                  key: "offer",
                  title: t("Offers", "العروض"),
                  count: stageCounts.offer,
                  countColor: "text-[#9a6b4c]",
                  barColor: "bg-[#c89878]",
                  sub: t(
                    "Provider offers to review",
                    "عروض المزودين للمراجعة"
                  ),
                  items: offersCol,
                  tint: "bg-[#fdf6f0]/90 border-[#edd8c8]",
                  emptyTitle: t("No offers to review", "لا توجد عروض للمراجعة"),
                  emptySub: t(
                    "Provider offers appear here when they arrive.",
                    "تظهر عروض المزودين هنا فور وصولها."
                  ),
                  footer: t(
                    "View all offers in pipeline »",
                    "عرض كل العروض في المسار »"
                  ),
                },
                {
                  key: "quotation",
                  title: t("Quotations", "عروض الأسعار"),
                  count: stageCounts.quotation,
                  countColor: "text-[#b45309]",
                  barColor: "bg-[#eab308]",
                  sub: t("Sent to clients", "مرسلة للعملاء"),
                  items: quotationsCol,
                  tint: "bg-[#fefaf0]/90 border-[#f2dfaa]",
                  emptyTitle: t(
                    "No quotations awaiting client",
                    "لا توجد عروض أسعار بانتظار العميل"
                  ),
                  emptySub: t(
                    "Shortlisted offers sent to clients appear here.",
                    "تظهر عروض الأسعار المرسلة للعملاء هنا."
                  ),
                  footer: t(
                    "View all quotations in pipeline »",
                    "عرض كل عروض الأسعار في المسار »"
                  ),
                },
              ].map((col) => (
                <div
                  key={col.key}
                  className={`rounded-[16px] border ${col.tint} backdrop-blur-md p-4 flex flex-col justify-between min-h-[370px] shadow-2xs`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`w-[3px] h-[18px] rounded-full mt-0.5 ${col.barColor}`}
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[15px] font-extrabold text-[#061426]">
                              {col.title}
                            </span>
                            <span
                              className={`text-[12px] font-extrabold ${col.countColor}`}
                            >
                              {col.count}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#64748b]">{col.sub}</p>
                        </div>
                      </div>
                      <span className="text-[11px] text-[#64748b]">
                        {sortOrder === "oldest"
                          ? t("Oldest first", "الأقدم أولاً")
                          : t("Newest first", "الأحدث أولاً")}
                      </span>
                    </div>

                    {col.items.length > 0 && (
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#64748b] px-1">
                        <span>{t("CLIENT · ROUTE", "العميل · المسار")}</span>
                        <span>{t("WAITING", "الانتظار")}</span>
                      </div>
                    )}

                    {col.items.length === 0 ? (
                      <div className="py-14 px-4 flex flex-col items-center justify-center text-center">
                        <div className="w-9 h-9 rounded-[10px] bg-[#e6effc] text-[#3b82f6] flex items-center justify-center mb-3">
                          <svg
                            viewBox="0 0 20 20"
                            fill="none"
                            className="w-4 h-4 stroke-current"
                            strokeWidth="1.8"
                          >
                            <path
                              d="M6 6h9M6 10h9M6 14h9M3.5 6h.01M3.5 10h.01M3.5 14h.01"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                        <p className="text-[13px] font-bold text-[#061426]">
                          {col.emptyTitle}
                        </p>
                        <p className="text-[11.5px] text-[#64748b] mt-1 max-w-[230px]">
                          {col.emptySub}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {col.items.map((r) => {
                          const days = daysBetween(r.createdAt);
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => onOpenRfq(r)}
                              className="group relative w-full text-start rounded-[12px] overflow-hidden border border-white/90 p-3 shadow-[0_2px_8px_rgba(6,20,38,0.05)] hover:shadow-md transition-all cursor-pointer"
                            >
                              <img
                                src={getBandBg(r.mode)}
                                alt=""
                                className="absolute inset-0 w-full h-full object-cover opacity-85 pointer-events-none"
                              />
                              <div className="relative z-10 flex items-center justify-between gap-2">
                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <div className="text-[13px] font-extrabold text-[#061426] truncate">
                                    {r.clientCompany || t("Client", "عميل")}
                                  </div>

                                  {/* Figma Route Track: Origin o---- [mode] ..... Destination */}
                                  <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#0f172a]">
                                    <span className="truncate max-w-[100px]">
                                      {r.origin}
                                    </span>
                                    <span className="w-1.5 h-1.5 rounded-full border border-[#475569] shrink-0" />
                                    <span className="w-6 h-[1.5px] bg-[#64748b]/70 shrink-0" />
                                    <span className="w-5 h-5 rounded-full bg-white/90 shadow-2xs flex items-center justify-center shrink-0">
                                      <ModeIcon
                                        mode={r.mode}
                                        className="w-3 h-3 text-[#061426]"
                                      />
                                    </span>
                                    <span className="w-6 border-b border-dotted border-[#475569] shrink-0" />
                                    <span className="truncate max-w-[105px]">
                                      {r.destination}
                                    </span>
                                  </div>

                                  <div className="text-[10.5px] text-[#475569] truncate font-medium">
                                    <span className="font-mono">
                                      {formatAdminStageReference(r)}
                                    </span>{" "}
                                    · {humanCardStatus(r)}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0 ps-1">
                                  <div className="text-end">
                                    <div className="text-[12px] font-extrabold text-[#061426]">
                                      {days === 0
                                        ? t("Today", "اليوم")
                                        : `${days} d`}
                                    </div>
                                    <div className="text-[10px] text-[#475569]">
                                      {days === 0
                                        ? t("opened", "مفتوح")
                                        : t("open", "مفتوح")}
                                    </div>
                                  </div>
                                  <span className="text-[#475569] text-[13px] group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 transition-transform">
                                    ›
                                  </span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 mt-3 border-t border-[#061426]/8">
                    <button
                      type="button"
                      onClick={() => onNavigateTab("requests", col.key)}
                      className="text-start text-[12px] font-bold text-[#0062e6] hover:underline cursor-pointer"
                    >
                      {col.footer}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Bottom Split: Active RFQs Table + Right Insights */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 8 cols: Active RFQs Table */}
            <div
              className="lg:col-span-8 rounded-[16px] backdrop-blur-md border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 space-y-4"
              style={GLASS_CARD_STYLE}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-[16px] font-extrabold text-[#061426]">
                    {t("Active RFQs", "الطلبات النشطة")}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-[#e6f0ff] text-[#0062e6] text-[11px] font-bold">
                    {openRfqs.length}
                  </span>
                </div>

                <div className="inline-flex items-center gap-1.5">
                  {[
                    { id: "all" as const, label: t("All", "الكل") },
                    {
                      id: "admin" as const,
                      label: t("Waiting on admin", "بانتظار الإدارة"),
                    },
                    {
                      id: "others" as const,
                      label: t("Waiting on others", "بانتظار الآخرين"),
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-[8px] text-[12px] font-bold transition-colors cursor-pointer ${
                        activeFilter === tab.id
                          ? "bg-[#061426] text-white"
                          : "bg-white border border-[#dbe3ef] text-[#475569] hover:text-[#061426]"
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
                      <th className="py-2.5 pe-3 text-start">
                        {t("REFERENCE", "المرجع")}
                      </th>
                      <th className="py-2.5 px-3 text-start">
                        {t("ROUTE", "المسار")}
                      </th>
                      <th className="py-2.5 px-3 text-start">
                        {t("STATUS", "الحالة")}
                      </th>
                      <th className="py-2.5 px-3 text-start">
                        {t("WAITING ON", "بانتظار")}
                      </th>
                      <th className="py-2.5 px-3 text-start">
                        {t("LAST ACTIVITY", "آخر نشاط")}
                      </th>
                      <th className="py-2.5 ps-3 text-end"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2f7] text-[12px]">
                    {activeTableRfqs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-10 text-center text-[#64748b]"
                        >
                          {t(
                            "No matching active RFQs",
                            "لا توجد طلبات نشطة مطابقة"
                          )}
                        </td>
                      </tr>
                    ) : (
                      activeTableRfqs.map((r) => {
                        const isAdminSourcing =
                          r.stage === "request" &&
                          r.status !== "draft" &&
                          r.status !== "clarification_required";
                        const isAdminReview = r.stage === "offer";
                        const waitingOn =
                          isAdminSourcing || isAdminReview
                            ? t("Admin", "الإدارة")
                            : r.stage === "rfq"
                            ? t("Providers", "المزودون")
                            : r.stage === "quotation" ||
                              r.status === "clarification_required" ||
                              r.status === "draft"
                            ? t("Client", "العميل")
                            : t("Execution", "التنفيذ");
                        const days = daysBetween(r.createdAt);
                        const dt = shortDate(r.createdAt, lang);

                        return (
                          <tr
                            key={r.id}
                            className="hover:bg-white/60 transition-colors"
                          >
                            <td className="py-3.5 pe-3">
                              <div className="font-mono font-bold text-[#061426]">
                                {formatAdminStageReference(r)}
                              </div>
                              <div className="text-[11px] text-[#64748b] truncate max-w-[140px]">
                                {r.clientCompany}
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="flex items-start gap-1.5 text-[#061426] font-semibold leading-snug max-w-[180px]">
                                <ModeIcon
                                  mode={r.mode}
                                  className="w-3.5 h-3.5 text-[#0062e6] shrink-0 mt-0.5"
                                />
                                <span>
                                  {r.origin}{" "}
                                  <span className="font-normal text-[#64748b]">
                                    {t("to", "إلى")}
                                  </span>{" "}
                                  {r.destination}
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              {renderStatusPill(r)}
                            </td>
                            <td className="py-3.5 px-3 text-[#334155] font-medium">
                              {waitingOn}
                            </td>
                            <td className="py-3.5 px-3 text-[#64748b] whitespace-nowrap">
                              {dt ? `${dt} · ` : ""}
                              {days === 0
                                ? t("today", "اليوم")
                                : `${days} d`}
                            </td>
                            <td className="py-3.5 ps-3 text-end">
                              {isAdminSourcing ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenRfq(r)}
                                  className="px-3.5 py-1.5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[11.5px] font-bold whitespace-nowrap cursor-pointer"
                                >
                                  {t("Source providers", "توجيه للمزودين")}
                                </button>
                              ) : isAdminReview ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenRfq(r)}
                                  className="px-3.5 py-1.5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[11.5px] font-bold whitespace-nowrap cursor-pointer"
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

            {/* Right 4 cols: Insights & Waiting on others */}
            <div className="lg:col-span-4 space-y-4">
              {/* Expiring quotation alert */}
              {stageCounts.quotation > 0 && (
                <div className="rounded-[14px] bg-[#fef7e6] border border-[#e5c47b] p-4 flex items-start gap-3">
                  <IconClock className="w-4 h-4 text-[#b45309] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[13px] font-bold text-[#7c3f06]">
                      {t(
                        `${stageCounts.quotation} quotation expires within 7 days`,
                        `${stageCounts.quotation} عرض سعر ينتهي خلال 7 أيام`
                      )}
                    </p>
                    <p className="text-[11px] text-[#9a5b13] mt-0.5">
                      {quotationsCol[0]
                        ? `${formatAdminStageReference(quotationsCol[0])} · ${t(
                            "awaiting client decision",
                            "بانتظار قرار العميل"
                          )}`
                        : t(
                            "Monitor validity dates in RFQ pipeline",
                            "تابع تواريخ الصلاحية في مسار الطلبات"
                          )}
                    </p>
                  </div>
                </div>
              )}

              {/* Dark Waiting on others card (Figma 1410:20329) */}
              <div className="rounded-[16px] bg-[#061529] text-white p-5 space-y-3 shadow-[0_10px_28px_rgba(6,20,38,0.18)]">
                <div className="flex items-center justify-between pb-1 border-b border-white/10">
                  <h3 className="text-[14px] font-bold">
                    {t("Waiting on others", "بانتظار الآخرين")}
                  </h3>
                  <span className="text-[13px] font-extrabold text-[#3f9beb]">
                    {waitingGroups.providerQuotes.length +
                      waitingGroups.clientDecision.length +
                      waitingGroups.clientClarification.length +
                      waitingGroups.inExecution.length +
                      waitingGroups.clientDraft.length}
                  </span>
                </div>

                <div className="divide-y divide-white/10">
                  {[
                    {
                      label: t("Provider quotes", "عروض المزودين"),
                      list: waitingGroups.providerQuotes,
                      icon: "tag",
                    },
                    {
                      label: t("Client decision", "قرار العميل"),
                      list: waitingGroups.clientDecision,
                      icon: "user",
                    },
                    {
                      label: t("Client clarification", "توضيح العميل"),
                      list: waitingGroups.clientClarification,
                      icon: "chat",
                    },
                    {
                      label: t("In execution", "قيد التنفيذ"),
                      list: waitingGroups.inExecution,
                      icon: "ship",
                    },
                    {
                      label: t("Client draft", "مسودة العميل"),
                      list: waitingGroups.clientDraft,
                      icon: "doc",
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="text-[#4ea3f5] mt-0.5 shrink-0">
                          {row.icon === "user" ? (
                            <IconUsers className="w-3.5 h-3.5" />
                          ) : row.icon === "ship" ? (
                            <IconShip className="w-3.5 h-3.5" />
                          ) : (
                            <IconFileText className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-bold text-white">
                            {row.label}
                          </div>
                          <div className="text-[10.5px] font-mono text-[#8fa7c4] truncate">
                            {row.list.length === 0
                              ? "—"
                              : row.list
                                  .slice(0, 2)
                                  .map((item) => formatAdminStageReference(item))
                                  .join(" · ")}
                          </div>
                        </div>
                      </div>
                      <span className="text-[13px] font-extrabold text-white shrink-0">
                        {row.list.length}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Accounts awaiting approval */}
              {(pendingClients > 0 || pendingProviders > 0) && (
                <div
                  className="rounded-[14px] backdrop-blur-md border border-white shadow-2xs p-4 flex items-center justify-between gap-3"
                  style={GLASS_CARD_STYLE}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-[#eef4fb] text-[#334155] flex items-center justify-center shrink-0">
                      <IconShield className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-[13px] font-bold text-[#061426]">
                        {t(
                          "Accounts awaiting approval",
                          "حسابات بانتظار الموافقة"
                        )}
                      </p>
                      <p className="text-[11px] text-[#64748b]">
                        {t(
                          `${pendingClients} clients · ${pendingProviders} service provider`,
                          `${pendingClients} عملاء · ${pendingProviders} مزود خدمة`
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab("registrations")}
                    className="px-3.5 py-1.5 rounded-[8px] border border-[#cbd5e1] bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] cursor-pointer"
                  >
                    {t("Review", "مراجعة")}
                  </button>
                </div>
              )}

              {/* Recent activity */}
              <div
                className="rounded-[14px] backdrop-blur-md border border-white shadow-2xs p-4 space-y-3"
                style={GLASS_CARD_STYLE}
              >
                <h3 className="text-[14px] font-extrabold text-[#061426]">
                  {t("Recent activity", "النشاط الأخير")}
                </h3>
                <div className="space-y-2.5 text-[12px]">
                  {filteredRfqs.length === 0 ? (
                    <p className="text-[12px] text-[#64748b]">
                      {t("No recent activity yet.", "لا يوجد نشاط حديث بعد.")}
                    </p>
                  ) : (
                    filteredRfqs.slice(0, 4).map((r) => {
                      const d = daysBetween(r.createdAt);
                      const timeLabel =
                        d === 0
                          ? new Date(r.createdAt).toLocaleTimeString(
                              lang === "ar" ? "ar-EG" : "en-GB",
                              { hour: "2-digit", minute: "2-digit" }
                            )
                          : d === 1
                          ? t("Yesterday", "أمس")
                          : shortDate(r.createdAt, lang);
                      const ref = formatAdminStageReference(r);
                      const desc =
                        r.stage === "offer"
                          ? t(
                              `Offers submitted on ${ref} (${r.quotes?.length || 1})`,
                              `تم تقديم عروض على ${ref}`
                            )
                          : r.stage === "quotation"
                          ? t(
                              `${ref} sent to ${r.clientCompany}`,
                              `تم إرسال ${ref} إلى ${r.clientCompany}`
                            )
                          : r.stage === "in_progress"
                          ? t(
                              `Execution started on ${ref}`,
                              `بدأ التنفيذ على ${ref}`
                            )
                          : t(
                              `${r.clientCompany} submitted ${ref}`,
                              `${r.clientCompany} قدم ${ref}`
                            );
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => onOpenRfq(r)}
                          className="w-full text-start flex items-start gap-3 hover:bg-white/60 p-1.5 -mx-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <span className="font-mono text-[11px] text-[#64748b] w-[62px] shrink-0">
                            {timeLabel}
                          </span>
                          <span className="text-[#061426] leading-snug">
                            {desc}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
