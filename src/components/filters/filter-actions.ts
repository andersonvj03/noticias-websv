import { useMapStore } from "@/components/map/map-store";
import { useNewsStore } from "@/components/map/news-store";
import { NO_FILTERS, type Filters } from "@/lib/filters/schema";
import type { BBox } from "@/types/geo";

export interface DepartmentOption {
  code: string;
  name: string;
  bbox: BBox;
}

/** Current filters: categories and hours from the news store, department from the map. */
export function currentFilters(): Filters {
  const { categories, hours } = useNewsStore.getState().filters;
  const department = useMapStore.getState().selectedArea?.code.slice(0, 7) ?? null;
  return { categories, hours, department };
}

/** Selects a department on the map (zooms to it) or clears the selection. */
export function selectDepartment(code: string | null, departments: DepartmentOption[]) {
  const map = useMapStore.getState();
  const current = map.selectedArea?.code.slice(0, 7) ?? null;
  if (code === current) return;
  const option = code ? departments.find((d) => d.code === code) : undefined;
  map.selectArea(option ? { ...option, level: "departamento" } : null);
}

/** Applies a complete set of filters (from a URL). */
export function applyFilters(filters: Filters, departments: DepartmentOption[]) {
  const news = useNewsStore.getState();
  news.setCategories(filters.categories);
  news.setHours(filters.hours);
  selectDepartment(filters.department, departments);
}

/** "Quitar filtros". */
export function clearFilters() {
  applyFilters(NO_FILTERS, []);
}
