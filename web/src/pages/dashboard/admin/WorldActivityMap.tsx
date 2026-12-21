/**
 * @file src/pages/dashboard/admin/WorldActivityMap.tsx
 * @description Interactive Equal Earth World Activity map for Admin Analytics
 *              (Figma nodes 1410:21601 EN, 1410:21929 AR, 1410:21750 / 1410:22078 Empty).
 *              Uses exact Natural Earth 1:110m country paths, dynamic choropleth shading,
 *              0.0px-error Equal Earth port coordinates, clickable curved trade lanes,
 *              and bilingual country tooltips without mirroring geography in RTL.
 */

import React, { useEffect, useMemo, useState } from "react";
import { RfqRecord } from "../../../types/domain";
import { useLanguage } from "../../../contexts/LanguageContext";
import { providerAnalyticsAsset } from "../provider/providerRfqAssets";
import { WORLD_MAP_COUNTRIES } from "./worldMapData";
import {
  MAP_VIEWBOX,
  ResolvedGeoEndpoint,
  getChoroplethFill,
  getCountryDisplayName,
  resolveRfqEndpoint,
} from "./worldMapGeo";

export type AnalyticsPeriodFilter = "all" | "year" | "month";

interface WorldActivityMapProps {
  periodRfqs: RfqRecord[];
  period: AnalyticsPeriodFilter;
  isLiveData: boolean;
}

const WORLD_CARD_GLASS_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(152.7deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 50%), linear-gradient(90deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.66) 100%)",
};

interface ComputedTradeLane {
  key: string;
  origin: ResolvedGeoEndpoint;
  dest: ResolvedGeoEndpoint;
  count: number;
  labelEn: string;
  labelAr: string;
  shortLaneEn: string;
  shortLaneAr: string;
}

interface CountryAggregate {
  iso2: string;
  rfqCount: number;
  activeShipments: number;
  topLaneEn: string;
  topLaneAr: string;
  laneCounts: Map<string, { count: number; en: string; ar: string }>;
}

interface PlottedNode extends ResolvedGeoEndpoint {
  renderDx: number;
  renderDy: number;
  renderAnchor: "start" | "middle" | "end";
}

function stripPortPrefixEn(label: string): string {
  return label.replace(/^Port of\s+/i, "").replace(/\s+Port$/i, "").trim() || label;
}

function stripPortPrefixAr(label: string): string {
  return label.replace(/^ميناء\s+/, "").trim() || label;
}

function buildCurvedLanePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const arcLift = Math.min(52, Math.max(14, dist * 0.14));
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2 - arcLift;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(
    1
  )} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function WorldActivityMap({
  periodRfqs,
  period,
  isLiveData,
}: WorldActivityMapProps) {
  const { lang, isArabic, t } = useLanguage();

  // Compute live country aggregates, trade lanes, and deduplicated plotted nodes
  const { countryStatsMap, tradeLanes, plottedLanes, activeNodes } = useMemo(() => {
    const stats = new Map<string, CountryAggregate>();
    const lanesMap = new Map<string, ComputedTradeLane>();

    const ensureCountry = (iso2: string): CountryAggregate => {
      let existing = stats.get(iso2);
      if (!existing) {
        existing = {
          iso2,
          rfqCount: 0,
          activeShipments: 0,
          topLaneEn: "",
          topLaneAr: "",
          laneCounts: new Map(),
        };
        stats.set(iso2, existing);
      }
      return existing;
    };

    for (const r of periodRfqs) {
      const origin = resolveRfqEndpoint(
        r.origin,
        r.originCode,
        r.originLocationId
      );
      const dest = resolveRfqEndpoint(
        r.destination,
        r.destinationCode,
        r.destinationLocationId
      );

      const isActive = r.stage === "in_progress" || r.status === "in_progress";

      const touched = new Set<string>();
      if (origin?.iso2) touched.add(origin.iso2);
      if (dest?.iso2) touched.add(dest.iso2);

      const labelEn =
        origin && dest ? `${origin.nameEn} to ${dest.nameEn}` : "";
      const labelAr =
        origin && dest ? `من ${origin.nameAr} إلى ${dest.nameAr}` : "";
      const shortLaneEn =
        origin && dest
          ? `${stripPortPrefixEn(origin.nameEn)} to ${stripPortPrefixEn(
              dest.nameEn
            )}`
          : "";
      const shortLaneAr =
        origin && dest
          ? `من ${stripPortPrefixAr(origin.nameAr)} إلى ${stripPortPrefixAr(
              dest.nameAr
            )}`
          : "";

      const laneKey = origin && dest ? `${origin.id}__${dest.id}` : "";

      for (const iso of touched) {
        const agg = ensureCountry(iso);
        agg.rfqCount += 1;
        if (isActive) agg.activeShipments += 1;
        if (laneKey) {
          const lc = agg.laneCounts.get(laneKey) || {
            count: 0,
            en: shortLaneEn,
            ar: shortLaneAr,
          };
          lc.count += 1;
          agg.laneCounts.set(laneKey, lc);
        }
      }

      if (origin && dest && laneKey) {
        const existingLane = lanesMap.get(laneKey);
        if (existingLane) {
          existingLane.count += 1;
        } else {
          lanesMap.set(laneKey, {
            key: laneKey,
            origin,
            dest,
            count: 1,
            labelEn,
            labelAr,
            shortLaneEn,
            shortLaneAr,
          });
        }
      }
    }

    // Finalize top lane string per country
    for (const agg of stats.values()) {
      let bestCount = -1;
      for (const lc of agg.laneCounts.values()) {
        if (lc.count > bestCount) {
          bestCount = lc.count;
          agg.topLaneEn = lc.en;
          agg.topLaneAr = lc.ar;
        }
      }
    }

    const sortedLanes = Array.from(lanesMap.values()).sort(
      (a, b) => b.count - a.count
    );
    const plotted = sortedLanes.slice(0, 12);

    // Collect unique plotted nodes and apply mild collision avoidance for non-preset nodes
    const nodeMap = new Map<string, PlottedNode>();
    for (const lane of plotted) {
      for (const ep of [lane.origin, lane.dest]) {
        if (!nodeMap.has(ep.id)) {
          nodeMap.set(ep.id, {
            ...ep,
            renderDx: ep.labelDx,
            renderDy: ep.labelDy,
            renderAnchor: ep.labelAlign,
          });
        }
      }
    }

    const nodes = Array.from(nodeMap.values());
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i].isPresetAnchor) continue;
      for (let j = 0; j < i; j++) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        if (Math.hypot(dx, dy) < 18) {
          nodes[i].renderDy = nodes[j].renderDy >= 0 ? -12 : 16;
          nodes[i].renderAnchor = nodes[j].renderAnchor === "end" ? "start" : "end";
          nodes[i].renderDx = nodes[i].renderAnchor === "end" ? -10 : 10;
        }
      }
    }

    return {
      countryStatsMap: stats,
      tradeLanes: sortedLanes,
      plottedLanes: plotted,
      activeNodes: nodes,
    };
  }, [periodRfqs]);

  const defaultCountryIso = useMemo(() => {
    if (tradeLanes[0]?.origin.iso2) return tradeLanes[0].origin.iso2;
    let bestIso = "";
    let bestCount = -1;
    for (const agg of countryStatsMap.values()) {
      if (agg.rfqCount > bestCount) {
        bestCount = agg.rfqCount;
        bestIso = agg.iso2;
      }
    }
    return bestIso;
  }, [tradeLanes, countryStatsMap]);

  const [selectedLaneKey, setSelectedLaneKey] = useState<string | null>(null);
  const [selectedCountryIso, setSelectedCountryIso] = useState<string | null>(null);
  const [hoveredCountryIso, setHoveredCountryIso] = useState<string | null>(null);

  useEffect(() => {
    if (tradeLanes.length === 0) {
      setSelectedLaneKey(null);
      return;
    }
    if (!selectedLaneKey || !tradeLanes.some((l) => l.key === selectedLaneKey)) {
      setSelectedLaneKey(tradeLanes[0].key);
    }
  }, [tradeLanes, selectedLaneKey]);

  useEffect(() => {
    if (!selectedCountryIso || !countryStatsMap.has(selectedCountryIso)) {
      setSelectedCountryIso(defaultCountryIso || null);
    }
  }, [defaultCountryIso, selectedCountryIso, countryStatsMap]);

  const activeTooltipIso =
    hoveredCountryIso || selectedCountryIso || defaultCountryIso || "";

  const activeTooltipStats = activeTooltipIso
    ? countryStatsMap.get(activeTooltipIso)
    : undefined;

  const topSixLanes = tradeLanes.slice(0, 6);
  const maxLaneCount = Math.max(1, ...topSixLanes.map((l) => l.count));

  const periodLabel =
    period === "all"
      ? t("All Time", "كل الوقت")
      : period === "year"
      ? t("Year", "السنة")
      : t("Month", "الشهر");

  // Order non-selected lanes beneath the selected lane for clean stroke stacking
  const orderedPlottedLanes = useMemo(() => {
    const rest = plottedLanes.filter((l) => l.key !== selectedLaneKey);
    const active = plottedLanes.filter((l) => l.key === selectedLaneKey);
    return [...rest, ...active];
  }, [plottedLanes, selectedLaneKey]);

  return (
    <section
      className="backdrop-blur-[10px] border border-[#fffffff2] rounded-[14px] shadow-[2px_8px_22px_0px_#0a1f3d14] p-5 sm:p-6 flex flex-col gap-3 w-full"
      style={WORLD_CARD_GLASS_STYLE}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 w-full">
        <h2 className="text-[16px] font-bold leading-[24px] text-[#061426]">
          {t("World activity", "النشاط العالمي")}
        </h2>
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e8edf4] text-[#46566a] text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase shrink-0">
          <span className="w-[6px] h-[6px] bg-[#46566a] shrink-0" />
          {isLiveData ? t("Live data", "بيانات حية") : t("Demo data", "بيانات تجريبية")}
        </span>
      </div>

      <p className="text-[13px] font-medium leading-[18px] text-[#182436]">
        {t(
          "RFQs by origin and destination country, in-progress shipments and trade lanes.",
          "طلبات الأسعار حسب دولة المنشأ والوصول، والشحنات الجارية والخطوط التجارية."
        )}
      </p>

      {periodRfqs.length === 0 ? (
        /* Exact Figma Empty State (1410:21750 / 1410:22078) */
        <div className="flex flex-col items-center gap-3 px-6 py-10 w-full">
          <div className="w-12 h-12 rounded-[8px] bg-[#eef6ff] flex items-center justify-center shrink-0">
            <img
              src={providerAnalyticsAsset("empty-icon.svg")}
              alt=""
              className="w-6 h-6"
            />
          </div>
          <p className="text-[16px] font-bold leading-[24px] text-[#061426] text-center">
            {t("No requests in this period", "لا توجد طلبات في هذه الفترة")}
          </p>
          <p className="text-[13px] font-medium leading-[18px] text-[#182436] text-center">
            {t(
              "Choose a longer period to see where requests come from.",
              "اختر فترة أطول لمعرفة مصادر الطلبات."
            )}
          </p>
        </div>
      ) : (
        /* Map Body: in RTL flex automatically puts Map on right, Legend+Lanes on left */
        <div className="flex flex-col lg:flex-row gap-6 items-start w-full pt-1">
          {/* Map Canvas — ALWAYS dir="ltr" so geography is NEVER mirrored in RTL */}
          <div
            dir="ltr"
            className="flex-1 min-w-0 w-full lg:max-w-[880px] aspect-[880/420] bg-[#f2f5fa80] rounded-[8px] overflow-hidden relative"
          >
            <svg
              viewBox={MAP_VIEWBOX}
              className="w-full h-full block select-none"
              role="img"
              aria-label={t("World activity map", "خريطة النشاط العالمي")}
              onMouseLeave={() => setHoveredCountryIso(null)}
            >
              {/* Exact Natural Earth 1:110m Equal Earth country polygons */}
              <g>
                {WORLD_MAP_COUNTRIES.map((country, idx) => {
                  const stat = countryStatsMap.get(country.iso2);
                  const count = stat?.rfqCount ?? 0;
                  const isHighlighted =
                    country.iso2 === hoveredCountryIso ||
                    (country.iso2 === selectedCountryIso && count > 0);
                  return (
                    <path
                      key={`${country.name}-${idx}`}
                      d={country.d}
                      fill={getChoroplethFill(count)}
                      stroke={isHighlighted ? "#1f7fd1" : "#ffffff"}
                      strokeWidth={isHighlighted ? 1.8 : 1.2}
                      strokeLinejoin="round"
                      className="transition-colors duration-150 cursor-pointer"
                      onMouseEnter={() => {
                        if (count > 0) setHoveredCountryIso(country.iso2);
                      }}
                      onClick={() => {
                        setSelectedCountryIso(country.iso2);
                        const matchingLane = tradeLanes.find(
                          (l) =>
                            l.origin.iso2 === country.iso2 ||
                            l.dest.iso2 === country.iso2
                        );
                        if (matchingLane) setSelectedLaneKey(matchingLane.key);
                      }}
                    >
                      <title>
                        {`${getCountryDisplayName(country.iso2, lang)}: ${count}`}
                      </title>
                    </path>
                  );
                })}
              </g>

              {/* Curved Trade Lanes */}
              <g>
                {orderedPlottedLanes.map((lane) => {
                  const isSelected = lane.key === selectedLaneKey;
                  const d = buildCurvedLanePath(
                    lane.origin.x,
                    lane.origin.y,
                    lane.dest.x,
                    lane.dest.y
                  );
                  return (
                    <g
                      key={lane.key}
                      className="cursor-pointer"
                      onClick={() => {
                        setSelectedLaneKey(lane.key);
                        setSelectedCountryIso(lane.origin.iso2);
                      }}
                    >
                      {/* Invisible wide hit target for easy click */}
                      <path
                        d={d}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={12}
                      />
                      <path
                        d={d}
                        fill="none"
                        stroke={isSelected ? "#1f7fd1" : "#94aac8"}
                        strokeWidth={isSelected ? 2.6 : 1.4}
                        strokeOpacity={isSelected ? 0.95 : 0.72}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}
              </g>

              {/* Active Port / City / Airport Markers */}
              <g>
                {activeNodes.map((node) => {
                  const isConnectedToSelected =
                    selectedLaneKey &&
                    plottedLanes.some(
                      (l) =>
                        l.key === selectedLaneKey &&
                        (l.origin.id === node.id || l.dest.id === node.id)
                    );
                  const isCountryActive = node.iso2 === activeTooltipIso;
                  return (
                    <g
                      key={node.id}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredCountryIso(node.iso2)}
                      onClick={() => {
                        setSelectedCountryIso(node.iso2);
                        const matchingLane = tradeLanes.find(
                          (l) =>
                            l.origin.id === node.id || l.dest.id === node.id
                        );
                        if (matchingLane) setSelectedLaneKey(matchingLane.key);
                      }}
                    >
                      {(isConnectedToSelected || isCountryActive) && (
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={8.5}
                          fill="#3f9beb"
                          fillOpacity={0.22}
                        />
                      )}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={4.2}
                        fill="#061426"
                        stroke="#ffffff"
                        strokeWidth={1.6}
                      />
                      <text
                        x={node.x + node.renderDx}
                        y={node.y + node.renderDy}
                        textAnchor={node.renderAnchor}
                        fontSize={12}
                        fontWeight={600}
                        fill="#061426"
                        stroke="#f8fafc"
                        strokeWidth={3.2}
                        strokeLinejoin="round"
                        paintOrder="stroke"
                        style={{
                          fontFamily: isArabic
                            ? "'Cairo', sans-serif"
                            : "'Plus Jakarta Sans', sans-serif",
                        }}
                      >
                        {isArabic ? node.nameAr : node.nameEn}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Floating Country Tooltip (Figma 1410:21631 EN / 1410:22000 AR) */}
            {activeTooltipIso && (
              <div
                dir={isArabic ? "rtl" : "ltr"}
                className="hidden sm:flex absolute top-2 right-4 w-[240px] bg-white border border-[#d0d9e6] rounded-[14px] p-3 shadow-[0_8px_24px_rgba(6,21,41,0.14)] flex-col gap-2 pointer-events-none"
              >
                <p className="text-[14px] font-bold leading-[22px] text-[#061426]">
                  {getCountryDisplayName(activeTooltipIso, lang)}
                </p>
                <div className="flex items-center justify-between gap-3 w-full">
                  <span className="text-[12px] font-semibold leading-[16px] text-[#182436]">
                    {t("RFQs", "طلبات الأسعار")}
                  </span>
                  <span className="font-mono text-[14px] font-medium leading-[20px] text-[#061426]">
                    {activeTooltipStats?.rfqCount ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 w-full">
                  <span className="text-[12px] font-semibold leading-[16px] text-[#182436]">
                    {t("Active shipments", "شحنات جارية")}
                  </span>
                  <span className="font-mono text-[14px] font-medium leading-[20px] text-[#061426]">
                    {activeTooltipStats?.activeShipments ?? 0}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 w-full">
                  <span className="text-[12px] font-semibold leading-[16px] text-[#182436]">
                    {t("Top lane", "الخط الأكثر نشاطًا")}
                  </span>
                  <span className="text-[13px] font-medium leading-[18px] text-[#061426] break-words">
                    {activeTooltipStats
                      ? isArabic
                        ? activeTooltipStats.topLaneAr || "—"
                        : activeTooltipStats.topLaneEn || "—"
                      : "—"}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Map Side Column (Legend + Top trade lanes) */}
          <div className="w-full lg:w-[424px] shrink-0 flex flex-col gap-6">
            {/* Map Legend Card (Figma 1410:21633 EN / 1410:21938 AR) */}
            <div className="bg-white border border-[#d0d9e6] rounded-[14px] p-4 flex flex-col gap-3 w-full">
              <div className="flex flex-col">
                <p className="text-[14px] font-bold leading-[22px] text-[#061426]">
                  {t("RFQs by country", "طلبات الأسعار حسب الدولة")}
                </p>
                <p className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                  {periodLabel}
                </p>
              </div>

              {/* 5-step Sequential Choropleth Scale (naturally mirrors in RTL!) */}
              <div className="flex items-center gap-1 w-full">
                {[
                  { label: "0", bg: "bg-[#e8edf4] border border-[#d0d9e6]" },
                  { label: "1–5", bg: "bg-[#eef6ff]" },
                  { label: "6–15", bg: "bg-[#dceeff]" },
                  { label: "16–30", bg: "bg-[#3f9beb]" },
                  { label: "31+", bg: "bg-[#1f7fd1]" },
                ].map((step) => (
                  <div
                    key={step.label}
                    className="flex-1 flex flex-col items-center gap-1 min-w-0"
                  >
                    <div className={`h-[12px] w-full rounded-full ${step.bg}`} />
                    <span className="text-[12px] font-semibold leading-[16px] text-[#182436] whitespace-nowrap">
                      {step.label}
                    </span>
                  </div>
                ))}
              </div>

              {/* Lane & Node Keys using exact Figma assets */}
              <div className="flex flex-col gap-2 pt-0.5">
                <div className="flex items-center gap-2">
                  <img
                    src={providerAnalyticsAsset("legend-lane.svg")}
                    alt=""
                    className="w-6 shrink-0"
                  />
                  <span className="text-[12px] font-semibold leading-[16px] text-[#182436]">
                    {t("Trade lane", "خط تجاري")}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <img
                    src={providerAnalyticsAsset("legend-lane-selected.svg")}
                    alt=""
                    className="w-6 shrink-0"
                  />
                  <span className="text-[12px] font-semibold leading-[16px] text-[#182436]">
                    {t("Selected lane", "الخط المحدد")}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <img
                    src={providerAnalyticsAsset("legend-port-mark.svg")}
                    alt=""
                    className="w-6 h-3 shrink-0"
                  />
                  <span className="text-[12px] font-semibold leading-[16px] text-[#182436]">
                    {t("Port or airport", "ميناء أو مطار")}
                  </span>
                </div>
              </div>

              {/* Future-data-ready row */}
              <div className="flex flex-col items-start gap-1 pt-0.5">
                <p className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                  {t("Live shipment positions", "مواقع الشحنات المباشرة")}
                </p>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e8edf4] text-[#46566a] text-[11px] font-bold leading-[16px] tracking-[0.08em] uppercase">
                  <span className="w-[6px] h-[6px] bg-[#46566a] shrink-0" />
                  {t("Future-data-ready", "عند توفر البيانات")}
                </span>
              </div>
            </div>

            {/* Top Trade Lanes */}
            <div className="flex flex-col gap-3 w-full">
              <p className="text-[14px] font-bold leading-[22px] text-[#061426]">
                {t("Top trade lanes", "أكثر الخطوط التجارية نشاطًا")}
              </p>

              {topSixLanes.length === 0 ? (
                <p className="text-[13px] font-medium text-[#4e5e75]">
                  {t(
                    "No resolved routes in this period.",
                    "لا توجد مسارات محددة في هذه الفترة."
                  )}
                </p>
              ) : (
                <div className="flex flex-col gap-3 w-full">
                  {topSixLanes.map((lane) => {
                    const isSelected = lane.key === selectedLaneKey;
                    const widthPct = Math.max(
                      12,
                      Math.round((lane.count / maxLaneCount) * 100)
                    );
                    return (
                      <button
                        key={lane.key}
                        type="button"
                        onClick={() => {
                          setSelectedLaneKey(lane.key);
                          setSelectedCountryIso(lane.origin.iso2);
                        }}
                        className="flex flex-col gap-1 w-full text-start cursor-pointer group"
                      >
                        <div className="flex items-center justify-between gap-3 w-full">
                          <span
                            className={`text-[13px] font-medium leading-[18px] truncate transition-colors ${
                              isSelected
                                ? "text-[#0050c4]"
                                : "text-[#061426] group-hover:text-[#0050c4]"
                            }`}
                          >
                            {isArabic ? lane.labelAr : lane.labelEn}
                          </span>
                          <span className="text-[14px] font-bold leading-[22px] text-[#061426] shrink-0">
                            {lane.count}
                          </span>
                        </div>
                        <div className="h-[6px] w-full rounded-full bg-[#f2f5fa80] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-200 ${
                              isSelected ? "bg-[#1f7fd1]" : "bg-[#94aac8]"
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="text-[12px] font-semibold leading-[16px] text-[#4e5e75]">
                {isLiveData
                  ? t(
                      "Live counts and lanes computed from stored shipment requests.",
                      "أعداد وخطوط تجارية مباشرة محسوبة من طلبات الشحن المسجلة."
                    )
                  : t(
                      "Illustrative counts and lanes for review, not live data.",
                      "أعداد وخطوط تجارية توضيحية للمراجعة، وليست بيانات مباشرة."
                    )}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
