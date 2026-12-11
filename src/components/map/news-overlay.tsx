import {
  Marker,
  Popup,
  type GeoJSONSource,
  type Map as MapLibreMap,
  type MapGeoJSONFeature,
} from "maplibre-gl";
import { createRoot, type Root } from "react-dom/client";
import { NewsPopup } from "./NewsPopup";
import { pulseData, toMapData, PULSE_MS, type MapNewsProperties } from "./news-data";
import {
  addNewsLayers,
  newsPaint,
  readNewsColors,
  HIGHLIGHT_SOURCE,
  NEWS_LAYERS,
  NEWS_SOURCE,
  PULSE_SOURCE,
} from "./news-layers";
import { useMapStore } from "./map-store";
import { useNewsStore } from "./news-store";
import type { MapColors } from "./style";
import { isVisible, visibleContext, visibleNews } from "./visible";

/** Ingestion inserts in bursts: redraw at most twice per second (spec 006)… */
const SET_DATA_THROTTLE_MS = 500;
/** …but faster while replaying the day, so news appear smoothly (feature 008). */
const PLAYBACK_THROTTLE_MS = 120;

const selectedDepartment = () => useMapStore.getState().selectedArea?.code.slice(0, 7) ?? null;

type PaintProperty = Parameters<MapLibreMap["setPaintProperty"]>[1];
type PaintValue = Parameters<MapLibreMap["setPaintProperty"]>[2];

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** "Ver en el mapa" zooms past the clustering so the point stands alone. */
const FOCUS_ZOOM = 11.5;

/**
 * News on top of the area layers: clustered points (bubbles are HTML buttons, so they are
 * focusable and need no glyph server), a "new" halo, the pulse of live arrivals and the card.
 * Returns `repaint` (theme change) and `dispose`.
 */
