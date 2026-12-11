"use client";

import { useVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { useMapStore } from "@/components/map/map-store";
import { feedKey, useNewsStore, type FeedTab } from "@/components/map/news-store";
import type { NewsItem, NewsPage } from "@/types/news";
import { NewsCard } from "./NewsCard";

const PAGE_SIZE = 30;
/** Above this many items the list is virtualized (spec 007: mobile performance). */
const VIRTUALIZE_FROM = 100;
const POLL_MS = 60_000;
const TABS: { id: FeedTab; label: string }[] = [
  { id: "map", label: "En el mapa" },
  { id: "national", label: "Nacional" },
];

function pageUrl(tab: FeedTab, department: string | null, cursor: string | null) {
  const params = new URLSearchParams({ scope: tab, limit: String(PAGE_SIZE) });
  if (department) params.set("department", department);
  if (cursor) params.set("cursor", cursor);
  return `/api/news?${params}`;
}

async function fetchPage(url: string): Promise<NewsPage> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`GET ${url} → ${response.status}`);
  return (await response.json()) as NewsPage;
}

interface NewsFeedProps {
  /** First page rendered on the server ("En el mapa", whole country), or `null`. */
  initial: NewsPage | null;
  /** Server clock used for the first render, so relative times hydrate identically. */
  renderedAt: number;
  departmentNames: Record<string, string>;
}

/**
 * The live news list (feature 007): tabs, department filter, infinite scroll by cursor,
 * "N noticias nuevas ↑" and highlighting of the map point on hover/focus.
 */
export function NewsFeed({ initial, renderedAt, departmentNames }: NewsFeedProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const selectedArea = useMapStore((s) => s.selectedArea);
  const selectArea = useMapStore((s) => s.selectArea);
  const department = selectedArea?.code.slice(0, 7) ?? null;
  const feed = useNewsStore((s) => s.feed);
  const storeNow = useNewsStore((s) => s.now);
  const liveStatus = useNewsStore((s) => s.status);

  // Until the store has the server page, render it as is (same markup as the server).
  const initialKey = feedKey("map", null);
  const usesInitial = initial !== null && !feed.seeded;
  const items = usesInitial && initial ? initial.items : feed.items;
  const now = usesInitial ? renderedAt : storeNow;

  useEffect(() => {
    const store = useNewsStore.getState();
    store.feedReset(store.feed.tab, department);
  }, [department]);

  // Seed the store with the server page once.
  useEffect(() => {
    const { feed: current, feedAppend } = useNewsStore.getState();
    if (initial && !current.seeded && current.key === initialKey) {
      feedAppend(initialKey, initial);
    }
  }, [initial, initialKey]);

  const loadMore = useCallback(async () => {
    const { feed: current, feedLoading, feedAppend, feedFailed } = useNewsStore.getState();
    if (current.status === "loading" || current.done) return;
    const { key, tab, department: dep, cursor } = current;
    feedLoading(key);
    try {
      feedAppend(key, await fetchPage(pageUrl(tab, dep, cursor)));
    } catch {
      feedFailed(key);
    }
  }, []);

  // A new query starts empty: load its first page.
  useEffect(() => {
    if (feed.items.length === 0 && !feed.done && feed.status === "idle" && !usesInitial) {
      void loadMore();
    }
  }, [feed.key, feed.items.length, feed.done, feed.status, usesInitial, loadMore]);

  // Infinite scroll.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    const root = scrollRef.current;
    if (!sentinel || !root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMore();
      },
      { root, rootMargin: "400px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadMore, feed.key]);

  // Without Realtime, re-read the newest page every minute (and once when it comes back).
  useEffect(() => {
    const refreshHead = async () => {
      const { key, tab, department: dep } = useNewsStore.getState().feed;
      try {
        const page = await fetchPage(pageUrl(tab, dep, null));
        useNewsStore.getState().feedHead(key, page.items);
      } catch {
        // The next poll retries.
      }
    };
    if (liveStatus === "live") {
      void refreshHead();
      return;
    }
    const timer = setInterval(() => void refreshHead(), POLL_MS);
    return () => clearInterval(timer);
  }, [liveStatus]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) useNewsStore.getState().setAtTop(el.scrollTop < 48);
  };

  const showPending = () => {
    useNewsStore.getState().showPending();
    scrollRef.current?.scrollTo({ top: 0 });
  };

  const setTab = (tab: FeedTab) => useNewsStore.getState().feedReset(tab, department);
  const departmentName = department ? (departmentNames[department] ?? department) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2 md:px-6">
        <div role="tablist" aria-label="Tipo de noticias" className="flex gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`feed-tab-${t.id}`}
              aria-selected={feed.tab === t.id}
              aria-controls="feed-list"
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                const next = TABS[(TABS.findIndex((x) => x.id === t.id) + 1) % TABS.length];
                setTab(next.id);
                document.getElementById(`feed-tab-${next.id}`)?.focus();
              }}
              tabIndex={feed.tab === t.id ? 0 : -1}
              className="rounded-full px-3 py-1 text-xs font-medium text-muted transition-colors hover:text-fg aria-selected:bg-fg aria-selected:text-bg"
            >
              {t.label}
            </button>
          ))}
        </div>
        {departmentName && (
          <button
            type="button"
            onClick={() => selectArea(null)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-accent bg-accent/10 px-2.5 py-1 text-xs text-fg transition-colors hover:bg-accent/20"
          >
            {departmentName}
            <span aria-hidden="true">✕</span>
            <span className="sr-only">: quitar el filtro de departamento</span>
          </button>
        )}
      </div>

      <div className="relative min-h-0 flex-1">
        {feed.pending.length > 0 && (
          <button
            type="button"
            onClick={showPending}
            className="absolute top-2 left-1/2 z-10 -translate-x-1/2 rounded-full bg-accent px-3 py-1.5 text-xs font-medium text-bg shadow-lg"
          >
            {feed.pending.length === 1
              ? "1 noticia nueva"
              : `${feed.pending.length} noticias nuevas`}{" "}
            <span aria-hidden="true">↑</span>
          </button>
        )}
        <div
          ref={scrollRef}
          id="feed-list"
          role="tabpanel"
          aria-labelledby={`feed-tab-${feed.tab}`}
          onScroll={onScroll}
          className="h-full overflow-y-auto overscroll-contain"
        >
          {items.length > VIRTUALIZE_FROM ? (
            <VirtualList items={items} scrollRef={scrollRef} now={now} names={departmentNames} />
          ) : (
            <ul className="divide-y divide-line">
              {items.map((item) => (
                <li key={item.id}>
                  <NewsCard item={item} now={now} place={placeOf(item, departmentNames)} />
                </li>
              ))}
            </ul>
          )}
          <FeedStatus
            empty={items.length === 0}
            status={feed.status}
            done={feed.done && !usesInitial}
            tab={feed.tab}
            departmentName={departmentName}
            onRetry={() => void loadMore()}
          />
          <div ref={sentinelRef} aria-hidden="true" className="h-px" />
        </div>
      </div>
    </div>
  );
}

