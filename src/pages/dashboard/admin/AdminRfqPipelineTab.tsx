import React, { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { RfqRecord, LifecycleStage, ShipmentMode } from "../../../types/domain";
import { ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { IconSearch } from "../../../components/ui/Icons";

interface AdminRfqPipelineTabProps {
  rfqs: RfqRecord[];
  providers: ProviderProfile[];
  onOpenRfq: (rfq: RfqRecord) => void;
  onOpenCreateRfq: () => void;
}

const STAGE_TABS: { key: "all" | LifecycleStage; labelEn: string; labelAr: string }[] = [
  { key: "all", labelEn: "All stages", labelAr: "كل المراحل" },
  { key: "request", labelEn: "Request", labelAr: "الطلبات" },
  { key: "rfq", labelEn: "RFQ", labelAr: "تسعير" },
  { key: "offer", labelEn: "Offer", labelAr: "العروض" },
  { key: "quotation", labelEn: "Quotation", labelAr: "عروض الأسعار" },
  { key: "approved", labelEn: "Approved", labelAr: "معتمد" },
  { key: "in_progress", labelEn: "In Progress", labelAr: "قيد التنفيذ" },
  { key: "history", labelEn: "History", labelAr: "السجل" },
];

export function AdminRfqPipelineTab({
  rfqs,
  providers,
  onOpenRfq,
  onOpenCreateRfq,
}: AdminRfqPipelineTabProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { lang, t } = useLanguage();

  const urlStage = (searchParams.get("stage") as "all" | LifecycleStage | null) || "all";
  const [selectedStage, setSelectedStage] = useState<"all" | LifecycleStage>(urlStage);
  const [searchQuery, setSearchQuery] = useState("");
  const [timeFilter, setTimeFilter] = useState<"all" | "7d" | "30d">("all");
  const [clientFilter, setClientFilter] = useState<string>("all");
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [modeFilter, setModeFilter] = useState<"all" | ShipmentMode>("all");
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  useEffect(() => {
    setSelectedStage(urlStage);
  }, [urlStage]);

  const handleStageChange = (stage: "all" | LifecycleStage) => {
    setSelectedStage(stage);
    if (stage === "all") {
      setSearchParams({ tab: "requests" });
    } else {
      setSearchParams({ tab: "requests", stage });
    }
  };

  const clientOptions = useMemo(() => {
    const set = new Set<string>();
    rfqs.forEach((r) => {
      if (r.clientCompany) set.add(r.clientCompany);
    });
    return Array.from(set).sort();
  }, [rfqs]);

  const providerOptions = useMemo(() => {
    const set = new Set<string>();
    providers.forEach((p) => {
      if (p.company) set.add(p.company);
    });
    rfqs.forEach((r) => {
      (r.quotes || []).forEach((q) => {
        if (q.providerCompany) set.add(q.providerCompany);
      });
    });
    return Array.from(set).sort();
  }, [providers, rfqs]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { all: rfqs.length };
    STAGE_TABS.slice(1).forEach((s) => {
      counts[s.key] = rfqs.filter((r) => r.stage === s.key).length;
    });
    return counts;
  }, [rfqs]);

  const filteredRfqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();
    return rfqs.filter((r) => {
      if (selectedStage !== "all" && r.stage !== selectedStage) return false;
      if (clientFilter !== "all" && r.clientCompany !== clientFilter) return false;
      if (modeFilter !== "all" && r.mode !== modeFilter) return false;
      if (providerFilter !== "all") {
        const hasProvider = (r.quotes || []).some((qt) => qt.providerCompany === providerFilter);
        if (!hasProvider) return false;
      }
      if (timeFilter !== "all") {
        const ts = new Date(r.createdAt).getTime();
        const maxAge = timeFilter === "7d" ? 7 * 86400000 : 30 * 86400000;
        if (!Number.isNaN(ts) && now - ts > maxAge) return false;
      }
      if (q) {
        const hay = [
          r.id,
          r.clientCompany,
          r.origin,
          r.destination,
          r.cargo,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rfqs, selectedStage, clientFilter, providerFilter, modeFilter, timeFilter, searchQuery]);

  const hasActiveFilters =
    selectedStage !== "all" ||
    searchQuery.trim() !== "" ||
    timeFilter !== "all" ||
    clientFilter !== "all" ||
    providerFilter !== "all" ||
    modeFilter !== "all";

  const clearAllFilters = () => {
    setSearchQuery("");
    setTimeFilter("all");
    setClientFilter("all");
    setProviderFilter("all");
    setModeFilter("all");
    handleStageChange("all");
  };

  const renderStatusPill = (r: RfqRecord) => {
    const s = r.status;
    if (s === "submitted" || s === "draft") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#eff6ff] text-[#1d4ed8]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#3b82f6]" />
          {s === "draft" ? t("CLIENT DRAFT", "مسودة العميل") : t("SUBMITTED", "مقدم")}
        </span>
      );
    }
    if (s === "clarification_required") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#b45309]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
          {t("CLIENT CLARIFICATION", "توضيح العميل")}
        </span>
      );
    }
    if (s === "admin_review" || s === "matching_exception") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fee2e2] text-[#b91c1c]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#ef4444]" />
          {t("MANUAL SOURCING", "توجيه يدوي")}
        </span>
      );
    }
    if (s === "dispatched" || s === "collecting_quotes" || s === "matching") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ede9fe] text-[#6d28d9]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#8b5cf6]" />
          {t("AWAITING QUOTES", "بانتظار العروض")}
        </span>
      );
    }
    if (s === "commercial_review" || s === "quotes_received") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#f3e8ff] text-[#7e22ce]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#a855f7]" />
          {s === "commercial_review"
            ? t("COMMERCIAL REVIEW", "مراجعة تجارية")
            : t("QUOTES RECEIVED", "تم استلام العروض")}
        </span>
      );
    }
    if (s === "offers_sent") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef9c3] text-[#a16207]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#eab308]" />
          {t("OFFERS SENT", "تم إرسال العروض")}
        </span>
      );
    }
    if (s === "completed") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e2e8f0] text-[#334155]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#64748b]" />
          {t("COMPLETED", "مكتمل")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#dcfce7] text-[#15803d]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]" />
        {t("IN EXECUTION", "قيد التنفيذ")}
      </span>
    );
  };

  const formatMode = (mode: ShipmentMode) => {
    if (mode === "sea") return t("Sea", "بحري");
    if (mode === "air") return t("Air", "جوي");
    if (mode === "road") return t("Road", "بري");
    return t("Multimodal", "متعدد الوسائط");
  };

  const formatDate = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
        <span>{t("Admin", "الإدارة")}</span>
        <span>›</span>
        <span className="font-semibold text-[#061426]">{t("RFQ pipeline", "مسار الطلبات")}</span>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#061426] tracking-tight">
            {t("Operational pipeline", "المسار التشغيلي")}
          </h1>
          <p className="text-[13px] text-[#64748b] mt-0.5">
            {t(`${filteredRfqs.length} matching records.`, `${filteredRfqs.length} سجل مطابق.`)}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCreateRfq}
          className="h-10 px-5 rounded-[10px] bg-[#f5a623] hover:bg-[#e09416] text-[#061426] text-[13px] font-bold shadow-sm transition-colors cursor-pointer"
        >
          {t("Create RFQ", "إنشاء طلب")}
        </button>
      </div>

      {/* Stage Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {STAGE_TABS.map((tab) => {
          const isActive = selectedStage === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleStageChange(tab.key)}
              className={`px-3.5 py-2 rounded-[10px] text-[12px] font-semibold whitespace-nowrap flex items-center gap-2 transition-all cursor-pointer ${
                isActive
                  ? "bg-white text-[#061426] shadow-sm border border-[#cbd5e1]"
                  : "text-[#475569] hover:text-[#061426] hover:bg-white/60"
              }`}
            >
              <span>{lang === "ar" ? tab.labelAr : tab.labelEn}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                  isActive ? "bg-[#e0f2fe] text-[#0369a1]" : "bg-[#e2e8f0] text-[#475569]"
                }`}
              >
                {stageCounts[tab.key] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[240px] max-w-[340px]">
          <IconSearch className="w-4 h-4 text-[#64748b] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("Search by RFQ, route, or cargo...", "ابحث برقم الطلب، المسار، أو البضاعة...")}
            className="w-full h-9 ps-9 pe-3 rounded-[10px] bg-white border border-[#cbd5e1] text-[12px] text-[#061426] placeholder-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#0062e6]"
          />
        </div>

        <select
          value={timeFilter}
          onChange={(e) => setTimeFilter(e.target.value as "all" | "7d" | "30d")}
          className="h-9 px-3 rounded-[10px] bg-white border border-[#cbd5e1] text-[12px] font-medium text-[#061426] focus:outline-none"
        >
          <option value="all">{t("Time: All", "الوقت: الكل")}</option>
          <option value="7d">{t("Last 7 days", "آخر 7 أيام")}</option>
          <option value="30d">{t("Last 30 days", "آخر 30 يوم")}</option>
        </select>

        <select
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="h-9 px-3 rounded-[10px] bg-white border border-[#cbd5e1] text-[12px] font-medium text-[#061426] focus:outline-none max-w-[180px]"
        >
          <option value="all">{t("Client Company", "شركة العميل")}</option>
          {clientOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          className="h-9 px-3 rounded-[10px] bg-white border border-[#cbd5e1] text-[12px] font-medium text-[#061426] focus:outline-none max-w-[180px]"
        >
          <option value="all">{t("Service Provider", "مزود الخدمة")}</option>
          {providerOptions.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setShowMoreFilters((v) => !v)}
          className={`h-9 px-3 rounded-[10px] border text-[12px] font-medium transition-colors cursor-pointer ${
            showMoreFilters || modeFilter !== "all"
              ? "bg-[#eff6ff] border-[#93c5fd] text-[#0062e6]"
              : "bg-white border-[#cbd5e1] text-[#061426]"
          }`}
        >
          {t("More filters", "فلاتر إضافية")}
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="h-9 px-3 rounded-[10px] text-[12px] font-semibold text-[#dc2626] hover:bg-[#fef2f2] cursor-pointer"
          >
            {t("Clear", "مسح")}
          </button>
        )}
      </div>

      {showMoreFilters && (
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-[12px] bg-white/80 border border-[#e2e8f0]">
          <span className="text-[11px] font-bold text-[#64748b] uppercase me-2">
            {t("Mode:", "الوسيلة:")}
          </span>
          {(["all", "sea", "air", "road", "multimodal"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                modeFilter === m
                  ? "bg-[#061426] text-white"
                  : "bg-[#f1f5f9] text-[#475569] hover:text-[#061426]"
              }`}
            >
              {m === "all" ? t("All modes", "كل الوسائل") : formatMode(m)}
            </button>
          ))}
        </div>
      )}

      {/* Pipeline Table */}
      <div className="rounded-[16px] bg-white/90 backdrop-blur-md border border-white shadow-sm overflow-hidden">
        {filteredRfqs.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-[15px] font-bold text-[#061426]">
              {t("No matching RFQs found", "لا توجد طلبات مطابقة")}
            </p>
            <p className="text-[12px] text-[#64748b]">
              {t("Try adjusting your stage or search filters.", "جرب تعديل المرحلة أو فلاتر البحث.")}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-4 py-2 rounded-[10px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
              >
                {t("Reset filters", "إعادة ضبط الفلاتر")}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-[#e2e8f0] text-[11px] font-semibold text-[#64748b] bg-[#f8fafc]/70">
                  <th className="py-3 px-5 text-start">{t("Reference", "المرجع")}</th>
                  <th className="py-3 px-4 text-start">{t("Route", "المسار")}</th>
                  <th className="py-3 px-4 text-start">{t("Cargo", "البضاعة")}</th>
                  <th className="py-3 px-4 text-start">{t("Mode", "الوسيلة")}</th>
                  <th className="py-3 px-4 text-start">{t("Status", "الحالة")}</th>
                  <th className="py-3 px-5 text-end"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[12px]">
                {filteredRfqs.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => onOpenRfq(r)}
                    className="hover:bg-[#f8fafc] transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-5">
                      <div className="font-bold text-[#0062e6]">{r.id}</div>
                      <div className="text-[11px] text-[#64748b] mt-0.5">
                        {formatDate(r.createdAt)} · {r.clientCompany}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-[#061426]">
                        <span className="text-[#64748b]">{t("From", "من")} </span>
                        <span className="font-medium">{r.origin}</span>
                      </div>
                      <div className="text-[#061426] mt-0.5">
                        <span className="text-[#64748b]">{t("To", "إلى")} </span>
                        <span className="font-medium">{r.destination}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#061426] font-medium max-w-[200px] truncate">
                      {r.cargo || "—"}
                    </td>
                    <td className="py-3.5 px-4 text-[#334155] font-medium">
                      {formatMode(r.mode)}
                    </td>
                    <td className="py-3.5 px-4">{renderStatusPill(r)}</td>
                    <td className="py-3.5 px-5 text-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenRfq(r);
                        }}
                        className="text-[12px] font-bold text-[#0062e6] hover:underline cursor-pointer"
                      >
                        {t("Open", "فتح")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
