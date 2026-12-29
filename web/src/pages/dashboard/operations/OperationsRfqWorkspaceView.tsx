import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { LifecycleStage, RfqRecord, RfqTracking } from "../../../types/domain";
import { updateAdminShipmentTracking } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { formatAdminStageReference } from "../admin/AdminCommandCenterTab";
import {
  OPS_GLASS_CARD_STYLE,
  OpsBanner,
  OpsStatusBadge,
  formatShortDate,
  getOpsRfqStatusMeta,
} from "./operationsShared";

interface OperationsRfqWorkspaceViewProps {
  rfq: RfqRecord;
  onBack: () => void;
}

const LIFECYCLE_SEGMENTS: {
  key: LifecycleStage;
  labelEn: string;
  labelAr: string;
}[] = [
  { key: "request", labelEn: "Request", labelAr: "الطلب" },
  { key: "rfq", labelEn: "RFQ", labelAr: "تسعير" },
  { key: "offer", labelEn: "Offer", labelAr: "العرض" },
  { key: "quotation", labelEn: "Quotation", labelAr: "عرض السعر" },
  { key: "approved", labelEn: "Approved", labelAr: "معتمد" },
  { key: "in_progress", labelEn: "In progress", labelAr: "قيد التنفيذ" },
  { key: "history", labelEn: "History", labelAr: "السجل" },
];

