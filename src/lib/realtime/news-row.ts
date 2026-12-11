import { z } from "zod";
import { CATEGORIES, type CategorySlug } from "@/lib/categories";
import type { NewsFeature } from "@/types/news";

const categorySlugs = CATEGORIES.map((c) => c.slug) as [CategorySlug, ...CategorySlug[]];

/**
 * A `news` row as Supabase Realtime sends it on INSERT: snake_case columns, timestamps as
 * ISO strings and the PostGIS point already serialized as GeoJSON. Only the fields the map
 * needs are validated; anything else is ignored.
 */
const rowSchema = z.object({
  id: z.string().min(1),
  url: z.url(),
  title: z.string().min(1),
  category: z.enum(categorySlugs),
  published_at: z.iso.datetime({ offset: true }),
  source_id: z.string().min(1),
  geo_level: z.enum(["distrito", "municipio", "departamento", "nacional"]),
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
 * Converts a Realtime row into the same feature shape as `GET /api/news?format=geojson`.
 * Returns `null` for rows that are not drawn on the map (national, no point) or malformed.
 */
export function rowToFeature(
  row: unknown,
  sourceNames: ReadonlyMap<string, string>,
): NewsFeature | null {
  const parsed = rowSchema.safeParse(row);
  if (!parsed.success) return null;
  const r = parsed.data;
  if (r.geo_level === "nacional" || !r.geom || !r.department_code) return null;
  return {
    type: "Feature",
    id: r.id,
    geometry: { type: "Point", coordinates: r.geom.coordinates },
    properties: {
      title: r.title,
      url: r.url,
      category: r.category,
      publishedAt: new Date(r.published_at).toISOString(),
      sourceName: sourceNames.get(r.source_id) ?? "Medio",
      geoLevel: r.geo_level,
      departmentCode: r.department_code,
      municipalityCode: r.municipality_code,
      districtCode: r.district_code,
    },
  };
}
