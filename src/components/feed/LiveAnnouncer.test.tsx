import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNewsStore } from "@/components/map/news-store";
import type { NewsItem } from "@/types/news";
import { ANNOUNCE_EVERY_MS, LiveAnnouncer, announcement } from "./LiveAnnouncer";

const item = (id: string): NewsItem => ({
  id,
  title: `Titular ${id}`,
  summary: null,
  url: `https://example.com/${id}`,
  imageUrl: null,
  category: "otros",
  publishedAt: new Date().toISOString(),
  detectedAt: new Date().toISOString(),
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

beforeEach(() => {
  vi.useFakeTimers();
  useNewsStore.setState({ liveCount: 0, lastLive: null, breaking: [] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("LiveAnnouncer", () => {
  it("words one or several arrivals", () => {
    expect(announcement(1, "Sismo en la costa")).toBe("Nueva noticia: Sismo en la costa");
    expect(announcement(4, "x")).toBe("4 noticias nuevas");
  });

  it("announces at most once every 30 s, grouping what arrived meanwhile", () => {
    render(<LiveAnnouncer />);
    const region = screen.getByTestId("live-announcer");
    expect(region.getAttribute("aria-live")).toBe("polite");

    act(() => useNewsStore.getState().addLive(item("a")));
    act(() => vi.advanceTimersByTime(0));
    expect(region.textContent).toBe("Nueva noticia: Titular a");

    act(() => {
      useNewsStore.getState().addLive(item("b"));
      useNewsStore.getState().addLive(item("c"));
    });
    act(() => vi.advanceTimersByTime(ANNOUNCE_EVERY_MS - 1000));
    expect(region.textContent).toBe("Nueva noticia: Titular a");
    act(() => vi.advanceTimersByTime(1000));
    expect(region.textContent).toBe("2 noticias nuevas");
  });
});
