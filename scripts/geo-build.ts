/**
 * Builds the simplified GeoJSON served to the map — spec/features/002-mapa-el-salvador/plan.md
 *
 * Input:  data/geo/raw/slv_admin{1,2,3}.geojson (OCHA COD-AB, see data/geo/LICENSE.md)
 *         data/geo/aliases.json (variants and places of interest, edited by hand)
 * Output: public/geo/{departamentos,municipios,distritos}.json
 *         data/geo/gazetteer.json (names the geolocator searches for, feature 005)
 *
 * Districts are simplified once and municipios/departamentos are dissolved from them,
 * so the three levels share exactly the same borders at every zoom.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
import type { FeatureCollection, MultiPolygon, Point, Polygon, Position } from "geojson";
import { buildGazetteer } from "../src/geo/gazetteer";
import { slugify } from "../src/lib/slug";
import {
  EXPECTED_COUNTS,
  type AreaCollection,
  type AreaFeature,
  type AreaLevel,
  type AreaProperties,
  type BBox,
} from "../src/types/geo";

// mapshaper ships CommonJS without types.
const mapshaper = createRequire(import.meta.url)("mapshaper") as {
  applyCommands(cmd: string, input?: Record<string, string>): Promise<Record<string, Buffer>>;
};

const RAW = "data/geo/raw";
const OUT = "public/geo";
const ALIASES = "data/geo/aliases.json";
const GAZETTEER = "data/geo/gazetteer.json";
/** Share of vertices kept (Visvalingam). Tuned so the initial file stays far below 150 KB gzip. */
const SIMPLIFY = "15%";
/** ~11 m: plenty for a country-scale map. */
const PRECISION = "0.0001";
const INITIAL_BUDGET_GZIP = 150 * 1024;

type RawProps = Record<string, string | null>;
type Geom = Polygon | MultiPolygon;

const LAYERS: { level: AreaLevel; file: string; code: string; name: string; parent?: string }[] = [
  { level: "departamento", file: "departamentos", code: "adm1_pcode", name: "adm1_name" },
  {
    level: "municipio",
    file: "municipios",
    code: "adm2_pcode",
    name: "adm2_name",
    parent: "adm1_pcode",
  },
  {
    level: "distrito",
    file: "distritos",
    code: "adm3_pcode",
    name: "adm3_name",
    parent: "adm2_pcode",
  },
];

function fail(message: string): never {
  console.error(`✗ geo:build — ${message}`);
  process.exit(1);
}

function readRaw(level: 1 | 2 | 3): FeatureCollection<Geom, RawProps> {
  return JSON.parse(readFileSync(`${RAW}/slv_admin${level}.geojson`, "utf8"));
}

function bboxOf(geometry: Geom): BBox {
  const box: BBox = [Infinity, Infinity, -Infinity, -Infinity];
  const rings: Position[][] =
    geometry.type === "Polygon" ? geometry.coordinates : geometry.coordinates.flat();
  for (const ring of rings) {
    for (const [lng, lat] of ring) {
      box[0] = Math.min(box[0], lng);
      box[1] = Math.min(box[1], lat);
      box[2] = Math.max(box[2], lng);
      box[3] = Math.max(box[3], lat);
    }
  }
  return box.map((n) => Math.round(n * 1e4) / 1e4) as BBox;
}

async function main() {
  const cmd = [
    `-i ${RAW}/slv_admin3.geojson name=distritos`,
    `-simplify ${SIMPLIFY} keep-shapes`,
    "-filter-fields adm3_pcode,adm3_name,adm2_pcode,adm2_name,adm1_pcode,adm1_name",
    "-dissolve adm2_pcode copy-fields=adm2_name,adm1_pcode + name=municipios",
    "-dissolve adm1_pcode copy-fields=adm1_name target=distritos + name=departamentos",
    `-o target=* format=geojson precision=${PRECISION}`,
  ].join(" ");
  const shapes = await mapshaper.applyCommands(cmd);

  // Reference names come from the unsimplified official layers, so a bad dissolve is caught.
  const reference = new Map<string, string>();
  for (const n of [1, 2, 3] as const) {
    for (const f of readRaw(n).features) {
      reference.set(String(f.properties[`adm${n}_pcode`]), String(f.properties[`adm${n}_name`]));
    }
  }

  mkdirSync(OUT, { recursive: true });
  const codes = new Set<string>();
  const allAreas: AreaProperties[] = [];

  for (const layer of LAYERS) {
    const raw = shapes[`${layer.file}.json`];
    if (!raw) fail(`mapshaper no generó la capa ${layer.file}`);
    const simplified: FeatureCollection<Geom, RawProps> = JSON.parse(raw.toString());

    // Inner points (always inside the polygon, unlike centroids) to anchor labels.
    const points = await mapshaper.applyCommands(
      `-i in.json -points inner -o out.json format=geojson precision=${PRECISION}`,
      { "in.json": raw.toString() },
    );
    const labels: FeatureCollection<Point, RawProps> = JSON.parse(points["out.json"].toString());
    const labelByCode = new Map(
      labels.features.map((f) => [String(f.properties[layer.code]), f.geometry.coordinates]),
    );

    const features: AreaFeature[] = simplified.features
      .map((f): AreaFeature => {
        const code = String(f.properties[layer.code]);
        const name = reference.get(code) ?? fail(`${code} no existe en los datos oficiales`);
        const parentCode = layer.parent ? String(f.properties[layer.parent]) : null;
        const label = labelByCode.get(code) ?? fail(`sin punto de etiqueta para ${code}`);
        if (parentCode && !codes.has(parentCode)) fail(`${code} apunta a un padre inexistente`);
        return {
          type: "Feature",
          geometry: f.geometry,
          properties: {
            code,
            name,
            slug: slugify(name),
            level: layer.level,
            parentCode,
            departmentCode: code.slice(0, 7),
            bbox: bboxOf(f.geometry),
            label: [label[0], label[1]],
          },
        };
      })
      .sort((a, b) => a.properties.code.localeCompare(b.properties.code));

    if (features.length !== EXPECTED_COUNTS[layer.level]) {
      fail(`${layer.file}: ${features.length} áreas, se esperaban ${EXPECTED_COUNTS[layer.level]}`);
    }
    features.forEach((f) => codes.add(f.properties.code));
    allAreas.push(...features.map((f) => f.properties));

    const collection: AreaCollection = { type: "FeatureCollection", features };
    const json = JSON.stringify(collection);
    writeFileSync(`${OUT}/${layer.file}.json`, json);
    const gz = gzipSync(json).length;
    console.log(
      `✓ ${OUT}/${layer.file}.json — ${features.length} áreas, ${(json.length / 1024).toFixed(0)} KB (${(gz / 1024).toFixed(0)} KB gzip)`,
    );
    if (layer.level === "departamento" && gz > INITIAL_BUDGET_GZIP) {
      fail(`la capa inicial supera 150 KB gzip (${(gz / 1024).toFixed(0)} KB)`);
    }
  }

  const gazetteer = buildGazetteer(allAreas, JSON.parse(readFileSync(ALIASES, "utf8")));
  writeFileSync(GAZETTEER, `${JSON.stringify(gazetteer, null, 1)}\n`);
  const places = gazetteer.filter((e) => e.kind === "place").length;
  console.log(`✓ ${GAZETTEER} — ${gazetteer.length} nombres (${places} lugares de interés)`);
}

main().catch((error: unknown) => fail(error instanceof Error ? error.message : String(error)));