export function OperationsRfqWorkspaceView({
  rfq,
  onBack,
}: OperationsRfqWorkspaceViewProps) {
  const { lang, isArabic, t } = useLanguage();
  const stageRef = formatAdminStageReference(rfq);
  const statusMeta = getOpsRfqStatusMeta(rfq, t);

  const isSeaFreight =
    rfq.mode === "sea" &&
    (!rfq.shipmentType ||
      rfq.shipmentType.toUpperCase() === "FCL" ||
      rfq.shipmentType.toUpperCase() === "LCL");

  const isInExecution =
    rfq.stage === "in_progress" ||
    rfq.stage === "approved" ||
    rfq.status === "in_progress";

  const awardedQuote = useMemo(
    () =>
      (rfq.quotes || []).find((q) => q.id === rfq.selectedQuoteId) ||
      (rfq.quotes || []).find((q) => q.status === "selected") ||
      rfq.selectedQuote ||
      null,
    [rfq]
  );

  const tracking: RfqTracking = rfq.tracking || {
    status: "scheduled",
    atdOrEtd: "",
    etaOrAta: "",
    blStatus: "not_released",
  };

  // Update Shipment Dialog state (Figma 4035:4720)
  const [showShipmentModal, setShowShipmentModal] = useState(false);
  const [shipmentUpdateType, setShipmentUpdateType] = useState<
    "scheduled" | "departed" | "arrived"
  >(tracking.status || "scheduled");
  const [etdDate, setEtdDate] = useState(tracking.atdOrEtd || "");
  const [etaDate, setEtaDate] = useState(tracking.etaOrAta || "");
  const [savingShipment, setSavingShipment] = useState(false);

  // Update B/L Release Dialog state (Figma 4234:42408)
  const [showBlModal, setShowBlModal] = useState(false);
  const [blChoice, setBlChoice] = useState<
    "not_released" | "pending" | "released"
  >(
    tracking.blStatus === "released"
      ? "released"
      : tracking.blStatus === "pending"
      ? "pending"
      : "not_released"
  );
  const [blReleaseDate, setBlReleaseDate] = useState(
    tracking.blDate || new Date().toISOString().slice(0, 10)
  );
  const [savingBl, setSavingBl] = useState(false);

  const currentStageIdx = LIFECYCLE_SEGMENTS.findIndex(
    (s) => s.key === rfq.stage
  );

  const handleSaveShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingShipment(true);
    try {
      const patch: Partial<RfqTracking> = {
        status: shipmentUpdateType,
        ...(shipmentUpdateType === "scheduled"
          ? {
              atdOrEtd: etdDate,
              plannedEtd: etdDate,
              etaOrAta: etaDate,
            }
          : shipmentUpdateType === "departed"
          ? {
              atdOrEtd: etdDate,
              plannedEtd: tracking.plannedEtd || tracking.atdOrEtd || undefined,
            }
          : {
              etaOrAta: etaDate,
            }),
      };
      await updateAdminShipmentTracking(rfq.id, patch);
      setShowShipmentModal(false);
    } finally {
      setSavingShipment(false);
    }
  };

  const handleSaveBl = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBl(true);
    try {
      await updateAdminShipmentTracking(rfq.id, {
        blStatus: blChoice,
        blDate: blChoice === "released" ? blReleaseDate : "",
      });
      setShowBlModal(false);
    } finally {
      setSavingBl(false);
    }
  };

  const trackingBadge = (() => {
    if (tracking.status === "arrived") {
      return <OpsStatusBadge label={t("Arrived", "وصلت")} tone="success" />;
    }
    if (tracking.status === "departed") {
      return <OpsStatusBadge label={t("Departed", "غادرت")} tone="info" />;
    }
    return <OpsStatusBadge label={t("Scheduled", "مجدولة")} tone="neutral" />;
  })();

  const blBadge = (() => {
    if (tracking.blStatus === "released") {
      return (
        <OpsStatusBadge label={t("Released", "مُصدَرة")} tone="success" />
      );
    }
    if (tracking.blStatus === "pending") {
      return (
        <OpsStatusBadge
          label={t("Pending Release", "قيد الإصدار")}
          tone="warning"
        />
      );
    }
    return (
      <OpsStatusBadge label={t("Not Released", "غير مُصدَرة")} tone="neutral" />
    );
  })();

  // Spec Section 3 & 5: Never expose raw provider cost price to Operations if sellingPrice is unset.
  const clientFreightPrice =
    awardedQuote && awardedQuote.sellingPrice && awardedQuote.sellingPrice > 0
      ? awardedQuote.sellingPrice
      : 0;

  return (
    <>
      <AdminSubHeaderBar
        breadcrumbs={[
          {
            label: t("RFQ pipeline", "مسار الطلبات"),
            onClick: onBack,
          },
          { label: stageRef },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Page Header */}
        <div className="space-y-1">
          <h1
            dir="ltr"
            className="text-[28px] font-extrabold leading-[36px] tracking-[-0.01em] text-[#061426] text-start"
          >
            {stageRef}
          </h1>
          <p className="text-[13px] font-medium leading-[18px] text-[#4e5e75]">
            {rfq.clientCompany} · {rfq.mode.toUpperCase()}
            {rfq.shipmentType ? ` · ${rfq.shipmentType}` : ""} ·{" "}
            {rfq.shipment?.common?.operationType === "export"
              ? t("Export", "تصدير")
              : t("Import", "استيراد")}{" "}
            · {t("Received", "تم الاستلام")} {formatShortDate(rfq.createdAt, lang)}
          </p>
        </div>

        {/* Read-only for Operations Banner (Figma 413:2220) */}
        <OpsBanner
          tone="info"
          title={t("Read-only for Operations", "للقراءة فقط للعمليات")}
          message={t(
            "Execution transitions are read-only for Operations and are managed by Admin. Operations can update shipment tracking dates (ETD/ETA, ATD, ATA) and Sea freight B/L release status.",
            "تغييرات مراحل التنفيذ للعرض فقط وتتم إدارتها من قبل الإدارة. يمكن للعمليات تحديث تواريخ تتبع الشحنة فقط (ETD/ETA، ATD، ATA)."
          )}
        />

        {/* Status Badge + Lifecycle Progress */}
        <div className="space-y-3">
          <div>
            <OpsStatusBadge label={statusMeta.label} tone={statusMeta.tone} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
            {LIFECYCLE_SEGMENTS.map((seg, idx) => {
              const isDone = idx < currentStageIdx;
              const isCurrent = idx === currentStageIdx;
              return (
                <div key={seg.key} className="flex flex-col gap-1.5">
                  <div
                    className={`h-[4px] rounded-[2px] w-full ${
                      isCurrent
                        ? "bg-[#0062e6]"
                        : isDone
                        ? "bg-[#3f9beb]"
                        : "bg-[#d0d9e6]"
                    }`}
                  />
                  <span
                    className={`text-[12px] font-semibold leading-[16px] ${
                      isCurrent
                        ? "text-[#061426]"
                        : isDone
                        ? "text-[#0f64ae]"
                        : "text-[#4e5e75]"
                    }`}
                  >
                    {lang === "ar" ? seg.labelAr : seg.labelEn}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Request Summary Bar (Figma 225:374) */}
        <div className="bg-[#eef6ff] border border-[#d0d9e6] rounded-[8px] px-4 py-2.5 flex flex-wrap items-center gap-y-2 gap-x-4 text-[13px]">
          <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0f64ae]">
            {t("Request", "الطلب")}
          </span>
          <span className="border-s border-[#d0d9e6] ps-3 font-semibold text-[#061426]">
            <span className="text-[12px] text-[#4e5e75] me-1.5">
              {t("Mode", "الوسيلة")}
            </span>
            {rfq.mode.toUpperCase()}
            {rfq.shipmentType ? ` · ${rfq.shipmentType}` : ""}
          </span>
          <span className="border-s border-[#d0d9e6] ps-3 font-semibold text-[#061426]">
            <span className="text-[12px] text-[#4e5e75] me-1.5">
              {t("Route", "المسار")}
            </span>
            {rfq.origin} {t("to", "إلى")} {rfq.destination}
          </span>
          {rfq.incoterm && (
            <span className="border-s border-[#d0d9e6] ps-3 font-semibold text-[#061426]">
              <span className="text-[12px] text-[#4e5e75] me-1.5">
                {t("Incoterm", "شرط التسليم")}
              </span>
              {rfq.incoterm}
            </span>
          )}
          <span className="border-s border-[#d0d9e6] ps-3 font-semibold text-[#061426]">
            <span className="text-[12px] text-[#4e5e75] me-1.5">
              {t("Cargo", "البضاعة")}
            </span>
            {rfq.cargo}
            {rfq.weight ? ` · ${rfq.weight}` : ""}
          </span>
          {rfq.ready && (
            <span className="border-s border-[#d0d9e6] ps-3 font-semibold text-[#061426]">
              <span className="text-[12px] text-[#4e5e75] me-1.5">
                {t("Ready", "الجاهزية")}
              </span>
              {formatShortDate(rfq.ready, lang)}
            </span>
          )}
        </div>

        {/* 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Main column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Execution / Awarded Card */}
            <div
              style={OPS_GLASS_CARD_STYLE}
              className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-4"
            >
              <h2 className="text-[16px] font-bold text-[#061426]">
                {isInExecution
                  ? t("Execution", "التنفيذ")
                  : t("Request overview", "نظرة عامة على الطلب")}
              </h2>
              <p className="text-[13px] font-medium text-[#182436]">
                {isInExecution
                  ? t(
                      "Execution is active. Close the record only when shipment coordination is finished.",
                      "التنفيذ نشط حالياً. يتم إغلاق السجل عند اكتمال تنسيق الشحنة فقط."
                    )
                  : t(
                      "Stage transitions and commercial approvals are managed by Admin.",
                      "الانتقال بين المراحل والاعتمادات التجارية تتم إدارتها من قبل الإدارة."
                    )}
              </p>

              {awardedQuote && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1">
                  <div>
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Provider", "مزود الخدمة")}
                    </p>
                    <p className="text-[14px] font-bold text-[#061426]">
                      {awardedQuote.providerCompany}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Client freight price", "سعر الشحن للعميل")}
                    </p>
                    <p className="text-[14px] font-bold text-[#061426]">
                      {awardedQuote.currency}{" "}
                      {clientFreightPrice.toLocaleString("en-US")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Transit", "مدة العبور")}
                    </p>
                    <p className="text-[14px] font-bold text-[#061426]">
                      {awardedQuote.transitDays} {t("days", "أيام")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("Offers received", "العروض المستلمة")}
                    </p>
                    <p className="text-[14px] font-bold text-[#061426]">
                      {(rfq.quotes || []).length}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Shipment Dates Card (Figma 4033:21913) */}
            <div
              style={OPS_GLASS_CARD_STYLE}
              className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-4"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-[16px] font-bold text-[#061426]">
                  {t("Shipment dates", "تواريخ الشحنة")}
                </h2>
                {trackingBadge}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-[12px] font-semibold text-[#4e5e75]">
                    {tracking.status === "scheduled"
                      ? t("Departure · ETD", "المغادرة · ETD")
                      : t("Departure · ATD", "المغادرة الفعلية · ATD")}
                  </p>
                  <p className="text-[14px] font-bold text-[#061426]">
                    {tracking.atdOrEtd
                      ? formatShortDate(tracking.atdOrEtd, lang)
                      : t("Not set", "غير محدد")}
                  </p>
                  <p className="text-[13px] font-medium text-[#182436]">
                    {tracking.status === "scheduled"
                      ? t("Estimated", "تقديري")
                      : tracking.plannedEtd
                      ? `${t("Actual · planned", "فعلي · المخطط")} ${formatShortDate(
                          tracking.plannedEtd,
                          lang
                        )}`
                      : t("Actual", "فعلي")}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-[12px] font-semibold text-[#4e5e75]">
                    {tracking.status === "arrived"
                      ? t("Arrival · ATA", "الوصول الفعلي · ATA")
                      : t("Arrival · ETA", "الوصول · ETA")}
                  </p>
                  <p className="text-[14px] font-bold text-[#061426]">
                    {tracking.etaOrAta
                      ? formatShortDate(tracking.etaOrAta, lang)
                      : t("Not set", "غير محدد")}
                  </p>
                  <p className="text-[13px] font-medium text-[#182436]">
                    {tracking.status === "arrived"
                      ? t("Actual", "فعلي")
                      : t("Estimated", "تقديري")}
                  </p>
                </div>
              </div>

              {/* B/L Release Status — ONLY for Sea Freight (FCL / LCL) */}
              {isSeaFreight && (
                <div className="pt-4 border-t border-[#fffffff2] flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {t("B/L release status", "حالة إصدار بوليصة الشحن (B/L)")}
                    </p>
                    <p className="text-[13px] font-medium text-[#182436]">
                      {tracking.blStatus === "released" && tracking.blDate
                        ? `${t("Released on", "تم الإصدار في")} ${formatShortDate(
                            tracking.blDate,
                            lang
                          )}`
                        : t(
                            "The client is notified when the B/L is released.",
                            "يتم إشعار العميل عند إصدار بوليصة الشحن."
                          )}
                    </p>
                  </div>
                  {blBadge}
                </div>
              )}

              <p className="text-[13px] font-medium text-[#4e5e75]">
                {t(
                  "Each update is sent to the client as a notification.",
                  "يتم إرسال إشعار للعميل مع كل تحديث."
                )}
              </p>
            </div>

            {/* Tracking Actions */}
            {isInExecution && (
              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShipmentUpdateType(tracking.status || "scheduled");
                    setEtdDate(tracking.atdOrEtd || "");
                    setEtaDate(tracking.etaOrAta || "");
                    setShowShipmentModal(true);
                  }}
                  className="h-[44px] px-6 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c4] text-white text-[14px] font-bold transition-colors cursor-pointer"
                >
                  {t("Update shipment", "تحديث الشحنة")}
                </button>
                {isSeaFreight && (
                  <button
                    type="button"
                    onClick={() => {
                      setBlChoice(
                        tracking.blStatus === "released"
                          ? "released"
                          : tracking.blStatus === "pending"
                          ? "pending"
                          : "not_released"
                      );
                      setBlReleaseDate(
                        tracking.blDate ||
                          new Date().toISOString().slice(0, 10)
                      );
                      setShowBlModal(true);
                    }}
                    className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] transition-colors cursor-pointer"
                  >
                    {t("Update B/L status", "تحديث حالة البوليصة")}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Side column */}
          <div className="space-y-6">
            <div
              style={OPS_GLASS_CARD_STYLE}
              className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
            >
              <h2 className="text-[16px] font-bold text-[#061426]">
                {t("Client", "العميل")}
              </h2>
              <div className="space-y-2.5">
                <div>
                  <p className="text-[12px] font-semibold text-[#4e5e75]">
                    {t("Company", "الشركة")}
                  </p>
                  <p className="text-[14px] font-bold text-[#061426]">
                    {rfq.clientCompany}
                  </p>
                </div>
                <div>
                  <p className="text-[12px] font-semibold text-[#4e5e75]">
                    {t("Contact", "جهة الاتصال")}
                  </p>
                  <p className="text-[14px] font-bold text-[#061426]">
                    {rfq.clientName || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[12px] font-semibold text-[#4e5e75]">
                    {t("Account", "الحساب")}
                  </p>
                  <p className="text-[14px] font-bold text-[#061426]">
                    {rfq.client?.startsWith("ext-")
                      ? t("External client", "عميل خارجي")
                      : t("Approved", "معتمد")}
                  </p>
                </div>
              </div>
            </div>

            <div
              style={OPS_GLASS_CARD_STYLE}
              className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] p-6 shadow-[2px_8px_22px_0px_#0a1f3d14] space-y-3"
            >
              <h2 className="text-[16px] font-bold text-[#061426]">
                {t("Activity", "النشاط")}
              </h2>
              <div className="space-y-3">
                {tracking.updatedAt && (
                  <div>
                    <p className="text-[12px] font-semibold text-[#4e5e75]">
                      {formatShortDate(tracking.updatedAt, lang)}
                    </p>
                    <p className="text-[13px] font-medium text-[#061426]">
                      {t(
                        "Shipment tracking updated by Operations",
                        "تم تحديث تتبع الشحنة بواسطة العمليات"
                      )}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-[12px] font-semibold text-[#4e5e75]">
                    {formatShortDate(rfq.createdAt, lang)}
                  </p>
                  <p className="text-[13px] font-medium text-[#061426]">
                    {t("Request created", "تم إنشاء الطلب")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Update Shipment (Figma 4035:4823) */}
      {showShipmentModal &&
        createPortal(
          <div
            dir={isArabic ? "rtl" : "ltr"}
            className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-[#061529]/60 backdrop-blur-[2px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !savingShipment)
                setShowShipmentModal(false);
            }}
          >
            <form
              onSubmit={handleSaveShipment}
              className="w-full max-w-[560px] bg-white rounded-[18px] p-6 shadow-[0px_24px_32px_#0615293d] space-y-5"
            >
              <div className="space-y-1">
                <h3 className="text-[16px] font-bold text-[#061426]">
                  {t("Update shipment", "تحديث الشحنة")}
                </h3>
                <p className="text-[13px] font-medium text-[#182436]">
                  {stageRef} · {rfq.origin} → {rfq.destination}
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-[13px] font-semibold text-[#061426]">
                  {t("Update type", "نوع التحديث")}
                </p>
                {(
                  [
                    {
                      value: "scheduled",
                      label: t(
                        "Departure scheduled (ETD / ETA)",
                        "موعد المغادرة المجدول (ETD / ETA)"
                      ),
                    },
                    {
                      value: "departed",
                      label: t("Departed (ATD)", "تمت المغادرة (ATD)"),
                    },
                    {
                      value: "arrived",
                      label: t("Arrived (ATA)", "تم الوصول (ATA)"),
                    },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2.5 text-[14px] font-medium text-[#061426] cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="shipmentUpdateType"
                      checked={shipmentUpdateType === opt.value}
                      onChange={() => setShipmentUpdateType(opt.value)}
                      className="w-[18px] h-[18px] accent-[#0062e6]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(shipmentUpdateType === "scheduled" ||
                  shipmentUpdateType === "departed") && (
                  <div className="space-y-1.5 sm:col-span-1">
                    <label className="block text-[13px] font-semibold text-[#061426]">
                      {shipmentUpdateType === "departed"
                        ? t("Actual departure date (ATD)", "تاريخ المغادرة الفعلي (ATD)")
                        : t("Estimated departure (ETD)", "تاريخ المغادرة المتوقع (ETD)")}
                    </label>
                    <input
                      type="date"
                      required
                      value={etdDate}
                      onChange={(e) => setEtdDate(e.target.value)}
                      className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426]"
                    />
                  </div>
                )}

                {(shipmentUpdateType === "scheduled" ||
                  shipmentUpdateType === "arrived") && (
                  <div className="space-y-1.5 sm:col-span-1">
                    <label className="block text-[13px] font-semibold text-[#061426]">
                      {shipmentUpdateType === "arrived"
                        ? t("Actual arrival date (ATA)", "تاريخ الوصول الفعلي (ATA)")
                        : t("Estimated arrival (ETA)", "تاريخ الوصول المتوقع (ETA)")}
                    </label>
                    <input
                      type="date"
                      required
                      value={etaDate}
                      onChange={(e) => setEtaDate(e.target.value)}
                      className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426]"
                    />
                  </div>
                )}
              </div>

              <OpsBanner
                tone="info"
                title={t("Client notification", "إشعار العميل")}
                message={t(
                  "Saving notifies the client of the updated shipment dates and displays them on their shipment card.",
                  "عند الحفظ يتم إرسال إشعار للعميل بتواريخ الشحنة المحدثة وتظهر في بطاقة الشحنة الخاصة به."
                )}
              />

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowShipmentModal(false)}
                  disabled={savingShipment}
                  className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="submit"
                  disabled={savingShipment}
                  className="h-[44px] px-6 rounded-[8px] bg-[#f1a037] hover:bg-[#e08f26] disabled:opacity-60 text-[#061529] text-[14px] font-bold cursor-pointer"
                >
                  {savingShipment
                    ? t("Saving…", "جارٍ الحفظ…")
                    : t("Save and notify client", "حفظ وإشعار العميل")}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Modal: Update B/L Release Status (Figma 4234:42512) */}
      {showBlModal &&
        createPortal(
          <div
            dir={isArabic ? "rtl" : "ltr"}
            className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-[#061529]/60 backdrop-blur-[2px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !savingBl)
                setShowBlModal(false);
            }}
          >
            <form
              onSubmit={handleSaveBl}
              className="w-full max-w-[560px] bg-white rounded-[18px] p-6 shadow-[0px_24px_32px_#0615293d] space-y-5"
            >
              <div className="space-y-1">
                <h3 className="text-[16px] font-bold text-[#061426]">
                  {t("Update B/L release status", "تحديث حالة إصدار البوليصة (B/L)")}
                </h3>
                <p className="text-[13px] font-medium text-[#182436]">
                  {stageRef} · {rfq.origin} → {rfq.destination}
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-[13px] font-semibold text-[#061426]">
                  {t("B/L release status", "حالة إصدار البوليصة")}
                </p>
                {(
                  [
                    {
                      value: "not_released",
                      label: t("Not Released", "غير مُصدَرة"),
                    },
                    {
                      value: "pending",
                      label: t("Pending Release", "قيد الإصدار"),
                    },
                    { value: "released", label: t("Released", "مُصدَرة") },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2.5 text-[14px] font-medium text-[#061426] cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="blReleaseChoice"
                      checked={blChoice === opt.value}
                      onChange={() => setBlChoice(opt.value)}
                      className="w-[18px] h-[18px] accent-[#0062e6]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              {blChoice === "released" && (
                <div className="space-y-1.5">
                  <label className="block text-[13px] font-semibold text-[#061426]">
                    {t("Release date", "تاريخ الإصدار")}
                  </label>
                  <input
                    type="date"
                    required
                    value={blReleaseDate}
                    onChange={(e) => setBlReleaseDate(e.target.value)}
                    className="w-full h-[40px] px-3 rounded-[8px] border-[1.5px] border-[#aabacf] text-[14px] text-[#061426]"
                  />
                </div>
              )}

              <OpsBanner
                tone="info"
                title={t("Client notification", "إشعار العميل")}
                message={
                  blChoice === "released"
                    ? t(
                        "Saving records the release date and notifies the client that the B/L has been released.",
                        "عند الحفظ يتم تسجيل تاريخ الإصدار وإشعار العميل بإصدار بوليصة الشحن."
                      )
                    : t(
                        "Saving updates the B/L release status for internal tracking.",
                        "عند الحفظ يتم تحديث حالة إصدار البوليصة للمتابعة الداخلية."
                      )
                }
              />

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowBlModal(false)}
                  disabled={savingBl}
                  className="h-[40px] px-5 rounded-[8px] bg-white border-[1.5px] border-[#061529] text-[14px] font-bold text-[#061426] hover:bg-[#f2f5fa] cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="submit"
                  disabled={savingBl}
                  className="h-[44px] px-6 rounded-[8px] bg-[#f1a037] hover:bg-[#e08f26] disabled:opacity-60 text-[#061529] text-[14px] font-bold cursor-pointer"
                >
                  {savingBl
                    ? t("Saving…", "جارٍ الحفظ…")
                    : t("Save and notify client", "حفظ وإشعار العميل")}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </>
  );
}
