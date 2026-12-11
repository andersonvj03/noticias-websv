import { describe, expect, it } from "vitest";
import { encodeCursor } from "@/lib/news-cursor";
import { parseNewsQuery } from "./news-query";

const NOW = new Date("2026-12-10T18:00:00Z");
const parse = (qs: string) => parseNewsQuery(new URLSearchParams(qs), NOW);
const ok = (qs: string) => {
  const result = parse(qs);
  if (!result.ok) throw new Error(`expected valid query, got: ${result.error}`);
  return result.query;
};
const error = (qs: string) => {
  const result = parse(qs);
  if (result.ok) throw new Error(`expected an error for "${qs}"`);
  return result.error;
};

describe("parseNewsQuery", () => {
  it("defaults to the last 24 h, JSON, 50 items, no filters", () => {
    const q = ok("");
    expect(q.format).toBe("json");
    expect(q.until).toEqual(NOW);
    expect(q.since).toEqual(new Date("2026-12-09T18:00:00Z"));
    expect(q.limit).toBe(50);
    expect(q.categories).toEqual([]);
    expect(q.department).toBeNull();
    expect(q.scope).toBe("all");
    expect(q.cursor).toBeNull();
  });

  it("accepts repeated and comma-separated categories, without duplicates", () => {
    expect(ok("category=salud&category=clima,salud").categories).toEqual(["salud", "clima"]);
  });

  it("accepts an explicit range, department and limit", () => {
    const q = ok(
      "since=2026-12-01T00:00:00-06:00&until=2026-12-02T00:00:00Z&department=SLV.010&limit=100",
    );
    expect(q.since).toEqual(new Date("2026-12-01T06:00:00Z"));
    expect(q.department).toBe("SLV.010");
    expect(q.limit).toBe(100);
  });

  it("accepts the feed scopes; GeoJSON is always `map`", () => {
    expect(ok("scope=national").scope).toBe("national");
    expect(ok("scope=map").scope).toBe("map");
    expect(ok("format=geojson&scope=national").scope).toBe("map");
  });

  it("uses `until − 24 h` when only until is given", () => {
    expect(ok("until=2026-12-05T00:00:00Z").since).toEqual(new Date("2026-12-04T00:00:00Z"));
  });

  it("allows up to 1000 items for GeoJSON", () => {
    expect(ok("format=geojson").limit).toBe(500);
    expect(ok("format=geojson&limit=1000").limit).toBe(1000);
    expect(error("format=geojson&limit=1001")).toMatch(/limit/);
  });

  it("decodes a valid cursor", () => {
    const cursor = { publishedAt: "2026-12-10T17:00:00.123456Z", id: crypto.randomUUID() };
    expect(ok(`cursor=${encodeCursor(cursor)}`).cursor).toEqual(cursor);
  });

  it.each([
    ["limit=0", /limit/],
    ["limit=101", /limit/],
    ["limit=diez", /limit/],
    ["category=farandula", /category/],
    ["department=SLV.015", /department/],
    ["department=san-salvador", /department/],
    ["scope=located", /scope/],
    ["since=ayer", /since/],
    ["until=2026-12-10", /until/],
    ["since=2026-12-10T10:00:00Z&until=2026-12-10T09:00:00Z", /anterior/],
    ["since=2026-01-01T00:00:00Z&until=2026-12-10T00:00:00Z", /90 días/],
    ["cursor=no-es-un-cursor", /cursor/],
    ["format=csv", /format/],
    ["format=geojson&cursor=abc", /cursor/],
  ])("rejects %s with a clear message", (qs, message) => {
    expect(error(qs)).toMatch(message);
  });
});
