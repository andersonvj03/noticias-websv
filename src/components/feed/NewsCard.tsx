"use client";

import { memo } from "react";
import { useNewsStore } from "@/components/map/news-store";
import { CATEGORIES, categoryColorVar } from "@/lib/categories";
import { formatAgo, formatClock } from "@/lib/format-time";
import type { NewsItem } from "@/types/news";

const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.label]));

interface NewsCardProps {
  item: NewsItem;
  /** Department name, or `null` for national news. */
  place: string | null;
  now: number;
}

/**
 * One news item in the feed: category chip, place, headline (link to the outlet), outlet and
 * time. Hover or focus highlights its point on the map; "Ver en el mapa" flies there.
 */
export const NewsCard = memo(function NewsCard({ item, place, now }: NewsCardProps) {
  const located = item.geo.point !== null;
  const highlight = (on: boolean) =>
    located && useNewsStore.getState().setHighlight(on ? item.id : null);

  return (
    <article
      aria-labelledby={`news-${item.id}`}
      data-news-id={item.id}
      onMouseEnter={() => highlight(true)}
      onMouseLeave={() => highlight(false)}
      onFocus={() => highlight(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) highlight(false);
      }}
      className="group/card relative border-l-2 py-3 pr-4 pl-3 transition-colors hover:bg-bg/60 focus-within:bg-bg/60 md:pr-6"
      style={{ borderLeftColor: categoryColorVar(item.category) }}
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[0.62rem] tracking-widest text-muted uppercase">
        <span className="inline-flex items-center gap-1.5 text-fg">
          <span
            aria-hidden="true"
            className="inline-block size-2 rounded-full"
            style={{ backgroundColor: categoryColorVar(item.category) }}
          />
          {CATEGORY_LABEL[item.category]}
        </span>
        <span aria-hidden="true">·</span>
        <span>{place ?? "Nacional"}</span>
      </p>
      <h3
        id={`news-${item.id}`}
        className="mt-1.5 font-display text-[0.98rem] leading-snug font-semibold"
      >
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline-offset-2 hover:underline focus-visible:underline"
        >
          {item.title}
          <span className="sr-only"> (se abre en {item.source.name}, en una pestaña nueva)</span>
        </a>
      </h3>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <p className="font-mono text-[0.68rem] text-muted">
          <span className="text-fg/90">{item.source.name}</span> ·{" "}
          <time dateTime={item.publishedAt} title={formatClock(item.publishedAt)}>
            {formatAgo(item.publishedAt, now)}
          </time>
        </p>
        {located && (
          <button
            type="button"
            onClick={() => useNewsStore.getState().requestFocus(item.id)}
            className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[0.7rem] text-fg transition-colors hover:border-accent focus-visible:border-accent"
          >
            Ver en el mapa
            <span className="sr-only">: {item.title}</span>
          </button>
        )}
      </div>
    </article>
  );
});
