import { z } from "zod";
import { CATEGORIES, type CategorySlug } from "@/lib/categories";
import { DEPARTMENTS, codeToIso, isoToCode } from "./departments";

/**
 * Filters shared through the URL (feature 008):
 * `?cat=clima,transito&dep=SM&desde=14&hasta=18`. Invalid values are dropped, never fatal:
 * a mistyped link still opens the map.
 */
export interface Filters {
  categories: CategorySlug[];
  /** Department code (`SLV.0xx`) or `null`. */
  department: string | null;
  /** El Salvador hours, `to` excluded; `null` = the whole 24 h. */
  hours: { from: number; to: number } | null;
}

export const NO_FILTERS: Filters = { categories: [], department: null, hours: null };

const slugs = new Set<string>(CATEGORIES.map((c) => c.slug));
const hour = z.coerce.number().int().min(0).max(23);

export function parseFilters(params: URLSearchParams): Filters {
  const categories = [
    ...new Set(
      (params.get("cat") ?? "")
        .split(",")
        .map((c) => c.trim().toLowerCase())
        .filter((c): c is CategorySlug => slugs.has(c)),
    ),
  ];
  // Keep the canonical order so equal filters serialize to equal URLs.
  categories.sort((a, b) => [...slugs].indexOf(a) - [...slugs].indexOf(b));
  const dep = params.get("dep");
  const from = hour.safeParse(params.get("desde") ?? undefined);
  const to = hour.safeParse(params.get("hasta") ?? undefined);
  return {
    categories,
    department: dep ? isoToCode(dep) : null,
    hours:
      from.success && to.success && from.data !== to.data ? { from: from.data, to: to.data } : null,
  };
}

/** Writes the filters into `params` (other parameters are kept). */
export function serializeFilters(filters: Filters, params = new URLSearchParams()) {
  const out = new URLSearchParams(params);
  for (const key of ["cat", "dep", "desde", "hasta"]) out.delete(key);
  if (filters.categories.length) out.set("cat", filters.categories.join(","));
  const iso = filters.department ? codeToIso(filters.department) : null;
  if (iso) out.set("dep", iso);
  if (filters.hours) {
    out.set("desde", String(filters.hours.from));
    out.set("hasta", String(filters.hours.to));
  }
  return out;
}

export const hasFilters = (f: Filters) =>
  f.categories.length > 0 || f.department !== null || f.hours !== null;

export const departmentName = (code: string | null) =>
  DEPARTMENTS.find((d) => d.code === code)?.name ?? null;
