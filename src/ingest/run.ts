/**
 * Ingestion pipeline — spec/features/004-ingesta-noticias/plan.md
 * fetch → parse → normalize → dedupe → classify → persist, isolated per source.
 */
import type { Queryable } from "../db/types";
import { getGeolocator } from "../geo/geolocate";
import { locateNews, type AiBudget } from "../geo/locate";
import type { Geolocator } from "../geo/resolve";
import { FeedError } from "../lib/errors";
import { createClassifier, type Classifier } from "./classify";
import { assertAllowed, fetchFeed, fetchRobots, mapWithConcurrency, type FetchLike } from "./fetch";
import { normalizeItem, type NormalizedItem } from "./normalize";
import { parseFeed } from "./parse";
import { existingHashes, persistItems, recordFailure, recordSuccess, syncSources } from "./persist";
import type { Robots } from "./robots";
import { loadCatalog, type SourceEntry } from "./sources";

const CONCURRENCY = 4;
/** Changes every 5 minutes: enough to skip a stale CDN copy without flooding the outlet. */
const CACHE_BUST_PERIOD_MS = 5 * 60 * 1000;

export interface SourceReport {
  slug: string;
  name: string;
  status: "ok" | "not-modified" | "error";
  /** Usable items in the feed. */
  items: number;
  inserted: number;
  duplicates: number;
  /** Items dropped because they had no title or usable link. */
  skipped: number;
  error?: string;
  durationMs: number;
}

export interface IngestReport {
  startedAt: string;
  durationMs: number;
  totals: { inserted: number; duplicates: number; errors: number };
  sources: SourceReport[];
}

export interface IngestOptions {
  db: Queryable;
  fetchImpl?: FetchLike;
  now?: () => Date;
  catalog?: SourceEntry[];
  classify?: Classifier;
  geolocate?: Geolocator;
  /** AI fallback with its remaining calls, or null when disabled (see src/ingest/ai.ts). */
  ai?: AiBudget | null;
}

function feedRequestUrl(source: SourceEntry, now: Date): string {
  if (!source.cacheBust) return source.feedUrl;
  const url = new URL(source.feedUrl);
  url.searchParams.set("nisv", String(Math.floor(now.getTime() / CACHE_BUST_PERIOD_MS)));
  return url.toString();
}

export async function runIngest({
  db,
  fetchImpl = fetch,
  now = () => new Date(),
  catalog = loadCatalog(),
  classify = createClassifier(),
  geolocate = getGeolocator(),
  ai = null,
}: IngestOptions): Promise<IngestReport> {
  const started = now();
  const active = catalog.filter((s) => s.active);
  const states = await syncSources(db, catalog);
  // One robots.txt request per site and run.
  const robotsByOrigin = new Map<string, Promise<Robots>>();

  async function ingestSource(source: SourceEntry): Promise<SourceReport> {
    const t0 = Date.now();
    const state = states.get(source.slug)!;
    const report: SourceReport = {
      slug: source.slug,
      name: source.name,
      status: "ok",
      items: 0,
      inserted: 0,
      duplicates: 0,
      skipped: 0,
      durationMs: 0,
    };
    const detectedAt = now();

    try {
      const requestUrl = feedRequestUrl(source, detectedAt);
      const origin = new URL(requestUrl).origin;
      if (!robotsByOrigin.has(origin)) robotsByOrigin.set(origin, fetchRobots(origin, fetchImpl));
      assertAllowed(await robotsByOrigin.get(origin)!, requestUrl);

      // With a cache-buster the URL changes, so conditional requests would never match.
      const validators = source.cacheBust ? { etag: null, lastModified: null } : state;
      const response = await fetchFeed(requestUrl, validators, fetchImpl);
      if (response.status === "not-modified") {
        report.status = "not-modified";
        await recordSuccess(db, state.id, detectedAt, null);
        return report;
      }

      const { items: rawItems, skipped } = await parseFeed(response.body);
      // An empty feed is not a crash, but it must show up in lastError so someone notices.
      if (rawItems.length === 0 && skipped === 0) throw new FeedError("El feed llegó sin noticias");
      const unique = new Map<string, NormalizedItem>();
      for (const raw of rawItems) {
        const item = normalizeItem(raw, source.homepage, detectedAt);
        if (!item) report.skipped += 1;
        else if (!unique.has(item.urlHash)) unique.set(item.urlHash, item);
      }
      report.skipped += skipped;
      report.items = unique.size;

      // Only new items are classified and geolocated (the AI fallback costs money).
      const known = await existingHashes(db, [...unique.keys()]);
      const fresh = [...unique.values()].filter((item) => !known.has(item.urlHash));
      const enriched = [];
      for (const item of fresh) {
        enriched.push({
          ...item,
          category: classify(item.title, item.summary),
          ...(await locateNews(item, geolocate, ai)),
        });
      }
      report.inserted = await persistItems(db, state.id, enriched, detectedAt);
      report.duplicates = report.items - report.inserted;
      await recordSuccess(db, state.id, detectedAt, {
        etag: response.etag,
        lastModified: response.lastModified,
      });
    } catch (error) {
      report.status = "error";
      report.error =
        error instanceof FeedError
          ? error.message
          : `Error inesperado: ${error instanceof Error ? error.message : String(error)}`;
      // Recording the failure must not hide the original error if the DB is also failing.
      await recordFailure(db, state.id, detectedAt, report.error).catch(() => {});
    } finally {
      report.durationMs = Date.now() - t0;
    }
    return report;
  }

  const settled = await mapWithConcurrency(active, CONCURRENCY, ingestSource);
  const reports = settled.map((result, i): SourceReport =>
    result.status === "fulfilled"
      ? result.value
      : {
          slug: active[i].slug,
          name: active[i].name,
          status: "error",
          items: 0,
          inserted: 0,
          duplicates: 0,
          skipped: 0,
          error: String(result.reason),
          durationMs: 0,
        },
  );

  return {
    startedAt: started.toISOString(),
    durationMs: now().getTime() - started.getTime(),
    totals: {
      inserted: reports.reduce((n, r) => n + r.inserted, 0),
      duplicates: reports.reduce((n, r) => n + r.duplicates, 0),
      errors: reports.filter((r) => r.status === "error").length,
    },
    sources: reports,
  };
}
