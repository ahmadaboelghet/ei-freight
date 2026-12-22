/**
 * @file src/pages/dashboard/provider/composer/ProviderRfqBreadcrumbBar.tsx
 * @description `#0c2340` Breadcrumb bar with live jump-search across matched RFQs.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../../../../contexts/LanguageContext";
import { providerRfqAsset } from "../providerRfqAssets";
import type { ProviderMatchedRfq } from "../types";

interface ProviderRfqBreadcrumbBarProps {
  rfq: ProviderMatchedRfq;
  allRfqs: ProviderMatchedRfq[];
  onBack: () => void;
  onSelectRfq: (rfq: ProviderMatchedRfq) => void;
}

export function ProviderRfqBreadcrumbBar({
  rfq,
  allRfqs,
  onBack,
  onSelectRfq,
}: ProviderRfqBreadcrumbBarProps) {
  const { t, isArabic } = useLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allRfqs.slice(0, 6);
    return allRfqs
      .filter(
        (r) =>
          r.id.toLowerCase().includes(q) ||
          r.route.toLowerCase().includes(q) ||
          r.origin.toLowerCase().includes(q) ||
          r.destination.toLowerCase().includes(q) ||
          r.cargo.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [allRfqs, searchQuery]);

  return (
    <div className="w-full bg-[#0c2340] border-b border-white/10">
      <div className="max-w-[1440px] mx-auto min-h-[40px] px-4 sm:px-[32px] py-1.5 flex flex-wrap items-center gap-[8px]">
        <button
          type="button"
          onClick={onBack}
          className="text-[13px] font-medium leading-[18px] text-[#94aac8] hover:text-white transition-colors cursor-pointer"
        >
          {t("Matched RFQs", "الطلبات المطابقة")}
        </button>

        <img
          src={providerRfqAsset("icon-breadcrumb-sep.svg")}
          alt=""
          width={12}
          height={12}
          className={`w-[12px] h-[12px] shrink-0 ${isArabic ? "rotate-180" : ""}`}
        />

        <span className="text-[13px] font-semibold leading-[18px] text-white">
          {rfq.id}
        </span>

        <div className="flex-1 min-w-[12px]" />

        <div className="relative w-full sm:w-[320px] lg:w-[360px]" ref={searchRef}>
          <div className="h-[32px] bg-white/12 border border-white/30 focus-within:border-[#3f9beb] rounded-[8px] px-[12px] flex items-center gap-[8px] transition-colors">
            <img
              src={providerRfqAsset("icon-search.svg")}
              alt=""
              width={18}
              height={18}
              className="w-[18px] h-[18px] shrink-0 opacity-90"
            />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder={t(
                "Search by RFQ, route, or cargo…",
                "ابحث برقم الطلب أو المسار أو البضاعة…"
              )}
              className="w-full bg-transparent text-[13px] font-medium text-white placeholder:text-[#dce6f3]/85 focus:outline-none"
            />
          </div>

          {searchFocused && searchMatches.length > 0 && (
            <div className="absolute end-0 mt-1.5 w-full rounded-[12px] bg-white border border-[#d0d9e6] shadow-[0_16px_38px_rgba(6,21,41,0.22)] overflow-hidden z-40">
              <div className="px-3 py-1.5 bg-[#f2f5fa] text-[11px] font-bold uppercase tracking-wider text-[#4e5e75]">
                {t("Switch matched RFQ", "انتقال سريع لطلب مطابق")}
              </div>
              <div className="divide-y divide-[#eef2f7] max-h-[240px] overflow-y-auto">
                {searchMatches.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectRfq(item);
                      setSearchQuery("");
                      setSearchFocused(false);
                    }}
                    className={`w-full text-start px-3 py-2.5 hover:bg-[#eef6ff] transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      item.id === rfq.id ? "bg-[#f4f8ff]" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-[#061426] truncate">
                        {item.id} · {item.cargo}
                      </p>
                      <p className="text-[11.5px] font-medium text-[#4e5e75] truncate">
                        {item.origin} → {item.destination}
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-[#0050c4] bg-[#e8f1ff] px-2 py-0.5 rounded-full shrink-0">
                      {item.mode.toUpperCase()}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
