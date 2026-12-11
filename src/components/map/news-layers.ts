import type { ExpressionSpecification, Map as MapLibreMap } from "maplibre-gl";
import { CATEGORIES } from "@/lib/categories";
import type { MapColors } from "./style";

type LayerSpec = Parameters<MapLibreMap["addLayer"]>[0];
type CircleLayer = Extract<LayerSpec, { type: "circle" }>;
type CirclePaint = NonNullable<CircleLayer["paint"]>;

export const NEWS_SOURCE = "news";
export const PULSE_SOURCE = "news-pulse";
export const HIGHLIGHT_SOURCE = "news-highlight";
export const NEWS_LAYERS = {
  halo: "news-halo",
  points: "news-points",
  pulse: "news-pulse",
  highlight: "news-highlight",
} as const;

/** Points join into bubbles below this zoom; at MAX_ZOOM everything is apart. */
export const CLUSTER_MAX_ZOOM = 11;
export const CLUSTER_RADIUS = 50;

export interface NewsColors {
  categories: Record<string, string>;
  live: string;
  bg: string;
  fg: string;
}

/** Category and "live" colors from the theme tokens (globals.css). */
export function readNewsColors(base: MapColors, root: HTMLElement = document.documentElement) {
  const css = getComputedStyle(root);
  const categories: Record<string, string> = {};
  for (const { slug } of CATEGORIES) {
    categories[slug] = css.getPropertyValue(`--color-cat-${slug}`).trim() || base.accent;
  }
  return {
    categories,
    live: css.getPropertyValue("--color-live").trim() || base.accent,
    bg: base.bg,
    fg: base.fg,
  } satisfies NewsColors;
}

function categoryColor(colors: NewsColors): ExpressionSpecification {
  const pairs = Object.entries(colors.categories).flat();
  // A pair list built at runtime cannot satisfy the fixed tuple type of `match`.
  return [
    "match",
    ["get", "category"],
    ...pairs,
    colors.categories.otros,
  ] as unknown as ExpressionSpecification;
}

/** Paint per news layer, recomputed when the theme changes. */
export function newsPaint(
  colors: NewsColors,
): Record<(typeof NEWS_LAYERS)[keyof typeof NEWS_LAYERS], CirclePaint> {
  return {
    "news-halo": {
      "circle-color": colors.live,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 9, 12, 14],
      "circle-opacity": 0.28,
      "circle-blur": 0.6,
    },
    "news-points": {
      "circle-color": categoryColor(colors),
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 5.5, 12, 8],
      "circle-stroke-color": colors.bg,
      "circle-stroke-width": 1.5,
      // Older than 6 h: dimmed (spec 006).
      "circle-opacity": ["match", ["get", "age"], "old", 0.4, 1],
      "circle-stroke-opacity": ["match", ["get", "age"], "old", 0.4, 1],
    },
    "news-pulse": {
      "circle-color": "rgba(0,0,0,0)",
      "circle-stroke-color": categoryColor(colors),
      "circle-stroke-width": 2,
      "circle-radius": ["+", 6, ["*", 22, ["get", "t"]]],
      "circle-stroke-opacity": ["-", 0.9, ["*", 0.9, ["get", "t"]]],
    },
    // Card hovered or focused in the feed (feature 007): visible even inside a bubble.
    "news-highlight": {
      "circle-color": categoryColor(colors),
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 6, 12, 9],
      "circle-stroke-color": colors.fg,
      "circle-stroke-width": 3,
    },
  };
}

/** Adds the news sources and layers above the area layers. */
export function addNewsLayers(map: MapLibreMap, colors: NewsColors) {
  const empty = { type: "FeatureCollection" as const, features: [] };
  map.addSource(NEWS_SOURCE, {
    type: "geojson",
    data: empty,
    cluster: true,
    clusterRadius: CLUSTER_RADIUS,
    clusterMaxZoom: CLUSTER_MAX_ZOOM,
  });
  map.addSource(PULSE_SOURCE, { type: "geojson", data: empty });
  map.addSource(HIGHLIGHT_SOURCE, { type: "geojson", data: empty });
  const paint = newsPaint(colors);
  const unclustered: CircleLayer["filter"] = ["!", ["has", "point_count"]];
  map.addLayer({
    id: NEWS_LAYERS.halo,
    type: "circle",
    source: NEWS_SOURCE,
    filter: ["all", unclustered, ["==", ["get", "age"], "new"]],
    paint: paint["news-halo"],
  });
  map.addLayer({
    id: NEWS_LAYERS.points,
    type: "circle",
    source: NEWS_SOURCE,
    filter: unclustered,
    paint: paint["news-points"],
  });
  map.addLayer({
    id: NEWS_LAYERS.pulse,
    type: "circle",
    source: PULSE_SOURCE,
    paint: paint["news-pulse"],
  });
  map.addLayer({
    id: NEWS_LAYERS.highlight,
    type: "circle",
    source: HIGHLIGHT_SOURCE,
    paint: paint["news-highlight"],
  });
}
