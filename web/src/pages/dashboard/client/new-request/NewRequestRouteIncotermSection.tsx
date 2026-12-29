/**
 * @file src/pages/dashboard/client/new-request/NewRequestRouteIncotermSection.tsx
 * @description Sections 2 & 3 of the v2.0 Business Client Request Form:
 *              - Company Location for This Shipment (prefilled from profile, editable per request)
 *              - Physical Destination Type (Arrival vs Final Address — no preselected default)
 *              - Export Destination Country (may equal Company Location; Import auto-binds to Company Location)
 *              - Dynamic Incoterm selection (Import mode allowlist / Export Hub vs Non-Hub filtering)
 *              - Import Responsibility / Pickup Point OR Export Actual Departure / Pickup Point
 */

import React, { useMemo } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import {
  ALL_WORLD_COUNTRIES,
  findCountryByEnName,
} from "../../../../features/auth/domain/countries";
import { INCOTERM_HELP } from "../../../../components/forms/rfq/rfqLogic";
import {
  applyCompanyLocationChange,
  applyDestinationCountryChange,
  applyDestinationLocationsChange,
  applyDestinationTypeChange,
  applyExportDepartureTypeChange,
  applyIncotermChange,
  getAllowedArrivalLocationTypes,
  getAllowedDepartureLocationTypes,
  getAllowedIncotermsForDraft,
  getExportControlledDepartureType,
  getImportIncotermPointType,
  isExportDestinationHub,
  NewRequestDraftState,
} from "./newRequestFormLogic";
import { PortAirportPicker } from "./PortAirportPicker";

interface Props {
  draft: NewRequestDraftState;
  hasError: (field: string) => boolean;
  onReplaceDraft: (next: NewRequestDraftState) => void;
  onPatchDraft: (patch: Partial<NewRequestDraftState>) => void;
}

function SectionBadge({ num }: { num: number }) {
  return (
    <span className="w-[26px] h-[26px] rounded-full border-[1.5px] border-[#0062e6] text-[#0062e6] text-[12px] font-bold flex items-center justify-center shrink-0">
      {num}
    </span>
  );
}

