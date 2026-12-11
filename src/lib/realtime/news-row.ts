import { z } from "zod";
import { CATEGORIES, type CategorySlug } from "@/lib/categories";
import type { NewsFeature, NewsItem } from "@/types/news";

const categorySlugs = CATEGORIES.map((c) => c.slug) as [CategorySlug, ...CategorySlug[]];

/**
 * A `news` row as Supabase Realtime sends it on INSERT: snake_case columns, timestamps as
 * ISO strings and the PostGIS point already serialized as GeoJSON. Only the fields the UI
 * needs are validated; anything else is ignored.
 */
const rowSchema = z.object({
  id: z.string().min(1),
  url: z.url(),
  title: z.string().min(1),
  summary: z.string().nullable().default(null),
  image_url: z.string().nullable().default(null),
  category: z.enum(categorySlugs),
  published_at: z.iso.datetime({ offset: true }),
  detected_at: z.iso.datetime({ offset: true }),
  source_id: z.string().min(1),
  geo_level: z.enum(["distrito", "municipio", "departamento", "nacional"]),
  geo_confidence: z.number().default(0),
  department_code: z.string().nullable(),
  municipality_code: z.string().nullable(),
  district_code: z.string().nullable(),
  geom: z
    .object({
      type: z.literal("Point"),
      coordinates: z.tuple([z.number(), z.number()]),
    })
    .nullable(),
});

/**
 * Converts a Realtime row into the same item shape as `GET /api/news` (format=json).
 * Returns `null` for malformed rows. National items keep `point: null`.
 */
export function rowToItem(row: unknown, sourceNames: ReadonlyMap<string, string>): NewsItem | null {
  const parsed = rowSchema.safeParse(row);
  if (!parsed.success) return null;
  const r = parsed.data;
  const located = r.geo_level !== "nacional" && r.geom !== null && r.department_code !== null;
  return {
    id: r.id,
    title: r.title,
    summary: r.summary,
    url: r.url,
    imageUrl: r.image_url,
    category: r.category,
    publishedAt: new Date(r.published_at).toISOString(),
    detectedAt: new Date(r.detected_at).toISOString(),
    source: { id: r.source_id, name: sourceNames.get(r.source_id) ?? "Medio" },
    geo: {
      level: located ? r.geo_level : "nacional",
      confidence: r.geo_confidence,
      departmentCode: located ? r.department_code : null,
      municipalityCode: located ? r.municipality_code : null,
      districtCode: located ? r.district_code : null,
      point: located && r.geom ? r.geom.coordinates : null,
    },
  };
}

/** The map feature of an item, as `GET /api/news?format=geojson` returns it; `null` if national. */
export function itemToFeature(item: NewsItem): NewsFeature | null {
  const { geo } = item;
  if (geo.level === "nacional" || !geo.point || !geo.departmentCode) return null;
  return {
    type: "Feature",
    id: item.id,
    geometry: { type: "Point", coordinates: geo.point },
    properties: {
      title: item.title,
      url: item.url,
      category: item.category,
      publishedAt: item.publishedAt,
      sourceName: item.source.name,
      geoLevel: geo.level,
      departmentCode: geo.departmentCode,
      municipalityCode: geo.municipalityCode,
      districtCode: geo.districtCode,
    },
  };
}

/** Realtime row → map feature (`null` when the item is not drawn on the map). */
export function rowToFeature(
  row: unknown,
  sourceNames: ReadonlyMap<string, string>,
): NewsFeature | null {
  const item = rowToItem(row, sourceNames);
  return item ? itemToFeature(item) : null;
}
