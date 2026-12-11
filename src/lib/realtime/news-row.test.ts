import { describe, expect, it } from "vitest";
import { rowToFeature, rowToItem } from "./news-row";

/** Shape captured from a real Supabase Realtime INSERT event on `news`. */
const row = {
  id: "979cf1fa-320a-4183-b41b-1bd9eeadaa7c",
  url: "https://demo.invalid/probe",
  geom: {
    crs: { type: "name", properties: { name: "EPSG:4326" } },
    type: "Point",
    coordinates: [-89.19, 13.69],
  },
  title: "[DEMO] probe",
  summary: null,
  category: "otros",
  story_id: null,
  url_hash: "f".repeat(64),
  geo_level: "departamento",
  image_url: null,
  source_id: "b3bdea24-f2e3-449c-9c0b-baf2f2297a32",
  geo_method: "gazetteer",
  detected_at: "2026-12-11T16:38:27.719446+00:00",
  published_at: "2026-12-11T16:38:27.719446+00:00",
  district_code: null,
  geo_confidence: 1,
  department_code: "SLV.010",
  municipality_code: null,
};
const names = new Map([["b3bdea24-f2e3-449c-9c0b-baf2f2297a32", "Diario Demo"]]);

describe("rowToFeature", () => {
  it("builds the same feature shape as the GeoJSON API", () => {
    expect(rowToFeature(row, names)).toEqual({
      type: "Feature",
      id: row.id,
      geometry: { type: "Point", coordinates: [-89.19, 13.69] },
      properties: {
        title: "[DEMO] probe",
        url: "https://demo.invalid/probe",
        category: "otros",
        publishedAt: "2026-12-11T16:38:27.719Z",
        sourceName: "Diario Demo",
        geoLevel: "departamento",
        departmentCode: "SLV.010",
        municipalityCode: null,
        districtCode: null,
      },
    });
  });

  it("skips national news and malformed rows", () => {
    expect(
      rowToFeature({ ...row, geo_level: "nacional", geom: null, department_code: null }, names),
    ).toBeNull();
    expect(rowToFeature({ ...row, category: "farándula" }, names)).toBeNull();
    expect(rowToFeature(null, names)).toBeNull();
  });

  it("keeps national rows as feed items without a point", () => {
    const item = rowToItem(
      { ...row, geo_level: "nacional", geom: null, department_code: null, summary: "Extracto" },
      names,
    );
    expect(item).toMatchObject({
      id: row.id,
      summary: "Extracto",
      source: { name: "Diario Demo" },
      geo: { level: "nacional", point: null, departmentCode: null },
    });
  });

  it("uses a generic outlet name when the source is unknown", () => {
    expect(rowToFeature(row, new Map())?.properties.sourceName).toBe("Medio");
  });
});
