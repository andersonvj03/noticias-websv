import { connection } from "next/server";
import type { DepartmentOption } from "@/components/filters/filter-actions";
import type { FeedQuery } from "@/components/map/news-store";
import { listNews } from "@/db/queries/news";
import { barsToSpan, hoursToBars } from "@/lib/filters/hours";
import { parseFilters } from "@/lib/filters/schema";
import { parseNewsQuery } from "@/lib/validation/news-query";
import type { NewsPage } from "@/types/news";
import { NewsFeed } from "./NewsFeed";

type SearchParams = Record<string, string | string[] | undefined>;

/** The feed query a URL asks for (feature 008 filters), on the "En el mapa" tab. */
function queryFrom(searchParams: SearchParams): FeedQuery {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  const { categories, department, hours } = parseFilters(params);
  return { tab: "map", department, categories, hours };
}

/** First page for `query` and the clock it was read with. */
async function loadFirstPage(
  query: FeedQuery,
): Promise<{ initial: NewsPage | null; renderedAt: number }> {
  await connection();
  const renderedAt = Date.now();
  const params = new URLSearchParams({ scope: query.tab, limit: "30" });
  if (query.department) params.set("department", query.department);
  if (query.categories.length) params.set("category", query.categories.join(","));
  if (query.hours) {
    const span = barsToSpan(hoursToBars(query.hours.from, query.hours.to, renderedAt), renderedAt);
    params.set("since", new Date(span.since).toISOString());
    if (span.until !== null) params.set("until", new Date(span.until).toISOString());
  }
  const parsed = parseNewsQuery(params, new Date(renderedAt));
  if (!parsed.ok) return { initial: null, renderedAt };
  try {
    return { initial: await listNews(parsed.query), renderedAt };
  } catch {
    // No database (CI builds) or a transient error: the client loads the page itself.
    return { initial: null, renderedAt };
  }
}

/**
 * First page of the feed rendered on the server (fast first paint, indexable headlines),
 * already filtered as the URL says. It streams inside a Suspense boundary at request time.
 */
export async function FirstFeedPage({
  searchParams,
  departments,
}: {
  searchParams: Promise<SearchParams>;
  departments: DepartmentOption[];
}) {
  const query = queryFrom(await searchParams);
  const { initial, renderedAt } = await loadFirstPage(query);
  // Relative times ("hace 12 min") are rendered against `renderedAt` on both sides.
  return (
    <NewsFeed
      initial={initial}
      initialQuery={query}
      renderedAt={renderedAt}
      departments={departments}
    />
  );
}
