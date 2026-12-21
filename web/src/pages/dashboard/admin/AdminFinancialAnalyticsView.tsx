import React, { useMemo, useState } from "react";
import { RfqQuote, RfqRecord } from "../../../types/domain";
import { useLanguage } from "../../../contexts/LanguageContext";

export interface FinancialOrderRow {
  rfq: RfqRecord;
  orderRef: string;
  awarded: RfqQuote;
  offerIndex: number;
  client: string;
  provider: string;
  currency: string;
  buyRate: number;
  sellingPrice: number;
  grossProfit: number;
  marginPct: number;
  markupLabel: string;
  statusKey: "approved" | "in_progress" | "completed";
  approvedDate: string;
  dischargeByCurrency: Record<string, number>;
  equipmentSummary: string;
  paymentTerms: string;
}

interface AdminFinancialAnalyticsViewProps {
  rfqs: RfqRecord[];
  selectedOrderId: string | null;
  onSelectOrder: (rfqId: string | null) => void;
  onOpenRfqWorkspace?: (rfq: RfqRecord) => void;
}

type DateRangePreset = "all" | "6m" | "year" | "month";
type OrderStatusKey = "approved" | "in_progress" | "completed";

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(154deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.35) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.78) 100%)",
};

function formatMoney(currency: string, amount: number): string {
  const rounded = Math.round(amount);
  return `${currency} ${rounded.toLocaleString("en-US")}`;
}

function deriveStatusKey(rfq: RfqRecord): OrderStatusKey {
  if (rfq.status === "completed" || rfq.stage === "history") return "completed";
  if (rfq.status === "in_progress" || rfq.stage === "in_progress") {
    return "in_progress";
  }
  return "approved";
}

