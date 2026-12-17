import React, { useMemo, useState } from "react";
import { RfqRecord, RfqQuote } from "../../../types/domain";
import { useLanguage } from "../../../contexts/LanguageContext";
import { IconCheck, IconClose, IconPackage } from "../../../components/ui/Icons";

interface AdminRfqCommercialExecutionPanelProps {
  rfq: RfqRecord;
  onBack: () => void;
  onSendToClient: (selectedQuoteIds: string[], markups: Record<string, number>) => Promise<void>;
  onStartExecution: () => Promise<void>;
  onCompleteShipment: () => Promise<void>;
}

export function AdminRfqCommercialExecutionPanel({
  rfq,
  onBack,
  onSendToClient,
  onStartExecution,
  onCompleteShipment,
}: AdminRfqCommercialExecutionPanelProps) {
  const { lang, t } = useLanguage();
  const quotes = rfq.quotes || [];

  const [selectedQuoteIds, setSelectedQuoteIds] = useState<string[]>(() =>
    quotes.filter((q) => q.status === "active" || q.status === "selected").map((q) => q.id)
  );
  const [markupType, setMarkupType] = useState<"percent" | "fixed">("percent");
  const [markupValue, setMarkupValue] = useState<number>(10);
  const [showMarkupModal, setShowMarkupModal] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const computeSellingPrice = (q: RfqQuote) => {
    if (q.sellingPrice && q.sellingPrice > 0) return q.sellingPrice;
    const base = q.totalPrice || 0;
    if (markupType === "percent") return Math.round(base * (1 + markupValue / 100));
    return base + markupValue;
  };

  const toggleQuote = (id: string) => {
    setSelectedQuoteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const awardedQuote = useMemo(
    () =>
      quotes.find((q) => q.id === rfq.selectedQuoteId) ||
      quotes.find((q) => q.status === "selected"),
    [quotes, rfq.selectedQuoteId]
  );

  const handleConfirmSend = async () => {
    if (selectedQuoteIds.length === 0) return;
    setSubmitting(true);
    try {
      const markups: Record<string, number> = {};
      selectedQuoteIds.forEach((id) => {
        const q = quotes.find((x) => x.id === id);
        if (q) {
          markups[id] = computeSellingPrice(q);
        }
      });
      await onSendToClient(selectedQuoteIds, markups);
      setShowSendModal(false);
    } finally {
      setSubmitting(false);
    }
  };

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
          {rfq.stage === "offer" && (
            <>
              <button
                type="button"
                onClick={() => setShowMarkupModal(true)}
                className="h-10 px-4 rounded-[10px] bg-white border border-[#cbd5e1] hover:bg-[#f8fafc] text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {t("Set markup", "تحديد الهامش")}
              </button>
              <button
                type="button"
                disabled={selectedQuoteIds.length === 0}
                onClick={() => setShowSendModal(true)}
                className="h-10 px-5 rounded-[10px] bg-[#f5a623] hover:bg-[#e09416] disabled:opacity-50 text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {t(
                  `Send to client (${selectedQuoteIds.length})`,
                  `إرسال للعميل (${selectedQuoteIds.length})`
                )}
              </button>
            </>
          )}

          {rfq.stage === "quotation" && (
            <span className="px-4 py-2 rounded-[10px] bg-[#fef9c3] text-[#a16207] text-[12px] font-bold">
              {t("Offers sent · awaiting client", "تم إرسال العروض · بانتظار العميل")}
            </span>
          )}

          {rfq.stage === "approved" && (
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                try {
                  await onStartExecution();
                } finally {
                  setSubmitting(false);
                }
              }}
              className="h-10 px-5 rounded-[10px] bg-[#f5a623] hover:bg-[#e09416] text-[#061426] text-[13px] font-bold cursor-pointer"
            >
              {submitting ? t("Starting...", "جاري البدء...") : t("Start execution", "بدء التنفيذ")}
            </button>
          )}

          {rfq.stage === "in_progress" && (
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                try {
                  await onCompleteShipment();
                } finally {
                  setSubmitting(false);
                }
              }}
              className="h-10 px-5 rounded-[10px] bg-[#1f9d55] hover:bg-[#198246] text-white text-[13px] font-bold cursor-pointer"
            >
              {submitting ? t("Completing...", "جاري الإكمال...") : t("Complete shipment", "إتمام الشحنة")}
            </button>
          )}

          {rfq.stage === "history" && (
            <span className="px-4 py-2 rounded-[10px] bg-[#e2e8f0] text-[#334155] text-[12px] font-bold">
              {t("Closed · History", "مغلق · السجل")}
            </span>
          )}
        </div>
      </div>

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 4 cols */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-4">
            <div className="text-[14px] font-bold text-[#061426]">{rfq.clientCompany}</div>
            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10px] font-bold">
              <IconCheck className="w-3 h-3" />
              {t("Approved", "معتمد")}
            </span>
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
        </div>

        {/* Right 8 cols */}
        <div className="lg:col-span-8 space-y-4">
          {awardedQuote && ["approved", "in_progress", "history"].includes(rfq.stage) && (
            <div className="rounded-[16px] bg-[#061426] text-white p-5 space-y-3 shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#3f9beb]">
                  {t("AWARDED OFFER", "العرض المعتمد")}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#1f9d55]/20 text-[#4ade80] text-[11px] font-bold">
                  {rfq.stage === "history"
                    ? t("Completed", "مكتمل")
                    : rfq.stage === "in_progress"
                    ? t("In execution", "قيد التنفيذ")
                    : t("Approved by client", "معتمد من العميل")}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[18px] font-extrabold">{awardedQuote.providerCompany}</div>
                  <div className="text-[12px] text-[#9cb1c9]">
                    {awardedQuote.transitDays} {t("days transit", "يوم عبور")} ·{" "}
                    {awardedQuote.routingType}
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-[20px] font-extrabold text-[#f5a623]">
                    {awardedQuote.currency}{" "}
                    {(awardedQuote.sellingPrice ?? awardedQuote.totalPrice).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-[#9cb1c9]">
                    {t("Cost:", "التكلفة:")} {awardedQuote.currency}{" "}
                    {awardedQuote.totalPrice.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-[16px] bg-white/90 border border-white shadow-sm p-5 space-y-4">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#061426]">
                {t("Commercial review & provider offers", "المراجعة التجارية وعروض المزودين")}
              </h2>
              <p className="text-[12px] text-[#64748b]">
                {quotes.length === 0
                  ? t("No offers submitted yet.", "لم يتم تقديم عروض بعد.")
                  : t(
                      `${quotes.length} offer(s) received · select offers to shortlist and send to client.`,
                      `تم استلام ${quotes.length} عرض · اختر العروض لإرسالها للعميل.`
                    )}
              </p>
            </div>

            {quotes.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-[12px]">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] text-[11px] font-semibold text-[#64748b]">
                      {rfq.stage === "offer" && <th className="py-2.5 pe-2 w-8"></th>}
                      <th className="py-2.5 px-3 text-start">{t("Provider", "المزود")}</th>
                      <th className="py-2.5 px-3 text-start">{t("Transit", "العبور")}</th>
                      <th className="py-2.5 px-3 text-end">{t("Cost", "التكلفة")}</th>
                      <th className="py-2.5 px-3 text-end">{t("Client Price", "سعر العميل")}</th>
                      <th className="py-2.5 ps-3 text-end">{t("Status", "الحالة")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9]">
                    {quotes.map((q) => {
                      const selling = computeSellingPrice(q);
                      const checked = selectedQuoteIds.includes(q.id);
                      return (
                        <tr key={q.id} className="hover:bg-[#f8fafc]">
                          {rfq.stage === "offer" && (
                            <td className="py-3 pe-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleQuote(q.id)}
                                className="w-4 h-4 rounded border-[#cbd5e1]"
                              />
                            </td>
                          )}
                          <td className="py-3 px-3 font-bold text-[#061426]">{q.providerCompany}</td>
                          <td className="py-3 px-3 text-[#334155]">
                            {q.transitDays} {t("days", "يوم")} · {q.routingType}
                          </td>
                          <td className="py-3 px-3 text-end text-[#334155]">
                            {q.currency} {q.totalPrice.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-end font-bold text-[#0062e6]">
                            {q.currency} {selling.toLocaleString()}
                          </td>
                          <td className="py-3 ps-3 text-end">
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#eff6ff] text-[#0062e6] uppercase">
                              {q.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Set markup modal */}
      {showMarkupModal && (
        <div className="fixed inset-0 z-50 bg-[#061426]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[520px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-extrabold text-[#061426]">
                {t(
                  `Set markup for ${selectedQuoteIds.length} selected offers`,
                  `تحديد الهامش لـ ${selectedQuoteIds.length} عروض مختارة`
                )}
              </h3>
              <button
                type="button"
                onClick={() => setShowMarkupModal(false)}
                className="w-8 h-8 rounded-full hover:bg-[#f1f5f9] flex items-center justify-center cursor-pointer"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMarkupType("percent")}
                className={`h-10 rounded-[10px] border text-[12px] font-bold cursor-pointer ${
                  markupType === "percent"
                    ? "bg-[#061426] text-white border-[#061426]"
                    : "bg-white text-[#061426] border-[#cbd5e1]"
                }`}
              >
                {t("Percentage (%)", "نسبة مئوية (%)")}
              </button>
              <button
                type="button"
                onClick={() => setMarkupType("fixed")}
                className={`h-10 rounded-[10px] border text-[12px] font-bold cursor-pointer ${
                  markupType === "fixed"
                    ? "bg-[#061426] text-white border-[#061426]"
                    : "bg-white text-[#061426] border-[#cbd5e1]"
                }`}
              >
                {t("Fixed amount (+)", "مبلغ ثابت (+)")}
              </button>
            </div>

            <div>
              <label className="text-[12px] font-bold text-[#061426]">
                {markupType === "percent" ? t("Markup %", "نسبة الهامش %") : t("Markup amount", "قيمة الهامش")}
              </label>
              <input
                type="number"
                min={0}
                value={markupValue}
                onChange={(e) => setMarkupValue(Number(e.target.value) || 0)}
                className="w-full h-10 px-3 mt-1 rounded-[10px] border border-[#cbd5e1] text-[13px]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowMarkupModal(false)}
                className="h-9 px-5 rounded-[10px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
              >
                {t("Apply", "تطبيق")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Send to client confirmation modal */}
      {showSendModal && (
        <div className="fixed inset-0 z-50 bg-[#061426]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[480px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <h3 className="text-[16px] font-extrabold text-[#061426]">
              {t("Send quotation to client", "إرسال عرض السعر للعميل")}
            </h3>
            <p className="text-[12px] text-[#64748b]">
              {t(
                `You are about to send ${selectedQuoteIds.length} shortlisted offer(s) to ${rfq.clientCompany}.`,
                `أنت على وشك إرسال ${selectedQuoteIds.length} عرض إلى ${rfq.clientCompany}.`
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSendModal(false)}
                className="h-9 px-4 rounded-[10px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSend}
                className="h-9 px-5 rounded-[10px] bg-[#f5a623] text-[#061426] text-[12px] font-bold cursor-pointer"
              >
                {submitting ? t("Sending...", "جاري الإرسال...") : t("Confirm & Send", "تأكيد وإرسال")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
