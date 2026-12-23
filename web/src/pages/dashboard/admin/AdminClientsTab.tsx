import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RfqRecord, UserStatus } from "../../../types/domain";
import { ClientProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { formatAdminStageReference } from "./AdminCommandCenterTab";
import { PaginationBar } from "../../../components/ui/PaginationBar";
import { usePagination } from "../../../hooks/usePagination";

interface AdminClientsTabProps {
  clients: ClientProfile[];
  rfqs: RfqRecord[];
  onUpdateStatus: (clientId: string, status: UserStatus) => Promise<void>;
  onUpdateAllowance: (
    clientId: string,
    patch: { limit?: number; limitEnabled?: boolean; assistedLimit?: number; used?: number }
  ) => Promise<void>;
  onOpenRfq: (rfq: RfqRecord) => void;
  onCreateRfqForClient: (clientId?: string) => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

export function AdminClientsTab({
  clients,
  rfqs,
  onUpdateStatus,
  onUpdateAllowance,
  onOpenRfq,
  onCreateRfqForClient,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
}: AdminClientsTabProps) {
  const [, setSearchParams] = useSearchParams();
  const { lang, t } = useLanguage();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pagination = usePagination(clients, { initialPageSize: 12 });

  // Override modal state (Figma 1410:27593)
  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [overrideLimit, setOverrideLimit] = useState<number>(2);
  const [overrideEnabled, setOverrideEnabled] = useState<boolean>(true);
  const [overrideAssistedLimit, setOverrideAssistedLimit] = useState<number>(3);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  const clientRfqs = useMemo(() => {
    if (!selectedClient) return [];
    return rfqs.filter(
      (r) =>
        r.client === selectedClient.id ||
        r.clientCompany === selectedClient.company
    );
  }, [rfqs, selectedClient]);

  const clientMetrics = useMemo(() => {
    const total = clientRfqs.length;
    const converted = clientRfqs.filter((r) =>
      ["approved", "in_progress", "history"].includes(r.stage)
    ).length;
    const nonConverted = total - converted;
    let volume = 0;
    let profit = 0;
    clientRfqs.forEach((r) => {
      const awarded =
        (r.quotes || []).find((q) => q.id === r.selectedQuoteId) ||
        (r.quotes || []).find((q) => q.status === "selected") ||
        r.selectedQuote;
      if (!awarded) return;
      const cost = awarded.freightRate ?? awarded.totalPrice ?? 0;
      const sell =
        awarded.sellingPrice && awarded.sellingPrice > 0
          ? awarded.sellingPrice
          : cost;
      volume += sell;
      profit += Math.max(0, sell - cost);
    });
    return { total, converted, nonConverted, volume, profit };
  }, [clientRfqs]);

  const extractDomain = (c: ClientProfile) => {
    if (c.clientType === "personal") return "—";
    const parts = (c.email || "").split("@");
    return parts.length === 2 ? parts[1] : "—";
  };

  const renderClientStatusPill = (c: ClientProfile) => {
    if (c.status === "suspended" || c.status === "blocked") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fde8e8] text-[#b91c1c]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#dc2626]" />
          {t("SUSPENDED", "موقوف")}
        </span>
      );
    }
    if (c.status === "pending_approval") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#d97706]" />
          {t("PENDING APPROVAL", "بانتظار الموافقة")}
        </span>
      );
    }
    if (c.limitEnabled && (c.used ?? 0) >= (c.limit ?? 2)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#d97706]" />
          {t("LIMIT REACHED", "وصل للحد")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e6f7ee] text-[#15803d]">
        <span className="w-1.5 h-1.5 rounded-[2px] bg-[#16a34a]" />
        {t("ACTIVE", "نشط")}
      </span>
    );
  };

  if (selectedClient) {
    const isSuspended =
      selectedClient.status === "suspended" ||
      selectedClient.status === "blocked";
    const used = selectedClient.used ?? 0;
    const limit = selectedClient.limit ?? 2;
    const remaining = selectedClient.limitEnabled
      ? Math.max(0, limit - used)
      : "∞";

    return (
      <div className="w-full">
        <AdminSubHeaderBar
          breadcrumbs={[
            {
              label: t("Clients", "العملاء"),
              onClick: () => setSelectedClientId(null),
            },
            { label: selectedClient.company },
          ]}
        />

        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
          {/* Header (Figma 1410:27484) */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
                {selectedClient.company}
              </h1>
              <p className="text-[13px] text-[#64748b] mt-1 capitalize">
                {selectedClient.clientType === "personal"
                  ? t("Personal client", "عميل فردي")
                  : t("Business client", "عميل شركات")}{" "}
                · {selectedClient.country || t("Egypt", "مصر")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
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
                className="h-10 px-4 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold cursor-pointer"
              >
                {isSuspended
                  ? t("Reactivate account", "إعادة تفعيل الحساب")
                  : t("Suspend account", "إيقاف الحساب")}
              </button>
              <button
                type="button"
                onClick={() => onCreateRfqForClient(selectedClient.id)}
                className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {t("Create request for this client", "إنشاء طلب لهذا العميل")}
              </button>
            </div>
          </div>

          {/* 2-Column Detail Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 cols */}
            <div className="lg:col-span-8 space-y-5">
              {/* Account card (3x2 grid) */}
              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-4">
                <h2 className="text-[15px] font-extrabold text-[#061426]">
                  {t("Account", "الحساب")}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px]">
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Primary contact", "جهة الاتصال الرئيسية")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {selectedClient.name || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Business email", "البريد الإلكتروني")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {selectedClient.email}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Country", "الدولة")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {selectedClient.country || t("Egypt", "مصر")}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Verification", "التوثيق")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {t("Business email verified", "البريد الإلكتروني موثق")}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Account status", "حالة الحساب")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5 capitalize">
                      {selectedClient.status.replace(/_/g, " ")}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Registration source", "مصدر التسجيل")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {t("Self registration", "تسجيل ذاتي")}
                    </div>
                  </div>
                </div>
              </div>

              {/* RFQ history & business card (5 KPI mini-cards + table) */}
              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-5">
                <div>
                  <h2 className="text-[15px] font-extrabold text-[#061426]">
                    {t("RFQ history & business", "سجل الطلبات والأعمال")}
                  </h2>
                  <p className="text-[12px] text-[#64748b] mt-0.5">
                    {t(
                      "Independent requests tracked with their current stage.",
                      "الطلبات المستقلة مع مرحلتها الحالية."
                    )}
                  </p>
                </div>

                {/* 5 KPI mini-cards */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    { label: t("TOTAL RFQS", "إجمالي الطلبات"), val: clientMetrics.total },
                    { label: t("CONVERTED", "تم تحويلها"), val: clientMetrics.converted },
                    {
                      label: t("NON-CONVERTED", "غير محولة"),
                      val: clientMetrics.nonConverted,
                    },
                    {
                      label: t("CLIENT BUSINESS VOLUME", "حجم أعمال العميل"),
                      val: `USD ${clientMetrics.volume.toLocaleString()}`,
                    },
                    {
                      label: t("OUR PROFIT", "ربحنا"),
                      val: `USD ${clientMetrics.profit.toLocaleString()}`,
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="rounded-[12px] border border-[#e5ecf5] p-3.5 space-y-1.5"
                    >
                      <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#64748b]">
                        {kpi.label}
                      </div>
                      <div className="text-[17px] font-extrabold text-[#061426] font-mono">
                        {kpi.val}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Client RFQs Table */}
                <div className="rounded-[12px] border border-[#e5ecf5] overflow-hidden">
                  <table className="w-full text-start border-collapse text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                        <th className="py-2.5 px-4 text-start">
                          {t("Reference", "المرجع")}
                        </th>
                        <th className="py-2.5 px-4 text-start">
                          {t("Route", "المسار")}
                        </th>
                        <th className="py-2.5 px-4 text-start">
                          {t("Stage", "المرحلة")}
                        </th>
                        <th className="py-2.5 px-4 text-end">
                          {t("Updated", "التاريخ")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef2f7]">
                      {clientRfqs.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-6 text-center text-[#64748b]"
                          >
                            {t(
                              "No RFQs submitted by this client yet.",
                              "لم يقدم هذا العميل طلبات بعد."
                            )}
                          </td>
                        </tr>
                      ) : (
                        clientRfqs.map((r) => (
                          <tr
                            key={r.id}
                            onClick={() => onOpenRfq(r)}
                            className="hover:bg-[#f8fafc] cursor-pointer"
                          >
                            <td className="py-3 px-4 font-mono font-bold text-[#0062e6]">
                              {formatAdminStageReference(r)}
                            </td>
                            <td className="py-3 px-4">
                              <div>
                                <span className="text-[#64748b] text-[11px]">
                                  {t("From", "من")}{" "}
                                </span>
                                <span className="font-semibold text-[#061426]">
                                  {r.origin}
                                </span>
                              </div>
                              <div>
                                <span className="text-[#64748b] text-[11px]">
                                  {t("To", "إلى")}{" "}
                                </span>
                                <span className="font-semibold text-[#061426]">
                                  {r.destination}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-[#eef5ff] text-[#0062e6]">
                                {r.stage.replace(/_/g, " ")}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-end text-[#64748b]">
                              {new Date(r.createdAt).toLocaleDateString(
                                lang === "ar" ? "ar-EG" : "en-GB",
                                {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                }
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Right 4 cols: Monthly allowance + Assisted requests (Figma 1410:27484) */}
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-extrabold text-[#061426]">
                    {t("Monthly allowance", "الحد الشهري")}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setOverrideLimit(limit);
                      setOverrideEnabled(selectedClient.limitEnabled);
                      setOverrideAssistedLimit(selectedClient.assistedLimit ?? 3);
                      setShowOverrideModal(true);
                    }}
                    className="px-3 py-1 rounded-[8px] border border-[#dbe3ef] bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] cursor-pointer"
                  >
                    {t("Override", "تعديل الحد")}
                  </button>
                </div>

                <p className="text-[12px] text-[#64748b]">
                  {t(
                    "Non-converted requests per month.",
                    "الطلبات غير المحولة شهرياً."
                  )}
                </p>

                <div className="space-y-2.5 text-[12.5px]">
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Monthly usage", "الاستخدام الشهري")}
                    </div>
                    <div className="font-bold text-[#061426]">
                      {t(`${used} of ${limit} used`, `${used} من ${limit} مستخدم`)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Remaining allowance", "المتبقي")}
                    </div>
                    <div className="font-bold text-[#061426]">{remaining}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Limit control", "التحكم في الحد")}
                    </div>
                    <div className="font-bold text-[#061426]">
                      {selectedClient.limitEnabled
                        ? t("Limit on", "الحد مفعل")
                        : t("Limit off", "الحد متوقف")}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-extrabold text-[#061426]">
                    {t("Assisted requests", "الطلبات المساعدة")}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setOverrideLimit(limit);
                      setOverrideEnabled(selectedClient.limitEnabled);
                      setOverrideAssistedLimit(selectedClient.assistedLimit ?? 3);
                      setShowOverrideModal(true);
                    }}
                    className="px-3 py-1 rounded-[8px] border border-[#dbe3ef] bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] cursor-pointer"
                  >
                    {t("Edit limit", "تعديل الحد")}
                  </button>
                </div>
                <p className="text-[12px] text-[#64748b]">
                  {t(
                    "Requests created by our team on behalf of this client.",
                    "الطلبات المنشأة بواسطة فريقنا نيابةً عن هذا العميل."
                  )}
                </p>
                <div className="space-y-2 text-[12.5px]">
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("This month", "هذا الشهر")}
                    </div>
                    <div className="font-bold text-[#061426]">
                      {selectedClient.assistedUsed ?? 0} {t("of", "من")}{" "}
                      {selectedClient.assistedLimit ?? 3}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Created by", "بواسطة")}
                    </div>
                    <div className="font-bold text-[#061426]">
                      {t("Operations", "العمليات")}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Allowance Override Modal */}
        {showOverrideModal && (
          <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-[440px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
              <h3 className="text-[16px] font-extrabold text-[#061426]">
                {t("Override monthly allowance", "تعديل الحد الشهري للعميل")}
              </h3>

              <label className="flex items-center justify-between text-[13px] font-bold text-[#061426]">
                <span>{t("Enforce monthly limit", "تفعيل الحد الشهري")}</span>
                <input
                  type="checkbox"
                  checked={overrideEnabled}
                  onChange={(e) => setOverrideEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#0062e6]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3 text-[12px]">
                <div>
                  <label className="font-bold text-[#475569]">
                    {t("Monthly limit", "الحد الشهري")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={overrideLimit}
                    onChange={(e) =>
                      setOverrideLimit(Number(e.target.value) || 2)
                    }
                    className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#475569]">
                    {t("Assisted limit", "حد الطلبات المساعدة")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={overrideAssistedLimit}
                    onChange={(e) =>
                      setOverrideAssistedLimit(Number(e.target.value) || 3)
                    }
                    className="w-full h-10 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onUpdateAllowance(selectedClient.id, { used: 0 });
                      setShowOverrideModal(false);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="text-[12px] font-bold text-[#0062e6] hover:underline cursor-pointer"
                >
                  {t("Reset usage to 0", "تصفير الاستخدام")}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowOverrideModal(false)}
                    className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
                  >
                    {t("Cancel", "إلغاء")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onUpdateAllowance(selectedClient.id, {
                          limit: overrideLimit,
                          limitEnabled: overrideEnabled,
                          assistedLimit: overrideAssistedLimit,
                        });
                        setShowOverrideModal(false);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="h-9 px-5 rounded-[8px] bg-[#f3a126] text-[#061426] text-[12px] font-bold cursor-pointer"
                  >
                    {t("Save", "حفظ")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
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
          { label: t("Clients", "العملاء") },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
              {t("Client companies", "شركات العملاء")}
            </h1>
            <p className="text-[13px] text-[#64748b] mt-1">
              {t(
                "Registered clients, their monthly usage and account status.",
                "العملاء المسجلون، استخدامهم الشهري وحالة الحساب."
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onCreateRfqForClient()}
            className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold shadow-2xs cursor-pointer"
          >
            {t("Create RFQ", "إنشاء طلب")}
          </button>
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
                    {t("Contact", "جهة الاتصال")}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {t("Business domain", "نطاق الشركة")}
                  </th>
                  <th className="py-3.5 px-4 text-end">
                    {t("Monthly use", "الاستخدام الشهري")}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {t("Limit control", "التحكم في الحد")}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {t("Status", "الحالة")}
                  </th>
                  <th className="py-3.5 px-6 text-end"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f7]">
                {pagination.pageItems.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setSelectedClientId(c.id)}
                    className="hover:bg-[#f8fafc] cursor-pointer"
                  >
                    <td className="py-4 px-6">
                      <div className="font-bold text-[#061426]">{c.company}</div>
                      <div className="text-[11px] text-[#64748b] capitalize">
                        {c.clientType || t("Business", "شركة")} ·{" "}
                        {c.country || t("Egypt", "مصر")}
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="font-medium text-[#061426]">
                        {c.name || "—"}
                      </div>
                      <div className="text-[11px] text-[#64748b]">{c.email}</div>
                    </td>
                    <td className="py-4 px-4 text-[#334155]">
                      {extractDomain(c)}
                    </td>
                    <td className="py-4 px-4 text-end font-mono font-bold text-[#061426]">
                      {c.used ?? 0} / {c.limit ?? 2}
                    </td>
                    <td className="py-4 px-4 text-[#334155] font-medium">
                      {c.limitEnabled
                        ? t("Limit on", "الحد مفعل")
                        : t("Limit off", "الحد متوقف")}
                    </td>
                    <td className="py-4 px-4">{renderClientStatusPill(c)}</td>
                    <td className="py-4 px-6 text-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedClientId(c.id);
                        }}
                        className="text-[12.5px] font-bold text-[#0062e6] hover:underline cursor-pointer"
                      >
                        {t("View client", "عرض العميل")}
                      </button>
                    </td>
                  </tr>
                ))}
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
              itemLabelEn="clients"
              itemLabelAr="عميل"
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
