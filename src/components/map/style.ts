import type { Map as MapLibreMap } from "maplibre-gl";
import type { AreaLevel, BBox } from "@/types/geo";

/** Whole country, from public/geo/departamentos.json (see test in style.test.ts). */
export const COUNTRY_BBOX: BBox = [-90.1347, 13.1526, -87.6843, 14.4506];
/**
 * Panning limit: the country plus a margin. MapLibre never shows anything outside it, so
 * the latitude margin must be generous enough for a tall phone (360×740) to fit the whole
 * country (≈ 5° of latitude visible at the fitting zoom).
 */
export const MAX_BOUNDS: BBox = [-91.4, 11.0, -86.4, 16.6];
export const MIN_ZOOM = 6.5;
export const MAX_ZOOM = 12;
/** Zoom from which municipio and distrito borders appear (spec 002). */
export const LEVEL_MIN_ZOOM: Record<AreaLevel, number> = {
  departamento: 0,
  municipio: 9,
  distrito: 10.5,
};
/**
 * Department names show between these zooms: below the minimum (a phone showing the whole
 * country) they overlap, and above the maximum the municipios take over.
 */
export const DEPARTMENT_LABEL_MIN_ZOOM = 7.6;
export const DEPARTMENT_LABEL_MAX_ZOOM = 9;

export const SOURCE_ID: Record<AreaLevel, string> = {
  departamento: "departamentos",
  municipio: "municipios",
  distrito: "distritos",
};

export interface MapColors {
  bg: string;
  land: string;
  line: string;
  accent: string;
  fg: string;
}

/** Reads the theme tokens (globals.css) so the map follows dark/light mode. */
export function readMapColors(root: HTMLElement = document.documentElement): MapColors {
  const css = getComputedStyle(root);
  const token = (name: string) => css.getPropertyValue(name).trim();
  return {
    bg: token("--bg"),
    land: token("--map-land"),
    line: token("--line"),
    accent: token("--accent"),
    fg: token("--fg"),
  };
}

type LayerSpec = Parameters<MapLibreMap["addLayer"]>[0];
type PaintOf<T extends LayerSpec["type"]> =
  Extract<LayerSpec, { type: T }> extends { paint?: infer P } ? NonNullable<P> : never;

export interface LayerPaint {
  background: PaintOf<"background">;
  "departamentos-fill": PaintOf<"fill">;
  "municipios-fill": PaintOf<"fill">;
  "distritos-fill": PaintOf<"fill">;
  "distritos-line": PaintOf<"line">;
  "municipios-line": PaintOf<"line">;
  "departamentos-line": PaintOf<"line">;
}

/** Paint properties per layer, recomputed whenever the theme changes. */
export function layerPaint(colors: MapColors): LayerPaint {
  // Finer levels are transparent until hovered or selected: only their borders show.
  const highlightOnly: PaintOf<"fill"> = {
    "fill-color": colors.accent,
    "fill-opacity": [
      "case",
      ["boolean", ["feature-state", "selected"], false],
      0.3,
      ["boolean", ["feature-state", "hover"], false],
      0.18,
      0,
    ],
  };
  return {
    background: { "background-color": colors.bg },
    "departamentos-fill": {
      "fill-color": [
        "case",
        ["boolean", ["feature-state", "selected"], false],
        colors.accent,
        ["boolean", ["feature-state", "hover"], false],
        colors.accent,
        colors.land,
      ],
      "fill-opacity": [
        "case",
        ["boolean", ["feature-state", "selected"], false],
        0.35,
        ["boolean", ["feature-state", "hover"], false],
        0.22,
        1,
      ],
    },
    "municipios-fill": highlightOnly,
    "distritos-fill": highlightOnly,
    "distritos-line": { "line-color": colors.line, "line-width": 0.6, "line-opacity": 0.7 },
    "municipios-line": { "line-color": colors.line, "line-width": 1, "line-opacity": 0.9 },
    "departamentos-line": {
      "line-color": [
        "case",
        ["boolean", ["feature-state", "selected"], false],
        colors.accent,
        colors.fg,
      ],
      "line-width": ["case", ["boolean", ["feature-state", "selected"], false], 2.5, 1.2],
      "line-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 1, 0.55],
    },
  };
}
