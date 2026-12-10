import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";

/** Territorial levels of the 2024 division (Decreto Legislativo 762). */
export type AreaLevel = "departamento" | "municipio" | "distrito";

/** [west, south, east, north] in degrees (EPSG:4326). */
export type BBox = [number, number, number, number];

/** Properties of every feature served from `public/geo/*.json`. */
export interface AreaProperties {
  /** Stable code from OCHA COD-AB, e.g. `SLV.006.002.001`. Names are not unique; codes are. */
  code: string;
  name: string;
  slug: string;
  level: AreaLevel;
  /** Code of the containing area (`null` for departamentos). */
  parentCode: string | null;
  departmentCode: string;
  bbox: BBox;
  /** Point inside the polygon used to place its label: [lng, lat]. */
  label: [number, number];
}

export type AreaFeature = Feature<Polygon | MultiPolygon, AreaProperties>;
export type AreaCollection = FeatureCollection<Polygon | MultiPolygon, AreaProperties>;

export const AREA_FILES: Record<AreaLevel, string> = {
  departamento: "/geo/departamentos.json",
  municipio: "/geo/municipios.json",
  distrito: "/geo/distritos.json",
};

export const EXPECTED_COUNTS: Record<AreaLevel, number> = {
  departamento: 14,
  municipio: 44,
  distrito: 262,
};
