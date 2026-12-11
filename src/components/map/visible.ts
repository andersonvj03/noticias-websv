import { hoursToBars, barsToSpan } from "@/lib/filters/hours";
import type { NewsFeature } from "@/types/news";
import type { useNewsStore } from "./news-store";

type NewsState = ReturnType<typeof useNewsStore.getState>;

export interface VisibleContext {
  categories: ReadonlySet<string> | null;
  department: string | null;
  since: number;
  until: number;
}

/** What the map shows given the filters, the selected department and the replay clock. */
export function visibleContext(
  state: Pick<NewsState, "filters" | "playback" | "now">,
  department: string | null,
): VisibleContext {
  const { filters, playback, now } = state;
  const span = filters.hours
    ? barsToSpan(hoursToBars(filters.hours.from, filters.hours.to, now), now)
    : { since: -Infinity, until: null };
  const until = Math.min(span.until ?? Infinity, playback.clock ?? Infinity);
  return {
    categories: filters.categories.length ? new Set(filters.categories) : null,
    department,
    since: span.since,
    until,
  };
}

export function isVisible(f: NewsFeature, ctx: VisibleContext, ignoreDepartment = false) {
  const p = f.properties;
  if (ctx.categories && !ctx.categories.has(p.category)) return false;
  if (!ignoreDepartment && ctx.department && p.departmentCode !== ctx.department) return false;
  const t = Date.parse(p.publishedAt);
  return t >= ctx.since && t <= ctx.until;
}

/** The `visibleNews` selector of the plan: located news that pass every filter. */
export function visibleNews(
  items: Iterable<NewsFeature>,
  ctx: VisibleContext,
  ignoreDepartment = false,
): NewsFeature[] {
  const out: NewsFeature[] = [];
  for (const f of items) if (isVisible(f, ctx, ignoreDepartment)) out.push(f);
  return out;
}
