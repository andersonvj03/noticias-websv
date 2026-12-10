import { create } from "zustand";
import type { AreaLevel, BBox } from "@/types/geo";

/** Area picked on the map or from the department list. Shared later with the feed and filters. */
export interface SelectedArea {
  code: string;
  name: string;
  level: AreaLevel;
  bbox: BBox;
}

export interface Viewport {
  lng: number;
  lat: number;
  zoom: number;
}

interface MapState {
  selectedArea: SelectedArea | null;
  viewport: Viewport | null;
  /** Selecting an area zooms to it; `null` returns to the whole country. */
  selectArea: (area: SelectedArea | null) => void;
  setViewport: (viewport: Viewport) => void;
}

export const useMapStore = create<MapState>()((set) => ({
  selectedArea: null,
  viewport: null,
  selectArea: (selectedArea) => set({ selectedArea }),
  setViewport: (viewport) => set({ viewport }),
}));
