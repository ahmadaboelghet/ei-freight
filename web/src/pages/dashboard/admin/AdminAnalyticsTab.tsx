/**
 * @file src/pages/dashboard/admin/AdminAnalyticsTab.tsx
 * @description Pixel-accurate implementation of Figma Admin Analytics (D2)
 *              (section 1410:21423 — frames 1410:21424 EN Default, 1410:21674 EN Empty,
 *              1410:21752 AR Default, 1410:22002 AR Empty) backed by live Firestore data.
 *              Preserves the authorized Admin Operational / Financial analytics switch.
 */

import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RfqQuote, RfqRecord } from "../../../types/domain";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useAuth } from "../../../contexts/AuthContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { providerAnalyticsAsset } from "../provider/providerRfqAssets";
import { AdminFinancialAnalyticsView } from "./AdminFinancialAnalyticsView";
import {
  AnalyticsPeriodFilter,
  WorldActivityMap,
} from "./WorldActivityMap";

interface AdminAnalyticsTabProps {
  rfqs: RfqRecord[];
  onOpenRfqWorkspace?: (rfq: RfqRecord) => void;
}

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(156deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.66) 100%)",
};

function getAwardedQuote(rfq: RfqRecord): RfqQuote | undefined {
  const selectedId =
    rfq.selectedQuoteId || (rfq as { awardedQuoteId?: string }).awardedQuoteId;
  const quotes = rfq.quotes || [];
  if (selectedId) {
    const byId = quotes.find((q) => q.id === selectedId);
    if (byId) return byId;
  }
  const byStatus = quotes.find((q) => q.status === "selected");
  if (byStatus) return byStatus;
  return rfq.selectedQuote;
}

