"use client";

import { useMemo } from "react";
import { useMapStore } from "@/components/map/map-store";
import { countByDepartment } from "@/components/map/news-data";
import { useNewsStore } from "@/components/map/news-store";
import { visibleContext, visibleNews } from "@/components/map/visible";
import { hasFilters } from "@/lib/filters/schema";

/** The department of the current map selection (SLV.0xx), or `null`. */
export function useSelectedDepartment() {
  return useMapStore((s) => s.selectedArea?.code.slice(0, 7) ?? null);
}

/** Located news passing every filter, and per-department counts (ignoring the department). */
export function useVisibleNews() {
  const items = useNewsStore((s) => s.items);
  const filters = useNewsStore((s) => s.filters);
  const playback = useNewsStore((s) => s.playback);
  const now = useNewsStore((s) => s.now);
  const loaded = useNewsStore((s) => s.loaded);
  const department = useSelectedDepartment();
  return useMemo(() => {
    const ctx = visibleContext({ filters, playback, now }, department);
    const all = [...items.values()];
    const byDepartment = countByDepartment(visibleNews(all, ctx, true), now);
    const visible = visibleNews(all, ctx);
    return {
      loaded,
      visible,
      byDepartment,
      filtered: hasFilters({ ...filters, department }),
    };
  }, [items, filters, playback, now, loaded, department]);
}
