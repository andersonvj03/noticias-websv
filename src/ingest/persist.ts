import { and, eq, gte, inArray, isNotNull, notInArray, sql } from "drizzle-orm";
import { news, sources, type NewNews } from "../db/schema";
import type { Queryable } from "../db/types";
import type { GeoFields } from "../geo/locate";
import type { CategorySlug } from "../lib/categories";
import type { CacheValidators } from "./fetch";
import type { NormalizedItem } from "./normalize";
import type { SourceEntry } from "./sources";

export interface SourceState extends CacheValidators {
  id: string;
}

/**
 * Makes the `sources` table match data/sources.json (keyed by slug) and returns the state of
 * each catalog source. Catalog sources that disappeared are deactivated; demo sources
 * (no slug) are left alone.
 */
export async function syncSources(
  db: Queryable,
  catalog: SourceEntry[],
): Promise<Map<string, SourceState>> {
  const rows = await db
    .insert(sources)
    .values(
      catalog.map((s) => ({
        slug: s.slug,
        name: s.name,
        feedUrl: s.feedUrl,
        homepage: s.homepage,
        active: s.active,
      })),
    )
    .onConflictDoUpdate({
      target: sources.slug,
      set: {
        name: sql`excluded.name`,
        homepage: sql`excluded.homepage`,
        active: sql`excluded.active`,
        // A new feed URL invalidates the cache validators of the old one.
        etag: sql`CASE WHEN ${sources.feedUrl} = excluded.feed_url THEN ${sources.etag} END`,
        lastModified: sql`CASE WHEN ${sources.feedUrl} = excluded.feed_url THEN ${sources.lastModified} END`,
        feedUrl: sql`excluded.feed_url`,
      },
    })
    .returning({
      id: sources.id,
      slug: sources.slug,
      etag: sources.etag,
      lastModified: sources.lastModified,
    });

  await db
    .update(sources)
    .set({ active: false })
    .where(
      and(
        isNotNull(sources.slug),
        notInArray(
          sources.slug,
          catalog.map((s) => s.slug),
        ),
      ),
    );

  return new Map(
    rows.map((r) => [r.slug!, { id: r.id, etag: r.etag, lastModified: r.lastModified }]),
  );
}

/** Hashes among `urlHashes` that are already stored (to skip geolocating them again). */
export async function existingHashes(db: Queryable, urlHashes: string[]): Promise<Set<string>> {
  if (urlHashes.length === 0) return new Set();
  const rows = await db
    .select({ urlHash: news.urlHash })
    .from(news)
    .where(inArray(news.urlHash, urlHashes));
  return new Set(rows.map((r) => r.urlHash));
}

/** AI geolocation calls made today (UTC), for the daily limit. */
export async function aiCallsToday(db: Queryable, now: Date): Promise<number> {
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(news)
    .where(and(eq(news.geoMethod, "ia"), gte(news.detectedAt, startOfDay)));
  return row?.n ?? 0;
}

/**
 * Inserts the items that are new and returns how many were inserted. Duplicates (same
 * canonical URL, already stored or repeated in the feed) are skipped by the unique index.
 */
export async function persistItems(
  db: Queryable,
  sourceId: string,
  items: (NormalizedItem & { category: CategorySlug } & GeoFields)[],
  detectedAt: Date,
): Promise<number> {
  if (items.length === 0) return 0;
  const rows: NewNews[] = items.map((item) => ({
    sourceId,
    url: item.url,
    urlHash: item.urlHash,
    title: item.title,
    summary: item.summary,
    imageUrl: item.imageUrl,
    category: item.category,
    publishedAt: item.publishedAt,
    detectedAt,
    geoLevel: item.geoLevel,
    geoConfidence: item.geoConfidence,
    geoMethod: item.geoMethod,
    departmentCode: item.departmentCode,
    municipalityCode: item.municipalityCode,
    districtCode: item.districtCode,
    geom: item.geom,
  }));
  const inserted = await db
    .insert(news)
    .values(rows)
    .onConflictDoNothing({ target: news.urlHash })
    .returning({ id: news.id });
  return inserted.length;
}

export async function recordSuccess(
  db: Queryable,
  sourceId: string,
  at: Date,
  validators: CacheValidators | null,
) {
  await db
    .update(sources)
    .set({
      lastFetchedAt: at,
      lastSuccessAt: at,
      lastError: null,
      // `null` = 304 Not Modified: keep the validators we already have.
      ...(validators ? { etag: validators.etag, lastModified: validators.lastModified } : {}),
    })
    .where(eq(sources.id, sourceId));
}

export async function recordFailure(db: Queryable, sourceId: string, at: Date, message: string) {
  await db
    .update(sources)
    .set({ lastFetchedAt: at, lastError: message.slice(0, 500) })
    .where(eq(sources.id, sourceId));
}
