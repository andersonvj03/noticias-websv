import { beforeEach, describe, expect, it } from "vitest";
import type { NewsItem } from "@/types/news";
import { feedKey, useNewsStore, type FeedQuery } from "./news-store";

const q = (tab: FeedQuery["tab"], department: string | null = null): FeedQuery => ({
  tab,
  department,
  categories: [],
  hours: null,
});

const NOW = Date.parse("2026-12-11T18:00:00Z");
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();

function item(id: string, minutes: number, located = true, department = "SLV.010"): NewsItem {
  return {
    id,
    title: `Noticia ${id}`,
    summary: null,
    url: `https://example.com/${id}`,
    imageUrl: null,
    category: "politica",
    publishedAt: minutesAgo(minutes),
    detectedAt: minutesAgo(minutes),
    source: { id: "s", name: "Medio" },
    geo: located
      ? {
          level: "departamento",
          confidence: 1,
          departmentCode: department,
          municipalityCode: null,
          districtCode: null,
          point: [-89.2, 13.7],
        }
      : {
          level: "nacional",
          confidence: 0,
          departmentCode: null,
          municipalityCode: null,
          districtCode: null,
          point: null,
        },
  };
}

const store = () => useNewsStore.getState();
const ids = (items: NewsItem[]) => items.map((i) => i.id);

beforeEach(() => {
  useNewsStore.setState({
    items: new Map(),
    arrivals: new Map(),
    loaded: true,
    now: NOW,
    breaking: [],
    highlightId: null,
    focusRequest: null,
  });
  store().feedReset(q("national")); // force a fresh state
  store().feedReset(q("map"));
});

describe("feed", () => {
  it("appends pages without duplicates and drops answers for an old query", () => {
    const key = feedKey(q("map"));
    store().feedAppend(key, { items: [item("a", 1), item("b", 2)], nextCursor: "c1" });
    store().feedAppend(key, { items: [item("b", 2), item("c", 3)], nextCursor: null });
    store().feedAppend(feedKey(q("national")), { items: [item("x", 1)], nextCursor: null });
    expect(ids(store().feed.items)).toEqual(["a", "b", "c"]);
    expect(store().feed.done).toBe(true);
  });

  it("puts live news on top when the reader is at the top", () => {
    store().feedAppend(store().feed.key, { items: [item("a", 5)], nextCursor: null });
    store().addLive(item("new", 0), NOW);
    expect(ids(store().feed.items)).toEqual(["new", "a"]);
  });

  it("holds live news in `pending` while the reader is further down", () => {
    store().feedAppend(store().feed.key, { items: [item("a", 5)], nextCursor: null });
    store().setAtTop(false);
    store().addLive(item("n1", 1), NOW);
    store().addLive(item("n2", 0), NOW);
    expect(ids(store().feed.items)).toEqual(["a"]);
    expect(ids(store().feed.pending)).toEqual(["n2", "n1"]);
    store().showPending();
    expect(ids(store().feed.items)).toEqual(["n2", "n1", "a"]);
    expect(store().feed.pending).toEqual([]);
  });

  it("only takes live news of the current tab and department", () => {
    store().feedReset(q("map", "SLV.009"));
    store().addLive(item("other-dep", 0), NOW);
    store().addLive(item("national", 0, false), NOW);
    store().addLive(item("here", 0, true, "SLV.009"), NOW);
    expect(ids(store().feed.items)).toEqual(["here"]);
    // Every live item still reaches the map (when located) and the ticker.
    expect([...store().items.keys()].sort()).toEqual(["here", "other-dep"]);
    expect(store().breaking).toHaveLength(3);
  });

  it("treats re-fetched head items it had not seen as live, once", () => {
    const key = store().feed.key;
    store().feedAppend(key, { items: [item("a", 5)], nextCursor: null });
    store().feedHead(key, [item("b", 1), item("a", 5)]);
    store().feedHead(key, [item("b", 1), item("a", 5)]);
    expect(ids(store().feed.items)).toEqual(["b", "a"]);
  });
});

describe("breaking news ticker", () => {
  it("keeps the last 30 min, newest first, and drops them as time passes", () => {
    store().mergeBreaking([item("old", 40), item("a", 20), item("b", 5)], NOW);
    expect(ids(store().breaking)).toEqual(["b", "a"]);
    store().tick(NOW + 12 * 60_000);
    expect(ids(store().breaking)).toEqual(["b"]);
  });
});
