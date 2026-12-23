/**
 * @file src/components/ui/PaginationBar.tsx
 * @description Reusable bilingual (EN LTR / AR RTL) pagination footer bar with
 *              optional page-size selector and Firestore "Load more" trigger.
 */

import React from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { getVisiblePageNumbers } from "../../utils/pagination";

export interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  startIndex: number;
  endIndex: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  itemLabelEn?: string;
  itemLabelAr?: string;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  className?: string;
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  startIndex,
  endIndex,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  itemLabelEn = "items",
  itemLabelAr = "عنصر",
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  className = "",
}: PaginationBarProps) {
  const { isArabic, t } = useLanguage();

  if (totalItems === 0 && !hasMore) {
    return null;
  }

  if (totalPages <= 1 && !hasMore && !onPageSizeChange) {
    return null;
  }

  const pageNumbers = getVisiblePageNumbers(page, totalPages, 7);

  return (
    <nav
      aria-label={t("Pagination", "التنقل بين الصفحات")}
      className={`flex flex-wrap items-center justify-between gap-3 pt-3 text-[12px] text-[#4e5e75] ${className}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium">
          {totalItems === 0
            ? t(`Showing 0 ${itemLabelEn}`, `عرض 0 ${itemLabelAr}`)
            : t(
                `Showing ${startIndex}–${endIndex} of ${totalItems} ${itemLabelEn}`,
                `عرض ${startIndex}–${endIndex} من ${totalItems} ${itemLabelAr}`
              )}
        </span>

        {onPageSizeChange && pageSizeOptions.length > 0 && (
          <label className="inline-flex items-center gap-1.5 font-medium">
            <span>{t("Per page", "لكل صفحة")}</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-8 px-2 rounded-[7px] border border-[#dce4ef] bg-white text-[#061426] text-[12px] font-semibold focus:outline-none focus:border-[#0062e6] cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {totalPages > 1 && (
          <>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(Math.max(1, page - 1))}
              className="h-8 px-3 rounded-[7px] border border-[#dce4ef] bg-white hover:bg-[#f4f8ff] text-[#061426] font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              {t("Previous", "السابق")}
            </button>

            <div className="hidden sm:flex items-center gap-1">
              {pageNumbers.map((entry, idx) =>
                entry === "ellipsis" ? (
                  <span
                    key={`ellipsis-${idx}`}
                    aria-hidden
                    className="px-1.5 text-[#94a3b8] font-bold select-none"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    aria-current={entry === page ? "page" : undefined}
                    onClick={() => onPageChange(entry)}
                    className={`min-w-[32px] h-8 px-2 rounded-[7px] border font-mono text-[12px] font-bold cursor-pointer transition-colors ${
                      entry === page
                        ? "bg-[#061529] border-[#061529] text-white"
                        : "bg-white border-[#dce4ef] text-[#061426] hover:bg-[#f4f8ff]"
                    }`}
                  >
                    {entry}
                  </button>
                )
              )}
            </div>

            <span className="sm:hidden px-2 font-mono font-semibold text-[#061426]">
              {page} / {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(Math.min(totalPages, page + 1))}
              className="h-8 px-3 rounded-[7px] border border-[#dce4ef] bg-white hover:bg-[#f4f8ff] text-[#061426] font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              {t("Next", "التالي")}
            </button>
          </>
        )}

        {hasMore && onLoadMore && (
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            className="ms-1 h-8 px-3.5 rounded-[7px] bg-[#eef5ff] border border-[#93c5fd] hover:bg-[#dbeafe] text-[#0050c4] font-bold disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer transition-colors"
            dir={isArabic ? "rtl" : "ltr"}
          >
            {loadingMore
              ? t("Loading…", "جارٍ التحميل…")
              : t("Load more", "تحميل المزيد")}
          </button>
        )}
      </div>
    </nav>
  );
}
