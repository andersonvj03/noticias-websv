import "server-only";
import type { DepartmentOption } from "@/components/filters/filter-actions";
import type { AreaCollection } from "@/types/geo";
import departamentos from "../../public/geo/departamentos.json";

/** Department names and bounds for the server-rendered list (sorted alphabetically). */
export function getDepartmentOptions(): DepartmentOption[] {
  return (departamentos as AreaCollection).features
    .map(({ properties: { code, name, bbox } }) => ({ code, name, bbox }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}
