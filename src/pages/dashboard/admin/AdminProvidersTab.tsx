import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RfqRecord, UserStatus } from "../../../types/domain";
import { ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { VerificationDocumentsCard } from "./VerificationDocumentsCard";
import { PaginationBar } from "../../../components/ui/PaginationBar";
import { usePagination } from "../../../hooks/usePagination";

interface AdminProvidersTabProps {
  providers: ProviderProfile[];
  rfqs: RfqRecord[];
  onUpdateStatus: (providerId: string, status: UserStatus) => Promise<void>;
  onReviewCapabilityChange: (
    providerId: string,
    decision: "approve" | "reject"
  ) => Promise<void>;
  onUpdateGeographicLimits: (
    providerId: string,
    limitedCountries: string[]
  ) => Promise<void>;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

const CLASSIFICATION_FILTERS = [
  { key: "all", labelEn: "All classifications", labelAr: "كل التصنيفات" },
  { key: "freight_forwarder", labelEn: "Freight Forwarder", labelAr: "وكيل شحن" },
  { key: "carrier", labelEn: "Carrier", labelAr: "ناقل" },
  { key: "agent", labelEn: "Booking Agent", labelAr: "وكيل حجز" },
  { key: "nvocc", labelEn: "NVOCC", labelAr: "NVOCC" },
  { key: "consolidator", labelEn: "Consolidator", labelAr: "مُجمّع شحن" },
];

export function AdminProvidersTab({
  providers,
  rfqs,
  onUpdateStatus,
  onReviewCapabilityChange,
  onUpdateGeographicLimits,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
}: AdminProvidersTabProps) {
  const [, setSearchParams] = useSearchParams();
  const { lang, t } = useLanguage();
  const [classFilter, setClassFilter] = useState<string>("all");
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    null
  );
  const [editingLimits, setEditingLimits] = useState(false);
  const [draftLimits, setDraftLimits] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const selectedProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId) || null,
    [providers, selectedProviderId]
  );

  const filteredProviders = useMemo(() => {
    if (classFilter === "all") return providers;
    return providers.filter((p) => p.classification === classFilter);
  }, [providers, classFilter]);

  const pagination = usePagination(filteredProviders, {
    initialPageSize: 12,
    resetKey: classFilter,
  });

  const providerBusiness = useMemo(() => {
    if (!selectedProvider) {
      return { submitted: 0, won: 0, volume: 0, profit: 0 };
    }
    let submitted = 0;
    let won = 0;
    let volume = 0;
    let profit = 0;
    rfqs.forEach((r) => {
      (r.quotes || []).forEach((q) => {
        if (
          q.providerId === selectedProvider.id ||
          q.providerCompany === selectedProvider.company
        ) {
          submitted += 1;
          if (q.status === "selected" || r.selectedQuoteId === q.id) {
            won += 1;
            const cost = q.freightRate ?? q.totalPrice ?? 0;
            const sell =
              q.sellingPrice && q.sellingPrice > 0 ? q.sellingPrice : cost;
            volume += cost;
            profit += Math.max(0, sell - cost);
          }
        }
      });
    });
    return { submitted, won, volume, profit };
  }, [rfqs, selectedProvider]);

  const formatClass = (cls?: string) => {
    const found = CLASSIFICATION_FILTERS.find((c) => c.key === cls);
    return found ? (lang === "ar" ? found.labelAr : found.labelEn) : cls || "—";
  };

  if (selectedProvider) {
    const isSuspended =
      selectedProvider.status === "suspended" ||
      selectedProvider.status === "blocked";
    const limits = selectedProvider.adminLimitedCountries || [];

    return (
      <div className="w-full">
        <AdminSubHeaderBar
          breadcrumbs={[
            {
              label: t("Providers", "مزودو الخدمة"),
              onClick: () => {
                setSelectedProviderId(null);
                setEditingLimits(false);
              },
            },
            { label: selectedProvider.company },
          ]}
        />

        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-5">
          {/* Header (Figma 1410:27773) */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
                {selectedProvider.company}
              </h1>
              <p className="text-[13px] text-[#64748b] mt-1">
                {formatClass(selectedProvider.classification)} ·{" "}
                {selectedProvider.country || t("Egypt", "مصر")} ·{" "}
                {t("verified freight partner", "شريك شحن معتمد")}
              </p>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onUpdateStatus(
                    selectedProvider.id,
                    isSuspended ? "approved" : "suspended"
                  );
                } finally {
                  setBusy(false);
                }
              }}
              className="h-10 px-4 rounded-[8px] border border-[#061426]/80 bg-white hover:bg-[#f8fafc] text-[#061426] text-[13px] font-bold cursor-pointer"
            >
              {isSuspended
                ? t("Reactivate account", "إعادة تفعيل الحساب")
                : t("Suspend account", "إيقاف الحساب")}
            </button>
          </div>

          {/* Capability change awaiting approval banner */}
          {selectedProvider.capabilitiesPendingApproval && (
            <div className="rounded-[12px] bg-[#fef7e6] border border-[#e5c47b] px-4 py-3 text-[12.5px] text-[#7c3f06]">
              <div className="font-extrabold">
                ⚠ {t("Capability change awaiting approval", "تعديل قدرات بانتظار الاعتماد")}
              </div>
              <div className="text-[12px] mt-0.5">
                {selectedProvider.company}{" "}
                {t(
                  "updated its operation scope or service capabilities. Approve or reject the change.",
                  "قام بتحديث نطاق التشغيل أو قدرات الخدمة. اعتمد التعديل أو ارفضه."
                )}
              </div>
            </div>
          )}

          {/* 2-Column Detail Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 cols */}
            <div className="lg:col-span-8 space-y-5">
              {/* Pending capability change card */}
              {selectedProvider.capabilitiesPendingApproval && (
                <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-[15px] font-extrabold text-[#061426]">
                      {t("Pending capability change", "تعديل القدرات المعلق")}
                    </h2>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await onReviewCapabilityChange(
                              selectedProvider.id,
                              "reject"
                            );
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="h-9 px-4 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[12px] font-bold cursor-pointer"
                      >
                        {t("Reject change", "رفض التعديل")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await onReviewCapabilityChange(
                              selectedProvider.id,
                              "approve"
                            );
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="h-9 px-4 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[12px] font-bold cursor-pointer"
                      >
                        {t("Approve change", "اعتماد التعديل")}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-[12px] border border-[#e5ecf5] overflow-hidden">
                    <table className="w-full text-start border-collapse text-[12.5px]">
                      <thead>
                        <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                          <th className="py-2.5 px-4 text-start">
                            {t("Capability", "القدرة")}
                          </th>
                          <th className="py-2.5 px-4 text-start">
                            {t("Requested", "المطلوب")}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eef2f7]">
                        <tr>
                          <td className="py-3 px-4 font-semibold text-[#061426]">
                            {t("Shipping modes", "وسائل الشحن")}
                          </td>
                          <td className="py-3 px-4 text-[#061426] font-medium">
                            {(selectedProvider.modes || [])
                              .map((m) => m.toUpperCase())
                              .join(", ")}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-3 px-4 font-semibold text-[#061426]">
                            {t("Coverage countries", "الدول المغطاة")}
                          </td>
                          <td className="py-3 px-4 text-[#061426] font-medium">
                            {(selectedProvider.countries || []).join(", ") || "—"}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Coverage card */}
              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-3">
                <h2 className="text-[15px] font-extrabold text-[#061426]">
                  {t("Coverage", "التغطية")}
                </h2>
                <div className="text-[11.5px] text-[#64748b]">
                  {t("Countries Served", "الدول المغطاة")}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(selectedProvider.countries || []).map((c) => (
                    <span
                      key={c}
                      className="px-3.5 py-1 rounded-full bg-[#eef5ff] border border-[#93c5fd] text-[#0062e6] text-[12px] font-bold"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              {/* Offer History & Business (4 KPI mini-cards) */}
              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-4">
                <div>
                  <h2 className="text-[15px] font-extrabold text-[#061426]">
                    {t("Offer History & Business", "سجل العروض والأعمال")}
                  </h2>
                  <p className="text-[12px] text-[#64748b] mt-0.5">
                    {t(
                      "Independent Offers are tracked once with their current outcome and revision count.",
                      "يتم تتبع العروض المستقلة بنتيجتها الحالية وعدد التعديلات."
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    {
                      label: t("OFFERS SUBMITTED", "العروض المقدمة"),
                      val: providerBusiness.submitted,
                    },
                    {
                      label: t("OFFERS WON / SELECTED", "العروض الفائزة"),
                      val: providerBusiness.won,
                    },
                    {
                      label: t("PROVIDER BUSINESS VOLUME", "حجم أعمال المزود"),
                      val: `USD ${providerBusiness.volume.toLocaleString()}`,
                    },
                    {
                      label: t("OUR PROFIT", "ربحنا"),
                      val: `USD ${providerBusiness.profit.toLocaleString()}`,
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="rounded-[12px] border border-[#e5ecf5] p-3.5 space-y-1.5"
                    >
                      <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#64748b]">
                        {kpi.label}
                      </div>
                      <div className="text-[18px] font-extrabold text-[#061426] font-mono">
                        {kpi.val}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right 4 cols: Admin Geographic Limits + Verification documents */}
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-extrabold text-[#061426]">
                    {t("Admin Geographic Limits", "القيود الجغرافية للإدارة")}
                  </h2>
                  {!editingLimits && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftLimits(limits);
                        setEditingLimits(true);
                      }}
                      className="px-3 py-1 rounded-[8px] border border-[#dbe3ef] bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] cursor-pointer"
                    >
                      {t("Edit limits", "تعديل القيود")}
                    </button>
                  )}
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                    limits.length > 0
                      ? "bg-[#e8f0fe] text-[#1d4ed8]"
                      : "bg-[#eef2f7] text-[#475569]"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-[2px] ${
                      limits.length > 0 ? "bg-[#2563eb]" : "bg-[#64748b]"
                    }`}
                  />
                  {limits.length > 0
                    ? t(`LIMITED (${limits.length})`, `مقيد (${limits.length})`)
                    : t("NO ADMIN LIMIT", "بدون قيود إدارية")}
                </span>

                <p className="text-[12px] text-[#64748b] leading-relaxed">
                  {t(
                    "If specified, this Provider will only receive eligible RFQs related to the selected countries.",
                    "في حال التحديد، سيستقبل هذا المزود طلبات الدول المحددة فقط."
                  )}
                </p>

                {editingLimits ? (
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {(selectedProvider.countries || ["EG", "CN", "AE", "SA", "DE"]).map(
                        (country) => {
                          const active = draftLimits.includes(country);
                          return (
                            <button
                              key={country}
                              type="button"
                              onClick={() =>
                                setDraftLimits((prev) =>
                                  prev.includes(country)
                                    ? prev.filter((x) => x !== country)
                                    : [...prev, country]
                                )
                              }
                              className={`px-3 py-1 rounded-full text-[11.5px] font-bold border cursor-pointer ${
                                active
                                  ? "bg-[#0062e6] text-white border-[#0062e6]"
                                  : "bg-white text-[#334155] border-[#cbd5e1]"
                              }`}
                            >
                              {country}
                            </button>
                          );
                        }
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <button
                        type="button"
                        onClick={() => setDraftLimits([])}
                        className="text-[11.5px] font-bold text-[#dc2626] hover:underline cursor-pointer"
                      >
                        {t("Clear limits", "إزالة القيود")}
                      </button>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingLimits(false)}
                          className="h-8 px-3 rounded-[7px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
                        >
                          {t("Cancel", "إلغاء")}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await onUpdateGeographicLimits(
                                selectedProvider.id,
                                draftLimits
                              );
                              setEditingLimits(false);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="h-8 px-3.5 rounded-[7px] bg-[#f3a126] text-[#061426] text-[12px] font-bold cursor-pointer"
                        >
                          {t("Save", "حفظ")}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-[12px] font-medium text-[#061426]">
                    {limits.length > 0
                      ? limits.join(", ")
                      : t("Unrestricted by this Admin control.", "غير مقيد بهذا التحكم الإداري.")}
                  </p>
                )}
              </div>

              <VerificationDocumentsCard
                role="provider"
                accountId={selectedProvider.id}
                documents={selectedProvider.documents}
                verificationDocs={selectedProvider.verificationDocs}
                variant="compact"
                allowAdminUpload
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <AdminSubHeaderBar
        breadcrumbs={[
          {
            label: t("Admin", "الإدارة"),
            onClick: () => setSearchParams({ tab: "dashboard" }),
          },
          { label: t("Providers", "مزودو الخدمة") },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-5">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
            {t("Provider verification", "التحقق من مزودي الخدمة")}
          </h1>
          <p className="text-[13px] text-[#64748b] mt-1">
            {t(
              "Service Providers, their capabilities and coverage.",
              "مزودو الخدمة وقدراتهم وتغطيتهم الجغرافية."
            )}
          </p>
        </div>

        {/* Classification Filter Pills (Figma 1410:27715) */}
        <div className="flex flex-wrap items-center gap-2">
          {CLASSIFICATION_FILTERS.map((f) => {
            const active = classFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setClassFilter(f.key)}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#eef5ff] border-[#0062e6] text-[#0062e6]"
                    : "bg-white border-[#dbe3ef] text-[#334155] hover:text-[#061426]"
                }`}
              >
                {lang === "ar" ? f.labelAr : f.labelEn}
              </button>
            );
          })}
        </div>

        <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                  <th className="py-3.5 px-6 text-start">
                    {t("Company", "الشركة")}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {t("Classification", "التصنيف")}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {t("Service capabilities", "القدرات")}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {t("Coverage countries", "دول التغطية")}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {t("Status", "الحالة")}
                  </th>
                  <th className="py-3.5 px-6 text-end"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f7]">
                {pagination.pageItems.map((p) => {
                  const isLimited =
                    (p.adminLimitedCountries || []).length > 0;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setSelectedProviderId(p.id)}
                      className="hover:bg-[#f8fafc] cursor-pointer"
                    >
                      <td className="py-4 px-6">
                        <div className="font-bold text-[#061426]">
                          {p.company}
                        </div>
                        <div className="text-[11px] text-[#64748b]">
                          {p.name || p.email}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-[#334155]">
                        {formatClass(p.classification)}
                      </td>
                      <td className="py-4 px-4 text-[#061426] font-medium">
                        {(p.modes || [])
                          .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
                          .join(" · ") || "—"}
                      </td>
                      <td className="py-4 px-4 text-[#334155] max-w-[200px]">
                        {(p.countries || []).join(", ") || "—"}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {p.status === "suspended" || p.status === "blocked" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fde8e8] text-[#b91c1c]">
                              <span className="w-1.5 h-1.5 rounded-[2px] bg-[#dc2626]" />
                              {t("SUSPENDED", "موقوف")}
                            </span>
                          ) : isLimited ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e8f0fe] text-[#1d4ed8]">
                              <span className="w-1.5 h-1.5 rounded-[2px] bg-[#2563eb]" />
                              {t("GEOGRAPHICALLY LIMITED", "مقيد جغرافياً")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e6f7ee] text-[#15803d]">
                              <span className="w-1.5 h-1.5 rounded-[2px] bg-[#16a34a]" />
                              {t("ACTIVE", "نشط")}
                            </span>
                          )}
                          {p.capabilitiesPendingApproval && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e]">
                              <span className="w-1.5 h-1.5 rounded-[2px] bg-[#d97706]" />
                              {t("PENDING CHANGE", "تعديل معلق")}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6 text-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedProviderId(p.id);
                          }}
                          className="text-[12.5px] font-bold text-[#0062e6] hover:underline cursor-pointer"
                        >
                          {t("Review profile", "مراجعة الملف")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
              pageSizeOptions={[12, 25, 50]}
              itemLabelEn="providers"
              itemLabelAr="مزود"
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
