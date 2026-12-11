import { z } from "zod";
import { CATEGORIES, type CategorySlug } from "@/lib/categories";
import { decodeCursor, type NewsCursor } from "@/lib/news-cursor";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Data is kept 90 days (tech-stack.md), so longer ranges make no sense. */
const MAX_RANGE_MS = 90 * DAY_MS;

export const NEWS_LIMITS = {
  json: { default: 50, max: 100 },
  /** The map needs every located item of the period at once, so GeoJSON is not paginated. */
  geojson: { default: 500, max: 1000 },
} as const;

export type NewsFormat = keyof typeof NEWS_LIMITS;

/** `map`: located news only; `national`: news without a location (feed tabs, feature 007). */
export const NEWS_SCOPES = ["all", "map", "national"] as const;
export type NewsScope = (typeof NEWS_SCOPES)[number];

export interface NewsQuery {
  format: NewsFormat;
  since: Date;
  until: Date;
  categories: CategorySlug[];
  /** Department code from the 2024 division, e.g. `SLV.006`. */
  department: string | null;
  scope: NewsScope;
  limit: number;
  cursor: NewsCursor | null;
}

export type ParseResult = { ok: true; query: NewsQuery } | { ok: false; error: string };

const categorySlugs = CATEGORIES.map((c) => c.slug) as [CategorySlug, ...CategorySlug[]];

const isoDate = (field: string) =>
  z.iso
    .datetime({ offset: true, error: `${field} debe ser una fecha ISO 8601 con zona horaria` })
    .transform((v) => new Date(v));

const schema = z.object({
  format: z.enum(["json", "geojson"], { error: "format debe ser json o geojson" }).default("json"),
  since: isoDate("since").optional(),
  until: isoDate("until").optional(),
  category: z.array(
    z.enum(categorySlugs, {
      error: `category debe ser una de: ${categorySlugs.join(", ")}`,
    }),
  ),
  department: z
    .string()
    .regex(/^SLV\.0(0[1-9]|1[0-4])$/, "department debe ser un código entre SLV.001 y SLV.014")
    .optional(),
  scope: z.enum(NEWS_SCOPES, { error: "scope debe ser all, map o national" }).default("all"),
  limit: z
    .string()
    .regex(/^\d+$/, "limit debe ser un número entero positivo")
    .transform(Number)
    .optional(),
  cursor: z.string().max(200, "cursor no es válido").optional(),
});

const first = (params: URLSearchParams, key: string) => params.get(key) ?? undefined;

/** Validates the query string of `GET /api/news`. `now` is injectable for tests. */
export function parseNewsQuery(params: URLSearchParams, now: Date = new Date()): ParseResult {
  // `category` may be repeated (?category=a&category=b) or comma-separated (?category=a,b).
  const category = params
    .getAll("category")
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);

  const parsed = schema.safeParse({
    format: first(params, "format"),
    since: first(params, "since"),
    until: first(params, "until"),
    category,
    department: first(params, "department"),
    scope: first(params, "scope"),
    limit: first(params, "limit"),
    cursor: first(params, "cursor"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  const { format, department } = parsed.data;
  // GeoJSON only carries located news, so its scope is always `map`.
  const scope = format === "geojson" ? "map" : parsed.data.scope;
  const until = parsed.data.until ?? now;
  const since = parsed.data.since ?? new Date(until.getTime() - DAY_MS);
  if (since >= until) return { ok: false, error: "since debe ser anterior a until" };
  if (until.getTime() - since.getTime() > MAX_RANGE_MS) {
    return { ok: false, error: "El rango entre since y until no puede superar 90 días" };
  }

  const limits = NEWS_LIMITS[format];
  const limit = parsed.data.limit ?? limits.default;
  if (limit < 1 || limit > limits.max) {
    return { ok: false, error: `limit debe estar entre 1 y ${limits.max}` };
  }

  let cursor: NewsCursor | null = null;
  if (parsed.data.cursor !== undefined) {
    if (format === "geojson") return { ok: false, error: "cursor no se admite con format=geojson" };
    cursor = decodeCursor(parsed.data.cursor);
    if (!cursor) return { ok: false, error: "cursor no es válido" };
  }

  return {
    ok: true,
    query: {
      format,
      since,
      until,
      categories: [...new Set(parsed.data.category)],
      department: department ?? null,
      scope,
      limit,
      cursor,
    },
  };
}
