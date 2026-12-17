"use client";

import { useCallback, useEffect, useState } from "react";

import { describeError } from "@/lib/describeError";
import { useServices } from "@/lib/apiContext";
import type { Page } from "@/types/api";

export interface Paged<T> {
  data: Page<T> | null;
  page: number;
  setPage: (page: number) => void;
  reload: () => void;
  loading: boolean;
  error: string | null;
}

interface Result<T> {
  key: string;
  data: Page<T> | null;
  error: string | null;
}

/** Loads one page of a list endpoint. `query` is extra query string (no leading ?); changing it goes back to page 1.
 *  While the next page loads the previous one stays on screen. */
export function usePaged<T>(path: string | null, query = ""): Paged<T> {
  const { api, pageSize } = useServices();
  const listKey = `${path}?${query}`;
  const [paging, setPaging] = useState({ listKey, page: 1 });
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const page = paging.listKey === listKey ? paging.page : 1;
  const requestKey = `${listKey}#${page}#${version}`;

  useEffect(() => {
    if (path === null) return;
    let live = true;
    const extra = query ? `&${query}` : "";
    api
      .get<Page<T>>(`${path}?page=${page}&page_size=${pageSize}${extra}`)
      .then((data) => live && setResult({ key: requestKey, data, error: null }))
      .catch((err: unknown) => live && setResult((r) => ({ key: requestKey, data: r?.data ?? null, error: describeError(err) })));
    return () => {
      live = false;
    };
  }, [api, pageSize, path, query, page, requestKey]);

  const setPage = useCallback((p: number) => setPaging({ listKey, page: p }), [listKey]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = result?.key === requestKey;
  return {
    data: result?.data ?? null,
    page,
    setPage,
    reload,
    loading: path !== null && !current,
    error: current ? result.error : null,
  };
}
