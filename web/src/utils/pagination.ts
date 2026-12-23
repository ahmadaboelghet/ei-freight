/**
 * @file src/utils/pagination.ts
 * @description Pure TypeScript pagination helpers (zero React/Vite/import.meta imports)
 *              so they run directly under `node --test` as well as in the browser.
 */

export interface PaginationSlice<T> {
  pageItems: T[];
  safePage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  /** 1-based inclusive start index (0 when empty). */
  startIndex: number;
  /** 1-based inclusive end index (0 when empty). */
  endIndex: number;
}

export function clampPage(page: number, totalPages: number): number {
  const safeTotal = Math.max(1, Math.floor(totalPages) || 1);
  const safeInput = Math.floor(page) || 1;
  return Math.min(Math.max(1, safeInput), safeTotal);
}

export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number
): PaginationSlice<T> {
  const safePageSize =
    Number.isFinite(pageSize) && Math.floor(pageSize) >= 1
      ? Math.floor(pageSize)
      : 10;
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = clampPage(page, totalPages);

  if (totalItems === 0) {
    return {
      pageItems: [],
      safePage: 1,
      totalPages: 1,
      totalItems: 0,
      pageSize: safePageSize,
      startIndex: 0,
      endIndex: 0,
    };
  }

  const zeroStart = (safePage - 1) * safePageSize;
  const zeroEnd = Math.min(zeroStart + safePageSize, totalItems);
  return {
    pageItems: items.slice(zeroStart, zeroEnd),
    safePage,
    totalPages,
    totalItems,
    pageSize: safePageSize,
    startIndex: zeroStart + 1,
    endIndex: zeroEnd,
  };
}

export function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number,
  maxVisible = 7
): Array<number | "ellipsis"> {
  const safeTotal = Math.max(1, Math.floor(totalPages) || 1);
  const safeMax = Math.max(5, Math.floor(maxVisible) || 7);
  const safeCurrent = clampPage(currentPage, safeTotal);

  if (safeTotal <= safeMax) {
    return Array.from({ length: safeTotal }, (_, i) => i + 1);
  }

  const siblings = Math.max(1, Math.floor((safeMax - 5) / 2));
  const left = Math.max(2, safeCurrent - siblings);
  const right = Math.min(safeTotal - 1, safeCurrent + siblings);

  const result: Array<number | "ellipsis"> = [1];

  if (left > 2) {
    result.push("ellipsis");
  }

  for (let p = left; p <= right; p += 1) {
    result.push(p);
  }

  if (right < safeTotal - 1) {
    result.push("ellipsis");
  }

  result.push(safeTotal);
  return result;
}
