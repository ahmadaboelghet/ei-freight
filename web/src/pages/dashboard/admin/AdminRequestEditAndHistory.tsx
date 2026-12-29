import React, { useMemo, useState } from "react";
import {
  RfqRecord,
  RfqVersionChange,
  RfqVersionEntry,
  RfqVersionSnapshot,
  ShipmentMode,
} from "../../../types/domain";
import { useLanguage } from "../../../contexts/LanguageContext";
import { useAuth } from "../../../contexts/AuthContext";
import {
  PublishAdminRequestVersionInput,
  PublishAdminRequestVersionResult,
} from "../../../services/rfq/mutations";

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(154deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.35) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.78) 100%)",
};

const INCOTERMS = [
  "FOB",
  "EXW",
  "CIF",
  "CFR",
  "FCA",
  "DAP",
  "DDP",
  "CPT",
  "CIP",
];

export function isRequestEditLocked(
  stage: RfqRecord["stage"],
  status?: RfqRecord["status"]
): boolean {
  if (["approved", "in_progress", "history"].includes(stage)) return true;
  if (
    status &&
    ["in_progress", "completed", "cancelled", "expired", "selected", "awarded"].includes(
      status
    )
  ) {
    return true;
  }
  return false;
}

export function formatVersionCode(v: number): string {
  return `Version ${v < 10 ? `0${v}` : v}`;
}

export function extractSnapshotFromRfq(rfq: RfqRecord): RfqVersionSnapshot {
  const containers = rfq.shipment?.specific?.containers;
  const containerStr =
    containers && containers.length > 0
      ? containers.map((c) => `${c.quantity || 1} × ${c.type}`).join(" · ")
      : rfq.containerType || rfq.shipmentType || "40' HC";

  return {
    operationType:
      rfq.shipment?.common?.operationType === "export" ? "export" : "import",
    mode: rfq.mode || "sea",
    shipmentType: (
      rfq.shipmentType ||
      rfq.shipment?.specific?.shipmentType ||
      (rfq.mode === "road" ? "FTL" : rfq.mode === "air" ? "AIR" : "FCL")
    ).toUpperCase(),
    origin: rfq.origin || "",
    destination: rfq.destination || "",
    incoterm: rfq.incoterm || rfq.shipment?.common?.incoterm || "FOB",
    cargo: rfq.cargo || rfq.shipment?.common?.cargo || "",
    hsCode: rfq.shipment?.common?.hsCode || "",
    containerType: containerStr,
    weightKg:
      Number(
        rfq.weightKg ||
          rfq.shipment?.specific?.grossWeight ||
          rfq.shipment?.specific?.cargoWeight ||
          0
      ) || 0,
    volumeCbm:
      rfq.volumeCbm ??
      (rfq.shipment?.specific?.cargoVolume
        ? Number(rfq.shipment.specific.cargoVolume)
        : undefined),
    ready: rfq.ready || rfq.shipment?.common?.ready || "",
    dangerousGoods:
      rfq.shipment?.specific?.dangerousGoods === "yes" ? "yes" : "no",
    temperatureControl:
      rfq.shipment?.specific?.refrigeratedCargo === "yes" ? "yes" : "no",
    routingPreference:
      rfq.shipment?.common?.routingPreference || "both",
    fclServicePreference:
      rfq.shipment?.specific?.fclServicePreference || "both",
    paymentTermsType:
      rfq.shipment?.paymentTerms?.type === "credit" ? "credit" : "cash",
    clientNotes: rfq.clientNotes || rfq.shipment?.common?.notes || "",
  };
}

export function computeSnapshotDiff(
  prev: RfqVersionSnapshot,
  next: RfqVersionSnapshot
): RfqVersionChange[] {
  const diffs: RfqVersionChange[] = [];
  const pushIfChanged = (
    fieldKey: string,
    fieldEn: string,
    fieldAr: string,
    pVal: string,
    nVal: string
  ) => {
    if (pVal.trim() !== nVal.trim()) {
      diffs.push({
        fieldKey,
        fieldEn,
        fieldAr,
        previous: pVal.trim() || "—",
        updated: nVal.trim() || "—",
      });
    }
  };

  pushIfChanged(
    "operationType",
    "Operation type",
    "نوع العملية",
    prev.operationType === "export" ? "Export" : "Import",
    next.operationType === "export" ? "Export" : "Import"
  );
  pushIfChanged(
    "mode",
    "Freight mode",
    "وسيلة الشحن",
    prev.mode.toUpperCase(),
    next.mode.toUpperCase()
  );
  pushIfChanged(
    "shipmentType",
    "Shipment type",
    "نوع الشحنة",
    prev.shipmentType,
    next.shipmentType
  );
  pushIfChanged("origin", "Origin port / city", "ميناء / مدينة القيام", prev.origin, next.origin);
  pushIfChanged(
    "destination",
    "Destination port / city",
    "ميناء / مدينة الوصول",
    prev.destination,
    next.destination
  );
  pushIfChanged("incoterm", "Incoterm", "شروط التسليم (Incoterm)", prev.incoterm, next.incoterm);
  pushIfChanged("cargo", "Commodity", "وصف البضاعة", prev.cargo, next.cargo);
  pushIfChanged("hsCode", "HS code", "الرمز الجمركي", prev.hsCode, next.hsCode);
  pushIfChanged(
    "containerType",
    "Containers / equipment",
    "الحاويات / المعدات",
    prev.containerType,
    next.containerType
  );
  pushIfChanged(
    "weightKg",
    "Gross weight",
    "الوزن الإجمالي",
    `${prev.weightKg.toLocaleString("en-US")} kg`,
    `${next.weightKg.toLocaleString("en-US")} kg`
  );
  pushIfChanged("ready", "Cargo ready date", "تاريخ جاهزية البضاعة", prev.ready, next.ready);
  pushIfChanged(
    "dangerousGoods",
    "Dangerous goods",
    "بضائع خطرة",
    prev.dangerousGoods === "yes" ? "Yes" : "No",
    next.dangerousGoods === "yes" ? "Yes" : "No"
  );
  pushIfChanged(
    "temperatureControl",
    "Temperature control",
    "التحكم في الحرارة",
    prev.temperatureControl === "yes" ? "Required" : "Not required",
    next.temperatureControl === "yes" ? "Required" : "Not required"
  );
  pushIfChanged(
    "routingPreference",
    "Routing preference",
    "تفضيل المسار",
    prev.routingPreference,
    next.routingPreference
  );
  pushIfChanged(
    "fclServicePreference",
    "FCL service",
    "خدمة FCL",
    prev.fclServicePreference,
    next.fclServicePreference
  );
  pushIfChanged(
    "paymentTermsType",
    "Payment terms",
    "شروط الدفع",
    prev.paymentTermsType === "credit" ? "Credit" : "Cash",
    next.paymentTermsType === "credit" ? "Credit" : "Cash"
  );
  pushIfChanged("clientNotes", "Notes", "ملاحظات", prev.clientNotes, next.clientNotes);

  return diffs;
}

