import React, { useMemo, useState } from "react";
import { RfqRecord } from "../../../types/domain";
import { ProviderProfile } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { formatAdminStageReference } from "./AdminCommandCenterTab";
import { AdminRfqLeftSidebar } from "./AdminRfqLeftSidebar";
import { IconClose } from "../../../components/ui/Icons";

interface AdminRfqSourcingPanelProps {
  rfq: RfqRecord;
  providers: ProviderProfile[];
  onBack: () => void;
  onViewClientProfile?: () => void;
  onDispatch: (providerIds: string[]) => Promise<void>;
  onStartFinalCall?: (countdownMinutes: number, note?: string) => Promise<void>;
  onRequestClarification?: (note: string) => Promise<void>;
  onEditRequest?: (
    patch: Partial<
      Pick<
        RfqRecord,
        "origin" | "destination" | "incoterm" | "cargo" | "weight" | "ready"
      >
    >
  ) => Promise<void>;
}

export function AdminRfqSourcingPanel({
  rfq,
  providers,
  onBack,
  onViewClientProfile,
  onDispatch,
  onStartFinalCall,
  onRequestClarification,
  onEditRequest,
}: AdminRfqSourcingPanelProps) {
  const { lang, t } = useLanguage();
  const stageRef = formatAdminStageReference(rfq);

  const evaluatedProviders = useMemo(() => {
    const invitedSet = new Set(rfq.dispatchedProviders || []);
    const rfqCountries = [rfq.originCode, rfq.destinationCode]
      .filter(Boolean)
      .map((c) => c.toUpperCase());

    return providers.map((p) => {
      const modes = (p.modes || []).map((m) => m.toLowerCase());
      const modeMatch = modes.length === 0 || modes.includes(rfq.mode.toLowerCase());
      const isInvited = invitedSet.has(p.id);
      const adminLimits = (p.adminLimitedCountries || []).map((c) =>
        c.toUpperCase()
      );
      const blockedByAdminLimit =
        adminLimits.length > 0 &&
        rfqCountries.length > 0 &&
        !rfqCountries.some((c) => adminLimits.includes(c));
      const countryOverlap =
        rfqCountries.length === 0 ||
        (p.countries || []).some((pc) =>
          rfqCountries.some(
            (rc) =>
              pc.toUpperCase() === rc ||
              pc.toUpperCase().includes(rc) ||
              rc.includes(pc.toUpperCase())
          )
        );

      const isEligible =
        modeMatch && p.status === "approved" && !blockedByAdminLimit;

      const matchTitle = !modeMatch
        ? t("Mode not covered", "الوسيلة غير مغطاة")
        : p.status !== "approved"
        ? t("Account not approved", "الحساب غير معتمد")
        : blockedByAdminLimit
        ? t("Restricted by Admin geographic limit", "مقيد جغرافياً من الإدارة")
        : countryOverlap
        ? t("Exact location match", "مطابقة دقيقة للموقع")
        : t("Country-level fallback match", "مطابقة على مستوى الدولة");

      const matchSub = !modeMatch
        ? `${(p.modes || []).join(", ").toUpperCase()} ${t("only", "فقط")}`
        : blockedByAdminLimit
        ? adminLimits.join(" · ")
        : (p.countries || []).slice(0, 3).join(" · ") || t("Global", "عالمي");

      return {
        provider: p,
        isEligible,
        isInvited,
        matchTitle,
        matchSub,
      };
    });
  }, [providers, rfq, t]);

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    evaluatedProviders
      .filter((e) => e.isEligible && !e.isInvited)
      .map((e) => e.provider.id)
  );
  const [dispatching, setDispatching] = useState(false);

  // Modals
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailSubject, setEmailSubject] = useState(
    `Freight Rate Request – ${rfq.origin} to ${rfq.destination} (${stageRef})`
  );
  const [emailBody, setEmailBody] = useState(
    `Dear Team,\n\nPlease provide your best freight quotation for the following shipment:\n\nReference: ${stageRef}\nMode: ${rfq.mode.toUpperCase()} ${rfq.shipmentType || ""}\nOrigin: ${rfq.origin}\nDestination: ${rfq.destination}\nIncoterm: ${rfq.incoterm || "FOB"}\nCargo: ${rfq.cargo || "General Cargo"}\nGross Weight: ${rfq.weight || "TBD"}\n\nKindly share your freight rate, discharge charges, transit time, free time, and validity.\n\nBest regards,\nSpider Freight Operations`
  );
  const [copiedEmail, setCopiedEmail] = useState(false);

  const [showAddProviderModal, setShowAddProviderModal] = useState(false);
  const [showFinalCallModal, setShowFinalCallModal] = useState(false);
  const [finalCallHours, setFinalCallHours] = useState(24);
  const [finalCallNote, setFinalCallNote] = useState("");

  const [showClarifyModal, setShowClarifyModal] = useState(false);
  const [clarifyNote, setClarifyNote] = useState("");

  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    origin: rfq.origin || "",
    destination: rfq.destination || "",
    incoterm: rfq.incoterm || "FOB",
    cargo: rfq.cargo || "",
    weight: rfq.weight || "",
    ready: rfq.ready || "",
  });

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
      setSelectedIds([]);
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
  const invitedCount = evaluatedProviders.filter((e) => e.isInvited).length;

  return (
    <div className="w-full">
      {/* Full-Bleed Dark Sub-Header Breadcrumb Bar */}
      <AdminSubHeaderBar
        breadcrumbs={[
          { label: t("RFQ pipeline", "مسار الطلبات"), onClick: onBack },
          { label: stageRef },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight font-mono">
              {stageRef}
            </h1>
            <span className="text-[13px] text-[#64748b]">
              {rfq.clientCompany} · {rfq.mode.toUpperCase()}
              {rfq.shipmentType ? ` · ${rfq.shipmentType}` : ""} ·{" "}
              {t("Received", "استُلم")}{" "}
              {new Date(rfq.createdAt).toLocaleDateString(
                lang === "ar" ? "ar-EG" : "en-GB",
                { day: "numeric", month: "short", year: "numeric" }
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onEditRequest && (
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className="h-10 px-4 rounded-[8px] bg-white border border-[#061426]/80 hover:bg-[#f8fafc] text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {t("Edit request", "تعديل الطلب")}
              </button>
            )}
            {rfq.stage === "request" && onRequestClarification && (
              <button
                type="button"
                onClick={() => setShowClarifyModal(true)}
                className="h-10 px-4 rounded-[8px] bg-white border border-[#cbd5e1] hover:bg-[#f8fafc] text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {t("Request clarification", "طلب توضيح")}
              </button>
            )}
            {rfq.stage === "rfq" && onStartFinalCall && (
              <button
                type="button"
                onClick={() => setShowFinalCallModal(true)}
                className="h-10 px-4 rounded-[8px] bg-white border border-[#cbd5e1] hover:bg-[#f8fafc] text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {t("Final Call setup", "إعداد النداء الأخير")}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddProviderModal(true)}
              className="h-10 px-4 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold cursor-pointer"
            >
              {t("Add Provider", "إضافة مزود")}
            </button>
            <button
              type="button"
              disabled={dispatching || selectedIds.length === 0}
              onClick={handleDispatch}
              className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] disabled:opacity-50 text-[#061426] text-[13px] font-bold cursor-pointer"
            >
              {dispatching
                ? t("Dispatching...", "جاري الإرسال...")
                : invitedCount > 0
                ? t(
                    `Dispatch additional (${selectedIds.length})`,
                    `إرسال لمزودين إضافيين (${selectedIds.length})`
                  )
                : t(
                    "Dispatch automatic matches",
                    `إرسال للمزودين المطابقين (${selectedIds.length})`
                  )}
            </button>
          </div>
        </div>

        {/* 2-Column Workspace (4 cols Left Sidebar + 8 cols Provider Matching & Dispatch) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4">
            <AdminRfqLeftSidebar
              rfq={rfq}
              onViewClientProfile={onViewClientProfile}
            />
          </div>

          <div className="lg:col-span-8 space-y-4">
            {eligibleCount === 0 && (
              <div className="rounded-[14px] bg-[#fef7e6] border border-[#e5c47b] px-4 py-3 text-[12.5px] text-[#7c3f06]">
                <span className="font-extrabold">
                  {t("Manual sourcing required:", "مطلوب توجيه يدوي:")}{" "}
                </span>
                {t(
                  "No providers matched automatically for this mode and route. Use Add Provider to invite carriers manually.",
                  "لم يتطابق أي مزود تلقائياً لهذا المسار. استخدم إضافة مزود لدعوة الشركات يدوياً."
                )}
              </div>
            )}

            <div className="rounded-[16px] bg-white/95 backdrop-blur-md border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-extrabold text-[#061426]">
                    {t("Provider matching & dispatch", "مطابقة المزودين والإرسال")}
                  </h2>
                  <p className="text-[12px] text-[#64748b] mt-0.5">
                    {t(
                      `${eligibleCount} eligible matches · ${invitedCount} invited · coverage and capability checked against this RFQ.`,
                      `${eligibleCount} مزود مؤهل · ${invitedCount} مدعو · تم فحص التغطية والقدرات لهذا الطلب.`
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowEmailModal(true)}
                  className="h-9 px-4 rounded-[8px] border border-[#061426]/80 bg-white hover:bg-[#f8fafc] text-[12px] font-bold text-[#061426] cursor-pointer"
                >
                  {t("Copy email text", "نسخ نص البريد")}
                </button>
              </div>

              <div className="rounded-[12px] border border-[#e5ecf5] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                        <th className="py-3 ps-4 pe-2 w-10"></th>
                        <th className="py-3 px-3 text-start">
                          {t("Provider", "المزود")}
                        </th>
                        <th className="py-3 px-3 text-start">
                          {t("Match", "المطابقة")}
                        </th>
                        <th className="py-3 px-3 text-start">
                          {t("Capabilities", "القدرات")}
                        </th>
                        <th className="py-3 pe-4 ps-3 text-end">
                          {t("Status", "الحالة")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef2f7]">
                      {evaluatedProviders.map(
                        ({
                          provider,
                          isEligible,
                          isInvited,
                          matchTitle,
                          matchSub,
                        }) => {
                          const checked = selectedIds.includes(provider.id);
                          return (
                            <tr
                              key={provider.id}
                              className="hover:bg-[#f8fafc]/80"
                            >
                              <td className="py-3.5 ps-4 pe-2">
                                <input
                                  type="checkbox"
                                  checked={checked || isInvited}
                                  disabled={isInvited}
                                  onChange={() => toggleProvider(provider.id)}
                                  className="w-4 h-4 rounded border-[#cbd5e1] accent-[#0062e6] cursor-pointer"
                                />
                              </td>
                              <td className="py-3.5 px-3">
                                <div className="font-bold text-[#061426]">
                                  {provider.company}
                                </div>
                                <div className="text-[11px] text-[#64748b]">
                                  {isInvited
                                    ? t("Invited · awaiting quote", "مدعو · بانتظار العرض")
                                    : isEligible
                                    ? t("Automatically eligible", "مؤهل تلقائياً")
                                    : t("Ineligible", "غير مؤهل")}
                                </div>
                              </td>
                              <td className="py-3.5 px-3">
                                <div className="font-medium text-[#061426]">
                                  {matchTitle}
                                </div>
                                <div className="text-[11px] text-[#64748b]">
                                  {matchSub}
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-[#334155] font-medium">
                                {(provider.modes || [])
                                  .map(
                                    (m) =>
                                      m.charAt(0).toUpperCase() + m.slice(1)
                                  )
                                  .join(" · ") || "—"}
                              </td>
                              <td className="py-3.5 pe-4 ps-3 text-end whitespace-nowrap">
                                {isInvited ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ede9fe] text-[#5b21b6]">
                                    <span className="w-1.5 h-1.5 rounded-[2px] bg-[#7c3aed]" />
                                    {t("INVITED", "مدعو")}
                                  </span>
                                ) : isEligible ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e6f7ee] text-[#15803d]">
                                    <span className="w-1.5 h-1.5 rounded-[2px] bg-[#16a34a]" />
                                    ✓ {t("AUTO MATCHED", "مطابقة تلقائية")}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#f1f5f9] text-[#64748b]">
                                    <span className="w-1.5 h-1.5 rounded-[2px] bg-[#94a3b8]" />
                                    {t("INELIGIBLE", "غير مؤهل")}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Email to providers Overlay (Figma 2116:17633) */}
      {showEmailModal && (
        <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[680px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-[18px] font-extrabold text-[#061426]">
                  {stageRef} · {t("Email to providers", "بريد لمزودي الخدمة")}
                </h3>
                <p className="text-[12px] text-[#64748b] mt-0.5">
                  {t(
                    "Edit the text before you copy. Client identity is kept confidential.",
                    "عدّل النص قبل النسخ. هوية العميل محمية بالكامل."
                  )}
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
                className="w-full p-3 rounded-[10px] border border-[#cbd5e1] text-[12.5px] text-[#061426] font-mono"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="h-10 px-4 rounded-[8px] border border-[#cbd5e1] text-[13px] font-bold text-[#061426] cursor-pointer"
              >
                {t("Close", "إغلاق")}
              </button>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="h-10 px-5 rounded-[8px] bg-[#0062e6] text-white text-[13px] font-bold cursor-pointer"
              >
                {copiedEmail
                  ? t("Copied!", "تم النسخ!")
                  : t("Copy email", "نسخ البريد")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Provider Dialog */}
      {showAddProviderModal && (
        <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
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
                      <div className="text-[13px] font-bold text-[#061426]">
                        {p.company}
                      </div>
                      <div className="text-[11px] text-[#64748b]">
                        {(p.modes || []).join(" · ").toUpperCase()} ·{" "}
                        {(p.countries || []).join(", ")}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProvider(p.id)}
                      className="w-4 h-4 accent-[#0062e6]"
                    />
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowAddProviderModal(false)}
                className="h-9 px-5 rounded-[8px] bg-[#0062e6] text-white text-[13px] font-bold cursor-pointer"
              >
                {t("Done", "تم")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Final Call setup Dialog (passes hours * 60 minutes!) */}
      {showFinalCallModal && onStartFinalCall && (
        <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[460px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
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
            <div>
              <label className="text-[12px] font-bold text-[#061426]">
                {t("Note to providers (optional)", "ملاحظة للمزودين (اختياري)")}
              </label>
              <textarea
                rows={3}
                value={finalCallNote}
                onChange={(e) => setFinalCallNote(e.target.value)}
                className="w-full p-3 mt-1 rounded-[10px] border border-[#cbd5e1] text-[12.5px]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFinalCallModal(false)}
                className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onStartFinalCall(finalCallHours * 60, finalCallNote);
                  setShowFinalCallModal(false);
                }}
                className="h-9 px-5 rounded-[8px] bg-[#f3a126] text-[#061426] text-[12px] font-bold cursor-pointer"
              >
                {t("Start Final Call", "بدء النداء الأخير")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Request Clarification Dialog */}
      {showClarifyModal && onRequestClarification && (
        <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[460px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <h3 className="text-[16px] font-extrabold text-[#061426]">
              {t("Request client clarification", "طلب توضيح من العميل")}
            </h3>
            <textarea
              rows={4}
              value={clarifyNote}
              onChange={(e) => setClarifyNote(e.target.value)}
              placeholder={t(
                "Describe what needs to be clarified on cargo, documents, or route...",
                "اكتب التفاصيل المطلوب توضيحها بخصوص البضاعة أو المستندات أو المسار..."
              )}
              className="w-full p-3 rounded-[10px] border border-[#cbd5e1] text-[13px]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowClarifyModal(false)}
                className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onRequestClarification(clarifyNote);
                  setShowClarifyModal(false);
                  setClarifyNote("");
                }}
                className="h-9 px-5 rounded-[8px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
              >
                {t("Send request", "إرسال للعميل")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Request Dialog */}
      {showEditModal && onEditRequest && (
        <div className="fixed inset-0 z-50 bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[520px] rounded-[20px] bg-white shadow-2xl border border-[#e2e8f0] p-6 space-y-4">
            <h3 className="text-[16px] font-extrabold text-[#061426]">
              {t("Edit request details", "تعديل بيانات الطلب")}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
              <div>
                <label className="font-bold text-[#475569]">
                  {t("Origin", "المنشأ")}
                </label>
                <input
                  type="text"
                  value={editForm.origin}
                  onChange={(e) =>
                    setEditForm({ ...editForm, origin: e.target.value })
                  }
                  className="w-full h-9 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                />
              </div>
              <div>
                <label className="font-bold text-[#475569]">
                  {t("Destination", "الوجهة")}
                </label>
                <input
                  type="text"
                  value={editForm.destination}
                  onChange={(e) =>
                    setEditForm({ ...editForm, destination: e.target.value })
                  }
                  className="w-full h-9 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                />
              </div>
              <div>
                <label className="font-bold text-[#475569]">
                  {t("Incoterm", "شروط التسليم")}
                </label>
                <input
                  type="text"
                  value={editForm.incoterm}
                  onChange={(e) =>
                    setEditForm({ ...editForm, incoterm: e.target.value })
                  }
                  className="w-full h-9 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                />
              </div>
              <div>
                <label className="font-bold text-[#475569]">
                  {t("Gross weight", "الوزن")}
                </label>
                <input
                  type="text"
                  value={editForm.weight}
                  onChange={(e) =>
                    setEditForm({ ...editForm, weight: e.target.value })
                  }
                  className="w-full h-9 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-[#475569]">
                  {t("Commodity", "وصف البضاعة")}
                </label>
                <input
                  type="text"
                  value={editForm.cargo}
                  onChange={(e) =>
                    setEditForm({ ...editForm, cargo: e.target.value })
                  }
                  className="w-full h-9 px-3 mt-1 rounded-[8px] border border-[#cbd5e1]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onEditRequest(editForm);
                  setShowEditModal(false);
                }}
                className="h-9 px-5 rounded-[8px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
              >
                {t("Save changes", "حفظ التغييرات")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
