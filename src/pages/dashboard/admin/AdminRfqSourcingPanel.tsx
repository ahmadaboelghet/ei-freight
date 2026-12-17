import React, { useMemo, useState } from "react";
import { RfqRecord } from "../../../types/domain";
import { ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { IconCheck, IconClose, IconPackage, IconUsers } from "../../../components/ui/Icons";

interface AdminRfqSourcingPanelProps {
  rfq: RfqRecord;
  providers: ProviderProfile[];
  onBack: () => void;
  onDispatch: (providerIds: string[]) => Promise<void>;
  onStartFinalCall?: (hours: number) => Promise<void>;
}

export function AdminRfqSourcingPanel({
  rfq,
  providers,
  onBack,
  onDispatch,
  onStartFinalCall,
}: AdminRfqSourcingPanelProps) {
  const { lang, t } = useLanguage();

  const evaluatedProviders = useMemo(() => {
    const invitedSet = new Set(rfq.dispatchedProviders || []);
    return providers.map((p) => {
      const modes = (p.modes || []).map((m) => m.toLowerCase());
      const modeMatch = modes.length === 0 || modes.includes(rfq.mode.toLowerCase());
      const isInvited = invitedSet.has(p.id);
      const isEligible = modeMatch && p.status === "approved";
      return {
        provider: p,
        isEligible,
        isInvited,
        matchReason: !modeMatch
          ? t("Mode not covered", "الوسيلة غير مغطاة")
          : p.status !== "approved"
          ? t("Account not approved", "الحساب غير معتمد")
          : t("Eligible capability match", "تطابق في القدرات والتغطية"),
      };
    });
  }, [providers, rfq, t]);

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    evaluatedProviders.filter((e) => e.isEligible && !e.isInvited).map((e) => e.provider.id)
  );
  const [dispatching, setDispatching] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailSubject, setEmailSubject] = useState(
    `Freight Rate Request – ${rfq.origin} to ${rfq.destination} (${rfq.id})`
  );
  const [emailBody, setEmailBody] = useState(
    `Dear Team,\n\nPlease provide your best freight quotation for the following shipment:\n\nReference: ${rfq.id}\nMode: ${rfq.mode.toUpperCase()}\nOrigin: ${rfq.origin}\nDestination: ${rfq.destination}\nCargo: ${rfq.cargo || "General Cargo"}\nWeight: ${rfq.weight || "TBD"}\n\nKindly share your rates, transit time, and validity.\n\nBest regards,\nSpider Freight Operations`
  );
  const [copiedEmail, setCopiedEmail] = useState(false);

  const [showAddProviderModal, setShowAddProviderModal] = useState(false);
  const [showFinalCallModal, setShowFinalCallModal] = useState(false);
  const [finalCallHours, setFinalCallHours] = useState(24);

  const toggleProvider = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDispatch = async () => {
    if (selectedIds.length === 0) return;
    setDispatching(true);
    try {
      await onDispatch(selectedIds);
    } finally {
      setDispatching(false);
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(`${emailSubject}\n\n${emailBody}`);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const eligibleCount = evaluatedProviders.filter((e) => e.isEligible).length;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
        <button type="button" onClick={onBack} className="hover:text-[#061426] cursor-pointer">
          {t("RFQ pipeline", "مسار الطلبات")}
        </button>
        <span>›</span>
        <span className="font-semibold text-[#061426]">{rfq.id}</span>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#061426] tracking-tight">
              {rfq.id}
            </h1>
            <span className="text-[13px] text-[#64748b]">
              {rfq.clientCompany} · {rfq.mode.toUpperCase()} ·{" "}
              {new Date(rfq.createdAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {rfq.stage === "rfq" && onStartFinalCall && (
            <button
              type="button"
              onClick={() => setShowFinalCallModal(true)}
              className="h-10 px-4 rounded-[10px] bg-white border border-[#cbd5e1] hover:bg-[#f8fafc] text-[#061426] text-[13px] font-bold cursor-pointer"
            >
              {t("Final Call setup", "إعداد النداء الأخير")}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddProviderModal(true)}
            className="h-10 px-4 rounded-[10px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold cursor-pointer"
          >
            {t("Add Provider", "إضافة مزود")}
          </button>
          <button
            type="button"
            disabled={dispatching || selectedIds.length === 0}
            onClick={handleDispatch}
            className="h-10 px-5 rounded-[10px] bg-[#f5a623] hover:bg-[#e09416] disabled:opacity-50 text-[#061426] text-[13px] font-bold cursor-pointer"
          >
            {dispatching
              ? t("Dispatching...", "جاري الإرسال...")
              : t(`Dispatch selected (${selectedIds.length})`, `إرسال للمختارين (${selectedIds.length})`)}
          </button>
        </div>
      </div>

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 4 cols: Client, Route, Cargo, Preferences */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-4 flex items-center justify-between">
            <div>
              <div className="text-[14px] font-bold text-[#061426]">{rfq.clientCompany}</div>
              <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10px] font-bold">
                <IconCheck className="w-3 h-3" />
                {t("Approved", "معتمد")}
              </span>
            </div>
          </div>

          <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-4 space-y-4">
            <span className="inline-block px-2.5 py-1 rounded-full bg-[#eff6ff] text-[#0062e6] text-[11px] font-bold uppercase">
              {rfq.mode}
            </span>

            <div className="grid grid-cols-2 gap-3 text-[12px]">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#64748b]">{t("FROM", "من")}</div>
                <div className="font-bold text-[#061426] mt-0.5">{rfq.origin}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#64748b]">{t("TO", "إلى")}</div>
                <div className="font-bold text-[#061426] mt-0.5">{rfq.destination}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#f1f5f9] text-[12px]">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#64748b]">{t("INCOTERM", "شروط التسليم")}</div>
                <div className="font-semibold text-[#061426] mt-0.5">{rfq.incoterm || "FOB"}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#64748b]">{t("CARGO READY", "جاهزية البضاعة")}</div>
                <div className="font-semibold text-[#061426] mt-0.5">{(rfq as any).cargoReadyDate || "—"}</div>
              </div>
            </div>
          </div>

          <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-4 space-y-3">
            <div className="flex items-center gap-2 text-[13px] font-bold text-[#061426]">
              <IconPackage className="w-4 h-4 text-[#0062e6]" />
              <span>{t("Cargo", "البضاعة")}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-[12px]">
              <div>
                <div className="text-[11px] text-[#64748b]">{t("Commodity", "الوصف")}</div>
                <div className="font-semibold text-[#061426]">{rfq.cargo || "—"}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#64748b]">{t("Gross weight", "الوزن الإجمالي")}</div>
                <div className="font-semibold text-[#061426]">{rfq.weight || "—"}</div>
              </div>
            </div>
          </div>

          <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-4 space-y-3">
            <div className="flex items-center gap-2 text-[13px] font-bold text-[#061426]">
              <IconUsers className="w-4 h-4 text-[#0062e6]" />
              <span>{t("Client preferences", "تفضيلات العميل")}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-[12px]">
              <div>
                <div className="text-[11px] text-[#64748b]">{t("Routing", "المسار")}</div>
                <div className="font-semibold text-[#061426] capitalize">
                  {(rfq as any).routing || t("Direct or transit", "مباشر أو ترانزيت")}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 8 cols: Provider matching & dispatch */}
        <div className="lg:col-span-8 rounded-[16px] bg-white/90 border border-white shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#061426]">
                {t("Provider matching & dispatch", "مطابقة المزودين والإرسال")}
              </h2>
              <p className="text-[12px] text-[#64748b]">
                {t(
                  `${eligibleCount} eligible matches · coverage and capability checked against this RFQ.`,
                  `${eligibleCount} مزود مؤهل · تم فحص التغطية والقدرات لهذا الطلب.`
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowEmailModal(true)}
              className="h-9 px-4 rounded-[10px] border border-[#cbd5e1] bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] cursor-pointer"
            >
              {t("Copy email text", "نسخ نص البريد")}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-[#e2e8f0] text-[11px] font-semibold text-[#64748b]">
                  <th className="py-2.5 pe-2 w-8"></th>
                  <th className="py-2.5 px-3 text-start">{t("Provider", "المزود")}</th>
                  <th className="py-2.5 px-3 text-start">{t("Match", "المطابقة")}</th>
                  <th className="py-2.5 px-3 text-start">{t("Capabilities", "القدرات")}</th>
                  <th className="py-2.5 ps-3 text-end">{t("Status", "الحالة")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {evaluatedProviders.map(({ provider, isEligible, isInvited, matchReason }) => {
                  const checked = selectedIds.includes(provider.id);
                  return (
                    <tr key={provider.id} className="hover:bg-[#f8fafc]">
                      <td className="py-3 pe-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isInvited}
                          onChange={() => toggleProvider(provider.id)}
                          className="w-4 h-4 rounded border-[#cbd5e1] text-[#0062e6] cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#061426]">{provider.company}</div>
                        <div className="text-[11px] text-[#64748b]">
                          {isInvited
                            ? t("Invited", "تمت دعوته")
                            : isEligible
                            ? t("Automatically eligible", "مؤهل تلقائياً")
                            : t("Ineligible", "غير مؤهل")}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#334155]">{matchReason}</td>
                      <td className="py-3 px-3 text-[#334155]">
                        {(provider.modes || []).join(" · ").toUpperCase() || "—"}
                      </td>
                      <td className="py-3 ps-3 text-end">
                        {isInvited ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ede9fe] text-[#6d28d9]">
                            {t("INVITED", "مدعو")}
                          </span>
                        ) : isEligible ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#dcfce7] text-[#15803d]">
                            ✓ {t("AUTO MATCHED", "مطابقة تلقائية")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#f1f5f9] text-[#64748b]">
                            {t("INELIGIBLE", "غير مؤهل")}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Email to providers modal */}
      {showEmailModal && (
        <div className="fixed inset-0 z-50 bg-[#061426]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[680px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-[18px] font-extrabold text-[#061426]">
                  {rfq.id} · {t("Email to providers", "بريد لمزودي الخدمة")}
                </h3>
                <p className="text-[12px] text-[#64748b]">
                  {t("Edit the text before you copy", "عدّل النص قبل النسخ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="w-8 h-8 rounded-full hover:bg-[#f1f5f9] flex items-center justify-center cursor-pointer"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[12px] font-bold text-[#061426]">
                {t("Suggested email subject", "عنوان البريد المقترح")}
              </label>
              <input
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] border border-[#cbd5e1] text-[13px] text-[#061426]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[12px] font-bold text-[#061426]">
                {t("Email text", "نص البريد")}
              </label>
              <textarea
                rows={10}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                className="w-full p-3 rounded-[10px] border border-[#cbd5e1] text-[13px] text-[#061426] font-mono"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="h-10 px-4 rounded-[10px] border border-[#cbd5e1] text-[13px] font-bold text-[#061426] cursor-pointer"
              >
                {t("Close", "إغلاق")}
              </button>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="h-10 px-5 rounded-[10px] bg-[#0062e6] text-white text-[13px] font-bold cursor-pointer"
              >
                {copiedEmail ? t("Copied!", "تم النسخ!") : t("Copy email", "نسخ البريد")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Provider modal */}
      {showAddProviderModal && (
        <div className="fixed inset-0 z-50 bg-[#061426]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[500px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-extrabold text-[#061426]">
                {t("Add provider to sourcing list", "إضافة مزود لقائمة التوجيه")}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddProviderModal(false)}
                className="w-8 h-8 rounded-full hover:bg-[#f1f5f9] flex items-center justify-center cursor-pointer"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[280px] overflow-y-auto divide-y divide-[#f1f5f9]">
              {providers.map((p) => {
                const checked = selectedIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex items-center justify-between py-2.5 px-2 hover:bg-[#f8fafc] cursor-pointer"
                  >
                    <div>
                      <div className="text-[13px] font-bold text-[#061426]">{p.company}</div>
                      <div className="text-[11px] text-[#64748b]">{(p.modes || []).join(", ")}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProvider(p.id)}
                      className="w-4 h-4"
                    />
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowAddProviderModal(false)}
                className="h-9 px-5 rounded-[10px] bg-[#0062e6] text-white text-[13px] font-bold cursor-pointer"
              >
                {t("Done", "تم")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Final Call setup modal */}
      {showFinalCallModal && onStartFinalCall && (
        <div className="fixed inset-0 z-50 bg-[#061426]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[440px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <h3 className="text-[16px] font-extrabold text-[#061426]">
              {t("Final Call setup", "إعداد النداء الأخير")}
            </h3>
            <p className="text-[12px] text-[#64748b]">
              {t(
                "Set a deadline window for invited providers to submit or revise their final rates.",
                "حدد مهلة زمنية للمزودين المدعوين لتقديم أو تعديل أسعارهم النهائية."
              )}
            </p>
            <div>
              <label className="text-[12px] font-bold text-[#061426]">
                {t("Window (hours)", "المدة (ساعات)")}
              </label>
              <input
                type="number"
                min={1}
                max={168}
                value={finalCallHours}
                onChange={(e) => setFinalCallHours(Number(e.target.value) || 24)}
                className="w-full h-10 px-3 mt-1 rounded-[10px] border border-[#cbd5e1] text-[13px]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFinalCallModal(false)}
                className="h-9 px-4 rounded-[10px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onStartFinalCall(finalCallHours);
                  setShowFinalCallModal(false);
                }}
                className="h-9 px-5 rounded-[10px] bg-[#f5a623] text-[#061426] text-[12px] font-bold cursor-pointer"
              >
                {t("Start Final Call", "بدء النداء الأخير")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
