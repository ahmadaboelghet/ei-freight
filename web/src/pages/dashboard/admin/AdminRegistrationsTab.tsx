import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ClientProfile, ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { IconClose, IconFileText } from "../../../components/ui/Icons";

interface AdminRegistrationsTabProps {
  clients: ClientProfile[];
  providers: ProviderProfile[];
  onApproveClient: (clientId: string) => Promise<void>;
  onRejectClient: (clientId: string, reason?: string) => Promise<void>;
  onApproveProvider: (providerId: string) => Promise<void>;
  onRejectProvider: (providerId: string, reason?: string) => Promise<void>;
  onRequestMoreInfo?: (
    role: "client" | "provider",
    accountId: string,
    message: string
  ) => Promise<void>;
}

type ReviewTarget =
  | { kind: "client"; data: ClientProfile }
  | { kind: "provider"; data: ProviderProfile }
  | null;

export function AdminRegistrationsTab({
  clients,
  providers,
  onApproveClient,
  onRejectClient,
  onApproveProvider,
  onRejectProvider,
  onRequestMoreInfo,
}: AdminRegistrationsTabProps) {
  const [, setSearchParams] = useSearchParams();
  const { lang, t } = useLanguage();
  const [reviewing, setReviewing] = useState<ReviewTarget>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showMoreInfoDialog, setShowMoreInfoDialog] = useState(false);
  const [moreInfoMsg, setMoreInfoMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const pendingClients = useMemo(
    () => clients.filter((c) => c.status === "pending_approval"),
    [clients]
  );
  const pendingProviders = useMemo(
    () => providers.filter((p) => p.status === "pending_approval"),
    [providers]
  );

  const formatDate = (iso?: string) => {
    if (!iso) return t("Recently", "حديثاً");
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatClassification = (cls?: string) => {
    if (cls === "carrier") return t("Carrier", "ناقل");
    if (cls === "nvocc") return "NVOCC";
    if (cls === "agent") return t("Booking Agent", "وكيل حجز");
    if (cls === "consolidator") return t("Consolidator", "مُجمّع شحن");
    return t("Freight Forwarder", "وكيل شحن");
  };

  const handleApprove = async () => {
    if (!reviewing) return;
    setSubmitting(true);
    try {
      if (reviewing.kind === "client") {
        await onApproveClient(reviewing.data.id);
      } else {
        await onApproveProvider(reviewing.data.id);
      }
      setReviewing(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!reviewing) return;
    setSubmitting(true);
    try {
      if (reviewing.kind === "client") {
        await onRejectClient(reviewing.data.id, rejectReason);
      } else {
        await onRejectProvider(reviewing.data.id, rejectReason);
      }
      setShowRejectDialog(false);
      setRejectReason("");
      setReviewing(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (reviewing) {
    const isClient = reviewing.kind === "client";
    const c = isClient ? (reviewing.data as ClientProfile) : null;
    const p = !isClient ? (reviewing.data as ProviderProfile) : null;
    const companyName = isClient ? c?.company : p?.company;
    const contactName = isClient ? c?.name : p?.name;
    const email = isClient ? c?.email : p?.email;
    const country = (isClient ? c?.country : p?.country) || t("Egypt", "مصر");
    const submittedDate = formatDate(isClient ? c?.createdAt : p?.createdAt);
    const docs = isClient ? c?.verificationDocs : p?.verificationDocs;

    return (
      <div className="w-full">
        <AdminSubHeaderBar
          breadcrumbs={[
            {
              label: t("Registration requests", "طلبات التسجيل"),
              onClick: () => setReviewing(null),
            },
            { label: companyName || "" },
          ]}
        />

        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
              {companyName}
            </h1>
            <p className="text-[13px] text-[#64748b] mt-1">
              {isClient
                ? t("Client registration", "تسجيل عميل")
                : t("Provider registration", "تسجيل مزود خدمة")}{" "}
              · {t("submitted", "مقدم في")} {submittedDate}
            </p>
          </div>

          {/* 2-Column Layout (8 cols Left + 4 cols Registration Decision) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-5">
              {/* Submitted registration card */}
              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-4">
                <h2 className="text-[15px] font-extrabold text-[#061426]">
                  {t("Submitted registration", "بيانات التسجيل المقدمة")}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {isClient
                        ? t("Client type", "نوع العميل")
                        : t("Category", "التصنيف")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5 capitalize">
                      {isClient
                        ? c?.clientType || t("Business", "شركة")
                        : formatClassification(p?.classification)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Company", "الشركة")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {companyName}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Responsible contact", "جهة الاتصال المسؤولة")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {contactName || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Business email", "البريد الإلكتروني")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {email || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b]">
                      {t("Country", "الدولة")}
                    </div>
                    <div className="font-bold text-[#061426] mt-0.5">
                      {country}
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

              {/* Capabilities & coverage (Provider) */}
              {!isClient && p && (
                <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-4">
                  <h2 className="text-[15px] font-extrabold text-[#061426]">
                    {t("Capabilities & coverage", "القدرات والتغطية")}
                  </h2>
                  <div className="space-y-3">
                    <div>
                      <div className="text-[11.5px] text-[#64748b] mb-2">
                        {t("Shipping Modes", "وسائل الشحن")}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(p.modes || ["sea"]).map((m) => (
                          <span
                            key={m}
                            className="px-3.5 py-1 rounded-full bg-[#eef5ff] border border-[#93c5fd] text-[#0062e6] text-[12px] font-bold capitalize"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11.5px] text-[#64748b] mb-2">
                        {t("Countries Served", "الدول المغطاة")}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(p.countries || []).length === 0 ? (
                          <span className="text-[12px] text-[#64748b]">—</span>
                        ) : (
                          p.countries.map((ct) => (
                            <span
                              key={ct}
                              className="px-3.5 py-1 rounded-full bg-[#eef5ff] border border-[#93c5fd] text-[#0062e6] text-[12px] font-bold"
                            >
                              {ct}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Verification documents (Figma 1410:26939) */}
              <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-3.5">
                <h2 className="text-[15px] font-extrabold text-[#061426]">
                  {t("Verification documents", "مستندات التحقق")}
                </h2>
                <div className="space-y-2.5">
                  {docs && docs.length > 0 ? (
                    docs.map((d) => (
                      <div
                        key={d.id}
                        className="rounded-[12px] border border-[#e5ecf5] px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <IconFileText className="w-4 h-4 text-[#475569] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold text-[#061426]">
                              {lang === "ar" ? d.titleAr : d.titleEn}
                            </div>
                            <div className="text-[11.5px] text-[#0062e6] truncate">
                              {d.fileName}{" "}
                              {d.meta && (
                                <span className="text-[#64748b]">· {d.meta}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className="text-[12px] font-bold text-[#0062e6]">
                          {t("View", "عرض")}
                        </span>
                      </div>
                    ))
                  ) : (
                    <>
                      <div className="rounded-[12px] border border-[#e5ecf5] px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <IconFileText className="w-4 h-4 text-[#475569]" />
                          <div>
                            <div className="text-[13px] font-bold text-[#061426]">
                              {t("Commercial registration", "السجل التجاري")}
                            </div>
                            <div className="text-[11.5px] text-[#64748b]">
                              {!isClient && p?.docs
                                ? p.docs
                                : t("Submitted during registration", "مرفق أثناء التسجيل")}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="rounded-[12px] border border-[#e5ecf5] px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <IconFileText className="w-4 h-4 text-[#475569]" />
                          <div>
                            <div className="text-[13px] font-bold text-[#061426]">
                              {t("Tax card", "البطاقة الضريبية")}
                            </div>
                            <div className="text-[11.5px] text-[#64748b]">
                              {t("Submitted during registration", "مرفق أثناء التسجيل")}
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Right 4 cols: Registration decision card (Figma 1410:26939) */}
            <div className="lg:col-span-4 rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-extrabold text-[#061426]">
                  {t("Registration decision", "قرار التسجيل")}
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e]">
                  <span className="w-1.5 h-1.5 rounded-[2px] bg-[#d97706]" />
                  {t("PENDING APPROVAL", "بانتظار الموافقة")}
                </span>
              </div>

              <p className="text-[12px] text-[#64748b] leading-relaxed">
                {isClient
                  ? t(
                      "Client access to submit RFQs stays locked until the account is approved.",
                      "تظل صلاحية إرسال الطلبات مقفلة حتى يتم اعتماد الحساب."
                    )
                  : t(
                      "Offers stay locked until the account is approved and the signed agreement is uploaded.",
                      "تظل العروض مقفلة حتى يتم اعتماد الحساب ورفع الاتفاقية الموقعة."
                    )}
              </p>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleApprove}
                  className="w-full h-10 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold cursor-pointer"
                >
                  {submitting
                    ? t("Approving...", "جاري الاعتماد...")
                    : t("Approve", "اعتماد")}
                </button>

                {onRequestMoreInfo && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setShowMoreInfoDialog(true)}
                    className="w-full h-10 rounded-[8px] border border-[#dbe3ef] bg-white hover:bg-[#f8fafc] text-[#061426] text-[13px] font-bold cursor-pointer"
                  >
                    {t("Request More Information", "طلب معلومات إضافية")}
                  </button>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowRejectDialog(true)}
                  className="w-full h-10 rounded-[8px] border border-[#dbe3ef] bg-white hover:bg-[#fef2f2] text-[#dc2626] text-[13px] font-bold cursor-pointer"
                >
                  {t("Reject", "رفض")}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Request More Info Dialog */}
        {showMoreInfoDialog && onRequestMoreInfo && (
          <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-[460px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-extrabold text-[#061426]">
                  {t("Request more information", "طلب معلومات إضافية")}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowMoreInfoDialog(false)}
                  className="w-8 h-8 rounded-full hover:bg-[#f1f5f9] flex items-center justify-center cursor-pointer"
                >
                  <IconClose className="w-4 h-4" />
                </button>
              </div>
              <textarea
                rows={4}
                value={moreInfoMsg}
                onChange={(e) => setMoreInfoMsg(e.target.value)}
                placeholder={t(
                  "Specify which document or detail is needed...",
                  "حدد المستند أو البيانات المطلوبة..."
                )}
                className="w-full p-3 rounded-[10px] border border-[#cbd5e1] text-[13px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMoreInfoDialog(false)}
                  className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      await onRequestMoreInfo(
                        reviewing.kind,
                        reviewing.data.id,
                        moreInfoMsg
                      );
                      setShowMoreInfoDialog(false);
                      setMoreInfoMsg("");
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="h-9 px-5 rounded-[8px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
                >
                  {t("Send request", "إرسال")}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Reject Dialog */}
        {showRejectDialog && (
          <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-[440px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-extrabold text-[#061426]">
                  {t("Reject registration", "رفض طلب التسجيل")}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRejectDialog(false)}
                  className="w-8 h-8 rounded-full hover:bg-[#f1f5f9] flex items-center justify-center cursor-pointer"
                >
                  <IconClose className="w-4 h-4" />
                </button>
              </div>
              <textarea
                rows={4}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t(
                  "Reason for rejection...",
                  "سبب الرفض..."
                )}
                className="w-full p-3 rounded-[10px] border border-[#cbd5e1] text-[13px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRejectDialog(false)}
                  className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmReject}
                  className="h-9 px-5 rounded-[8px] bg-[#dc2626] text-white text-[12px] font-bold cursor-pointer"
                >
                  {t("Confirm reject", "تأكيد الرفض")}
                </button>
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
          { label: t("Registration requests", "طلبات التسجيل") },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
            {t("Registration requests", "طلبات التسجيل")}
          </h1>
          <p className="text-[13px] text-[#64748b] mt-1">
            {t(
              "Review self-registered accounts before they can use protected features.",
              "راجع الحسابات المسجلة قبل السماح لها باستخدام الميزات المحمية."
            )}
          </p>
        </div>

        {pendingClients.length === 0 && pendingProviders.length === 0 ? (
          <div className="rounded-[16px] bg-white/95 border border-white shadow-2xs p-14 text-center space-y-2">
            <p className="text-[16px] font-extrabold text-[#061426]">
              {t("No pending registration requests", "لا توجد طلبات تسجيل معلقة")}
            </p>
            <p className="text-[12.5px] text-[#64748b]">
              {t(
                "All self-registered accounts have been reviewed.",
                "تمت مراجعة جميع الحسابات المسجلة."
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Client registration requests */}
            <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-3.5">
              <div>
                <h2 className="text-[15px] font-extrabold text-[#061426]">
                  {t("Client registration requests", "طلبات تسجيل العملاء")}
                </h2>
                <p className="text-[11.5px] text-[#64748b]">
                  {pendingClients.length} {t("pending", "معلق")}
                </p>
              </div>

              {pendingClients.length === 0 ? (
                <p className="text-[12px] text-[#64748b] py-3">
                  {t("No pending client requests.", "لا توجد طلبات عملاء معلقة.")}
                </p>
              ) : (
                <div className="rounded-[12px] border border-[#e5ecf5] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse text-[12.5px]">
                      <thead>
                        <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                          <th className="py-3 px-4 text-start">
                            {t("Company", "الشركة")}
                          </th>
                          <th className="py-3 px-4 text-start">
                            {t("Contact", "جهة الاتصال")}
                          </th>
                          <th className="py-3 px-4 text-start">
                            {t("Client type", "نوع العميل")}
                          </th>
                          <th className="py-3 px-4 text-start">
                            {t("Submitted on", "تاريخ التقديم")}
                          </th>
                          <th className="py-3 px-4 text-start">
                            {t("Status", "الحالة")}
                          </th>
                          <th className="py-3 px-4 text-end"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eef2f7]">
                        {pendingClients.map((c) => (
                          <tr key={c.id} className="hover:bg-[#f8fafc]">
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-[#061426]">
                                {c.company}
                              </div>
                              <div className="text-[11px] text-[#64748b] capitalize">
                                {c.clientType || t("Business", "شركة")} ·{" "}
                                {c.country || t("Egypt", "مصر")}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-medium text-[#061426]">
                                {c.name || "—"}
                              </div>
                              <div className="text-[11px] text-[#64748b]">
                                {c.email}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 capitalize text-[#334155]">
                              {c.clientType || t("Business", "شركة")}
                            </td>
                            <td className="py-3.5 px-4 text-[#334155]">
                              {formatDate(c.createdAt)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e]">
                                <span className="w-1.5 h-1.5 rounded-[2px] bg-[#d97706]" />
                                {t("PENDING APPROVAL", "بانتظار الموافقة")}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-end">
                              <button
                                type="button"
                                onClick={() =>
                                  setReviewing({ kind: "client", data: c })
                                }
                                className="px-3.5 py-1.5 rounded-[8px] border border-[#dbe3ef] bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] shadow-2xs cursor-pointer"
                              >
                                {t("Review profile", "مراجعة الملف")}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Provider registration requests */}
            <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-6 space-y-3.5">
              <div>
                <h2 className="text-[15px] font-extrabold text-[#061426]">
                  {t("Provider registration requests", "طلبات تسجيل مزودي الخدمة")}
                </h2>
                <p className="text-[11.5px] text-[#64748b]">
                  {pendingProviders.length} {t("pending", "معلق")}
                </p>
              </div>

              {pendingProviders.length === 0 ? (
                <p className="text-[12px] text-[#64748b] py-3">
                  {t("No pending provider requests.", "لا توجد طلبات مزودين معلقة.")}
                </p>
              ) : (
                <div className="rounded-[12px] border border-[#e5ecf5] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse text-[12.5px]">
                      <thead>
                        <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                          <th className="py-3 px-4 text-start">
                            {t("Company", "الشركة")}
                          </th>
                          <th className="py-3 px-4 text-start">
                            {t("Contact", "جهة الاتصال")}
                          </th>
                          <th className="py-3 px-4 text-start">
                            {t("Category", "التصنيف")}
                          </th>
                          <th className="py-3 px-4 text-start">
                            {t("Submitted on", "تاريخ التقديم")}
                          </th>
                          <th className="py-3 px-4 text-start">
                            {t("Status", "الحالة")}
                          </th>
                          <th className="py-3 px-4 text-end"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eef2f7]">
                        {pendingProviders.map((p) => (
                          <tr key={p.id} className="hover:bg-[#f8fafc]">
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-[#061426]">
                                {p.company}
                              </div>
                              <div className="text-[11px] text-[#64748b]">
                                {t("Shipping Modes:", "وسائل الشحن:")}{" "}
                                {(p.modes || [])
                                  .map(
                                    (m) =>
                                      m.charAt(0).toUpperCase() + m.slice(1)
                                  )
                                  .join(", ") || "—"}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-medium text-[#061426]">
                                {p.name || "—"}
                              </div>
                              <div className="text-[11px] text-[#64748b]">
                                {p.email}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-[#334155]">
                              {formatClassification(p.classification)}
                            </td>
                            <td className="py-3.5 px-4 text-[#334155]">
                              {formatDate(p.createdAt)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e]">
                                <span className="w-1.5 h-1.5 rounded-[2px] bg-[#d97706]" />
                                {t("PENDING APPROVAL", "بانتظار الموافقة")}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-end">
                              <button
                                type="button"
                                onClick={() =>
                                  setReviewing({ kind: "provider", data: p })
                                }
                                className="px-3.5 py-1.5 rounded-[8px] border border-[#dbe3ef] bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] shadow-2xs cursor-pointer"
                              >
                                {t("Review profile", "مراجعة الملف")}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
