import { FeedError, RobotsDisallowedError } from "../lib/errors";
import { isAllowed, parseRobots, type Robots } from "./robots";

/** Identifies the project to the outlets; no personal data. */
export const USER_AGENT = "NoticiasInteractivasSV/1.0 (+https://noticias-websv.vercel.app)";
/** Product token matched against robots.txt `User-agent` lines. */
export const ROBOTS_TOKEN = "NoticiasInteractivasSV";
export const FETCH_TIMEOUT_MS = 10_000;
/** Feeds larger than this are rejected (a normal feed is well under 1 MB). */
const MAX_FEED_BYTES = 5 * 1024 * 1024;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface CacheValidators {
  etag: string | null;
  lastModified: string | null;
}

export type FeedResponse =
  ({ status: "ok"; body: string } & CacheValidators) | { status: "not-modified" };

async function get(fetchImpl: FetchLike, url: string, headers: Record<string, string> = {}) {
  try {
    return await fetchImpl(url, {
      headers: { "User-Agent": USER_AGENT, ...headers },
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (error) {
    const reason =
      error instanceof Error && error.name === "TimeoutError"
        ? `sin respuesta en ${FETCH_TIMEOUT_MS / 1000} s`
        : error instanceof Error
          ? error.message
          : String(error);
    throw new FeedError(`No se pudo conectar con ${new URL(url).host}: ${reason}`, {
      cause: error,
    });
  }
}

/**
 * Reads the robots.txt of `origin`. A missing file (4xx) allows everything; a server error
 * or timeout means we cannot know the rules, so the source is skipped this time.
 */
export async function fetchRobots(origin: string, fetchImpl: FetchLike = fetch): Promise<Robots> {
  const response = await get(fetchImpl, `${origin}/robots.txt`);
  if (response.status >= 400 && response.status < 500) return { groups: [] };
  if (!response.ok) {
    throw new FeedError(`robots.txt de ${new URL(origin).host} respondió ${response.status}`);
  }
  return parseRobots(await response.text());
}

export function assertAllowed(robots: Robots, feedUrl: string) {
  const { pathname, search } = new URL(feedUrl);
  if (!isAllowed(robots, ROBOTS_TOKEN, pathname + search)) {
    throw new RobotsDisallowedError(`robots.txt no permite leer ${pathname}`);
  }
}

/** Conditional GET of a feed (ETag / Last-Modified) with timeout and size limit. */
export async function fetchFeed(
  url: string,
  validators: CacheValidators,
  fetchImpl: FetchLike = fetch,
): Promise<FeedResponse> {
  const headers: Record<string, string> = {
    Accept: "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8",
  };
  if (validators.etag) headers["If-None-Match"] = validators.etag;
  if (validators.lastModified) headers["If-Modified-Since"] = validators.lastModified;

  const response = await get(fetchImpl, url, headers);
  if (response.status === 304) return { status: "not-modified" };
  if (!response.ok) throw new FeedError(`El feed respondió ${response.status}`);

  const length = Number(response.headers.get("content-length") ?? 0);
  if (length > MAX_FEED_BYTES) throw new FeedError("El feed es demasiado grande");
  const body = await response.text();
  if (body.length > MAX_FEED_BYTES) throw new FeedError("El feed es demasiado grande");

  return {
    status: "ok",
    body,
    etag: response.headers.get("etag"),
    lastModified: response.headers.get("last-modified"),
  };
}

/** Runs `task` over `items` with at most `limit` in flight; results keep the input order. */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = { status: "fulfilled", value: await task(items[index]) };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
