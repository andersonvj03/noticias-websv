import { beforeEach, describe, expect, it } from "vitest";
import type { NewsFeature } from "@/types/news";
import { ageOf, countByDepartment, pulseData, toMapData, PULSE_STAGGER_MS } from "./news-data";
import { useNewsStore } from "./news-store";

const NOW = Date.parse("2026-12-11T18:00:00Z");
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();

function news(id: string, minutes: number, department = "SLV.010"): NewsFeature {
  return {
    type: "Feature",
    id,
    geometry: { type: "Point", coordinates: [-89.2, 13.7] },
    properties: {
      title: `Noticia ${id}`,
      url: `https://example.com/${id}`,
      category: "seguridad",
      publishedAt: minutesAgo(minutes),
      sourceName: "Medio",
      geoLevel: "departamento",
      departmentCode: department,
      municipalityCode: null,
      districtCode: null,
    },
  };
}
const fc = (...features: NewsFeature[]) => ({ type: "FeatureCollection" as const, features });

beforeEach(() => {
  useNewsStore.setState({
    items: new Map(),
    arrivals: new Map(),
    status: "connecting",
    loaded: false,
    now: NOW,
  });
});

describe("news store", () => {
  it("the first load does not pulse; later unseen items do", () => {
    const store = useNewsStore.getState();
    store.mergeWindow(fc(news("a", 5), news("b", 60)), { live: true, now: NOW });
    expect(useNewsStore.getState().arrivals.size).toBe(0);

    store.mergeWindow(fc(news("a", 5), news("c", 1)), { live: true, now: NOW });
    const { items, arrivals } = useNewsStore.getState();
    expect([...items.keys()].sort()).toEqual(["a", "b", "c"]);
    expect([...arrivals.keys()]).toEqual(["c"]);
  });

  it("never duplicates an item that arrives by Realtime and again by polling", () => {
    const store = useNewsStore.getState();
    store.mergeWindow(fc(news("a", 5)), { live: false, now: NOW });
    store.add(news("b", 0), NOW);
    store.add(news("b", 0), NOW);
    store.mergeWindow(fc(news("a", 5), news("b", 0)), { live: true, now: NOW });
    const { items, arrivals } = useNewsStore.getState();
    expect(items.size).toBe(2);
    expect(arrivals.size).toBe(1);
  });

  it("staggers the pulse of a burst", () => {
    const store = useNewsStore.getState();
    store.mergeWindow(fc(), { live: false, now: NOW });
    store.mergeWindow(fc(news("a", 1), news("b", 1), news("c", 1)), { live: true, now: NOW });
    expect([...useNewsStore.getState().arrivals.values()]).toEqual([
      NOW,
      NOW + PULSE_STAGGER_MS,
      NOW + 2 * PULSE_STAGGER_MS,
    ]);
  });

  it("ignores items older than 24 h and drops them as the clock moves", () => {
    const store = useNewsStore.getState();
    store.mergeWindow(fc(news("old", 25 * 60), news("a", 23 * 60 + 50)), { live: false, now: NOW });
    expect([...useNewsStore.getState().items.keys()]).toEqual(["a"]);
    store.tick(NOW + 20 * 60_000);
    expect(useNewsStore.getState().items.size).toBe(0);
  });
});

describe("derived map data", () => {
  it("classifies age: new under 30 min, old over 6 h", () => {
    expect(ageOf(minutesAgo(29), NOW)).toBe("new");
    expect(ageOf(minutesAgo(31), NOW)).toBe("normal");
    expect(ageOf(minutesAgo(6 * 60 + 1), NOW)).toBe("old");
  });

  it("puts the uuid and age in the properties (MapLibre drops string ids)", () => {
    const data = toMapData([news("a", 5)], NOW);
    expect(data.features[0].properties).toMatchObject({ id: "a", age: "new" });
  });

  it("counts the last 24 h per department", () => {
    const counts = countByDepartment(
      [news("a", 5), news("b", 10), news("c", 10, "SLV.009"), news("d", 25 * 60)],
      NOW,
    );
    expect(Object.fromEntries(counts)).toEqual({ "SLV.010": 2, "SLV.009": 1 });
  });

  it("pulses each arrival for two cycles", () => {
    const items = new Map([["a", news("a", 0)]]);
    expect(pulseData(items, new Map([["a", NOW]]), NOW + 750).features[0].properties.t).toBe(0.5);
    expect(pulseData(items, new Map([["a", NOW]]), NOW + 3000).features).toHaveLength(0);
    expect(pulseData(items, new Map([["a", NOW + 150]]), NOW).features).toHaveLength(0);
  });
});
