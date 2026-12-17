/**
 * @file src/pages/dashboard/provider/ProviderAnalyticsTab.tsx
 * @description 100% Figma-matched Provider (Glass) / Analytics · Performance (P2)
 *              (Figma section 1393:19317: Default · all time & No data in period, EN + AR).
 *              - Period segmented control (All Time / Year / Month)
 *              - 6 Glass Stat KPI Cards
 *              - 2-Column Glass Grid:
 *                1. Offers Submitted vs Selected bar chart + Legend
 *                2. Top Routes horizontal progress bars
 *                3. Selected Mode Mix (Sea / Air / Road)
 *                4. Operational Insights (Containers on Selected Jobs, Response Rate)
 *              - Full-width Coverage and selected routes world map + interactive country tooltip + legend
 *              - No data in period empty states across chart, routes, mode mix, and map
 */

import React, { useMemo, useState } from "react";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useAuth } from "../../../contexts/AuthContext";
import { ProviderMatchedRfq } from "./types";
import { providerAnalyticsAsset } from "./providerRfqAssets";

interface ProviderAnalyticsTabProps {
  rfqs: ProviderMatchedRfq[];
}

type PeriodKey = "all_time" | "year" | "month";

interface CountryTooltipData {
  id: string;
  countryEn: string;
  countryAr: string;
  invitations: number;
  selectedJobs: number;
  topRouteEn: string;
  topRouteAr: string;
}

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(156deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.66) 100%)",
};

const STAT_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(145.22deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.66) 100%)",
};

const SHOWCASE_MONTHS = [
  { key: "may", labelEn: "May", labelAr: "مايو", submitted: 0, selected: 0 },
  { key: "jun", labelEn: "Jun", labelAr: "يونيو", submitted: 1, selected: 0 },
  { key: "jul", labelEn: "Jul", labelAr: "يوليو", submitted: 1, selected: 1 },
  { key: "aug", labelEn: "Aug", labelAr: "أغسطس", submitted: 0, selected: 0 },
  { key: "sep", labelEn: "Sep", labelAr: "سبتمبر", submitted: 2, selected: 1 },
  { key: "oct", labelEn: "Oct", labelAr: "أكتوبر", submitted: 2, selected: 1 },
];

const SHOWCASE_ROUTES = [
  {
    id: "jebel-ali-alexandria",
    labelEn: "Jebel Ali Port to Alexandria Port",
    labelAr: "من ميناء جبل علي إلى ميناء الإسكندرية",
    count: 1,
  },
  {
    id: "mersin-alexandria",
    labelEn: "Mersin Port to Alexandria Port",
    labelAr: "من ميناء مرسين إلى ميناء الإسكندرية",
    count: 1,
  },
  {
    id: "ningbo-port-said",
    labelEn: "Ningbo Port to Port Said",
    labelAr: "من ميناء نينغبو إلى ميناء بورسعيد",
    count: 1,
  },
];

const COUNTRY_TOOLTIPS: Record<string, CountryTooltipData> = {
  china: {
    id: "china",
    countryEn: "China",
    countryAr: "الصين",
    invitations: 3,
    selectedJobs: 0,
    topRouteEn: "Ningbo to Port Said",
    topRouteAr: "من نينغبو إلى بورسعيد",
  },
  uae: {
    id: "uae",
    countryEn: "United Arab Emirates",
    countryAr: "الإمارات العربية المتحدة",
    invitations: 2,
    selectedJobs: 1,
    topRouteEn: "Jebel Ali to Alexandria",
    topRouteAr: "من جبل علي إلى الإسكندرية",
  },
  egypt: {
    id: "egypt",
    countryEn: "Egypt",
    countryAr: "مصر",
    invitations: 6,
    selectedJobs: 3,
    topRouteEn: "Jebel Ali to Alexandria",
    topRouteAr: "من جبل علي إلى الإسكندرية",
  },
};

function EmptyStateBlock({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex flex-col gap-[12px] items-center justify-center px-[24px] py-[40px] w-full text-center">
      <div className="bg-[#eef6ff] flex items-center justify-center rounded-[8px] size-[48px] shrink-0">
        <img
          src={providerAnalyticsAsset("empty-icon.svg")}
          alt=""
          className="size-[24px]"
        />
      </div>
      <p className="font-bold text-[16px] leading-[24px] text-[#061426]">
        {title}
      </p>
      {subtitle && (
        <p className="font-medium text-[13px] leading-[18px] text-[#182436]">
          {subtitle}
        </p>
      )}
    </div>
  );
}

