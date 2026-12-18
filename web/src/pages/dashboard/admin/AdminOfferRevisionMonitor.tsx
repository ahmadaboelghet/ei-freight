import React, { useMemo, useState } from "react";
import { RfqQuote, RfqRecord } from "../../../types/domain";
import { useLanguage } from "../../../contexts/LanguageContext";
import { formatVersionCode } from "./AdminRequestEditAndHistory";

interface AdminOfferRevisionMonitorProps {
  rfq: RfqRecord;
  onScrollToVersionHistory?: () => void;
}

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(154deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.42) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0.85) 100%)",
};

function formatShortTimestamp(
  iso: string | undefined,
  lang: "en" | "ar"
): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatFullTimestamp(
  iso: string | undefined,
  lang: "en" | "ar"
): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminOfferRevisionMonitor({
  rfq,
  onScrollToVersionHistory,
}: AdminOfferRevisionMonitorProps) {
  const { lang, t } = useLanguage();
  const [historyQuote, setHistoryQuote] = useState<{
    quote: RfqQuote;
    offerNum: number;
  } | null>(null);
  const [showAuditModal, setShowAuditModal] = useState(false);

  const currentVersion = rfq.versionNumber || 1;
  const activeQuotes = useMemo(
    () => (rfq.quotes || []).filter((q) => q.status !== "withdrawn"),
    [rfq.quotes]
  );

  const shouldShow =
    currentVersion > 1 ||
    Boolean(rfq.amendment) ||
    activeQuotes.some((q) => Boolean(q.revisionStatus));

  const stats = useMemo(() => {
    let pending = 0;
    let reconfirmed = 0;
    let updated = 0;
    activeQuotes.forEach((q) => {
      if (q.revisionStatus === "updated") {
        updated += 1;
      } else if (q.revisionStatus === "reconfirmed") {
        reconfirmed += 1;
      } else if (
        q.revisionStatus === "pending_reconfirmation" ||
        (currentVersion > 1 &&
          (q.submittedAgainstVersion ?? 1) < currentVersion)
      ) {
        pending += 1;
      }
    });
    return {
      total: activeQuotes.length,
      pending,
      reconfirmed,
      updated,
      notResponded: pending,
    };
  }, [activeQuotes, currentVersion]);

  const auditEvents = useMemo(() => {
    const events: Array<{ id: string; timestamp: string; text: string }> = [];

    if (rfq.amendmentAuditTrail && rfq.amendmentAuditTrail.length > 0) {
      rfq.amendmentAuditTrail.forEach((ev) => {
        events.push({
          id: ev.id,
          timestamp: ev.timestamp,
          text: lang === "ar" ? ev.textAr : ev.textEn,
        });
      });
    } else if (rfq.versionHistory && rfq.versionHistory.length > 1) {
      rfq.versionHistory
        .filter((v) => v.version > 1)
        .forEach((v) => {
          events.push({
            id: `vh-${v.version}`,
            timestamp: v.createdAt,
            text: t(
              `${v.editedBy} published ${formatVersionCode(v.version)} · ${v.changedFields.length} fields changed`,
              `نشر ${v.editedBy} ${formatVersionCode(v.version)} · تم تعديل ${v.changedFields.length} حقول`
            ),
          });
        });
    }

    // Append quote revision responses
    activeQuotes.forEach((q, idx) => {
      const offerNum = idx + 1;
      if (q.revisionStatus === "reconfirmed" && q.reconfirmedAt) {
        events.push({
          id: `reconf-${q.id}`,
          timestamp: q.reconfirmedAt,
          text: t(
            `${q.providerCompany} reconfirmed Offer #${offerNum}`,
            `أعاد ${q.providerCompany} تأكيد العرض #${offerNum}`
          ),
        });
      }
      if (q.revisionStatus === "updated") {
        events.push({
          id: `upd-${q.id}`,
          timestamp: q.reconfirmedAt || q.submittedAt,
          text: t(
            `${q.providerCompany} submitted Offer #${offerNum} version ${q.offerVersion || 2}`,
            `قدّم ${q.providerCompany} العرض #${offerNum} الإصدار ${q.offerVersion || 2}`
          ),
        });
      }
    });

    return events.sort(
      (a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  }, [rfq.amendmentAuditTrail, rfq.versionHistory, activeQuotes, lang, t]);

  if (!shouldShow) return null;

  const latestVersionEntry =
    rfq.versionHistory && rfq.versionHistory.length > 0
      ? [...rfq.versionHistory].sort((a, b) => b.version - a.version)[0]
      : undefined;

  const publishedAtLabel =
    lang === "ar"
      ? rfq.amendment?.publishedAtAr ||
        formatFullTimestamp(latestVersionEntry?.createdAt, "ar")
      : rfq.amendment?.publishedAtEn ||
        formatFullTimestamp(latestVersionEntry?.createdAt, "en");

  const changedCount =
    rfq.amendment?.changedFields?.length ||
    latestVersionEntry?.changedFields?.length ||
    0;

  return (
    <>
      <div
        className="rounded-[16px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.07)] backdrop-blur-[10px] p-5 sm:p-6 space-y-4"
        style={GLASS_CARD_STYLE}
      >
        {/* Header */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[16px] font-extrabold text-[#061426]">
              {t(
                `Request amendment · ${formatVersionCode(currentVersion)} published`,
                `تعديل الطلب · تم نشر ${formatVersionCode(currentVersion)}`
              )}
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e4f5eb] text-[#166c3c] text-[10.5px] font-bold uppercase tracking-[0.07em]">
              <span className="w-1.5 h-1.5 bg-[#1f9d55]" />
              {t("PUBLISHED", "منشور")}
            </span>
          </div>
          <p className="text-[12px] text-[#4e5e75]">
            {t(
              `Published ${publishedAtLabel}${changedCount > 0 ? ` · ${changedCount} fields changed` : ""} · Revision status is tracked separately from each offer's commercial status.`,
              `نُشر في ${publishedAtLabel}${changedCount > 0 ? ` · تم تعديل ${changedCount} حقول` : ""} · يتم تتبع حالة المراجعة بشكل منفصل عن الحالة التجارية لكل عرض.`
            )}
          </p>
        </div>

        {/* 5 Mini KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { label: t("Total offers", "إجمالي العروض"), val: stats.total },
            {
              label: t("Pending reconfirmation", "بانتظار إعادة التأكيد"),
              val: stats.pending,
            },
            { label: t("Reconfirmed", "تمت إعادة التأكيد"), val: stats.reconfirmed },
            { label: t("Updated", "تم التحديث"), val: stats.updated },
            { label: t("Not responded", "لم يستجب بعد"), val: stats.notResponded },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-[10px] border border-[#dce4ef] bg-white/80 px-3.5 py-2.5"
            >
              <div className="text-[11px] font-medium text-[#4e5e75] truncate">
                {kpi.label}
              </div>
              <div className="text-[18px] font-extrabold text-[#061426] mt-0.5 font-mono">
                {kpi.val}
              </div>
            </div>
          ))}
        </div>

        {/* Offer Revision Table */}
        {activeQuotes.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-start text-[12.5px]">
              <thead>
                <tr className="border-b border-[#e3e9f1] text-[11.5px] font-semibold text-[#4e5e75]">
                  <th className="py-2.5 pe-3 text-start">
                    {t("Offer", "العرض")}
                  </th>
                  <th className="py-2.5 px-3 text-start">
                    {t("Provider", "المزود")}
                  </th>
                  <th className="py-2.5 px-3 text-start">
                    {t("Request version", "إصدار الطلب")}
                  </th>
                  <th className="py-2.5 px-3 text-start">
                    {t("Revision status", "حالة المراجعة")}
                  </th>
                  <th className="py-2.5 ps-3 text-start">
                    {t("Responded", "تاريخ الاستجابة")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f7]">
                {activeQuotes.map((q, idx) => {
                  const offerNum = idx + 1;
                  const status =
                    q.revisionStatus ||
                    ((q.submittedAgainstVersion ?? 1) < currentVersion
                      ? "pending_reconfirmation"
                      : "reconfirmed");
                  const reqVer =
                    status === "pending_reconfirmation"
                      ? q.submittedAgainstVersion ?? Math.max(1, currentVersion - 1)
                      : q.reconfirmedVersion ?? currentVersion;

                  return (
                    <tr
                      key={q.id}
                      onClick={() => setHistoryQuote({ quote: q, offerNum })}
                      className="hover:bg-[#f5f9ff]/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3 pe-3 font-bold text-[#061426]">
                        {t(`Offer #${offerNum}`, `عرض #${offerNum}`)}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#182436]">
                        {q.providerCompany}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider ${
                            reqVer >= currentVersion
                              ? "bg-[#e7f0fe] text-[#0050c4]"
                              : "bg-[#e8edf4] text-[#46566a]"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 ${
                              reqVer >= currentVersion
                                ? "bg-[#0062e6]"
                                : "bg-[#46566a]"
                            }`}
                          />
                          {formatVersionCode(reqVer).toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {status === "updated" ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e7f0fe] text-[#0050c4] text-[10.5px] font-bold uppercase tracking-wider">
                            <span className="w-1.5 h-1.5 bg-[#0062e6]" />
                            {t("UPDATED", "تم التحديث")}
                          </span>
                        ) : status === "reconfirmed" ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e4f5eb] text-[#166c3c] text-[10.5px] font-bold uppercase tracking-wider">
                            <span className="w-1.5 h-1.5 bg-[#1f9d55]" />
                            {t("RECONFIRMED", "تمت إعادة التأكيد")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[10.5px] font-bold uppercase tracking-wider">
                            <span className="w-1.5 h-1.5 bg-[#d97706]" />
                            {t("PENDING RECONFIRMATION", "بانتظار إعادة التأكيد")}
                          </span>
                        )}
                      </td>
                      <td className="py-3 ps-3 text-[#4e5e75] font-mono text-[12px]">
                        {status === "pending_reconfirmation"
                          ? "—"
                          : formatShortTimestamp(
                              q.reconfirmedAt || q.submittedAt,
                              lang
                            )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Safeguard Warning Banner */}
        {stats.pending > 0 && (
          <div className="rounded-[12px] border border-[#fde68a] bg-[#fef9e7] px-4 py-3 flex items-start gap-2.5 text-[12.5px]">
            <span className="text-[#b45309] font-extrabold shrink-0 mt-0.5">
              ⚠
            </span>
            <div>
              <div className="font-bold text-[#92400e]">
                {t("Quotation safeguard active", "حماية عروض الأسعار مفعّلة")}
              </div>
              <p className="text-[#78350f] mt-0.5">
                {t(
                  "An offer pending reconfirmation cannot be added to a new quotation until the provider reconfirms or updates it.",
                  "لا يمكن إضافة أي عرض بانتظار إعادة التأكيد إلى عرض سعر جديد حتى يقوم المزود بإعادة تأكيده أو تحديثه."
                )}
              </p>
            </div>
          </div>
        )}

        {/* Bottom Action Links */}
        <div className="flex flex-wrap items-center gap-5 pt-1 text-[13px] font-bold text-[#0050c4]">
          <button
            type="button"
            onClick={onScrollToVersionHistory}
            className="hover:underline cursor-pointer"
          >
            {t("Request history", "سجل الطلب")}
          </button>
          <button
            type="button"
            onClick={() => setShowAuditModal(true)}
            className="hover:underline cursor-pointer"
          >
            {t("Amendment audit trail", "سجل تدقيق التعديلات")}
          </button>
          {activeQuotes.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setHistoryQuote({
                  quote: activeQuotes[0],
                  offerNum: 1,
                })
              }
              className="hover:underline cursor-pointer"
            >
              {t("Offer history", "سجل العروض")}
            </button>
          )}
        </div>
      </div>

      {/* DIALOG 02: Offer History (Figma 4399:30823) */}
      {historyQuote && (
        <div className="fixed inset-0 z-50 bg-[#061529]/55 backdrop-blur-[3px] flex items-center justify-center p-4">
          <div className="bg-white rounded-[18px] shadow-2xl w-full max-w-[600px] p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-[19px] font-extrabold text-[#061426]">
                {t(`Offer #${historyQuote.offerNum}`, `عرض #${historyQuote.offerNum}`)}{" "}
                · {historyQuote.quote.providerCompany} · {t("history", "السجل")}
              </h3>
              <p className="text-[12.5px] text-[#4e5e75]">
                {t(
                  "Same offer reference across versions. Reconfirmations are logged without creating a commercial version.",
                  "نفس مرجع العرض عبر الإصدارات. يتم تسجيل إعادة التأكيد دون إنشاء إصدار تجاري جديد."
                )}
              </p>
            </div>

            {/* Switch offer pill bar if multiple offers */}
            {activeQuotes.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {activeQuotes.map((q, idx) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setHistoryQuote({ quote: q, offerNum: idx + 1 })}
                    className={`px-3 py-1 rounded-full text-[11.5px] font-bold cursor-pointer border ${
                      historyQuote.quote.id === q.id
                        ? "bg-[#e7f0fe] border-[#0062e6] text-[#0050c4]"
                        : "bg-slate-50 border-[#dce4ef] text-[#475569]"
                    }`}
                  >
                    {t(`Offer #${idx + 1}`, `عرض #${idx + 1}`)} · {q.providerCompany}
                  </button>
                ))}
              </div>
            )}

            <div className="divide-y divide-[#eef2f7]">
              {(historyQuote.quote.history && historyQuote.quote.history.length > 0
                ? [...historyQuote.quote.history].sort(
                    (a, b) => b.version - a.version
                  )
                : [
                    {
                      version: historyQuote.quote.offerVersion || 1,
                      price:
                        historyQuote.quote.freightRate ??
                        historyQuote.quote.totalPrice ??
                        0,
                      currency: historyQuote.quote.currency || "USD",
                      arrivalPort:
                        historyQuote.quote.arrivalPort || rfq.destination,
                      transitDays: historyQuote.quote.transitDays || 0,
                      metaEn: `${formatFullTimestamp(historyQuote.quote.submittedAt, "en")} · against request ${formatVersionCode(historyQuote.quote.submittedAgainstVersion || 1)}`,
                      metaAr: `${formatFullTimestamp(historyQuote.quote.submittedAt, "ar")} · على طلب ${formatVersionCode(historyQuote.quote.submittedAgainstVersion || 1)}`,
                      isCurrent: true,
                    },
                  ]
              ).map((hv, i) => (
                <div
                  key={`${hv.version}-${i}`}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-start gap-3"
                >
                  <span
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      hv.isCurrent || i === 0 ? "bg-[#16a34a]" : "bg-[#1e3a5f]"
                    }`}
                  />
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="font-bold text-[#061426]">
                        {t(`Offer version ${hv.version}`, `إصدار العرض ${hv.version}`)}
                      </span>
                      {(hv.isCurrent || i === 0) && (
                        <span className="px-2 py-0.5 rounded-full bg-[#e4f5eb] text-[#166c3c] text-[10.5px] font-bold">
                          {t("Current", "الحالي")}
                        </span>
                      )}
                      {hv.version === 1 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#e7f0fe] text-[#0050c4] text-[10.5px] font-bold">
                          {t("Original request", "الطلب الأصلي")}
                        </span>
                      )}
                      <span className="text-[#182436] font-mono text-[12.5px]">
                        {hv.currency} {hv.price.toLocaleString()} · {hv.arrivalPort} ·{" "}
                        {hv.transitDays} {t("days", "أيام")}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[#64748b]">
                      {lang === "ar" ? hv.metaAr : hv.metaEn}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setHistoryQuote(null)}
                className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13px] font-bold text-[#061426] hover:bg-slate-50 cursor-pointer"
              >
                {t("Close", "إغلاق")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DIALOG 03: Amendment Audit Trail (Internal) (Figma 4399:31222) */}
      {showAuditModal && (
        <div className="fixed inset-0 z-50 bg-[#061529]/55 backdrop-blur-[3px] flex items-center justify-center p-4">
          <div className="bg-white rounded-[18px] shadow-2xl w-full max-w-[640px] p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-[19px] font-extrabold text-[#061426]">
                {rfq.id} ·{" "}
                {t(
                  "amendment audit trail (internal)",
                  "سجل تدقيق التعديلات (داخلي)"
                )}
              </h3>
              <p className="text-[12.5px] text-[#64748b]">
                {t(
                  "Visible to Admin and Operations only.",
                  "مرئي للإدارة والعمليات فقط."
                )}
              </p>
            </div>

            <div className="space-y-2.5 max-h-[55vh] overflow-y-auto py-1">
              {auditEvents.length === 0 ? (
                <p className="text-[13px] text-[#64748b]">
                  {t(
                    "No amendment audit events recorded yet.",
                    "لا توجد أحداث تعديل مسجلة حتى الآن."
                  )}
                </p>
              ) : (
                auditEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="text-[13px] text-[#061426] leading-snug"
                  >
                    <span className="font-mono text-[12px] text-[#4e5e75]">
                      {formatFullTimestamp(ev.timestamp, lang)}
                    </span>{" "}
                    · <span>{ev.text}</span>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13px] font-bold text-[#061426] hover:bg-slate-50 cursor-pointer"
              >
                {t("Close", "إغلاق")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