function formatShortDate(iso: string | undefined, lang: "en" | "ar"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function buildEquipmentSummary(rfq: RfqRecord): string {
  const containers = rfq.shipment?.specific?.containers;
  if (containers && containers.length > 0) {
    return containers
      .map((c) => `${c.quantity || 1} × ${c.type}`)
      .join(", ");
  }
  if (rfq.containerType) {
    return rfq.containerType;
  }
  if (rfq.shipmentType) return rfq.shipmentType.toUpperCase();
  return rfq.mode.toUpperCase();
}

export function AdminFinancialAnalyticsView({
  rfqs,
  selectedOrderId,
  onSelectOrder,
  onOpenRfqWorkspace,
}: AdminFinancialAnalyticsViewProps) {
  const { lang, t } = useLanguage();

  // Filter states
  const [datePreset, setDatePreset] = useState<DateRangePreset>("all");
  const [orderRefFilter, setOrderRefFilter] = useState("");
  const [clientFilter, setClientFilter] = useState<string>("all");
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [statusFilters, setStatusFilters] = useState<OrderStatusKey[]>([
    "approved",
    "in_progress",
    "completed",
  ]);
  const [selectedCurrency, setSelectedCurrency] = useState<string>("USD");
  const [tableSearch, setTableSearch] = useState("");
  const [profitSortDir, setProfitSortDir] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(1);
  const [openMenu, setOpenMenu] = useState<
    null | "date" | "client" | "provider" | "status" | "currency"
  >(null);

  // Extract all awarded/selected financial orders from real Firestore RFQs
  const allFinancialOrders = useMemo<FinancialOrderRow[]>(() => {
    const rows: FinancialOrderRow[] = [];
    for (const r of rfqs) {
      if (r.status === "cancelled" || r.status === "expired") continue;
      const selectedId =
        r.selectedQuoteId || (r as { awardedQuoteId?: string }).awardedQuoteId;
      const isSelectedStage =
        ["approved", "in_progress", "history"].includes(r.stage) ||
        ["selected", "awarded", "in_progress", "completed"].includes(r.status) ||
        Boolean(selectedId);
      if (!isSelectedStage) continue;

      const quotes = r.quotes || [];
      let offerIdx = selectedId
        ? quotes.findIndex((q) => q.id === selectedId)
        : -1;
      if (offerIdx < 0) {
        offerIdx = quotes.findIndex((q) => q.status === "selected");
      }
      const awarded =
        (offerIdx >= 0 ? quotes[offerIdx] : undefined) || r.selectedQuote;
      if (!awarded) continue;

      const currency = (awarded.currency || "USD").toUpperCase();
      const buyRate = Number(awarded.freightRate ?? awarded.totalPrice ?? 0);
      const sellingPrice =
        awarded.sellingPrice && awarded.sellingPrice > 0
          ? Number(awarded.sellingPrice)
          : buyRate;
      const grossProfit = sellingPrice - buyRate;
      const marginPct =
        sellingPrice > 0 ? (grossProfit / sellingPrice) * 100 : 0;

      const dischargeByCurrency: Record<string, number> = {
        ...(awarded.dischargeTotalsByCurrency || {}),
      };
      if (
        Object.keys(dischargeByCurrency).length === 0 &&
        awarded.destCharges &&
        awarded.destCharges > 0
      ) {
        dischargeByCurrency[currency] = Number(awarded.destCharges);
      }

      const orderRef = r.id.startsWith("ORD-")
        ? r.id
        : r.id.replace(/^REQ-/, "ORD-").replace(/^RFQ-/, "ORD-");

      rows.push({
        rfq: r,
        orderRef,
        awarded,
        offerIndex: offerIdx >= 0 ? offerIdx + 1 : 1,
        client: r.clientCompany || t("Client", "عميل"),
        provider:
          awarded.providerCompany ||
          awarded.providerName ||
          t("Provider", "مزود"),
        currency,
        buyRate,
        sellingPrice,
        grossProfit,
        marginPct,
        markupLabel:
          grossProfit > 0
            ? `+ ${formatMoney(currency, grossProfit)}`
            : grossProfit < 0
              ? `- ${formatMoney(currency, Math.abs(grossProfit))}`
              : "—",
        statusKey: deriveStatusKey(r),
        approvedDate: r.completedAt || awarded.submittedAt || r.createdAt,
        dischargeByCurrency,
        equipmentSummary: buildEquipmentSummary(r),
        paymentTerms:
          r.shipment?.paymentTerms?.type === "credit"
            ? t(
                `Credit · ${r.shipment.paymentTerms.creditDays || 30} days`,
                `آجل · ${r.shipment.paymentTerms.creditDays || 30} يوم`
              )
            : r.shipment?.paymentTerms?.type === "cash"
              ? t("Cash", "نقدي")
              : t("Standard terms", "شروط الدفع القياسية"),
      });
    }
    return rows;
  }, [rfqs, t]);

  // Distinct dropdown options
  const availableCurrencies = useMemo(() => {
    const set = new Set<string>();
    allFinancialOrders.forEach((o) => set.add(o.currency));
    if (set.size === 0) set.add("USD");
    return Array.from(set).sort((a, b) => (a === "USD" ? -1 : b === "USD" ? 1 : a.localeCompare(b)));
  }, [allFinancialOrders]);

  const activeCurrency = availableCurrencies.includes(selectedCurrency)
    ? selectedCurrency
    : availableCurrencies[0];

  const availableClients = useMemo(
    () => Array.from(new Set(allFinancialOrders.map((o) => o.client))).sort(),
    [allFinancialOrders]
  );

  const availableProviders = useMemo(
    () => Array.from(new Set(allFinancialOrders.map((o) => o.provider))).sort(),
    [allFinancialOrders]
  );

  // Orders matching all filters EXCEPT currency (so we can show separate currency strips!)
  const filteredAcrossCurrencies = useMemo(() => {
    const now = new Date();
    const refQuery = orderRefFilter.trim().toLowerCase();
    return allFinancialOrders.filter((o) => {
      if (!statusFilters.includes(o.statusKey)) return false;
      if (clientFilter !== "all" && o.client !== clientFilter) return false;
      if (providerFilter !== "all" && o.provider !== providerFilter) return false;
      if (
        refQuery &&
        !o.orderRef.toLowerCase().includes(refQuery) &&
        !o.rfq.id.toLowerCase().includes(refQuery)
      ) {
        return false;
      }
      if (datePreset !== "all") {
        const d = new Date(o.approvedDate || o.rfq.createdAt);
        if (Number.isNaN(d.getTime())) return false;
        if (datePreset === "year" && d.getFullYear() !== now.getFullYear()) {
          return false;
        }
        if (
          datePreset === "month" &&
          (d.getFullYear() !== now.getFullYear() ||
            d.getMonth() !== now.getMonth())
        ) {
          return false;
        }
        if (datePreset === "6m") {
          const sixMonthsAgo = new Date(
            now.getFullYear(),
            now.getMonth() - 5,
            1
          );
          if (d < sixMonthsAgo) return false;
        }
      }
      return true;
    });
  }, [
    allFinancialOrders,
    statusFilters,
    clientFilter,
    providerFilter,
    orderRefFilter,
    datePreset,
  ]);

  // Orders in the active selected currency
  const activeCurrencyOrders = useMemo(
    () =>
      filteredAcrossCurrencies.filter((o) => o.currency === activeCurrency),
    [filteredAcrossCurrencies, activeCurrency]
  );

  // Separate summaries for every OTHER currency present in filtered orders
  const otherCurrencySummaries = useMemo(() => {
    const map: Record<
      string,
      { count: number; revenue: number; costs: number; profit: number }
    > = {};
    filteredAcrossCurrencies.forEach((o) => {
      if (o.currency === activeCurrency) return;
      if (!map[o.currency]) {
        map[o.currency] = { count: 0, revenue: 0, costs: 0, profit: 0 };
      }
      map[o.currency].count += 1;
      map[o.currency].revenue += o.sellingPrice;
      map[o.currency].costs += o.buyRate;
      map[o.currency].profit += o.grossProfit;
    });
    return Object.entries(map).map(([currency, s]) => ({
      currency,
      ...s,
      marginPct: s.revenue > 0 ? (s.profit / s.revenue) * 100 : 0,
    }));
  }, [filteredAcrossCurrencies, activeCurrency]);

  // KPI totals for active currency
  const kpis = useMemo(() => {
    let revenue = 0;
    let costs = 0;
    let profit = 0;
    activeCurrencyOrders.forEach((o) => {
      revenue += o.sellingPrice;
      costs += o.buyRate;
      profit += o.grossProfit;
    });
    const marginPct = revenue > 0 ? (profit / revenue) * 100 : 0;
    return {
      revenue,
      costs,
      profit,
      marginPct,
      totalOrders: activeCurrencyOrders.length,
    };
  }, [activeCurrencyOrders]);

  // 6-month grouped bar chart buckets for active currency
  const monthlySeries = useMemo(() => {
    const now = new Date();
    const buckets: Array<{
      key: string;
      label: string;
      revenue: number;
      costs: number;
      profit: number;
    }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", {
        month: "short",
      });
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      let revenue = 0;
      let costs = 0;
      let profit = 0;
      activeCurrencyOrders.forEach((o) => {
        const od = new Date(o.approvedDate || o.rfq.createdAt);
        if (
          !Number.isNaN(od.getTime()) &&
          od.getFullYear() === d.getFullYear() &&
          od.getMonth() === d.getMonth()
        ) {
          revenue += o.sellingPrice;
          costs += o.buyRate;
          profit += Math.max(0, o.grossProfit);
        }
      });
      buckets.push({ key, label, revenue, costs, profit });
    }
    return buckets;
  }, [activeCurrencyOrders, lang]);

  const chartMax = useMemo(() => {
    const rawMax = Math.max(
      1,
      ...monthlySeries.flatMap((b) => [b.revenue, b.costs, b.profit])
    );
    // Round up to nice tick ceiling
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
    return Math.ceil(rawMax / magnitude) * magnitude;
  }, [monthlySeries]);

  const yTicks = useMemo(() => {
    return [1, 0.75, 0.5, 0.25, 0].map((ratio) => {
      const val = Math.round(chartMax * ratio);
      if (val >= 1000) return `${Math.round(val / 1000)}k`;
      return `${val}`;
    });
  }, [chartMax]);

  // Table search + sort + pagination
  const tableRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    const list = q
      ? activeCurrencyOrders.filter(
          (o) =>
            o.orderRef.toLowerCase().includes(q) ||
            o.rfq.id.toLowerCase().includes(q) ||
            o.client.toLowerCase().includes(q) ||
            o.provider.toLowerCase().includes(q)
        )
      : [...activeCurrencyOrders];
    list.sort((a, b) =>
      profitSortDir === "desc"
        ? b.grossProfit - a.grossProfit
        : a.grossProfit - b.grossProfit
    );
    return list;
  }, [activeCurrencyOrders, tableSearch, profitSortDir]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(tableRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = tableRows.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const toggleStatus = (key: OrderStatusKey) => {
    setStatusFilters((prev) => {
      if (prev.includes(key)) {
        if (prev.length === 1) return prev; // Keep at least one selected
        return prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
    setPage(1);
  };

  const resetFilters = () => {
    setDatePreset("all");
    setOrderRefFilter("");
    setClientFilter("all");
    setProviderFilter("all");
    setStatusFilters(["approved", "in_progress", "completed"]);
    setSelectedCurrency(availableCurrencies[0] || "USD");
    setTableSearch("");
    setPage(1);
    setOpenMenu(null);
  };

  const handleExportCsv = () => {
    const headers = [
      "Order",
      "RFQ",
      "Client",
      "Selected Provider",
      "Currency",
      "Buy Rate",
      "Client Selling Price",
      "Gross Profit",
      "Margin %",
      "Status",
    ];
    const lines = [
      headers.join(","),
      ...tableRows.map((o) =>
        [
          `"${o.orderRef}"`,
          `"${o.rfq.id}"`,
          `"${o.client.replace(/"/g, '""')}"`,
          `"${o.provider.replace(/"/g, '""')}"`,
          o.currency,
          o.buyRate,
          o.sellingPrice,
          o.grossProfit,
          o.marginPct.toFixed(1),
          o.statusKey,
        ].join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spider-financial-${activeCurrency}-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderStatusBadge = (statusKey: OrderStatusKey) => {
    if (statusKey === "completed") {
      return (
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#eceff3] text-[#475569] text-[10.5px] font-bold tracking-[0.07em] uppercase">
          <span className="w-1.5 h-1.5 bg-[#64748b] shrink-0" />
          {t("COMPLETED", "مكتمل")}
        </span>
      );
    }
    if (statusKey === "in_progress") {
      return (
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e4f5eb] text-[#166c3c] text-[10.5px] font-bold tracking-[0.07em] uppercase">
          <span className="w-1.5 h-1.5 bg-[#1f9d55] shrink-0" />
          {t("IN PROGRESS", "قيد التنفيذ")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e4f5eb] text-[#166c3c] text-[10.5px] font-bold tracking-[0.07em] uppercase">
        <span className="w-1.5 h-1.5 bg-[#1f9d55] shrink-0" />
        {t("APPROVED", "معتمد")}
      </span>
    );
  };

  const dateLabel = useMemo(() => {
    if (datePreset === "6m") return t("Last 6 months", "آخر 6 أشهر");
    if (datePreset === "year") return t("This year", "هذا العام");
    if (datePreset === "month") return t("This month", "هذا الشهر");
    return t("All time", "كل الأوقات");
  }, [datePreset, t]);

  const statusSummaryLabel = useMemo(() => {
    const labels: Record<OrderStatusKey, string> = {
      approved: t("Approved", "معتمد"),
      in_progress: t("In progress", "قيد التنفيذ"),
      completed: t("Completed", "مكتمل"),
    };
    return statusFilters.map((k) => labels[k]).join(", ");
  }, [statusFilters, t]);

  // ══════════════════════════════════════════════════════════════════
  // SCREEN 2: ORDER FINANCIAL BREAKDOWN (Figma 1717:15856 / 4030:17397)
  // ══════════════════════════════════════════════════════════════════
  const selectedOrder = selectedOrderId
    ? allFinancialOrders.find((o) => o.rfq.id === selectedOrderId)
    : undefined;

  if (selectedOrder) {
    const dischargeEntries = Object.entries(selectedOrder.dischargeByCurrency).filter(
      ([, amt]) => amt > 0
    );
    const sameCurrencyDischarge =
      selectedOrder.dischargeByCurrency[selectedOrder.currency] || 0;
    const separateDischargeEntries = dischargeEntries.filter(
      ([cur]) => cur !== selectedOrder.currency
    );

    const modeLabel =
      selectedOrder.rfq.mode === "sea"
        ? t("Sea", "بحري")
        : selectedOrder.rfq.mode === "air"
          ? t("Air", "جوي")
          : t("Road", "بري");

    return (
      <div className="space-y-5">
        {/* Order Header */}
        <div className="space-y-3">
          <div>
            <h1 className="text-[26px] sm:text-[28px] font-extrabold text-[#061426] tracking-[-0.01em] leading-tight">
              {selectedOrder.orderRef} · {t("Financial breakdown", "التفصيل المالي")}
            </h1>
            <p className="text-[13px] font-medium text-[#4e5e75] mt-1">
              {selectedOrder.client} · {selectedOrder.rfq.id} · {modeLabel}{" "}
              {(selectedOrder.rfq.shipmentType || "").toUpperCase()} ·{" "}
              {selectedOrder.rfq.origin} → {selectedOrder.rfq.destination}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {renderStatusBadge(selectedOrder.statusKey)}
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e8edf4] text-[#46566a] text-[10.5px] font-bold tracking-[0.07em] uppercase">
              <span className="w-1.5 h-1.5 bg-[#46566a] shrink-0" />
              {t("RESTRICTED · AUTHORIZED ADMINS", "مقيد · للمسؤولين المصرح لهم")}
            </span>
          </div>
        </div>

        {/* 2-Column Layout: Breakdown (left) + Order & Actions (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Breakdown Card */}
          <div
            className="lg:col-span-8 xl:col-span-9 rounded-[14px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] backdrop-blur-[10px] p-6 space-y-4"
            style={GLASS_CARD_STYLE}
          >
            <div>
              <h2 className="text-[16px] font-bold text-[#061426]">
                {t("Breakdown", "التفصيل")}
              </h2>
              <p className="text-[13px] font-medium text-[#182436] mt-1">
                {t(
                  "Per currency. Freight and discharge are never summed across currencies.",
                  "لكل عملة على حدة. لا يتم جمع تكلفة الشحن والتفريغ عبر عملات مختلفة أبداً."
                )}
              </p>
            </div>

            {/* Structured Breakdown Table */}
            <div className="overflow-x-auto">
              <div className="min-w-[540px] border-t border-[#e3e9f1] text-[13.5px]">
                {/* Header */}
                <div className="flex items-center px-3.5 py-2.5 bg-[#f1f5fa] border-b border-[#e3e9f1] font-bold text-[#061426]">
                  <div className="flex-1" />
                  <div className="w-[155px] text-end">
                    {t("Provider buy rate", "سعر شراء المزود")}
                  </div>
                  <div className="w-[155px] text-end">
                    {t("Client selling price", "سعر بيع العميل")}
                  </div>
                  <div className="w-[140px] text-end">
                    {t("Gross profit", "إجمالي الربح")}
                  </div>
                </div>

                {/* Freight Row */}
                <div className="flex items-center px-3.5 py-3 border-b border-[#e3e9f1]">
                  <div className="flex-1 font-semibold text-[#142033]">
                    {t("Freight", "الشحن")} · {selectedOrder.equipmentSummary} (
                    {selectedOrder.currency})
                  </div>
                  <div className="w-[155px] text-end font-mono font-bold text-[#061426]">
                    {formatMoney(selectedOrder.currency, selectedOrder.buyRate)}
                  </div>
                  <div className="w-[155px] text-end font-mono font-bold text-[#061426]">
                    {formatMoney(
                      selectedOrder.currency,
                      selectedOrder.sellingPrice
                    )}
                  </div>
                  <div className="w-[140px] text-end font-mono font-bold text-[#061426]">
                    {formatMoney(
                      selectedOrder.currency,
                      selectedOrder.grossProfit
                    )}
                  </div>
                </div>

                {/* Discharge Rows */}
                {dischargeEntries.length > 0 ? (
                  dischargeEntries.map(([cur, amt]) => (
                    <div
                      key={cur}
                      className="flex items-center px-3.5 py-3 border-b border-[#e3e9f1]"
                    >
                      <div className="flex-1 font-semibold text-[#142033]">
                        {t("Discharge cost", "تكلفة التفريغ")} ({cur})
                      </div>
                      <div className="w-[155px] text-end font-mono font-bold text-[#061426]">
                        {formatMoney(cur, amt)}
                      </div>
                      <div className="w-[155px] text-end font-mono font-bold text-[#061426]">
                        {formatMoney(cur, amt)}
                      </div>
                      <div className="w-[140px] text-end font-mono font-bold text-[#061426]">
                        {formatMoney(cur, 0)}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex items-center px-3.5 py-3 border-b border-[#e3e9f1]">
                    <div className="flex-1 font-semibold text-[#142033]">
                      {t("Discharge cost", "تكلفة التفريغ")} (EGP)
                    </div>
                    <div className="w-[155px] text-end font-mono font-bold text-[#061426]">
                      EGP 0
                    </div>
                    <div className="w-[155px] text-end font-mono font-bold text-[#061426]">
                      EGP 0
                    </div>
                    <div className="w-[140px] text-end font-mono font-bold text-[#061426]">
                      EGP 0
                    </div>
                  </div>
                )}

                {/* Total · Freight Currency */}
                <div className="flex items-center px-3.5 py-3 bg-[#f1f5fa] border-b border-[#e3e9f1] font-bold text-[#061426]">
                  <div className="flex-1">
                    {t("Total", "الإجمالي")} · {selectedOrder.currency}
                  </div>
                  <div className="w-[155px] text-end font-mono">
                    {formatMoney(
                      selectedOrder.currency,
                      selectedOrder.buyRate + sameCurrencyDischarge
                    )}
                  </div>
                  <div className="w-[155px] text-end font-mono">
                    {formatMoney(
                      selectedOrder.currency,
                      selectedOrder.sellingPrice + sameCurrencyDischarge
                    )}
                  </div>
                  <div className="w-[140px] text-end font-mono">
                    {formatMoney(
                      selectedOrder.currency,
                      selectedOrder.grossProfit
                    )}
                  </div>
                </div>

                {/* Total · Each Separate Discharge Currency */}
                {separateDischargeEntries.map(([cur, amt]) => (
                  <div
                    key={`total-${cur}`}
                    className="flex items-center px-3.5 py-3 bg-[#f1f5fa] border-b border-[#e3e9f1] font-bold text-[#061426]"
                  >
                    <div className="flex-1">
                      {t("Total", "الإجمالي")} · {cur}
                    </div>
                    <div className="w-[155px] text-end font-mono">
                      {formatMoney(cur, amt)}
                    </div>
                    <div className="w-[155px] text-end font-mono">
                      {formatMoney(cur, amt)}
                    </div>
                    <div className="w-[140px] text-end font-mono">
                      {formatMoney(cur, 0)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3 Mini-Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
              <div className="rounded-[10px] border border-[#dce4ef] bg-white/75 px-4 py-3">
                <div className="text-[11.5px] font-medium text-[#4e5e75]">
                  {t("Markup applied", "هامش الربح المطبق")}
                </div>
                <div className="text-[13.5px] font-bold text-[#061426] mt-1">
                  {selectedOrder.grossProfit > 0
                    ? t(
                        `Fixed · + ${formatMoney(selectedOrder.currency, selectedOrder.grossProfit)} on freight`,
                        `ثابت · + ${formatMoney(selectedOrder.currency, selectedOrder.grossProfit)} على الشحن`
                      )
                    : t("No markup applied", "لم يتم تطبيق هامش ربح")}
                </div>
              </div>

              <div className="rounded-[10px] border border-[#dce4ef] bg-white/75 px-4 py-3">
                <div className="text-[11.5px] font-medium text-[#4e5e75]">
                  {t("Gross margin", "هامش الربح الإجمالي")} (
                  {selectedOrder.currency})
                </div>
                <div className="text-[13.5px] font-bold text-[#061426] mt-1 font-mono">
                  {selectedOrder.marginPct.toFixed(1)}%
                </div>
              </div>

              <div className="rounded-[10px] border border-[#dce4ef] bg-white/75 px-4 py-3">
                <div className="text-[11.5px] font-medium text-[#4e5e75]">
                  {t("Selected offer", "العرض المختار")}
                </div>
                <div className="text-[13.5px] font-bold text-[#061426] mt-1 truncate">
                  {t(`Offer #${selectedOrder.offerIndex}`, `عرض #${selectedOrder.offerIndex}`)}{" "}
                  · {selectedOrder.provider}
                </div>
              </div>
            </div>

            <p className="text-[11.5px] text-[#4e5e75] pt-0.5">
              {t(
                "Gross profit only. Operating costs, payment fees and taxes are not included, so this is not net profit.",
                "إجمالي الربح فقط. لا يشمل التكاليف التشغيلية أو رسوم الدفع أو الضرائب، وبالتالي لا يمثل صافي الربح."
              )}
            </p>
          </div>

          {/* Right Sidebar: Order Details & Actions */}
          <div className="lg:col-span-4 xl:col-span-3 space-y-5">
            <div
              className="rounded-[14px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] backdrop-blur-[10px] p-5 space-y-3.5"
              style={GLASS_CARD_STYLE}
            >
              <h3 className="text-[16px] font-bold text-[#061426]">
                {t("Order", "الطلب")}
              </h3>
              <div className="space-y-2.5 text-[13px]">
                <div>
                  <div className="text-[11.5px] text-[#4e5e75]">
                    {t("Client", "العميل")}
                  </div>
                  <div className="font-bold text-[#061426]">
                    {selectedOrder.client}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] text-[#4e5e75]">
                    {t("Provider", "المزود")}
                  </div>
                  <div className="font-bold text-[#061426]">
                    {selectedOrder.provider}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] text-[#4e5e75]">
                    {t("Approved", "تاريخ الاعتماد")}
                  </div>
                  <div className="font-bold text-[#061426]">
                    {formatShortDate(selectedOrder.approvedDate, lang)}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] text-[#4e5e75]">
                    {t("Payment terms", "شروط الدفع")}
                  </div>
                  <div className="font-bold text-[#061426]">
                    {selectedOrder.paymentTerms}
                  </div>
                </div>
              </div>
            </div>

            <div
              className="rounded-[14px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] backdrop-blur-[10px] p-5 space-y-3"
              style={GLASS_CARD_STYLE}
            >
              <h3 className="text-[16px] font-bold text-[#061426]">
                {t("Actions", "الإجراءات")}
              </h3>
              <button
                type="button"
                onClick={() => onOpenRfqWorkspace?.(selectedOrder.rfq)}
                className="w-full h-[40px] px-4 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13.5px] font-bold text-[#061426] hover:bg-slate-50 transition-colors cursor-pointer"
              >
                {t("Open RFQ workspace", "فتح مساحة عمل الطلب")}
              </button>
              <button
                type="button"
                onClick={() => onSelectOrder(null)}
                className="w-full h-[38px] px-4 rounded-[8px] text-[13.5px] font-bold text-[#0050c4] hover:bg-[#e7f0fe]/60 transition-colors cursor-pointer"
              >
                {t("Back to Financial", "العودة للتحليلات المالية")}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════
  // SCREEN 1: FINANCIAL OVERVIEW (Figma 1717:14835 / 4030:16791)
  // ══════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-5">
      {/* Filter Chips Row */}
      <div className="flex flex-wrap items-center gap-2 relative">
        {/* Date Chip */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === "date" ? null : "date")}
            className="h-[36px] px-3.5 rounded-[10px] bg-[#e7f0fe] border border-[#0062e6] text-[#0050c4] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>✓</span>
            <span>
              {t("Date", "التاريخ")}: {dateLabel}
            </span>
          </button>
          {openMenu === "date" && (
            <div className="absolute start-0 top-10 z-30 w-44 rounded-[12px] bg-white border border-[#dce4ef] shadow-lg p-1.5 space-y-0.5">
              {(
                [
                  { id: "all" as const, label: t("All time", "كل الأوقات") },
                  { id: "6m" as const, label: t("Last 6 months", "آخر 6 أشهر") },
                  { id: "year" as const, label: t("This year", "هذا العام") },
                  { id: "month" as const, label: t("This month", "هذا الشهر") },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setDatePreset(opt.id);
                    setOpenMenu(null);
                    setPage(1);
                  }}
                  className={`w-full text-start px-3 py-1.5 rounded-[8px] text-[12.5px] font-semibold cursor-pointer ${
                    datePreset === opt.id
                      ? "bg-[#e7f0fe] text-[#0050c4]"
                      : "text-[#182436] hover:bg-slate-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Order ref inline chip */}
        <div className="h-[36px] px-3 rounded-[10px] bg-white/85 border border-[#dce4ef] inline-flex items-center gap-1.5 text-[12.5px]">
          <span className="font-semibold text-[#182436]">
            {t("Order ref:", "مرجع الطلب:")}
          </span>
          <input
            type="text"
            value={orderRefFilter}
            onChange={(e) => {
              setOrderRefFilter(e.target.value);
              setPage(1);
            }}
            placeholder={t("Any", "الكل")}
            className="w-20 bg-transparent text-[12.5px] font-medium text-[#061426] placeholder:text-[#64748b] focus:outline-none"
          />
        </div>

        {/* Client Filter Chip */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === "client" ? null : "client")}
            className={`h-[36px] px-3.5 rounded-[10px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
              clientFilter !== "all"
                ? "bg-[#e7f0fe] border-[#0062e6] text-[#0050c4]"
                : "bg-white/85 border-[#dce4ef] text-[#182436]"
            }`}
          >
            {clientFilter !== "all" && <span>✓</span>}
            <span>
              {t("Client", "العميل")}:{" "}
              {clientFilter === "all" ? t("All", "الكل") : clientFilter}
            </span>
          </button>
          {openMenu === "client" && (
            <div className="absolute start-0 top-10 z-30 w-56 max-h-60 overflow-y-auto rounded-[12px] bg-white border border-[#dce4ef] shadow-lg p-1.5 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setClientFilter("all");
                  setOpenMenu(null);
                  setPage(1);
                }}
                className={`w-full text-start px-3 py-1.5 rounded-[8px] text-[12.5px] font-semibold cursor-pointer ${
                  clientFilter === "all"
                    ? "bg-[#e7f0fe] text-[#0050c4]"
                    : "text-[#182436] hover:bg-slate-50"
                }`}
              >
                {t("All clients", "جميع العملاء")}
              </button>
              {availableClients.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setClientFilter(c);
                    setOpenMenu(null);
                    setPage(1);
                  }}
                  className={`w-full text-start px-3 py-1.5 rounded-[8px] text-[12.5px] font-semibold truncate cursor-pointer ${
                    clientFilter === c
                      ? "bg-[#e7f0fe] text-[#0050c4]"
                      : "text-[#182436] hover:bg-slate-50"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Provider Filter Chip */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenMenu(openMenu === "provider" ? null : "provider")
            }
            className={`h-[36px] px-3.5 rounded-[10px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
              providerFilter !== "all"
                ? "bg-[#e7f0fe] border-[#0062e6] text-[#0050c4]"
                : "bg-white/85 border-[#dce4ef] text-[#182436]"
            }`}
          >
            {providerFilter !== "all" && <span>✓</span>}
            <span>
              {t("Provider", "المزود")}:{" "}
              {providerFilter === "all" ? t("All", "الكل") : providerFilter}
            </span>
          </button>
          {openMenu === "provider" && (
            <div className="absolute start-0 top-10 z-30 w-56 max-h-60 overflow-y-auto rounded-[12px] bg-white border border-[#dce4ef] shadow-lg p-1.5 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setProviderFilter("all");
                  setOpenMenu(null);
                  setPage(1);
                }}
                className={`w-full text-start px-3 py-1.5 rounded-[8px] text-[12.5px] font-semibold cursor-pointer ${
                  providerFilter === "all"
                    ? "bg-[#e7f0fe] text-[#0050c4]"
                    : "text-[#182436] hover:bg-slate-50"
                }`}
              >
                {t("All providers", "جميع المزودين")}
              </button>
              {availableProviders.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setProviderFilter(p);
                    setOpenMenu(null);
                    setPage(1);
                  }}
                  className={`w-full text-start px-3 py-1.5 rounded-[8px] text-[12.5px] font-semibold truncate cursor-pointer ${
                    providerFilter === p
                      ? "bg-[#e7f0fe] text-[#0050c4]"
                      : "text-[#182436] hover:bg-slate-50"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Status Filter Chip */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === "status" ? null : "status")}
            className="h-[36px] px-3.5 rounded-[10px] bg-[#e7f0fe] border border-[#0062e6] text-[#0050c4] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>✓</span>
            <span>
              {t("Status", "الحالة")}: {statusSummaryLabel}
            </span>
          </button>
          {openMenu === "status" && (
            <div className="absolute start-0 top-10 z-30 w-52 rounded-[12px] bg-white border border-[#dce4ef] shadow-lg p-2 space-y-1">
              {(
                [
                  { id: "approved" as const, label: t("Approved", "معتمد") },
                  {
                    id: "in_progress" as const,
                    label: t("In progress", "قيد التنفيذ"),
                  },
                  { id: "completed" as const, label: t("Completed", "مكتمل") },
                ]
              ).map((st) => (
                <label
                  key={st.id}
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[8px] hover:bg-slate-50 cursor-pointer text-[12.5px] font-semibold text-[#182436]"
                >
                  <input
                    type="checkbox"
                    checked={statusFilters.includes(st.id)}
                    onChange={() => toggleStatus(st.id)}
                    className="rounded border-slate-300 text-[#0062e6] focus:ring-[#0062e6]"
                  />
                  <span>{st.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Currency Filter Chip */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenMenu(openMenu === "currency" ? null : "currency")
            }
            className="h-[36px] px-3.5 rounded-[10px] bg-[#e7f0fe] border border-[#0062e6] text-[#0050c4] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>✓</span>
            <span>
              {t("Currency", "العملة")}: {activeCurrency}
            </span>
          </button>
          {openMenu === "currency" && (
            <div className="absolute start-0 top-10 z-30 w-36 rounded-[12px] bg-white border border-[#dce4ef] shadow-lg p-1.5 space-y-0.5">
              {availableCurrencies.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => {
                    setSelectedCurrency(cur);
                    setOpenMenu(null);
                    setPage(1);
                  }}
                  className={`w-full text-start px-3 py-1.5 rounded-[8px] text-[12.5px] font-bold cursor-pointer ${
                    activeCurrency === cur
                      ? "bg-[#e7f0fe] text-[#0050c4]"
                      : "text-[#182436] hover:bg-slate-50"
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Reset filters */}
        <button
          type="button"
          onClick={resetFilters}
          className="px-2.5 py-1.5 text-[12.5px] font-bold text-[#0050c4] hover:underline cursor-pointer"
        >
          {t("Reset filters", "إعادة تعيين الفلاتر")}
        </button>
      </div>

      {/* Info Notice Banner */}
      <div className="rounded-[12px] border border-white/95 bg-white/75 backdrop-blur-[8px] px-4 py-3 flex items-start sm:items-center gap-2.5 text-[12.5px] text-[#182436] shadow-[0_2px_10px_rgba(10,31,61,0.04)]">
        <span className="w-4 h-4 rounded-full border border-[#0062e6] text-[#0062e6] flex items-center justify-center text-[10px] font-extrabold shrink-0 mt-0.5 sm:mt-0">
          i
        </span>
        <p className="leading-snug">
          {t(
            `Totals use only the filtered orders and only ${activeCurrency}. Orders in other currencies are shown separately; no conversion is applied. Gross profit = client selling price – provider buy rate (other operating costs are not included).`,
            `تعتمد الإجماليات على الطلبات المفلترة وبعملة ${activeCurrency} فقط. تُعرض الطلبات بالعملات الأخرى بشكل منفصل دون تحويل عملة. إجمالي الربح = سعر بيع العميل − سعر شراء المزود (لا يشمل التكاليف التشغيلية الأخرى).`
          )}
        </p>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div
          className="rounded-[14px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.06)] backdrop-blur-[10px] p-5 flex flex-col justify-between min-h-[126px]"
          style={GLASS_CARD_STYLE}
        >
          <div className="text-[10.5px] font-bold uppercase tracking-[0.07em] text-[#4e5e75]">
            {t("TOTAL REVENUE", "إجمالي الإيرادات")}
          </div>
          <div className="text-[24px] xl:text-[26px] font-extrabold text-[#061426] tracking-tight leading-tight my-1.5">
            {formatMoney(activeCurrency, kpis.revenue)}
          </div>
          <div className="text-[11.5px] text-[#4e5e75]">
            {t("Client selling prices", "أسعار البيع للعملاء")}
          </div>
        </div>

        <div
          className="rounded-[14px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.06)] backdrop-blur-[10px] p-5 flex flex-col justify-between min-h-[126px]"
          style={GLASS_CARD_STYLE}
        >
          <div className="text-[10.5px] font-bold uppercase tracking-[0.07em] text-[#4e5e75]">
            {t("TOTAL PROVIDER COSTS", "إجمالي تكاليف المزودين")}
          </div>
          <div className="text-[24px] xl:text-[26px] font-extrabold text-[#061426] tracking-tight leading-tight my-1.5">
            {formatMoney(activeCurrency, kpis.costs)}
          </div>
          <div className="text-[11.5px] text-[#4e5e75]">
            {t("Selected provider buy rates", "أسعار شراء المزودين المختارين")}
          </div>
        </div>

        <div
          className="rounded-[14px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.06)] backdrop-blur-[10px] p-5 flex flex-col justify-between min-h-[126px]"
          style={GLASS_CARD_STYLE}
        >
          <div className="text-[10.5px] font-bold uppercase tracking-[0.07em] text-[#4e5e75]">
            {t("GROSS PROFIT", "إجمالي الربح")}
          </div>
          <div className="text-[24px] xl:text-[26px] font-extrabold text-[#061426] tracking-tight leading-tight my-1.5">
            {formatMoney(activeCurrency, kpis.profit)}
          </div>
          <div className="text-[11.5px] text-[#4e5e75]">
            {t("Revenue − provider costs", "الإيرادات − تكاليف المزودين")}
          </div>
        </div>

        <div
          className="rounded-[14px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.06)] backdrop-blur-[10px] p-5 flex flex-col justify-between min-h-[126px]"
          style={GLASS_CARD_STYLE}
        >
          <div className="text-[10.5px] font-bold uppercase tracking-[0.07em] text-[#4e5e75]">
            {t("GROSS MARGIN", "هامش الربح")}
          </div>
          <div className="text-[24px] xl:text-[26px] font-extrabold text-[#061426] tracking-tight leading-tight my-1.5">
            {kpis.marginPct.toFixed(1)}%
          </div>
          <div className="text-[11.5px] text-[#4e5e75]">
            {t("Gross profit ÷ revenue", "إجمالي الربح ÷ الإيرادات")}
          </div>
        </div>

        <div
          className="rounded-[14px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.06)] backdrop-blur-[10px] p-5 flex flex-col justify-between min-h-[126px]"
          style={GLASS_CARD_STYLE}
        >
          <div className="text-[10.5px] font-bold uppercase tracking-[0.07em] text-[#4e5e75]">
            {t("TOTAL ORDERS", "إجمالي الطلبات")}
          </div>
          <div className="text-[24px] xl:text-[26px] font-extrabold text-[#061426] tracking-tight leading-tight my-1.5">
            {kpis.totalOrders}
          </div>
          <div className="text-[11.5px] text-[#4e5e75]">
            {t("Approved, in progress or completed", "معتمد أو قيد التنفيذ أو مكتمل")}
          </div>
        </div>
      </div>

      {/* Other Currencies Separate Strip(s) */}
      {otherCurrencySummaries.map((other) => (
        <button
          key={other.currency}
          type="button"
          onClick={() => {
            setSelectedCurrency(other.currency);
            setPage(1);
          }}
          className="w-full text-start rounded-[12px] border border-white/95 bg-white/80 hover:bg-white transition-colors px-4 py-3 flex flex-wrap items-center gap-3 shadow-[0_2px_10px_rgba(10,31,61,0.04)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e8edf4] text-[#46566a] text-[10.5px] font-bold tracking-[0.07em] uppercase">
            <span className="w-1.5 h-1.5 bg-[#46566a] shrink-0" />
            {other.currency} · {t("SEPARATE", "منفصل")}
          </span>
          <span className="text-[12.5px] font-semibold text-[#182436]">
            {other.count} {t("orders", "طلبات")} ·{" "}
            {t("Revenue", "الإيرادات")} {formatMoney(other.currency, other.revenue)}{" "}
            · {t("Provider costs", "تكاليف المزودين")}{" "}
            {formatMoney(other.currency, other.costs)} ·{" "}
            {t("Gross profit", "إجمالي الربح")}{" "}
            {formatMoney(other.currency, other.profit)} ·{" "}
            {t("Margin", "الهامش")} {other.marginPct.toFixed(1)}%
          </span>
        </button>
      ))}

      {/* Financial Performance Over Time Grouped Bar Chart */}
      <div
        className="rounded-[14px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] backdrop-blur-[10px] p-6 space-y-5"
        style={GLASS_CARD_STYLE}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold text-[#061426]">
              {t("Financial performance over time", "الأداء المالي عبر الزمن")}
            </h2>
            <p className="text-[12px] text-[#4e5e75] mt-0.5">
              {activeCurrency} · {t("monthly", "شهري")}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] font-medium text-[#182436]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#2563eb]" />
              {t("Revenue", "الإيرادات")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#94a3b8]" />
              {t("Provider costs", "تكاليف المزودين")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#16a34a]" />
              {t("Gross profit", "إجمالي الربح")}
            </span>
          </div>
        </div>

        {/* Chart Area */}
        <div className="relative h-[220px] flex flex-col justify-between pt-2">
          {/* Y-axis gridlines */}
          {yTicks.map((tick, idx) => (
            <div key={idx} className="flex items-center gap-3 w-full">
              <span className="w-10 text-end text-[11px] font-medium text-[#64748b] tabular-nums">
                {tick}
              </span>
              <div className="flex-1 border-b border-[#e3e9f1]/90" />
            </div>
          ))}

          {/* Bars Overlay */}
          <div className="absolute inset-x-0 top-2 bottom-2 ps-14 pe-2 flex items-end justify-around gap-3 pointer-events-none">
            {monthlySeries.map((bucket) => {
              const revPct = Math.min(100, (bucket.revenue / chartMax) * 100);
              const costPct = Math.min(100, (bucket.costs / chartMax) * 100);
              const profPct = Math.min(100, (bucket.profit / chartMax) * 100);
              return (
                <div
                  key={bucket.key}
                  className="flex-1 h-full flex items-end justify-center gap-1.5 pointer-events-auto group"
                  title={`${bucket.label}: ${t("Revenue", "الإيرادات")} ${formatMoney(activeCurrency, bucket.revenue)} | ${t("Costs", "التكاليف")} ${formatMoney(activeCurrency, bucket.costs)} | ${t("Profit", "الربح")} ${formatMoney(activeCurrency, bucket.profit)}`}
                >
                  <div
                    className="w-5 sm:w-8 rounded-t-[6px] bg-[#2563eb] transition-all group-hover:opacity-90"
                    style={{
                      height: `${bucket.revenue > 0 ? Math.max(4, revPct) : 1}%`,
                    }}
                  />
                  <div
                    className="w-5 sm:w-8 rounded-t-[6px] bg-[#94a3b8] transition-all group-hover:opacity-90"
                    style={{
                      height: `${bucket.costs > 0 ? Math.max(4, costPct) : 1}%`,
                    }}
                  />
                  <div
                    className="w-5 sm:w-8 rounded-t-[6px] bg-[#16a34a] transition-all group-hover:opacity-90"
                    style={{
                      height: `${bucket.profit > 0 ? Math.max(3, profPct) : 1}%`,
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* X-axis month labels */}
        <div className="ps-14 pe-2 flex items-center justify-around text-[12px] font-medium text-[#4e5e75]">
          {monthlySeries.map((bucket) => (
            <span key={bucket.key} className="flex-1 text-center">
              {bucket.label}
            </span>
          ))}
        </div>
      </div>

      {/* Order Profitability Table Card */}
      <div
        className="rounded-[14px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.08)] backdrop-blur-[10px] p-6 space-y-4"
        style={GLASS_CARD_STYLE}
      >
        {/* Table Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold text-[#061426]">
              {t("Order profitability", "ربحية الطلبات")} · {tableRows.length}{" "}
              {t("orders", "طلبات")}
            </h2>
            <p className="text-[12.5px] text-[#4e5e75] mt-0.5">
              {t(
                "Sorted by gross profit. Open an order to see its breakdown.",
                "مرتبة حسب إجمالي الربح. افتح أي طلب لعرض تفصيله المالي."
              )}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <svg
                className="w-3.5 h-3.5 text-[#64748b] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z"
                />
              </svg>
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => {
                  setTableSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t("Search order reference", "ابحث برقم الطلب")}
                className="h-[38px] w-48 sm:w-56 ps-8 pe-3 rounded-[8px] bg-white border border-[#dce4ef] text-[12.5px] text-[#061426] placeholder:text-[#64748b] focus:outline-none focus:border-[#0062e6]"
              />
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-[38px] px-4 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13px] font-bold text-[#061426] hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {t("Export CSV", "تصدير CSV")}
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-start text-[13px]">
            <thead>
              <tr className="border-b border-[#e3e9f1] text-[12px] font-semibold text-[#182436]">
                <th className="py-3 px-3 text-start">
                  {t("Order", "الطلب")}
                </th>
                <th className="py-3 px-3 text-start">
                  {t("Client", "العميل")}
                </th>
                <th className="py-3 px-3 text-start">
                  {t("Selected provider", "المزود المختار")}
                </th>
                <th className="py-3 px-3 text-end">
                  {t("Buy rate", "سعر الشراء")}
                </th>
                <th className="py-3 px-3 text-end">
                  {t("Client selling price", "سعر بيع العميل")}
                </th>
                <th className="py-3 px-3 text-end">
                  {t("Markup", "هامش الربح")}
                </th>
                <th className="py-3 px-3 text-end">
                  <button
                    type="button"
                    onClick={() =>
                      setProfitSortDir((d) => (d === "desc" ? "asc" : "desc"))
                    }
                    className="inline-flex items-center gap-1 font-semibold text-[#182436] hover:text-[#0050c4] cursor-pointer"
                  >
                    <span>{t("Gross profit", "إجمالي الربح")}</span>
                    <span className="text-[10px]">
                      {profitSortDir === "desc" ? "▼" : "▲"}
                    </span>
                  </button>
                </th>
                <th className="py-3 px-3 text-end">
                  {t("Margin", "النسبة")}
                </th>
                <th className="py-3 px-3 text-start">
                  {t("Status", "الحالة")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f7]">
              {pagedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-10 text-center text-[#64748b] text-[13px]"
                  >
                    {t(
                      "No awarded orders match the selected filters.",
                      "لا توجد طلبات معتمدة تطابق الفلاتر المحددة."
                    )}
                  </td>
                </tr>
              ) : (
                pagedRows.map((row) => (
                  <tr
                    key={row.rfq.id}
                    onClick={() => onSelectOrder(row.rfq.id)}
                    className="hover:bg-[#f5f9ff]/80 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-3 font-mono text-[12.5px] font-semibold text-[#0050c4]">
                      {row.orderRef}
                    </td>
                    <td className="py-3.5 px-3 font-medium text-[#061426]">
                      {row.client}
                    </td>
                    <td className="py-3.5 px-3 font-medium text-[#061426]">
                      {row.provider}
                    </td>
                    <td className="py-3.5 px-3 text-end font-mono text-[#061426]">
                      {formatMoney(row.currency, row.buyRate)}
                    </td>
                    <td className="py-3.5 px-3 text-end font-mono text-[#061426]">
                      {formatMoney(row.currency, row.sellingPrice)}
                    </td>
                    <td className="py-3.5 px-3 text-end font-mono text-[#061426]">
                      {row.markupLabel}
                    </td>
                    <td className="py-3.5 px-3 text-end font-mono font-semibold text-[#061426]">
                      {formatMoney(row.currency, row.grossProfit)}
                    </td>
                    <td className="py-3.5 px-3 text-end font-mono text-[#061426]">
                      {row.marginPct.toFixed(1)}%
                    </td>
                    <td className="py-3.5 px-3">
                      {renderStatusBadge(row.statusKey)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {tableRows.length > 0 && (
              <tfoot>
                <tr className="bg-[#f1f5fa] border-t border-[#dce4ef] font-bold text-[#061426]">
                  <td colSpan={3} className="py-3.5 px-3 text-[12.5px]">
                    {t("Totals", "الإجماليات")} · {kpis.totalOrders}{" "}
                    {activeCurrency} {t("orders (filtered)", "طلبات (مفلترة)")}
                  </td>
                  <td className="py-3.5 px-3 text-end font-mono">
                    {formatMoney(activeCurrency, kpis.costs)}
                  </td>
                  <td className="py-3.5 px-3 text-end font-mono">
                    {formatMoney(activeCurrency, kpis.revenue)}
                  </td>
                  <td className="py-3.5 px-3 text-end font-mono">—</td>
                  <td className="py-3.5 px-3 text-end font-mono">
                    {formatMoney(activeCurrency, kpis.profit)}
                  </td>
                  <td className="py-3.5 px-3 text-end font-mono">
                    {kpis.marginPct.toFixed(1)}%
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="flex items-center justify-between text-[12px] text-[#4e5e75] pt-1">
          <span>
            {tableRows.length === 0
              ? t("Showing 0 orders", "عرض 0 طلبات")
              : t(
                  `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(
                    safePage * pageSize,
                    tableRows.length
                  )} of ${tableRows.length}`,
                  `عرض ${(safePage - 1) * pageSize + 1}–${Math.min(
                    safePage * pageSize,
                    tableRows.length
                  )} من ${tableRows.length}`
                )}
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-[6px] border border-[#dce4ef] bg-white text-[#061426] font-semibold disabled:opacity-40 cursor-pointer"
              >
                {t("Previous", "السابق")}
              </button>
              <span className="font-mono font-semibold">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded-[6px] border border-[#dce4ef] bg-white text-[#061426] font-semibold disabled:opacity-40 cursor-pointer"
              >
                {t("Next", "التالي")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
