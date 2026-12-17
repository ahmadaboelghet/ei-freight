import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RfqRecord } from "../../../types/domain";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useAuth } from "../../../contexts/AuthContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { providerAnalyticsAsset } from "../provider/providerRfqAssets";
import { AdminFinancialAnalyticsView } from "./AdminFinancialAnalyticsView";

interface AdminAnalyticsTabProps {
  rfqs: RfqRecord[];
  onOpenRfqWorkspace?: (rfq: RfqRecord) => void;
}

type PeriodFilter = "all" | "year" | "month";

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(156deg, rgba(255, 255, 255, 0.76) 0%, rgba(255, 255, 255, 0.45) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.84) 0%, rgba(255, 255, 255, 0.84) 100%)",
};

interface MapHubNode {
  id: string;
  countryEn: string;
  countryAr: string;
  portEn: string;
  portAr: string;
  x: number;
  y: number;
  topLaneEn: string;
  topLaneAr: string;
}

const MAP_HUBS: MapHubNode[] = [
  {
    id: "CN",
    countryEn: "China",
    countryAr: "الصين",
    portEn: "Shanghai Port",
    portAr: "ميناء شنغهاي",
    x: 685,
    y: 162,
    topLaneEn: "Shanghai to Alexandria",
    topLaneAr: "شنغهاي إلى الإسكندرية",
  },
  {
    id: "CN-NB",
    countryEn: "China",
    countryAr: "الصين",
    portEn: "Ningbo Port",
    portAr: "ميناء نينغبو",
    x: 690,
    y: 175,
    topLaneEn: "Ningbo to Port Said",
    topLaneAr: "نينغبو إلى بورسعيد",
  },
  {
    id: "DE",
    countryEn: "Germany",
    countryAr: "ألمانيا",
    portEn: "Hamburg Port",
    portAr: "ميناء هامبورغ",
    x: 382,
    y: 92,
    topLaneEn: "Hamburg to Alexandria",
    topLaneAr: "هامبورغ إلى الإسكندرية",
  },
  {
    id: "TR",
    countryEn: "Türkiye",
    countryAr: "تركيا",
    portEn: "Istanbul Port",
    portAr: "ميناء إسطنبول",
    x: 432,
    y: 126,
    topLaneEn: "Istanbul to Alexandria",
    topLaneAr: "إسطنبول إلى الإسكندرية",
  },
  {
    id: "EG",
    countryEn: "Egypt",
    countryAr: "مصر",
    portEn: "Alexandria Port",
    portAr: "ميناء الإسكندرية",
    x: 436,
    y: 158,
    topLaneEn: "Shanghai to Alexandria",
    topLaneAr: "شنغهاي إلى الإسكندرية",
  },
  {
    id: "EG-PSD",
    countryEn: "Egypt",
    countryAr: "مصر",
    portEn: "Port Said",
    portAr: "ميناء بورسعيد",
    x: 446,
    y: 159,
    topLaneEn: "Ningbo to Port Said",
    topLaneAr: "نينغبو إلى بورسعيد",
  },
  {
    id: "AE",
    countryEn: "United Arab Emirates",
    countryAr: "الإمارات",
    portEn: "Jebel Ali Port",
    portAr: "ميناء جبل علي",
    x: 516,
    y: 184,
    topLaneEn: "Jebel Ali to Alexandria",
    topLaneAr: "جبل علي إلى الإسكندرية",
  },
];

