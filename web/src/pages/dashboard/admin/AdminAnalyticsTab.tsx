import React, { useMemo, useState } from "react";
import { RfqRecord } from "../../../types/domain";
import { useLanguage } from "../../../contexts/LanguageContext";

interface AdminAnalyticsTabProps {
  rfqs: RfqRecord[];
}

type PeriodFilter = "all" | "year" | "month";

export function AdminAnalyticsTab({ rfqs }: AdminAnalyticsTabProps) {
  const { lang, t } = useLanguage();
  const [period, setPeriod] = useState<PeriodFilter>("all");

  const periodRfqs = useMemo(() => {
    if (period === "all") return rfqs;
    const now = new Date();
    return rfqs.filter((r) => {
      const d = new Date(r.createdAt);
      if (Number.isNaN(d.getTime())) return false;
      if (period === "year") return d.getFullYear() === now.getFullYear();
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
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

  // Currency-grouped Business Volume & Profit
  const financials = useMemo(() => {
    const volumeByCur: Record<string, number> = {};
    const profitByCur: Record<string, number> = {};

    selectedRecords.forEach((r) => {
      const awarded =
        (r.quotes || []).find((q) => q.id === r.selectedQuoteId) ||
        (r.quotes || []).find((q) => q.status === "selected");
      if (!awarded) return;
      const cur = awarded.currency || "USD";
      const sell = awarded.sellingPrice ?? awarded.totalPrice ?? 0;
      const cost = awarded.totalPrice ?? 0;
      volumeByCur[cur] = (volumeByCur[cur] || 0) + sell;
      profitByCur[cur] = (profitByCur[cur] || 0) + Math.max(0, sell - cost);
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
        return rd.getFullYear() === d.getFullYear() && rd.getMonth() === d.getMonth();
      }).length;
      buckets.push({ label, count });
    }
    return buckets;
  }, [selectedRecords, lang]);

  const maxMonthly = Math.max(1, ...monthlyActivity.map((m) => m.count));

  // Mode Mix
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

  // Top Clients
  const topClients = useMemo(() => {
    const map: Record<string, { shipments: number; volume: number; currency: string }> = {};
    selectedRecords.forEach((r) => {
      const name = r.clientCompany || t("Client", "عميل");
      const awarded =
        (r.quotes || []).find((q) => q.id === r.selectedQuoteId) ||
        (r.quotes || []).find((q) => q.status === "selected");
      if (!map[name]) {
        map[name] = { shipments: 0, volume: 0, currency: awarded?.currency || "USD" };
      }
      map[name].shipments += 1;
      map[name].volume += awarded?.sellingPrice ?? awarded?.totalPrice ?? 0;
    });
    return Object.entries(map)
      .sort((a, b) => b[1].shipments - a[1].shipments)
      .slice(0, 5);
  }, [selectedRecords, t]);

  // Top Service Providers
  const topProviders = useMemo(() => {
    const map: Record<
      string,
      { won: number; completed: number; volume: number; currency: string }
    > = {};
    selectedRecords.forEach((r) => {
      const awarded =
        (r.quotes || []).find((q) => q.id === r.selectedQuoteId) ||
        (r.quotes || []).find((q) => q.status === "selected");
      if (!awarded) return;
      const name = awarded.providerCompany || t("Provider", "مزود");
      if (!map[name]) {
        map[name] = {
          won: 0,
          completed: 0,
          volume: 0,
          currency: awarded.currency || "USD",
        };
      }
      map[name].won += 1;
      if (r.status === "completed") map[name].completed += 1;
      map[name].volume += awarded.totalPrice ?? 0;
    });
    return Object.entries(map)
      .sort((a, b) => b[1].won - a[1].won)
      .slice(0, 5);
  }, [selectedRecords, t]);

  // Top Routes
  const topRoutes = useMemo(() => {
    const map: Record<string, number> = {};
    periodRfqs.forEach((r) => {
      const key = `${r.origin} ${t("to", "إلى")} ${r.destination}`;
      map[key] = (map[key] || 0) + 1;
    });
    const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const max = Math.max(1, ...sorted.map((s) => s[1]));
    return sorted.map(([route, count]) => ({ route, count, pct: (count / max) * 100 }));
  }, [periodRfqs, t]);

  const formatCurrencyEntries = (rec: Record<string, number>) => {
    const entries = Object.entries(rec);
    if (entries.length === 0) return ["USD 0"];
    return entries.map(([cur, val]) => `${cur} ${val.toLocaleString()}`);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
        <span>{t("Admin", "الإدارة")}</span>
        <span>›</span>
        <span className="font-semibold text-[#061426]">{t("Analytics", "التحليلات")}</span>
      </div>

      {/* Header & Period */}
      <div className="space-y-3">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#061426] tracking-tight">
            {t("Analytics", "التحليلات")}
          </h1>
          <p className="text-[13px] text-[#64748b] mt-0.5">
            {t(
              "Commercial performance from selected business records only.",
              "الأداء التجاري من سجلات الأعمال المعتمدة فقط."
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[12px] font-semibold text-[#64748b] me-1">
            {t("Period", "الفترة")}
          </span>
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
              className={`px-3.5 py-1.5 rounded-[10px] text-[12px] font-semibold transition-all cursor-pointer ${
                period === p.id
                  ? "bg-white text-[#061426] shadow-sm border border-[#cbd5e1]"
                  : "text-[#475569] hover:text-[#061426] hover:bg-white/60"
              }`}
            >
              {period === p.id ? "✓ " : ""}
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {periodRfqs.length === 0 ? (
        <div className="rounded-[18px] bg-white/90 border border-white shadow-sm p-12 text-center space-y-3">
          <p className="text-[16px] font-bold text-[#061426]">
            {t("No data in this period", "لا توجد بيانات في هذه الفترة")}
          </p>
          <p className="text-[12px] text-[#64748b]">
            {t("Switch to All Time to view full commercial history.", "انتقل إلى كل الأوقات لعرض السجل التجاري الكامل.")}
          </p>
          <button
            type="button"
            onClick={() => setPeriod("all")}
            className="px-4 py-2 rounded-[10px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
          >
            {t("Show All Time", "عرض كل الأوقات")}
          </button>
        </div>
      ) : (
        <>
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                {t("BUSINESS VOLUME", "حجم الأعمال")}
              </div>
              <div className="space-y-0.5">
                {formatCurrencyEntries(financials.volumeByCur).map((line) => (
                  <div key={line} className="text-[18px] font-extrabold text-[#061426] leading-tight">
                    {line}
                  </div>
                ))}
              </div>
              <div className="text-[10px] text-[#64748b]">
                {t("Final Client freight price", "سعر الشحن النهائي للعميل")}
              </div>
            </div>

            <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                {t("SHIPMENTS", "الشحنات")}
              </div>
              <div className="text-[24px] font-extrabold text-[#061426] leading-tight">
                {selectedRecords.length}
              </div>
              <div className="text-[10px] text-[#64748b]">
                {t("One selected transaction each", "معاملة واحدة مختارة لكل طلب")}
              </div>
            </div>

            <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                {t("TOTAL PROFIT", "إجمالي الربح")}
              </div>
              <div className="space-y-0.5">
                {formatCurrencyEntries(financials.profitByCur).map((line) => (
                  <div key={line} className="text-[18px] font-extrabold text-[#061426] leading-tight">
                    {line}
                  </div>
                ))}
              </div>
              <div className="text-[10px] text-[#64748b]">
                {t("Excludes discharge & unknown cost", "باستثناء التكاليف غير المحددة")}
              </div>
            </div>

            <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                {t("COMPLETED", "مكتمل")}
              </div>
              <div className="text-[24px] font-extrabold text-[#061426] leading-tight">
                {completedCount}
              </div>
            </div>

            <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                {t("IN PROGRESS", "قيد التنفيذ")}
              </div>
              <div className="text-[24px] font-extrabold text-[#061426] leading-tight">
                {inProgressCount}
              </div>
            </div>

            <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                {t("CLIENTS IN PERIOD", "العملاء في الفترة")}
              </div>
              <div className="text-[24px] font-extrabold text-[#061426] leading-tight">
                {clientsInPeriod}
              </div>
            </div>
          </div>

          {/* Main 2-column grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left 7 cols */}
            <div className="lg:col-span-7 space-y-5">
              {/* Shipment Activity */}
              <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-5 space-y-4">
                <div>
                  <h3 className="text-[15px] font-bold text-[#061426]">
                    {t("Shipment Activity", "نشاط الشحنات")}
                  </h3>
                  <p className="text-[11px] text-[#64748b]">
                    {t("Selected business records by period", "سجلات الأعمال المعتمدة حسب الفترة")}
                  </p>
                </div>

                <div className="h-[140px] flex items-end justify-between gap-4 pt-4 px-2">
                  {monthlyActivity.map((m) => {
                    const hPct = Math.max(6, Math.round((m.count / maxMonthly) * 100));
                    return (
                      <div key={m.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                        <div
                          className="w-5 rounded-t-full bg-[#3f9beb] transition-all"
                          style={{ height: `${hPct}%` }}
                          title={`${m.label}: ${m.count}`}
                        />
                        <span className="text-[11px] text-[#64748b]">{m.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Top Clients */}
              <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-5 space-y-3">
                <div>
                  <h3 className="text-[15px] font-bold text-[#061426]">
                    {t("Top Clients", "أبرز العملاء")}
                  </h3>
                  <p className="text-[11px] text-[#64748b]">
                    {t(
                      "Ranked by shipment count; volume remains currency-grouped.",
                      "مرتبون حسب عدد الشحنات؛ الحجم مجمّع حسب العملة."
                    )}
                  </p>
                </div>

                <table className="w-full text-start border-collapse text-[12px]">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] text-[11px] text-[#64748b]">
                      <th className="py-2 text-start font-semibold">{t("Client", "العميل")}</th>
                      <th className="py-2 text-end font-semibold">{t("Shipments", "الشحنات")}</th>
                      <th className="py-2 text-end font-semibold">{t("Business Volume", "حجم الأعمال")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9]">
                    {topClients.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-[#64748b]">
                          {t("No selected client records yet", "لا توجد سجلات عملاء معتمدة بعد")}
                        </td>
                      </tr>
                    ) : (
                      topClients.map(([name, info]) => (
                        <tr key={name}>
                          <td className="py-2.5 font-medium text-[#061426]">{name}</td>
                          <td className="py-2.5 text-end font-semibold text-[#061426]">{info.shipments}</td>
                          <td className="py-2.5 text-end font-bold text-[#061426]">
                            {info.currency} {info.volume.toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Top Service Providers */}
              <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-5 space-y-3">
                <div>
                  <h3 className="text-[15px] font-bold text-[#061426]">
                    {t("Top Service Providers", "أبرز مزودي الخدمة")}
                  </h3>
                  <p className="text-[11px] text-[#64748b]">
                    {t("Selected Provider offers only", "عروض المزودين المختارة فقط")}
                  </p>
                </div>

                <table className="w-full text-start border-collapse text-[12px]">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] text-[11px] text-[#64748b]">
                      <th className="py-2 text-start font-semibold">{t("Provider", "المزود")}</th>
                      <th className="py-2 text-end font-semibold">{t("Won", "فاز")}</th>
                      <th className="py-2 text-end font-semibold">{t("Completed", "مكتمل")}</th>
                      <th className="py-2 text-end font-semibold">{t("Provider Volume", "حجم المزود")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9]">
                    {topProviders.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-[#64748b]">
                          {t("No awarded provider records yet", "لا توجد عروض مزودين معتمدة بعد")}
                        </td>
                      </tr>
                    ) : (
                      topProviders.map(([name, info]) => (
                        <tr key={name}>
                          <td className="py-2.5 font-medium text-[#061426]">{name}</td>
                          <td className="py-2.5 text-end font-semibold text-[#061426]">{info.won}</td>
                          <td className="py-2.5 text-end font-semibold text-[#061426]">{info.completed}</td>
                          <td className="py-2.5 text-end font-bold text-[#061426]">
                            {info.currency} {info.volume.toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right 5 cols */}
            <div className="lg:col-span-5 space-y-5">
              {/* Mode Mix */}
              <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-5 space-y-3.5">
                <div>
                  <h3 className="text-[15px] font-bold text-[#061426]">{t("Mode Mix", "توزيع الوسائل")}</h3>
                  <p className="text-[11px] text-[#64748b]">{t("Selected shipments only", "الشحنات المختارة فقط")}</p>
                </div>
                <div className="space-y-3">
                  {modeMix.map((m) => (
                    <div key={m.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-medium text-[#061426]">{m.label}</span>
                        <span className="font-bold text-[#061426]">{m.count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#e2e8f0] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3f9beb]"
                          style={{ width: `${Math.max(4, m.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Routes */}
              <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-5 space-y-3.5">
                <div>
                  <h3 className="text-[15px] font-bold text-[#061426]">{t("Top Routes", "أبرز المسارات")}</h3>
                  <p className="text-[11px] text-[#64748b]">{t("All RFQs in period", "كل الطلبات في الفترة")}</p>
                </div>
                <div className="space-y-3">
                  {topRoutes.slice(0, 4).map((rt) => (
                    <div key={rt.route} className="space-y-1">
                      <div className="flex items-center justify-between text-[12px] gap-2">
                        <span className="font-medium text-[#061426] truncate">{rt.route}</span>
                        <span className="font-bold text-[#061426] shrink-0">{rt.count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#e2e8f0] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3f9beb]"
                          style={{ width: `${Math.max(8, rt.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* World activity */}
          <section className="rounded-[18px] bg-white/90 border border-white shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-extrabold text-[#061426]">
                  {t("World activity", "النشاط العالمي")}
                </h3>
                <p className="text-[12px] text-[#64748b]">
                  {t(
                    "RFQs by origin and destination country, in-progress shipments and trade lanes.",
                    "الطلبات حسب بلد المنشأ والوجهة، الشحنات الجارية وخطوط التجارة."
                  )}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#eff6ff] text-[#0062e6] text-[10px] font-bold uppercase tracking-wider">
                {t("LIVE TRADE LANES", "خطوط التجارة الحية")}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              {/* Trade Lane Map */}
              <div className="lg:col-span-8 rounded-[14px] bg-[#f1f5f9] border border-[#e2e8f0] p-4 relative overflow-hidden min-h-[240px] flex items-center justify-center">
                <svg viewBox="0 0 800 320" className="w-full h-auto max-h-[260px]">
                  <rect width="800" height="320" fill="#eef3f9" rx="12" />
                  {/* Subtle continent silhouettes */}
                  <path d="M120,80 Q180,60 240,90 T320,110 T380,150 T300,220 T180,200 Z" fill="#dce6f2" />
                  <path d="M400,70 Q500,50 620,80 T720,140 T660,220 T520,210 T420,150 Z" fill="#dce6f2" />
                  {/* Trade lane arcs */}
                  <path d="M160,110 Q280,130 330,170" stroke="#3f9beb" strokeWidth="2" fill="none" strokeDasharray="4 3" />
                  <path d="M640,165 Q480,120 330,170" stroke="#0062e6" strokeWidth="2.5" fill="none" />
                  <path d="M430,210 Q380,190 330,170" stroke="#3f9beb" strokeWidth="2" fill="none" />
                  {/* Port nodes */}
                  {[
                    { x: 160, y: 110, label: "Hamburg" },
                    { x: 330, y: 170, label: "Alexandria" },
                    { x: 430, y: 210, label: "Jebel Ali" },
                    { x: 640, y: 165, label: "Shanghai" },
                  ].map((pt) => (
                    <g key={pt.label}>
                      <circle cx={pt.x} cy={pt.y} r="5" fill="#061426" />
                      <circle cx={pt.x} cy={pt.y} r="9" fill="#3f9beb" fillOpacity="0.25" />
                      <text x={pt.x + 8} y={pt.y + 4} fontSize="11" fontWeight="600" fill="#061426">
                        {pt.label}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              {/* Top trade lanes list */}
              <div className="lg:col-span-4 space-y-3">
                <h4 className="text-[13px] font-bold text-[#061426]">
                  {t("Top trade lanes", "أبرز خطوط التجارة")}
                </h4>
                <div className="space-y-2.5">
                  {topRoutes.slice(0, 5).map((rt) => (
                    <div key={rt.route} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] gap-2">
                        <span className="font-medium text-[#061426] truncate">{rt.route}</span>
                        <span className="font-bold text-[#061426] shrink-0">{rt.count}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#e2e8f0] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#64748b]"
                          style={{ width: `${Math.max(10, rt.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
