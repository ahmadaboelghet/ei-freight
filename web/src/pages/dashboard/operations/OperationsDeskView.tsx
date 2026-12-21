import React, { useMemo } from "react";
import { RfqRecord } from "../../../types/domain";
import { ClientProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { formatAdminStageReference } from "../admin/AdminCommandCenterTab";
import {
  OPS_GLASS_CARD_STYLE,
  OpsBanner,
  OpsStatusBadge,
  formatShortDate,
  getCreatedByLabel,
  getOpsRfqStatusMeta,
  isExternalClientRfq,
  isStaffCreatedRfq,
} from "./operationsShared";

interface OperationsDeskViewProps {
  rfqs: RfqRecord[];
  clients: ClientProfile[];
  onCreateRequest: () => void;
  onViewAllPipeline: () => void;
  onOpenAmendments: () => void;
  onOpenRfq: (rfq: RfqRecord) => void;
}

export function OperationsDeskView({
  rfqs,
  clients,
  onCreateRequest,
  onViewAllPipeline,
  onOpenAmendments,
  onOpenRfq,
}: OperationsDeskViewProps) {
  const { lang, t } = useLanguage();

  const stats = useMemo(() => {
    const activeClients = clients.filter((c) => c.status === "approved").length;
    const openRfqs = rfqs.filter((r) => r.stage !== "history").length;
    const createdByStaff = rfqs.filter((r) => isStaffCreatedRfq(r)).length;
    return { activeClients, openRfqs, createdByStaff };
  }, [clients, rfqs]);

  const amendmentCounts = useMemo(() => {
    let pendingAuth = 0;
    let pendingReview = 0;
    let returned = 0;
    rfqs.forEach((r) => {
      const st = r.amendmentRequest?.status;
      if (st === "pending_authorization") pendingAuth += 1;
      else if (st === "pending_review") pendingReview += 1;
      else if (st === "returned_for_correction") returned += 1;
    });
    const total = pendingAuth + pendingReview + returned;
    return { pendingAuth, pendingReview, returned, total };
  }, [rfqs]);

  const recentRfqs = useMemo(() => {
    return [...rfqs]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 6);
  }, [rfqs]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Page Header (Figma 413:411) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[28px] font-extrabold leading-[36px] tracking-[-0.01em] text-[#061426]">
            {t("Operations desk", "مكتب العمليات")}
          </h1>
          <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
            {t(
              "Authorized internal account for client-assisted RFQs.",
              "حساب داخلي معتمد لإنشاء ومتابعة طلبات الشحن نيابة عن العملاء."
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateRequest}
          className="h-[44px] px-6 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c4] text-white text-[14px] font-bold leading-[22px] transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
        >
          {t("Create request", "إنشاء طلب")}
        </button>
      </div>

      {/* Amendments Callout (Figma 4392:8568) */}
      {amendmentCounts.total > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 min-w-0">
            <OpsBanner
              tone="warning"
              title={t(
                `${amendmentCounts.total} amendment requests need action`,
                `${amendmentCounts.total} طلبات تعديل تحتاج إلى إجراء`
              )}
              message={t(
                `${amendmentCounts.pendingAuth} waiting for authorization · ${amendmentCounts.pendingReview} waiting for review · ${amendmentCounts.returned} returned to the client.`,
                `${amendmentCounts.pendingAuth} بانتظار التفويض · ${amendmentCounts.pendingReview} بانتظار المراجعة · ${amendmentCounts.returned} معاد للعميل.`
              )}
            />
          </div>
          <button
            type="button"
            onClick={onOpenAmendments}
            className="h-[44px] px-6 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c4] text-white text-[14px] font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
          >
            {t("Open amendment requests", "فتح طلبات التعديل")}
          </button>
        </div>
      )}

      {/* 3 KPI Stat Cards (Figma 413:432) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          style={OPS_GLASS_CARD_STYLE}
          className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] flex flex-col gap-2"
        >
          <span className="text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase text-[#182436]">
            {t("Active clients", "العملاء النشطون")}
          </span>
          <span className="text-[32px] font-extrabold leading-[40px] tracking-[-0.015em] text-[#061426]">
            {stats.activeClients}
          </span>
          <span className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
            {t("Available for assisted requests", "متاحون للطلبات المدعومة")}
          </span>
        </div>

        <div
          style={OPS_GLASS_CARD_STYLE}
          className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] flex flex-col gap-2"
        >
          <span className="text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase text-[#182436]">
            {t("Open RFQs", "الطلبات المفتوحة")}
          </span>
          <span className="text-[32px] font-extrabold leading-[40px] tracking-[-0.015em] text-[#061426]">
            {stats.openRfqs}
          </span>
          <span className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
            {t("Operations pipeline", "مسار العمليات")}
          </span>
        </div>

        <div
          style={OPS_GLASS_CARD_STYLE}
          className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] flex flex-col gap-2"
        >
          <span className="text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase text-[#182436]">
            {t("Created by staff", "أنشئت بواسطة الموظفين")}
          </span>
          <span className="text-[32px] font-extrabold leading-[40px] tracking-[-0.015em] text-[#061426]">
            {stats.createdByStaff}
          </span>
          <span className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
            {t("Internal audit trail", "سجل التدقيق الداخلي")}
          </span>
        </div>
      </div>

      {/* Recent Freight Requests Card (Figma 413:445) */}
      <div
        style={OPS_GLASS_CARD_STYLE}
        className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
            {t("Recent freight requests", "أحدث طلبات الشحن")}
          </h2>
          <button
            type="button"
            onClick={onViewAllPipeline}
            className="h-[40px] px-5 rounded-[8px] text-[14px] font-bold leading-[22px] text-[#0050c4] hover:bg-[#0050c4]/8 transition-colors cursor-pointer"
          >
            {t("View all", "عرض الكل")}
          </button>
        </div>

        <div className="overflow-x-auto rounded-[14px] border border-[#fffffff2] bg-white/65">
          <table className="w-full min-w-[820px] border-collapse text-start">
            <thead>
              <tr className="bg-[#f2f5fa] border-b border-[#d0d9e6] text-[12px] font-semibold leading-[16px] text-[#182436]">
                <th className="py-3 px-4 text-start w-[160px]">
                  {t("Reference", "المرجع")}
                </th>
                <th className="py-3 px-4 text-start w-[220px]">
                  {t("Client", "العميل")}
                </th>
                <th className="py-3 px-4 text-start">
                  {t("Route", "المسار")}
                </th>
                <th className="py-3 px-4 text-start w-[180px]">
                  {t("Created by", "أنشئ بواسطة")}
                </th>
                <th className="py-3 px-4 text-start w-[190px]">
                  {t("Status", "الحالة")}
                </th>
                <th className="py-3 px-4 text-end w-[110px]" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d0d9e6]">
              {recentRfqs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 px-4 text-center text-[13px] font-medium text-[#4e5e75]"
                  >
                    {t(
                      "No freight requests yet.",
                      "لا توجد طلبات شحن حتى الآن."
                    )}
                  </td>
                </tr>
              ) : (
                recentRfqs.map((r) => {
                  const refCode = formatAdminStageReference(r);
                  const statusMeta = getOpsRfqStatusMeta(r, t);
                  const isExternal = isExternalClientRfq(r);
                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-white/60 transition-colors"
                    >
                      <td className="py-3 px-4 align-middle">
                        <div className="flex flex-col">
                          <span
                            dir="ltr"
                            className="font-mono text-[13px] font-medium leading-[18px] text-[#0050c4] text-start"
                          >
                            {refCode}
                          </span>
                          <span className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                            {formatShortDate(r.createdAt, lang)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 align-middle">
                        <div className="flex flex-col">
                          <span className="text-[14px] font-medium leading-[22px] text-[#061426]">
                            {r.clientCompany || r.clientName || "—"}
                          </span>
                          {isExternal && (
                            <span className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                              {t("External client", "عميل خارجي")}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-middle">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[12px] font-semibold leading-[16px] text-[#4e5e75] shrink-0">
                              {t("From", "من")}
                            </span>
                            <span className="text-[13px] font-medium leading-[18px] text-[#061426] truncate">
                              {r.origin || "—"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[12px] font-semibold leading-[16px] text-[#4e5e75] shrink-0">
                              {t("To", "إلى")}
                            </span>
                            <span className="text-[13px] font-medium leading-[18px] text-[#061426] truncate">
                              {r.destination || "—"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 align-middle">
                        <span className="text-[14px] font-medium leading-[22px] text-[#061426]">
                          {getCreatedByLabel(r, t)}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-middle">
                        <OpsStatusBadge
                          label={statusMeta.label}
                          tone={statusMeta.tone}
                        />
                      </td>
                      <td className="py-3 px-4 align-middle text-end">
                        <button
                          type="button"
                          onClick={() => onOpenRfq(r)}
                          className="h-[40px] px-5 rounded-[8px] text-[14px] font-bold leading-[22px] text-[#0050c4] hover:bg-[#0050c4]/8 transition-colors cursor-pointer"
                        >
                          {t("Open", "فتح")}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
