import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { AREA_FILES, EXPECTED_COUNTS, type AreaCollection, type AreaLevel } from "@/types/geo";

// Guards the output of `pnpm geo:build` (public/geo/*.json).
const LEVELS: AreaLevel[] = ["departamento", "municipio", "distrito"];
const raw = (level: AreaLevel) => readFileSync(`public${AREA_FILES[level]}`, "utf8");
const load = (level: AreaLevel): AreaCollection => JSON.parse(raw(level));

const data = Object.fromEntries(LEVELS.map((l) => [l, load(l)])) as Record<
  AreaLevel,
  AreaCollection
>;
const codesOf = (level: AreaLevel) => new Set(data[level].features.map((f) => f.properties.code));

describe("GeoJSON de la división territorial 2024", () => {
  it.each(LEVELS)("%s tiene el número oficial de áreas con código único", (level) => {
    const features = data[level].features;
    expect(features).toHaveLength(EXPECTED_COUNTS[level]);
    expect(codesOf(level).size).toBe(EXPECTED_COUNTS[level]);
  });

  it.each(LEVELS)("%s: cada área tiene nombre, slug, bbox y etiqueta válidos", (level) => {
    for (const { properties: p, geometry } of data[level].features) {
      expect(p.level).toBe(level);
      expect(p.name.trim()).not.toBe("");
      expect(p.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(["Polygon", "MultiPolygon"]).toContain(geometry.type);
      const [w, s, e, n] = p.bbox;
      // El Salvador lies roughly within 90.2°W–87.6°W and 13.1°N–14.5°N.
      expect(w).toBeGreaterThan(-90.3);
      expect(e).toBeLessThan(-87.5);
      expect(s).toBeGreaterThan(13);
      expect(n).toBeLessThan(14.5);
      const [lng, lat] = p.label;
      expect(lng >= w && lng <= e && lat >= s && lat <= n).toBe(true);
    }
  });

  it("los padres existen en el nivel superior", () => {
    const departments = codesOf("departamento");
    const municipalities = codesOf("municipio");
    for (const f of data.departamento.features) expect(f.properties.parentCode).toBeNull();
    for (const f of data.municipio.features) {
      expect(departments).toContain(f.properties.parentCode);
    }
    for (const f of data.distrito.features) {
      expect(municipalities).toContain(f.properties.parentCode);
      expect(departments).toContain(f.properties.departmentCode);
    }
  });

  it("incluye los municipios nuevos (p. ej. San Salvador Centro)", () => {
    const names = data.municipio.features.map((f) => f.properties.name);
    expect(names).toContain("San Salvador Centro");
  });

  it("la capa inicial (departamentos) pesa ≤ 150 KB comprimida", () => {
    expect(gzipSync(raw("departamento")).length).toBeLessThanOrEqual(150 * 1024);
  });
});
