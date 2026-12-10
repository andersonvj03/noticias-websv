/**
 * Database schema (Drizzle) — spec/constitution/tech-stack.md, "Modelo de datos".
 * Migrations: `pnpm db:generate` + `pnpm db:migrate` (drizzle/).
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  geometry,
  index,
  pgEnum,
  pgPolicy,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { anonRole, authenticatedRole } from "drizzle-orm/supabase";
// Relative import: drizzle-kit loads this file without the tsconfig path aliases.
import { CATEGORIES } from "../lib/categories";

const categorySlugs = CATEGORIES.map((c) => c.slug) as [
  (typeof CATEGORIES)[number]["slug"],
  ...(typeof CATEGORIES)[number]["slug"][],
];

export const categoryEnum = pgEnum("category", categorySlugs);
export const geoLevelEnum = pgEnum("geo_level", [
  "distrito",
  "municipio",
  "departamento",
  "nacional",
]);
export const geoMethodEnum = pgEnum("geo_method", ["gazetteer", "ia", "manual"]);

/** Public readers (browser with the anon key, used for Realtime in 006). */
const readers = [anonRole, authenticatedRole];

export const sources = pgTable(
  "sources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Key in data/sources.json (null for demo sources created by the seed). */
    slug: text("slug").unique(),
    name: text("name").notNull(),
    feedUrl: text("feed_url").notNull().unique(),
    homepage: text("homepage").notNull(),
    active: boolean("active").notNull().default(true),
    lastFetchedAt: timestamp("last_fetched_at", { withTimezone: true }),
    lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
    lastError: text("last_error"),
    /** Validators for conditional requests (If-None-Match / If-Modified-Since). */
    etag: text("etag"),
    lastModified: text("last_modified"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  () => [
    pgPolicy("sources_public_read_active", {
      for: "select",
      to: readers,
      using: sql`active`,
    }),
  ],
).enableRLS();

export const news = pgTable(
  "news",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    /** Canonical URL (no utm_* parameters). */
    url: text("url").notNull(),
    /** sha256 of the canonical URL: the deduplication key. */
    urlHash: text("url_hash").notNull(),
    title: text("title").notNull(),
    /** Excerpt from the feed, ≤ 300 characters. Never the full article. */
    summary: text("summary"),
    imageUrl: text("image_url"),
    category: categoryEnum("category").notNull().default("otros"),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    detectedAt: timestamp("detected_at", { withTimezone: true }).notNull().defaultNow(),
    /** Codes from the 2024 division (OCHA COD-AB, see data/geo/LICENSE.md). */
    departmentCode: text("department_code"),
    municipalityCode: text("municipality_code"),
    districtCode: text("district_code"),
    /** Area centroid plus a small deterministic offset; null when national. */
    geom: geometry("geom", { type: "point", mode: "xy", srid: 4326 }),
    geoLevel: geoLevelEnum("geo_level").notNull().default("nacional"),
    geoConfidence: real("geo_confidence").notNull().default(0),
    geoMethod: geoMethodEnum("geo_method"),
    /** Groups near-identical headlines from different outlets (feature 004). */
    storyId: uuid("story_id"),
  },
  (t) => [
    uniqueIndex("news_url_hash_key").on(t.urlHash),
    index("news_geom_idx").using("gist", t.geom),
    index("news_published_at_idx").on(t.publishedAt.desc()),
    index("news_department_published_idx").on(t.departmentCode, t.publishedAt.desc()),
    // Invariant: national news has no point; every point has at least a department.
    check("news_national_without_geom", sql`(${t.geoLevel} = 'nacional') = (${t.geom} IS NULL)`),
    check("news_geom_has_department", sql`${t.geom} IS NULL OR ${t.departmentCode} IS NOT NULL`),
    check(
      "news_level_has_code",
      sql`(${t.geoLevel} <> 'distrito' OR ${t.districtCode} IS NOT NULL)
        AND (${t.geoLevel} <> 'municipio' OR ${t.municipalityCode} IS NOT NULL)`,
    ),
    check("news_geo_confidence_range", sql`${t.geoConfidence} BETWEEN 0 AND 1`),
    check("news_summary_length", sql`char_length(${t.summary}) <= 300`),
    pgPolicy("news_public_read", { for: "select", to: readers, using: sql`true` }),
  ],
).enableRLS();

export type Source = typeof sources.$inferSelect;
export type NewSource = typeof sources.$inferInsert;
export type News = typeof news.$inferSelect;
export type NewNews = typeof news.$inferInsert;
