import React, { useMemo, useState } from "react";
import { RfqRecord } from "../../../types/domain";
import { ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { VerificationDocumentsCard } from "../admin/VerificationDocumentsCard";
import { PaginationBar } from "../../../components/ui/PaginationBar";
import { usePagination } from "../../../hooks/usePagination";
import {
  OPS_GLASS_CARD_STYLE,
  OpsBanner,
  OpsStatusBadge,
} from "./operationsShared";

interface OperationsProvidersReadOnlyViewProps {
  providers: ProviderProfile[];
  rfqs: RfqRecord[];
}

export function OperationsProvidersReadOnlyView({
  providers,
  rfqs,
}: OperationsProvidersReadOnlyViewProps) {
  const { t } = useLanguage();
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");

  const selectedProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId) || null,
    [providers, selectedProviderId]
  );

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return providers;
    return providers.filter(
      (p) =>
        p.company.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
    );
  }, [providers, searchQuery]);

  const pagination = usePagination(filteredProviders, {
    initialPageSize: 12,
    resetKey: searchQuery,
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

  // Provider Detail Read-Only View (Figma 413:2638)
  if (selectedProvider) {
    const hasPendingCapability = Boolean(
      selectedProvider.capabilitiesPendingApproval
    );
    const hasGeoLimits =
      (selectedProvider.adminLimitedCountries?.length || 0) > 0;

    return (
      <>
        <AdminSubHeaderBar
          breadcrumbs={[
            {
              label: t("Providers", "مزودو الخدمة"),
              onClick: () => setSelectedProviderId(null),
            },
            { label: selectedProvider.company },
          ]}
        />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
          <div className="space-y-1">
            <h1 className="text-[28px] font-extrabold leading-[36px] tracking-[-0.01em] text-[#061426]">
              {selectedProvider.company}
            </h1>
            <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
              {selectedProvider.classification?.replace(/_/g, " ") ||
                t("Freight Forwarder", "وكيل شحن")}{" "}
              · {selectedProvider.country || t("Egypt", "مصر")} ·{" "}
              {t("verified freight partner", "شريك شحن معتمد")}
            </p>
          </div>

          {hasPendingCapability && (
            <>
              <OpsBanner
                tone="warning"
                title={t(
                  "Capability change awaiting approval",
                  "طلب تعديل الصلاحيات بانتظار الاعتماد"
                )}
                message={t(
                  `${selectedProvider.company} requested capability updates. Admin approves or rejects capability changes.`,
                  `طلب ${selectedProvider.company} تحديث الصلاحيات التشغيلية. الإدارة فقط تملك صلاحية الاعتماد أو الرفض.`
                )}
              />
              <div
                style={OPS_GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[16px] font-bold text-[#061426]">
                    {t("Pending capability change", "تعديل القدرات المعلق")}
                  </h2>
                  <OpsStatusBadge
                    label={t("Read-only · Admin decides", "للقراءة فقط · القرار للإدارة")}
                    tone="warning"
                  />
                </div>
                <div className="rounded-[12px] border border-[#e5ecf5] overflow-hidden bg-white/80">
                  <table className="w-full text-start border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-[#e5ecf5] text-[11px] font-bold uppercase tracking-[0.06em] text-[#4e5e75] bg-[#f8fafc]">
                        <th className="py-2.5 px-4 text-start">
                          {t("Capability", "القدرة")}
                        </th>
                        <th className="py-2.5 px-4 text-start">
                          {t("Approved", "المعتمد حالياً")}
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
                        <td className="py-3 px-4 text-[#4e5e75]">
                          {(selectedProvider.modes || [])
                            .map((m) => m.toUpperCase())
                            .join(", ") || "—"}
                        </td>
                        <td className="py-3 px-4 text-[#061426] font-semibold">
                          {(selectedProvider.modes || [])
                            .map((m) => m.toUpperCase())
                            .join(", ") || "—"}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 font-semibold text-[#061426]">
                          {t("Coverage countries", "الدول المغطاة")}
                        </td>
                        <td className="py-3 px-4 text-[#4e5e75]">
                          {(selectedProvider.countries || []).join(", ") || "—"}
                        </td>
                        <td className="py-3 px-4 text-[#061426] font-semibold">
                          {(selectedProvider.countries || []).join(", ") || "—"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              {/* Coverage */}
              <div
                style={OPS_GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
              >
                <h2 className="text-[16px] font-bold text-[#061426]">
                  {t("Coverage", "التغطية الجغرافية")}
                </h2>
                <p className="text-[13px] font-semibold text-[#182436]">
                  {t("Countries Served", "الدول المخدومة")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(selectedProvider.countries?.length
                    ? selectedProvider.countries
                    : ["Egypt", "United Arab Emirates", "China"]
                  ).map((country) => (
                    <span
                      key={country}
                      className="h-[30px] px-3 rounded-full bg-[#dbe9ff] border border-[#0062e6] text-[12px] font-semibold text-[#061426] inline-flex items-center"
                    >
                      {country}
                    </span>
                  ))}
                </div>
              </div>

              {/* Offer History & Business */}
              <div
                style={OPS_GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-4"
              >
                <div>
                  <h2 className="text-[16px] font-bold text-[#061426]">
                    {t("Offer History & Business", "سجل العروض والأعمال")}
                  </h2>
                  <p className="text-[13px] font-medium text-[#182436] mt-0.5">
                    {t(
                      "Independent Offers are tracked once with their current outcome and revision count.",
                      "يتم تتبع كل عرض مستقل مع نتيجته الحالية وعدد التعديلات."
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-[14px] border border-[#fffffff2] bg-white/70 p-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#182436]">
                      {t("Offers Submitted", "العروض المقدمة")}
                    </span>
                    <p className="text-[28px] font-extrabold text-[#061426] mt-1">
                      {providerBusiness.submitted}
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-[#fffffff2] bg-white/70 p-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#182436]">
                      {t("Offers Won / Selected", "العروض الفائزة")}
                    </span>
                    <p className="text-[28px] font-extrabold text-[#061426] mt-1">
                      {providerBusiness.won}
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-[#fffffff2] bg-white/70 p-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#182436]">
                      {t("Provider Volume", "حجم أعمال المزود")}
                    </span>
                    <p className="text-[22px] font-extrabold text-[#061426] mt-1">
                      USD {providerBusiness.volume.toLocaleString("en-US")}
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-[#fffffff2] bg-white/70 p-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#182436]">
                      {t("Our Profit", "صافي الربح")}
                    </span>
                    <p className="text-[22px] font-extrabold text-[#061426] mt-1">
                      USD {providerBusiness.profit.toLocaleString("en-US")}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Side column */}
            <div className="space-y-6">
              <div
                style={OPS_GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[16px] font-bold text-[#061426]">
                    {t("Admin Geographic Limits", "الحدود الجغرافية للإدارة")}
                  </h2>
                  <OpsStatusBadge
                    label={
                      hasGeoLimits
                        ? t("Restricted", "مقيّد")
                        : t("No Admin limit", "بدون قيود")
                    }
                    tone={hasGeoLimits ? "warning" : "neutral"}
                  />
                </div>
                <p className="text-[13px] font-medium text-[#182436]">
                  {hasGeoLimits
                    ? selectedProvider.adminLimitedCountries?.join(", ")
                    : t(
                        "Unrestricted by this Admin control.",
                        "غير مقيّد بهذه الصلاحية الإدارية."
                      )}
                </p>
                <p className="text-[13px] font-medium text-[#4e5e75]">
                  {t(
                    "Read-only for Operation. Only Admin can change these limits.",
                    "للقراءة فقط في حساب العمليات. الإدارة فقط تملك تعديل هذه الحدود."
                  )}
                </p>
              </div>

              <VerificationDocumentsCard
                role="provider"
                accountId={selectedProvider.id}
                documents={selectedProvider.documents}
                verificationDocs={selectedProvider.verificationDocs}
                variant="compact"
                allowAdminUpload={false}
              />
            </div>
          </div>
        </div>
      </>
    );
  }

  // Providers List Read-Only View
  return (
    <>
      <AdminSubHeaderBar
        breadcrumbs={[
          { label: t("Operations", "العمليات") },
          { label: t("Providers", "مزودو الخدمة") },
        ]}
      />
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-[28px] font-extrabold leading-[36px] tracking-[-0.01em] text-[#061426]">
              {t("Service providers", "مزودو الخدمة")}
            </h1>
            <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
              {t(
                "Approved carriers, freight forwarders, and geographic coverage (read-only).",
                "الناقلون ووكلاء الشحن المعتمدون والتغطية الجغرافية (للقراءة فقط)."
              )}
            </p>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("Search provider…", "ابحث عن مزود خدمة…")}
            className="h-[40px] w-full sm:w-[280px] px-3.5 rounded-[8px] bg-white border border-[#8fa3bd] text-[13px] text-[#061426]"
          />
        </div>

        <div
          style={OPS_GLASS_CARD_STYLE}
          className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-start">
              <thead>
                <tr className="bg-[#f2f5fa] border-b border-[#d0d9e6] text-[12px] font-semibold text-[#182436]">
                  <th className="py-3 px-4 text-start">
                    {t("Provider", "مزود الخدمة")}
                  </th>
                  <th className="py-3 px-4 text-start w-[200px]">
                    {t("Classification", "التصنيف")}
                  </th>
                  <th className="py-3 px-4 text-start w-[200px]">
                    {t("Modes", "وسائل الشحن")}
                  </th>
                  <th className="py-3 px-4 text-start w-[160px]">
                    {t("Status", "الحالة")}
                  </th>
                  <th className="py-3 px-4 text-end w-[150px]" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d0d9e6] bg-white/55">
                {pagination.pageItems.map((p) => (
                  <tr key={p.id} className="hover:bg-white/75 transition-colors">
                    <td className="py-3 px-4">
                      <div className="text-[14px] font-medium text-[#061426]">
                        {p.company}
                      </div>
                      <div className="text-[12px] font-semibold text-[#4e5e75]">
                        {p.name} · {p.country || t("Egypt", "مصر")}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[13px] font-medium text-[#061426] capitalize">
                      {p.classification?.replace(/_/g, " ") || "Forwarder"}
                    </td>
                    <td className="py-3 px-4 text-[13px] font-medium text-[#061426] uppercase">
                      {(p.modes || ["sea"]).join(" · ")}
                    </td>
                    <td className="py-3 px-4">
                      <OpsStatusBadge
                        label={
                          p.status === "approved"
                            ? t("Approved", "معتمد")
                            : p.status.replace(/_/g, " ")
                        }
                        tone={p.status === "approved" ? "success" : "warning"}
                      />
                    </td>
                    <td className="py-3 px-4 text-end">
                      <button
                        type="button"
                        onClick={() => setSelectedProviderId(p.id)}
                        className="h-[40px] px-5 rounded-[8px] text-[14px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 transition-colors cursor-pointer"
                      >
                        {t("View provider", "عرض المزود")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-3 bg-white/55 border-t border-[#d0d9e6]">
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
            />
          </div>
        </div>
      </div>
    </>
  );
}
