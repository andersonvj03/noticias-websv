"use client";

import { useEffect } from "react";
import { useMapStore } from "@/components/map/map-store";
import { useNewsStore } from "@/components/map/news-store";
import { parseFilters, serializeFilters } from "@/lib/filters/schema";
import { applyFilters, currentFilters, type DepartmentOption } from "./filter-actions";

/** Dragging the timeline changes the filters many times: write the URL once it settles. */
const WRITE_DELAY_MS = 400;

/**
 * Keeps `?cat=…&dep=…&desde=…&hasta=…` in sync with the filters (feature 008): reads them
 * once on load, then writes every change as a new history entry; "atrás" restores the
 * previous filters.
 */
export function useFilterUrl(departments: DepartmentOption[]) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    applyFilters(parseFilters(new URLSearchParams(location.search)), departments);

    const write = () => {
      const params = serializeFilters(currentFilters(), new URLSearchParams(location.search));
      // Readable, as in the spec: `cat=clima,transito` rather than `clima%2Ctransito`.
      const query = params.toString().replaceAll("%2C", ",");
      const search = query ? `?${query}` : "";
      if (search !== location.search) {
        history.pushState(history.state, "", `${location.pathname}${search}${location.hash}`);
      }
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(write, WRITE_DELAY_MS);
    };

    const offNews = useNewsStore.subscribe((s, prev) => {
      if (s.filters !== prev.filters) schedule();
    });
    const offMap = useMapStore.subscribe((s, prev) => {
      if (s.selectedArea?.code.slice(0, 7) !== prev.selectedArea?.code.slice(0, 7)) schedule();
    });
    const onPopState = () => {
      clearTimeout(timer);
      applyFilters(parseFilters(new URLSearchParams(location.search)), departments);
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      clearTimeout(timer);
      offNews();
      offMap();
      window.removeEventListener("popstate", onPopState);
    };
  }, [departments]);
}
