"use client";

import { useNewsStore } from "@/components/map/news-store";
import { clearFilters } from "./filter-actions";
import { useVisibleNews } from "./use-visible";

/** Shown over the map when the filters leave nothing to draw (feature 008). */
export function MapEmptyState() {
  const { loaded, visible, filtered } = useVisibleNews();
  // While replaying, an empty map just means "nothing yet".
  const playing = useNewsStore((s) => s.playback.status !== "idle");
  if (!loaded || !filtered || visible.length > 0 || playing) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-14 z-10 flex justify-center px-4">
      <div
        role="status"
        className="pointer-events-auto rounded-sm border border-line bg-surface/95 px-4 py-3 text-center shadow-lg"
      >
        <p className="text-sm text-fg">Ninguna noticia en el mapa con estos filtros.</p>
        <button
          type="button"
          onClick={clearFilters}
          className="mt-2 rounded-full border border-line px-3 py-1.5 text-xs font-medium text-fg transition-colors hover:border-accent"
        >
          Quitar filtros
        </button>
      </div>
    </div>
  );
}
