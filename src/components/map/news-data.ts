import type { FeatureCollection, Point } from "geojson";
import type { NewsFeature, NewsFeatureProperties } from "@/types/news";

const MINUTE_MS = 60_000;
export const WINDOW_MS = 24 * 60 * MINUTE_MS;
/** Under 30 min: "nuevo" halo. Over 6 h: dimmed (spec 006). */
export const NEW_MS = 30 * MINUTE_MS;
export const OLD_MS = 6 * 60 * MINUTE_MS;
/** A live arrival pulses for two 1.5 s cycles. */
export const PULSE_CYCLE_MS = 1500;
export const PULSE_MS = 2 * PULSE_CYCLE_MS;
/** Arrivals in the same burst start pulsing one after the other. */
export const PULSE_STAGGER_MS = 150;

export type Age = "new" | "normal" | "old";

export type MapNewsProperties = NewsFeatureProperties & { id: string; age: Age };
export type MapNewsCollection = FeatureCollection<Point, MapNewsProperties>;

export function ageOf(publishedAt: string, now: number): Age {
  const elapsed = now - Date.parse(publishedAt);
  if (elapsed < NEW_MS) return "new";
  if (elapsed > OLD_MS) return "old";
  return "normal";
}

export function inWindow(feature: NewsFeature, now: number): boolean {
  return now - Date.parse(feature.properties.publishedAt) <= WINDOW_MS;
}

/**
 * Source data for the map. MapLibre only keeps numeric feature ids, so the uuid travels as a
 * property too; `age` drives the halo and the dimming.
 */
export function toMapData(items: Iterable<NewsFeature>, now: number): MapNewsCollection {
  const features: MapNewsCollection["features"] = [];
  for (const f of items) {
    if (!inWindow(f, now)) continue;
    const id = String(f.id);
    features.push({
      type: "Feature",
      geometry: f.geometry,
      properties: { ...f.properties, id, age: ageOf(f.properties.publishedAt, now) },
    });
  }
  return { type: "FeatureCollection", features };
}

/** Located news of the last 24 h per department code (SLV.0xx). */
export function countByDepartment(items: Iterable<NewsFeature>, now: number): Map<string, number> {
  const counts = new Map<string, number>();
  for (const f of items) {
    if (!inWindow(f, now)) continue;
    const code = f.properties.departmentCode;
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return counts;
}

/** Arrivals still pulsing, with `t` ∈ [0, 1) = phase of the current cycle. */
export function pulseData(
  items: ReadonlyMap<string, NewsFeature>,
  arrivals: ReadonlyMap<string, number>,
  now: number,
): FeatureCollection<Point, { t: number; category: string }> {
  const features: FeatureCollection<Point, { t: number; category: string }>["features"] = [];
  for (const [id, start] of arrivals) {
    const elapsed = now - start;
    const item = items.get(id);
    if (!item || elapsed < 0 || elapsed >= PULSE_MS) continue;
    features.push({
      type: "Feature",
      geometry: item.geometry,
      properties: {
        t: (elapsed % PULSE_CYCLE_MS) / PULSE_CYCLE_MS,
        category: item.properties.category,
      },
    });
  }
  return { type: "FeatureCollection", features };
}
