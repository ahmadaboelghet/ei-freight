import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MasterCountry, MasterLocation } from "../../../services/rfqService";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { IconSearch } from "../../../components/ui/Icons";

interface AdminLocationsTabProps {
  countries: MasterCountry[];
  locations: MasterLocation[];
  onAddCountry: () => void;
  onAddLocation: () => void;
  onEditLocation: (loc: MasterLocation) => void;
  onToggleLocation: (id: string, currentActive: boolean) => Promise<void>;
}

const GLASS_CARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(156deg, rgba(255, 255, 255, 0.76) 0%, rgba(255, 255, 255, 0.45) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.84) 0%, rgba(255, 255, 255, 0.84) 100%)",
};

export function AdminLocationsTab({
  countries,
  locations,
  onAddCountry,
  onAddLocation,
  onEditLocation,
  onToggleLocation,
}: AdminLocationsTabProps) {
  const [, setSearchParams] = useSearchParams();
  const { lang, t } = useLanguage();
  const [subTab, setSubTab] = useState<"locations" | "countries">("locations");
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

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

  const countryLabel = (countryId: string) => {
    const c = countries.find((x) => x.id === countryId);
    return c ? (lang === "ar" ? c.nameAr : c.nameEn) : countryId || "—";
  };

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
  }, [locations, search, countryFilter, typeFilter, statusFilter, countries, lang]);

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
              onClick={onAddCountry}
              className="h-10 px-4 rounded-[8px] bg-[#f3a126] hover:bg-[#df9018] text-[#061426] text-[13px] font-bold shadow-2xs cursor-pointer"
            >
              {t("Add Country", "إضافة دولة")}
            </button>
            <button
              type="button"
              onClick={onAddLocation}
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
                              onClick={() => onEditLocation(loc)}
                              className="text-[12px] font-bold text-[#0062e6] hover:underline cursor-pointer"
                            >
                              {t("Edit", "تعديل")}
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleLocation(loc.id, isActive)}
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
                      {c.id}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#061426]">
                      {c.nameEn}
                    </td>
                    <td className="py-3.5 px-4 text-[#334155]">{c.nameAr}</td>
                    <td className="py-3.5 px-6">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#e6f7ee] text-[#15803d]">
                        <span className="w-1.5 h-1.5 rounded-[2px] bg-[#16a34a]" />
                        {t("ACTIVE", "نشط")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