export function AdminAnalyticsTab({
  rfqs,
  onOpenRfqWorkspace,
}: AdminAnalyticsTabProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { lang, t } = useLanguage();
  const { user, firebaseUser } = useAuth();
  const isAuthorizedAdmin = !user || user.role === "admin";
  const initialMode =
    searchParams.get("view") === "financial" && isAuthorizedAdmin
      ? "financial"
      : "operational";
  const [analyticsMode, setAnalyticsMode] = useState<"operational" | "financial">(
    initialMode
  );
  const [selectedFinancialOrderId, setSelectedFinancialOrderId] = useState<
    string | null
  >(null);
  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [selectedHubId, setSelectedHubId] = useState<string>("CN");

  const periodRfqs = useMemo(() => {
    if (period === "all") return rfqs;
    const now = new Date();
    return rfqs.filter((r) => {
      const d = new Date(r.createdAt);
      if (Number.isNaN(d.getTime())) return false;
      if (period === "year") return d.getFullYear() === now.getFullYear();
      return (
        d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
      );
    });
  }, [rfqs, period]);

  const selectedRecords = useMemo(
    () =>
      periodRfqs.filter(
        (r) =>
          ["approved", "in_progress", "history"].includes(r.stage) ||
          Boolean(r.selectedQuoteId)
      ),
    [periodRfqs]
  );

  // Currency-grouped Business Volume (Final Client freight price) & Total Profit (Excludes discharge)
  const financials = useMemo(() => {
    const volumeByCur: Record<string, number> = {};
    const profitByCur: Record<string, number> = {};

    selectedRecords.forEach((r) => {
      const awarded =
        (r.quotes || []).find((q) => q.id === r.selectedQuoteId) ||
        (r.quotes || []).find((q) => q.status === "selected") ||
        r.selectedQuote;
      if (!awarded) return;
      const cur = awarded.currency || "USD";
      const providerFreight = awarded.freightRate ?? awarded.totalPrice ?? 0;
      const clientFreight =
        awarded.sellingPrice && awarded.sellingPrice > 0
          ? awarded.sellingPrice
          : providerFreight;
      volumeByCur[cur] = (volumeByCur[cur] || 0) + clientFreight;
      profitByCur[cur] =
        (profitByCur[cur] || 0) + Math.max(0, clientFreight - providerFreight);
    });

    return { volumeByCur, profitByCur };
  }, [selectedRecords]);

  const completedCount = useMemo(
    () => selectedRecords.filter((r) => r.status === "completed").length,
    [selectedRecords]
  );

  const inProgressCount = useMemo(
    () =>
      selectedRecords.filter((r) =>
        ["selected", "awarded", "in_progress"].includes(r.status)
      ).length,
    [selectedRecords]
  );

  const clientsInPeriod = useMemo(() => {
    const set = new Set<string>();
    selectedRecords.forEach((r) => {
      if (r.clientCompany) set.add(r.clientCompany);
    });
    return set.size;
  }, [selectedRecords]);

  // 6-month Shipment Activity
  const monthlyActivity = useMemo(() => {
    const now = new Date();
    const buckets: { label: string; count: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", {
        month: "short",
      });
      const count = selectedRecords.filter((r) => {
        const rd = new Date(r.createdAt);
        return (
          rd.getFullYear() === d.getFullYear() &&
          rd.getMonth() === d.getMonth()
        );
      }).length;
      buckets.push({ label, count });
    }
    return buckets;
  }, [selectedRecords, lang]);

  const maxMonthly = Math.max(1, ...monthlyActivity.map((m) => m.count));

  // Mode Mix (Selected shipments only)
  const modeMix = useMemo(() => {
    const sea = selectedRecords.filter((r) => r.mode === "sea").length;
    const road = selectedRecords.filter((r) => r.mode === "road").length;
    const air = selectedRecords.filter((r) => r.mode === "air").length;
    const max = Math.max(1, sea, road, air);
    return [
      { label: t("Sea", "بحري"), count: sea, pct: (sea / max) * 100 },
      { label: t("Road", "بري"), count: road, pct: (road / max) * 100 },
      { label: t("Air", "جوي"), count: air, pct: (air / max) * 100 },
    ];
  }, [selectedRecords, t]);

  // Category Mix (Existing stored categories only — Figma 1410:21424)
  const categoryMix = useMemo(() => {
    const counts: Record<string, number> = {};
    selectedRecords.forEach((r) => {
      const cat = (
        r.shipmentType ||
        (r.mode === "road" ? "FTL" : r.mode === "air" ? "AIR" : "FCL")
      ).toUpperCase();
      counts[cat] = (counts[cat] || 0) + 1;
    });
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) {
      return [
        { label: "FCL", count: 0, pct: 0 },
        { label: "LCL", count: 0, pct: 0 },
        { label: "FTL", count: 0, pct: 0 },
      ];
    }
    const max = Math.max(1, ...entries.map((e) => e[1]));
    return entries.slice(0, 4).map(([label, count]) => ({
      label,
      count,
      pct: (count / max) * 100,
    }));
  }, [selectedRecords]);

  // Top Clients (currency-grouped)
  const topClients = useMemo(() => {
    const map: Record<
      string,
      { shipments: number; volumes: Record<string, number> }
    > = {};
    selectedRecords.forEach((r) => {
      const name = r.clientCompany || t("Client", "عميل");
      const awarded =
        (r.quotes || []).find((q) => q.id === r.selectedQuoteId) ||
        (r.quotes || []).find((q) => q.status === "selected") ||
        r.selectedQuote;
      if (!map[name]) {
        map[name] = { shipments: 0, volumes: {} };
      }
      map[name].shipments += 1;
      if (awarded) {
        const cur = awarded.currency || "USD";
        const sell =
          awarded.sellingPrice && awarded.sellingPrice > 0
            ? awarded.sellingPrice
            : awarded.freightRate ?? awarded.totalPrice ?? 0;
        map[name].volumes[cur] = (map[name].volumes[cur] || 0) + sell;
      }
    });
    return Object.entries(map)
      .sort((a, b) => b[1].shipments - a[1].shipments)
      .slice(0, 5);
  }, [selectedRecords, t]);

  // Top Service Providers
  const topProviders = useMemo(() => {
    const map: Record<
      string,
      { won: number; completed: number; volumes: Record<string, number> }
    > = {};
    selectedRecords.forEach((r) => {
      const awarded =
        (r.quotes || []).find((q) => q.id === r.selectedQuoteId) ||
        (r.quotes || []).find((q) => q.status === "selected") ||
        r.selectedQuote;
      if (!awarded) return;
      const name = awarded.providerCompany || t("Provider", "مزود");
      if (!map[name]) {
        map[name] = { won: 0, completed: 0, volumes: {} };
      }
      map[name].won += 1;
      if (r.status === "completed") map[name].completed += 1;
      const cur = awarded.currency || "USD";
      const cost = awarded.freightRate ?? awarded.totalPrice ?? 0;
      map[name].volumes[cur] = (map[name].volumes[cur] || 0) + cost;
    });
    return Object.entries(map)
      .sort((a, b) => b[1].won - a[1].won)
      .slice(0, 5);
  }, [selectedRecords, t]);

  // Top Routes (Selected shipments only)
  const topSelectedRoutes = useMemo(() => {
    const map: Record<string, number> = {};
    selectedRecords.forEach((r) => {
      const key = `${r.origin} ${t("to", "إلى")} ${r.destination}`;
      map[key] = (map[key] || 0) + 1;
    });
    const sorted = Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const max = Math.max(1, ...sorted.map((s) => s[1]));
    return sorted.map(([route, count]) => ({
      route,
      count,
      pct: (count / max) * 100,
    }));
  }, [selectedRecords, t]);

  // World activity trade lanes (all RFQs in period)
  const allTradeLanes = useMemo(() => {
    const map: Record<string, number> = {};
    periodRfqs.forEach((r) => {
      const key = `${r.origin} ${t("to", "إلى")} ${r.destination}`;
      map[key] = (map[key] || 0) + 1;
    });
    const sorted = Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const max = Math.max(1, ...sorted.map((s) => s[1]));
    return sorted.map(([route, count]) => ({
      route,
      count,
      pct: (count / max) * 100,
    }));
  }, [periodRfqs, t]);

  const activeHub =
    MAP_HUBS.find((h) => h.id === selectedHubId) || MAP_HUBS[0];

  const hubStats = useMemo(() => {
    const prefix = activeHub.id.slice(0, 2);
    const matching = periodRfqs.filter(
      (r) =>
        (r.originCode || "").toUpperCase().startsWith(prefix) ||
        (r.destinationCode || "").toUpperCase().startsWith(prefix) ||
        (r.origin || "").toLowerCase().includes(activeHub.countryEn.toLowerCase()) ||
        (r.destination || "").toLowerCase().includes(activeHub.countryEn.toLowerCase())
    );
    const active = matching.filter((r) =>
      ["approved", "in_progress"].includes(r.stage)
    ).length;
    return {
      rfqs: matching.length,
      active,
    };
  }, [periodRfqs, activeHub]);

  const formatCurrencyEntries = (rec: Record<string, number>) => {
    const entries = Object.entries(rec);
    if (entries.length === 0) return ["USD 0"];
    return entries.map(([cur, val]) => `${cur} ${val.toLocaleString()}`);
  };

  return (
    <div className="w-full">
      {/* Dark Sub-Header Breadcrumb Bar */}
      <AdminSubHeaderBar
        breadcrumbs={[
          {
            label: t("Command center", "مركز القيادة"),
            onClick: () => setSearchParams({ tab: "dashboard" }),
          },
          {
            label: t("Analytics", "التحليلات"),
            onClick: selectedFinancialOrderId
              ? () => setSelectedFinancialOrderId(null)
              : undefined,
          },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Header & Mode Switch (hidden when inside Order Financial Breakdown) */}
        {!(analyticsMode === "financial" && selectedFinancialOrderId) && (
          <div className="space-y-4">
            <div>
              <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight leading-tight">
                {t("Analytics", "التحليلات")}
              </h1>
              <p className="text-[13px] text-[#64748b] mt-1">
                {t(
                  "Operational and financial performance. Financial data is visible to authorized admins only.",
                  "الأداء التشغيلي والمالي. البيانات المالية متاحة للمسؤولين المصرح لهم فقط."
                )}
              </p>
            </div>

            {/* Operational / Financial Pill Toggle (Figma 1717:14835) */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setAnalyticsMode("operational");
                  setSelectedFinancialOrderId(null);
                  setSearchParams({ tab: "analytics" });
                }}
                className={`h-[36px] px-4 rounded-[10px] text-[13px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 border ${
                  analyticsMode === "operational"
                    ? "bg-[#e7f0fe] border-[#0062e6] text-[#0050c4]"
                    : "bg-white/85 border-[#dce4ef] text-[#182436] hover:bg-white"
                }`}
              >
                {analyticsMode === "operational" && <span>✓</span>}
                <span>{t("Operational", "التشغيلية")}</span>
              </button>

              {isAuthorizedAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setAnalyticsMode("financial");
                      setSearchParams({ tab: "analytics", view: "financial" });
                    }}
                    className={`h-[36px] px-4 rounded-[10px] text-[13px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 border ${
                      analyticsMode === "financial"
                        ? "bg-[#e7f0fe] border-[#0062e6] text-[#0050c4]"
                        : "bg-white/85 border-[#dce4ef] text-[#182436] hover:bg-white"
                    }`}
                  >
                    {analyticsMode === "financial" && <span>✓</span>}
                    <span>{t("Financial", "المالية")}</span>
                  </button>

                  {analyticsMode === "financial" && (
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e8edf4] text-[#46566a] text-[10.5px] font-bold tracking-[0.07em] uppercase">
                      <span className="w-1.5 h-1.5 bg-[#46566a] shrink-0" />
                      {t(
                        "RESTRICTED · AUTHORIZED ADMINS",
                        "مقيد · للمسؤولين المصرح لهم"
                      )}
                    </span>
                  )}
                </>
              )}
            </div>

            {analyticsMode === "operational" && (
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold text-[#64748b] me-1">
                  {t("Period", "الفترة")}
                </span>
                <div className="inline-flex items-center rounded-[10px] bg-[#e5ecf5]/80 p-1 gap-1">
                  {(
                    [
                      { id: "all" as const, label: t("All Time", "كل الأوقات") },
                      { id: "year" as const, label: t("Year", "السنة") },
                      { id: "month" as const, label: t("Month", "الشهر") },
                    ]
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPeriod(p.id)}
                      className={`px-3.5 py-1.5 rounded-[8px] text-[12px] font-bold transition-all cursor-pointer ${
                        period === p.id
                          ? "bg-white text-[#061426] shadow-2xs"
                          : "text-[#475569] hover:text-[#061426]"
                      }`}
                    >
                      {period === p.id ? "✓ " : ""}
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {analyticsMode === "financial" && isAuthorizedAdmin ? (
          <AdminFinancialAnalyticsView
            rfqs={rfqs}
            selectedOrderId={selectedFinancialOrderId}
            onSelectOrder={setSelectedFinancialOrderId}
            onOpenRfqWorkspace={onOpenRfqWorkspace}
          />
        ) : periodRfqs.length === 0 ? (
          <div
            className="rounded-[18px] border border-white shadow-2xs p-14 text-center space-y-3"
            style={GLASS_CARD_STYLE}
          >
            <img
              src={providerAnalyticsAsset("empty-icon.svg")}
              alt=""
              className="w-10 h-10 mx-auto opacity-80"
            />
            <p className="text-[16px] font-extrabold text-[#061426]">
              {t("No data in this period", "لا توجد بيانات في هذه الفترة")}
            </p>
            <p className="text-[12.5px] text-[#64748b]">
              {t(
                "Switch to All Time to view full commercial history.",
                "انتقل إلى كل الأوقات لعرض السجل التجاري الكامل."
              )}
            </p>
            <button
              type="button"
              onClick={() => setPeriod("all")}
              className="px-4 py-2 rounded-[8px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
            >
              {t("Show All Time", "عرض كل الأوقات")}
            </button>
          </div>
        ) : (
          <>
            {/* 6 KPI Cards (Figma 1410:21424) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              <div
                className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-4 flex flex-col justify-between min-h-[124px]"
                style={GLASS_CARD_STYLE}
              >
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#475569]">
                  {t("BUSINESS VOLUME", "حجم الأعمال")}
                </div>
                <div className="space-y-0.5 my-1">
                  {formatCurrencyEntries(financials.volumeByCur).map((line) => (
                    <div
                      key={line}
                      className="text-[19px] font-extrabold text-[#061426] leading-tight tracking-tight"
                    >
                      {line}
                    </div>
                  ))}
                </div>
                <div className="text-[10.5px] text-[#64748b]">
                  {t("Final Client freight price", "سعر الشحن النهائي للعميل")}
                </div>
              </div>

              <div
                className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-4 flex flex-col justify-between min-h-[124px]"
                style={GLASS_CARD_STYLE}
              >
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#475569]">
                  {t("SHIPMENTS", "الشحنات")}
                </div>
                <div className="text-[26px] font-extrabold text-[#061426] leading-none my-1">
                  {selectedRecords.length}
                </div>
                <div className="text-[10.5px] text-[#64748b]">
                  {t("One selected transaction each", "معاملة مختارة لكل شحنة")}
                </div>
              </div>

              <div
                className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-4 flex flex-col justify-between min-h-[124px]"
                style={GLASS_CARD_STYLE}
              >
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#475569]">
                  {t("TOTAL PROFIT", "إجمالي الربح")}
                </div>
                <div className="space-y-0.5 my-1">
                  {formatCurrencyEntries(financials.profitByCur).map((line) => (
                    <div
                      key={line}
                      className="text-[19px] font-extrabold text-[#061426] leading-tight tracking-tight"
                    >
                      {line}
                    </div>
                  ))}
                </div>
                <div className="text-[10.5px] text-[#64748b]">
                  {t(
                    "Excludes discharge and unknown cost",
                    "يستثني التفريغ والتكاليف غير المحددة"
                  )}
                </div>
              </div>

              <div
                className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-4 flex flex-col justify-between min-h-[124px]"
                style={GLASS_CARD_STYLE}
              >
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#475569]">
                  {t("COMPLETED", "مكتمل")}
                </div>
                <div className="text-[26px] font-extrabold text-[#061426] leading-none my-1">
                  {completedCount}
                </div>
                <div className="h-3" />
              </div>

              <div
                className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-4 flex flex-col justify-between min-h-[124px]"
                style={GLASS_CARD_STYLE}
              >
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#475569]">
                  {t("IN PROGRESS", "قيد التنفيذ")}
                </div>
                <div className="text-[26px] font-extrabold text-[#061426] leading-none my-1">
                  {inProgressCount}
                </div>
                <div className="h-3" />
              </div>

              <div
                className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-4 flex flex-col justify-between min-h-[124px]"
                style={GLASS_CARD_STYLE}
              >
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#475569]">
                  {t("CLIENTS IN PERIOD", "العملاء في الفترة")}
                </div>
                <div className="text-[26px] font-extrabold text-[#061426] leading-none my-1">
                  {clientsInPeriod}
                </div>
                <div className="h-3" />
              </div>
            </div>

            {/* Main 2-column grid (7 cols left, 5 cols right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left 7 cols */}
              <div className="lg:col-span-7 space-y-5">
                {/* Shipment Activity */}
                <div
                  className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-5 space-y-4"
                  style={GLASS_CARD_STYLE}
                >
                  <div>
                    <h3 className="text-[15px] font-extrabold text-[#061426]">
                      {t("Shipment Activity", "نشاط الشحنات")}
                    </h3>
                    <p className="text-[11.5px] text-[#64748b] mt-0.5">
                      {t(
                        "Selected business records by period",
                        "سجلات الأعمال المختارة حسب الفترة"
                      )}
                    </p>
                  </div>

                  <div className="h-[148px] flex items-end justify-between gap-4 pt-6 px-4">
                    {monthlyActivity.map((m) => {
                      const hPx =
                        m.count === 0
                          ? 4
                          : Math.max(24, Math.round((m.count / maxMonthly) * 96));
                      return (
                        <div
                          key={m.label}
                          className="flex-1 flex flex-col items-center gap-2.5 h-full justify-end"
                        >
                          <div
                            className="w-[22px] rounded-full bg-[#2b8ef3] transition-all"
                            style={{ height: `${hPx}px` }}
                            title={`${m.label}: ${m.count}`}
                          />
                          <span className="text-[11px] font-medium text-[#64748b]">
                            {m.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Top Clients */}
                <div
                  className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-5 space-y-3.5"
                  style={GLASS_CARD_STYLE}
                >
                  <div>
                    <h3 className="text-[15px] font-extrabold text-[#061426]">
                      {t("Top Clients", "أبرز العملاء")}
                    </h3>
                    <p className="text-[11.5px] text-[#64748b] mt-0.5">
                      {t(
                        "Ranked by shipment count; volume remains currency-grouped.",
                        "مرتبون حسب عدد الشحنات؛ الحجم مجمّع حسب العملة."
                      )}
                    </p>
                  </div>

                  <div className="rounded-[12px] border border-[#e9eef5] bg-white/70 overflow-hidden">
                    <table className="w-full text-start border-collapse text-[12.5px]">
                      <thead>
                        <tr className="border-b border-[#e9eef5] text-[11px] text-[#64748b] bg-[#f8fafc]/70">
                          <th className="py-2.5 px-4 text-start font-semibold">
                            {t("Client", "العميل")}
                          </th>
                          <th className="py-2.5 px-4 text-end font-semibold">
                            {t("Shipments", "الشحنات")}
                          </th>
                          <th className="py-2.5 px-4 text-end font-semibold">
                            {t("Business Volume", "حجم الأعمال")}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eef2f7]">
                        {topClients.length === 0 ? (
                          <tr>
                            <td
                              colSpan={3}
                              className="py-6 text-center text-[#64748b]"
                            >
                              {t(
                                "No selected client records yet",
                                "لا توجد سجلات عملاء معتمدة بعد"
                              )}
                            </td>
                          </tr>
                        ) : (
                          topClients.map(([name, info]) => (
                            <tr key={name}>
                              <td className="py-3 px-4 font-semibold text-[#061426]">
                                {name}
                              </td>
                              <td className="py-3 px-4 text-end font-mono font-semibold text-[#061426]">
                                {info.shipments}
                              </td>
                              <td className="py-3 px-4 text-end font-mono font-bold text-[#061426]">
                                {formatCurrencyEntries(info.volumes).join(" · ")}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Top Service Providers */}
                <div
                  className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-5 space-y-3.5"
                  style={GLASS_CARD_STYLE}
                >
                  <div>
                    <h3 className="text-[15px] font-extrabold text-[#061426]">
                      {t("Top Service Providers", "أبرز مزودي الخدمة")}
                    </h3>
                    <p className="text-[11.5px] text-[#64748b] mt-0.5">
                      {t(
                        "Selected Provider offers only",
                        "عروض المزودين المختارة فقط"
                      )}
                    </p>
                  </div>

                  <div className="rounded-[12px] border border-[#e9eef5] bg-white/70 overflow-hidden">
                    <table className="w-full text-start border-collapse text-[12.5px]">
                      <thead>
                        <tr className="border-b border-[#e9eef5] text-[11px] text-[#64748b] bg-[#f8fafc]/70">
                          <th className="py-2.5 px-4 text-start font-semibold">
                            {t("Provider", "المزود")}
                          </th>
                          <th className="py-2.5 px-3 text-end font-semibold">
                            {t("Won", "فاز")}
                          </th>
                          <th className="py-2.5 px-3 text-end font-semibold">
                            {t("Completed", "مكتمل")}
                          </th>
                          <th className="py-2.5 px-4 text-end font-semibold">
                            {t("Provider Volume", "حجم المزود")}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eef2f7]">
                        {topProviders.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-6 text-center text-[#64748b]"
                            >
                              {t(
                                "No awarded provider records yet",
                                "لا توجد عروض مزودين معتمدة بعد"
                              )}
                            </td>
                          </tr>
                        ) : (
                          topProviders.map(([name, info]) => (
                            <tr key={name}>
                              <td className="py-3 px-4 font-semibold text-[#061426]">
                                {name}
                              </td>
                              <td className="py-3 px-3 text-end font-mono font-semibold text-[#061426]">
                                {info.won}
                              </td>
                              <td className="py-3 px-3 text-end font-mono font-semibold text-[#061426]">
                                {info.completed}
                              </td>
                              <td className="py-3 px-4 text-end font-mono font-bold text-[#061426]">
                                {formatCurrencyEntries(info.volumes).join(" · ")}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Right 5 cols: Mode Mix, Category Mix, Top Routes */}
              <div className="lg:col-span-5 space-y-5">
                {/* Mode Mix */}
                <div
                  className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-5 space-y-3.5"
                  style={GLASS_CARD_STYLE}
                >
                  <div>
                    <h3 className="text-[15px] font-extrabold text-[#061426]">
                      {t("Mode Mix", "توزيع الوسائل")}
                    </h3>
                    <p className="text-[11.5px] text-[#64748b] mt-0.5">
                      {t("Selected shipments only", "الشحنات المختارة فقط")}
                    </p>
                  </div>
                  <div className="space-y-3">
                    {modeMix.map((m) => (
                      <div key={m.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-semibold text-[#061426]">
                            {m.label}
                          </span>
                          <span className="font-mono font-bold text-[#061426]">
                            {m.count}
                          </span>
                        </div>
                        <div className="h-[7px] rounded-full bg-[#e6eef8] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2b8ef3]"
                            style={{
                              width: `${m.count === 0 ? 1.5 : Math.max(8, m.pct)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Category Mix (Figma 1410:21424) */}
                <div
                  className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-5 space-y-3.5"
                  style={GLASS_CARD_STYLE}
                >
                  <div>
                    <h3 className="text-[15px] font-extrabold text-[#061426]">
                      {t("Category Mix", "توزيع الفئات")}
                    </h3>
                    <p className="text-[11.5px] text-[#64748b] mt-0.5">
                      {t(
                        "Existing stored categories only",
                        "الفئات المخزنة الحالية فقط"
                      )}
                    </p>
                  </div>
                  <div className="space-y-3">
                    {categoryMix.map((cat) => (
                      <div key={cat.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-semibold text-[#061426]">
                            {cat.label}
                          </span>
                          <span className="font-mono font-bold text-[#061426]">
                            {cat.count}
                          </span>
                        </div>
                        <div className="h-[7px] rounded-full bg-[#eef3fa] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#dbeafe]"
                            style={{
                              width: `${cat.count === 0 ? 0 : Math.max(12, cat.pct)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top Routes */}
                <div
                  className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-5 space-y-3.5"
                  style={GLASS_CARD_STYLE}
                >
                  <div>
                    <h3 className="text-[15px] font-extrabold text-[#061426]">
                      {t("Top Routes", "أبرز المسارات")}
                    </h3>
                    <p className="text-[11.5px] text-[#64748b] mt-0.5">
                      {t("Selected shipments only", "الشحنات المختارة فقط")}
                    </p>
                  </div>
                  <div className="space-y-3">
                    {topSelectedRoutes.length === 0 ? (
                      <p className="text-[12px] text-[#64748b] py-2">
                        {t("No selected routes yet", "لا توجد مسارات مختارة بعد")}
                      </p>
                    ) : (
                      topSelectedRoutes.map((rt) => (
                        <div key={rt.route} className="space-y-1.5">
                          <div className="flex items-center justify-between text-[12px] gap-2">
                            <span className="font-semibold text-[#061426] truncate">
                              {rt.route}
                            </span>
                            <span className="font-mono font-bold text-[#061426] shrink-0">
                              {rt.count}
                            </span>
                          </div>
                          <div className="h-[7px] rounded-full bg-[#e6eef8] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#2b8ef3]"
                              style={{ width: `${Math.max(10, rt.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* World activity (Figma 1410:21424) */}
            <section
              className="rounded-[18px] border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 sm:p-6 space-y-4"
              style={GLASS_CARD_STYLE}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-[16px] font-extrabold text-[#061426]">
                    {t("World activity", "النشاط العالمي")}
                  </h3>
                  <p className="text-[12px] text-[#64748b] mt-0.5">
                    {t(
                      "RFQs by origin and destination country, in-progress shipments and trade lanes.",
                      "الطلبات حسب دولة المنشأ والوجهة، الشحنات الجارية وخطوط التجارة."
                    )}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#eef2f7] text-[#475569] text-[10px] font-bold uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-[2px] bg-[#64748b]" />
                  {firebaseUser
                    ? t("LIVE DATA", "بيانات حية")
                    : t("DEMO DATA", "بيانات تجريبية")}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Real World Map + Curved Trade Lanes + Floating Country Tooltip */}
                <div className="lg:col-span-8 rounded-[14px] bg-[#f4f7fb] border border-[#e5ecf5] relative overflow-hidden min-h-[340px] flex items-center justify-center">
                  <img
                    src={providerAnalyticsAsset("world-map.svg")}
                    alt=""
                    className="w-full h-auto object-contain opacity-95 select-none pointer-events-none"
                  />

                  {/* Interactive Trade Lanes & Port Markers Overlay */}
                  <svg
                    viewBox="0 0 900 380"
                    className="absolute inset-0 w-full h-full"
                  >
                    {/* Curved Trade Lanes converging on Alexandria / Port Said */}
                    <path
                      d="M 382 92 Q 415 118 436 158"
                      stroke="#64748b"
                      strokeWidth="1.2"
                      strokeOpacity="0.65"
                      fill="none"
                    />
                    <path
                      d="M 432 126 Q 435 142 436 158"
                      stroke="#64748b"
                      strokeWidth="1.2"
                      strokeOpacity="0.65"
                      fill="none"
                    />
                    <path
                      d="M 516 184 Q 478 166 436 158"
                      stroke="#64748b"
                      strokeWidth="1.4"
                      strokeOpacity="0.7"
                      fill="none"
                    />
                    <path
                      d="M 685 162 Q 560 112 436 158"
                      stroke="#1d74d8"
                      strokeWidth="2.4"
                      fill="none"
                    />
                    <path
                      d="M 690 175 Q 568 128 446 159"
                      stroke="#60a5fa"
                      strokeWidth="1.4"
                      fill="none"
                    />

                    {/* Clickable Port Hubs */}
                    {MAP_HUBS.map((hub) => {
                      const isSel = hub.id === activeHub.id;
                      return (
                        <g
                          key={hub.id}
                          onClick={() => setSelectedHubId(hub.id)}
                          className="cursor-pointer"
                        >
                          {isSel && (
                            <circle
                              cx={hub.x}
                              cy={hub.y}
                              r="8"
                              fill="#2b8ef3"
                              fillOpacity="0.22"
                            />
                          )}
                          <circle
                            cx={hub.x}
                            cy={hub.y}
                            r="3.5"
                            fill="#061426"
                            stroke="#ffffff"
                            strokeWidth="1"
                          />
                          <text
                            x={hub.x + (hub.x < 440 ? -6 : 7)}
                            y={hub.y + (hub.id === "EG-PSD" ? 13 : 4)}
                            textAnchor={hub.x < 440 ? "end" : "start"}
                            fontSize="10.5"
                            fontWeight="700"
                            fill="#061426"
                          >
                            {lang === "ar" ? hub.portAr : hub.portEn}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {/* Floating Country Summary Card (Figma 1410:21424) */}
                  <div className="absolute top-4 end-4 w-[210px] rounded-[12px] bg-white/95 backdrop-blur-md shadow-[0_10px_24px_rgba(6,20,38,0.12)] border border-[#e2e8f0] p-3.5 space-y-2 text-[11.5px]">
                    <div className="font-extrabold text-[13px] text-[#061426]">
                      {lang === "ar"
                        ? activeHub.countryAr
                        : activeHub.countryEn}
                    </div>
                    <div className="flex items-center justify-between text-[#475569]">
                      <span>{t("RFQs", "الطلبات")}</span>
                      <span className="font-mono font-bold text-[#061426]">
                        {hubStats.rfqs}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[#475569]">
                      <span>{t("Active shipments", "الشحنات النشطة")}</span>
                      <span className="font-mono font-bold text-[#061426]">
                        {hubStats.active}
                      </span>
                    </div>
                    <div className="pt-1 border-t border-[#f1f5f9]">
                      <div className="text-[10px] text-[#64748b]">
                        {t("Top lane", "أبرز مسار")}
                      </div>
                      <div className="font-semibold text-[#061426] truncate">
                        {lang === "ar"
                          ? activeHub.topLaneAr
                          : activeHub.topLaneEn}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right 4 cols: Legend Box + Top trade lanes */}
                <div className="lg:col-span-4 space-y-4">
                  {/* RFQs by country Legend */}
                  <div className="rounded-[14px] bg-white/90 border border-[#e5ecf5] p-4 space-y-3 text-[11.5px]">
                    <div>
                      <div className="font-extrabold text-[13px] text-[#061426]">
                        {t("RFQs by country", "الطلبات حسب الدولة")}
                      </div>
                      <div className="text-[10.5px] text-[#64748b]">
                        {period === "all"
                          ? t("All Time", "كل الأوقات")
                          : period === "year"
                          ? t("This Year", "هذه السنة")
                          : t("This Month", "هذا الشهر")}
                      </div>
                    </div>

                    {/* 5-step choropleth scale */}
                    <div className="grid grid-cols-5 gap-1.5 text-center">
                      {[
                        { label: "0", bg: "bg-[#e2e8f0]" },
                        { label: "1–5", bg: "bg-[#cfe4fb]" },
                        { label: "6–15", bg: "bg-[#93c5fd]" },
                        { label: "16–30", bg: "bg-[#3b82f6]" },
                        { label: "31+", bg: "bg-[#1d64c8]" },
                      ].map((step) => (
                        <div key={step.label} className="space-y-1">
                          <div className={`h-2 rounded-full ${step.bg}`} />
                          <span className="text-[10px] text-[#475569] font-medium">
                            {step.label}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1.5 pt-1 text-[11px] text-[#334155]">
                      <div className="flex items-center gap-2">
                        <span className="w-4 h-[1.5px] bg-[#94a3b8]" />
                        <span>{t("Trade lane", "خط تجارة")}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-4 h-[2.5px] bg-[#1d74d8]" />
                        <span>{t("Selected lane", "المسار المحدد")}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#061426] ms-1 me-1" />
                        <span>{t("Port or airport", "ميناء أو مطار")}</span>
                      </div>
                    </div>

                    <div className="pt-1 space-y-1">
                      <div className="text-[10.5px] text-[#64748b]">
                        {t("Live shipment positions", "مواقع الشحنات الحية")}
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#eef2f7] text-[#475569] text-[9.5px] font-bold uppercase">
                        <span className="w-1.5 h-1.5 rounded-[2px] bg-[#64748b]" />
                        {t("FUTURE-DATA-READY", "جاهز للربط الحي")}
                      </span>
                    </div>
                  </div>

                  {/* Top trade lanes */}
                  <div className="space-y-2.5 px-1">
                    <h4 className="text-[13px] font-extrabold text-[#061426]">
                      {t("Top trade lanes", "أبرز خطوط التجارة")}
                    </h4>
                    <div className="space-y-2.5">
                      {allTradeLanes.map((rt) => (
                        <div key={rt.route} className="space-y-1">
                          <div className="flex items-center justify-between text-[11.5px] gap-2">
                            <span className="font-medium text-[#061426] truncate">
                              {rt.route}
                            </span>
                            <span className="font-mono font-bold text-[#061426] shrink-0">
                              {rt.count}
                            </span>
                          </div>
                          <div className="h-[5px] rounded-full bg-[#e2e8f0] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#64748b]"
                              style={{ width: `${Math.max(12, rt.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
