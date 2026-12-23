import React, { useMemo, useState } from "react";
import { RfqRecord } from "../../../types/domain";
import { ClientProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { formatAdminStageReference } from "../admin/AdminCommandCenterTab";
import { PaginationBar } from "../../../components/ui/PaginationBar";
import { usePagination } from "../../../hooks/usePagination";
import {
  OPS_GLASS_CARD_STYLE,
  OpsStatusBadge,
  formatShortDate,
} from "./operationsShared";

interface OperationsClientsReadOnlyViewProps {
  clients: ClientProfile[];
  rfqs: RfqRecord[];
  onCreateRfqForClient: (clientId?: string) => void;
  onOpenRfq: (rfq: RfqRecord) => void;
}

export function OperationsClientsReadOnlyView({
  clients,
  rfqs,
  onCreateRfqForClient,
  onOpenRfq,
}: OperationsClientsReadOnlyViewProps) {
  const { lang, t } = useLanguage();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const pagination = usePagination(clients, { initialPageSize: 12 });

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

  const clientStats = useMemo(() => {
    const total = clientRfqs.length;
    const converted = clientRfqs.filter((r) =>
      ["approved", "in_progress", "history"].includes(r.stage)
    ).length;
    return {
      total,
      converted,
      nonConverted: total - converted,
    };
  }, [clientRfqs]);

  const extractDomain = (c: ClientProfile) => {
    if (c.clientType === "personal") return "—";
    if (!c.email || !c.email.includes("@")) return "—";
    return c.email.split("@")[1] || "—";
  };

  const getStatusBadge = (c: ClientProfile) => {
    const limit = c.limit ?? 2;
    const used = c.used ?? 0;
    const limitOn = c.limitEnabled !== false;
    if (c.status === "suspended" || c.status === "blocked") {
      return (
        <OpsStatusBadge
          label={t("Suspended", "موقوف")}
          tone="danger"
        />
      );
    }
    if (c.status === "pending_approval") {
      return (
        <OpsStatusBadge
          label={t("Pending approval", "بانتظار الاعتماد")}
          tone="warning"
        />
      );
    }
    if (limitOn && used >= limit) {
      return (
        <OpsStatusBadge
          label={t("Limit reached", "تم بلوغ الحد")}
          tone="warning"
        />
      );
    }
    return <OpsStatusBadge label={t("Active", "نشط")} tone="success" />;
  };

  // Client Detail Read-Only View (Figma 413:2405)
  if (selectedClient) {
    return (
      <>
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
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-[28px] font-extrabold leading-[36px] tracking-[-0.01em] text-[#061426]">
                {selectedClient.company}
              </h1>
              <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
                {selectedClient.clientType === "personal"
                  ? t("Personal client", "عميل فرد")
                  : t("Business client", "عميل شركة")}{" "}
                · {selectedClient.country || t("Egypt", "مصر")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onCreateRfqForClient(selectedClient.id)}
              className="h-[44px] px-6 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c4] text-white text-[14px] font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
            >
              {t("Create request for this client", "إنشاء طلب لهذا العميل")}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              {/* Account card */}
              <div
                style={OPS_GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-4"
              >
                <h2 className="text-[16px] font-bold text-[#061426]">
                  {t("Account", "الحساب")}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Primary contact", "جهة الاتصال الرئيسية")}
                    </p>
                    <p className="text-[14px] font-bold text-[#061426]">
                      {selectedClient.name}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Business email", "البريد الإلكتروني")}
                    </p>
                    <p
                      dir="ltr"
                      className="text-[14px] font-bold text-[#061426] text-start break-all"
                    >
                      {selectedClient.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Country", "الدولة")}
                    </p>
                    <p className="text-[14px] font-bold text-[#061426]">
                      {selectedClient.country || t("Egypt", "مصر")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Verification", "التحقق")}
                    </p>
                    <p className="text-[14px] font-bold text-[#061426]">
                      {t("Business email verified", "البريد الإلكتروني موثق")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Account status", "حالة الحساب")}
                    </p>
                    <p className="text-[14px] font-bold text-[#061426] capitalize">
                      {selectedClient.status.replace(/_/g, " ")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Monthly usage", "الاستخدام الشهري")}
                    </p>
                    <p
                      dir="ltr"
                      className="font-mono text-[14px] font-bold text-[#061426] text-start"
                    >
                      {selectedClient.used ?? 0} /{" "}
                      {selectedClient.limit ?? 2}
                    </p>
                  </div>
                </div>
              </div>

              {/* RFQ History & Business */}
              <div
                style={OPS_GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-4"
              >
                <div>
                  <h2 className="text-[16px] font-bold text-[#061426]">
                    {t("RFQ history & business", "سجل الطلبات والأعمال")}
                  </h2>
                  <p className="text-[13px] font-medium text-[#182436] mt-0.5">
                    {t(
                      "Independent requests tracked with their current stage.",
                      "الطلبات المستقلة متتبعة حسب مرحلتها الحالية."
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-[14px] border border-[#fffffff2] bg-white/70 p-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#182436]">
                      {t("Total RFQs", "إجمالي الطلبات")}
                    </span>
                    <p className="text-[28px] font-extrabold text-[#061426] mt-1">
                      {clientStats.total}
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-[#fffffff2] bg-white/70 p-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#182436]">
                      {t("Converted", "المحولة")}
                    </span>
                    <p className="text-[28px] font-extrabold text-[#061426] mt-1">
                      {clientStats.converted}
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-[#fffffff2] bg-white/70 p-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#182436]">
                      {t("Non-converted", "غير المحولة")}
                    </span>
                    <p className="text-[28px] font-extrabold text-[#061426] mt-1">
                      {clientStats.nonConverted}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-[14px] border border-[#fffffff2] bg-white/65">
                  <table className="w-full min-w-[520px] border-collapse text-start">
                    <thead>
                      <tr className="bg-[#f2f5fa] border-b border-[#d0d9e6] text-[12px] font-semibold text-[#182436]">
                        <th className="py-3 px-4 text-start w-[150px]">
                          {t("Reference", "المرجع")}
                        </th>
                        <th className="py-3 px-4 text-start">
                          {t("Route", "المسار")}
                        </th>
                        <th className="py-3 px-4 text-start w-[140px]">
                          {t("Stage", "المرحلة")}
                        </th>
                        <th className="py-3 px-4 text-start w-[130px]">
                          {t("Updated", "التحديث")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d0d9e6]">
                      {clientRfqs.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-8 px-4 text-center text-[13px] text-[#4e5e75]"
                          >
                            {t("No requests yet.", "لا توجد طلبات حتى الآن.")}
                          </td>
                        </tr>
                      ) : (
                        clientRfqs.map((r) => (
                          <tr
                            key={r.id}
                            onClick={() => onOpenRfq(r)}
                            className="hover:bg-white/70 cursor-pointer transition-colors"
                          >
                            <td className="py-3 px-4">
                              <span
                                dir="ltr"
                                className="font-mono text-[13px] font-medium text-[#0050c4]"
                              >
                                {formatAdminStageReference(r)}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-[13px] font-medium text-[#061426]">
                              <div>
                                <span className="text-[12px] font-semibold text-[#4e5e75] me-1">
                                  {t("From", "من")}
                                </span>
                                {r.origin}
                              </div>
                              <div>
                                <span className="text-[12px] font-semibold text-[#4e5e75] me-1">
                                  {t("To", "إلى")}
                                </span>
                                {r.destination}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <OpsStatusBadge
                                label={r.stage.replace("_", " ")}
                                tone="success"
                              />
                            </td>
                            <td className="py-3 px-4 text-[13px] text-[#4e5e75]">
                              {formatShortDate(r.createdAt, lang)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Side column: Read-only notice */}
            <div
              style={OPS_GLASS_CARD_STYLE}
              className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
            >
              <h2 className="text-[16px] font-bold text-[#061426]">
                {t("Allowance & Controls", "الحد الشهري والتحكم")}
              </h2>
              <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
                {t(
                  "Monthly request limits and account status changes are read-only for Operations. Contact Admin for allowance overrides or suspension changes.",
                  "الحد الشهري للطلبات وتغييرات حالة الحساب للعرض فقط في حساب العمليات. تواصل مع الإدارة لتعديل الحدود أو الحالة."
                )}
              </p>
            </div>
          </div>
        </div>
      </>
    );
  }

  // Clients List Read-Only View (Figma 413:1574)
  return (
    <>
      <AdminSubHeaderBar
        breadcrumbs={[
          { label: t("Operations", "العمليات") },
          { label: t("Clients", "العملاء") },
        ]}
      />
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-[28px] font-extrabold leading-[36px] tracking-[-0.01em] text-[#061426]">
              {t("Client companies", "شركات العملاء")}
            </h1>
            <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
              {t(
                "Registered clients, their monthly usage and account status.",
                "العملاء المسجلون، استخدامهم الشهري وحالة الحساب."
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onCreateRfqForClient()}
            className="h-[44px] px-6 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c4] text-white text-[14px] font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
          >
            {t("Create RFQ", "إنشاء طلب")}
          </button>
        </div>

        <div
          style={OPS_GLASS_CARD_STYLE}
          className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-start">
              <thead>
                <tr className="bg-[#f2f5fa] border-b border-[#d0d9e6] text-[12px] font-semibold leading-[16px] text-[#182436]">
                  <th className="py-3 px-4 text-start">
                    {t("Company", "الشركة")}
                  </th>
                  <th className="py-3 px-4 text-start w-[220px]">
                    {t("Contact", "جهة الاتصال")}
                  </th>
                  <th className="py-3 px-4 text-start w-[170px]">
                    {t("Business domain", "نطاق العمل")}
                  </th>
                  <th className="py-3 px-4 text-end w-[120px]">
                    {t("Monthly use", "الاستخدام الشهري")}
                  </th>
                  <th className="py-3 px-4 text-start w-[140px]">
                    {t("Limit control", "التحكم بالحد")}
                  </th>
                  <th className="py-3 px-4 text-start w-[160px]">
                    {t("Status", "الحالة")}
                  </th>
                  <th className="py-3 px-4 text-end w-[140px]" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d0d9e6] bg-white/55">
                {pagination.pageItems.map((c) => {
                  const limitOn = c.limitEnabled !== false;
                  const used = c.used ?? 0;
                  const limit = c.limit ?? 2;
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-white/75 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="text-[14px] font-medium text-[#061426]">
                          {c.company}
                        </div>
                        <div className="text-[12px] font-semibold text-[#4e5e75]">
                          {c.clientType === "personal"
                            ? t("Personal", "فردي")
                            : t("Business", "شركة")}{" "}
                          · {c.country || t("Egypt", "مصر")}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[14px] font-medium text-[#061426]">
                          {c.name}
                        </div>
                        <div
                          dir="ltr"
                          className="text-[12px] font-semibold text-[#4e5e75] text-start"
                        >
                          {c.email}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[14px] font-medium text-[#061426]">
                        {extractDomain(c)}
                      </td>
                      <td className="py-3 px-4 text-end">
                        <span
                          dir="ltr"
                          className="font-mono text-[14px] font-medium text-[#061426]"
                        >
                          {used} / {limit}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[14px] font-medium text-[#061426]">
                        {limitOn
                          ? t("Limit on", "مفعّل")
                          : t("Limit off", "معطّل")}
                      </td>
                      <td className="py-3 px-4">{getStatusBadge(c)}</td>
                      <td className="py-3 px-4 text-end">
                        <button
                          type="button"
                          onClick={() => setSelectedClientId(c.id)}
                          className="h-[40px] px-5 rounded-[8px] text-[14px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 transition-colors cursor-pointer"
                        >
                          {t("View client", "عرض العميل")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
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
              itemLabelEn="clients"
              itemLabelAr="عميل"
            />
          </div>
        </div>
      </div>
    </>
  );
}
