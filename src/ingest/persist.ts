import { and, eq, isNotNull, notInArray, sql } from "drizzle-orm";
import { news, sources, type NewNews } from "../db/schema";
import type { Queryable } from "../db/types";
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

/**
 * Inserts the items that are new and returns how many were inserted. Duplicates (same
 * canonical URL, already stored or repeated in the feed) are skipped by the unique index.
 * Location stays "nacional" until the geolocator (feature 005) assigns one.
 */
export async function persistItems(
  db: Queryable,
  sourceId: string,
  items: (NormalizedItem & { category: CategorySlug })[],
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
    geoLevel: "nacional",
    geoConfidence: 0,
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
