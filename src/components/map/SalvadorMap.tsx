"use client";

import {
  AttributionControl,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type FeatureIdentifier,
  type GeoJSONSource,
  type MapMouseEvent,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { AREA_FILES, type AreaCollection, type AreaLevel, type AreaProperties } from "@/types/geo";
import { useMapStore } from "./map-store";
import { countByDepartment } from "./news-data";
import { visibleContext, visibleNews } from "./visible";
import { attachNews } from "./news-overlay";
import { useNewsStore } from "./news-store";
import {
  COUNTRY_BBOX,
  DEPARTMENT_LABEL_MAX_ZOOM,
  DEPARTMENT_LABEL_MIN_ZOOM,
  LEVEL_MIN_ZOOM,
  MAX_BOUNDS,
  MAX_ZOOM,
  MIN_ZOOM,
  SOURCE_ID,
  layerPaint,
  readMapColors,
} from "./style";

// MapLibre 6 resolves its worker relative to its own module URL, which a bundler rewrites.
// Point it at the bundled copy of the worker instead.
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

const LEVELS: AreaLevel[] = ["departamento", "municipio", "distrito"];
const FILL_LAYER: Record<AreaLevel, string> = {
  departamento: "departamentos-fill",
  municipio: "municipios-fill",
  distrito: "distritos-fill",
};
const LEVEL_LABEL: Record<AreaLevel, string> = {
  departamento: "Departamento",
  municipio: "Municipio",
  distrito: "Distrito",
};
type PaintProperty = Parameters<MapLibreMap["setPaintProperty"]>[1];
type PaintValue = Parameters<MapLibreMap["setPaintProperty"]>[2];
const EMPTY: AreaCollection = { type: "FeatureCollection", features: [] };

const LOCALE = {
  "AttributionControl.ToggleAttribution": "Mostrar u ocultar la atribución",
  "AttributionControl.MapFeedback": "Comentarios sobre el mapa",
  "CooperativeGesturesHandler.MacHelpText": "Usa ⌘ + rueda para hacer zoom en el mapa",
  "CooperativeGesturesHandler.WindowsHelpText": "Usa Ctrl + rueda para hacer zoom en el mapa",
  "CooperativeGesturesHandler.MobileHelpText": "Usa dos dedos para mover el mapa",
  "Map.Title": "Mapa de El Salvador",
  "NavigationControl.ZoomIn": "Acercar",
  "NavigationControl.ZoomOut": "Alejar",
};

/** Deepest level whose borders are visible at this zoom: the one hover and click act on. */
function activeLevel(zoom: number): AreaLevel {
  if (zoom >= LEVEL_MIN_ZOOM.distrito) return "distrito";
  if (zoom >= LEVEL_MIN_ZOOM.municipio) return "municipio";
  return "departamento";
}

function fitPadding(container: HTMLElement) {
  const base = Math.min(48, Math.round(container.clientWidth * 0.06));
  return { top: base, right: base, left: base, bottom: base };
}

export default function SalvadorMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const indexRef = useRef(new Map<string, AreaProperties>());
  const selectedRef = useRef<FeatureIdentifier | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const selectedArea = useMapStore((s) => s.selectedArea);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let map: MapLibreMap;
    try {
      const paint = layerPaint(readMapColors());
      map = new MapLibreMap({
        container,
        style: {
          version: 8,
          sources: {},
          layers: [{ id: "background", type: "background", paint: paint.background }],
        },
        bounds: COUNTRY_BBOX,
        fitBoundsOptions: { padding: fitPadding(container) },
        maxBounds: MAX_BOUNDS,
        minZoom: MIN_ZOOM,
        maxZoom: MAX_ZOOM,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        // On tablets the page scrolls past the map to reach the feed; on phones the feed is a
        // bottom sheet and the page does not scroll, so one finger can move the map.
        cooperativeGestures: window.matchMedia("(min-width: 768px) and (max-width: 1023px)")
          .matches,
        // Added below in the top-left corner: the bottom edge holds the department list.
        attributionControl: false,
        locale: LOCALE,
      });
    } catch {
      // No WebGL (old device or disabled): the department list still works.
      queueMicrotask(() => setFailed(true));
      return;
    }
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(
      new AttributionControl({ compact: true, customAttribution: "Límites: OCHA COD-AB / GADM" }),
      "top-left",
    );

    const loaded = new Set<AreaLevel>();
    const labels: HTMLElement[] = [];
    const labelCounts = new Map<string, HTMLElement>();
    let hovered: FeatureIdentifier | null = null;
    let news: ReturnType<typeof attachNews> | null = null;

    async function loadLevel(level: AreaLevel) {
      if (loaded.has(level)) return;
      loaded.add(level);
      const response = await fetch(AREA_FILES[level]);
      if (!response.ok) throw new Error(`No se pudo cargar ${AREA_FILES[level]}`);
      const data = (await response.json()) as AreaCollection;
      for (const f of data.features) indexRef.current.set(f.properties.code, f.properties);
      (map.getSource(SOURCE_ID[level]) as GeoJSONSource | undefined)?.setData(data);
      if (level === "departamento") addDepartmentLabels(data);
    }

    function addDepartmentLabels(data: AreaCollection) {
      for (const { properties } of data.features) {
        const el = document.createElement("div");
        el.append(properties.name);
        el.setAttribute("aria-hidden", "true");
        el.className =
          "pointer-events-none flex items-baseline gap-1.5 font-mono text-[0.62rem] tracking-[0.14em] text-fg/80 uppercase whitespace-nowrap [text-shadow:0_0_4px_var(--bg),0_0_8px_var(--bg)]";
        // Live count of the department's news of the day (spec 006).
        const count = document.createElement("span");
        count.className = "font-semibold tracking-normal text-live";
        el.append(count);
        labelCounts.set(properties.code, count);
        labels.push(el);
        new Marker({ element: el, anchor: "center" }).setLngLat(properties.label).addTo(map);
      }
      syncLabels();
      syncCounts();
    }

    function syncCounts() {
      // Counts follow the category, hour and replay filters, not the department one.
      const state = useNewsStore.getState();
      const shown = visibleNews(state.items.values(), visibleContext(state, null));
      const counts = countByDepartment(shown, state.now);
      for (const [code, el] of labelCounts) {
        const n = counts.get(code) ?? 0;
        el.textContent = n ? String(n) : "";
      }
    }
    const unsubscribeCounts = useNewsStore.subscribe((state, prev) => {
      if (
        state.items !== prev.items ||
        state.now !== prev.now ||
        state.filters !== prev.filters ||
        state.playback.clock !== prev.playback.clock
      ) {
        syncCounts();
      }
    });

    function syncLabels() {
      const zoom = map.getZoom();
      const hide = zoom < DEPARTMENT_LABEL_MIN_ZOOM || zoom >= DEPARTMENT_LABEL_MAX_ZOOM;
      for (const el of labels) el.style.visibility = hide ? "hidden" : "visible";
    }

    function setHover(next: FeatureIdentifier | null) {
      if (hovered && (hovered.id !== next?.id || hovered.source !== next?.source)) {
        map.setFeatureState(hovered, { hover: false });
      }
      hovered = next;
      if (next) map.setFeatureState(next, { hover: true });
    }

    function featureAt(e: MapMouseEvent) {
      const level = activeLevel(map.getZoom());
      const [feature] = map.queryRenderedFeatures(e.point, { layers: [FILL_LAYER[level]] });
      const props = feature ? indexRef.current.get(String(feature.id)) : undefined;
      return props ? { level, props } : null;
    }

    function showTooltip(e: MapMouseEvent, props: AreaProperties | null) {
      const tip = tooltipRef.current;
      if (!tip) return;
      if (!props) {
        tip.hidden = true;
        return;
      }
      tip.hidden = false;
      tip.querySelector("[data-name]")!.textContent = props.name;
      tip.querySelector("[data-level]")!.textContent = LEVEL_LABEL[props.level];
      tip.style.transform = `translate(${e.point.x + 14}px, ${e.point.y + 14}px)`;
    }

    map.on("load", () => {
      const paint = layerPaint(readMapColors());
      for (const level of LEVELS) {
        map.addSource(SOURCE_ID[level], { type: "geojson", data: EMPTY, promoteId: "code" });
      }
      map.addLayer({
        id: "departamentos-fill",
        type: "fill",
        source: "departamentos",
        paint: paint["departamentos-fill"],
      });
      map.addLayer({
        id: "municipios-fill",
        type: "fill",
        source: "municipios",
        minzoom: LEVEL_MIN_ZOOM.municipio,
        paint: paint["municipios-fill"],
      });
      map.addLayer({
        id: "distritos-fill",
        type: "fill",
        source: "distritos",
        minzoom: LEVEL_MIN_ZOOM.distrito,
        paint: paint["distritos-fill"],
      });
      map.addLayer({
        id: "distritos-line",
        type: "line",
        source: "distritos",
        minzoom: LEVEL_MIN_ZOOM.distrito,
        paint: paint["distritos-line"],
      });
      map.addLayer({
        id: "municipios-line",
        type: "line",
        source: "municipios",
        minzoom: LEVEL_MIN_ZOOM.municipio,
        paint: paint["municipios-line"],
      });
      map.addLayer({
        id: "departamentos-line",
        type: "line",
        source: "departamentos",
        paint: paint["departamentos-line"],
      });
      news = attachNews(map, container, readMapColors());

      loadLevel("departamento")
        .then(() => setReady(true))
        .catch(() => setFailed(true));
    });

    map.on("zoom", () => {
      const zoom = map.getZoom();
      // Fetch the finer levels slightly before they become visible.
      if (zoom >= LEVEL_MIN_ZOOM.municipio - 0.75) void loadLevel("municipio").catch(() => {});
      if (zoom >= LEVEL_MIN_ZOOM.distrito - 0.75) void loadLevel("distrito").catch(() => {});
      syncLabels();
    });

    map.on("moveend", () => {
      const { lng, lat } = map.getCenter();
      const zoom = map.getZoom();
      container.dataset.zoom = zoom.toFixed(2);
      useMapStore.getState().setViewport({ lng, lat, zoom });
    });

    // Cluster bubbles are HTML markers: their clicks also reach the map, which must ignore them.
    const onMarker = (e: MapMouseEvent) =>
      e.originalEvent.target instanceof Element &&
      e.originalEvent.target.closest(".maplibregl-marker") !== null;

    map.on("mousemove", (e) => {
      if (onMarker(e) || news?.pointAt(e.point)) {
        setHover(null);
        map.getCanvas().style.cursor = "pointer";
        showTooltip(e, null);
        return;
      }
      const hit = featureAt(e);
      setHover(hit ? { source: SOURCE_ID[hit.level], id: hit.props.code } : null);
      map.getCanvas().style.cursor = hit ? "pointer" : "";
      showTooltip(e, hit?.props ?? null);
    });

    map.getCanvas().addEventListener("mouseleave", () => {
      setHover(null);
      if (tooltipRef.current) tooltipRef.current.hidden = true;
    });

    map.on("click", (e) => {
      if (onMarker(e)) return;
      const point = news?.pointAt(e.point);
      if (point) {
        showTooltip(e, null);
        news?.openCard(point);
        return;
      }
      const hit = featureAt(e);
      showTooltip(e, hit?.props ?? null);
      if (!hit) return;
      const { code, name, level, bbox } = hit.props;
      useMapStore.getState().selectArea({ code, name, level, bbox });
    });

    // Repaint when the theme changes (toggle or system preference).
    const repaint = () => {
      const colors = readMapColors();
      news?.repaint(colors);
      const paint = layerPaint(colors);
      for (const [layerId, props] of Object.entries(paint)) {
        if (!map.getLayer(layerId)) continue;
        for (const [prop, value] of Object.entries(props)) {
          map.setPaintProperty(layerId, prop as PaintProperty, value as PaintValue);
        }
      }
    };
    const observer = new MutationObserver(repaint);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    const media = window.matchMedia("(prefers-color-scheme: light)");
    media.addEventListener("change", repaint);

    return () => {
      unsubscribeCounts();
      news?.dispose();
      observer.disconnect();
      media.removeEventListener("change", repaint);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Selection (from a click or the department list) → highlight + animated zoom.
  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container || !ready) return;

    if (selectedRef.current) map.setFeatureState(selectedRef.current, { selected: false });
    selectedRef.current = selectedArea
      ? { source: SOURCE_ID[selectedArea.level], id: selectedArea.code }
      : null;
    if (selectedRef.current) map.setFeatureState(selectedRef.current, { selected: true });

    map.fitBounds(selectedArea?.bbox ?? COUNTRY_BBOX, {
      padding: fitPadding(container),
      maxZoom: selectedArea?.level === "departamento" ? 10 : MAX_ZOOM - 0.5,
      duration: 900,
    });
  }, [selectedArea, ready]);

  return (
    <>
      {/* MapLibre sets `position: relative` on its container, so it gets a wrapper. */}
      <div className="absolute inset-0">
        <div
          ref={containerRef}
          data-testid="salvador-map"
          data-ready={ready ? "true" : "false"}
          className="size-full"
        />
      </div>
      <div
        ref={tooltipRef}
        hidden
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-10 rounded-sm border border-line bg-surface/95 px-2.5 py-1.5 shadow-lg"
      >
        <p data-level className="font-mono text-[0.6rem] tracking-widest text-muted uppercase" />
        <p data-name className="font-display text-sm leading-tight text-fg" />
      </div>
      {failed && (
        <p className="absolute inset-x-4 top-4 rounded-sm border border-line bg-surface p-3 text-sm text-muted">
          No se pudo dibujar el mapa en este dispositivo. Puedes filtrar por departamento arriba y
          leer las noticias en la lista.
        </p>
      )}
    </>
  );
}