function formatTimestamp(iso: string | undefined, lang: "en" | "ar"): string {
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

// ══════════════════════════════════════════════════════════════════
// 1. LOCKED STAGE BANNER (Figma 09 · Locked · 4374:89122)
// ══════════════════════════════════════════════════════════════════
export function AdminRequestLockedBanner() {
  const { t } = useLanguage();
  return (
    <div className="rounded-[12px] border border-[#cfe0f7] bg-[#edf4ff]/90 px-4 py-3 flex items-start gap-3 text-[12.5px]">
      <span className="w-4 h-4 rounded-full border border-[#0050c4] text-[#0050c4] flex items-center justify-center text-[10px] font-extrabold shrink-0 mt-0.5">
        i
      </span>
      <div className="space-y-0.5">
        <div className="font-bold text-[#0044a8]">
          {t(
            "Request editing is closed for this stage",
            "تم إغلاق تعديل الطلب في هذه المرحلة"
          )}
        </div>
        <p className="text-[#1e3a5f] leading-snug">
          {t(
            "From Approved onward (Running and History included), the request cannot be edited with Edit request. Shipment updates continue through the existing execution actions.",
            "بدايةً من مرحلة الاعتماد (بما في ذلك قيد التنفيذ والسجل)، لا يمكن تعديل الطلب عبر زر تعديل الطلب. تستمر تحديثات الشحنة من خلال إجراءات التنفيذ المتاحة."
          )}
        </p>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// 2. VERSION HISTORY CARD + VIEW CHANGES (07) + FULL VERSION (08)
// ══════════════════════════════════════════════════════════════════
interface AdminVersionHistoryCardProps {
  rfq: RfqRecord;
}

export function AdminVersionHistoryCard({ rfq }: AdminVersionHistoryCardProps) {
  const { lang, t } = useLanguage();
  const [diffEntry, setDiffEntry] = useState<RfqVersionEntry | null>(null);
  const [snapshotEntry, setSnapshotEntry] = useState<RfqVersionEntry | null>(
    null
  );

  const versions = useMemo<RfqVersionEntry[]>(() => {
    if (rfq.versionHistory && rfq.versionHistory.length > 0) {
      return [...rfq.versionHistory].sort((a, b) => b.version - a.version);
    }
    return [
      {
        version: rfq.versionNumber || 1,
        createdAt: rfq.createdAt,
        editedBy: rfq.clientCompany || rfq.clientName || t("Client", "العميل"),
        role: "client",
        changedFields: [],
        snapshot: extractSnapshotFromRfq(rfq),
      },
    ];
  }, [rfq, t]);

  const latestVersion = versions[0]?.version || 1;
  const changedFieldKeysInLatest = useMemo(() => {
    const set = new Set<string>();
    versions[0]?.changedFields.forEach((c) => set.add(c.fieldKey));
    return set;
  }, [versions]);

  return (
    <>
      <div
        className="rounded-[14px] border border-white/95 shadow-[2px_8px_22px_rgba(10,31,61,0.06)] backdrop-blur-[10px] p-5 space-y-3.5"
        style={GLASS_CARD_STYLE}
      >
        <div>
          <h3 className="text-[15px] font-bold text-[#061426]">
            {t("Version history", "سجل الإصدارات")}
          </h3>
          <p className="text-[12px] text-[#4e5e75] mt-0.5">
            {t(
              "Each saved edit creates a new version. Earlier versions are read-only.",
              "كل تعديل محفوظ ينشئ إصداراً جديداً. الإصدارات السابقة للعرض فقط."
            )}
          </p>
        </div>

        <div className="divide-y divide-[#e8eef5]">
          {versions.map((entry) => {
            const isCurrent = entry.version === latestVersion;
            const isOriginal = entry.version === 1;
            return (
              <div
                key={entry.version}
                className="py-3 first:pt-1 last:pb-0 flex items-start gap-3"
              >
                <span
                  className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                    isCurrent ? "bg-[#16a34a]" : "bg-[#1e3a5f]"
                  }`}
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13.5px] font-bold text-[#061426]">
                      {formatVersionCode(entry.version)}
                    </span>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded-full bg-[#e4f5eb] text-[#166c3c] text-[10.5px] font-bold">
                        {t("Current", "الحالي")}
                      </span>
                    )}
                    {isOriginal && (
                      <span className="px-2 py-0.5 rounded-full bg-[#e7f0fe] text-[#0050c4] text-[10.5px] font-bold">
                        {t("Original request", "الطلب الأصلي")}
                      </span>
                    )}
                    <span className="text-[11.5px] text-[#4e5e75]">
                      {entry.changedFields.length > 0
                        ? t(
                            `${entry.changedFields.length} fields changed`,
                            `تم تعديل ${entry.changedFields.length} حقول`
                          )
                        : t("As submitted", "كما تم إرساله")}
                    </span>
                  </div>

                  <div className="text-[11.5px] text-[#64748b]">
                    {formatTimestamp(entry.createdAt, lang)} ·{" "}
                    {entry.role === "admin"
                      ? t(`Edited by ${entry.editedBy}`, `تعديل بواسطة ${entry.editedBy}`)
                      : t(
                          `Submitted by ${entry.editedBy}`,
                          `مقدّم من ${entry.editedBy}`
                        )}
                  </div>

                  {entry.reason && (
                    <div className="text-[12px] text-[#182436]">
                      {t("Reason:", "السبب:")} {entry.reason}
                    </div>
                  )}

                  <div className="flex items-center gap-4 pt-0.5">
                    {entry.changedFields.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setDiffEntry(entry)}
                        className="text-[12px] font-bold text-[#0050c4] hover:underline cursor-pointer"
                      >
                        {t("View changes", "عرض التغييرات")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSnapshotEntry(entry)}
                      className="text-[12px] font-bold text-[#0050c4] hover:underline cursor-pointer"
                    >
                      {t("View full version", "عرض الإصدار الكامل")}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* MODAL 07: View changes (Version N vs Version N-1) */}
      {diffEntry && (
        <div className="fixed inset-0 z-50 bg-[#061529]/55 backdrop-blur-[3px] flex items-center justify-center p-4">
          <div className="bg-white rounded-[18px] shadow-2xl w-full max-w-[660px] max-h-[88vh] flex flex-col overflow-hidden">
            <div className="p-6 pb-4 space-y-2 border-b border-[#eef2f7]">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-[19px] font-extrabold text-[#061426]">
                  {t(
                    `Changes in ${formatVersionCode(diffEntry.version)}`,
                    `التغييرات في ${formatVersionCode(diffEntry.version)}`
                  )}
                </h3>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e7f0fe] text-[#0050c4] text-[10.5px] font-bold uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 bg-[#0062e6]" />
                  {t(
                    `${diffEntry.changedFields.length} FIELDS CHANGED`,
                    `${diffEntry.changedFields.length} حقول معدلة`
                  )}
                </span>
              </div>
              <p className="text-[12px] text-[#64748b]">
                {formatTimestamp(diffEntry.createdAt, lang)} ·{" "}
                {t(`Edited by ${diffEntry.editedBy}`, `بواسطة ${diffEntry.editedBy}`)}{" "}
                ·{" "}
                {t(
                  `compared with ${formatVersionCode(Math.max(1, diffEntry.version - 1))}`,
                  `مقارنة مع ${formatVersionCode(Math.max(1, diffEntry.version - 1))}`
                )}
              </p>
              {diffEntry.reason && (
                <p className="text-[12.5px] text-[#182436] pt-1">
                  {t("Reason:", "السبب:")} {diffEntry.reason}
                </p>
              )}
              <p className="text-[11.5px] text-[#64748b]">
                {t(
                  `Previous = ${formatVersionCode(Math.max(1, diffEntry.version - 1))} (red) · Updated = ${formatVersionCode(diffEntry.version)}, the active request (green)`,
                  `السابق = ${formatVersionCode(Math.max(1, diffEntry.version - 1))} (أحمر) · المحدّث = ${formatVersionCode(diffEntry.version)} (أخضر)`
                )}
              </p>
            </div>

            <div className="p-6 overflow-y-auto space-y-3 flex-1">
              {diffEntry.changedFields.map((ch) => (
                <div
                  key={ch.fieldKey}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="sm:col-span-3 text-[12.5px] font-semibold text-[#182436]">
                    {lang === "ar" ? ch.fieldAr : ch.fieldEn}
                  </div>
                  <div className="sm:col-span-4 rounded-[10px] bg-[#fef2f2] border border-[#fecaca]/70 px-3.5 py-2.5">
                    <div className="text-[10.5px] font-bold text-[#b91c1c]">
                      {t("Previous", "السابق")}
                    </div>
                    <div className="text-[13px] font-semibold text-[#061426] mt-0.5 break-words">
                      {ch.previous}
                    </div>
                  </div>
                  <div className="hidden sm:flex sm:col-span-1 justify-center text-[#64748b] font-bold">
                    →
                  </div>
                  <div className="sm:col-span-4 rounded-[10px] bg-[#ecfdf5] border border-[#a7f3d0]/80 px-3.5 py-2.5">
                    <div className="text-[10.5px] font-bold text-[#15803d]">
                      {t("Updated", "المحدّث")}
                    </div>
                    <div className="text-[13px] font-semibold text-[#061426] mt-0.5 break-words">
                      {ch.updated}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 py-4 border-t border-[#eef2f7] flex items-center justify-end gap-2.5">
              {versions.find((v) => v.version === diffEntry.version - 1) && (
                <button
                  type="button"
                  onClick={() => {
                    const prev = versions.find(
                      (v) => v.version === diffEntry.version - 1
                    );
                    setDiffEntry(null);
                    if (prev) setSnapshotEntry(prev);
                  }}
                  className="h-[40px] px-4 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13px] font-bold text-[#061426] hover:bg-slate-50 cursor-pointer"
                >
                  {t(
                    `View full ${formatVersionCode(diffEntry.version - 1)}`,
                    `عرض ${formatVersionCode(diffEntry.version - 1)} كاملاً`
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setDiffEntry(null)}
                className="h-[40px] px-5 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c4] text-white text-[13px] font-bold cursor-pointer"
              >
                {t("View current request", "عرض الطلب الحالي")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 08: Full Version Snapshot (Read-only) */}
      {snapshotEntry && (
        <div className="fixed inset-0 z-50 bg-[#061529]/55 backdrop-blur-[3px] flex items-center justify-center p-4">
          <div className="bg-white rounded-[18px] shadow-2xl w-full max-w-[740px] max-h-[88vh] flex flex-col overflow-hidden">
            <div className="p-6 pb-4 space-y-2 border-b border-[#eef2f7]">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-[19px] font-extrabold text-[#061426]">
                  {formatVersionCode(snapshotEntry.version)} ·{" "}
                  {snapshotEntry.version === 1
                    ? t("Original request", "الطلب الأصلي")
                    : t("Saved snapshot", "نسخة محفوظة")}
                </h3>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e8edf4] text-[#46566a] text-[10.5px] font-bold uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 bg-[#46566a]" />
                  {t("READ-ONLY", "للقراءة فقط")}
                </span>
              </div>
              <p className="text-[12px] text-[#64748b]">
                {formatTimestamp(snapshotEntry.createdAt, lang)} ·{" "}
                {snapshotEntry.role === "admin"
                  ? t(
                      `Edited by ${snapshotEntry.editedBy}`,
                      `تعديل بواسطة ${snapshotEntry.editedBy}`
                    )
                  : t(
                      `Submitted by ${snapshotEntry.editedBy}`,
                      `مقدّم من ${snapshotEntry.editedBy}`
                    )}
              </p>

              <div className="rounded-[10px] border border-[#cfe0f7] bg-[#edf4ff] px-3.5 py-2.5 flex items-start gap-2.5 text-[12px] mt-2">
                <span className="w-4 h-4 rounded-full border border-[#0050c4] text-[#0050c4] flex items-center justify-center text-[10px] font-extrabold shrink-0 mt-0.5">
                  i
                </span>
                <div>
                  <div className="font-bold text-[#0044a8]">
                    {t("Read-only snapshot", "نسخة محفوظة للقراءة فقط")}
                  </div>
                  <div className="text-[#1e3a5f]">
                    {t(
                      `This is the request as saved on ${formatTimestamp(snapshotEntry.createdAt, lang)}. The active request is ${formatVersionCode(latestVersion)}.`,
                      `هذه هي بيانات الطلب كما حُفظت في ${formatTimestamp(snapshotEntry.createdAt, lang)}. الإصدار النشط هو ${formatVersionCode(latestVersion)}.`
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                {[
                  {
                    key: "mode",
                    label: t("Shipment", "الشحنة"),
                    val: `${snapshotEntry.snapshot.operationType === "export" ? t("Export", "تصدير") : t("Import", "استيراد")} · ${snapshotEntry.snapshot.mode.toUpperCase()} · ${snapshotEntry.snapshot.shipmentType}`,
                  },
                  {
                    key: "origin",
                    label: t("Route", "المسار"),
                    val: `${snapshotEntry.snapshot.origin} → ${snapshotEntry.snapshot.destination}`,
                  },
                  {
                    key: "incoterm",
                    label: t("Incoterm", "شروط التسليم"),
                    val: snapshotEntry.snapshot.incoterm || "—",
                  },
                  {
                    key: "cargo",
                    label: t("Commodity", "البضاعة"),
                    val: snapshotEntry.snapshot.cargo || "—",
                  },
                  {
                    key: "hsCode",
                    label: t("HS code", "الرمز الجمركي"),
                    val: snapshotEntry.snapshot.hsCode || "—",
                  },
                  {
                    key: "containerType",
                    label: t("Containers / equipment", "الحاويات / المعدات"),
                    val: snapshotEntry.snapshot.containerType || "—",
                  },
                  {
                    key: "weightKg",
                    label: t("Gross weight", "الوزن الإجمالي"),
                    val: `${snapshotEntry.snapshot.weightKg.toLocaleString("en-US")} kg`,
                  },
                  {
                    key: "ready",
                    label: t("Cargo ready date", "تاريخ الجاهزية"),
                    val: snapshotEntry.snapshot.ready || "—",
                  },
                  {
                    key: "dangerousGoods",
                    label: t("Dangerous goods", "بضائع خطرة"),
                    val:
                      snapshotEntry.snapshot.dangerousGoods === "yes"
                        ? t("Yes", "نعم")
                        : t("No", "لا"),
                  },
                  {
                    key: "temperatureControl",
                    label: t("Temperature control", "التحكم في الحرارة"),
                    val:
                      snapshotEntry.snapshot.temperatureControl === "yes"
                        ? t("Required", "مطلوب")
                        : t("Not required", "غير مطلوب"),
                  },
                  {
                    key: "routingPreference",
                    label: t("Routing", "المسار المفضل"),
                    val: snapshotEntry.snapshot.routingPreference,
                  },
                  {
                    key: "fclServicePreference",
                    label: t("FCL service", "خدمة FCL"),
                    val: snapshotEntry.snapshot.fclServicePreference,
                  },
                ].map((item) => {
                  const changedLater =
                    snapshotEntry.version < latestVersion &&
                    changedFieldKeysInLatest.has(item.key);
                  return (
                    <div
                      key={item.key}
                      className="pb-3 border-b border-[#eef2f7] space-y-1"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[11.5px] font-medium text-[#64748b]">
                          {item.label}
                        </span>
                        {changedLater && (
                          <span className="px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[10px] font-bold">
                            {t(
                              `Changed in ${formatVersionCode(latestVersion)}`,
                              `تغيّر في ${formatVersionCode(latestVersion)}`
                            )}
                          </span>
                        )}
                      </div>
                      <div className="text-[13.5px] font-semibold text-[#061426]">
                        {item.val}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#eef2f7] flex items-center justify-end gap-2.5">
              {versions[0]?.changedFields.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSnapshotEntry(null);
                    setDiffEntry(versions[0]);
                  }}
                  className="h-[40px] px-4 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13px] font-bold text-[#061426] hover:bg-slate-50 cursor-pointer"
                >
                  {t("View changes", "عرض التغييرات")}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSnapshotEntry(null)}
                className="h-[40px] px-5 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c4] text-white text-[13px] font-bold cursor-pointer"
              >
                {t("View current request", "عرض الطلب الحالي")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ══════════════════════════════════════════════════════════════════
// 3. EDIT REQUEST POPUP (02/03) + DISCARD (03b) + REVIEW CHANGES (04/05)
// ══════════════════════════════════════════════════════════════════
interface AdminEditRequestFlowProps {
  rfq: RfqRecord;
  isOpen: boolean;
  onClose: () => void;
  onPublishVersion: (
    input: PublishAdminRequestVersionInput
  ) => Promise<PublishAdminRequestVersionResult>;
  onPublishedToast?: (msg: string) => void;
}

export function AdminEditRequestFlow({
  rfq,
  isOpen,
  onClose,
  onPublishVersion,
  onPublishedToast,
}: AdminEditRequestFlowProps) {
  const { lang, t } = useLanguage();
  const { user } = useAuth();

  const initialSnapshot = useMemo(() => extractSnapshotFromRfq(rfq), [rfq]);
  const [draft, setDraft] = useState<RfqVersionSnapshot>(initialSnapshot);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync draft when modal opens with a new RFQ
  React.useEffect(() => {
    if (isOpen) {
      setDraft(extractSnapshotFromRfq(rfq));
      setReason("");
      setShowDiscardConfirm(false);
      setShowReviewModal(false);
      setErrorMsg(null);
    }
  }, [isOpen, rfq]);

  const changedFields = useMemo(
    () => computeSnapshotDiff(initialSnapshot, draft),
    [initialSnapshot, draft]
  );

  const changedKeys = useMemo(
    () => new Set(changedFields.map((c) => c.fieldKey)),
    [changedFields]
  );

  if (!isOpen) return null;

  const prevVersion = rfq.versionNumber || 1;
  const nextVersion = prevVersion + 1;
  const activeOffers = (rfq.quotes || []).filter((q) => q.status === "active");
  const dispatchedCount = (rfq.dispatchedProviders || []).length;

  const stageLabel =
    rfq.stage === "request"
      ? t("Request stage", "مرحلة الطلب")
      : rfq.stage === "rfq"
        ? t("RFQ stage", "مرحلة التسعير")
        : rfq.stage === "offer"
          ? t("Offer stage", "مرحلة العروض")
          : t("Quotation stage", "مرحلة عرض السعر");

  const handleRequestClose = () => {
    if (changedFields.length > 0) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  const handleConfirmSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const editorName = `${user?.displayName || user?.email?.split("@")[0] || "Admin"} (Admin)`;
      const res = await onPublishVersion({
        snapshot: draft,
        previousSnapshot: initialSnapshot,
        changedFields,
        reason: reason.trim() || undefined,
        editedBy: editorName,
      });
      const vCode = formatVersionCode(res.versionNumber);
      const toastMsg =
        res.notifiedProviderCount > 0
          ? t(
              `Changes saved. ${vCode} published. The client and ${res.notifiedProviderCount} providers were notified.`,
              `تم حفظ التغييرات ونشر ${vCode}. تم إشعار العميل و ${res.notifiedProviderCount} مزودين.`
            )
          : t(
              `Changes saved. ${vCode} published. The client was notified.`,
              `تم حفظ التغييرات ونشر ${vCode}. تم إشعار العميل.`
            );
      onPublishedToast?.(toastMsg);
      setShowReviewModal(false);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t("Failed to save changes.", "تعذر حفظ التغييرات.")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#061529]/55 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5">
      {/* Main 2-Column Edit Request Popup (Figma 02 / 03) */}
      <div className="bg-[#f4f7fb] rounded-[18px] shadow-2xl w-full max-w-[1160px] h-[90vh] flex flex-col overflow-hidden border border-white/80">
        {/* Popup Header */}
        <div className="bg-white border-b border-[#e5ecf5] px-5 py-3.5 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={handleRequestClose}
              className="text-[13.5px] font-bold text-[#0050c4] hover:underline cursor-pointer shrink-0"
            >
              {t("Back", "رجوع")}
            </button>
            <div className="min-w-0">
              <h2 className="text-[18px] font-extrabold text-[#061426] leading-tight truncate">
                {t("Edit request", "تعديل الطلب")}
              </h2>
              <p className="text-[12px] text-[#64748b] truncate">
                {rfq.id} · {rfq.clientCompany} · {t("Admin edit", "تعديل الإدارة")} ·{" "}
                {stageLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRequestClose}
            aria-label={t("Close", "إغلاق")}
            className="w-9 h-9 rounded-[10px] border border-[#dce4ef] bg-white text-[#182436] hover:bg-slate-50 flex items-center justify-center text-lg font-bold cursor-pointer shrink-0"
          >
            ×
          </button>
        </div>

        {/* Popup Body: Scrollable Form (left) + Sticky Summary (right) */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Form Column */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            {/* Banner: Editing existing request */}
            <div className="rounded-[12px] border border-[#cfe0f7] bg-[#edf4ff] px-4 py-3 flex items-start gap-3 text-[12.5px]">
              <span className="w-4 h-4 rounded-full border border-[#0050c4] text-[#0050c4] flex items-center justify-center text-[10px] font-extrabold shrink-0 mt-0.5">
                i
              </span>
              <div>
                <div className="font-bold text-[#0044a8]">
                  {t(
                    "You're editing an existing request",
                    "أنت تقوم بتعديل طلب قائم"
                  )}
                </div>
                <div className="text-[#1e3a5f] mt-0.5">
                  {t(
                    `Reference ${rfq.id} stays the same. Saving publishes a new version and notifies the client and providers with offers.`,
                    `يبقى المرجع ${rfq.id} كما هو. الحفظ ينشر إصداراً جديداً ويُشعر العميل والمزودين أصحاب العروض.`
                  )}
                </div>
              </div>
            </div>

            {/* Section 1: Shipment */}
            <div className="rounded-[16px] bg-white border border-[#e5ecf5] p-5 space-y-4 shadow-2xs">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full border border-[#93c5fd] bg-[#eff6ff] text-[#0050c4] text-[12px] font-bold flex items-center justify-center">
                  1
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-[#061426]">
                    {t("Shipment", "الشحنة")}
                  </h3>
                  <p className="text-[12px] text-[#64748b]">
                    {t("Start with the operation type", "ابدأ بنوع العملية")}
                  </p>
                </div>
              </div>

              {/* Operation type */}
              <div className="space-y-2">
                <label className="text-[12px] font-semibold text-[#182436]">
                  {t("Operation type", "نوع العملية")}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        id: "import" as const,
                        title: t("Import", "استيراد"),
                        desc: t(
                          "Goods coming in to your country",
                          "بضائع واردة إلى بلدك"
                        ),
                      },
                      {
                        id: "export" as const,
                        title: t("Export", "تصدير"),
                        desc: t(
                          "Goods going out of your country",
                          "بضائع صادرة من بلدك"
                        ),
                      },
                    ]
                  ).map((op) => {
                    const active = draft.operationType === op.id;
                    return (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, operationType: op.id }))
                        }
                        className={`p-3.5 rounded-[12px] border text-start flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          active
                            ? "border-[#0062e6] bg-[#f4f8ff] ring-1 ring-[#0062e6]"
                            : "border-[#dce4ef] bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div>
                          <div className="text-[14px] font-bold text-[#061426]">
                            {op.title}
                          </div>
                          <div className="text-[11.5px] text-[#64748b]">
                            {op.desc}
                          </div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                            active
                              ? "bg-[#0062e6] text-white"
                              : "border border-[#cbd5e1]"
                          }`}
                        >
                          {active ? "✓" : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Freight mode */}
              <div className="space-y-2">
                <label className="text-[12px] font-semibold text-[#182436]">
                  {t("Freight mode", "وسيلة الشحن")}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        id: "sea" as ShipmentMode,
                        title: t("Sea freight", "شحن بحري"),
                        sub: t("Container vessel", "سفينة حاويات"),
                      },
                      {
                        id: "air" as ShipmentMode,
                        title: t("Air freight", "شحن جوي"),
                        sub: t("Cargo aircraft", "طائرة شحن"),
                      },
                      {
                        id: "road" as ShipmentMode,
                        title: t("Road freight", "شحن بري"),
                        sub: t("Truck & trailer", "شاحنة ومقطورة"),
                      },
                    ]
                  ).map((m) => {
                    const active = draft.mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({
                            ...d,
                            mode: m.id,
                            shipmentType:
                              m.id === "road"
                                ? "FTL"
                                : m.id === "air"
                                  ? "AIR"
                                  : "FCL",
                          }))
                        }
                        className={`p-3 rounded-[12px] border text-start flex items-center justify-between gap-2 transition-all cursor-pointer ${
                          active
                            ? "border-[#0062e6] bg-[#f4f8ff] ring-1 ring-[#0062e6]"
                            : "border-[#dce4ef] bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div>
                          <div className="text-[13.5px] font-bold text-[#061426]">
                            {m.title}
                          </div>
                          <div className="text-[11px] text-[#64748b]">{m.sub}</div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                            active
                              ? "bg-[#0062e6] text-white"
                              : "border border-[#cbd5e1]"
                          }`}
                        >
                          {active ? "✓" : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Shipment type */}
              {draft.mode !== "air" && (
                <div className="space-y-2">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Shipment type", "نوع الشحنة")}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {(draft.mode === "sea"
                      ? [
                          {
                            id: "FCL",
                            title: "FCL",
                            sub: t("Full container load", "حاوية كاملة"),
                          },
                          {
                            id: "LCL",
                            title: "LCL",
                            sub: t("Shared container", "حاوية مشتركة"),
                          },
                        ]
                      : [
                          {
                            id: "FTL",
                            title: "FTL",
                            sub: t("Full truck load", "شاحنة كاملة"),
                          },
                          {
                            id: "LTL",
                            title: "LTL",
                            sub: t("Less than truck load", "شحنة جزئية"),
                          },
                        ]
                    ).map((st) => {
                      const active =
                        draft.shipmentType.toUpperCase() === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            setDraft((d) => ({ ...d, shipmentType: st.id }))
                          }
                          className={`p-3 rounded-[12px] border text-start flex items-center justify-between gap-2 cursor-pointer ${
                            active
                              ? "border-[#0062e6] bg-[#f4f8ff] ring-1 ring-[#0062e6]"
                              : "border-[#dce4ef] bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div>
                            <div className="text-[13.5px] font-bold text-[#061426]">
                              {st.title}
                            </div>
                            <div className="text-[11px] text-[#64748b]">
                              {st.sub}
                            </div>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                              active
                                ? "bg-[#0062e6] text-white"
                                : "border border-[#cbd5e1]"
                            }`}
                          >
                            {active ? "✓" : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: Route & Incoterm */}
            <div className="rounded-[16px] bg-white border border-[#e5ecf5] p-5 space-y-4 shadow-2xs">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full border border-[#93c5fd] bg-[#eff6ff] text-[#0050c4] text-[12px] font-bold flex items-center justify-center">
                  2
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-[#061426]">
                    {t("Route & Incoterm", "المسار وشروط التسليم")}
                  </h3>
                  <p className="text-[12px] text-[#64748b]">
                    {t(
                      "Where the cargo goes and where your supplier hands it over",
                      "نقطة الانطلاق والوصول وشروط التسليم"
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Origin port / city", "ميناء / مدينة القيام")} *
                  </label>
                  <input
                    type="text"
                    value={draft.origin}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, origin: e.target.value }))
                    }
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Destination port / city", "ميناء / مدينة الوصول")} *
                  </label>
                  <input
                    type="text"
                    value={draft.destination}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, destination: e.target.value }))
                    }
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Incoterm", "شروط التسليم")} *
                  </label>
                  <select
                    value={draft.incoterm}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, incoterm: e.target.value }))
                    }
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] text-[#061426] bg-white focus:outline-none focus:border-[#0062e6]"
                  >
                    {INCOTERMS.map((ic) => (
                      <option key={ic} value={ic}>
                        {ic}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Section 3: Cargo */}
            <div className="rounded-[16px] bg-white border border-[#e5ecf5] p-5 space-y-4 shadow-2xs">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full border border-[#93c5fd] bg-[#eff6ff] text-[#0050c4] text-[12px] font-bold flex items-center justify-center">
                  3
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-[#061426]">
                    {t("Cargo", "البضاعة والمعدات")}
                  </h3>
                  <p className="text-[12px] text-[#64748b]">
                    {t(
                      "Commodity details, equipment quantities, weight and readiness",
                      "تفاصيل البضاعة، الحاويات، الوزن وتاريخ الجاهزية"
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                <div className="sm:col-span-6 space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Commodity description", "وصف البضاعة")} *
                  </label>
                  <input
                    type="text"
                    value={draft.cargo}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, cargo: e.target.value }))
                    }
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("HS code", "الرمز الجمركي")}
                  </label>
                  <input
                    type="text"
                    value={draft.hsCode}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, hsCode: e.target.value }))
                    }
                    placeholder="9403.60"
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] font-mono text-[#061426] focus:outline-none focus:border-[#0062e6]"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Cargo ready date", "تاريخ الجاهزية")} *
                  </label>
                  <input
                    type="text"
                    value={draft.ready}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, ready: e.target.value }))
                    }
                    placeholder="2026-11-04"
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
                  />
                </div>

                <div className="sm:col-span-6 space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Containers / equipment", "الحاويات / المعدات")} *
                  </label>
                  <input
                    type="text"
                    value={draft.containerType}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, containerType: e.target.value }))
                    }
                    placeholder="3 × 40' HC · 1 × 20' GP"
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Gross weight (kg)", "الوزن الإجمالي (كجم)")} *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft.weightKg}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        weightKg: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] font-mono text-[#061426] focus:outline-none focus:border-[#0062e6]"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Volume (CBM)", "الحجم (م³)")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={draft.volumeCbm ?? ""}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        volumeCbm:
                          e.target.value === ""
                            ? undefined
                            : Number(e.target.value),
                      }))
                    }
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] font-mono text-[#061426] focus:outline-none focus:border-[#0062e6]"
                  />
                </div>

                <div className="sm:col-span-6 space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Dangerous goods", "بضائع خطرة")}
                  </label>
                  <select
                    value={draft.dangerousGoods}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        dangerousGoods: e.target.value as "yes" | "no",
                      }))
                    }
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] bg-white text-[#061426]"
                  >
                    <option value="no">{t("No", "لا")}</option>
                    <option value="yes">{t("Yes", "نعم")}</option>
                  </select>
                </div>
                <div className="sm:col-span-6 space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Temperature control", "التحكم في الحرارة")}
                  </label>
                  <select
                    value={draft.temperatureControl}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        temperatureControl: e.target.value as "yes" | "no",
                      }))
                    }
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] bg-white text-[#061426]"
                  >
                    <option value="no">{t("Not required", "غير مطلوب")}</option>
                    <option value="yes">{t("Required", "مطلوب")}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 4: Service & terms */}
            <div className="rounded-[16px] bg-white border border-[#e5ecf5] p-5 space-y-4 shadow-2xs">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full border border-[#93c5fd] bg-[#eff6ff] text-[#0050c4] text-[12px] font-bold flex items-center justify-center">
                  4
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-[#061426]">
                    {t("Service & terms", "الخدمة والشروط")}
                  </h3>
                  <p className="text-[12px] text-[#64748b]">
                    {t(
                      "Routing, carrier service preference and payment terms",
                      "تفضيلات المسار والخدمة وشروط الدفع"
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Routing", "المسار")}
                  </label>
                  <select
                    value={draft.routingPreference}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        routingPreference: e.target.value as
                          | "direct"
                          | "transit"
                          | "both",
                      }))
                    }
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] bg-white text-[#061426]"
                  >
                    <option value="both">
                      {t("Direct or transit", "مباشر أو ترانزيت")}
                    </option>
                    <option value="direct">{t("Direct only", "مباشر فقط")}</option>
                    <option value="transit">
                      {t("Transit allowed", "ترانزيت")}
                    </option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("FCL service", "خدمة FCL")}
                  </label>
                  <select
                    value={draft.fclServicePreference}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        fclServicePreference: e.target.value as
                          | "liner"
                          | "nvocc"
                          | "both",
                      }))
                    }
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] bg-white text-[#061426]"
                  >
                    <option value="both">
                      {t("Liner or NVOCC", "خط ملاحي أو NVOCC")}
                    </option>
                    <option value="liner">{t("Liner", "خط ملاحي")}</option>
                    <option value="nvocc">NVOCC</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#182436]">
                    {t("Payment terms", "شروط الدفع")}
                  </label>
                  <select
                    value={draft.paymentTermsType}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        paymentTermsType: e.target.value as "cash" | "credit",
                      }))
                    }
                    className="w-full h-[40px] px-3 rounded-[9px] border border-[#cbd5e1] text-[13px] bg-white text-[#061426]"
                  >
                    <option value="cash">{t("Cash", "نقدي")}</option>
                    <option value="credit">{t("Credit", "آجل")}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-semibold text-[#182436]">
                  {t("Notes", "ملاحظات")}
                </label>
                <textarea
                  rows={2}
                  value={draft.clientNotes}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, clientNotes: e.target.value }))
                  }
                  className="w-full p-3 rounded-[9px] border border-[#cbd5e1] text-[13px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
                />
              </div>
            </div>
          </div>

          {/* Right Sticky Request Summary Panel */}
          <div className="w-full lg:w-[345px] border-t lg:border-t-0 lg:border-s border-[#e5ecf5] bg-[#f8fafc] p-5 overflow-y-auto shrink-0">
            <div className="rounded-[16px] bg-white border border-[#e5ecf5] p-5 space-y-4 shadow-2xs">
              <div>
                <h3 className="text-[15px] font-extrabold text-[#061426]">
                  {t("Request summary", "ملخص الطلب")}
                </h3>
                <div className="mt-2.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#15803d]">
                    <span className="w-4 h-4 rounded-full bg-[#16a34a] text-white flex items-center justify-center text-[10px]">
                      ✓
                    </span>
                    <span>
                      {t("All required details complete", "جميع البيانات المطلوبة مكتملة")}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#16a34a] w-full" />
                </div>
              </div>

              <div className="divide-y divide-[#eef2f7] text-[12.5px]">
                {[
                  {
                    label: t("Shipment", "الشحنة"),
                    edited:
                      changedKeys.has("operationType") ||
                      changedKeys.has("mode") ||
                      changedKeys.has("shipmentType"),
                    val: `${draft.operationType === "export" ? t("Export", "تصدير") : t("Import", "استيراد")} · ${draft.mode.toUpperCase()} · ${draft.shipmentType}`,
                  },
                  {
                    label: t("Route", "المسار"),
                    edited:
                      changedKeys.has("origin") ||
                      changedKeys.has("destination"),
                    val: `${draft.origin} → ${draft.destination}`,
                  },
                  {
                    label: t("Incoterm", "شروط التسليم"),
                    edited: changedKeys.has("incoterm"),
                    val: draft.incoterm,
                  },
                  {
                    label: t("Cargo", "البضاعة"),
                    edited:
                      changedKeys.has("cargo") ||
                      changedKeys.has("ready") ||
                      changedKeys.has("weightKg") ||
                      changedKeys.has("hsCode"),
                    val: `${draft.cargo}${draft.ready ? ` · ${draft.ready}` : ""}`,
                  },
                  {
                    label: t("Containers", "الحاويات"),
                    edited: changedKeys.has("containerType"),
                    val: draft.containerType,
                  },
                  {
                    label: t("Special cargo", "شحنات خاصة"),
                    edited:
                      changedKeys.has("dangerousGoods") ||
                      changedKeys.has("temperatureControl"),
                    val:
                      draft.dangerousGoods === "yes" ||
                      draft.temperatureControl === "yes"
                        ? [
                            draft.dangerousGoods === "yes" ? "DG" : "",
                            draft.temperatureControl === "yes" ? "Reefer" : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : t("None", "لا يوجد"),
                  },
                  {
                    label: t("Service", "الخدمة"),
                    edited:
                      changedKeys.has("routingPreference") ||
                      changedKeys.has("fclServicePreference"),
                    val: `${draft.fclServicePreference} · ${draft.routingPreference}`,
                  },
                  {
                    label: t("Terms", "الشروط"),
                    edited: changedKeys.has("paymentTermsType"),
                    val:
                      draft.paymentTermsType === "credit"
                        ? t("Credit", "آجل")
                        : t("Cash", "نقدي"),
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="py-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[#64748b] font-medium">
                        {row.label}
                      </span>
                      {row.edited && (
                        <span className="px-1.5 py-0.5 rounded-[5px] bg-[#e7f0fe] text-[#0050c4] text-[10px] font-bold">
                          {t("Edited", "معدّل")}
                        </span>
                      )}
                    </div>
                    <span className="font-semibold text-[#061426] text-end break-words">
                      {row.val || "—"}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={changedFields.length === 0}
                  onClick={() => setShowReviewModal(true)}
                  className="w-full h-[42px] rounded-[10px] bg-[#f59e0b] hover:bg-[#d97706] disabled:bg-[#e2e8f0] disabled:text-[#94a3b8] text-[#061426] text-[13.5px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {t("Save changes", "حفظ التغييرات")}
                </button>
                <button
                  type="button"
                  onClick={handleRequestClose}
                  className="w-full h-[40px] rounded-[10px] bg-white border-[1.5px] border-[#061529] text-[#061426] text-[13.5px] font-bold hover:bg-slate-50 cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <p className="text-[11.5px] text-[#64748b] text-center leading-snug pt-0.5">
                  {changedFields.length === 0
                    ? t(
                        "No fields changed yet. Edit any field to continue.",
                        "لم يتم تعديل أي حقل بعد. عدّل أي حقل للمتابعة."
                      )
                    : t(
                        `${changedFields.length} fields changed. You will review them before saving.`,
                        `تم تعديل ${changedFields.length} حقول. ستقوم بمراجعتها قبل الحفظ.`
                      )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 03b: Unsaved changes discard confirmation */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-[60] bg-[#061529]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] shadow-2xl w-full max-w-[440px] p-6 space-y-4">
            <h3 className="text-[18px] font-extrabold text-[#061426]">
              {t("Discard unsaved changes?", "تجاهل التغييرات غير المحفوظة؟")}
            </h3>
            <p className="text-[13px] text-[#4e5e75] leading-relaxed">
              {t(
                `You have ${changedFields.length} unsaved field changes on ${rfq.id}. If you leave now, those edits will be lost.`,
                `لديك ${changedFields.length} تعديلات غير محفوظة على ${rfq.id}. إذا خرجت الآن ستفقد هذه التعديلات.`
              )}
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="h-[40px] px-4 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13px] font-bold text-[#061426] cursor-pointer"
              >
                {t("Keep editing", "متابعة التعديل")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onClose();
                }}
                className="h-[40px] px-4 rounded-[8px] bg-[#dc2626] hover:bg-[#b91c1c] text-white text-[13px] font-bold cursor-pointer"
              >
                {t("Discard changes", "تجاهل التغييرات")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 04 / 04b / 04c / 04d / 05: Stage-Aware Review Changes */}
      {showReviewModal && (
        <div className="fixed inset-0 z-[60] bg-[#061529]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-[18px] shadow-2xl w-full max-w-[660px] max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-6 pb-4 border-b border-[#eef2f7] flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[20px] font-extrabold text-[#061426]">
                    {t("Review changes", "مراجعة التغييرات")}
                  </h3>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e7f0fe] text-[#0050c4] text-[10.5px] font-bold uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 bg-[#0062e6]" />
                    {t(
                      `${changedFields.length} FIELDS CHANGED`,
                      `${changedFields.length} حقول معدلة`
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e8edf4] text-[#46566a] text-[10.5px] font-bold uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 bg-[#46566a]" />
                    {stageLabel}
                  </span>
                </div>
                <p className="text-[12px] text-[#64748b]">
                  {rfq.id} · {rfq.clientCompany} · {formatVersionCode(prevVersion)}{" "}
                  → {formatVersionCode(nextVersion)}
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowReviewModal(false)}
                className="w-8 h-8 rounded-[8px] border border-[#dce4ef] text-[#182436] flex items-center justify-center font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {/* Stage-specific warning banner */}
              {rfq.stage === "rfq" && (
                <div className="rounded-[12px] border border-[#fde68a] bg-[#fef9e7] px-4 py-3 text-[12.5px] space-y-1">
                  <div className="font-bold text-[#92400e]">
                    ⚠{" "}
                    {t(
                      `Distributed RFQ will be updated for ${dispatchedCount} providers`,
                      `سيتم تحديث طلب التسعير المرسل لـ ${dispatchedCount} مزودين`
                    )}
                  </div>
                  <p className="text-[#78350f]">
                    {t(
                      `Saving publishes ${formatVersionCode(nextVersion)} and notifies all dispatched providers to quote on the updated specifications.`,
                      `الحفظ ينشر ${formatVersionCode(nextVersion)} ويُشعر جميع المزودين بالتحديثات لتسعير المواصفات الجديدة.`
                    )}
                  </p>
                </div>
              )}

              {(rfq.stage === "offer" || rfq.stage === "quotation") && (
                <div className="space-y-3">
                  <div className="rounded-[12px] border border-[#fde68a] bg-[#fef9e7] px-4 py-3 text-[12.5px] space-y-1">
                    <div className="font-bold text-[#92400e]">
                      ⚠{" "}
                      {rfq.stage === "quotation"
                        ? t(
                            `Sent quotations require revalidation (${activeOffers.length} offers)`,
                            `عروض الأسعار المرسلة تتطلب إعادة تحقق (${activeOffers.length} عروض)`
                          )
                        : t(
                            `All ${activeOffers.length} offers need reconfirmation`,
                            `جميع العروض (${activeOffers.length}) تحتاج لإعادة تأكيد`
                          )}
                    </div>
                    <p className="text-[#78350f]">
                      {t(
                        `These offers were priced on ${formatVersionCode(prevVersion)}. They are kept and marked Pending Reconfirmation. Each provider reconfirms or updates the offer against ${formatVersionCode(nextVersion)}.`,
                        `تم تسعير هذه العروض بناءً على ${formatVersionCode(prevVersion)}. سيتم الاحتفاظ بها وتعليمها بانتظار إعادة التأكيد ليقوم كل مزود بتأكيدها أو تحديثها.`
                      )}
                    </p>
                  </div>

                  {activeOffers.length > 0 && (
                    <div className="divide-y divide-[#eef2f7] border-y border-[#eef2f7]">
                      {activeOffers.map((q, idx) => (
                        <div
                          key={q.id}
                          className="py-2.5 flex items-center justify-between gap-3 text-[12.5px]"
                        >
                          <span className="font-semibold text-[#061426]">
                            {t(`Offer ${idx + 1}`, `عرض ${idx + 1}`)} ·{" "}
                            {q.providerCompany} · {q.currency}{" "}
                            {(q.freightRate ?? q.totalPrice ?? 0).toLocaleString()}
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[10px] font-bold uppercase tracking-wider shrink-0">
                            <span className="w-1.5 h-1.5 bg-[#d97706]" />
                            {t("PENDING RECONFIRMATION", "بانتظار إعادة التأكيد")}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Before → After Diffs */}
              <div className="space-y-2.5">
                {changedFields.map((ch) => (
                  <div
                    key={ch.fieldKey}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                  >
                    <div className="sm:col-span-3 text-[12.5px] font-semibold text-[#182436]">
                      {lang === "ar" ? ch.fieldAr : ch.fieldEn}
                    </div>
                    <div className="sm:col-span-4 rounded-[10px] bg-[#fef2f2] border border-[#fecaca]/70 px-3 py-2">
                      <div className="text-[10.5px] font-bold text-[#b91c1c]">
                        {t("Previous", "السابق")}
                      </div>
                      <div className="text-[12.5px] font-semibold text-[#061426] mt-0.5 break-words">
                        {ch.previous}
                      </div>
                    </div>
                    <div className="hidden sm:flex sm:col-span-1 justify-center text-[#64748b] font-bold">
                      →
                    </div>
                    <div className="sm:col-span-4 rounded-[10px] bg-[#ecfdf5] border border-[#a7f3d0]/80 px-3 py-2">
                      <div className="text-[10.5px] font-bold text-[#15803d]">
                        {t("Updated", "المحدّث")}
                      </div>
                      <div className="text-[12.5px] font-semibold text-[#061426] mt-0.5 break-words">
                        {ch.updated}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Reason for change */}
              <div className="space-y-1.5 pt-1">
                <label className="text-[12.5px] font-bold text-[#061426]">
                  {t("Reason for change", "سبب التعديل")}
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t(
                    "e.g. Client confirmed a new cargo-ready date and container quantity.",
                    "مثال: أكد العميل تاريخ جاهزية جديد وكمية حاويات محدثة."
                  )}
                  className="w-full p-3 rounded-[10px] border border-[#cbd5e1] text-[13px] text-[#061426] focus:outline-none focus:border-[#0062e6]"
                />
                <p className="text-[11.5px] text-[#64748b]">
                  {t(
                    "Optional. Shown to the client in the version history.",
                    "اختياري. يظهر للعميل في سجل الإصدارات."
                  )}
                </p>
              </div>

              {/* Notification info strip */}
              <div className="rounded-[10px] bg-[#edf4ff] border border-[#cfe0f7] px-3.5 py-2.5 flex items-center gap-2 text-[12.5px] font-semibold text-[#0044a8]">
                <span className="w-4 h-4 rounded-full border border-[#0050c4] flex items-center justify-center text-[10px] font-extrabold shrink-0">
                  i
                </span>
                <span>
                  {rfq.stage === "request"
                    ? t("The client will be notified", "سيتم إشعار العميل")
                    : t(
                        "The client and providers will be notified",
                        "سيتم إشعار العميل والمزودين"
                      )}
                </span>
              </div>

              {errorMsg && (
                <div className="rounded-[10px] bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-[12.5px] font-semibold text-rose-700">
                  {errorMsg}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#eef2f7] flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowReviewModal(false)}
                className="h-[40px] px-4 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[13px] font-bold text-[#061426] cursor-pointer disabled:opacity-50"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmSave}
                className="h-[40px] px-5 rounded-[8px] bg-[#f59e0b] hover:bg-[#d97706] text-[#061426] text-[13px] font-bold cursor-pointer disabled:opacity-60 inline-flex items-center gap-2"
              >
                {saving && (
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-[#061426] border-t-transparent animate-spin" />
                )}
                <span>
                  {saving
                    ? t("Saving...", "جاري الحفظ...")
                    : t("Save & notify", "حفظ وإشعار")}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