function getRecordDate(rfq: RfqRecord): Date | null {
  const raw = rfq.createdAt || rfq.completedAt;
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatCurrencyList(rec: Record<string, number>): string[] {
  return Object.entries(rec).map(
    ([cur, val]) => `${cur} ${Math.round(val).toLocaleString("en-US")}`
  );
}

function AnalyticsCardEmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 w-full">
      <div className="w-12 h-12 rounded-[8px] bg-[#eef6ff] flex items-center justify-center shrink-0">
        <img
          src={providerAnalyticsAsset("empty-icon.svg")}
          alt=""
          className="w-6 h-6"
        />
      </div>
      <p className="text-[16px] font-bold leading-[24px] text-[#061426] text-center">
        {message}
      </p>
    </div>
  );
}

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
  const [period, setPeriod] = useState<AnalyticsPeriodFilter>("all");

  // Filter RFQs by selected period using safe date parsing
  const periodRfqs = useMemo(() => {
    if (period === "all") return rfqs;
    const now = new Date();
    return rfqs.filter((r) => {
      const d = getRecordDate(r);
      if (!d) return false;
      if (period === "year") return d.getFullYear() === now.getFullYear();
      return (
        d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
      );
    });
  }, [rfqs, period]);

  // Selected business records only (exclude cancelled & expired)
  const selectedRecords = useMemo(
    () =>
      periodRfqs.filter((r) => {
        if (r.status === "cancelled" || r.status === "expired") return false;
        const selectedId =
          r.selectedQuoteId || (r as { awardedQuoteId?: string }).awardedQuoteId;
        return (
          ["approved", "in_progress", "history"].includes(r.stage) ||
          ["selected", "awarded", "in_progress", "completed"].includes(r.status) ||
          Boolean(selectedId)
        );
      }),
    [periodRfqs]
  );

  // Currency-grouped Business Volume & Total Profit (freight only; excludes discharge & unknown cost)
  const financials = useMemo(() => {
    const volumeByCur: Record<string, number> = {};
    const profitByCur: Record<string, number> = {};

    selectedRecords.forEach((r) => {
      const awarded = getAwardedQuote(r);
      if (!awarded) return;
      const cur = (awarded.currency || "USD").toUpperCase();
      const providerFreight = Number(awarded.freightRate ?? awarded.totalPrice ?? 0);
      const hasSellingPrice =
        typeof awarded.sellingPrice === "number" && awarded.sellingPrice > 0;
      const clientFreight = hasSellingPrice
        ? Number(awarded.sellingPrice)
        : providerFreight;

      if (clientFreight > 0) {
        volumeByCur[cur] = (volumeByCur[cur] || 0) + clientFreight;
      }

      // Include profit strictly when buy cost and selling price are known on an unblinded quote
      if (
        providerFreight > 0 &&
        hasSellingPrice &&
        awarded.providerId !== "blinded"
      ) {
        profitByCur[cur] =
          (profitByCur[cur] || 0) + (clientFreight - providerFreight);
      }
    });

    return { volumeByCur, profitByCur };
  }, [selectedRecords]);

  const completedCount = useMemo(
    () =>
      selectedRecords.filter(
        (r) => r.status === "completed" || r.stage === "history"
      ).length,
    [selectedRecords]
  );

  const inProgressCount = useMemo(
    () =>
      selectedRecords.filter(
        (r) => r.stage === "in_progress" || r.status === "in_progress"
      ).length,
    [selectedRecords]
  );

  const clientsInPeriod = useMemo(() => {
    const set = new Set<string>();
    selectedRecords.forEach((r) => {
      const key = (r.clientCompany || r.clientName || r.client || "").trim();
      if (key) set.add(key);
    });
    return set.size;
  }, [selectedRecords]);

  // 6-month Shipment Activity — anchored intelligently for "all" so historical records render visibly
  const monthlyActivity = useMemo(() => {
    const now = new Date();
    let anchor = new Date(now.getFullYear(), now.getMonth(), 1);
    if (period === "all" && selectedRecords.length > 0) {
      let latestMs = -Infinity;
      for (const r of selectedRecords) {
        const d = getRecordDate(r);
        if (d && d.getTime() > latestMs) latestMs = d.getTime();
      }
      if (Number.isFinite(latestMs)) {
        const latestDate = new Date(latestMs);
        const sixMonthsAgo = new Date(
          now.getFullYear(),
          now.getMonth() - 5,
          1
        );
        if (latestDate < sixMonthsAgo || latestDate > now) {
          anchor = new Date(latestDate.getFullYear(), latestDate.getMonth(), 1);
        }
      }
    }

    const buckets: { label: string; count: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(anchor.getFullYear(), anchor.getMonth() - i, 1);
      const label = d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", {
        month: "short",
      });
      const count = selectedRecords.filter((r) => {
        const rd = getRecordDate(r);
        return (
          rd !== null &&
          rd.getFullYear() === d.getFullYear() &&
          rd.getMonth() === d.getMonth()
        );
      }).length;
      buckets.push({ label, count });
    }
    return buckets;
  }, [selectedRecords, period, lang]);

  const maxMonthly = Math.max(1, ...monthlyActivity.map((m) => m.count));

  // Mode Mix — exact Figma order: Sea, Road, Air
  const modeMix = useMemo(() => {
    const sea = selectedRecords.filter((r) => r.mode === "sea").length;
    const road = selectedRecords.filter((r) => r.mode === "road").length;
    const air = selectedRecords.filter((r) => r.mode === "air").length;
    const max = Math.max(1, sea, road, air);
    return [
      { key: "sea", label: t("Sea", "بحري"), count: sea, pct: (sea / max) * 100 },
      { key: "road", label: t("Road", "بري"), count: road, pct: (road / max) * 100 },
      { key: "air", label: t("Air", "جوي"), count: air, pct: (air / max) * 100 },
    ];
  }, [selectedRecords, t]);

  // Category Mix (stored categories only)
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
    const max = Math.max(1, ...entries.map((e) => e[1]));
    return entries.slice(0, 4).map(([label, count]) => ({
      label,
      count,
      pct: (count / max) * 100,
    }));
  }, [selectedRecords]);

  // Top Clients (ranked by shipment count; volume currency-grouped)
  const topClients = useMemo(() => {
    const map: Record<
      string,
      { shipments: number; volumes: Record<string, number> }
    > = {};
    selectedRecords.forEach((r) => {
      const name = r.clientCompany || r.clientName || t("Client", "عميل");
      const awarded = getAwardedQuote(r);
      if (!map[name]) {
        map[name] = { shipments: 0, volumes: {} };
      }
      map[name].shipments += 1;
      if (awarded) {
        const cur = (awarded.currency || "USD").toUpperCase();
        const providerFreight = Number(awarded.freightRate ?? awarded.totalPrice ?? 0);
        const clientFreight =
          typeof awarded.sellingPrice === "number" && awarded.sellingPrice > 0
            ? Number(awarded.sellingPrice)
            : providerFreight;
        if (clientFreight > 0) {
          map[name].volumes[cur] = (map[name].volumes[cur] || 0) + clientFreight;
        }
      }
    });
    return Object.entries(map)
      .sort((a, b) => b[1].shipments - a[1].shipments)
      .slice(0, 5);
  }, [selectedRecords, t]);

  // Top Service Providers (selected Provider offers only)
  const topProviders = useMemo(() => {
    const map: Record<
      string,
      { won: number; completed: number; volumes: Record<string, number> }
    > = {};
    selectedRecords.forEach((r) => {
      const awarded = getAwardedQuote(r);
      if (!awarded) return;
      const name =
        awarded.providerCompany && awarded.providerId !== "blinded"
          ? awarded.providerCompany
          : awarded.providerName || t("Provider", "مزود");
      if (!map[name]) {
        map[name] = { won: 0, completed: 0, volumes: {} };
      }
      map[name].won += 1;
      if (r.status === "completed" || r.stage === "history") {
        map[name].completed += 1;
      }
      const cur = (awarded.currency || "USD").toUpperCase();
      const cost = Number(awarded.freightRate ?? awarded.totalPrice ?? 0);
      if (cost > 0) {
        map[name].volumes[cur] = (map[name].volumes[cur] || 0) + cost;
      }
    });
    return Object.entries(map)
      .sort((a, b) => b[1].won - a[1].won)
      .slice(0, 5);
  }, [selectedRecords, t]);

  // Top Routes (Selected shipments only — "From to To" words, NEVER arrows!)
  const topSelectedRoutes = useMemo(() => {
    const map: Record<string, number> = {};
    selectedRecords.forEach((r) => {
      const origin = String(r.origin || "").trim();
      const destination = String(r.destination || "").trim();
      if (!origin && !destination) return;
      const key =
        lang === "ar"
          ? `من ${origin} إلى ${destination}`
          : `${origin} to ${destination}`;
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
  }, [selectedRecords, lang]);

  const volumeLines = formatCurrencyList(financials.volumeByCur);
  const profitLines = formatCurrencyList(financials.profitByCur);
  const emptyCardMessage = t(
    "Not enough data in this period.",
    "لا توجد بيانات كافية في هذه الفترة."
  );

  return (
    <div className="w-full">
      {/* Dark Sub-Header Breadcrumb Bar */}
      <AdminSubHeaderBar
        breadcrumbs={[
          {
            label: t("Admin", "الإدارة"),
            onClick: () => setSearchParams({ tab: "dashboard" }),
          },
          {
            label: t("Analytics", "الإحصائيات"),
            onClick: selectedFinancialOrderId
              ? () => setSelectedFinancialOrderId(null)
              : undefined,
          },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Page Header + Operational/Financial Toggle + Period Control */}
        {!(analyticsMode === "financial" && selectedFinancialOrderId) && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-[28px] font-extrabold leading-[36px] tracking-[-0.01em] text-[#061426]">
                  {t("Analytics", "الإحصائيات")}
                </h1>
                <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
                  {t(
                    "Commercial performance from selected business records only.",
                    "الأداء التجاري من سجلات الأعمال المختارة فقط."
                  )}
                </p>
              </div>

              {/* Operational / Financial Switch for authorized admins */}
              {isAuthorizedAdmin && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center rounded-[8px] bg-[#e8edf4] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAnalyticsMode("operational");
                        setSelectedFinancialOrderId(null);
                        setSearchParams({ tab: "analytics" });
                      }}
                      className={`h-[34px] px-4 rounded-[8px] text-[13px] font-semibold inline-flex items-center gap-2 transition-all cursor-pointer ${
                        analyticsMode === "operational"
                          ? "bg-white text-[#061426] shadow-[0_1px_1px_rgba(5,20,41,0.12)]"
                          : "text-[#4e5e75] hover:text-[#061426]"
                      }`}
                    >
                      {analyticsMode === "operational" && (
                        <img
                          src={providerAnalyticsAsset("icon-check.svg")}
                          alt=""
                          className="w-4 h-4 shrink-0"
                        />
                      )}
                      <span>{t("Operational", "التشغيلية")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAnalyticsMode("financial");
                        setSearchParams({ tab: "analytics", view: "financial" });
                      }}
                      className={`h-[34px] px-4 rounded-[8px] text-[13px] font-semibold inline-flex items-center gap-2 transition-all cursor-pointer ${
                        analyticsMode === "financial"
                          ? "bg-white text-[#061426] shadow-[0_1px_1px_rgba(5,20,41,0.12)]"
                          : "text-[#4e5e75] hover:text-[#061426]"
                      }`}
                    >
                      {analyticsMode === "financial" && (
                        <img
                          src={providerAnalyticsAsset("icon-check.svg")}
                          alt=""
                          className="w-4 h-4 shrink-0"
                        />
                      )}
                      <span>{t("Financial", "المالية")}</span>
                    </button>
                  </div>

                  {analyticsMode === "financial" && (
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e8edf4] text-[#46566a] text-[11px] font-bold tracking-[0.08em] uppercase">
                      <span className="w-[6px] h-[6px] bg-[#46566a] shrink-0" />
                      {t(
                        "RESTRICTED · AUTHORIZED ADMINS",
                        "مقيد · للمسؤولين المصرح لهم"
                      )}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Period Segmented Control (Figma 1410:21429 / 1410:21757) */}
            {analyticsMode === "operational" && (
              <div className="flex flex-wrap items-center gap-4 w-full">
                <span className="text-[13px] font-semibold leading-[18px] text-[#182436]">
                  {t("Period", "الفترة الزمنية")}
                </span>
                <div className="bg-[#e8edf4] inline-flex items-center gap-1 p-1 rounded-[8px]">
                  {(
                    [
                      { id: "all" as const, label: t("All Time", "كل الوقت") },
                      { id: "year" as const, label: t("Year", "السنة") },
                      { id: "month" as const, label: t("Month", "الشهر") },
                    ]
                  ).map((p) => {
                    const active = period === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPeriod(p.id)}
                        className={`h-[34px] px-4 rounded-[8px] text-[13px] font-semibold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? "bg-white text-[#061426] shadow-[0_1px_1px_rgba(5,20,41,0.12)]"
                            : "text-[#4e5e75] hover:text-[#061426]"
                        }`}
                      >
                        {active && (
                          <img
                            src={providerAnalyticsAsset("icon-check.svg")}
                            alt=""
                            className="w-4 h-4 shrink-0"
                          />
                        )}
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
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
        ) : (
          <>
            {/* 6 KPI Stat Cards (ALWAYS rendered, showing "—" / 0 when empty) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 items-stretch w-full">
              <div
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-2 min-w-0"
                style={GLASS_CARD_STYLE}
              >
                <p className="text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase text-[#182436]">
                  {t("Business Volume", "حجم الأعمال")}
                </p>
                <div className="text-[29px] font-extrabold leading-[40px] tracking-[-0.015em] text-[#061426]">
                  {volumeLines.length === 0 ? (
                    <p>—</p>
                  ) : (
                    volumeLines.map((line) => (
                      <p key={line} dir="ltr" className="whitespace-nowrap">
                        {line}
                      </p>
                    ))
                  )}
                </div>
                <p className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                  {t("Final Client freight price", "سعر شحن العميل النهائي")}
                </p>
              </div>

              <div
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-2 min-w-0"
                style={GLASS_CARD_STYLE}
              >
                <p className="text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase text-[#182436]">
                  {t("Shipments", "الشحنات")}
                </p>
                <p className="text-[29px] font-extrabold leading-[40px] tracking-[-0.015em] text-[#061426]">
                  {selectedRecords.length}
                </p>
                <p className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                  {t(
                    "One selected transaction each",
                    "معاملة مختارة واحدة لكل شحنة"
                  )}
                </p>
              </div>

              <div
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-2 min-w-0"
                style={GLASS_CARD_STYLE}
              >
                <p className="text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase text-[#182436]">
                  {t("Total Profit", "إجمالي الربح")}
                </p>
                <div className="text-[29px] font-extrabold leading-[40px] tracking-[-0.015em] text-[#061426]">
                  {profitLines.length === 0 ? (
                    <p>—</p>
                  ) : (
                    profitLines.map((line) => (
                      <p key={line} dir="ltr" className="whitespace-nowrap">
                        {line}
                      </p>
                    ))
                  )}
                </div>
                <p className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                  {t(
                    "Excludes discharge and unknown cost",
                    "لا يشمل التفريغ أو التكلفة المجهولة"
                  )}
                </p>
              </div>

              <div
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-2 min-w-0"
                style={GLASS_CARD_STYLE}
              >
                <p className="text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase text-[#182436]">
                  {t("Completed", "مكتمل")}
                </p>
                <p className="text-[29px] font-extrabold leading-[40px] tracking-[-0.015em] text-[#061426]">
                  {completedCount}
                </p>
              </div>

              <div
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-2 min-w-0"
                style={GLASS_CARD_STYLE}
              >
                <p className="text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase text-[#182436]">
                  {t("In Progress", "قيد التنفيذ")}
                </p>
                <p className="text-[29px] font-extrabold leading-[40px] tracking-[-0.015em] text-[#061426]">
                  {inProgressCount}
                </p>
              </div>

              <div
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-2 min-w-0"
                style={GLASS_CARD_STYLE}
              >
                <p className="text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase text-[#182436]">
                  {t("Clients in Period", "العملاء خلال الفترة")}
                </p>
                <p className="text-[29px] font-extrabold leading-[40px] tracking-[-0.015em] text-[#061426]">
                  {clientsInPeriod}
                </p>
              </div>
            </div>

            {/* 2-Column Layout — exact Figma proportions: flex-1 (792px) + 24px + 560px */}
            <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
              {/* Main Column */}
              <div className="flex-1 min-w-0 w-full space-y-6">
                {/* Shipment Activity */}
                <section
                  className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-3 w-full"
                  style={GLASS_CARD_STYLE}
                >
                  <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                    {t("Shipment Activity", "نشاط الشحنات")}
                  </h2>
                  <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                    {t(
                      "Selected business records by period",
                      "سجلات الأعمال المختارة حسب الفترة"
                    )}
                  </p>
                  {selectedRecords.length === 0 ? (
                    <AnalyticsCardEmptyState message={emptyCardMessage} />
                  ) : (
                    <div className="flex items-end justify-between gap-6 pt-3 w-full">
                      {monthlyActivity.map((m) => {
                        const hPx =
                          m.count === 0
                            ? 4
                            : Math.max(16, Math.round((m.count / maxMonthly) * 120));
                        return (
                          <div
                            key={m.label}
                            className="flex flex-col items-center gap-1 shrink-0"
                          >
                            <div
                              className="w-[24px] rounded-[8px] bg-[#3f9beb] transition-all duration-200"
                              style={{ height: `${hPx}px` }}
                              title={`${m.label}: ${m.count}`}
                            />
                            <span className="text-[12px] font-semibold leading-[16px] text-[#4e5e75] whitespace-nowrap">
                              {m.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Top Clients */}
                <section
                  className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-3 w-full"
                  style={GLASS_CARD_STYLE}
                >
                  <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                    {t("Top Clients", "أهم العملاء")}
                  </h2>
                  <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                    {t(
                      "Ranked by shipment count; volume remains currency-grouped.",
                      "الترتيب حسب عدد الشحنات مع فصل حجم الأعمال حسب العملة."
                    )}
                  </p>
                  {topClients.length === 0 ? (
                    <AnalyticsCardEmptyState message={emptyCardMessage} />
                  ) : (
                    <div className="bg-[#ffffff80] border border-[#d0d9e6] rounded-[14px] overflow-x-auto w-full">
                      <table className="w-full border-collapse text-start">
                        <thead>
                          <tr className="bg-[#f2f5fa80] border-b border-[#d0d9e6]">
                            <th className="py-3 px-4 text-start text-[12px] font-semibold leading-[16px] text-[#182436]">
                              {t("Client", "العميل")}
                            </th>
                            <th className="py-3 px-4 text-end text-[12px] font-semibold leading-[16px] text-[#182436] w-[110px]">
                              {t("Shipments", "الشحنات")}
                            </th>
                            <th className="py-3 px-4 text-end text-[12px] font-semibold leading-[16px] text-[#182436] w-[220px]">
                              {t("Business Volume", "حجم الأعمال")}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#d0d9e6]">
                          {topClients.map(([name, info]) => {
                            const lines = formatCurrencyList(info.volumes);
                            return (
                              <tr key={name}>
                                <td className="py-3 px-4 text-[14px] font-medium leading-[22px] text-[#061426]">
                                  {name}
                                </td>
                                <td className="py-3 px-4 text-end font-mono text-[14px] font-medium leading-[20px] text-[#061426]">
                                  {info.shipments}
                                </td>
                                <td className="py-3 px-4 text-end font-mono text-[14px] font-medium leading-[20px] text-[#061426]">
                                  {lines.length === 0 ? (
                                    "—"
                                  ) : (
                                    <div className="flex flex-col items-end">
                                      {lines.map((line) => (
                                        <span key={line} dir="ltr">
                                          {line}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Top Service Providers */}
                <section
                  className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-3 w-full"
                  style={GLASS_CARD_STYLE}
                >
                  <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                    {t("Top Service Providers", "أهم مقدمي الخدمة")}
                  </h2>
                  <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                    {t(
                      "Selected Provider offers only",
                      "عروض مقدمي الخدمة المختارة فقط"
                    )}
                  </p>
                  {topProviders.length === 0 ? (
                    <AnalyticsCardEmptyState message={emptyCardMessage} />
                  ) : (
                    <div className="bg-[#ffffff80] border border-[#d0d9e6] rounded-[14px] overflow-x-auto w-full">
                      <table className="w-full border-collapse text-start">
                        <thead>
                          <tr className="bg-[#f2f5fa80] border-b border-[#d0d9e6]">
                            <th className="py-3 px-4 text-start text-[12px] font-semibold leading-[16px] text-[#182436]">
                              {t("Provider", "مقدم الخدمة")}
                            </th>
                            <th className="py-3 px-4 text-end text-[12px] font-semibold leading-[16px] text-[#182436] w-[80px]">
                              {t("Won", "فاز")}
                            </th>
                            <th className="py-3 px-4 text-end text-[12px] font-semibold leading-[16px] text-[#182436] w-[110px]">
                              {t("Completed", "مكتمل")}
                            </th>
                            <th className="py-3 px-4 text-end text-[12px] font-semibold leading-[16px] text-[#182436] w-[180px]">
                              {t("Provider Volume", "حجم أعمال المقدم")}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#d0d9e6]">
                          {topProviders.map(([name, info]) => {
                            const lines = formatCurrencyList(info.volumes);
                            return (
                              <tr key={name}>
                                <td className="py-3 px-4 text-[14px] font-medium leading-[22px] text-[#061426]">
                                  {name}
                                </td>
                                <td className="py-3 px-4 text-end font-mono text-[14px] font-medium leading-[20px] text-[#061426]">
                                  {info.won}
                                </td>
                                <td className="py-3 px-4 text-end font-mono text-[14px] font-medium leading-[20px] text-[#061426]">
                                  {info.completed}
                                </td>
                                <td className="py-3 px-4 text-end font-mono text-[14px] font-medium leading-[20px] text-[#061426]">
                                  {lines.length === 0 ? (
                                    "—"
                                  ) : (
                                    <div className="flex flex-col items-end">
                                      {lines.map((line) => (
                                        <span key={line} dir="ltr">
                                          {line}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>

              {/* Side Column (exact 560px width on desktop matching Figma) */}
              <div className="w-full lg:w-[560px] shrink-0 space-y-6">
                {/* Mode Mix */}
                <section
                  className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-3 w-full"
                  style={GLASS_CARD_STYLE}
                >
                  <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                    {t("Mode Mix", "توزيع وسائل الشحن")}
                  </h2>
                  <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                    {t("Selected shipments only", "الشحنات المختارة فقط")}
                  </p>
                  {selectedRecords.length === 0 ? (
                    <AnalyticsCardEmptyState message={emptyCardMessage} />
                  ) : (
                    <div className="flex flex-col gap-3 w-full">
                      {modeMix.map((m) => (
                        <div key={m.key} className="flex flex-col gap-1 w-full">
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span className="text-[13px] font-medium leading-[18px] text-[#061426]">
                              {m.label}
                            </span>
                            <span className="text-[14px] font-bold leading-[22px] text-[#061426]">
                              {m.count}
                            </span>
                          </div>
                          <div className="h-[8px] w-full rounded-full bg-[#f2f5fa80] overflow-hidden flex items-center">
                            <div
                              className="h-[8px] rounded-full bg-[#3f9beb] transition-all duration-200"
                              style={{
                                width:
                                  m.count === 0
                                    ? "8px"
                                    : `${Math.max(4, Math.round(m.pct))}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Category Mix */}
                <section
                  className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-3 w-full"
                  style={GLASS_CARD_STYLE}
                >
                  <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                    {t("Category Mix", "توزيع الفئات")}
                  </h2>
                  <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                    {t(
                      "Existing stored categories only",
                      "الفئات المخزنة الحالية فقط"
                    )}
                  </p>
                  {categoryMix.length === 0 ? (
                    <AnalyticsCardEmptyState message={emptyCardMessage} />
                  ) : (
                    <div className="flex flex-col gap-3 w-full">
                      {categoryMix.map((cat) => (
                        <div key={cat.label} className="flex flex-col gap-1 w-full">
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span className="text-[13px] font-medium leading-[18px] text-[#061426]">
                              {cat.label}
                            </span>
                            <span className="text-[14px] font-bold leading-[22px] text-[#061426]">
                              {cat.count}
                            </span>
                          </div>
                          <div className="h-[8px] w-full rounded-full bg-[#f2f5fa80] overflow-hidden flex items-center">
                            <div
                              className="h-[8px] rounded-full bg-[#dceeff] transition-all duration-200"
                              style={{
                                width: `${Math.max(8, Math.round(cat.pct))}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Top Routes */}
                <section
                  className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-6 flex flex-col gap-3 w-full"
                  style={GLASS_CARD_STYLE}
                >
                  <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
                    {t("Top Routes", "أهم المسارات")}
                  </h2>
                  <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
                    {t("Selected shipments only", "الشحنات المختارة فقط")}
                  </p>
                  {topSelectedRoutes.length === 0 ? (
                    <AnalyticsCardEmptyState message={emptyCardMessage} />
                  ) : (
                    <div className="flex flex-col gap-3 w-full">
                      {topSelectedRoutes.map((rt) => (
                        <div key={rt.route} className="flex flex-col gap-1 w-full">
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span className="text-[13px] font-medium leading-[18px] text-[#061426] truncate">
                              {rt.route}
                            </span>
                            <span className="text-[14px] font-bold leading-[22px] text-[#061426] shrink-0">
                              {rt.count}
                            </span>
                          </div>
                          <div className="h-[8px] w-full rounded-full bg-[#f2f5fa80] overflow-hidden flex items-center">
                            <div
                              className="h-[8px] rounded-full bg-[#3f9beb] transition-all duration-200"
                              style={{
                                width: `${Math.max(8, Math.round(rt.pct))}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>

            {/* World activity (always renders; shows live RFQs even if none selected yet!) */}
            <WorldActivityMap
              periodRfqs={periodRfqs}
              period={period}
              isLiveData={Boolean(firebaseUser)}
            />
          </>
        )}
      </div>
    </div>
  );
}
