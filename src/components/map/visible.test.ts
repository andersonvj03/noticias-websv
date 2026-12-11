import { beforeEach, describe, expect, it } from "vitest";
import { stepClock } from "@/components/filters/use-playback";
import type { NewsFeature, NewsItem } from "@/types/news";
import { useNewsStore } from "./news-store";
import { visibleContext, visibleNews } from "./visible";

// 11:20 in El Salvador.
const NOW = Date.parse("2026-12-11T17:20:00Z");
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

function feature(
  id: string,
  minutes: number,
  category = "clima",
  department = "SLV.010",
): NewsFeature {
  return {
    type: "Feature",
    id,
    geometry: { type: "Point", coordinates: [-89.2, 13.7] },
    properties: {
      title: id,
      url: `https://example.com/${id}`,
      category: category as NewsFeature["properties"]["category"],
      publishedAt: ago(minutes),
      sourceName: "Medio",
      geoLevel: "departamento",
      departmentCode: department,
      municipalityCode: null,
      districtCode: null,
    },
  };
}

const items = [
  feature("a", 10, "clima"),
  feature("b", 70, "seguridad"),
  feature("c", 200, "clima", "SLV.009"),
];
const idle = { status: "idle" as const, speed: 1 as const, clock: null, from: 0, to: 0, queue: [] };
const ids = (fs: NewsFeature[]) => fs.map((f) => String(f.id));

describe("visibleNews", () => {
  it("shows everything without filters", () => {
    const ctx = visibleContext(
      { filters: { categories: [], hours: null }, playback: idle, now: NOW },
      null,
    );
    expect(ids(visibleNews(items, ctx))).toEqual(["a", "b", "c"]);
  });

  it("combines categories, department and hours; counts can ignore the department", () => {
    const ctx = visibleContext(
      { filters: { categories: ["clima"], hours: null }, playback: idle, now: NOW },
      "SLV.010",
    );
    expect(ids(visibleNews(items, ctx))).toEqual(["a"]);
    expect(ids(visibleNews(items, ctx, true))).toEqual(["a", "c"]);

    // 10:00–11:00 (hasta excluded) only holds "b" (10:10).
    const hours = visibleContext(
      { filters: { categories: [], hours: { from: 10, to: 11 } }, playback: idle, now: NOW },
      null,
    );
    expect(ids(visibleNews(items, hours))).toEqual(["b"]);
  });

  it("hides what the replay clock has not reached", () => {
    const ctx = visibleContext(
      {
        filters: { categories: [], hours: null },
        playback: { ...idle, status: "playing", clock: NOW - 60 * 60_000 },
        now: NOW,
      },
      null,
    );
    expect(ids(visibleNews(items, ctx))).toEqual(["b", "c"]);
  });
});

describe("replay", () => {
  const item = { id: "live", title: "En vivo", publishedAt: ago(0) } as NewsItem;

  beforeEach(() => {
    useNewsStore.setState({ playback: idle, liveCount: 0, breaking: [] });
  });

  it("covers the span in 20 s at ×1 and 10 s at ×2", () => {
    const span = { from: 0, to: 24 * 3_600_000 };
    expect(stepClock(0, 10_000, span, 1)).toBe(12 * 3_600_000);
    expect(stepClock(0, 10_000, span, 2)).toBe(span.to);
  });

  it("holds live news while replaying and releases them at the end", () => {
    const store = useNewsStore.getState;
    store().startPlayback(NOW - 3_600_000, NOW);
    store().addLive({
      ...item,
      summary: null,
      url: "https://example.com/live",
      imageUrl: null,
      category: "otros",
      detectedAt: ago(0),
      source: { id: "s", name: "Medio" },
      geo: {
        level: "nacional",
        confidence: 0,
        departmentCode: null,
        municipalityCode: null,
        districtCode: null,
        point: null,
      },
    });
    expect(store().playback.queue).toHaveLength(1);
    expect(store().liveCount).toBe(0);
    store().stopPlayback();
    expect(store().playback).toMatchObject({ status: "idle", clock: null, queue: [] });
    expect(store().liveCount).toBe(1);
  });
});
