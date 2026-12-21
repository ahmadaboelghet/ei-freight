import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { RfqRecord } from "../../../../types/domain";
import {
  submitClientAmendmentChanges,
  submitClientAmendmentRequest,
} from "../../../../services/rfqService";
import { useLanguage } from "../../../../contexts/LanguageContext";

interface ClientAmendmentBarAndDialogsProps {
  liveRfq?: RfqRecord | null;
}

export function ClientAmendmentBarAndDialogs({
  liveRfq,
}: ClientAmendmentBarAndDialogsProps) {
  const { isArabic, t } = useLanguage();

  const [showAskDialog, setShowAskDialog] = useState(false);
  const [reason, setReason] = useState("");
  const [submittingAsk, setSubmittingAsk] = useState(false);

  const [showEditDialog, setShowEditDialog] = useState(false);
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [incoterm, setIncoterm] = useState("");
  const [cargo, setCargo] = useState("");
  const [weight, setWeight] = useState("");
  const [ready, setReady] = useState("");
  const [notes, setNotes] = useState("");
  const [submittingEdit, setSubmittingEdit] = useState(false);

  const preApprovalStage = useMemo(
    () =>
      liveRfq &&
      ["request", "rfq", "offer", "quotation"].includes(liveRfq.stage),
    [liveRfq]
  );

  if (!liveRfq || !preApprovalStage) return null;

  const req = liveRfq.amendmentRequest;
  const status = req?.status;
  const version = liveRfq.versionNumber || 1;

  const openEditModal = () => {
    setOrigin(liveRfq.origin || "");
    setDestination(liveRfq.destination || "");
    setIncoterm(liveRfq.incoterm || "FOB");
    setCargo(liveRfq.cargo || "");
    setWeight(liveRfq.weight || "");
    setReady(liveRfq.ready || "");
    setNotes(liveRfq.clientNotes || "");
    setShowEditDialog(true);
  };

  const computedChanges = (() => {
    const list: Array<{
      fieldEn: string;
      fieldAr: string;
      previousEn: string;
      previousAr: string;
      updatedEn: string;
      updatedAr: string;
      type?: "modified" | "added" | "removed";
    }> = [];
    if (origin.trim() !== (liveRfq.origin || "")) {
      list.push({
        fieldEn: "Origin",
        fieldAr: "ميناء/مدينة المغادرة",
        previousEn: liveRfq.origin || "—",
        previousAr: liveRfq.origin || "—",
        updatedEn: origin.trim(),
        updatedAr: origin.trim(),
        type: "modified",
      });
    }
    if (destination.trim() !== (liveRfq.destination || "")) {
      list.push({
        fieldEn: "Destination",
        fieldAr: "ميناء/مدينة الوصول",
        previousEn: liveRfq.destination || "—",
        previousAr: liveRfq.destination || "—",
        updatedEn: destination.trim(),
        updatedAr: destination.trim(),
        type: "modified",
      });
    }
    if (incoterm.trim() !== (liveRfq.incoterm || "")) {
      list.push({
        fieldEn: "Incoterm",
        fieldAr: "شرط التسليم",
        previousEn: liveRfq.incoterm || "—",
        previousAr: liveRfq.incoterm || "—",
        updatedEn: incoterm.trim(),
        updatedAr: incoterm.trim(),
        type: "modified",
      });
    }
    if (cargo.trim() !== (liveRfq.cargo || "")) {
      list.push({
        fieldEn: "Cargo",
        fieldAr: "البضاعة",
        previousEn: liveRfq.cargo || "—",
        previousAr: liveRfq.cargo || "—",
        updatedEn: cargo.trim(),
        updatedAr: cargo.trim(),
        type: "modified",
      });
    }
    if (weight.trim() !== (liveRfq.weight || "")) {
      list.push({
        fieldEn: "Gross weight",
        fieldAr: "الوزن الإجمالي",
        previousEn: liveRfq.weight || "—",
        previousAr: liveRfq.weight || "—",
        updatedEn: weight.trim(),
        updatedAr: weight.trim(),
        type: "modified",
      });
    }
    if (ready.trim() !== (liveRfq.ready || "")) {
      list.push({
        fieldEn: "Cargo ready date",
        fieldAr: "تاريخ جاهزية البضاعة",
        previousEn: liveRfq.ready || "—",
        previousAr: liveRfq.ready || "—",
        updatedEn: ready.trim(),
        updatedAr: ready.trim(),
        type: liveRfq.ready ? "modified" : "added",
      });
    }
    if (notes.trim() !== (liveRfq.clientNotes || "")) {
      list.push({
        fieldEn: "Notes",
        fieldAr: "ملاحظات",
        previousEn: liveRfq.clientNotes || "—",
        previousAr: liveRfq.clientNotes || "—",
        updatedEn: notes.trim() || "—",
        updatedAr: notes.trim() || "—",
        type: liveRfq.clientNotes ? "modified" : "added",
      });
    }
    return list;
  })();

  const handleRequestAmendment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    setSubmittingAsk(true);
    try {
      await submitClientAmendmentRequest(
        liveRfq.id,
        reason.trim(),
        liveRfq.clientName
      );
      setReason("");
      setShowAskDialog(false);
    } finally {
      setSubmittingAsk(false);
    }
  };

  const handleSubmitChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (computedChanges.length === 0) return;
    setSubmittingEdit(true);
    try {
      await submitClientAmendmentChanges(
        liveRfq.id,
        {
          origin: origin.trim(),
          destination: destination.trim(),
          route: `${origin.trim()} ➔ ${destination.trim()}`,
          incoterm: incoterm.trim(),
          cargo: cargo.trim(),
          weight: weight.trim(),
          ready: ready.trim(),
          clientNotes: notes.trim(),
        },
        computedChanges
      );
      setShowEditDialog(false);
    } finally {
      setSubmittingEdit(false);
    }
  };

  return (
    <>
      <div className="rounded-[12px] border border-white/95 bg-white/75 backdrop-blur-[10px] px-4 py-3 shadow-[2px_8px_22px_rgba(10,31,61,0.06)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-bold text-[#061426]">
              {t(
                `Request Version ${String(version).padStart(2, "0")}`,
                `إصدار الطلب ${String(version).padStart(2, "0")}`
              )}
            </span>
            {status === "pending_authorization" && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#fff4dc] text-[#9a5b00] text-[11px] font-bold uppercase">
                {t("Pending authorization", "بانتظار السماح بالتعديل")}
              </span>
            )}
            {status === "editing_approved" && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#e8f1ff] text-[#1d4f91] text-[11px] font-bold uppercase">
                {t("Authorized for editing", "تم السماح بالتعديل")}
              </span>
            )}
            {status === "pending_review" && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#fff4dc] text-[#9a5b00] text-[11px] font-bold uppercase">
                {t("Amendment pending review", "التعديل قيد المراجعة")}
              </span>
            )}
            {status === "returned_for_correction" && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#fdeceb] text-[#b42318] text-[11px] font-bold uppercase">
                {t("Returned for correction", "مطلوب تصحيح التعديل")}
              </span>
            )}
          </div>

          <p className="text-[12px] font-medium text-[#4e5e75]">
            {status === "pending_authorization"
              ? t(
                  "Your amendment request is waiting for Spider Operations authorization.",
                  "طلب التعديل بانتظار موافقة عمليات Spider لفتح التعديل."
                )
              : status === "editing_approved"
              ? t(
                  "Editing is unlocked. Update your shipment details and submit for review.",
                  "تم فتح التعديل. حدّث تفاصيل شحنتك وأرسلها للمراجعة."
                )
              : status === "returned_for_correction"
              ? `${t("Correction feedback:", "ملاحظات التصحيح:")} ${
                  req?.correctionFeedback || ""
                }`
              : status === "pending_review"
              ? t(
                  "Your proposed changes are under Operations review. The current version remains active until published.",
                  "التعديلات المقترحة قيد المراجعة. يظل الإصدار الحالي نشطاً حتى النشر."
                )
              : status === "rejected" && req?.rejectionReason
              ? `${t("Last amendment rejected:", "تم رفض آخر تعديل:")} ${
                  req.rejectionReason
                }`
              : liveRfq.amendment
              ? t(
                  "Updated by the Spider team. Need another change? Request an amendment.",
                  "تم التحديث بواسطة فريق Spider. هل تحتاج تعديلاً آخر؟ اطلب تعديلاً."
                )
              : t(
                  "Submitted requests are locked. You can request an amendment if shipment details changed.",
                  "الطلبات المرسلة مغلقة للتعديل. يمكنك طلب تعديل الطلب إذا تغيرت تفاصيل الشحنة."
                )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(status === "editing_approved" ||
            status === "returned_for_correction") && (
            <button
              type="button"
              onClick={openEditModal}
              className="h-[38px] px-4 rounded-[8px] bg-[#f1a037] hover:bg-[#e08f26] text-[#061529] text-[13px] font-bold cursor-pointer"
            >
              {t("Edit Request", "تعديل الطلب")}
            </button>
          )}
          {(!status || status === "published" || status === "rejected") && (
            <button
              type="button"
              onClick={() => setShowAskDialog(true)}
              className="h-[38px] px-4 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[#061426] hover:bg-[#f2f5fa] text-[13px] font-bold cursor-pointer"
            >
              {t("Request Amendment", "طلب تعديل الطلب")}
            </button>
          )}
        </div>
      </div>

      {/* Dialog: Request Amendment (Reason required) */}
      {showAskDialog &&
        createPortal(
          <div
            dir={isArabic ? "rtl" : "ltr"}
            className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-[#061529]/60 backdrop-blur-[2px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !submittingAsk)
                setShowAskDialog(false);
            }}
          >
            <form
              onSubmit={handleRequestAmendment}
              className="w-full max-w-[540px] bg-white rounded-[18px] p-6 shadow-[0px_24px_64px_0px_#0615293d] space-y-4"
            >
              <div className="space-y-1">
                <h3 className="text-[16px] font-bold text-[#061426]">
                  {t("Request Amendment", "طلب تعديل الطلب")}
                </h3>
                <p className="text-[13px] text-[#4e5e75]">
                  {t(
                    "Explain what changed and why you need to edit this submitted request.",
                    "وضّح ما الذي تغير وسبب حاجتك لتعديل هذا الطلب."
                  )}
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="block text-[13px] font-semibold text-[#061426]">
                  {t("Reason for amendment (required)", "سبب التعديل (مطلوب)")}
                </label>
                <textarea
                  rows={3}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t(
                    "e.g. Cargo ready date shifted or container count changed…",
                    "مثال: تغير موعد جاهزية البضاعة أو عدد الحاويات…"
                  )}
                  className="w-full p-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submittingAsk}
                  onClick={() => setShowAskDialog(false)}
                  className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="submit"
                  disabled={submittingAsk || !reason.trim()}
                  className="h-[42px] px-5 rounded-[8px] bg-[#f1a037] hover:bg-[#e08f26] disabled:opacity-50 text-[#061529] text-[14px] font-bold cursor-pointer"
                >
                  {submittingAsk
                    ? t("Submitting…", "جارٍ الإرسال…")
                    : t("Submit Amendment Request", "إرسال طلب التعديل")}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Dialog: Edit Request & Submit Amendment for Review */}
      {showEditDialog &&
        createPortal(
          <div
            dir={isArabic ? "rtl" : "ltr"}
            className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-[#061529]/60 backdrop-blur-[2px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !submittingEdit)
                setShowEditDialog(false);
            }}
          >
            <form
              onSubmit={handleSubmitChanges}
              className="w-full max-w-[640px] max-h-[90vh] overflow-y-auto bg-white rounded-[18px] p-6 shadow-[0px_24px_64px_0px_#0615293d] space-y-4"
            >
              <div className="space-y-1">
                <h3 className="text-[16px] font-bold text-[#061426]">
                  {t("Edit Request", "تعديل الطلب")}
                </h3>
                <p className="text-[13px] text-[#4e5e75]">
                  {t(
                    "Changes stay hidden from providers until Operations approves and publishes.",
                    "تبقى التعديلات مخفية عن المزودين حتى توافق العمليات وتنشرها."
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[12px] font-semibold text-[#182436]">
                    {t("Origin", "ميناء/مدينة المغادرة")}
                  </label>
                  <input
                    type="text"
                    required
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[12px] font-semibold text-[#182436]">
                    {t("Destination", "ميناء/مدينة الوصول")}
                  </label>
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[12px] font-semibold text-[#182436]">
                    {t("Incoterm", "شرط التسليم")}
                  </label>
                  <input
                    type="text"
                    value={incoterm}
                    onChange={(e) => setIncoterm(e.target.value)}
                    className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[12px] font-semibold text-[#182436]">
                    {t("Cargo ready date", "تاريخ جاهزية البضاعة")}
                  </label>
                  <input
                    type="text"
                    value={ready}
                    onChange={(e) => setReady(e.target.value)}
                    className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[12px] font-semibold text-[#182436]">
                    {t("Cargo description", "وصف البضاعة")}
                  </label>
                  <input
                    type="text"
                    required
                    value={cargo}
                    onChange={(e) => setCargo(e.target.value)}
                    className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[12px] font-semibold text-[#182436]">
                    {t("Gross weight", "الوزن الإجمالي")}
                  </label>
                  <input
                    type="text"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[12px] font-semibold text-[#182436]">
                  {t("Notes", "ملاحظات")}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
                <button
                  type="button"
                  disabled={submittingEdit}
                  onClick={() => setShowEditDialog(false)}
                  className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="submit"
                  disabled={submittingEdit || computedChanges.length === 0}
                  className="h-[42px] px-5 rounded-[8px] bg-[#f1a037] hover:bg-[#e08f26] disabled:opacity-50 text-[#061529] text-[14px] font-bold cursor-pointer"
                >
                  {submittingEdit
                    ? t("Submitting…", "جارٍ الإرسال…")
                    : t("Submit Amendment for Review", "إرسال التعديل للمراجعة")}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </>
  );
}
