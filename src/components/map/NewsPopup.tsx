import { CATEGORIES, categoryColorVar } from "@/lib/categories";
import { formatNewsTime } from "@/lib/format-time";
import type { MapNewsProperties } from "./news-data";

const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.label]));

/** Card shown when a news point is opened: headline, outlet, category, local time, link. */
export function NewsPopup({ news, now }: { news: MapNewsProperties; now: number }) {
  return (
    <article className="flex w-64 flex-col gap-2 text-fg" aria-label={news.title}>
      <p className="flex items-center gap-1.5 font-mono text-[0.62rem] tracking-widest text-muted uppercase">
        <span
          aria-hidden="true"
          className="inline-block size-2 rounded-full"
          style={{ backgroundColor: categoryColorVar(news.category) }}
        />
        {CATEGORY_LABEL[news.category]}
        {news.age === "new" && <span className="rounded-sm bg-live/15 px-1 text-live">Nuevo</span>}
      </p>
      <h3 className="font-display text-base leading-snug font-semibold">{news.title}</h3>
      <p className="text-xs text-muted">
        <span className="text-fg">{news.sourceName}</span> ·{" "}
        <time dateTime={news.publishedAt}>{formatNewsTime(news.publishedAt, now)}</time>
      </p>
      <a
        href={news.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 self-start rounded-full border border-line px-3 py-1.5 text-xs font-medium text-fg transition-colors hover:border-accent focus-visible:border-accent"
      >
        Leer en {news.sourceName}
        <span className="sr-only"> (se abre en una pestaña nueva)</span>
      </a>
    </article>
  );
}
