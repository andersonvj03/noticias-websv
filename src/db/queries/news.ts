import "server-only";
import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, sql, type SQL } from "drizzle-orm";
import { encodeCursor } from "@/lib/news-cursor";
import type { NewsQuery } from "@/lib/validation/news-query";
import type { NewsFeatureCollection, NewsItem, NewsPage } from "@/types/news";
import { getDb } from "../client";
import type { Queryable } from "../types";
import { news, sources } from "../schema";

/** `since` is inclusive and `until` exclusive, so consecutive ranges never overlap. */
function filters(
  query: Pick<NewsQuery, "since" | "until" | "categories" | "department" | "scope">,
) {
  const conditions: SQL[] = [gte(news.publishedAt, query.since), lt(news.publishedAt, query.until)];
  if (query.categories.length > 0) conditions.push(inArray(news.category, query.categories));
  if (query.department) conditions.push(eq(news.departmentCode, query.department));
  if (query.scope === "map") conditions.push(isNotNull(news.geom));
  if (query.scope === "national") conditions.push(isNull(news.geom));
  return conditions;
}

/** UTC ISO 8601 with microseconds: exact round-trip for the pagination cursor. */
const publishedAtIso = sql<string>`to_char(${news.publishedAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

/** Newest first, paginated with a (published_at, id) cursor. */
export async function listNews(query: NewsQuery, db: Queryable = getDb()): Promise<NewsPage> {
  const conditions = filters(query);
  if (query.cursor) {
    conditions.push(
      sql`(${news.publishedAt}, ${news.id}) < (${query.cursor.publishedAt}::timestamptz, ${query.cursor.id}::uuid)`,
    );
  }

  const rows = await db
    .select({
      id: news.id,
      title: news.title,
      summary: news.summary,
      url: news.url,
      imageUrl: news.imageUrl,
      category: news.category,
      publishedAt: publishedAtIso,
      detectedAt: news.detectedAt,
      sourceId: sources.id,
      sourceName: sources.name,
      geoLevel: news.geoLevel,
      geoConfidence: news.geoConfidence,
      departmentCode: news.departmentCode,
      municipalityCode: news.municipalityCode,
      districtCode: news.districtCode,
      geom: news.geom,
    })
    .from(news)
    .innerJoin(sources, eq(news.sourceId, sources.id))
    .where(and(...conditions))
    .orderBy(desc(news.publishedAt), desc(news.id))
    .limit(query.limit + 1);

  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  const items: NewsItem[] = page.map((r) => ({
    id: r.id,
    title: r.title,
    summary: r.summary,
    url: r.url,
    imageUrl: r.imageUrl,
    category: r.category,
    publishedAt: new Date(r.publishedAt).toISOString(),
    detectedAt: r.detectedAt.toISOString(),
    source: { id: r.sourceId, name: r.sourceName },
    geo: {
      level: r.geoLevel,
      confidence: r.geoConfidence,
      departmentCode: r.departmentCode,
      municipalityCode: r.municipalityCode,
      districtCode: r.districtCode,
      point: r.geom ? [r.geom.x, r.geom.y] : null,
    },
  }));

  return {
    items,
    nextCursor:
      rows.length > query.limit && last
        ? encodeCursor({ publishedAt: last.publishedAt, id: last.id })
        : null,
  };
}

/**
 * Located news only, as a GeoJSON FeatureCollection built by Postgres
 * (less code and memory in the serverless function than assembling it in JS).
 */
export async function listNewsGeoJSON(
  query: NewsQuery,
  db: Queryable = getDb(),
): Promise<NewsFeatureCollection> {
  const where = and(...filters(query), isNotNull(news.geom));
  const rows = await db.execute<{ fc: NewsFeatureCollection }>(sql`
    SELECT json_build_object(
      'type', 'FeatureCollection',
      'features', coalesce(json_agg(f.feature ORDER BY f.published_at DESC, f.id DESC), '[]'::json)
    ) AS fc
    FROM (
      SELECT ${news.id} AS id, ${news.publishedAt} AS published_at, json_build_object(
        'type', 'Feature',
        'id', ${news.id},
        'geometry', ST_AsGeoJSON(${news.geom}, 6)::json,
        'properties', json_build_object(
          'title', ${news.title},
          'url', ${news.url},
          'category', ${news.category},
          'publishedAt', to_char(${news.publishedAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
          'sourceName', ${sources.name},
          'geoLevel', ${news.geoLevel},
          'departmentCode', ${news.departmentCode},
          'municipalityCode', ${news.municipalityCode},
          'districtCode', ${news.districtCode}
        )
      ) AS feature
      FROM ${news}
      INNER JOIN ${sources} ON ${sources.id} = ${news.sourceId}
      WHERE ${where}
      ORDER BY ${news.publishedAt} DESC, ${news.id} DESC
      LIMIT ${query.limit}
    ) AS f
  `);
  return rows[0].fc;
}
