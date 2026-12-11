import { create } from "zustand";
import type { NewsFeature, NewsFeatureCollection } from "@/types/news";
import { inWindow, PULSE_MS, PULSE_STAGGER_MS } from "./news-data";

/** `connecting` until the first Realtime join; `reconnecting` while polling instead. */
export type NewsLiveStatus = "connecting" | "live" | "reconnecting";

interface NewsState {
  /** Located news of the last 24 h, by id: duplicates from Realtime and polling collapse. */
  items: ReadonlyMap<string, NewsFeature>;
  /** When each live arrival starts pulsing (ms). */
  arrivals: ReadonlyMap<string, number>;
  status: NewsLiveStatus;
  /** First load from the API finished. */
  loaded: boolean;
  /** Clock used for ages and the 24 h window; advanced by `tick`. */
  now: number;
  /** Merges a `/api/news?format=geojson` window. `live`: items not seen before pulse. */
  mergeWindow: (
    collection: NewsFeatureCollection,
    options: { live: boolean; now?: number },
  ) => void;
  /** One item from Realtime: pulses unless already known. */
  add: (feature: NewsFeature, now?: number) => void;
  setStatus: (status: NewsLiveStatus) => void;
  /** Moves the clock: ages change and items older than 24 h leave the map. */
  tick: (now?: number) => void;
}

function withArrivals(
  state: Pick<NewsState, "items" | "arrivals">,
  incoming: NewsFeature[],
  pulse: boolean,
  now: number,
) {
  const items = new Map(state.items);
  const arrivals = new Map(state.arrivals);
  // Bursts (an ingestion run inserts many rows at once) pulse one after another.
  let queue = Math.max(now, ...arrivals.values()) - now;
  let changed = false;
  for (const feature of incoming) {
    const id = String(feature.id);
    if (!inWindow(feature, now)) continue;
    const known = items.has(id);
    items.set(id, feature);
    changed = true;
    if (pulse && !known) {
      arrivals.set(id, now + queue);
      queue += PULSE_STAGGER_MS;
    }
  }
  return changed ? { items, arrivals } : null;
}

export const useNewsStore = create<NewsState>()((set, get) => ({
  items: new Map(),
  arrivals: new Map(),
  status: "connecting",
  loaded: false,
  now: Date.now(),
  mergeWindow: (collection, { live, now = Date.now() }) => {
    const next = withArrivals(get(), collection.features, live && get().loaded, now);
    set({ ...next, loaded: true, now });
  },
  add: (feature, now = Date.now()) => {
    const next = withArrivals(get(), [feature], true, now);
    if (next) set({ ...next, now });
  },
  setStatus: (status) => {
    if (get().status !== status) set({ status });
  },
  tick: (now = Date.now()) => {
    const { items, arrivals } = get();
    const keptItems = new Map([...items].filter(([, f]) => inWindow(f, now)));
    const keptArrivals = new Map([...arrivals].filter(([, start]) => now - start < PULSE_MS));
    set({ items: keptItems, arrivals: keptArrivals, now });
  },
}));
