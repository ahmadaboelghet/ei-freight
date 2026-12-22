/**
 * @file src/pages/dashboard/admin/AdminDemoToolsTab.tsx
 * @description Super Admin Tab 8: Demo data reset tools & confirmation modal.
 */

import { useState } from "react";
import { IconClose, IconRefresh, IconSparkles } from "../../../components/ui/Icons";
import { useLanguage } from "../../../contexts/LanguageContext";
import {
  ClientProfile,
  resetAllClientLimits,
  resetClientLimit,
  resetEntireDemo,
  resetRfq,
} from "../../../services/rfqService";
import { RfqRecord } from "../../../types/domain";

interface AdminDemoToolsTabProps {
  rfqs: RfqRecord[];
  clients: ClientProfile[];
  onSuccessToast: (msg: string) => void;
}

const SEEDED_RFQS = [
  {
    id: "RFQ-1048",
    route: "Shanghai Port, CN → Alexandria Port, EG",
    seedStatus: "offers_sent",
  },
  {
    id: "RFQ-1049",
    route: "Frankfurt Airport, DE → Cairo International Airport, EG",
    seedStatus: "quotes_received",
  },
  {
    id: "RFQ-1050",
    route: "Dubai, AE → Riyadh, SA",
    seedStatus: "admin_review",
  },
  {
    id: "RFQ-1051",
    route: "Shenzhen, CN → Giza, EG",
    seedStatus: "draft",
  },
] as const;

const STATUS_LABELS: Record<string, { en: string; ar: string }> = {
  offers_sent: { en: "Offers Sent", ar: "تم إرسال العروض" },
  quotes_received: { en: "Quotes Received", ar: "تم استلام العروض" },
  admin_review: { en: "Admin Review", ar: "مراجعة الإدارة" },
  draft: { en: "Draft", ar: "مسودة" },
  matching: { en: "Matching", ar: "جاري المطابقة" },
  dispatched: { en: "Dispatched", ar: "تم الإرسال للناقلين" },
  selected: { en: "Selected", ar: "تم الاختيار" },
  in_progress: { en: "In Progress", ar: "قيد التنفيذ" },
  completed: { en: "Completed", ar: "مكتمل" },
};