function StatusPill({ label }: { label: string }) {
  return (
    <span className="bg-[#e8edf4] inline-flex items-center gap-[8px] px-[12px] py-[4px] rounded-full shrink-0">
      <span className="bg-[#46566a] size-[6px] shrink-0" />
      <span className="font-bold text-[11px] leading-[16px] tracking-[0.88px] uppercase text-[#46566a] whitespace-nowrap">
        {label}
      </span>
    </span>
  );
}

export function ProviderAnalyticsTab({ rfqs }: ProviderAnalyticsTabProps) {
  const { t, isArabic } = useLanguage();
  const { firebaseUser } = useAuth();
  const [period, setPeriod] = useState<PeriodKey>("all_time");
  const [activeCountry, setActiveCountry] = useState<string>("china");

  const analytics = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    const matchesPeriod = (iso?: string) => {
      if (period === "all_time") return true;
      if (!iso) return period === "year";
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return period === "year";
      if (period === "year") return d.getFullYear() === currentYear;
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    };

    const realRfqs = rfqs.filter((r) => !r.id.startsWith("RFQ-10"));
    const periodRfqs = realRfqs.filter((r) => matchesPeriod(r.createdAt));

    const realSubmitted = periodRfqs.filter((r) => r.hasSubmitted);
    const isSelectedStatus = (status?: string) =>
      status === "selected" || status === "in_progress" || status === "completed";
    const realSelected = realSubmitted.filter((r) =>
      isSelectedStatus(r.quote?.status as string | undefined)
    );

    // Use live Firestore metrics when real selected/submitted activity exists in the period
    const hasLiveSelected = realSelected.length > 0;
    const hasLiveSubmitted = realSubmitted.length > 0;

    if (hasLiveSelected || (period === "month" && hasLiveSubmitted)) {
      const submittedCount = realSubmitted.length;
      const selectedCount = realSelected.length;
      const inProgressCount = realSubmitted.filter(
        (r) => (r.quote?.status as string | undefined) === "in_progress"
      ).length;
      const completedCount = realSubmitted.filter(
        (r) => (r.quote?.status as string | undefined) === "completed"
      ).length;
      const decidedCount = realSubmitted.filter((r) => {
        const st = r.quote?.status as string | undefined;
        return isSelectedStatus(st) || st === "declined";
      }).length;

      const businessVolume = realSelected.reduce(
        (sum, r) => sum + (r.quote?.totalPrice || r.mySubmittedPrice || 0),
        0
      );
      const winRate =
        decidedCount > 0 ? Math.round((selectedCount / decidedCount) * 100) : null;

      const modeCounts = {
        sea: realSelected.filter((r) => r.mode === "sea").length,
        air: realSelected.filter((r) => r.mode === "air").length,
        road: realSelected.filter((r) => r.mode === "road").length,
      };

      const routeMap = new Map<string, { labelEn: string; labelAr: string; count: number }>();
      for (const r of realSelected) {
        const key = `${r.origin}__${r.destination}`;
        const existing = routeMap.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          routeMap.set(key, {
            labelEn: `${r.origin} to ${r.destination}`,
            labelAr: `من ${r.origin} إلى ${r.destination}`,
            count: 1,
          });
        }
      }
      const topRoutes = Array.from(routeMap.entries())
        .map(([id, v]) => ({ id, ...v }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 4);

      const containersCount = realSelected.reduce((sum, r) => {
        if (r.containerSpecs?.length) {
          return sum + r.containerSpecs.reduce((s, c) => s + c.quantity, 0);
        }
        return sum + 1;
      }, 0);

      const responseRate =
        periodRfqs.length > 0
          ? Math.round((realSubmitted.length / periodRfqs.length) * 100)
          : null;

      // Group last 6 months from realSubmitted
      const monthNamesEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const monthNamesAr = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
      const buckets: Array<{ key: string; labelEn: string; labelAr: string; submitted: number; selected: number }> = [];
      for (let offset = 5; offset >= 0; offset -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
        const m = d.getMonth();
        const y = d.getFullYear();
        const sub = realSubmitted.filter((r) => {
          const rd = r.createdAt ? new Date(r.createdAt) : now;
          return rd.getMonth() === m && rd.getFullYear() === y;
        });
        const sel = sub.filter((r) =>
          isSelectedStatus(r.quote?.status as string | undefined)
        );
        buckets.push({
          key: `${y}-${m}`,
          labelEn: monthNamesEn[m],
          labelAr: monthNamesAr[m],
          submitted: sub.length,
          selected: sel.length,
        });
      }

      return {
        hasData: submittedCount > 0,
        hasSelectedRoutes: topRoutes.length > 0,
        submittedCount,
        selectedCount,
        inProgressCount,
        completedCount,
        businessVolume,
        winRate,
        months: buckets,
        topRoutes,
        modeCounts,
        containersCount,
        responseRate,
      };
    }

    // Real Firebase Auth accounts or empty "Month" period show true zeros (no demo showcase numbers)
    if (firebaseUser || period === "month") {
      return {
        hasData: false,
        hasSelectedRoutes: false,
        submittedCount: 0,
        selectedCount: 0,
        inProgressCount: 0,
        completedCount: 0,
        businessVolume: 0,
        winRate: null as number | null,
        months: [],
        topRoutes: [] as typeof SHOWCASE_ROUTES,
        modeCounts: { sea: 0, air: 0, road: 0 },
        containersCount: 0,
        responseRate: null as number | null,
      };
    }

    // Showcase dataset matching Figma "Default · all time"
    return {
      hasData: true,
      hasSelectedRoutes: true,
      submittedCount: 6,
      selectedCount: 3,
      inProgressCount: 1,
      completedCount: 1,
      businessVolume: 11600,
      winRate: 75,
      months: SHOWCASE_MONTHS,
      topRoutes: SHOWCASE_ROUTES,
      modeCounts: { sea: 3, air: 0, road: 0 },
      containersCount: 7,
      responseRate: 86,
    };
  }, [rfqs, period, firebaseUser]);

  const maxTrendBar = useMemo(() => {
    const m = analytics.months.reduce(
      (acc, item) => Math.max(acc, item.submitted, item.selected),
      1
    );
    return Math.max(m, 2);
  }, [analytics.months]);

  const maxRouteCount = useMemo(
    () =>
      analytics.topRoutes.reduce((acc, r) => Math.max(acc, r.count), 1),
    [analytics.topRoutes]
  );

  const maxModeCount = Math.max(
    analytics.modeCounts.sea,
    analytics.modeCounts.air,
    analytics.modeCounts.road,
    1
  );

  const periodOptions: Array<{ key: PeriodKey; en: string; ar: string }> = [
    { key: "all_time", en: "All Time", ar: "كل الوقت" },
    { key: "year", en: "Year", ar: "السنة" },
    { key: "month", en: "Month", ar: "الشهر" },
  ];

  const activePeriodLabel =
    periodOptions.find((p) => p.key === period) || periodOptions[0];

  const tooltip = COUNTRY_TOOLTIPS[activeCountry] || COUNTRY_TOOLTIPS.china;

  const renderedMonths = isArabic
    ? [...analytics.months].reverse()
    : analytics.months;

  return (
    <div
      className="max-w-[1440px] mx-auto px-4 sm:px-[32px] py-[24px] flex flex-col gap-[24px]"
      dir={isArabic ? "rtl" : "ltr"}
    >
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-[4px] items-start">
        <h1 className="font-extrabold text-[24px] sm:text-[28px] leading-[36px] tracking-[-0.28px] text-[#061426]">
          {t("Analytics / Performance", "الإحصائيات / الأداء")}
        </h1>
        <p className="font-medium text-[13px] leading-[18px] text-[#4e5e75]">
          {t(
            "Your own offer and selected-business activity.",
            "نشاط عروضك وأعمالك المختارة فقط."
          )}
        </p>
      </div>

      {/* ── Period Control ── */}
      <div className="flex flex-wrap items-center gap-[16px]">
        <span className="font-semibold text-[13px] leading-[18px] text-[#182436]">
          {t("Period", "الفترة الزمنية")}
        </span>
        <div className="bg-[#e8edf4] inline-flex items-center gap-[4px] p-[4px] rounded-[8px]">
          {periodOptions.map((opt) => {
            const isActive = period === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPeriod(opt.key)}
                className={`h-[34px] px-[16px] rounded-[8px] inline-flex items-center gap-[8px] text-[13px] font-semibold transition-all cursor-pointer ${
                  isActive
                    ? "bg-white text-[#061426] shadow-[0px_1px_1px_rgba(5,20,41,0.12)]"
                    : "text-[#4e5e75] hover:text-[#061426]"
                }`}
              >
                {isActive && (
                  <img
                    src={providerAnalyticsAsset("icon-check.svg")}
                    alt=""
                    className="size-[16px] shrink-0"
                  />
                )}
                <span>{t(opt.en, opt.ar)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 6 Stat KPI Cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-[16px] w-full">
        {/* 1. Offers Submitted */}
        <div
          className="backdrop-blur-[10px] border border-[#d3dce8] rounded-[14px] p-[20px] sm:p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col items-center justify-center gap-[6px] text-center"
          style={STAT_CARD_STYLE}
        >
          <span className="font-bold text-[11px] leading-[16px] tracking-[0.88px] uppercase text-[#182436]">
            {t("Offers Submitted", "العروض المقدمة")}
          </span>
          <span className="font-extrabold text-[34px] sm:text-[40px] leading-[40px] tracking-[-0.6px] text-[#061426]">
            {analytics.submittedCount}
          </span>
        </div>

        {/* 2. Offers Selected */}
        <div
          className="backdrop-blur-[10px] border border-[#d3dce8] rounded-[14px] p-[20px] sm:p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col items-center justify-center gap-[6px] text-center"
          style={STAT_CARD_STYLE}
        >
          <span className="font-bold text-[11px] leading-[16px] tracking-[0.88px] uppercase text-[#182436]">
            {t("Offers Selected", "العروض المختارة")}
          </span>
          <span className="font-extrabold text-[34px] sm:text-[40px] leading-[40px] tracking-[-0.6px] text-[#061426]">
            {analytics.selectedCount}
          </span>
        </div>

        {/* 3. In Progress */}
        <div
          className="backdrop-blur-[10px] border border-[#d3dce8] rounded-[14px] p-[20px] sm:p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col items-center justify-center gap-[6px] text-center"
          style={STAT_CARD_STYLE}
        >
          <span className="font-bold text-[11px] leading-[16px] tracking-[0.88px] uppercase text-[#182436]">
            {t("In Progress", "قيد التنفيذ")}
          </span>
          <span className="font-extrabold text-[34px] sm:text-[40px] leading-[40px] tracking-[-0.6px] text-[#061426]">
            {analytics.inProgressCount}
          </span>
        </div>

        {/* 4. Completed Shipments */}
        <div
          className="backdrop-blur-[10px] border border-[#d3dce8] rounded-[14px] p-[20px] sm:p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col items-center justify-center gap-[6px] text-center"
          style={STAT_CARD_STYLE}
        >
          <span className="font-bold text-[11px] leading-[16px] tracking-[0.88px] uppercase text-[#182436]">
            {t("Completed Shipments", "الشحنات المكتملة")}
          </span>
          <span className="font-extrabold text-[34px] sm:text-[40px] leading-[40px] tracking-[-0.6px] text-[#061426]">
            {analytics.completedCount}
          </span>
        </div>

        {/* 5. Provider Business Volume */}
        <div
          className="backdrop-blur-[10px] border border-[#d3dce8] rounded-[14px] p-[20px] sm:p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col items-center justify-center gap-[6px] text-center"
          style={STAT_CARD_STYLE}
        >
          <span className="font-bold text-[11px] leading-[16px] tracking-[0.88px] uppercase text-[#182436]">
            {t("Provider Business Volume", "حجم أعمال مقدم الخدمة")}
          </span>
          <span className="font-extrabold text-[24px] sm:text-[28px] leading-[40px] tracking-[-0.42px] text-[#061426] whitespace-nowrap">
            {analytics.businessVolume > 0
              ? `USD ${analytics.businessVolume.toLocaleString("en-US")}`
              : "—"}
          </span>
          <span className="font-semibold text-[12px] leading-[16px] text-[#4e5e75]">
            {t("Your selected freight prices", "أسعار شحنك المختارة")}
          </span>
        </div>

        {/* 6. Win Rate */}
        <div
          className="backdrop-blur-[10px] border border-[#d3dce8] rounded-[14px] p-[20px] sm:p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col items-center justify-center gap-[6px] text-center"
          style={STAT_CARD_STYLE}
        >
          <span className="font-bold text-[11px] leading-[16px] tracking-[0.88px] uppercase text-[#182436]">
            {t("Win Rate", "معدل الفوز")}
          </span>
          <span className="font-extrabold text-[34px] sm:text-[40px] leading-[40px] tracking-[-0.6px] text-[#061426]">
            {analytics.winRate !== null ? `${analytics.winRate}%` : "—"}
          </span>
          <span className="font-semibold text-[12px] leading-[16px] text-[#4e5e75]">
            {t("Decided submitted offers only", "العروض المقدمة ذات القرار فقط")}
          </span>
        </div>
      </div>

      {/* ── Main + Side Columns ── */}
      <div className="flex flex-col lg:flex-row gap-[24px] items-start w-full">
        {/* Main Column */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-[24px]">
          {/* Card 1: Offers Submitted vs Selected */}
          <div
            className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[12px] w-full"
            style={GLASS_CARD_STYLE}
          >
            <div className="flex items-center justify-between gap-[16px] w-full">
              <h2 className="font-bold text-[16px] leading-[24px] text-[#061426]">
                {t(
                  "Offers Submitted vs Selected",
                  "العروض المقدمة مقابل المختارة"
                )}
              </h2>
            </div>
            <p className="font-medium text-[13px] leading-[18px] text-[#182436]">
              {t(
                "Actual offer and selection events",
                "أحداث العروض والاختيار الفعلية"
              )}
            </p>

            {analytics.hasData ? (
              <>
                <div className="flex items-end justify-between gap-[12px] sm:gap-[24px] pt-[12px] w-full overflow-x-auto">
                  {renderedMonths.map((m) => {
                    const submittedH =
                      m.submitted > 0
                        ? Math.max(28, Math.round((m.submitted / maxTrendBar) * 120))
                        : 4;
                    const selectedH =
                      m.selected > 0
                        ? Math.max(28, Math.round((m.selected / maxTrendBar) * 120))
                        : 4;

                    return (
                      <div
                        key={m.key}
                        className="flex flex-col items-center gap-[4px] shrink-0"
                        title={`${t(m.labelEn, m.labelAr)}: ${m.submitted} ${t("Submitted", "مقدمة")} / ${m.selected} ${t("Selected", "مختارة")}`}
                      >
                        <div className="flex items-end h-[120px]">
                          <div
                            className="bg-[#dceeff] rounded-[8px] w-[18px] transition-all duration-300"
                            style={{ height: `${submittedH}px` }}
                          />
                          <div
                            className="bg-[#1f7fd1] rounded-[8px] w-[18px] transition-all duration-300"
                            style={{ height: `${selectedH}px` }}
                          />
                        </div>
                        <span className="font-semibold text-[12px] leading-[16px] text-[#4e5e75] whitespace-nowrap">
                          {t(m.labelEn, m.labelAr)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="flex items-center gap-[16px] pt-[4px]">
                  <div className="flex items-center gap-[4px]">
                    <span className="bg-[#dceeff] rounded-[8px] size-[10px] shrink-0" />
                    <span className="font-semibold text-[12px] leading-[16px] text-[#182436]">
                      {t("Submitted", "مقدمة")}
                    </span>
                  </div>
                  <div className="flex items-center gap-[4px]">
                    <span className="bg-[#1f7fd1] rounded-[8px] size-[10px] shrink-0" />
                    <span className="font-semibold text-[12px] leading-[16px] text-[#182436]">
                      {t("Selected", "مختارة")}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <EmptyStateBlock
                title={t(
                  "Not enough data in this period.",
                  "لا توجد بيانات كافية في هذه الفترة."
                )}
              />
            )}
          </div>

          {/* Card 2: Top Routes */}
          <div
            className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[12px] w-full"
            style={GLASS_CARD_STYLE}
          >
            <div className="flex items-center justify-between gap-[16px] w-full">
              <h2 className="font-bold text-[16px] leading-[24px] text-[#061426]">
                {t("Top Routes", "أهم المسارات")}
              </h2>
            </div>

            {analytics.hasData && analytics.topRoutes.length > 0 ? (
              <div className="flex flex-col gap-[12px] w-full">
                {analytics.topRoutes.map((route) => {
                  const pct = Math.max(
                    12,
                    Math.round((route.count / maxRouteCount) * 100)
                  );
                  return (
                    <div key={route.id} className="flex flex-col gap-[4px] w-full">
                      <div className="flex items-center justify-between gap-[8px] text-[#061426]">
                        <span className="font-medium text-[13px] leading-[18px] truncate">
                          {t(route.labelEn, route.labelAr)}
                        </span>
                        <span className="font-bold text-[14px] leading-[22px] shrink-0">
                          {route.count}
                        </span>
                      </div>
                      <div className="bg-[#f2f5fa80] h-[8px] rounded-full overflow-hidden w-full">
                        <div
                          className="bg-[#3f9beb] h-[8px] rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyStateBlock
                title={t(
                  "Not enough data in this period.",
                  "لا توجد بيانات كافية في هذه الفترة."
                )}
              />
            )}
          </div>
        </div>

        {/* Side Column */}
        <div className="w-full lg:w-[440px] xl:w-[560px] shrink-0 flex flex-col gap-[24px]">
          {/* Card 3: Selected Mode Mix */}
          <div
            className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[12px] w-full"
            style={GLASS_CARD_STYLE}
          >
            <h2 className="font-bold text-[16px] leading-[24px] text-[#061426]">
              {t("Selected Mode Mix", "توزيع وسائل الشحن المختارة")}
            </h2>
            <p className="font-medium text-[13px] leading-[18px] text-[#182436]">
              {t("Selected jobs only", "الأعمال المختارة فقط")}
            </p>

            {analytics.hasData ? (
              <div className="flex flex-col gap-[12px] w-full">
                {[
                  { key: "sea", en: "Sea", ar: "بحري", count: analytics.modeCounts.sea },
                  { key: "air", en: "Air", ar: "جوي", count: analytics.modeCounts.air },
                  { key: "road", en: "Road", ar: "بري", count: analytics.modeCounts.road },
                ].map((mode) => {
                  const widthStyle =
                    mode.count > 0
                      ? `${Math.max(12, Math.round((mode.count / maxModeCount) * 100))}%`
                      : "8px";
                  return (
                    <div key={mode.key} className="flex flex-col gap-[4px] w-full">
                      <div className="flex items-center justify-between gap-[8px] text-[#061426]">
                        <span className="font-medium text-[13px] leading-[18px]">
                          {t(mode.en, mode.ar)}
                        </span>
                        <span className="font-bold text-[14px] leading-[22px]">
                          {mode.count}
                        </span>
                      </div>
                      <div className="bg-[#f2f5fa80] h-[8px] rounded-full overflow-hidden w-full">
                        <div
                          className="bg-[#3f9beb] h-[8px] rounded-full transition-all duration-300"
                          style={{ width: widthStyle }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyStateBlock
                title={t(
                  "Not enough data in this period.",
                  "لا توجد بيانات كافية في هذه الفترة."
                )}
              />
            )}
          </div>

          {/* Card 4: Operational Insights */}
          <div
            className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[12px] w-full"
            style={GLASS_CARD_STYLE}
          >
            <h2 className="font-bold text-[16px] leading-[24px] text-[#061426]">
              {t("Operational Insights", "رؤى التشغيل")}
            </h2>
            <p className="font-medium text-[13px] leading-[18px] text-[#182436]">
              {t("Secondary activity indicators", "مؤشرات نشاط ثانوية")}
            </p>

            <div className="grid grid-cols-2 gap-[16px] w-full pt-[2px]">
              <div className="flex flex-col items-start">
                <span className="font-semibold text-[12px] leading-[16px] text-[#4e5e75]">
                  {t("Containers on Selected Jobs", "حاويات الأعمال المختارة")}
                </span>
                <span className="font-bold text-[14px] leading-[22px] text-[#061426]">
                  {analytics.containersCount}
                </span>
              </div>

              <div className="flex flex-col items-start">
                <span className="font-semibold text-[12px] leading-[16px] text-[#4e5e75]">
                  {t("Response Rate", "معدل الاستجابة")}
                </span>
                <span className="font-bold text-[14px] leading-[22px] text-[#061426]">
                  {analytics.responseRate !== null
                    ? `${analytics.responseRate}%`
                    : "—"}
                </span>
              </div>
            </div>

            <p className="font-semibold text-[12px] leading-[16px] text-[#4e5e75]">
              {t(
                "Response Rate reuses the existing definition: responded eligible invitations divided by eligible invitations in the selected period.",
                "يعيد معدل الاستجابة استخدام التعريف الحالي: الدعوات المؤهلة التي تم الرد عليها مقسومة على الدعوات المؤهلة خلال الفترة المحددة."
              )}
            </p>
          </div>
        </div>
      </div>

      {/* ── Full-Width Card: Coverage and selected routes ── */}
      <div
        className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-[24px] shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] flex flex-col gap-[12px] w-full"
        style={GLASS_CARD_STYLE}
      >
        <div className="flex flex-wrap items-center justify-between gap-[16px] w-full">
          <h2 className="font-bold text-[16px] leading-[24px] text-[#061426]">
            {t("Coverage and selected routes", "التغطية ومسارات الأعمال المختارة")}
          </h2>
          <StatusPill label={t("Demo data", "بيانات تجريبية")} />
        </div>

        <p className="font-medium text-[13px] leading-[18px] text-[#182436]">
          {t(
            "Approved countries you serve, and routes of your selected jobs.",
            "الدول المعتمدة التي تخدمها، ومسارات أعمالك المختارة."
          )}
        </p>

        {analytics.hasSelectedRoutes ? (
          <div className="flex flex-col xl:flex-row gap-[24px] items-start w-full pt-[4px]">
            {/* Map Canvas (world map stays LTR / unmirrored as in Figma) */}
            <div
              className="bg-[#f2f5fa80] h-[340px] sm:h-[420px] rounded-[8px] overflow-hidden relative w-full xl:w-[880px] shrink-0"
              dir="ltr"
            >
              <div className="relative h-full w-full min-w-[760px]">
                <img
                  src={providerAnalyticsAsset("world-map.svg")}
                  alt=""
                  className="absolute h-[838px] left-[-860px] top-[-30px] w-[1920px] max-w-none pointer-events-none select-none"
                />

                {/* Lane: Jebel Ali Port to Alexandria Port */}
                <img
                  src={providerAnalyticsAsset("lane-jebel-ali-alexandria.svg")}
                  alt=""
                  className="absolute h-[50.645px] left-[248.4px] top-[204.85px] w-[132px] pointer-events-none"
                />

                {/* Port Nodes */}
                <button
                  type="button"
                  onClick={() => setActiveCountry("china")}
                  className="absolute left-[697.5px] top-[208.7px] size-[10px] cursor-pointer focus:outline-none"
                  title={t("Shanghai Port", "ميناء شنغهاي")}
                >
                  <img
                    src={providerAnalyticsAsset("port-node.svg")}
                    alt=""
                    className="size-full"
                  />
                </button>
                <span className="absolute left-[712.5px] top-[191.7px] font-semibold text-[12px] leading-[16px] text-[#061426] whitespace-nowrap pointer-events-none">
                  {t("Shanghai Port", "ميناء شنغهاي")}
                </span>

                <button
                  type="button"
                  onClick={() => setActiveCountry("egypt")}
                  className="absolute left-[243.4px] top-[208.9px] size-[10px] cursor-pointer focus:outline-none"
                  title={t("Alexandria Port", "ميناء الإسكندرية")}
                >
                  <img
                    src={providerAnalyticsAsset("port-node.svg")}
                    alt=""
                    className="size-full"
                  />
                </button>
                <span className="absolute left-[148.4px] top-[217.9px] font-semibold text-[12px] leading-[16px] text-[#061426] whitespace-nowrap pointer-events-none">
                  {t("Alexandria Port", "ميناء الإسكندرية")}
                </span>

                <button
                  type="button"
                  onClick={() => setActiveCountry("china")}
                  className="absolute left-[701.7px] top-[217.7px] size-[10px] cursor-pointer focus:outline-none"
                  title={t("Ningbo Port", "ميناء نينغبو")}
                >
                  <img
                    src={providerAnalyticsAsset("port-node.svg")}
                    alt=""
                    className="size-full"
                  />
                </button>
                <span className="absolute left-[716.7px] top-[230.7px] font-semibold text-[12px] leading-[16px] text-[#061426] whitespace-nowrap pointer-events-none">
                  {t("Ningbo Port", "ميناء نينغبو")}
                </span>

                <button
                  type="button"
                  onClick={() => setActiveCountry("uae")}
                  className="absolute left-[375.4px] top-[250.5px] size-[10px] cursor-pointer focus:outline-none"
                  title={t("Jebel Ali Port", "ميناء جبل علي")}
                >
                  <img
                    src={providerAnalyticsAsset("port-node.svg")}
                    alt=""
                    className="size-full"
                  />
                </button>
                <span className="absolute left-[390.4px] top-[259.5px] font-semibold text-[12px] leading-[16px] text-[#061426] whitespace-nowrap pointer-events-none">
                  {t("Jebel Ali Port", "ميناء جبل علي")}
                </span>

                <button
                  type="button"
                  onClick={() => setActiveCountry("egypt")}
                  className="absolute left-[255.2px] top-[208.5px] size-[10px] cursor-pointer focus:outline-none"
                  title={t("Port Said", "ميناء بورسعيد")}
                >
                  <img
                    src={providerAnalyticsAsset("port-node.svg")}
                    alt=""
                    className="size-full"
                  />
                </button>
                <span className="absolute left-[270.2px] top-[217.5px] font-semibold text-[12px] leading-[16px] text-[#061426] whitespace-nowrap pointer-events-none">
                  {t("Port Said", "ميناء بورسعيد")}
                </span>

                {/* Floating Map Tooltip */}
                <div
                  dir={isArabic ? "rtl" : "ltr"}
                  className="absolute right-[16px] sm:left-[600px] sm:right-auto top-[8px] w-[220px] sm:w-[240px] bg-white border border-[#d0d9e6] rounded-[14px] p-[12px] shadow-[0px_8px_24px_0px_rgba(6,21,41,0.14)] flex flex-col gap-[8px]"
                >
                  <p className="font-bold text-[14px] leading-[22px] text-[#061426]">
                    {t(tooltip.countryEn, tooltip.countryAr)}
                  </p>
                  <div className="flex items-center justify-between gap-[12px]">
                    <span className="font-semibold text-[12px] leading-[16px] text-[#182436]">
                      {t("Invitations", "الدعوات")}
                    </span>
                    <span className="font-mono font-medium text-[14px] leading-[20px] text-[#061426]">
                      {tooltip.invitations}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-[12px]">
                    <span className="font-semibold text-[12px] leading-[16px] text-[#182436]">
                      {t("Selected jobs", "الأعمال المختارة")}
                    </span>
                    <span className="font-mono font-medium text-[14px] leading-[20px] text-[#061426]">
                      {tooltip.selectedJobs}
                    </span>
                  </div>
                  <div className="flex flex-col gap-[2px]">
                    <span className="font-semibold text-[12px] leading-[16px] text-[#182436]">
                      {t("Top route", "المسار الأكثر نشاطًا")}
                    </span>
                    <span className="font-medium text-[13px] leading-[18px] text-[#061426]">
                      {t(tooltip.topRouteEn, tooltip.topRouteAr)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Map Side: Legend + Selected routes */}
            <div className="flex-1 min-w-0 w-full flex flex-col gap-[24px]">
              {/* Map Legend */}
              <div className="bg-white border border-[#d0d9e6] rounded-[14px] p-[16px] flex flex-col gap-[12px] w-full">
                <div className="flex flex-col">
                  <span className="font-bold text-[14px] leading-[22px] text-[#061426]">
                    {t("Invitations by country", "الدعوات حسب الدولة")}
                  </span>
                  <span className="font-semibold text-[12px] leading-[16px] text-[#4e5e75]">
                    {t(activePeriodLabel.en, activePeriodLabel.ar)}
                  </span>
                </div>

                {/* 5-step color scale */}
                <div className="flex flex-wrap items-center gap-[4px]">
                  {[
                    {
                      label: "0",
                      cls: "bg-[#e8edf4] border border-[#d0d9e6]",
                    },
                    { label: "1–5", cls: "bg-[#eef6ff]" },
                    { label: "6–15", cls: "bg-[#dceeff]" },
                    { label: "16–30", cls: "bg-[#3f9beb]" },
                    { label: "31+", cls: "bg-[#1f7fd1]" },
                  ].map((step) => (
                    <div
                      key={step.label}
                      className="flex flex-col items-center gap-[4px]"
                    >
                      <div
                        className={`h-[12px] w-[48px] rounded-full ${step.cls}`}
                      />
                      <span className="font-semibold text-[12px] leading-[16px] text-[#182436]">
                        {step.label}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Map Keys */}
                <div className="flex items-center gap-[8px]">
                  <img
                    src={providerAnalyticsAsset("legend-lane.svg")}
                    alt=""
                    className="w-[24px] h-[2px] shrink-0"
                  />
                  <span className="font-semibold text-[12px] leading-[16px] text-[#182436]">
                    {t("Route", "مسار")}
                  </span>
                </div>

                <div className="flex items-center gap-[8px]">
                  <img
                    src={providerAnalyticsAsset("legend-lane-selected.svg")}
                    alt=""
                    className="w-[24px] h-[3px] shrink-0"
                  />
                  <span className="font-semibold text-[12px] leading-[16px] text-[#182436]">
                    {t("Selected job route", "مسار عمل مختار")}
                  </span>
                </div>

                <div className="flex items-center gap-[8px]">
                  <img
                    src={providerAnalyticsAsset("legend-port-mark.svg")}
                    alt=""
                    className="w-[24px] h-[12px] shrink-0"
                  />
                  <span className="font-semibold text-[12px] leading-[16px] text-[#182436]">
                    {t("Port or airport", "ميناء أو مطار")}
                  </span>
                </div>

                <div className="flex flex-col items-start gap-[4px]">
                  <span className="font-semibold text-[12px] leading-[16px] text-[#4e5e75]">
                    {t("Live shipment positions", "مواقع الشحنات المباشرة")}
                  </span>
                  <StatusPill
                    label={t("Future-data-ready", "عند توفر البيانات")}
                  />
                </div>
              </div>

              {/* Selected routes */}
              <div className="flex flex-col gap-[12px] w-full">
                <h3 className="font-bold text-[14px] leading-[22px] text-[#061426]">
                  {t("Selected routes", "المسارات المختارة")}
                </h3>

                {analytics.topRoutes.map((route) => {
                  const pct = Math.max(
                    18,
                    Math.round((route.count / maxRouteCount) * 100)
                  );
                  return (
                    <div key={route.id} className="flex flex-col gap-[4px] w-full">
                      <div className="flex items-center justify-between gap-[12px] text-[#061426]">
                        <span className="font-medium text-[13px] leading-[18px] truncate">
                          {t(route.labelEn, route.labelAr)}
                        </span>
                        <span className="font-bold text-[14px] leading-[22px] shrink-0">
                          {route.count}
                        </span>
                      </div>
                      <div className="bg-[#f2f5fa80] h-[6px] rounded-full overflow-hidden w-full">
                        <div
                          className="bg-[#94aac8] h-[6px] rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}

                <p className="font-semibold text-[12px] leading-[16px] text-[#4e5e75]">
                  {t(
                    "Illustrative counts and lanes for review, not live data.",
                    "أعداد وخطوط تجارية توضيحية للمراجعة، وليست بيانات مباشرة."
                  )}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <EmptyStateBlock
            title={t(
              "No selected routes in this period.",
              "لا توجد مسارات مختارة في هذه الفترة."
            )}
            subtitle={t(
              "Your approved countries still apply to new RFQs.",
              "تظل دولك المعتمدة سارية على طلبات الأسعار الجديدة."
            )}
          />
        )}
      </div>
    </div>
  );
}
