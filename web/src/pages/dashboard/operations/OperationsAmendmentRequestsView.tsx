import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AmendmentRequestStatus, RfqRecord } from "../../../types/domain";
import { processClientAmendmentDecision } from "../../../services/rfqService";
import { useAuth } from "../../../contexts/AuthContext";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { formatAdminStageReference } from "../admin/AdminCommandCenterTab";
import {
  OPS_GLASS_CARD_STYLE,
  OpsBanner,
  OpsStatusBadge,
  formatShortDate,
} from "./operationsShared";

interface OperationsAmendmentRequestsViewProps {
  rfqs: RfqRecord[];
  onOpenRfq?: (rfq: RfqRecord) => void;
}

type AmendmentTabKey =
  | "pending_authorization"
  | "pending_review"
  | "returned_for_correction"
  | "closed";

type DialogKind =
  | null
  | "reject_request"
  | "return_correction"
  | "reject_amendment"
  | "approve_publish";

function getEffectiveAmendmentStatus(rfq: RfqRecord): AmendmentRequestStatus | null {
  if (rfq.amendmentRequest?.status) return rfq.amendmentRequest.status;
  if (rfq.amendment) return "published";
  return null;
}

export function OperationsAmendmentRequestsView({
  rfqs,
}: OperationsAmendmentRequestsViewProps) {
  const { user } = useAuth();
  const { lang, isArabic, t } = useLanguage();

  const [activeTab, setActiveTab] = useState<AmendmentTabKey>(
    "pending_authorization"
  );
  const [selectedRfqId, setSelectedRfqId] = useState<string | null>(null);
  const [reviewViewMode, setReviewViewMode] = useState<"changed" | "full">(
    "changed"
  );
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [dialogNote, setDialogNote] = useState("");
  const [busy, setBusy] = useState(false);

  const amendmentRfqs = useMemo(
    () =>
      rfqs.filter((r) => getEffectiveAmendmentStatus(r) !== null),
    [rfqs]
  );

  const counts = useMemo(() => {
    let pendingAuth = 0;
    let pendingReview = 0;
    let returned = 0;
    let closed = 0;
    amendmentRfqs.forEach((r) => {
      const st = getEffectiveAmendmentStatus(r);
      if (st === "pending_authorization" || st === "editing_approved") {
        pendingAuth += 1;
      } else if (st === "pending_review") {
        pendingReview += 1;
      } else if (st === "returned_for_correction") {
        returned += 1;
      } else {
        closed += 1;
      }
    });
    return { pendingAuth, pendingReview, returned, closed };
  }, [amendmentRfqs]);

  const filteredList = useMemo(() => {
    return amendmentRfqs.filter((r) => {
      const st = getEffectiveAmendmentStatus(r);
      if (activeTab === "pending_authorization") {
        return st === "pending_authorization" || st === "editing_approved";
      }
      if (activeTab === "pending_review") return st === "pending_review";
      if (activeTab === "returned_for_correction") {
        return st === "returned_for_correction";
      }
      return st === "published" || st === "rejected";
    });
  }, [amendmentRfqs, activeTab]);

  const selectedRfq = useMemo(
    () =>
      selectedRfqId
        ? amendmentRfqs.find((r) => r.id === selectedRfqId) || null
        : null,
    [amendmentRfqs, selectedRfqId]
  );

  const actorName = user?.displayName || "Operations";

  const renderAmendmentStatusBadge = (st: AmendmentRequestStatus | null) => {
    if (st === "pending_authorization") {
      return (
        <OpsStatusBadge
          label={t("Pending authorization", "بانتظار التفويض")}
          tone="warning"
        />
      );
    }
    if (st === "editing_approved") {
      return (
        <OpsStatusBadge
          label={t("Editing approved", "تم السماح بالتعديل")}
          tone="info"
        />
      );
    }
    if (st === "pending_review") {
      return (
        <OpsStatusBadge
          label={t("Pending review", "بانتظار المراجعة")}
          tone="warning"
        />
      );
    }
    if (st === "returned_for_correction") {
      return (
        <OpsStatusBadge
          label={t("Returned for correction", "معاد للتصحيح")}
          tone="danger"
        />
      );
    }
    if (st === "rejected") {
      return (
        <OpsStatusBadge label={t("Rejected", "مرفوض")} tone="danger" />
      );
    }
    return (
      <OpsStatusBadge label={t("Published", "منشور")} tone="success" />
    );
  };

  const handleAction = async (
    decision:
      | "approve_editing"
      | "reject_request"
      | "return_for_correction"
      | "reject_amendment"
      | "approve_publish",
    note?: string
  ) => {
    if (!selectedRfq) return;
    setBusy(true);
    try {
      await processClientAmendmentDecision(selectedRfq.id, decision, {
        actorName,
        note,
      });
      setDialog(null);
      setDialogNote("");
    } finally {
      setBusy(false);
    }
  };

  // ────────────────────────────────────────────────────────────
  // DETAIL WORKSPACE (Stages 03, 04, 06, 06b, 10)
  // ────────────────────────────────────────────────────────────
  if (selectedRfq) {
    const st = getEffectiveAmendmentStatus(selectedRfq);
    const req = selectedRfq.amendmentRequest;
    const refCode = formatAdminStageReference(selectedRfq);
    const currentVersion = selectedRfq.versionNumber || 1;
    const proposedVersion = req?.proposedVersion || currentVersion + 1;
    const versionStr = String(currentVersion).padStart(2, "0");
    const nextVersionStr = String(proposedVersion).padStart(2, "0");
    const changes =
      req?.proposedChanges || selectedRfq.amendment?.changedFields || [];

    // Stage 10: Published Version + Offer Revision Status (Figma 4393:10737)
    if (st === "published") {
      const quotes = selectedRfq.quotes || [];
      const pendingReconf = quotes.filter(
        (q) => q.revisionStatus === "pending_reconfirmation"
      ).length;
      const reconfirmed = quotes.filter(
        (q) => q.revisionStatus === "reconfirmed"
      ).length;
      const updated = quotes.filter(
        (q) => q.revisionStatus === "updated"
      ).length;

      return (
        <>
          <AdminSubHeaderBar
            breadcrumbs={[
              {
                label: t("Amendment requests", "طلبات التعديل"),
                onClick: () => setSelectedRfqId(null),
              },
              { label: `${refCode} · ${t("Version", "الإصدار")} ${versionStr}` },
            ]}
          />
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[28px] font-extrabold text-[#142033]">
                  {refCode} · {t("Version", "الإصدار")} {versionStr}{" "}
                  {t("published", "منشور")}
                </h1>
                {renderAmendmentStatusBadge("published")}
              </div>
              <p className="text-[14px] font-medium text-[#4e5e75]">
                {t("Published", "تم النشر")}{" "}
                {selectedRfq.amendment?.publishedAtEn ||
                  formatShortDate(req?.reviewedAt, lang)}{" "}
                {t("by", "بواسطة")} {req?.reviewedBy || actorName} (
                {t("Operations", "العمليات")}) ·{" "}
                {t(
                  `client and ${quotes.length} providers notified`,
                  `تم إشعار العميل و${quotes.length} مزودي خدمة`
                )}
              </p>
            </div>

            {/* Offer Revision Status Card */}
            <div
              style={OPS_GLASS_CARD_STYLE}
              className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-4"
            >
              <div>
                <h2 className="text-[18px] font-bold text-[#142033]">
                  {t("Offer revision status", "حالة مراجعة العروض")}
                </h2>
                <p className="text-[13px] font-medium text-[#4e5e75] mt-0.5">
                  {t(
                    `Existing offers are kept. Each must be reconfirmed or updated against Version ${versionStr}. Separate from the commercial offer status.`,
                    `يتم الاحتفاظ بالعروض الحالية، ويجب إعادة تأكيد أو تحديث كل عرض وفق الإصدار ${versionStr}.`
                  )}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  {
                    label: t("Total offers", "إجمالي العروض"),
                    val: quotes.length,
                  },
                  {
                    label: t("Pending reconfirmation", "بانتظار إعادة التأكيد"),
                    val: pendingReconf,
                  },
                  {
                    label: t("Reconfirmed", "تمت إعادة التأكيد"),
                    val: reconfirmed,
                  },
                  { label: t("Updated", "محدّث"), val: updated },
                  {
                    label: t("Providers not responded", "لم يستجب المزودون"),
                    val: pendingReconf,
                  },
                ].map((fact) => (
                  <div
                    key={fact.label}
                    className="bg-white border border-[#e3e8f0] rounded-[12px] px-3.5 py-3"
                  >
                    <p className="text-[12px] font-medium text-[#4e5e75]">
                      {fact.label}
                    </p>
                    <p className="text-[15px] font-bold text-[#142033] mt-0.5">
                      {fact.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-start">
                  <thead>
                    <tr className="border-b border-[#e3e8f0] text-[12px] font-semibold text-[#4e5e75]">
                      <th className="py-2 text-start w-[140px]">
                        {t("Offer", "العرض")}
                      </th>
                      <th className="py-2 text-start w-[220px]">
                        {t("Provider", "مزود الخدمة")}
                      </th>
                      <th className="py-2 text-start w-[180px]">
                        {t("Commercial status", "الحالة التجارية")}
                      </th>
                      <th className="py-2 text-start w-[240px]">
                        {t("Revision status", "حالة المراجعة")}
                      </th>
                      <th className="py-2 text-start w-[140px]">
                        {t("Request version", "إصدار الطلب")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e3e8f0]">
                    {quotes.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-6 text-center text-[13px] text-[#4e5e75]"
                        >
                          {t("No offers submitted yet.", "لا توجد عروض مقدمة بعد.")}
                        </td>
                      </tr>
                    ) : (
                      quotes.map((q, i) => (
                        <tr key={q.id}>
                          <td className="py-3 text-[14px] font-bold text-[#142033]">
                            {t(`Offer #${i + 1}`, `عرض #${i + 1}`)}
                          </td>
                          <td className="py-3 text-[14px] font-medium text-[#142033]">
                            {q.providerCompany}
                          </td>
                          <td className="py-3">
                            <OpsStatusBadge
                              label={q.status}
                              tone={
                                q.status === "selected" ? "success" : "neutral"
                              }
                            />
                          </td>
                          <td className="py-3">
                            <OpsStatusBadge
                              label={
                                q.revisionStatus === "reconfirmed"
                                  ? t("Reconfirmed", "مؤكد")
                                  : q.revisionStatus === "updated"
                                  ? t("Updated", "محدّث")
                                  : t(
                                      "Pending reconfirmation",
                                      "بانتظار إعادة التأكيد"
                                    )
                              }
                              tone={
                                q.revisionStatus === "reconfirmed" ||
                                q.revisionStatus === "updated"
                                  ? "success"
                                  : "warning"
                              }
                            />
                          </td>
                          <td className="py-3 text-[14px] font-medium text-[#142033]">
                            {t("Version", "إصدار")}{" "}
                            {String(
                              q.reconfirmedVersion ||
                                q.submittedAgainstVersion ||
                                1
                            ).padStart(2, "0")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* History + Audit */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div
                style={OPS_GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
              >
                <h2 className="text-[18px] font-bold text-[#142033]">
                  {t("Request version history", "سجل إصدارات الطلب")}
                </h2>
                <div className="divide-y divide-[#e3e8f0]">
                  {(selectedRfq.versionHistory || []).map((vh) => (
                    <div key={vh.version} className="py-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[14px] font-bold text-[#142033]">
                          {t("Version", "الإصدار")}{" "}
                          {String(vh.version).padStart(2, "0")}
                        </span>
                        <span className="text-[12px] font-semibold text-[#4e5e75]">
                          {vh.changedFields?.length || 0}{" "}
                          {t("fields changed", "حقول معدّلة")}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#4e5e75]">
                        {formatShortDate(vh.createdAt, lang)} · {vh.editedBy}
                      </p>
                    </div>
                  ))}
                  <div className="py-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[14px] font-bold text-[#142033]">
                        {t("Version 01", "الإصدار 01")}
                      </span>
                      <span className="text-[12px] font-semibold text-[#4e5e75]">
                        {t("Original", "الأصلي")}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#4e5e75]">
                      {formatShortDate(selectedRfq.createdAt, lang)} ·{" "}
                      {t("Original request", "الطلب الأصلي")}
                    </p>
                  </div>
                </div>
              </div>

              <div
                style={OPS_GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
              >
                <h2 className="text-[18px] font-bold text-[#142033]">
                  {t(
                    "Amendment audit trail (internal)",
                    "سجل تدقيق التعديلات (داخلي)"
                  )}
                </h2>
                <div className="space-y-2.5">
                  {(selectedRfq.amendmentAuditTrail || []).map((ev) => (
                    <p
                      key={ev.id}
                      className="text-[13px] font-medium text-[#2c3a50]"
                    >
                      {formatShortDate(ev.timestamp, lang)} ·{" "}
                      {lang === "ar" ? ev.textAr : ev.textEn}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      );
    }

    // Stage 06 & 06b: Amendment Review (Changed Fields + Full Request Versions)
    if (st === "pending_review" || st === "returned_for_correction") {
      return (
        <>
          <AdminSubHeaderBar
            breadcrumbs={[
              {
                label: t("Amendment requests", "طلبات التعديل"),
                onClick: () => setSelectedRfqId(null),
              },
              { label: `${t("Amendment review", "مراجعة التعديل")} · ${refCode}` },
            ]}
          />
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-[28px] font-extrabold text-[#142033]">
                    {t("Amendment review", "مراجعة التعديل")} · {refCode}
                  </h1>
                  {renderAmendmentStatusBadge(st)}
                </div>
                <p className="text-[14px] font-medium text-[#4e5e75]">
                  {selectedRfq.clientCompany} · {selectedRfq.clientName} ·{" "}
                  {selectedRfq.mode.toUpperCase()} ·{" "}
                  {formatShortDate(req?.submittedAt || selectedRfq.createdAt, lang)}
                </p>
              </div>

              {st === "pending_review" && (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDialogNote("");
                      setDialog("reject_amendment");
                    }}
                    className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#b42318] text-[14px] font-bold text-[#b42318] hover:bg-[#fdeceb] cursor-pointer"
                  >
                    {t("Reject Amendment", "رفض التعديل")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDialogNote("");
                      setDialog("return_correction");
                    }}
                    className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
                  >
                    {t("Return for Correction", "إعادة للتصحيح")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDialog("approve_publish")}
                    className="h-[44px] px-6 rounded-[8px] bg-[#f1a037] hover:bg-[#e08f26] text-[#061529] text-[14px] font-bold cursor-pointer"
                  >
                    {t("Approve & Publish", "اعتماد ونشر")}
                  </button>
                </div>
              )}
            </div>

            {/* 4 Fact Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white border border-[#e3e8f0] rounded-[12px] px-3.5 py-3">
                <p className="text-[12px] font-medium text-[#4e5e75]">
                  {t("Previous version", "الإصدار السابق")}
                </p>
                <p className="text-[15px] font-bold text-[#142033] mt-0.5">
                  {t("Version", "الإصدار")} {versionStr} ({t("published", "منشور")})
                </p>
              </div>
              <div className="bg-white border border-[#e3e8f0] rounded-[12px] px-3.5 py-3">
                <p className="text-[12px] font-medium text-[#4e5e75]">
                  {t("Proposed version", "الإصدار المقترح")}
                </p>
                <p className="text-[15px] font-bold text-[#142033] mt-0.5">
                  {t("Version", "الإصدار")} {nextVersionStr}
                </p>
              </div>
              <div className="bg-white border border-[#e3e8f0] rounded-[12px] px-3.5 py-3">
                <p className="text-[12px] font-medium text-[#4e5e75]">
                  {t("Changed fields", "الحقول المعدلة")}
                </p>
                <p className="text-[15px] font-bold text-[#142033] mt-0.5">
                  {changes.length}
                </p>
              </div>
              <div className="bg-white border border-[#e3e8f0] rounded-[12px] px-3.5 py-3">
                <p className="text-[12px] font-medium text-[#4e5e75]">
                  {t("Submitted", "تاريخ التقديم")}
                </p>
                <p className="text-[15px] font-bold text-[#142033] mt-0.5">
                  {formatShortDate(req?.submittedAt || selectedRfq.createdAt, lang)}
                </p>
              </div>
            </div>

            {req?.reason && (
              <p className="text-[14px] font-medium text-[#2c3a50]">
                {t("Client’s reason:", "سبب العميل:")} “{req.reason}”
              </p>
            )}

            {/* Toggle Row */}
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-[#e3e8f0]">
              <button
                type="button"
                onClick={() => setReviewViewMode("changed")}
                className={`px-3.5 py-1.5 rounded-full text-[13px] cursor-pointer ${
                  reviewViewMode === "changed"
                    ? "bg-[#edf5ff] border border-[#2f6bff] font-bold text-[#142033]"
                    : "font-semibold text-[#4e5e75]"
                }`}
              >
                {t(
                  `Changed fields only (${changes.length})`,
                  `الحقول المعدلة فقط (${changes.length})`
                )}
              </button>
              <button
                type="button"
                onClick={() => setReviewViewMode("full")}
                className={`px-3.5 py-1.5 rounded-full text-[13px] cursor-pointer ${
                  reviewViewMode === "full"
                    ? "bg-[#edf5ff] border border-[#2f6bff] font-bold text-[#142033]"
                    : "font-semibold text-[#4e5e75]"
                }`}
              >
                {t("Full request versions", "مقارنة الإصدارين بالكامل")}
              </button>
            </div>

            {reviewViewMode === "changed" ? (
              <div
                style={OPS_GLASS_CARD_STYLE}
                className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
              >
                {changes.length === 0 ? (
                  <p className="text-[13px] text-[#4e5e75]">
                    {t("No field differences recorded.", "لا توجد تغييرات مسجلة.")}
                  </p>
                ) : (
                  changes.map((c, idx) => (
                    <div
                      key={`${c.fieldEn}-${idx}`}
                      className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center py-2.5 border-b border-[#e3e8f0] last:border-b-0"
                    >
                      <span className="text-[14px] font-bold text-[#142033]">
                        {lang === "ar" ? c.fieldAr : c.fieldEn}
                      </span>
                      <span className="text-[13px] text-[#4e5e75] line-through">
                        {lang === "ar" ? c.previousAr : c.previousEn}
                      </span>
                      <span className="text-[14px] font-semibold text-[#0050c4]">
                        {lang === "ar" ? c.updatedAr : c.updatedEn}
                      </span>
                      <div className="md:text-end">
                        <OpsStatusBadge
                          label={
                            c.type === "added"
                              ? t("Added", "مضاف")
                              : c.type === "removed"
                              ? t("Removed", "محذوف")
                              : t("Modified", "معدّل")
                          }
                          tone={c.type === "added" ? "success" : "info"}
                        />
                      </div>
                    </div>
                  ))
                )}
                <p className="text-[12px] font-medium text-[#4e5e75] pt-1">
                  {t(
                    `Previous = published Version ${versionStr} · Proposed = Version ${nextVersionStr} (not visible to providers until published)`,
                    `السابق = الإصدار المنشور ${versionStr} · المقترح = الإصدار ${nextVersionStr} (لا يظهر للمزودين حتى النشر)`
                  )}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div
                  style={OPS_GLASS_CARD_STYLE}
                  className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
                >
                  <h3 className="text-[16px] font-bold text-[#142033]">
                    {t("Version", "الإصدار")} {versionStr} ({t("published", "منشور")})
                  </h3>
                  <div className="space-y-2 text-[13px]">
                    <p>
                      <span className="text-[#4e5e75] me-2">
                        {t("Route:", "المسار:")}
                      </span>
                      <span className="font-semibold text-[#142033]">
                        {selectedRfq.origin} → {selectedRfq.destination}
                      </span>
                    </p>
                    <p>
                      <span className="text-[#4e5e75] me-2">
                        {t("Cargo:", "البضاعة:")}
                      </span>
                      <span className="font-semibold text-[#142033]">
                        {selectedRfq.cargo} · {selectedRfq.weight}
                      </span>
                    </p>
                    <p>
                      <span className="text-[#4e5e75] me-2">
                        {t("Incoterm:", "شرط التسليم:")}
                      </span>
                      <span className="font-semibold text-[#142033]">
                        {selectedRfq.incoterm || "—"}
                      </span>
                    </p>
                  </div>
                </div>
                <div
                  style={OPS_GLASS_CARD_STYLE}
                  className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
                >
                  <h3 className="text-[16px] font-bold text-[#142033]">
                    {t("Version", "الإصدار")} {nextVersionStr} ({t("proposed", "مقترح")})
                  </h3>
                  <div className="space-y-2 text-[13px]">
                    <p>
                      <span className="text-[#4e5e75] me-2">
                        {t("Route:", "المسار:")}
                      </span>
                      <span className="font-semibold text-[#0050c4]">
                        {req?.proposedSnapshot?.origin || selectedRfq.origin} →{" "}
                        {req?.proposedSnapshot?.destination ||
                          selectedRfq.destination}
                      </span>
                    </p>
                    <p>
                      <span className="text-[#4e5e75] me-2">
                        {t("Cargo:", "البضاعة:")}
                      </span>
                      <span className="font-semibold text-[#0050c4]">
                        {req?.proposedSnapshot?.cargo || selectedRfq.cargo} ·{" "}
                        {req?.proposedSnapshot?.weight || selectedRfq.weight}
                      </span>
                    </p>
                    <p>
                      <span className="text-[#4e5e75] me-2">
                        {t("Incoterm:", "شرط التسليم:")}
                      </span>
                      <span className="font-semibold text-[#0050c4]">
                        {req?.proposedSnapshot?.incoterm ||
                          selectedRfq.incoterm ||
                          "—"}
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            )}

            <OpsBanner
              tone="info"
              title={t(
                "Unapproved changes stay hidden",
                "التغييرات غير المعتمدة تبقى مخفية"
              )}
              message={t(
                `Providers keep seeing Version ${versionStr} until you approve and publish.`,
                `يستمر المزودون في رؤية الإصدار ${versionStr} حتى تقوم بالاعتماد والنشر.`
              )}
            />
          </div>

          {renderDialogs()}
        </>
      );
    }

    // Stage 03 & 04: Authorization (pending_authorization / editing_approved / rejected)
    return (
      <>
        <AdminSubHeaderBar
          breadcrumbs={[
            {
              label: t("Amendment requests", "طلبات التعديل"),
              onClick: () => setSelectedRfqId(null),
            },
            { label: `${t("Amendment request", "طلب تعديل")} · ${refCode}` },
          ]}
        />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[28px] font-extrabold text-[#142033]">
                  {t("Amendment request", "طلب تعديل")} · {refCode}
                </h1>
                {renderAmendmentStatusBadge(st)}
              </div>
              <p className="text-[14px] font-medium text-[#4e5e75]">
                {selectedRfq.clientCompany} · {selectedRfq.mode.toUpperCase()} ·{" "}
                {selectedRfq.shipment?.common?.operationType === "export"
                  ? t("Export", "تصدير")
                  : t("Import", "استيراد")}{" "}
                · {t("submitted", "مقدّم")}{" "}
                {formatShortDate(req?.submittedAt || selectedRfq.createdAt, lang)}
              </p>
            </div>

            {st === "pending_authorization" && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDialogNote("");
                    setDialog("reject_request");
                  }}
                  className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
                >
                  {t("Reject Amendment Request", "رفض طلب التعديل")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction("approve_editing")}
                  className="h-[44px] px-6 rounded-[8px] bg-[#f1a037] hover:bg-[#e08f26] text-[#061529] text-[14px] font-bold cursor-pointer"
                >
                  {t("Approve Editing", "الموافقة على التعديل")}
                </button>
              </div>
            )}
          </div>

          {st === "editing_approved" && (
            <OpsBanner
              tone="info"
              title={t("Editing unlocked for client", "تم فتح التعديل للعميل")}
              message={t(
                "The client can now edit and submit their proposed changes for Operations review. The published request stays active until published.",
                "يمكن للعميل الآن تعديل الطلب وإرسال التغييرات للمراجعة. يظل الطلب المنشور نشطاً حتى يتم نشر الإصدار الجديد."
              )}
            />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Left: Current published request */}
            <div
              style={OPS_GLASS_CARD_STYLE}
              className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3.5"
            >
              <h2 className="text-[18px] font-bold text-[#142033]">
                {t(
                  `Current published request · Version ${versionStr}`,
                  `الطلب المنشور الحالي · الإصدار ${versionStr}`
                )}
              </h2>
              {[
                {
                  label: t("Route", "المسار"),
                  value: `${selectedRfq.origin} → ${selectedRfq.destination}`,
                },
                {
                  label: t("Incoterm", "شرط التسليم"),
                  value: selectedRfq.incoterm || "—",
                },
                {
                  label: t("Shipment / Containers", "نوع الشحنة / الحاويات"),
                  value:
                    selectedRfq.shipmentType || selectedRfq.mode.toUpperCase(),
                },
                {
                  label: t("Cargo ready date", "تاريخ جاهزية البضاعة"),
                  value: selectedRfq.ready || t("Not provided", "غير محدد"),
                },
                {
                  label: t("Gross weight", "الوزن الإجمالي"),
                  value: selectedRfq.weight || "—",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="border-b border-[#e3e8f0] pb-2.5 last:border-b-0"
                >
                  <p className="text-[12px] font-medium text-[#4e5e75]">
                    {item.label}
                  </p>
                  <p className="text-[14px] font-semibold text-[#142033]">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Right: Amendment request */}
            <div
              style={OPS_GLASS_CARD_STYLE}
              className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3.5"
            >
              <h2 className="text-[18px] font-bold text-[#142033]">
                {t("Amendment request", "طلب التعديل")}
              </h2>
              <div className="border-b border-[#e3e8f0] pb-2.5">
                <p className="text-[12px] font-medium text-[#4e5e75]">
                  {t("Client", "العميل")}
                </p>
                <p className="text-[14px] font-semibold text-[#142033]">
                  {selectedRfq.clientCompany} · {selectedRfq.clientName}
                </p>
              </div>
              <div className="border-b border-[#e3e8f0] pb-2.5">
                <p className="text-[12px] font-medium text-[#4e5e75]">
                  {t("Freight mode", "وسيلة الشحن")}
                </p>
                <p className="text-[14px] font-semibold text-[#142033]">
                  {selectedRfq.mode.toUpperCase()}
                  {selectedRfq.shipmentType
                    ? ` · ${selectedRfq.shipmentType}`
                    : ""}
                </p>
              </div>
              <div className="border-b border-[#e3e8f0] pb-2.5">
                <p className="text-[12px] font-medium text-[#4e5e75]">
                  {t("Reason from the client", "السبب من العميل")}
                </p>
                <p className="text-[14px] font-semibold text-[#142033]">
                  “{req?.reason || t("No reason provided", "لم يُذكر سبب")}”
                </p>
              </div>
              <div className="border-b border-[#e3e8f0] pb-2.5">
                <p className="text-[12px] font-medium text-[#4e5e75]">
                  {t("Submitted", "تاريخ التقديم")}
                </p>
                <p className="text-[14px] font-semibold text-[#142033]">
                  {formatShortDate(req?.submittedAt || selectedRfq.createdAt, lang)}
                </p>
              </div>

              <OpsBanner
                tone="info"
                title={t("What approving does", "ماذا تعني الموافقة")}
                message={t(
                  "Approving only unlocks editing for the client. The published request stays active and unchanged until you approve and publish the changes.",
                  "الموافقة تفتح التعديل للعميل فقط. يظل الطلب المنشور نشطاً ودون تغيير حتى تعتمد وتنشر التعديلات."
                )}
              />
            </div>
          </div>

          {/* Audit Trail */}
          <div
            style={OPS_GLASS_CARD_STYLE}
            className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
          >
            <h2 className="text-[16px] font-bold text-[#142033]">
              {t(
                "Amendment audit trail (internal)",
                "سجل تدقيق التعديلات (داخلي)"
              )}
            </h2>
            {(selectedRfq.amendmentAuditTrail || []).length === 0 ? (
              <p className="text-[13px] font-medium text-[#2c3a50]">
                {formatShortDate(req?.submittedAt || selectedRfq.createdAt, lang)}{" "}
                ·{" "}
                {t(
                  `Amendment requested by ${selectedRfq.clientName || "client"}`,
                  `طلب تعديل مقدم من ${selectedRfq.clientName || "العميل"}`
                )}
              </p>
            ) : (
              (selectedRfq.amendmentAuditTrail || []).map((ev) => (
                <p key={ev.id} className="text-[13px] font-medium text-[#2c3a50]">
                  {formatShortDate(ev.timestamp, lang)} ·{" "}
                  {lang === "ar" ? ev.textAr : ev.textEn}
                </p>
              ))
            )}
          </div>
        </div>

        {renderDialogs()}
      </>
    );
  }

  function renderDialogs() {
    if (!dialog || !selectedRfq) return null;
    const isPublish = dialog === "approve_publish";
    const isReturn = dialog === "return_correction";
    const isRejectReq = dialog === "reject_request";
    const requiresNote = !isPublish;

    return createPortal(
      <div
        dir={isArabic ? "rtl" : "ltr"}
        className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-[#061529]/60 backdrop-blur-[2px]"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && !busy) setDialog(null);
        }}
      >
        <div className="w-full max-w-[580px] bg-white rounded-[18px] p-6 shadow-[0px_24px_64px_0px_#0615293d] space-y-4">
          <h3 className="text-[18px] font-bold text-[#142033]">
            {isPublish
              ? t("Approve & publish changes", "اعتماد ونشر التعديلات")
              : isReturn
              ? t("Return for correction", "إعادة للتصحيح")
              : isRejectReq
              ? t("Reject amendment request", "رفض طلب التعديل")
              : t("Reject proposed amendment", "رفض التعديلات المقترحة")}
          </h3>

          {isPublish ? (
            <div className="space-y-3 text-[13px] text-[#2c3a50]">
              <p>
                {t(
                  "Publishing will immediately update the live request and notify all stakeholders:",
                  "سيؤدي النشر إلى تحديث الطلب الفعلي فوراً وإشعار جميع الأطراف:"
                )}
              </p>
              <ul className="list-disc ps-5 space-y-1.5 font-medium">
                <li>
                  {t(
                    "Publishes the new request version to the pipeline.",
                    "نشر الإصدار الجديد من الطلب في مسار العمل."
                  )}
                </li>
                <li>
                  {t(
                    "Marks active carrier offers as pending reconfirmation.",
                    "تحديث حالة العروض النشطة إلى بانتظار إعادة التأكيد."
                  )}
                </li>
                <li>
                  {t(
                    "Notifies the client and all dispatched providers.",
                    "إشعار العميل وجميع مزودي الخدمة المعنيين."
                  )}
                </li>
              </ul>
              <OpsBanner
                tone="info"
                title={t("Audit log", "سجل التدقيق")}
                message={t(
                  "This action is recorded in the internal amendment audit trail.",
                  "يتم تسجيل هذا الإجراء في سجل تدقيق التعديلات الداخلي."
                )}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[13px] font-medium text-[#4e5e75]">
                {isReturn
                  ? t(
                      "Explain what the client needs to correct before resubmitting.",
                      "وضّح ما يحتاج العميل إلى تصحيحه قبل إعادة الإرسال."
                    )
                  : t(
                      "Provide a clear reason for rejecting. The client will be notified.",
                      "أدخل سبباً واضحاً للرفض. سيتم إشعار العميل."
                    )}
              </p>
              <div className="space-y-1.5">
                <label className="block text-[13px] font-semibold text-[#142033]">
                  {isReturn
                    ? t("Feedback for the client (required)", "ملاحظات للعميل (مطلوب)")
                    : t("Reason for rejection (required)", "سبب الرفض (مطلوب)")}
                </label>
                <textarea
                  rows={4}
                  value={dialogNote}
                  onChange={(e) => setDialogNote(e.target.value)}
                  placeholder={
                    isReturn
                      ? t("Enter correction feedback…", "أدخل ملاحظات التصحيح…")
                      : t("Enter rejection reason…", "أدخل سبب الرفض…")
                  }
                  className="w-full p-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#142033]"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setDialog(null)}
              className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
            >
              {t("Cancel", "إلغاء")}
            </button>
            <button
              type="button"
              disabled={busy || (requiresNote && !dialogNote.trim())}
              onClick={() =>
                handleAction(
                  isPublish
                    ? "approve_publish"
                    : isReturn
                    ? "return_for_correction"
                    : isRejectReq
                    ? "reject_request"
                    : "reject_amendment",
                  dialogNote.trim()
                )
              }
              className={`h-[44px] px-6 rounded-[8px] text-[14px] font-bold disabled:opacity-50 cursor-pointer ${
                isPublish || isReturn
                  ? "bg-[#f1a037] hover:bg-[#e08f26] text-[#061529]"
                  : "bg-[#b42318] hover:bg-[#912018] text-white"
              }`}
            >
              {busy
                ? t("Saving…", "جارٍ الحفظ…")
                : isPublish
                ? t("Approve & Publish", "اعتماد ونشر")
                : isReturn
                ? t("Return for Correction", "إعادة للتصحيح")
                : isRejectReq
                ? t("Reject Amendment Request", "رفض طلب التعديل")
                : t("Reject Amendment", "رفض التعديل")}
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  // ────────────────────────────────────────────────────────────
  // LIST VIEW (Figma 4392:8578)
  // ────────────────────────────────────────────────────────────
  const tabs: { key: AmendmentTabKey; label: string; count: number }[] = [
    {
      key: "pending_authorization",
      label: t("Pending authorization", "بانتظار التفويض"),
      count: counts.pendingAuth,
    },
    {
      key: "pending_review",
      label: t("Pending review", "بانتظار المراجعة"),
      count: counts.pendingReview,
    },
    {
      key: "returned_for_correction",
      label: t("Returned for correction", "معاد للتصحيح"),
      count: counts.returned,
    },
    {
      key: "closed",
      label: t("Closed", "مغلق"),
      count: counts.closed,
    },
  ];

  return (
    <>
      <AdminSubHeaderBar
        breadcrumbs={[
          { label: t("Operations", "العمليات") },
          { label: t("Amendment requests", "طلبات التعديل") },
        ]}
      />
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        <div className="space-y-1">
          <h1 className="text-[28px] sm:text-[32px] font-bold leading-tight text-[#142033]">
            {t("Amendment requests", "طلبات التعديل")}
          </h1>
          <p className="text-[14px] font-medium text-[#4e5e75]">
            {t(
              "Client-initiated changes to submitted requests. Each needs two approvals: permission to edit, then the changes.",
              "تغييرات يطلبها العميل على الطلبات المقدمة. كل طلب يحتاج موافقتين: الإذن بالتعديل، ثم اعتماد التعديلات."
            )}
          </p>
        </div>

        {/* Filter Pill Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-2 rounded-full text-[13px] flex items-center gap-2 border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#edf5ff] border-[#2f6bff] font-bold text-[#142033]"
                    : "bg-white border-[#e3e8f0] font-semibold text-[#142033] hover:border-[#aabacf]"
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[12px] font-bold text-[#4e5e75]">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Table Card */}
        <div
          style={OPS_GLASS_CARD_STYLE}
          className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14]"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-start">
              <thead>
                <tr className="border-b border-[#e3e8f0] text-[12px] font-semibold text-[#4e5e75]">
                  <th className="py-2.5 text-start w-[130px]">
                    {t("Reference", "المرجع")}
                  </th>
                  <th className="py-2.5 text-start w-[190px]">
                    {t("Client", "العميل")}
                  </th>
                  <th className="py-2.5 text-start w-[130px]">
                    {t("Mode", "الوسيلة")}
                  </th>
                  <th className="py-2.5 text-start w-[150px]">
                    {t("Request stage", "مرحلة الطلب")}
                  </th>
                  <th className="py-2.5 text-start w-[230px]">
                    {t("Amendment status", "حالة التعديل")}
                  </th>
                  <th className="py-2.5 text-start w-[190px]">
                    {t("Submitted", "تاريخ التقديم")}
                  </th>
                  <th className="py-2.5 text-end w-[110px]" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e3e8f0]">
                {filteredList.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-[13px] font-medium text-[#4e5e75]"
                    >
                      {t(
                        "No amendment requests in this queue.",
                        "لا توجد طلبات تعديل في هذه القائمة."
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredList.map((r) => {
                    const st = getEffectiveAmendmentStatus(r);
                    const refCode = formatAdminStageReference(r);
                    return (
                      <tr key={r.id} className="hover:bg-white/40 transition-colors">
                        <td className="py-3.5">
                          <span
                            dir="ltr"
                            className="text-[14px] font-bold text-[#1f4fc4]"
                          >
                            {refCode}
                          </span>
                        </td>
                        <td className="py-3.5 text-[14px] font-medium text-[#142033]">
                          {r.clientCompany}
                        </td>
                        <td className="py-3.5 text-[14px] font-medium text-[#142033]">
                          {r.mode.toUpperCase()}
                          {r.shipmentType ? ` · ${r.shipmentType}` : ""}
                        </td>
                        <td className="py-3.5">
                          <OpsStatusBadge
                            label={r.stage.replace("_", " ")}
                            tone="neutral"
                          />
                        </td>
                        <td className="py-3.5">{renderAmendmentStatusBadge(st)}</td>
                        <td className="py-3.5 text-[14px] font-medium text-[#142033]">
                          {formatShortDate(
                            r.amendmentRequest?.submittedAt || r.createdAt,
                            lang
                          )}
                        </td>
                        <td className="py-3.5 text-end">
                          <button
                            type="button"
                            onClick={() => setSelectedRfqId(r.id)}
                            className="h-[40px] px-5 rounded-[8px] text-[14px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 cursor-pointer"
                          >
                            {t("Review", "مراجعة")}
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
    </>
  );
}
