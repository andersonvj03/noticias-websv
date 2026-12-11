/**
 * Department codes of the 2024 division (OCHA COD-AB, `SLV.0xx`) and their ISO 3166-2:SV
 * codes, used in shareable URLs (`?dep=SM`). Names must match public/geo/departamentos.json.
 */
export const DEPARTMENTS = [
  { code: "SLV.001", iso: "AH", name: "Ahuachapán" },
  { code: "SLV.002", iso: "CA", name: "Cabañas" },
  { code: "SLV.003", iso: "CH", name: "Chalatenango" },
  { code: "SLV.004", iso: "CU", name: "Cuscatlán" },
  { code: "SLV.005", iso: "LI", name: "La Libertad" },
  { code: "SLV.006", iso: "PA", name: "La Paz" },
  { code: "SLV.007", iso: "UN", name: "La Unión" },
  { code: "SLV.008", iso: "MO", name: "Morazán" },
  { code: "SLV.009", iso: "SM", name: "San Miguel" },
  { code: "SLV.010", iso: "SS", name: "San Salvador" },
  { code: "SLV.011", iso: "SV", name: "San Vicente" },
  { code: "SLV.012", iso: "SA", name: "Santa Ana" },
  { code: "SLV.013", iso: "SO", name: "Sonsonate" },
  { code: "SLV.014", iso: "US", name: "Usulután" },
] as const;

export type DepartmentIso = (typeof DEPARTMENTS)[number]["iso"];

export const isoToCode = (iso: string) =>
  DEPARTMENTS.find((d) => d.iso === iso.toUpperCase())?.code ?? null;

export const codeToIso = (code: string) => DEPARTMENTS.find((d) => d.code === code)?.iso ?? null;