export function attachNews(map: MapLibreMap, container: HTMLElement, colors: MapColors) {
  addNewsLayers(map, readNewsColors(colors));

  const clusterMarkers = new Map<string, Marker>();
  let popup: Popup | null = null;
  let popupRoot: Root | null = null;
  let throttle: ReturnType<typeof setTimeout> | undefined;
  let lastDraw = 0;
  let frame = 0;
  let disposed = false;

  const newsSource = () => map.getSource(NEWS_SOURCE) as GeoJSONSource | undefined;
  const pulseSource = () => map.getSource(PULSE_SOURCE) as GeoJSONSource | undefined;

  function draw() {
    lastDraw = Date.now();
    const state = useNewsStore.getState();
    const visible = visibleNews(state.items.values(), visibleContext(state, selectedDepartment()));
    const data = toMapData(visible, state.now);
    void newsSource()?.setData(data);
    container.dataset.newsCount = String(data.features.length);
    startPulse();
  }

  function scheduleDraw() {
    if (throttle) return;
    const throttleMs =
      useNewsStore.getState().playback.status === "playing"
        ? PLAYBACK_THROTTLE_MS
        : SET_DATA_THROTTLE_MS;
    const wait = Math.max(0, throttleMs - (Date.now() - lastDraw));
    // Nothing drawn recently: draw now (a filter click must show within 200 ms, spec 008).
    if (wait === 0) {
      draw();
      return;
    }
    throttle = setTimeout(() => {
      throttle = undefined;
      if (!disposed) draw();
    }, wait);
  }

  // --- Pulse of live arrivals -----------------------------------------------------------
  function startPulse() {
    if (!frame) frame = requestAnimationFrame(animatePulse);
  }

  function animatePulse() {
    frame = 0;
    const state = useNewsStore.getState();
    const { items, arrivals } = state;
    const now = Date.now();
    const reduced = prefersReducedMotion();
    // Only news that pass the filters pulse.
    const ctx = visibleContext(state, selectedDepartment());
    const shown = new Map(
      [...arrivals].filter(([id]) => {
        const f = items.get(id);
        return f !== undefined && isVisible(f, ctx);
      }),
    );
    const data = pulseData(items, shown, now);
    if (reduced) {
      // No motion: a fixed ring for the same time instead of the expanding one.
      for (const f of data.features) f.properties.t = 0.35;
    }
    void pulseSource()?.setData(data);
    const pending = [...arrivals.values()].some((start) => now - start < PULSE_MS);
    if (pending) frame = requestAnimationFrame(animatePulse);
  }

  // --- Cluster bubbles ------------------------------------------------------------------
  function updateClusters() {
    if (!map.getSource(NEWS_SOURCE) || !map.isSourceLoaded(NEWS_SOURCE)) return;
    // Cluster ids are reused after setData, so the key includes the count and position.
    const seen = new Set<string>();
    for (const feature of map.querySourceFeatures(NEWS_SOURCE)) {
      const props = feature.properties as {
        cluster?: boolean;
        cluster_id?: number;
        point_count?: number;
      };
      if (!props.cluster || props.cluster_id === undefined) continue;
      const count = props.point_count ?? 0;
      const [lng, lat] = (feature.geometry as GeoJSON.Point).coordinates;
      const key = `${props.cluster_id}:${count}:${lng.toFixed(5)},${lat.toFixed(5)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!clusterMarkers.has(key)) {
        clusterMarkers.set(key, createClusterMarker(props.cluster_id, count, [lng, lat]));
      }
    }
    for (const [id, marker] of clusterMarkers) {
      if (!seen.has(id)) {
        marker.remove();
        clusterMarkers.delete(id);
      }
    }
  }

  function createClusterMarker(clusterId: number, count: number, lngLat: [number, number]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = count > 999 ? "999+" : String(count);
    button.setAttribute("aria-label", `${count} noticias agrupadas. Acercar para separarlas`);
    button.dataset.cluster = String(count);
    const size = Math.round(Math.min(52, 26 + Math.log2(count) * 5));
    button.style.width = button.style.height = `${size}px`;
    button.className =
      "grid place-items-center rounded-full border-2 border-bg bg-accent font-mono text-[0.7rem] font-semibold text-bg shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_30%,transparent)] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg";
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      void zoomIntoCluster(clusterId, lngLat);
    });
    return new Marker({ element: button, anchor: "center" }).setLngLat(lngLat).addTo(map);
  }

  async function zoomIntoCluster(clusterId: number, center: [number, number]) {
    const source = newsSource();
    if (!source) return;
    const zoom = await source.getClusterExpansionZoom(clusterId);
    map.easeTo({
      center,
      zoom: Math.min(zoom, map.getMaxZoom()),
      duration: prefersReducedMotion() ? 0 : 600,
    });
  }

  // --- Card -----------------------------------------------------------------------------
  function closePopup() {
    popup?.remove();
  }

  function openCard(feature: MapGeoJSONFeature) {
    const [lng, lat] = (feature.geometry as GeoJSON.Point).coordinates;
    showCard(feature.properties as MapNewsProperties, [lng, lat]);
  }

  /** Map properties of a stored item (id, age…), or `null` if it is not on the map. */
  function mapItem(id: string) {
    const { items, now } = useNewsStore.getState();
    const feature = items.get(id);
    return feature ? (toMapData([feature], now).features[0] ?? null) : null;
  }

  function highlight(id: string | null) {
    const feature = id ? mapItem(id) : null;
    void map
      .getSource<GeoJSONSource>(HIGHLIGHT_SOURCE)
      ?.setData({ type: "FeatureCollection", features: feature ? [feature] : [] });
    if (id && feature) container.dataset.highlightNews = id;
    else delete container.dataset.highlightNews;
  }

  /** "Ver en el mapa" from the feed: fly to the point, then open its card. */
  function focusOn(id: string) {
    const feature = mapItem(id);
    if (!feature) return;
    const center = feature.geometry.coordinates as [number, number];
    map.once("moveend", () => showCard(feature.properties, center));
    map.easeTo({
      center,
      zoom: Math.max(map.getZoom(), FOCUS_ZOOM),
      duration: prefersReducedMotion() ? 0 : 800,
    });
  }

  function showCard(props: MapNewsProperties, [lng, lat]: [number, number]) {
    closePopup();
    const node = document.createElement("div");
    popupRoot = createRoot(node);
    popupRoot.render(<NewsPopup news={props} now={Date.now()} />);
    const current = new Popup({ maxWidth: "18rem", offset: 12, className: "news-popup" })
      .setLngLat([lng, lat])
      .setDOMContent(node)
      .addTo(map);
    current.on("close", () => {
      const root = popupRoot;
      popupRoot = null;
      if (popup === current) {
        popup = null;
        delete container.dataset.openNews;
      }
      // Unmount after MapLibre detaches the node, outside React's render phase.
      queueMicrotask(() => root?.unmount());
    });
    popup = current;
    container.dataset.openNews = props.id;
  }

  /** The news point under the cursor, if any (takes priority over the areas). */
  function pointAt(point: { x: number; y: number }) {
    const [feature] = map.queryRenderedFeatures([point.x, point.y], {
      layers: [NEWS_LAYERS.points],
    });
    return feature ?? null;
  }

  // --- Wiring ---------------------------------------------------------------------------
  /** A reader's own action (filters, department): redraw now, not after the throttle. */
  function drawNow() {
    clearTimeout(throttle);
    throttle = undefined;
    draw();
  }

  const unsubscribeArea = useMapStore.subscribe((state, prev) => {
    if (state.selectedArea?.code.slice(0, 7) !== prev.selectedArea?.code.slice(0, 7)) {
      drawNow();
    }
  });
  const unsubscribe = useNewsStore.subscribe((state, prev) => {
    if (state.filters !== prev.filters) drawNow();
    else if (
      state.items !== prev.items ||
      state.now !== prev.now ||
      state.playback.clock !== prev.playback.clock
    ) {
      scheduleDraw();
    } else if (state.arrivals !== prev.arrivals) startPulse();
    if (state.highlightId !== prev.highlightId) highlight(state.highlightId);
    if (state.focusRequest && state.focusRequest !== prev.focusRequest) {
      focusOn(state.focusRequest.id);
    }
  });
  map.on("data", (e) => {
    if (
      "sourceId" in e &&
      e.sourceId === NEWS_SOURCE &&
      "isSourceLoaded" in e &&
      e.isSourceLoaded
    ) {
      updateClusters();
    }
  });
  map.on("moveend", updateClusters);
  draw();

  return {
    pointAt,
    openCard,
    repaint(next: MapColors) {
      const paint = newsPaint(readNewsColors(next));
      for (const [layerId, props] of Object.entries(paint)) {
        if (!map.getLayer(layerId)) continue;
        for (const [prop, value] of Object.entries(props)) {
          map.setPaintProperty(layerId, prop as PaintProperty, value as PaintValue);
        }
      }
    },
    dispose() {
      disposed = true;
      unsubscribe();
      unsubscribeArea();
      clearTimeout(throttle);
      cancelAnimationFrame(frame);
      closePopup();
      for (const marker of clusterMarkers.values()) marker.remove();
    },
  };
}
