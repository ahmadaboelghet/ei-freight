import React, { useMemo, useState } from "react";
import { RfqRecord, UserStatus } from "../../../types/domain";
import { ClientProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { IconSearch } from "../../../components/ui/Icons";

interface AdminClientsTabProps {
  clients: ClientProfile[];
  rfqs: RfqRecord[];
  onUpdateStatus: (clientId: string, status: UserStatus) => Promise<void>;
  onToggleLimit: (clientId: string, currentDisabled: boolean) => Promise<void>;
  onResetLimit: (clientId: string) => Promise<void>;
  onOpenRfq: (rfq: RfqRecord) => void;
}

export function AdminClientsTab({
  clients,
  rfqs,
  onUpdateStatus,
  onToggleLimit,
  onResetLimit,
  onOpenRfq,
}: AdminClientsTabProps) {
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | UserStatus>("all");
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (q) {
        const hay = `${c.company} ${c.name} ${c.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [clients, search, statusFilter]);

  const clientRfqs = useMemo(() => {
    if (!selectedClient) return [];
    return rfqs.filter(
      (r) => r.client === selectedClient.id || r.clientCompany === selectedClient.company
    );
  }, [rfqs, selectedClient]);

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

  if (selectedClient) {
    const isSuspended = selectedClient.status === "suspended" || selectedClient.status === "blocked";
    const limitDisabled = Boolean((selectedClient as any).limitDisabled);

    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-5">
        <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
          <button
            type="button"
            onClick={() => setSelectedClientId(null)}
            className="hover:text-[#061426] cursor-pointer"
          >
            {t("Clients", "العملاء")}
          </button>
          <span>›</span>
          <span className="font-semibold text-[#061426]">{selectedClient.company}</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#061426]">
                {selectedClient.company}
              </h1>
              {renderStatusPill(selectedClient.status)}
            </div>
            <p className="text-[13px] text-[#64748b] mt-0.5">
              {selectedClient.name} · {selectedClient.email}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onUpdateStatus(
                    selectedClient.id,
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
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-5 space-y-3">
              <h3 className="text-[14px] font-bold text-[#061426]">
                {t("Monthly allowance", "الحد الشهري")}
              </h3>
              <div className="text-[22px] font-extrabold text-[#061426]">
                {limitDisabled
                  ? t("Unlimited", "غير محدود")
                  : `${(selectedClient as any).monthlyShipmentUsed ?? 0} / ${(selectedClient as any).monthlyShipmentLimit ?? 5}`}
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onToggleLimit(selectedClient.id, limitDisabled);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-[8px] border border-[#cbd5e1] bg-white text-[12px] font-bold text-[#061426] cursor-pointer"
                >
                  {limitDisabled ? t("Enable limit", "تفعيل الحد") : t("Remove limit", "إلغاء الحد")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onResetLimit(selectedClient.id);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-[8px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
                >
                  {t("Reset usage", "تصفير الاستخدام")}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 rounded-[16px] bg-white/90 border border-white shadow-sm p-5 space-y-3">
            <h3 className="text-[15px] font-bold text-[#061426]">
              {t("Client RFQs", "طلبات العميل")} ({clientRfqs.length})
            </h3>
            {clientRfqs.length === 0 ? (
              <p className="text-[12px] text-[#64748b] py-4">
                {t("No RFQs submitted by this client yet.", "لم يقدم هذا العميل طلبات بعد.")}
              </p>
            ) : (
              <div className="divide-y divide-[#f1f5f9]">
                {clientRfqs.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onOpenRfq(r)}
                    className="w-full text-start py-3 flex items-center justify-between hover:bg-[#f8fafc] px-2 rounded-lg cursor-pointer"
                  >
                    <div>
                      <div className="text-[13px] font-bold text-[#0062e6]">{r.id}</div>
                      <div className="text-[11px] text-[#64748b]">
                        {r.origin} → {r.destination}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#061426] uppercase">
                      {r.stage}
                    </span>
                  </button>
                ))}
              </div>
            )}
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
        <span className="font-semibold text-[#061426]">{t("Clients", "العملاء")}</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#061426] tracking-tight">
            {t("Clients", "العملاء")}
          </h1>
          <p className="text-[13px] text-[#64748b] mt-0.5">
            {filteredClients.length} {t("registered clients", "عميل مسجل")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-[240px]">
            <IconSearch className="w-4 h-4 text-[#64748b] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search clients...", "ابحث عن عميل...")}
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
                <th className="py-3 px-4 text-start">{t("Client type", "النوع")}</th>
                <th className="py-3 px-4 text-start">{t("Monthly allowance", "الحد الشهري")}</th>
                <th className="py-3 px-4 text-start">{t("Status", "الحالة")}</th>
                <th className="py-3 px-5 text-end"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {filteredClients.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => setSelectedClientId(c.id)}
                  className="hover:bg-[#f8fafc] cursor-pointer"
                >
                  <td className="py-3.5 px-5 font-bold text-[#061426]">{c.company}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-[#061426]">{c.name || "—"}</div>
                    <div className="text-[11px] text-[#64748b]">{c.email}</div>
                  </td>
                  <td className="py-3.5 px-4 capitalize text-[#334155]">
                    {c.clientType || t("Business", "شركة")}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-[#061426]">
                    {(c as any).limitDisabled
                      ? t("Unlimited", "غير محدود")
                      : `${(c as any).monthlyShipmentUsed ?? 0} / ${(c as any).monthlyShipmentLimit ?? 5}`}
                  </td>
                  <td className="py-3.5 px-4">{renderStatusPill(c.status)}</td>
                  <td className="py-3.5 px-5 text-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedClientId(c.id);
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
