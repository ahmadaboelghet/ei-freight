/**
 * @file src/pages/dashboard/client/new-request/NewRequestReviewScreen.tsx
 * @description Step 2 Review Screen inside SpiderNewRequestPopup:
 *              Displays every active field grouped by section with Edit buttons
 *              returning smoothly to the exact section while preserving form state.
 */

import React from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { ALL_WORLD_COUNTRIES } from "../../../../features/auth/domain/countries";
import { SpiderButtonSpinner } from "../shared/ClientSystemStates";
import {
  calculateAirWeightEstimates,
  getImportIncotermPointType,
  isDimensionSetComplete,
  NewRequestDraftState,
  newRequestAsset,
  SelectedTradeLocation,
  ValidationSection,
} from "./newRequestPopup.types";

interface Props {
  draft: NewRequestDraftState;
  companyName: string;
  isSubmitting: boolean;
  isLimitReached?: boolean;
  onEditSection: (section: ValidationSection) => void;
  onSubmit: () => void;
  onCloseAttempt: () => void;
}

function ReviewCard({
  title,
  editLabel,
  onEdit,
  children,
}: {
  title: string;
  editLabel: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-[14px] border border-[#dce4ef] p-4 sm:p-5 space-y-2.5">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <h3 className="text-[13.5px] font-bold text-[#061426]">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="text-[12.5px] font-bold text-[#0050c4] hover:underline cursor-pointer"
        >
          {editLabel}
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2.5 text-[12.5px]">
        {children}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  ltr = false,
}: {
  label: string;
  value: React.ReactNode;
  ltr?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-[#64748b]">{label}</p>
      <p dir={ltr ? "ltr" : undefined} className="font-bold text-[#061426] break-words">
        {value || "—"}
      </p>
    </div>
  );
}

export function NewRequestReviewScreen({
  draft,
  companyName,
  isSubmitting,
  isLimitReached = false,
  onEditSection,
  onSubmit,
  onCloseAttempt,
}: Props) {
  const { isArabic, t } = useLanguage();
  const isExport = draft.operationType === "export";
  const isSea = draft.freightMode === "sea";
  const isSeaFcl = isSea && draft.shipmentSubtype === "FCL";
  const isAir = draft.freightMode === "air";
  const isRoad = draft.freightMode === "road";

  const countryLabel = (iso: string) => {
    if (!iso) return "—";
    const found = ALL_WORLD_COUNTRIES.find((c) => c.code === iso);
    return found ? (isArabic ? found.ar : found.en) : iso;
  };

  const formatLocs = (locs: SelectedTradeLocation[]) => {
    if (!locs || locs.length === 0) return "—";
    return locs
      .map((l) => {
        const name = isArabic ? l.nameAr : l.nameEn;
        return l.code && l.type !== "city" && l.code !== l.countryCode
          ? `${name} (${l.code})`
          : name;
      })
      .join(" · ");
  };

  const formatDims = (dims: typeof draft.dimensions) => {
    const complete = dims.filter(isDimensionSetComplete);
    if (complete.length === 0) return "—";
    return complete.map((d) => `${d.length}×${d.width}×${d.height} ${d.unit}`).join(" | ");
  };

  const blLabel =
    draft.blType === "original_bl"
      ? "Original B/L"
      : draft.blType === "sea_waybill"
      ? "Sea Waybill"
      : draft.blType === "telex_release"
      ? "Telex Release"
      : "—";

  const pkgLabel =
    draft.packagingType === "pallets"
      ? t("Pallets", "بالتات")
      : draft.packagingType === "cartons"
      ? t("Cartons", "كراتين")
      : draft.packagingType === "crates"
      ? t("Crates / Boxes", "صناديق")
      : "—";

  const routingLabel =
    draft.routingPreference === "direct"
      ? t("Direct", "مباشر")
      : draft.routingPreference === "transit"
      ? t("Transit", "ترانزيت")
      : draft.routingPreference === "both"
      ? t("Both (Direct or Transit)", "كلاهما (مباشر أو ترانزيت)")
      : "—";

  const airEst = isAir
    ? calculateAirWeightEstimates(draft.weightKg, draft.airWeightUnit, draft.dimensions)
    : null;

  const importPt = getImportIncotermPointType(draft.incoterm);

  return (
    <div className="w-full max-w-[980px] h-[100dvh] sm:h-auto sm:max-h-[90dvh] rounded-none sm:rounded-[20px] overflow-hidden bg-[#f4f7fb] shadow-[0px_24px_64px_rgba(6,21,41,0.34)] border-0 sm:border border-white/80 flex flex-col my-auto">
      {/* Header */}
      <div className="shrink-0 bg-white px-5 sm:px-[24px] py-[14px] border-b border-[#e2e8f0] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onEditSection("shipment")}
            className="h-[36px] px-3 rounded-[8px] text-[14px] font-bold text-[#0050c4] hover:bg-[#0050c4]/8 cursor-pointer disabled:opacity-50"
          >
            {t("Back to edit", "العودة للتعديل")}
          </button>
          <div className="min-w-0">
            <h2 className="text-[18.5px] font-bold text-[#061426] truncate">
              {t("Review your freight request", "مراجعة طلب الشحن")}
            </h2>
            <p className="text-[12px] font-medium text-[#4e5e75] truncate">
              {t(
                `Confirm all details before submitting to Spider · ${companyName}`,
                `تأكد من جميع التفاصيل قبل الإرسال إلى Spider · ${companyName}`
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseAttempt}
          aria-label={t("Close", "إغلاق")}
          className="w-[38px] h-[38px] rounded-[10px] border border-[#dce4ef] bg-white hover:bg-slate-50 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <img
            src={newRequestAsset("icon-x.svg")}
            alt=""
            width={16}
            height={16}
            className="w-[16px] h-[16px]"
          />
        </button>
      </div>

      {/* Scrollable Review Sections */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain spider-scroll p-4 sm:p-[24px] space-y-3.5">
        <ReviewCard
          title={t("1. Shipment", "1. الشحنة")}
          editLabel={t("Edit", "تعديل")}
          onEdit={() => onEditSection("shipment")}
        >
          <Field
            label={t("Operation", "نوع العملية")}
            value={isExport ? t("Export", "تصدير") : t("Import", "استيراد")}
          />
          <Field
            label={t("Mode & type", "وسيلة الشحن والنوع")}
            value={`${
              isSea
                ? t("Sea", "بحري")
                : isAir
                ? t("Air", "جوي")
                : t("Road", "بري")
            }${draft.shipmentSubtype ? ` · ${draft.shipmentSubtype}` : ""}`}
          />
          <Field
            label={t("Your shipment code", "كود الشحنة")}
            value={draft.shipmentCode || "—"}
            ltr
          />
        </ReviewCard>

        <ReviewCard
          title={t("2. Route & Destination", "2. المسار والوجهة")}
          editLabel={t("Edit", "تعديل")}
          onEdit={() => onEditSection("route")}
        >
          <Field
            label={t("Company location", "موقع الشركة")}
            value={countryLabel(draft.operatingCountryCode)}
          />
          <Field
            label={t("Destination country", "دولة الوجهة")}
            value={countryLabel(
              isExport ? draft.destinationCountry : draft.operatingCountryCode
            )}
          />
          <Field
            label={
              draft.destinationType === "address"
                ? t("Final destination address", "عنوان التسليم النهائي")
                : t("Accepted destination(s)", "مواقع الوصول المقبولة")
            }
            value={
              draft.destinationType === "address"
                ? draft.destinationAddress
                : formatLocs(draft.destinationLocations)
            }
          />
          {draft.destinationType === "address" && draft.destinationLocationUrl && (
            <Field
              label={t("Destination map link", "رابط الوجهة")}
              value={draft.destinationLocationUrl}
              ltr
            />
          )}
        </ReviewCard>

        <ReviewCard
          title={
            isExport
              ? t("3. Incoterm & Actual Departure Point", "3. شرط التسليم ونقطة التحرك")
              : t("3. Incoterm & Responsibility Point", "3. شرط التسليم ونقطة الاستلام")
          }
          editLabel={t("Edit", "تعديل")}
          onEdit={() => onEditSection("incoterm")}
        >
          <Field label={t("Incoterm", "شرط التسليم")} value={draft.incoterm} ltr />
          {isExport ? (
            <>
              <Field
                label={t("Departure type", "نوع نقطة التحرك")}
                value={draft.exportDepartureType}
              />
              <Field
                label={t("Origin / pickup point", "نقطة التحرك / الاستلام")}
                value={
                  draft.exportDepartureType === "address"
                    ? draft.exportDepartureAddress
                    : formatLocs(draft.exportDepartureLocations)
                }
              />
              {draft.exportDepartureLocationUrl && (
                <Field
                  label={t("Location link", "رابط الموقع")}
                  value={draft.exportDepartureLocationUrl}
                  ltr
                />
              )}
            </>
          ) : (
            <>
              <Field
                label={t("Point country", "دولة النقطة")}
                value={countryLabel(draft.incotermCountry)}
              />
              <Field
                label={t("Point details", "تفاصيل النقطة")}
                value={
                  importPt === "loading_port" || importPt === "destination_port"
                    ? formatLocs(draft.incotermLocations)
                    : draft.incotermAddress.trim() || draft.incotermLocationUrl.trim()
                }
              />
              {draft.incotermLocationUrl && (
                <Field
                  label={t("Location link", "رابط الموقع")}
                  value={draft.incotermLocationUrl}
                  ltr
                />
              )}
            </>
          )}
        </ReviewCard>

        <ReviewCard
          title={t("4. Cargo & Equipment", "4. البضاعة والمعدات")}
          editLabel={t("Edit", "تعديل")}
          onEdit={() => onEditSection("cargo")}
        >
          <Field label={t("Commodity", "وصف البضاعة")} value={draft.commodity} />
          <Field label={t("HS Code", "رمز HS")} value={draft.hsCode || "—"} ltr />
          <Field label={t("Cargo ready date", "تاريخ الجاهزية")} value={draft.cargoReadyDate} ltr />

          <Field
            label={t("Dangerous goods (DG)", "بضائع خطرة")}
            value={
              draft.isDangerous
                ? t(
                    `Yes · ${draft.msdsFiles.length} MSDS file(s)`,
                    `نعم · ${draft.msdsFiles.length} ملف MSDS`
                  )
                : t("No", "لا")
            }
          />
          <Field
            label={t("Refrigerated", "مبردة")}
            value={
              draft.isRefrigerated
                ? `${t("Yes", "نعم")} (${draft.temperatureC})`
                : t("No", "لا")
            }
          />

          {isSeaFcl && (
            <>
              <div className="sm:col-span-2 lg:col-span-3">
                <p className="text-[11px] font-medium text-[#64748b] mb-1">
                  {t("Containers", "الحاويات")}
                </p>
                <div className="space-y-1">
                  {draft.containers.map((c, idx) => (
                    <div
                      key={c.id}
                      className="rounded-[8px] bg-[#f8fafd] border border-[#e2e8f0] px-3 py-1.5 text-[12px] font-semibold text-[#061426]"
                    >
                      <span dir="ltr" className="font-mono">
                        #{idx + 1}: {c.qty} ×{" "}
                        {c.size === "Other" ? c.otherType : c.size}
                      </span>
                      {c.dimensions.some(isDimensionSetComplete) && (
                        <span className="ms-2 text-[#4e5e75]">
                          · {formatDims(c.dimensions)}
                        </span>
                      )}
                      {c.photos && c.photos.length > 0 && (
                        <span className="ms-2 text-[#13734d]">
                          · {c.photos.length} {t("photo(s)", "صورة")}:{" "}
                          {c.photos.map((p) => p.name).join(", ")}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <Field
                label={t("Overweight cargo", "حمولة زائدة")}
                value={draft.overweight ? t("Yes", "نعم") : t("No", "لا")}
              />
              <Field
                label={t("Cargo weight", "وزن البضاعة")}
                value={draft.weightKg ? `${draft.weightKg} kg` : "—"}
                ltr
              />
              <Field
                label={t("FCL service preference", "تفضيل خدمة FCL")}
                value={draft.fclServicePreference.toUpperCase()}
                ltr
              />
              {draft.volumeCbm && (
                <Field label={t("Volume", "الحجم")} value={`${draft.volumeCbm} CBM`} ltr />
              )}
              {draft.freeTimeDays && (
                <Field
                  label={t("Requested free time", "أيام السماح المطلوبة")}
                  value={`${draft.freeTimeDays} ${t("days", "يوم")}`}
                />
              )}
            </>
          )}

          {!isSeaFcl && (
            <>
              <Field
                label={isAir ? t("Gross weight", "الوزن الإجمالي") : t("Weight", "الوزن")}
                value={
                  draft.weightKg
                    ? `${draft.weightKg} ${isAir ? draft.airWeightUnit : "kg"}`
                    : "—"
                }
                ltr
              />
              {!isAir && (
                <Field
                  label={t("Volume", "الحجم")}
                  value={draft.volumeCbm ? `${draft.volumeCbm} CBM` : "—"}
                  ltr
                />
              )}
              {isAir && airEst && (
                <>
                  <Field
                    label={t("Est. volumetric weight", "الوزن الحجمي التقديري")}
                    value={airEst.volumetricKg > 0 ? `${airEst.volumetricKg} kg` : "—"}
                    ltr
                  />
                  <Field
                    label={t("Est. chargeable weight", "الوزن القابل للشحن (تقديري)")}
                    value={airEst.chargeableKg !== null ? `${airEst.chargeableKg} kg` : "—"}
                    ltr
                  />
                  <Field
                    label={t("Air priority", "الأولوية")}
                    value={draft.airPriority.toUpperCase()}
                    ltr
                  />
                  {(draft.liveAnimals || draft.freshFood) && (
                    <Field
                      label={t("Air conditions", "شروط الجو")}
                      value={[
                        draft.liveAnimals ? t("Live animals", "حيوانات حية") : null,
                        draft.freshFood ? t("Fresh food", "أغذية طازجة") : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    />
                  )}
                </>
              )}
              {isRoad && (
                <>
                  {draft.shipmentSubtype === "FTL" ? (
                    <Field label={t("Truck type", "نوع الشاحنة")} value={draft.truckType} />
                  ) : (
                    <Field
                      label={t("Service level", "مستوى الخدمة")}
                      value={draft.preferredServiceLevel}
                    />
                  )}
                  <Field label={t("Pickup date", "تاريخ التحميل")} value={draft.pickupDate} ltr />
                  {draft.deliveryDate && (
                    <Field
                      label={t("Delivery date", "تاريخ التسليم")}
                      value={draft.deliveryDate}
                      ltr
                    />
                  )}
                  {draft.multiStop && (
                    <Field
                      label={t("Multi-stop / Cross-docking", "توقفات متعددة")}
                      value={t("Yes", "نعم")}
                    />
                  )}
                </>
              )}
              <Field label={t("Dimensions", "الأبعاد")} value={formatDims(draft.dimensions)} ltr />
              <Field label={t("Packaging", "التعبئة")} value={pkgLabel} />
              <Field
                label={t("Stackable", "قابلة للرص")}
                value={
                  draft.stackable === true
                    ? t("Yes", "نعم")
                    : draft.stackable === false
                    ? t("No", "لا")
                    : "—"
                }
              />
            </>
          )}
        </ReviewCard>

        <ReviewCard
          title={t("5. Routing, Financial Terms & Attachments", "5. المسار والشروط المالية والمرفقات")}
          editLabel={t("Edit", "تعديل")}
          onEdit={() => onEditSection("terms")}
        >
          <Field label={t("Routing preference", "تفضيل المسار")} value={routingLabel} />
          {isSea && <Field label={t("Bill of Lading", "بوليصة الشحن")} value={blLabel} ltr />}
          <Field
            label={t("Payment terms", "شروط السداد")}
            value={
              draft.paymentTerms === "credit"
                ? t(
                    `Credit · ${draft.creditDays} days from transport doc`,
                    `آجل · ${draft.creditDays} يوم من استلام المستند`
                  )
                : draft.paymentTerms === "cash"
                ? t("Cash", "كاش")
                : "—"
            }
          />
          <Field
            label={t("General attachments", "المرفقات العامة")}
            value={
              draft.attachments.length > 0
                ? draft.attachments.map((f) => f.name).join(" · ")
                : t("None", "لا يوجد")
            }
          />
          {!isAir && draft.notes && (
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label={t("Notes", "ملاحظات")} value={draft.notes} />
            </div>
          )}
          {isAir && draft.airSpecialHandling && (
            <div className="sm:col-span-2 lg:col-span-3">
              <Field
                label={t("Air special handling", "تعليمات المناولة الجوية")}
                value={draft.airSpecialHandling}
              />
            </div>
          )}
        </ReviewCard>
      </div>

      {/* Footer */}
      <div className="shrink-0 bg-white px-5 sm:px-[24px] py-[14px] pb-[max(14px,env(safe-area-inset-bottom))] border-t border-[#e2e8f0] flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => onEditSection("shipment")}
          className="h-[42px] px-5 rounded-[8px] border-[1.5px] border-[#061529] bg-white hover:bg-slate-50 text-[13.5px] font-bold text-[#061426] cursor-pointer disabled:opacity-50"
        >
          {t("Back to edit", "العودة للتعديل")}
        </button>

        <button
          type="button"
          disabled={isSubmitting || isLimitReached}
          onClick={onSubmit}
          className="h-[42px] px-7 rounded-[8px] bg-[#f1a037] hover:bg-[#e19127] disabled:opacity-55 text-[14px] font-bold text-[#061529] shadow-[0px_4px_12px_rgba(241,160,55,0.28)] inline-flex items-center gap-2 cursor-pointer"
        >
          {isSubmitting && <SpiderButtonSpinner />}
          <span>
            {isSubmitting
              ? t("Submitting request…", "جارٍ إرسال الطلب…")
              : t("Submit request", "إرسال الطلب")}
          </span>
        </button>
      </div>
    </div>
  );
}
