import { connection } from "next/server";
import { listNews } from "@/db/queries/news";
import { parseNewsQuery } from "@/lib/validation/news-query";
import type { NewsPage } from "@/types/news";
import { NewsFeed } from "./NewsFeed";

/** First page ("En el mapa", whole country) and the clock it was read with. */
async function loadFirstPage(): Promise<{ initial: NewsPage | null; renderedAt: number }> {
  await connection();
  const renderedAt = Date.now();
  const parsed = parseNewsQuery(
    new URLSearchParams({ scope: "map", limit: "30" }),
    new Date(renderedAt),
  );
  if (!parsed.ok) return { initial: null, renderedAt };
  try {
    return { initial: await listNews(parsed.query), renderedAt };
  } catch {
    // No database (CI builds) or a transient error: the client loads the page itself.
    return { initial: null, renderedAt };
  }
}

/**
 * First page of the feed rendered on the server (fast first paint, indexable headlines).
 * It streams inside a Suspense boundary at request time.
 */
export async function FirstFeedPage({
  departmentNames,
}: {
  departmentNames: Record<string, string>;
}) {
  const { initial, renderedAt } = await loadFirstPage();
  // Relative times ("hace 12 min") are rendered against `renderedAt` on both sides.
  return <NewsFeed initial={initial} renderedAt={renderedAt} departmentNames={departmentNames} />;
}
