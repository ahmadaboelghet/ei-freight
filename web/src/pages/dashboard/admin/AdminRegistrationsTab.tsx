import React, { useMemo, useState } from "react";
import { ClientProfile, ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { IconCheck, IconClose } from "../../../components/ui/Icons";

interface AdminRegistrationsTabProps {
  clients: ClientProfile[];
  providers: ProviderProfile[];
  onApproveClient: (clientId: string) => Promise<void>;
  onRejectClient: (clientId: string, reason?: string) => Promise<void>;
  onApproveProvider: (providerId: string) => Promise<void>;
  onRejectProvider: (providerId: string, reason?: string) => Promise<void>;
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
}: AdminRegistrationsTabProps) {
  const { t } = useLanguage();
  const [reviewing, setReviewing] = useState<ReviewTarget>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const pendingClients = useMemo(
    () => clients.filter((c) => c.status === "pending_approval"),
    [clients]
  );
  const pendingProviders = useMemo(
    () => providers.filter((p) => p.status === "pending_approval"),
    [providers]
  );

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

    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-5">
        <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
          <button
            type="button"
            onClick={() => setReviewing(null)}
            className="hover:text-[#061426] cursor-pointer"
          >
            {t("Registration requests", "طلبات التسجيل")}
          </button>
          <span>›</span>
          <span className="font-semibold text-[#061426]">
            {isClient ? c?.company : p?.company}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#061426]">
              {isClient ? c?.company : p?.company}
            </h1>
            <p className="text-[13px] text-[#64748b]">
              {isClient
                ? t("Client account review", "مراجعة حساب عميل")
                : t("Service provider account review", "مراجعة حساب مزود خدمة")}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowRejectDialog(true)}
              className="h-10 px-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] text-[#dc2626] text-[13px] font-bold cursor-pointer"
            >
              {t("Reject", "رفض")}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleApprove}
              className="h-10 px-5 rounded-[10px] bg-[#1f9d55] hover:bg-[#198246] text-white text-[13px] font-bold flex items-center gap-2 cursor-pointer"
            >
              <IconCheck className="w-4 h-4" />
              <span>{submitting ? t("Approving...", "جاري الاعتماد...") : t("Approve account", "اعتماد الحساب")}</span>
            </button>
          </div>
        </div>

        <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-[13px]">
          <div>
            <div className="text-[11px] text-[#64748b]">{t("Company", "الشركة")}</div>
            <div className="font-bold text-[#061426] mt-0.5">
              {isClient ? c?.company : p?.company}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#64748b]">{t("Contact", "جهة الاتصال")}</div>
            <div className="font-bold text-[#061426] mt-0.5">
              {isClient ? c?.name || c?.email : p?.name || p?.email}
            </div>
            <div className="text-[12px] text-[#64748b]">
              {isClient ? c?.email : p?.email}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#64748b]">{t("Country", "الدولة")}</div>
            <div className="font-bold text-[#061426] mt-0.5">
              {(isClient ? (c as any)?.country : (p as any)?.country) || "—"}
            </div>
          </div>
          {!isClient && p && (
            <div>
              <div className="text-[11px] text-[#64748b]">{t("Shipping modes", "وسائل الشحن")}</div>
              <div className="font-bold text-[#061426] mt-0.5">
                {(p.modes || []).join(" · ").toUpperCase() || "—"}
              </div>
            </div>
          )}
        </div>

        {showRejectDialog && (
          <div className="fixed inset-0 z-50 bg-[#061426]/50 backdrop-blur-sm flex items-center justify-center p-4">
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
                placeholder={t("Optional reason for rejection...", "سبب الرفض (اختياري)...")}
                className="w-full p-3 rounded-[10px] border border-[#cbd5e1] text-[13px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRejectDialog(false)}
                  className="h-9 px-4 rounded-[10px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmReject}
                  className="h-9 px-5 rounded-[10px] bg-[#dc2626] text-white text-[12px] font-bold cursor-pointer"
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
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-6">
      <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
        <span>{t("Admin", "الإدارة")}</span>
        <span>›</span>
        <span className="font-semibold text-[#061426]">
          {t("Registration requests", "طلبات التسجيل")}
        </span>
      </div>

      <div>
        <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#061426] tracking-tight">
          {t("Registration requests", "طلبات التسجيل")}
        </h1>
        <p className="text-[13px] text-[#64748b] mt-0.5">
          {t(
            "Review self-registered accounts before they can use protected features.",
            "راجع الحسابات المسجلة قبل السماح لها باستخدام الميزات المحمية."
          )}
        </p>
      </div>

      {pendingClients.length === 0 && pendingProviders.length === 0 ? (
        <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-12 text-center space-y-2">
          <p className="text-[16px] font-bold text-[#061426]">
            {t("No pending registration requests", "لا توجد طلبات تسجيل معلقة")}
          </p>
          <p className="text-[12px] text-[#64748b]">
            {t("All self-registered accounts have been reviewed.", "تمت مراجعة جميع الحسابات المسجلة.")}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Client registration requests */}
          <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-5 space-y-3">
            <div>
              <h2 className="text-[15px] font-bold text-[#061426]">
                {t("Client registration requests", "طلبات تسجيل العملاء")}
              </h2>
              <p className="text-[11px] text-[#64748b]">
                {pendingClients.length} {t("pending", "معلق")}
              </p>
            </div>

            {pendingClients.length === 0 ? (
              <p className="text-[12px] text-[#64748b] py-3">
                {t("No pending client requests.", "لا توجد طلبات عملاء معلقة.")}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-[12px]">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] text-[11px] font-semibold text-[#64748b]">
                      <th className="py-2.5 px-3 text-start">{t("Company", "الشركة")}</th>
                      <th className="py-2.5 px-3 text-start">{t("Contact", "جهة الاتصال")}</th>
                      <th className="py-2.5 px-3 text-start">{t("Client type", "نوع العميل")}</th>
                      <th className="py-2.5 px-3 text-start">{t("Status", "الحالة")}</th>
                      <th className="py-2.5 px-3 text-end"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9]">
                    {pendingClients.map((c) => (
                      <tr key={c.id} className="hover:bg-[#f8fafc]">
                        <td className="py-3 px-3">
                          <div className="font-bold text-[#061426]">{c.company}</div>
                          <div className="text-[11px] text-[#64748b]">{(c as any).country || "—"}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-[#061426]">{c.name || "—"}</div>
                          <div className="text-[11px] text-[#64748b]">{c.email}</div>
                        </td>
                        <td className="py-3 px-3 capitalize text-[#334155]">
                          {c.clientType || t("Business", "شركة")}
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#b45309]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
                            {t("PENDING APPROVAL", "بانتظار الموافقة")}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-end">
                          <button
                            type="button"
                            onClick={() => setReviewing({ kind: "client", data: c })}
                            className="px-3.5 py-1.5 rounded-[8px] border border-[#cbd5e1] bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] cursor-pointer"
                          >
                            {t("Review profile", "مراجعة الملف")}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Provider registration requests */}
          <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-5 space-y-3">
            <div>
              <h2 className="text-[15px] font-bold text-[#061426]">
                {t("Provider registration requests", "طلبات تسجيل مزودي الخدمة")}
              </h2>
              <p className="text-[11px] text-[#64748b]">
                {pendingProviders.length} {t("pending", "معلق")}
              </p>
            </div>

            {pendingProviders.length === 0 ? (
              <p className="text-[12px] text-[#64748b] py-3">
                {t("No pending provider requests.", "لا توجد طلبات مزودين معلقة.")}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-[12px]">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] text-[11px] font-semibold text-[#64748b]">
                      <th className="py-2.5 px-3 text-start">{t("Company", "الشركة")}</th>
                      <th className="py-2.5 px-3 text-start">{t("Contact", "جهة الاتصال")}</th>
                      <th className="py-2.5 px-3 text-start">{t("Modes", "الوسائل")}</th>
                      <th className="py-2.5 px-3 text-start">{t("Status", "الحالة")}</th>
                      <th className="py-2.5 px-3 text-end"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9]">
                    {pendingProviders.map((p) => (
                      <tr key={p.id} className="hover:bg-[#f8fafc]">
                        <td className="py-3 px-3">
                          <div className="font-bold text-[#061426]">{p.company}</div>
                          <div className="text-[11px] text-[#64748b]">{(p as any).country || "—"}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-[#061426]">{p.name || "—"}</div>
                          <div className="text-[11px] text-[#64748b]">{p.email}</div>
                        </td>
                        <td className="py-3 px-3 text-[#334155]">
                          {(p.modes || []).join(" · ").toUpperCase() || "—"}
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#b45309]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
                            {t("PENDING APPROVAL", "بانتظار الموافقة")}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-end">
                          <button
                            type="button"
                            onClick={() => setReviewing({ kind: "provider", data: p })}
                            className="px-3.5 py-1.5 rounded-[8px] border border-[#cbd5e1] bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] cursor-pointer"
                          >
                            {t("Review profile", "مراجعة الملف")}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