export function AdminDemoToolsTab({
  rfqs,
  clients,
  onSuccessToast,
}: AdminDemoToolsTabProps) {
  const { t, isArabic } = useLanguage();
  const [confirmModal, setConfirmModal] = useState<{
    type: "entire" | "all-clients" | "client" | "rfq";
    id?: string;
    title: string;
    description: string;
  } | null>(null);

  async function handleConfirmReset() {
    if (!confirmModal) return;
    try {
      if (confirmModal.type === "entire") {
        await resetEntireDemo();
        onSuccessToast(t("Demo reset completed", "تمت إعادة ضبط التجربة بالكامل بنجاح"));
      } else if (confirmModal.type === "all-clients") {
        await resetAllClientLimits();
        onSuccessToast(t("All client limits reset", "تم تصفير حدود جميع العملاء بنجاح"));
      } else if (confirmModal.type === "client" && confirmModal.id) {
        await resetClientLimit(confirmModal.id);
        onSuccessToast(t("Client limit reset", "تمت إعادة ضبط استخدام العميل"));
      } else if (confirmModal.type === "rfq" && confirmModal.id) {
        await resetRfq(confirmModal.id);
        onSuccessToast(t("RFQ reset completed", `تمت إعادة ضبط الطلب ${confirmModal.id}`));
      }
    } catch (err) {
      console.error("Reset error:", err);
    } finally {
      setConfirmModal(null);
    }
  }

  function getStatusText(status?: string): string {
    if (!status) return "—";
    const entry = STATUS_LABELS[status];
    return entry ? (isArabic ? entry.ar : entry.en) : status;
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
      <div className="heading">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {t("Demo data tools", "أدوات بيانات العرض")}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {t(
              "Restore repeatable test scenarios without changing the current viewport.",
              "استعد سيناريوهات الاختبار دون تغيير حجم الشاشة الحالي."
            )}
          </p>
        </div>
      </div>

      <div className="notice flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 text-amber-700">
          <IconSparkles size={18} />
        </div>
        <div>
          {t(
            "Every reset asks for confirmation and explains the exact records it will change.",
            "كل إعادة ضبط تطلب تأكيداً وتوضح البيانات التي ستتغير."
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <div className="card bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="card-head p-5 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              {t("Application reset", "إعادة ضبط التطبيق")}
            </h2>
          </div>
          <div className="card-body p-5 space-y-4">
            <div>
              <b className="block text-sm font-bold text-slate-900">
                {t("Reset Entire Demo", "إعادة ضبط التجربة بالكامل")}
              </b>
              <p className="meta text-xs text-slate-500 mt-1">
                {t(
                  "Restore seeded clients, providers, RFQs, quotations, selections, usage counters, statuses, and settings.",
                  "استعادة العملاء ومقدمي الخدمة والطلبات والعروض والاختيارات والعدادات والحالات والإعدادات الأصلية."
                )}
              </p>
              <button
                type="button"
                className="btn-shine btn primary mt-3 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs cursor-pointer transition shadow-md shadow-blue-500/25 flex items-center gap-2"
                onClick={() =>
                  setConfirmModal({
                    type: "entire",
                    title: t("Reset entire demo?", "إعادة ضبط التجربة بالكامل؟"),
                    description: t(
                      "All clients, providers, RFQs, quotations, selections, monthly usage, account statuses, capabilities, and demo settings will return to the original seeded state.",
                      "استعادة العملاء ومقدمي الخدمة والطلبات والعروض والاختيارات والعدادات والحالات والإعدادات الأصلية بالكامل."
                    ),
                  })
                }
              >
                {t("Reset entire demo", "إعادة ضبط التجربة بالكامل")}
              </button>
            </div>

            <div className="divider" />

            <div>
              <b className="block text-sm font-bold text-slate-900">
                {t("Reset All Client Limits", "إعادة ضبط حدود كل العملاء")}
              </b>
              <p className="meta text-xs text-slate-500 mt-1">
                {t(
                  "Set monthly usage to zero for all clients. All other records remain unchanged.",
                  "تصفير الاستخدام الشهري لكل العملاء مع إبقاء كل البيانات الأخرى دون تغيير."
                )}
              </p>
              <button
                type="button"
                className="btn ghost mt-3 px-4 py-2 border border-slate-200 hover:bg-slate-50 text-blue-600 rounded-xl font-bold text-xs cursor-pointer transition"
                onClick={() =>
                  setConfirmModal({
                    type: "all-clients",
                    title: t("Reset all client limits?", "إعادة ضبط حدود كل العملاء؟"),
                    description: t(
                      "Monthly usage will be set to 0 for every client. RFQs, quotations, profiles, statuses, and all other data will remain unchanged.",
                      "تصفير الاستخدام الشهري لكل العملاء مع إبقاء كل البيانات الأخرى دون تغيير."
                    ),
                  })
                }
              >
                {t("Reset all client limits", "إعادة ضبط حدود كل العملاء")}
              </button>
            </div>
          </div>
        </div>

        <div className="card bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="card-head p-5 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              {t("Client monthly usage", "الاستخدام الشهري للعملاء")}
            </h2>
          </div>
          <div className="card-body p-5 space-y-3">
            {clients.map((c) => (
              <div key={c.id} className="provider-card">
                <span>
                  <b>{c.company || c.name}</b>
                  <span className="meta">
                    {isArabic
                      ? `${c.used} من ${c.limit} مستخدم`
                      : `${c.used} of ${c.limit} used`}
                  </span>
                </span>
                <button
                  type="button"
                  className="btn ghost small px-3 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg font-bold text-xs cursor-pointer transition"
                  onClick={() =>
                    setConfirmModal({
                      type: "client",
                      id: c.id,
                      title: isArabic
                        ? `إعادة ضبط استخدام ${c.company || c.name}؟`
                        : `Reset ${c.company || c.name} usage?`,
                      description: t(
                        "This client’s monthly non-converted request usage will be set to 0. Their RFQs, account status, verification, and allowance limit will remain unchanged.",
                        "تصفير الاستخدام الشهري لهذا العميل مع إبقاء حسابه وطلباته دون تغيير."
                      ),
                    })
                  }
                >
                  {t("Reset", "إعادة ضبط")}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="card-head p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {t("Reset a seeded RFQ", "إعادة ضبط طلب تجريبي")}
            </h2>
            <span className="meta text-xs text-slate-500">
              {t(
                "Restore status, dispatch, quotations, markup, and selection",
                "استعادة الحالة والإرسال والعروض والهامش والاختيار"
              )}
            </span>
          </div>
        </div>
        <div className="card-body p-5 space-y-3">
          {SEEDED_RFQS.map((seed) => {
            const current = rfqs.find((r) => r.id === seed.id);
            const currentText = current ? getStatusText(current.status) : t("Missing", "مفقود");
            const seedText = getStatusText(seed.seedStatus);

            return (
              <div key={seed.id} className="provider-card">
                <div>
                  <b>{seed.id} · {seed.route}</b>
                  <span className="meta">
                    {t("Current: ", "الحالي: ")}
                    {currentText} · {t("Seed: ", "الأساسي: ")}
                    {seedText}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn ghost small px-3 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg font-bold text-xs cursor-pointer transition whitespace-nowrap"
                  onClick={() =>
                    setConfirmModal({
                      type: "rfq",
                      id: seed.id,
                      title: isArabic
                        ? `إعادة ضبط الطلب-${seed.id.replace("RFQ-", "")}؟`
                        : `Reset ${seed.id}?`,
                      description:
                        "This RFQ’s seeded status, provider dispatches, quotations, markup values, sent offers, and client selection will be restored. Other RFQs and account counters will remain unchanged.",
                    })
                  }
                >
                  {t("Reset RFQ", "إعادة ضبط الطلب")}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {confirmModal.title}
              </h2>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="text-slate-400 hover:text-slate-600 w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer transition"
              >
                <IconClose size={18} />
              </button>
            </div>
            <div className="space-y-4">
              <div className="notice">
                <b className="block mb-1">
                  {t("This action changes demo data.", "هذا الإجراء يغير بيانات العرض.")}
                </b>
                <div className="text-xs leading-relaxed opacity-90">
                  {confirmModal.description}
                </div>
              </div>
              <p className="text-xs text-slate-500">
                {t(
                  "This cannot be undone except by resetting the entire seeded demo.",
                  "لا يمكن التراجع عن هذا الإجراء إلا بإعادة ضبط التجربة بالكامل."
                )}
              </p>
            </div>
            <div className="flex items-center justify-end gap-3 pt-5 border-t border-slate-100 mt-5">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="btn-shine px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-xl cursor-pointer shadow-md shadow-blue-500/25 flex items-center gap-1.5"
              >
                <IconRefresh size={14} />
                <span>{t("Confirm reset", "تأكيد إعادة الضبط")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