function placeOf(item: NewsItem, names: Record<string, string>) {
  return item.geo.departmentCode ? (names[item.geo.departmentCode] ?? null) : null;
}

function VirtualList({
  items,
  scrollRef,
  now,
  names,
}: {
  items: NewsItem[];
  scrollRef: RefObject<HTMLDivElement | null>;
  now: number;
  names: Record<string, string>;
}) {
  // TanStack Virtual returns new functions each render by design; React Compiler skips it.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 116,
    overscan: 8,
    getItemKey: (index) => items[index].id,
  });
  return (
    <ul className="relative" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((row) => {
        const item = items[row.index];
        return (
          <li
            key={row.key}
            data-index={row.index}
            ref={virtualizer.measureElement}
            className="absolute inset-x-0 top-0 border-b border-line"
            style={{ transform: `translateY(${row.start}px)` }}
          >
            <NewsCard item={item} now={now} place={placeOf(item, names)} />
          </li>
        );
      })}
    </ul>
  );
}

function FeedStatus({
  empty,
  status,
  done,
  tab,
  departmentName,
  onRetry,
}: {
  empty: boolean;
  status: "idle" | "loading" | "error";
  done: boolean;
  tab: FeedTab;
  departmentName: string | null;
  onRetry: () => void;
}) {
  if (status === "error") {
    return (
      <p className="px-4 py-4 text-sm text-muted md:px-6">
        No se pudieron cargar las noticias.{" "}
        <button type="button" onClick={onRetry} className="text-fg underline underline-offset-2">
          Reintentar
        </button>
      </p>
    );
  }
  if (status === "loading" || (empty && !done)) {
    return (
      <p role="status" className="px-4 py-4 font-mono text-xs text-muted md:px-6">
        Cargando noticias…
      </p>
    );
  }
  if (empty) {
    const where = departmentName ? ` en ${departmentName}` : "";
    const message =
      tab === "map"
        ? `No hay noticias ubicadas${where} en las últimas 24 horas.`
        : departmentName
          ? "Las noticias nacionales no tienen departamento: quita el filtro para verlas."
          : "No hay noticias nacionales en las últimas 24 horas.";
    return <p className="px-4 py-6 text-sm text-muted md:px-6">{message}</p>;
  }
  if (done) {
    return (
      <p className="px-4 py-4 text-center font-mono text-[0.65rem] tracking-widest text-muted uppercase md:px-6">
        Eso es todo en las últimas 24 horas
      </p>
    );
  }
  return null;
}
