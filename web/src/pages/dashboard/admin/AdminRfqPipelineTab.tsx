import React, { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { RfqRecord, LifecycleStage, ShipmentMode } from "../../../types/domain";
import { ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { formatAdminStageReference } from "./AdminCommandCenterTab";
import { IconSearch } from "../../../components/ui/Icons";
import { PaginationBar } from "../../../components/ui/PaginationBar";
import { usePagination } from "../../../hooks/usePagination";

interface AdminRfqPipelineTabProps {
  rfqs: RfqRecord[];
  providers: ProviderProfile[];
  loading?: boolean;
  isOperationsView?: boolean;
  onOpenRfq: (rfq: RfqRecord) => void;
  onOpenCreateRfq: () => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

const STAGE_TABS: {
  key: "all" | LifecycleStage;
  labelEn: string;
  labelAr: string;
}[] = [
  { key: "all", labelEn: "All stages", labelAr: "كل المراحل" },
  { key: "request", labelEn: "Request", labelAr: "الطلبات" },
  { key: "rfq", labelEn: "RFQ", labelAr: "تسعير" },
  { key: "offer", labelEn: "Offer", labelAr: "العروض" },
  { key: "quotation", labelEn: "Quotation", labelAr: "عروض الأسعار" },
  { key: "in_progress", labelEn: "In Progress", labelAr: "قيد التنفيذ" },
  { key: "history", labelEn: "History", labelAr: "السجل" },
];

export function AdminRfqPipelineTab({
  rfqs,
  providers,
  loading = false,
  isOperationsView = false,
  onOpenRfq,
  onOpenCreateRfq,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
}: AdminRfqPipelineTabProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { lang, t } = useLanguage();

  const urlStage =
    (searchParams.get("stage") as "all" | LifecycleStage | null) || "all";
  const [selectedStage, setSelectedStage] = useState<"all" | LifecycleStage>(
    urlStage
  );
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
        if (q.providerCompany && !q.providerCompany.startsWith("Verified Spider"))
          set.add(q.providerCompany);
      });
    });
    return Array.from(set).sort();
  }, [providers, rfqs]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { all: rfqs.length };
    STAGE_TABS.slice(1).forEach((s) => {
      counts[s.key] = rfqs.filter((r) =>
        s.key === "in_progress"
          ? r.stage === "in_progress" || r.stage === "approved"
          : r.stage === s.key
      ).length;
    });
    return counts;
  }, [rfqs]);

  const filteredRfqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();
    return rfqs.filter((r) => {
      if (selectedStage !== "all") {
        if (selectedStage === "in_progress") {
          if (r.stage !== "in_progress" && r.stage !== "approved") return false;
        } else if (r.stage !== selectedStage) {
          return false;
        }
      }
      if (clientFilter !== "all" && r.clientCompany !== clientFilter)
        return false;
      if (modeFilter !== "all" && r.mode !== modeFilter) return false;
      if (providerFilter !== "all") {
        const hasProvider = (r.quotes || []).some(
          (qt) => qt.providerCompany === providerFilter
        );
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
          formatAdminStageReference(r),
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
  }, [
    rfqs,
    selectedStage,
    clientFilter,
    providerFilter,
    modeFilter,
    timeFilter,
    searchQuery,
  ]);

  const pagination = usePagination(filteredRfqs, {
    initialPageSize: 15,
    resetKey: `${selectedStage}|${clientFilter}|${providerFilter}|${modeFilter}|${timeFilter}|${searchQuery}`,
  });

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
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e8f0fe] text-[#1d4ed8]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#2563eb]" />
          {s === "draft"
            ? t("CLIENT DRAFT", "مسودة العميل")
            : t("SUBMITTED", "مقدم")}
        </span>
      );
    }
    if (s === "clarification_required") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#d97706]" />
          {t("CLIENT CLARIFICATION", "توضيح العميل")}
        </span>
      );
    }
    if (s === "admin_review" || s === "matching_exception") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fde8e8] text-[#b91c1c]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#dc2626]" />
          {t("MANUAL SOURCING", "توجيه يدوي")}
        </span>
      );
    }
    if (s === "dispatched" || s === "collecting_quotes" || s === "matching") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ede9fe] text-[#5b21b6]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#7c3aed]" />
          {t("AWAITING QUOTES", "بانتظار العروض")}
        </span>
      );
    }
    if (s === "commercial_review" || s === "quotes_received") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#f3ece7] text-[#7c5338]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#9a6b4c]" />
          {s === "commercial_review"
            ? t("COMMERCIAL REVIEW", "مراجعة تجارية")
            : t("QUOTES RECEIVED", "تم استلام العروض")}
        </span>
      );
    }
    if (s === "offers_sent" || s === "client_declined_all") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#d97706]" />
          {s === "client_declined_all"
            ? t("ALL DECLINED", "مرفوض بالكامل")
            : t("OFFERS SENT", "تم إرسال العروض")}
        </span>
      );
    }
    if (s === "selected" || s === "awarded") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#dcfce7] text-[#15803d]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#16a34a]" />
          {t("IN EXECUTION", "قيد التنفيذ")}
        </span>
      );
    }
    if (s === "completed" || s === "cancelled" || s === "expired") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e2e8f0] text-[#334155]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#64748b]" />
          {s === "cancelled"
            ? t("CANCELLED", "ملغي")
            : s === "expired"
            ? t("EXPIRED", "منتهي")
            : t("COMPLETED", "مكتمل")}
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

  const formatMode = (mode: ShipmentMode) => {
    if (mode === "air") return t("Air", "جوي");
    if (mode === "road") return t("Road", "بري");
    return t("Sea", "بحري");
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
    <div className="w-full">
      {/* Dark Sub-Header Breadcrumb Bar (Figma 1410:20873) */}
      <AdminSubHeaderBar
        breadcrumbs={[
          {
            label: isOperationsView
              ? t("Operations", "العمليات")
              : t("Admin", "الإدارة"),
            onClick: () => setSearchParams({ tab: "dashboard" }),
          },
          { label: t("RFQ pipeline", "مسار الطلبات") },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight leading-tight">
              {selectedStage === "history"
                ? t("History archive", "أرشيف السجل")
                : t("Operational pipeline", "المسار التشغيلي")}
            </h1>
            <p className="text-[13px] text-[#64748b] mt-1">
              {t(
                `${filteredRfqs.length} matching records.`,
                `${filteredRfqs.length} سجل مطابق.`
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCreateRfq}
            className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold shadow-2xs transition-colors cursor-pointer"
          >
            {t("Create RFQ", "إنشاء طلب")}
          </button>
        </div>

        {/* Stage Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {STAGE_TABS.map((tab) => {
            const isActive = selectedStage === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleStageChange(tab.key)}
                className={`px-3.5 py-2 rounded-[9px] text-[12.5px] font-bold whitespace-nowrap flex items-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? "bg-white text-[#061426] shadow-2xs border border-[#dbe3ef]"
                    : "text-[#334155] hover:text-[#061426] hover:bg-white/60"
                }`}
              >
                <span>{lang === "ar" ? tab.labelAr : tab.labelEn}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold leading-none ${
                    isActive
                      ? "bg-[#e6f0ff] text-[#0062e6]"
                      : "bg-[#e2e8f0]/80 text-[#475569]"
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
          <div className="relative flex-1 min-w-[240px] max-w-[330px]">
            <IconSearch className="w-4 h-4 text-[#64748b] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                "Search by RFQ, route, or cargo...",
                "ابحث برقم الطلب، المسار، أو البضاعة..."
              )}
              className="w-full h-[38px] ps-9 pe-3 rounded-[9px] bg-white border border-[#dbe3ef] text-[12.5px] text-[#061426] placeholder-[#94a3b8] shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0062e6]"
            />
          </div>

          <select
            value={timeFilter}
            onChange={(e) =>
              setTimeFilter(e.target.value as "all" | "7d" | "30d")
            }
            className="h-[38px] px-3.5 rounded-[9px] bg-white border border-[#dbe3ef] text-[12.5px] font-semibold text-[#061426] shadow-2xs focus:outline-none cursor-pointer"
          >
            <option value="all">{t("Time", "الوقت")}</option>
            <option value="7d">{t("Last 7 days", "آخر 7 أيام")}</option>
            <option value="30d">{t("Last 30 days", "آخر 30 يوم")}</option>
          </select>

          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="h-[38px] px-3.5 rounded-[9px] bg-white border border-[#dbe3ef] text-[12.5px] font-semibold text-[#061426] shadow-2xs focus:outline-none max-w-[190px] cursor-pointer"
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
            className="h-[38px] px-3.5 rounded-[9px] bg-white border border-[#dbe3ef] text-[12.5px] font-semibold text-[#061426] shadow-2xs focus:outline-none max-w-[190px] cursor-pointer"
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
            className={`h-[38px] px-3.5 rounded-[9px] border text-[12.5px] font-semibold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer ${
              showMoreFilters || modeFilter !== "all"
                ? "bg-[#eef5ff] border-[#93c5fd] text-[#0062e6]"
                : "bg-white border-[#dbe3ef] text-[#061426]"
            }`}
          >
            <span>{t("More filters", "فلاتر إضافية")}</span>
            <span className="text-[10px]">⌄</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="h-[38px] px-3 rounded-[9px] text-[12px] font-bold text-[#dc2626] hover:bg-[#fef2f2] cursor-pointer"
            >
              {t("Clear filters", "مسح الفلاتر")}
            </button>
          )}
        </div>

        {showMoreFilters && (
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-[12px] bg-white/85 border border-[#dbe3ef]">
            <span className="text-[11px] font-bold text-[#64748b] uppercase me-2">
              {t("Mode:", "الوسيلة:")}
            </span>
            {(["all", "sea", "air", "road"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModeFilter(m)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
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

        {/* Pipeline Table / Loading / Empty State */}
        <div className="rounded-[16px] bg-white/90 backdrop-blur-md border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-14 rounded-xl bg-[#eef3f9]" />
              ))}
            </div>
          ) : filteredRfqs.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-3">
              <p className="text-[15px] font-extrabold text-[#061426]">
                {t("No matching records found", "لا توجد سجلات مطابقة")}
              </p>
              <p className="text-[12.5px] text-[#64748b]">
                {t(
                  "No RFQs match the current stage or filter combination.",
                  "لا توجد طلبات تطابق المرحلة أو الفلاتر الحالية."
                )}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-4 py-2 rounded-[8px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
                >
                  {t("Clear filters", "مسح الفلاتر")}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="border-b border-[#e9eef5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/60">
                    <th className="py-3.5 px-6 text-start">
                      {t("Reference", "المرجع")}
                    </th>
                    <th className="py-3.5 px-4 text-start">
                      {t("Route", "المسار")}
                    </th>
                    <th className="py-3.5 px-4 text-start">
                      {t("Cargo", "البضاعة")}
                    </th>
                    <th className="py-3.5 px-4 text-start">
                      {t("Mode", "الوسيلة")}
                    </th>
                    <th className="py-3.5 px-4 text-start">
                      {t("Status", "الحالة")}
                    </th>
                    <th className="py-3.5 px-6 text-end"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef2f7] text-[12.5px]">
                  {pagination.pageItems.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => onOpenRfq(r)}
                      className="hover:bg-[#f8fafc]/90 transition-colors cursor-pointer"
                    >
                      <td className="py-4 px-6">
                        <div className="font-mono font-bold text-[#1d5bbf]">
                          {formatAdminStageReference(r)}
                        </div>
                        <div className="text-[11px] text-[#64748b] mt-0.5 max-w-[170px] truncate">
                          {formatDate(r.createdAt)} · {r.clientCompany}
                        </div>
                      </td>
                      <td className="py-4 px-4 leading-snug">
                        <div className="text-[#061426]">
                          <span className="text-[#64748b] text-[11.5px]">
                            {t("From", "من")}{" "}
                          </span>
                          <span className="font-semibold">{r.origin}</span>
                        </div>
                        <div className="text-[#061426] mt-0.5">
                          <span className="text-[#64748b] text-[11.5px]">
                            {t("To", "إلى")}{" "}
                          </span>
                          <span className="font-semibold">{r.destination}</span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-[#061426] font-medium max-w-[220px] truncate">
                        {r.cargo || "—"}
                      </td>
                      <td className="py-4 px-4 text-[#334155] font-medium">
                        {formatMode(r.mode)}
                      </td>
                      <td className="py-4 px-4">{renderStatusPill(r)}</td>
                      <td className="py-4 px-6 text-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenRfq(r);
                          }}
                          className="text-[12.5px] font-bold text-[#0062e6] hover:underline cursor-pointer"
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
          <div className="px-6 pb-4">
            <PaginationBar
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              pageSize={pagination.pageSize}
              startIndex={pagination.startIndex}
              endIndex={pagination.endIndex}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              pageSizeOptions={[10, 15, 25, 50]}
              itemLabelEn="RFQs"
              itemLabelAr="طلب"
              hasMore={hasMore}
              loadingMore={loadingMore}
              onLoadMore={onLoadMore}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
