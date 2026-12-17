import React, { useMemo, useState } from "react";
import { UserStatus } from "../../../types/domain";
import { ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { IconSearch } from "../../../components/ui/Icons";

interface AdminProvidersTabProps {
  providers: ProviderProfile[];
  onUpdateStatus: (providerId: string, status: UserStatus) => Promise<void>;
}

export function AdminProvidersTab({ providers, onUpdateStatus }: AdminProvidersTabProps) {
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | UserStatus>("all");
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId) || null,
    [providers, selectedProviderId]
  );

  const filteredProviders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return providers.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (q) {
        const hay = `${p.company} ${p.name} ${p.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [providers, search, statusFilter]);

  const renderStatusPill = (status: UserStatus) => {
    if (status === "approved") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#dcfce7] text-[#15803d]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]" />
          {t("APPROVED", "معتمد")}
        </span>
      );
    }
    if (status === "pending_approval") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#b45309]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
          {t("PENDING", "معلق")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fee2e2] text-[#b91c1c]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#ef4444]" />
        {status.toUpperCase()}
      </span>
    );
  };

  if (selectedProvider) {
    const isSuspended =
      selectedProvider.status === "suspended" || selectedProvider.status === "blocked";

    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-5">
        <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
          <button
            type="button"
            onClick={() => setSelectedProviderId(null)}
            className="hover:text-[#061426] cursor-pointer"
          >
            {t("Providers", "مزودو الخدمة")}
          </button>
          <span>›</span>
          <span className="font-semibold text-[#061426]">{selectedProvider.company}</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#061426]">
                {selectedProvider.company}
              </h1>
              {renderStatusPill(selectedProvider.status)}
            </div>
            <p className="text-[13px] text-[#64748b] mt-0.5">
              {selectedProvider.name} · {selectedProvider.email}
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
            className={`h-10 px-4 rounded-[10px] text-[13px] font-bold cursor-pointer ${
              isSuspended
                ? "bg-[#1f9d55] text-white"
                : "bg-[#fef2f2] text-[#dc2626] border border-[#fecaca]"
            }`}
          >
            {isSuspended ? t("Reactivate account", "إعادة تفعيل الحساب") : t("Suspend account", "إيقاف الحساب")}
          </button>
        </div>

        <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-[13px]">
          <div>
            <div className="text-[11px] text-[#64748b]">{t("Shipping modes", "وسائل الشحن")}</div>
            <div className="font-bold text-[#061426] mt-0.5">
              {(selectedProvider.modes || []).join(" · ").toUpperCase() || "—"}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#64748b]">{t("Contact", "جهة الاتصال")}</div>
            <div className="font-bold text-[#061426] mt-0.5">{selectedProvider.name || "—"}</div>
            <div className="text-[12px] text-[#64748b]">{selectedProvider.email}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-5">
      <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
        <span>{t("Admin", "الإدارة")}</span>
        <span>›</span>
        <span className="font-semibold text-[#061426]">{t("Providers", "مزودو الخدمة")}</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#061426] tracking-tight">
            {t("Providers", "مزودو الخدمة")}
          </h1>
          <p className="text-[13px] text-[#64748b] mt-0.5">
            {filteredProviders.length} {t("registered providers", "مزود خدمة مسجل")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-[240px]">
            <IconSearch className="w-4 h-4 text-[#64748b] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search providers...", "ابحث عن مزود...")}
              className="w-full h-9 ps-9 pe-3 rounded-[10px] bg-white border border-[#cbd5e1] text-[12px]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | UserStatus)}
            className="h-9 px-3 rounded-[10px] bg-white border border-[#cbd5e1] text-[12px] font-medium"
          >
            <option value="all">{t("All statuses", "كل الحالات")}</option>
            <option value="approved">{t("Approved", "معتمد")}</option>
            <option value="pending_approval">{t("Pending", "معلق")}</option>
            <option value="suspended">{t("Suspended", "موقوف")}</option>
          </select>
        </div>
      </div>

      <div className="rounded-[16px] bg-white/90 border border-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-[#e2e8f0] text-[11px] font-semibold text-[#64748b] bg-[#f8fafc]/70">
                <th className="py-3 px-5 text-start">{t("Company", "الشركة")}</th>
                <th className="py-3 px-4 text-start">{t("Contact", "جهة الاتصال")}</th>
                <th className="py-3 px-4 text-start">{t("Modes", "الوسائل")}</th>
                <th className="py-3 px-4 text-start">{t("Status", "الحالة")}</th>
                <th className="py-3 px-5 text-end"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {filteredProviders.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => setSelectedProviderId(p.id)}
                  className="hover:bg-[#f8fafc] cursor-pointer"
                >
                  <td className="py-3.5 px-5 font-bold text-[#061426]">{p.company}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-[#061426]">{p.name || "—"}</div>
                    <div className="text-[11px] text-[#64748b]">{p.email}</div>
                  </td>
                  <td className="py-3.5 px-4 text-[#334155]">
                    {(p.modes || []).join(" · ").toUpperCase() || "—"}
                  </td>
                  <td className="py-3.5 px-4">{renderStatusPill(p.status)}</td>
                  <td className="py-3.5 px-5 text-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedProviderId(p.id);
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
      </div>
    </div>
  );
}
