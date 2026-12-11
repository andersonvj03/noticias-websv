import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEPARTMENTS } from "./departments";
import { barIndex, barsToHours, barsToSpan, hourBars, hoursToBars, svHour } from "./hours";
import { NO_FILTERS, parseFilters, serializeFilters } from "./schema";

// 2026-12-11 11:20 in El Salvador (17:20 UTC).
const NOW = Date.parse("2026-12-11T17:20:00Z");
const at = (iso: string) => Date.parse(iso);

describe("departments", () => {
  it("covers the 14 departments of public/geo/departamentos.json with their ISO codes", () => {
    const geo = JSON.parse(readFileSync("public/geo/departamentos.json", "utf8")) as {
      features: { properties: { code: string; name: string } }[];
    };
    const names = Object.fromEntries(
      geo.features.map((f) => [f.properties.code, f.properties.name]),
    );
    expect(DEPARTMENTS).toHaveLength(14);
    for (const d of DEPARTMENTS) expect(names[d.code]).toBe(d.name);
    expect(new Set(DEPARTMENTS.map((d) => d.iso)).size).toBe(14);
  });
});

describe("hours", () => {
  it("uses El Salvador time (UTC−6)", () => {
    expect(svHour(at("2026-12-11T17:20:00Z"))).toBe(11);
    expect(svHour(at("2026-12-11T03:00:00Z"))).toBe(21);
  });

  it("builds 24 bars ending with the current hour", () => {
    const bars = hourBars(NOW);
    expect(bars).toHaveLength(24);
    expect(bars[23]).toEqual({ start: at("2026-12-11T17:00:00Z"), hour: 11 });
    expect(bars[0]).toEqual({ start: at("2026-12-10T18:00:00Z"), hour: 12 });
  });

  it("reads desde/hasta as the latest occurrence, hasta excluded", () => {
    // 14–18 already happened yesterday.
    const r = hoursToBars(14, 18, NOW);
    expect(barsToSpan(r, NOW)).toEqual({
      since: at("2026-12-10T20:00:00Z"),
      until: at("2026-12-11T00:00:00Z"),
    });
    // Across midnight.
    const night = barsToSpan(hoursToBars(22, 3, NOW), NOW);
    expect(night).toEqual({ since: at("2026-12-11T04:00:00Z"), until: at("2026-12-11T09:00:00Z") });
    // Up to the present: open end.
    expect(barsToSpan(hoursToBars(9, 12, NOW), NOW)).toEqual({
      since: at("2026-12-11T15:00:00Z"),
      until: null,
    });
  });

  it("round-trips bar ranges and hours", () => {
    expect(barsToHours(hoursToBars(14, 18, NOW), NOW)).toEqual({ from: 14, to: 18 });
    expect(barsToHours({ from: 21, to: 24 }, NOW)).toEqual({ from: 9, to: 12 });
  });

  it("places instants in their bar", () => {
    expect(barIndex(NOW, NOW)).toBe(23);
    expect(barIndex(at("2026-12-10T18:30:00Z"), NOW)).toBe(0);
    expect(barIndex(at("2026-12-10T17:59:00Z"), NOW)).toBe(-1);
  });
});

describe("URL filters", () => {
  it("parses the spec example", () => {
    expect(
      parseFilters(new URLSearchParams("cat=clima,transito&dep=SM&desde=14&hasta=18")),
    ).toEqual({
      categories: ["clima", "transito"],
      department: "SLV.009",
      hours: { from: 14, to: 18 },
    });
  });

  it("drops invalid values instead of failing", () => {
    expect(
      parseFilters(new URLSearchParams("cat=farandula,CLIMA,clima&dep=XX&desde=25&hasta=3")),
    ).toEqual({
      categories: ["clima"],
      department: null,
      hours: null,
    });
    expect(parseFilters(new URLSearchParams(""))).toEqual(NO_FILTERS);
  });

  it("serializes in a canonical order and keeps other parameters", () => {
    const params = serializeFilters(
      { categories: ["clima", "seguridad"], department: "SLV.010", hours: { from: 22, to: 3 } },
      new URLSearchParams("utm=x&cat=old"),
    );
    expect(params.toString()).toBe("utm=x&cat=clima%2Cseguridad&dep=SS&desde=22&hasta=3");
    expect(parseFilters(new URLSearchParams("cat=transito,seguridad")).categories).toEqual([
      "seguridad",
      "transito",
    ]);
  });
});
