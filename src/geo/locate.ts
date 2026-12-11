/**
 * The `geolocate` stage of the ingestion pipeline: rules first, AI only for what they leave
 * national (when enabled and within the daily limit), then the point on the map.
 */
import type { News } from "../db/schema";
import type { AiGeolocator } from "./ai-fallback";
import { pointFor } from "./point";
import type { Geolocator, Resolution } from "./resolve";

/** Maximum AI calls per UTC day (cost guard); counted from news stored with geo_method = 'ia'. */
export const AI_DAILY_LIMIT = 200;

export type GeoFields = Pick<
  News,
  | "geoLevel"
  | "geoConfidence"
  | "geoMethod"
  | "departmentCode"
  | "municipalityCode"
  | "districtCode"
  | "geom"
>;

export interface AiBudget {
  geolocate: AiGeolocator;
  /** Calls still allowed today; decremented on every call. */
  remaining: number;
}

function toFields(resolution: Resolution, method: "gazetteer" | "ia", urlHash: string): GeoFields {
  if (resolution.level === "nacional" || !resolution.code) {
    return {
      geoLevel: "nacional",
      geoConfidence: resolution.confidence,
      geoMethod: method,
      departmentCode: null,
      municipalityCode: null,
      districtCode: null,
      geom: null,
    };
  }
  const geom = pointFor(resolution.code, urlHash);
  // A code without a polygon would break the "point ⇒ department" invariant: stay national.
  if (!geom) return toFields({ ...resolution, level: "nacional", code: null }, method, urlHash);
  return {
    geoLevel: resolution.level,
    geoConfidence: resolution.confidence,
    geoMethod: method,
    departmentCode: resolution.departmentCode,
    municipalityCode: resolution.municipalityCode,
    districtCode: resolution.districtCode,
    geom,
  };
}

export async function locateNews(
  item: { title: string; summary: string | null; urlHash: string },
  geolocate: Geolocator,
  ai: AiBudget | null = null,
): Promise<GeoFields> {
  const byRules = geolocate(item.title, item.summary);
  if (byRules.level !== "nacional" || !ai || ai.remaining <= 0) {
    return toFields(byRules, "gazetteer", item.urlHash);
  }
  ai.remaining -= 1;
  const byAi = await ai.geolocate(item.title, item.summary);
  return byAi ? toFields(byAi, "ia", item.urlHash) : toFields(byRules, "gazetteer", item.urlHash);
}