export function NewRequestRouteIncotermSection({
  draft,
  hasError,
  onReplaceDraft,
  onPatchDraft,
}: Props) {
  const { isArabic, t } = useLanguage();

  const isExport = draft.operationType === "export";
  const arrivalTypes = useMemo(
    () => getAllowedArrivalLocationTypes(draft.freightMode),
    [draft.freightMode]
  );
  const departureTypes = useMemo(
    () => getAllowedDepartureLocationTypes(draft.freightMode),
    [draft.freightMode]
  );
  const allowedIncoterms = useMemo(() => getAllowedIncotermsForDraft(draft), [draft]);
  const importPointType = getImportIncotermPointType(draft.incoterm);
  const controlledExportDepType = getExportControlledDepartureType(draft.freightMode);

  const operatingCountryObj = useMemo(
    () => ALL_WORLD_COUNTRIES.find((c) => c.code === draft.operatingCountryCode),
    [draft.operatingCountryCode]
  );
  const destCountryObj = useMemo(
    () => ALL_WORLD_COUNTRIES.find((c) => c.code === draft.destinationCountry),
    [draft.destinationCountry]
  );
  const incotermCountryObj = useMemo(
    () => ALL_WORLD_COUNTRIES.find((c) => c.code === draft.incotermCountry),
    [draft.incotermCountry]
  );

  const arrivalTypeLabel =
    draft.freightMode === "air"
      ? t("Airport", "مطار")
      : draft.freightMode === "road"
      ? t("Delivery point", "نقطة تسليم")
      : t("Port", "ميناء بحري");

  const exportControlledLabel =
    draft.freightMode === "air"
      ? t("Airport", "مطار")
      : draft.freightMode === "road"
      ? t("Transport Point / Terminal", "نقطة نقل / محطة")
      : t("Sea Port", "ميناء بحري");

  const exportNeedsDestinationHint =
    isExport &&
    draft.destinationType !== "" &&
    (!draft.destinationCountry ||
      (draft.destinationType === "arrival" && draft.destinationLocations.length === 0));

  const importPointGroupTitle =
    importPointType === "supplier_pickup"
      ? t("Shipment Pickup Location", "موقع استلام الشحنة من المورد")
      : importPointType === "loading_port"
      ? t("Departure Point", "نقطة / ميناء التحميل")
      : importPointType === "destination_port"
      ? t("Current Cargo Location", "الموقع الحالي للشحنة (ميناء الوصول)")
      : importPointType === "named_place"
      ? t("Pickup Point / Current Location", "نقطة الاستلام / المكان المسمى")
      : importPointType === "delivery_point"
      ? t("Pickup Point / Current Location", "نقطة الاستلام / التسليم")
      : "";

  const sameCountryExport =
    isExport &&
    Boolean(draft.operatingCountryCode) &&
    Boolean(draft.destinationCountry) &&
    draft.operatingCountryCode === draft.destinationCountry;

  const isHub = isExportDestinationHub(draft);

  return (
    <div
      data-section-id="route"
      className="bg-white rounded-[16px] border border-[#dce4ef] p-[22px] shadow-[0px_4px_14px_rgba(10,31,61,0.04)] space-y-[18px]"
    >
      <div className="flex items-center gap-3">
        <SectionBadge num={2} />
        <div>
          <h3 className="text-[15.5px] font-bold text-[#061426]">
            {t("Company Location, Destination & Incoterm", "موقع الشركة والوجهة وشروط التسليم")}
          </h3>
          <p className="text-[12px] font-medium text-[#4e5e75]">
            {isExport
              ? t(
                  "Choose where goods are delivered, contract terms, and actual pickup point.",
                  "حدد الوجهة النهائية وشرط التعاقد ونقطة التحرك الفعلية."
                )
              : t(
                  "Choose where goods arrive, supplier Incoterm, and pickup/current cargo location.",
                  "حدد نقطة الوصول وشرط التعاقد مع المورّد وموقع استلام الشحنة."
                )}
          </p>
        </div>
      </div>

      {/* 1. Company Location for This Shipment */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[12px] font-bold text-[#061426] mb-1">
            {t("Company location for this shipment", "موقع الشركة لهذه الشحنة")}{" "}
            <span className="text-rose-500">*</span>
          </label>
          <select
            value={draft.operatingCountryCode}
            onChange={(e) => {
              const iso = e.target.value;
              const match =
                ALL_WORLD_COUNTRIES.find((c) => c.code === iso) ||
                findCountryByEnName(draft.companyLocation);
              onReplaceDraft(
                applyCompanyLocationChange(
                  draft,
                  match?.en || iso,
                  match?.code || iso
                )
              );
            }}
            className={`w-full h-[38px] px-3 rounded-[8px] border bg-white text-[13px] font-semibold text-[#061426] focus:outline-none ${
              hasError("companyLocation")
                ? "border-rose-500 bg-rose-50/40"
                : "border-[#c9d5e6] focus:border-[#0062e6]"
            }`}
          >
            <option value="">{t("Select country…", "اختر الدولة…")}</option>
            {ALL_WORLD_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {t(c.en, c.ar)}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] font-medium text-[#64748b]">
            {t(
              "Prefilled from your profile. Changing it applies to this request only.",
              "مأخوذ من ملفك الشخصي. تعديله يؤثر على هذا الطلب فقط."
            )}
          </p>
        </div>

        {/* 2. Physical Destination Type (Two clear radio option buttons, no default!) */}
        <div>
          <label className="block text-[12px] font-bold text-[#061426] mb-1">
            {t("Physical destination type", "نوع الوجهة الفعلية")}{" "}
            <span className="text-rose-500">*</span>
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { id: "arrival" as const, label: arrivalTypeLabel },
                { id: "address" as const, label: t("Final address", "عنوان نهائي") },
              ]
            ).map((opt) => {
              const selected = draft.destinationType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onReplaceDraft(applyDestinationTypeChange(draft, opt.id))}
                  className={`h-[40px] px-3 rounded-[9px] border-[1.5px] flex items-center gap-2 text-[12.5px] font-bold transition-all cursor-pointer text-start ${
                    selected
                      ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4] shadow-[0_2px_8px_rgba(0,98,230,0.10)]"
                      : hasError("destinationType")
                      ? "border-rose-400 bg-rose-50/40 text-[#061426] hover:border-rose-500"
                      : "border-[#c9d5e6] bg-white text-[#1e293b] hover:border-[#0062e6] hover:bg-[#f8fbff]"
                  }`}
                >
                  <span
                    className={`w-[16px] h-[16px] rounded-full border-[1.5px] flex items-center justify-center shrink-0 transition-colors ${
                      selected ? "border-[#0062e6] bg-white" : "border-[#94a3b8] bg-white"
                    }`}
                  >
                    {selected && <span className="w-[8px] h-[8px] rounded-full bg-[#0062e6]" />}
                  </span>
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
          {!isExport && draft.operatingCountryCode && (
            <p className="mt-1 text-[11px] font-medium text-[#64748b]">
              {t(
                `Destination country: ${operatingCountryObj?.en || draft.operatingCountryCode} (same as company location)`,
                `دولة الوصول: ${operatingCountryObj?.ar || draft.operatingCountryCode} (نفس موقع الشركة)`
              )}
            </p>
          )}
        </div>
      </div>

      {/* 3. Physical Destination Details (revealed after destinationType chosen) */}
      {draft.destinationType && (
        <div className="p-3.5 rounded-[12px] bg-[#f8fafd] border border-[#e2e8f0] space-y-3">
          {/* Export only: separate Destination Country selector (may equal operatingCountryCode!) */}
          {isExport && (
            <div className="sm:max-w-[340px]">
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Destination country", "دولة الوجهة")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <select
                value={draft.destinationCountry}
                onChange={(e) =>
                  onReplaceDraft(applyDestinationCountryChange(draft, e.target.value))
                }
                className={`w-full h-[38px] px-3 rounded-[8px] border bg-white text-[13px] font-semibold text-[#061426] focus:outline-none ${
                  hasError("destinationCountry")
                    ? "border-rose-500 bg-rose-50/40"
                    : "border-[#c9d5e6] focus:border-[#0062e6]"
                }`}
              >
                <option value="">{t("Select destination country…", "اختر دولة الوجهة…")}</option>
                {ALL_WORLD_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {t(c.en, c.ar)}
                  </option>
                ))}
              </select>
              {sameCountryExport && (
                <p className="mt-1 text-[11px] font-semibold text-[#1d4f91]">
                  {t(
                    "Same-country export delivery (domestic leg to hub/address).",
                    "تسليم تصدير داخل نفس البلد (محلي إلى نقطة/عنوان)."
                  )}
                </p>
              )}
            </div>
          )}

          {/* Arrival Multi-Select */}
          {draft.destinationType === "arrival" && (
            <div>
              <label className="block text-[12px] font-bold text-[#061426] mb-1">
                {t("Accepted destination locations", "مواقع الوصول المقبولة")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <PortAirportPicker
                countryCode={isExport ? draft.destinationCountry : draft.operatingCountryCode}
                countryEnName={isExport ? destCountryObj?.en : operatingCountryObj?.en}
                locationTypes={arrivalTypes}
                selectedLocations={draft.destinationLocations}
                onChangeLocations={(next) =>
                  onReplaceDraft(applyDestinationLocationsChange(draft, next))
                }
                placeholder={t(
                  "Search and select one or more acceptable locations…",
                  "ابحث واختر موقعاً واحداً أو أكثر مقبولاً للوصول…"
                )}
                hasError={hasError("destinationLocations")}
                multiSelect
                maxSelections={10}
                highlightFirstAsHubRule={isExport && draft.freightMode === "road"}
              />
              {isExport && draft.freightMode === "road" && (
                <p className="mt-1 text-[11px] font-medium text-[#4e5e75]">
                  {t(
                    "The first selected destination determines whether Export Incoterms use hub (port/airport) or non-hub (city) rules.",
                    "الموقع الأول المختار يحدد ما إذا كانت شروط التسليم تُعامل كنقطة رئيسية (ميناء/مطار) أم مدينة."
                  )}
                </p>
              )}
            </div>
          )}

          {/* Final Address + Optional Location Link */}
          {draft.destinationType === "address" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-bold text-[#061426] mb-1">
                  {t("Written final destination address", "عنوان التسليم النهائي")}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={draft.destinationAddress}
                  onChange={(e) => onPatchDraft({ destinationAddress: e.target.value })}
                  placeholder={t(
                    "Street, district, industrial zone, city…",
                    "الشارع، المنطقة الصناعية، المدينة…"
                  )}
                  className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-semibold text-[#061426] bg-white focus:outline-none ${
                    hasError("destinationAddress")
                      ? "border-rose-500 bg-rose-50/40"
                      : "border-[#c9d5e6] focus:border-[#0062e6]"
                  }`}
                />
              </div>
              <div>
                <label className="block text-[12px] font-bold text-[#061426] mb-1">
                  {t("Location link (optional)", "رابط الموقع على الخريطة (اختياري)")}
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={draft.destinationLocationUrl}
                  onChange={(e) => onPatchDraft({ destinationLocationUrl: e.target.value })}
                  placeholder="https://maps.google.com/..."
                  className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-medium text-[#061426] bg-white focus:outline-none ${
                    hasError("destinationLocationUrl")
                      ? "border-rose-500 bg-rose-50/40"
                      : "border-[#c9d5e6] focus:border-[#0062e6]"
                  }`}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. Incoterm Selector (revealed once destinationType is chosen) */}
      {draft.destinationType && (
        <div
          data-section-id="incoterm"
          className="pt-2 border-t border-slate-100 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-[12.5px] font-bold text-[#061426]">
              {isExport
                ? t("Contract terms with customer (Incoterm)", "شرط التعاقد مع العميل (Incoterm)")
                : t("Supplier contract / Incoterm", "شرط التسليم مع المورّد (Incoterm)")}{" "}
              <span className="text-rose-500">*</span>
            </label>
            {isExport && allowedIncoterms.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#eef4ff] text-[#1d4f91] text-[11px] font-bold">
                {sameCountryExport
                  ? isHub
                    ? t("Same country · Hub", "نفس الدولة · ميناء/مطار")
                    : t("Same country · Non-hub", "نفس الدولة · عنوان/مدينة")
                  : isHub
                  ? t("Cross-border · Hub", "دولي · ميناء/مطار")
                  : t("Cross-border · Non-hub", "دولي · عنوان/مدينة")}
              </span>
            )}
          </div>

          {exportNeedsDestinationHint ? (
            <div className="rounded-[10px] border border-dashed border-[#cbd5e1] bg-[#f8fafd] px-3.5 py-2.5 text-[12px] font-medium text-[#4e5e75]">
              {t(
                "Select the destination country and first arrival location above to reveal available Export Incoterms.",
                "اختر دولة الوجهة وأول موقع وصول أعلاه لعرض شروط التسليم المتاحة للتصدير."
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {allowedIncoterms.map((term) => {
                  const active = draft.incoterm === term;
                  return (
                    <button
                      key={term}
                      type="button"
                      dir="ltr"
                      onClick={() => onReplaceDraft(applyIncotermChange(draft, term))}
                      className={`h-[34px] px-3.5 rounded-[8px] font-mono text-[12.5px] font-extrabold border transition-colors cursor-pointer ${
                        active
                          ? "border-[#0062e6] bg-[#0062e6] text-white shadow-2xs"
                          : hasError("incoterm")
                          ? "border-rose-300 bg-rose-50/40 text-[#061426] hover:border-rose-400"
                          : "border-[#cbd5e1] bg-white text-[#1e293b] hover:border-[#0062e6]/50 hover:bg-[#f4f8ff]"
                      }`}
                    >
                      {term}
                    </button>
                  );
                })}
              </div>
              {draft.incoterm && !allowedIncoterms.includes(draft.incoterm) && (
                <p className="text-[12px] font-semibold text-rose-600">
                  {t(
                    `Previously selected "${draft.incoterm}" is not valid for this route. Please choose one of the allowed terms above.`,
                    `الشرط المختار سابقاً "${draft.incoterm}" غير متاح لهذا المسار. يرجى اختيار شرط من القائمة أعلاه.`
                  )}
                </p>
              )}
              {draft.incoterm && INCOTERM_HELP[draft.incoterm] && (
                <p className="text-[11.5px] font-medium text-[#4e5e75] bg-[#f4f8ff] border border-[#dce7f8] rounded-[8px] px-3 py-2">
                  <span dir="ltr" className="font-mono font-bold text-[#1d4f91]">
                    {draft.incoterm}:
                  </span>{" "}
                  {isArabic
                    ? INCOTERM_HELP[draft.incoterm].ar
                    : INCOTERM_HELP[draft.incoterm].en}
                </p>
              )}
            </div>
          )}

          {/* 5. Import Responsibility / Pickup Point */}
          {!isExport && draft.incoterm && importPointType && (
            <div className="p-3.5 rounded-[12px] bg-[#f8fafd] border border-[#dce4ef] space-y-3">
              <div>
                <h4 className="text-[12.5px] font-bold text-[#061426]">
                  {importPointGroupTitle}
                </h4>
                <p className="text-[11px] font-medium text-[#4e5e75]">
                  {t(
                    `Separate from your physical destination above (${draft.incoterm}).`,
                    `منفصلة عن الوجهة الفعلية أعلاه وفق شرط ${draft.incoterm}.`
                  )}
                </p>
              </div>

              <div className="sm:max-w-[340px]">
                <label className="block text-[12px] font-bold text-[#061426] mb-1">
                  {importPointType === "destination_port"
                    ? t("Destination-side country", "دولة ميناء الوصول / الموقع الحالي")
                    : t("Country", "الدولة")}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <select
                  value={draft.incotermCountry}
                  onChange={(e) =>
                    onPatchDraft({
                      incotermCountry: e.target.value,
                      incotermLocations: [],
                    })
                  }
                  className={`w-full h-[38px] px-3 rounded-[8px] border bg-white text-[13px] font-semibold text-[#061426] focus:outline-none ${
                    hasError("incotermCountry")
                      ? "border-rose-500 bg-rose-50/40"
                      : "border-[#c9d5e6] focus:border-[#0062e6]"
                  }`}
                >
                  <option value="">{t("Select country…", "اختر الدولة…")}</option>
                  {ALL_WORLD_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {t(c.en, c.ar)}
                    </option>
                  ))}
                </select>
              </div>

              {/* FAS / FOB: multi-select accepted departure locations */}
              {importPointType === "loading_port" && (
                <div>
                  <label className="block text-[12px] font-bold text-[#061426] mb-1">
                    {t("Accepted departure locations", "مواقع / موانئ التحميل المقبولة")}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <PortAirportPicker
                    countryCode={draft.incotermCountry}
                    countryEnName={incotermCountryObj?.en}
                    locationTypes={departureTypes}
                    selectedLocations={draft.incotermLocations}
                    onChangeLocations={(next) =>
                      onPatchDraft({ incotermLocations: next })
                    }
                    placeholder={t(
                      "Select one or more acceptable departure points…",
                      "اختر نقطة تحميل أو أكثر…"
                    )}
                    hasError={hasError("incotermLocations")}
                    multiSelect
                    maxSelections={10}
                  />
                </div>
              )}

              {/* CFR / CIF: single controlled current/arrival port */}
              {importPointType === "destination_port" && (
                <div>
                  <label className="block text-[12px] font-bold text-[#061426] mb-1">
                    {t("Current / arrival port", "الميناء الحالي / ميناء الوصول")}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <PortAirportPicker
                    countryCode={draft.incotermCountry}
                    countryEnName={incotermCountryObj?.en}
                    locationTypes="port"
                    selectedLocations={draft.incotermLocations}
                    onChangeLocations={(next) =>
                      onPatchDraft({ incotermLocations: next.slice(0, 1) })
                    }
                    placeholder={t("Select arrival port…", "اختر ميناء الوصول…")}
                    hasError={hasError("incotermLocations")}
                    multiSelect={false}
                  />
                </div>
              )}

              {/* EXW, FCA, CPT, CIP, DPU, DAP, DDP: written address OR valid location link */}
              {(importPointType === "supplier_pickup" ||
                importPointType === "named_place" ||
                importPointType === "delivery_point") && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-bold text-[#061426] mb-1">
                        {importPointType === "supplier_pickup"
                          ? t("Pickup address", "عنوان استلام الشحنة")
                          : t("Named place / address", "المكان / العنوان المسمى")}{" "}
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={draft.incotermAddress}
                        onChange={(e) => onPatchDraft({ incotermAddress: e.target.value })}
                        placeholder={t(
                          "Factory, warehouse, industrial zone…",
                          "المصنع، المستودع، المنطقة…"
                        )}
                        className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-semibold text-[#061426] bg-white focus:outline-none ${
                          hasError("incotermAddress")
                            ? "border-rose-500 bg-rose-50/40"
                            : "border-[#c9d5e6] focus:border-[#0062e6]"
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-bold text-[#061426] mb-1">
                        {t("Location link (or address)", "رابط الموقع (أو العنوان)")}
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        value={draft.incotermLocationUrl}
                        onChange={(e) =>
                          onPatchDraft({ incotermLocationUrl: e.target.value })
                        }
                        placeholder="https://maps.google.com/..."
                        className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-medium text-[#061426] bg-white focus:outline-none ${
                          hasError("incotermLocationUrl")
                            ? "border-rose-500 bg-rose-50/40"
                            : "border-[#c9d5e6] focus:border-[#0062e6]"
                        }`}
                      />
                    </div>
                  </div>
                  <p className="text-[11px] font-medium text-[#64748b]">
                    {t(
                      "Provide a written address, a valid http(s) location link, or both.",
                      "أدخل العنوان كتابةً أو رابط موقع http(s) صحيحاً أو كليهما."
                    )}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 6. Export Actual Departure / Pickup Point (origin country = Company Location) */}
          {isExport && draft.incoterm && (
            <div className="p-3.5 rounded-[12px] bg-[#f8fafd] border border-[#dce4ef] space-y-3">
              <div>
                <h4 className="text-[12.5px] font-bold text-[#061426]">
                  {t("Actual Departure / Pickup Point", "نقطة التحرك / الاستلام الفعلية")}{" "}
                  <span className="text-rose-500">*</span>
                </h4>
                <p className="text-[11px] font-medium text-[#4e5e75]">
                  {t(
                    `Origin country: ${operatingCountryObj?.en || draft.operatingCountryCode} (your company location).`,
                    `بلد التحرك: ${operatingCountryObj?.ar || draft.operatingCountryCode} (موقع شركتك).`
                  )}
                </p>
              </div>

              <div
                className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:max-w-[460px] ${
                  hasError("exportDepartureType") ? "p-1 rounded-[10px] ring-1 ring-rose-500" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onReplaceDraft(
                      applyExportDepartureTypeChange(draft, controlledExportDepType)
                    )
                  }
                  className={`h-[38px] px-3 rounded-[8px] border text-[12.5px] font-bold flex items-center justify-between cursor-pointer transition-colors ${
                    draft.exportDepartureType === controlledExportDepType
                      ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                      : "border-[#cbd5e1] bg-white text-[#33445c] hover:border-[#94aac8]"
                  }`}
                >
                  <span>{exportControlledLabel}</span>
                  {draft.exportDepartureType === controlledExportDepType && <span>✓</span>}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onReplaceDraft(applyExportDepartureTypeChange(draft, "address"))
                  }
                  className={`h-[38px] px-3 rounded-[8px] border text-[12.5px] font-bold flex items-center justify-between cursor-pointer transition-colors ${
                    draft.exportDepartureType === "address"
                      ? "border-[#0062e6] bg-[#eef4ff] text-[#0050c4]"
                      : "border-[#cbd5e1] bg-white text-[#33445c] hover:border-[#94aac8]"
                  }`}
                >
                  <span>{t("Point / Address", "نقطة / عنوان")}</span>
                  {draft.exportDepartureType === "address" && <span>✓</span>}
                </button>
              </div>

              {draft.exportDepartureType === controlledExportDepType && (
                <div>
                  <label className="block text-[12px] font-bold text-[#061426] mb-1">
                    {t(
                      `Accepted departure ${exportControlledLabel.toLowerCase()}s`,
                      "نقاط التحرك المقبولة"
                    )}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <PortAirportPicker
                    countryCode={draft.operatingCountryCode}
                    countryEnName={operatingCountryObj?.en}
                    locationTypes={departureTypes}
                    selectedLocations={draft.exportDepartureLocations}
                    onChangeLocations={(next) =>
                      onPatchDraft({ exportDepartureLocations: next })
                    }
                    placeholder={t(
                      "Select one or more acceptable origin locations…",
                      "اختر نقطة تحرك أو أكثر…"
                    )}
                    hasError={hasError("exportDepartureLocations")}
                    multiSelect
                    maxSelections={10}
                  />
                </div>
              )}

              {draft.exportDepartureType === "address" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold text-[#061426] mb-1">
                      {t("Written departure / pickup address", "عنوان التحرك / الاستلام")}{" "}
                      <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={draft.exportDepartureAddress}
                      onChange={(e) =>
                        onPatchDraft({ exportDepartureAddress: e.target.value })
                      }
                      placeholder={t(
                        "Factory, warehouse, named point…",
                        "المصنع، المستودع، نقطة مسماة…"
                      )}
                      className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-semibold text-[#061426] bg-white focus:outline-none ${
                        hasError("exportDepartureAddress")
                          ? "border-rose-500 bg-rose-50/40"
                          : "border-[#c9d5e6] focus:border-[#0062e6]"
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#061426] mb-1">
                      {t("Location link (optional)", "رابط الموقع (اختياري)")}
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={draft.exportDepartureLocationUrl}
                      onChange={(e) =>
                        onPatchDraft({ exportDepartureLocationUrl: e.target.value })
                      }
                      placeholder="https://maps.google.com/..."
                      className={`w-full h-[38px] px-3 rounded-[8px] border text-[13px] font-medium text-[#061426] bg-white focus:outline-none ${
                        hasError("exportDepartureLocationUrl")
                          ? "border-rose-500 bg-rose-50/40"
                          : "border-[#c9d5e6] focus:border-[#0062e6]"
                      }`}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
