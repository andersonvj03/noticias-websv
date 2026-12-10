import type { Feature, FeatureCollection, Point } from "geojson";
import type { CategorySlug } from "@/lib/categories";

export type GeoLevel = "distrito" | "municipio" | "departamento" | "nacional";

/** One item of `GET /api/news` (format=json). Contract documented in docs/api.md. */
export interface NewsItem {
  id: string;
  title: string;
  summary: string | null;
  url: string;
  imageUrl: string | null;
  category: CategorySlug;
  /** ISO 8601 in UTC; shown in America/El_Salvador by the UI. */
  publishedAt: string;
  detectedAt: string;
  source: { id: string; name: string };
  geo: {
    level: GeoLevel;
    confidence: number;
    departmentCode: string | null;
    municipalityCode: string | null;
    districtCode: string | null;
    /** `null` when the item is national (not drawn on the map). */
    point: [lng: number, lat: number] | null;
  };
}

export interface NewsPage {
  items: NewsItem[];
  /** Pass it back as `cursor` to get the next (older) page; `null` at the end. */
  nextCursor: string | null;
}

export interface NewsFeatureProperties {
  title: string;
  url: string;
  category: CategorySlug;
  publishedAt: string;
  sourceName: string;
  geoLevel: Exclude<GeoLevel, "nacional">;
  departmentCode: string;
  municipalityCode: string | null;
  districtCode: string | null;
}

export type NewsFeature = Feature<Point, NewsFeatureProperties>;
export type NewsFeatureCollection = FeatureCollection<Point, NewsFeatureProperties>;
