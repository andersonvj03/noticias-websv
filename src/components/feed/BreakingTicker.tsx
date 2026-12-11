"use client";

import { useEffect, useState } from "react";
import { useNewsStore } from "@/components/map/news-store";
import { formatClock } from "@/lib/format-time";
import type { NewsItem } from "@/types/news";

const ROTATE_MS = 6000;
/** Scroll speed of the marquee, independent of how many headlines there are. */
const PX_PER_SECOND = 60;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

function Headline({ item, hidden = false }: { item: NewsItem; hidden?: boolean }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={hidden ? -1 : undefined}
      className="inline-flex items-baseline gap-2 px-4 whitespace-nowrap hover:underline focus-visible:underline"
    >
      <time dateTime={item.publishedAt} className="font-mono text-[0.7rem] text-alert">
        {formatClock(item.publishedAt)}
      </time>
      <span className="text-sm text-fg">{item.title}</span>
      <span className="font-mono text-[0.65rem] text-muted">{item.source.name}</span>
    </a>
  );
}

/**
 * "Última hora": the news of the last 30 minutes scrolling under the header (feature 007).
 * Pauses on hover or keyboard focus; with reduced motion it shows one headline at a time,
 * rotating every 6 s. Hidden when there is nothing that recent.
 */
export function BreakingTicker() {
  const items = useNewsStore((s) => s.breaking);
  const reduced = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!reduced || paused || items.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % items.length), ROTATE_MS);
    return () => clearInterval(timer);
  }, [reduced, paused, items.length]);

  if (items.length === 0) return null;
  const current = items[index % items.length];
  // Rough width of the strip, to keep the speed constant.
  const seconds = Math.max(
    20,
    items.reduce((n, i) => n + i.title.length * 7 + 140, 0) / PX_PER_SECOND,
  );

  return (
    <section
      aria-label="Última hora"
      data-testid="breaking-ticker"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
      className="group flex items-stretch overflow-hidden border-b border-line bg-surface"
    >
      <h2 className="flex shrink-0 items-center gap-2 bg-alert px-3 font-mono text-[0.65rem] font-medium tracking-widest text-white uppercase">
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-white motion-safe:animate-pulse"
        />
        Última hora
      </h2>
      {reduced ? (
        <div className="flex min-w-0 flex-1 items-center py-2">
          <Headline item={current} />
          <span className="sr-only">
            ({(index % items.length) + 1} de {items.length})
          </span>
        </div>
      ) : (
        <div className="relative min-w-0 flex-1 overflow-hidden py-2">
          <div
            className="flex w-max animate-[ticker_var(--ticker-duration)_linear_infinite] group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]"
            style={{ "--ticker-duration": `${seconds}s` } as React.CSSProperties}
          >
            <ul className="flex">
              {items.map((item) => (
                <li key={item.id}>
                  <Headline item={item} />
                </li>
              ))}
            </ul>
            {/* Second copy for a seamless loop; hidden from assistive tech and the tab order. */}
            <ul className="flex" aria-hidden="true">
              {items.map((item) => (
                <li key={item.id}>
                  <Headline item={item} hidden />
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
