import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import departamentos from "../../public/geo/departamentos.json";
import distritos from "../../public/geo/distritos.json";
import municipios from "../../public/geo/municipios.json";
import type { AreaCollection, AreaFeature } from "../types/geo";

/** Largest offset from the area's inner point, as a share of its smaller bbox side. */
const MAX_OFFSET = 0.15;
/** Halvings tried before falling back to the inner point itself. */
const ATTEMPTS = 5;

let index: Map<string, AreaFeature> | null = null;

function areas(): Map<string, AreaFeature> {
  index ??= new Map(
    [departamentos, municipios, distritos].flatMap((collection) =>
      (collection as AreaCollection).features.map((f) => [f.properties.code, f] as const),
    ),
  );
  return index;
}

/** Every area (14 departamentos, 44 municipios, 262 distritos). */
export function allAreas(): AreaFeature["properties"][] {
  return [...areas().values()].map((f) => f.properties);
}

/**
 * Point for a news item located in `code`: the area's inner point (computed by geo:build)
 * plus a small offset derived from `urlHash`, so items in the same area don't stack and the
 * same article always lands on the same spot. The point is always inside the area's polygon
 * (never in the sea or outside the country). Returns `null` for an unknown code.
 */
export function pointFor(code: string, urlHash: string): { x: number; y: number } | null {
  const area = areas().get(code);
  if (!area) return null;

  const [lng, lat] = area.properties.label;
  const [west, south, east, north] = area.properties.bbox;
  const maxRadius = Math.min(east - west, north - south) * MAX_OFFSET;
  // Two 32-bit numbers from the hash: a direction and a distance (sqrt → uniform over the disc).
  const angle = (parseInt(urlHash.slice(0, 8), 16) / 0xffffffff) * 2 * Math.PI;
  const distance = Math.sqrt(parseInt(urlHash.slice(8, 16), 16) / 0xffffffff) * maxRadius;

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const r = distance / 2 ** attempt;
    const candidate = {
      x: Math.round((lng + r * Math.cos(angle)) * 1e6) / 1e6,
      y: Math.round((lat + r * Math.sin(angle)) * 1e6) / 1e6,
    };
    if (booleanPointInPolygon([candidate.x, candidate.y], area.geometry)) return candidate;
  }
  return { x: lng, y: lat };
}
