/**
 * @file src/hooks/usePagination.ts
 * @description Reusable React pagination hook backed by pure helpers in `src/utils/pagination.ts`.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { paginateItems, type PaginationSlice } from "../utils/pagination";

export interface UsePaginationOptions {
  initialPageSize?: number;
  resetKey?: string | number;
}

export interface UsePaginationResult<T> extends PaginationSlice<T> {
  page: number;
  setPage: (next: number) => void;
  setPageSize: (nextSize: number) => void;
  nextPage: () => void;
  prevPage: () => void;
}

export function usePagination<T>(
  items: readonly T[],
  options?: UsePaginationOptions
): UsePaginationResult<T> {
  const initialPageSize = options?.initialPageSize ?? 10;
  const resetKey = options?.resetKey;

  const [page, setPageState] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);

  useEffect(() => {
    setPageState(1);
  }, [resetKey]);

  const slice = useMemo(
    () => paginateItems(items, page, pageSize),
    [items, page, pageSize]
  );

  const setPage = useCallback((next: number) => {
    setPageState(Math.max(1, Math.floor(next) || 1));
  }, []);

  const setPageSize = useCallback((nextSize: number) => {
    const safe =
      Number.isFinite(nextSize) && Math.floor(nextSize) >= 1
        ? Math.floor(nextSize)
        : 10;
    setPageSizeState(safe);
    setPageState(1);
  }, []);

  const nextPage = useCallback(() => {
    setPageState((p) => Math.min(slice.totalPages, p + 1));
  }, [slice.totalPages]);

  const prevPage = useCallback(() => {
    setPageState((p) => Math.max(1, p - 1));
  }, []);

  return {
    ...slice,
    page: slice.safePage,
    setPage,
    setPageSize,
    nextPage,
    prevPage,
  };
}
