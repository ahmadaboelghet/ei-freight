import React, { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MasterCountry, MasterLocation } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { IconSearch } from "../../../components/ui/Icons";

import { RfqRecord } from "../../../types/domain";

interface AdminLocationsTabProps {
  countries: MasterCountry[];
  locations: MasterLocation[];
  rfqs?: RfqRecord[];
  onSaveCountry: (country: MasterCountry) => Promise<void>;
  onSaveLocation: (loc: MasterLocation, isEdit: boolean) => Promise<void>;
  onToggleLocation: (id: string, currentActive: boolean) => Promise<void>;
}

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(156deg, rgba(255, 255, 255, 0.76) 0%, rgba(255, 255, 255, 0.45) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.84) 0%, rgba(255, 255, 255, 0.84) 100%)",
};

export function AdminLocationsTab({
  countries,
  locations,
  rfqs = [],
  onSaveCountry,
  onSaveLocation,
  onToggleLocation,
}: AdminLocationsTabProps) {
  const [, setSearchParams] = useSearchParams();
  const { lang, t } = useLanguage();
  const [confirmDeactivateLoc, setConfirmDeactivateLoc] =
    useState<MasterLocation | null>(null);
  const [subTab, setSubTab] = useState<"locations" | "countries">("locations");
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Country Dialog (Figma 1410:28684)
  const [showCountryDialog, setShowCountryDialog] = useState(false);
  const [countryEn, setCountryEn] = useState("");
  const [countryAr, setCountryAr] = useState("");
  const [countryIso, setCountryIso] = useState("");

  // Location Dialog (Figma 1410:28581)
  const [showLocationDialog, setShowLocationDialog] = useState(false);
  const [editingLocation, setEditingLocation] = useState<MasterLocation | null>(
    null
  );
  const [locEn, setLocEn] = useState("");
  const [locAr, setLocAr] = useState("");
  const [locCountryId, setLocCountryId] = useState(countries[0]?.id || "EG");
  const [locType, setLocType] = useState<"port" | "airport" | "city">("port");
  const [locCode, setLocCode] = useState("");
  const [locActive, setLocActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const activeCountriesCount = useMemo(
    () => countries.filter((c) => c.active !== false).length,
    [countries]
  );
  const portsCount = useMemo(
    () => locations.filter((l) => l.type === "port").length,
    [locations]
  );
  const airportsCount = useMemo(
    () => locations.filter((l) => l.type === "airport").length,
    [locations]
  );

  const countryLabel = useCallback(
    (countryId: string) => {
      const c = countries.find((x) => x.id === countryId);
      return c ? (lang === "ar" ? c.nameAr : c.nameEn) : countryId || "—";
    },
    [countries, lang]
  );

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return locations.filter((loc) => {
      if (countryFilter !== "all" && loc.countryId !== countryFilter)
        return false;
      if (typeFilter !== "all" && loc.type !== typeFilter) return false;
      if (statusFilter === "active" && loc.active === false) return false;
      if (statusFilter === "inactive" && loc.active !== false) return false;
      if (q) {
        const hay =
          `${loc.id} ${loc.nameEn} ${loc.nameAr} ${loc.code || ""} ${countryLabel(
            loc.countryId
          )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    locations,
    search,
    countryFilter,
    typeFilter,
    statusFilter,
    countryLabel,
  ]);

  const openAddLocation = () => {
    setEditingLocation(null);
    setLocEn("");
    setLocAr("");
    setLocCountryId(countries[0]?.id || "EG");
    setLocType("port");
    setLocCode("");
    setLocActive(true);
    setShowLocationDialog(true);
  };

  const openEditLocation = (loc: MasterLocation) => {
    setEditingLocation(loc);
    setLocEn(loc.nameEn);
    setLocAr(loc.nameAr);
    setLocCountryId(loc.countryId);
    setLocType(loc.type);
    setLocCode(loc.code || "");
    setLocActive(loc.active !== false);
    setShowLocationDialog(true);
  };

  const openAddCountry = () => {
    setCountryEn("");
    setCountryAr("");
    setCountryIso("");
    setShowCountryDialog(true);
  };

  const computedLocationId = useMemo(() => {
    if (editingLocation) return editingLocation.id;
    const slug = (locCode || locEn || "NEW")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 4);
    return `LOC-${(locCountryId || "XX").toUpperCase()}-${slug || "001"}`;
  }, [editingLocation, locCode, locEn, locCountryId]);

  const handleSubmitCountry = async (e: React.FormEvent) => {
    e.preventDefault();
    const iso = countryIso.trim().toUpperCase();
    if (!iso || !countryEn.trim() || !countryAr.trim()) return;
    setSaving(true);
    try {
      await onSaveCountry({
        id: iso,
        nameEn: countryEn.trim(),
        nameAr: countryAr.trim(),
        active: true,
      });
      setShowCountryDialog(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locEn.trim() || !locAr.trim() || !locCountryId) return;
    setSaving(true);
    try {
      await onSaveLocation(
        {
          id: computedLocationId,
          nameEn: locEn.trim(),
          nameAr: locAr.trim(),
          countryId: locCountryId,
          type: locType,
          code: locCode.trim().toUpperCase(),
          active: locActive,
        },
        Boolean(editingLocation)
      );
      if (
        editingLocation &&
        (editingLocation.active !== false) !== locActive
      ) {
        await onToggleLocation(editingLocation.id, editingLocation.active !== false);
      }
      setShowLocationDialog(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full">
      <AdminSubHeaderBar
        breadcrumbs={[
          {
            label: t("Admin", "الإدارة"),
            onClick: () => setSearchParams({ tab: "dashboard" }),
          },
          { label: t("Locations & countries", "المواقع والدول") },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Header (Figma 1410:28446) */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#061426] tracking-tight">
              {t("Locations & Countries", "المواقع والدول")}
            </h1>
            <p className="text-[13px] text-[#64748b] mt-1">
              {t(
                "One bilingual source of truth for requests, provider coverage, Admin workflows, and matching.",
                "مصدر بيانات ثنائي اللغة للطلبات وتغطية المزودين والمطابقة."
              )}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={openAddCountry}
              className="h-10 px-4 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold shadow-2xs cursor-pointer"
            >
              {t("Add Country", "إضافة دولة")}
            </button>
            <button
              type="button"
              onClick={openAddLocation}
              className="h-10 px-4 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold shadow-2xs cursor-pointer"
            >
              {t("Add Location", "إضافة موقع")}
            </button>
          </div>
        </div>

        {/* 4 KPI Cards (Figma 1410:28446) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              kicker: t("COUNTRIES", "الدول"),
              val: `${activeCountriesCount} ${t("active", "نشط")}`,
              sub: t(
                "Canonical country IDs used throughout the platform.",
                "رموز الدول المعتمدة في جميع أنحاء المنصة."
              ),
            },
            {
              kicker: t("LOCATIONS", "المواقع"),
              val: locations.length,
              sub: t("Shared location records", "سجلات المواقع المشتركة"),
            },
            {
              kicker: t("PORTS", "الموانئ"),
              val: portsCount,
              sub: t("Mode-aware ordering", "ترتيب حسب وسيلة الشحن"),
            },
            {
              kicker: t("AIRPORTS", "المطارات"),
              val: airportsCount,
              sub: t("Arabic + English labels", "تسميات عربية وإنجليزية"),
            },
          ].map((kpi) => (
            <div
              key={kpi.kicker}
              className="rounded-[16px] border border-white shadow-[0_4px_16px_rgba(6,20,38,0.04)] p-5 space-y-2"
              style={GLASS_CARD_STYLE}
            >
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748b]">
                {kpi.kicker}
              </div>
              <div className="text-[24px] font-extrabold text-[#061426] leading-tight">
                {kpi.val}
              </div>
              <div className="text-[11.5px] text-[#64748b]">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-6 border-b border-[#dbe3ef] text-[13px]">
          <button
            type="button"
            onClick={() => setSubTab("locations")}
            className={`pb-2.5 font-bold flex items-center gap-2 cursor-pointer ${
              subTab === "locations"
                ? "text-[#0062e6] border-b-2 border-[#0062e6]"
                : "text-[#475569] hover:text-[#061426]"
            }`}
          >
            <span>{t("Locations", "المواقع")}</span>
            <span className="text-[11.5px] font-extrabold opacity-80">
              {locations.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("countries")}
            className={`pb-2.5 font-bold flex items-center gap-2 cursor-pointer ${
              subTab === "countries"
                ? "text-[#0062e6] border-b-2 border-[#0062e6]"
                : "text-[#475569] hover:text-[#061426]"
            }`}
          >
            <span>{t("Countries", "الدول")}</span>
            <span className="text-[11.5px] font-extrabold opacity-80">
              {countries.length}
            </span>
          </button>
        </div>

        {subTab === "locations" ? (
          <div className="space-y-4">
            {/* Search & Filters */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[240px] max-w-[320px]">
                <IconSearch className="w-4 h-4 text-[#64748b] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t(
                    "Search ID, Arabic, English, country, or code...",
                    "ابحث بالرمز أو الاسم أو الدولة..."
                  )}
                  className="w-full h-[38px] ps-9 pe-3 rounded-[9px] bg-white border border-[#dbe3ef] text-[12.5px]"
                />
              </div>

              <select
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="h-[38px] px-3 rounded-[9px] bg-white border border-[#dbe3ef] text-[12.5px] font-semibold"
              >
                <option value="all">{t("Country", "الدولة")}</option>
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === "ar" ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-[38px] px-3 rounded-[9px] bg-white border border-[#dbe3ef] text-[12.5px] font-semibold"
              >
                <option value="all">{t("Type", "النوع")}</option>
                <option value="port">{t("Port", "ميناء")}</option>
                <option value="airport">{t("Airport", "مطار")}</option>
                <option value="city">{t("City", "مدينة")}</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-[38px] px-3 rounded-[9px] bg-white border border-[#dbe3ef] text-[12.5px] font-semibold"
              >
                <option value="all">{t("Status", "الحالة")}</option>
                <option value="active">{t("Active", "نشط")}</option>
                <option value="inactive">{t("Inactive", "غير نشط")}</option>
              </select>
            </div>

            {/* Locations Table */}
            <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                      <th className="py-3.5 px-6 text-start">ID</th>
                      <th className="py-3.5 px-4 text-start">
                        {t("Location", "الموقع")}
                      </th>
                      <th className="py-3.5 px-4 text-start">
                        {t("Country", "الدولة")}
                      </th>
                      <th className="py-3.5 px-4 text-start">
                        {t("Type", "النوع")}
                      </th>
                      <th className="py-3.5 px-4 text-start">
                        {t("Code", "الرمز")}
                      </th>
                      <th className="py-3.5 px-4 text-start">
                        {t("Status", "الحالة")}
                      </th>
                      <th className="py-3.5 px-6 text-end"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2f7]">
                    {filteredLocations.map((loc) => {
                      const isActive = loc.active !== false;
                      return (
                        <tr key={loc.id} className="hover:bg-[#f8fafc]">
                          <td className="py-3.5 px-6 font-mono font-bold text-[#0062e6]">
                            {loc.id}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-[#061426]">
                              {loc.nameEn}
                            </div>
                            <div className="text-[11px] text-[#64748b]">
                              {loc.nameAr}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-[#334155]">
                            {countryLabel(loc.countryId)}
                          </td>
                          <td className="py-3.5 px-4 capitalize text-[#334155]">
                            {loc.type}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#334155]">
                            {loc.code || "—"}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                                isActive
                                  ? "bg-[#e6f7ee] text-[#15803d]"
                                  : "bg-[#eef2f7] text-[#64748b]"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-[2px] ${
                                  isActive ? "bg-[#16a34a]" : "bg-[#94a3b8]"
                                }`}
                              />
                              {isActive
                                ? t("ACTIVE", "نشط")
                                : t("INACTIVE", "غير نشط")}
                            </span>
                          </td>
                          <td className="py-3.5 px-6 text-end whitespace-nowrap space-x-3 rtl:space-x-reverse">
                            <button
                              type="button"
                              onClick={() => openEditLocation(loc)}
                              className="text-[12px] font-bold text-[#0062e6] hover:underline cursor-pointer"
                            >
                              {t("Edit", "تعديل")}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (isActive) {
                                  setConfirmDeactivateLoc(loc);
                                } else {
                                  void onToggleLocation(loc.id, isActive);
                                }
                              }}
                              className="text-[12px] font-bold text-[#0062e6] hover:underline cursor-pointer"
                            >
                              {isActive
                                ? t("Deactivate", "إيقاف")
                                : t("Activate", "تفعيل")}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-[16px] bg-white/95 border border-white shadow-[0_4px_20px_rgba(6,20,38,0.05)] overflow-hidden">
            <table className="w-full text-start border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-[#e5ecf5] text-[11px] font-bold text-[#64748b] bg-[#f8fafc]/70">
                  <th className="py-3.5 px-6 text-start">ID</th>
                  <th className="py-3.5 px-4 text-start">
                    {t("Country (EN)", "الدولة (إنجليزي)")}
                  </th>
                  <th className="py-3.5 px-4 text-start">
                    {t("Country (AR)", "الدولة (عربي)")}
                  </th>
                  <th className="py-3.5 px-6 text-start">
                    {t("Status", "الحالة")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f7]">
                {countries.map((c) => (
                  <tr key={c.id} className="hover:bg-[#f8fafc]">
                    <td className="py-3.5 px-6 font-mono font-bold text-[#0062e6]">
                      CTRY-{c.id}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#061426]">
                      {c.nameEn}
                    </td>
                    <td className="py-3.5 px-4 text-[#334155]">{c.nameAr}</td>
                    <td className="py-3.5 px-6">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          c.active !== false
                            ? "bg-[#e6f7ee] text-[#15803d]"
                            : "bg-[#f1f5f9] text-[#64748b]"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-[2px] ${
                            c.active !== false ? "bg-[#16a34a]" : "bg-[#94a3b8]"
                          }`}
                        />
                        {c.active !== false
                          ? t("ACTIVE", "نشط")
                          : t("INACTIVE", "غير نشط")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Deactivate Location Confirmation with "where used" impact count */}
      {confirmDeactivateLoc && (() => {
        const needle = (confirmDeactivateLoc.nameEn || "").toLowerCase();
        const code = (confirmDeactivateLoc.code || "").toLowerCase();
        const usageCount = rfqs.filter((r) => {
          if (
            r.originLocationId === confirmDeactivateLoc.id ||
            r.destinationLocationId === confirmDeactivateLoc.id
          ) {
            return true;
          }
          const orig = (r.origin || "").toLowerCase();
          const dest = (r.destination || "").toLowerCase();
          return (
            (needle && (orig.includes(needle) || dest.includes(needle))) ||
            (code &&
              ((r.originCode || "").toLowerCase() === code ||
                (r.destinationCode || "").toLowerCase() === code))
          );
        }).length;
        return (
          <div className="fixed inset-0 z-50 bg-[#061426]/45 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-[440px] rounded-[18px] bg-white shadow-[0_24px_60px_rgba(6,20,38,0.22)] border border-[#e5ecf5] p-6 space-y-4">
              <h2 className="text-[17px] font-extrabold text-[#061426]">
                {t("Deactivate location?", "إيقاف الموقع؟")}
              </h2>
              <p className="text-[13px] text-[#334155]">
                {t(
                  `${confirmDeactivateLoc.nameEn} is referenced by ${usageCount} request(s). Existing records keep it, and new requests will no longer be able to choose it.`,
                  `${confirmDeactivateLoc.nameAr || confirmDeactivateLoc.nameEn} مستخدم في ${usageCount} طلب/طلبات. تحتفظ السجلات السابقة به، ولن يظهر للطلبات الجديدة.`
                )}
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDeactivateLoc(null)}
                  className="h-9 px-4 rounded-[8px] border border-[#cbd5e1] text-[12px] font-bold cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const target = confirmDeactivateLoc;
                    setConfirmDeactivateLoc(null);
                    await onToggleLocation(target.id, true);
                  }}
                  className="h-9 px-4 rounded-[8px] bg-[#b42318] hover:bg-[#912018] text-white text-[12px] font-bold cursor-pointer"
                >
                  {t("Deactivate", "إيقاف")}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Figma Location Dialog (1410:28581) */}
      {showLocationDialog && (
        <div className="fixed inset-0 z-50 bg-[#061426]/45 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitLocation}
            className="w-full max-w-[580px] rounded-[18px] bg-white shadow-[0_24px_60px_rgba(6,20,38,0.22)] border border-[#e5ecf5] p-6 space-y-5"
          >
            <div>
              <h2 className="text-[18px] font-extrabold text-[#061426]">
                {editingLocation
                  ? t("Edit location", "تعديل الموقع")
                  : t("Add location", "إضافة موقع")}
              </h2>
              <p className="text-[12px] text-[#64748b] mt-0.5">
                {t(
                  "Changes apply everywhere this location is used: requests, coverage and matching.",
                  "تُطبق التغييرات في كل مكان يُستخدم فيه هذا الموقع: الطلبات والتغطية والمطابقة."
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[12.5px]">
              <div>
                <label className="font-bold text-[#061426]">
                  {t("English name", "الاسم بالإنجليزية")}{" "}
                  <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={locEn}
                  onChange={(e) => setLocEn(e.target.value)}
                  placeholder="Damietta Port"
                  className="w-full h-10 px-3 mt-1.5 rounded-[8px] border border-[#cbd5e1] text-[#061426] font-medium focus:outline-none focus:ring-2 focus:ring-[#0062e6]"
                />
              </div>

              <div>
                <label className="font-bold text-[#061426]">
                  {t("Arabic name", "الاسم بالعربية")}{" "}
                  <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  type="text"
                  required
                  dir="rtl"
                  value={locAr}
                  onChange={(e) => setLocAr(e.target.value)}
                  placeholder="ميناء دمياط"
                  className="w-full h-10 px-3 mt-1.5 rounded-[8px] border border-[#cbd5e1] text-[#061426] font-medium focus:outline-none focus:ring-2 focus:ring-[#0062e6]"
                />
              </div>

              <div>
                <label className="font-bold text-[#061426]">
                  {t("Country", "الدولة")}{" "}
                  <span className="text-[#dc2626]">*</span>
                </label>
                <select
                  value={locCountryId}
                  onChange={(e) => setLocCountryId(e.target.value)}
                  className="w-full h-10 px-3 mt-1.5 rounded-[8px] border border-[#cbd5e1] bg-white text-[#061426] font-medium"
                >
                  {countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === "ar" ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-[#061426]">
                  {t("Type", "النوع")}{" "}
                  <span className="text-[#dc2626]">*</span>
                </label>
                <select
                  value={locType}
                  onChange={(e) =>
                    setLocType(e.target.value as "port" | "airport" | "city")
                  }
                  className="w-full h-10 px-3 mt-1.5 rounded-[8px] border border-[#cbd5e1] bg-white text-[#061426] font-medium"
                >
                  <option value="port">{t("Port", "ميناء")}</option>
                  <option value="airport">{t("Airport", "مطار")}</option>
                  <option value="city">{t("City", "مدينة")}</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-[#061426]">
                  {t("Code", "الرمز")}
                </label>
                <input
                  type="text"
                  value={locCode}
                  onChange={(e) => setLocCode(e.target.value.toUpperCase())}
                  placeholder="EGDAM"
                  className="w-full h-10 px-3 mt-1.5 rounded-[8px] border border-[#cbd5e1] text-[#061426] font-mono uppercase"
                />
                <p className="text-[11px] text-[#64748b] mt-1">
                  {t("UN/LOCODE or IATA code", "رمز UN/LOCODE أو IATA")}
                </p>
              </div>

              <div>
                <label className="font-bold text-[#061426]">
                  {t("Stable ID", "المعرّف الثابت")}
                </label>
                <input
                  type="text"
                  readOnly
                  value={computedLocationId}
                  className="w-full h-10 px-3 mt-1.5 rounded-[8px] border border-[#cbd5e1] bg-[#f1f5f9] text-[#475569] font-mono"
                />
                <p className="text-[11px] text-[#64748b] mt-1">
                  {t("IDs never change.", "المعرفات لا تتغير أبداً.")}
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-[12.5px] font-medium text-[#061426] cursor-pointer">
              <input
                type="checkbox"
                checked={locActive}
                onChange={(e) => setLocActive(e.target.checked)}
                className="w-4 h-4 rounded border-[#cbd5e1] accent-[#0062e6]"
              />
              <span>
                {t(
                  "Active · available in requests and coverage",
                  "نشط · متاح في الطلبات والتغطية"
                )}
              </span>
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowLocationDialog(false)}
                className="h-10 px-5 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {saving
                  ? t("Saving...", "جاري الحفظ...")
                  : t("Save location", "حفظ الموقع")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Figma Country Dialog (1410:28684) */}
      {showCountryDialog && (
        <div className="fixed inset-0 z-50 bg-[#061426]/45 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitCountry}
            className="w-full max-w-[540px] rounded-[18px] bg-white shadow-[0_24px_60px_rgba(6,20,38,0.22)] border border-[#e5ecf5] p-6 space-y-5"
          >
            <div>
              <h2 className="text-[18px] font-extrabold text-[#061426]">
                {t("Add country", "إضافة دولة")}
              </h2>
              <p className="text-[12px] text-[#64748b] mt-0.5">
                {t(
                  "Countries use canonical IDs across the platform.",
                  "تستخدم الدول معرفات موحدة في جميع أنحاء المنصة."
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[12.5px]">
              <div>
                <label className="font-bold text-[#061426]">
                  {t("English name", "الاسم بالإنجليزية")}{" "}
                  <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={countryEn}
                  onChange={(e) => setCountryEn(e.target.value)}
                  placeholder="Jordan"
                  className="w-full h-10 px-3 mt-1.5 rounded-[8px] border border-[#cbd5e1] text-[#061426] font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-[#061426]">
                  {t("Arabic name", "الاسم بالعربية")}{" "}
                  <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  type="text"
                  required
                  dir="rtl"
                  value={countryAr}
                  onChange={(e) => setCountryAr(e.target.value)}
                  placeholder="الأردن"
                  className="w-full h-10 px-3 mt-1.5 rounded-[8px] border border-[#cbd5e1] text-[#061426] font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-[#061426]">
                  {t("ISO code", "رمز ISO")}{" "}
                  <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={2}
                  value={countryIso}
                  onChange={(e) => setCountryIso(e.target.value.toUpperCase())}
                  placeholder="JO"
                  className="w-full h-10 px-3 mt-1.5 rounded-[8px] border border-[#cbd5e1] text-[#061426] font-mono uppercase"
                />
              </div>

              <div>
                <label className="font-bold text-[#061426]">
                  {t("Country ID", "معرف الدولة")}
                </label>
                <input
                  type="text"
                  readOnly
                  value={`CTRY-${countryIso.trim().toUpperCase() || "XX"}`}
                  className="w-full h-10 px-3 mt-1.5 rounded-[8px] border border-[#cbd5e1] bg-[#f1f5f9] text-[#475569] font-mono"
                />
                <p className="text-[11px] text-[#64748b] mt-1">
                  {t("Generated on save.", "يتم توليده عند الحفظ.")}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowCountryDialog(false)}
                className="h-10 px-5 rounded-[8px] bg-[#0062e6] hover:bg-[#0052c2] text-white text-[13px] font-bold cursor-pointer"
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-10 px-5 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold cursor-pointer"
              >
                {saving
                  ? t("Adding...", "جاري الإضافة...")
                  : t("Add country", "إضافة دولة")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
