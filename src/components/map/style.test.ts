import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { AreaCollection } from "@/types/geo";
import { COUNTRY_BBOX, MAX_BOUNDS, layerPaint } from "./style";

describe("map style", () => {
  it("COUNTRY_BBOX matches the generated departments and fits inside MAX_BOUNDS", () => {
    const data: AreaCollection = JSON.parse(readFileSync("public/geo/departamentos.json", "utf8"));
    const union = [Infinity, Infinity, -Infinity, -Infinity];
    for (const { properties: p } of data.features) {
      union[0] = Math.min(union[0], p.bbox[0]);
      union[1] = Math.min(union[1], p.bbox[1]);
      union[2] = Math.max(union[2], p.bbox[2]);
      union[3] = Math.max(union[3], p.bbox[3]);
    }
    expect(COUNTRY_BBOX).toEqual(union);
    expect(MAX_BOUNDS[0]).toBeLessThan(COUNTRY_BBOX[0]);
    expect(MAX_BOUNDS[1]).toBeLessThan(COUNTRY_BBOX[1]);
    expect(MAX_BOUNDS[2]).toBeGreaterThan(COUNTRY_BBOX[2]);
    expect(MAX_BOUNDS[3]).toBeGreaterThan(COUNTRY_BBOX[3]);
  });

  it("paints every layer from the theme colors, never hard-coded values", () => {
    const colors = { bg: "BG", land: "LAND", line: "LINE", accent: "ACCENT", fg: "FG" };
    const used = JSON.stringify(layerPaint(colors));
    expect(used.match(/#[0-9a-f]{3,8}\b/i)).toBeNull();
    for (const value of Object.values(colors)) expect(used).toContain(value);
  });
});
