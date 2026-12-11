import { create } from "zustand";
import { itemToFeature } from "@/lib/realtime/news-row";
import type { NewsFeature, NewsFeatureCollection, NewsItem, NewsPage } from "@/types/news";
import { inWindow, NEW_MS, PULSE_MS, PULSE_STAGGER_MS } from "./news-data";

/** Feed tabs (feature 007): located news or national news (no point). */
export type FeedTab = "map" | "national";

export interface FeedState {
  tab: FeedTab;
  /** Department filter (SLV.0xx) from the selected area, or `null`. */
  department: string | null;
  /** Identifies the query the list belongs to; responses for an older query are dropped. */
  key: string;
  /** Newest first, without duplicates. */
  items: NewsItem[];
  cursor: string | null;
  status: "idle" | "loading" | "error";
  /** No more pages. */
  done: boolean;
  /** Live arrivals held back while the reader is not at the top (spec: "N noticias nuevas ↑"). */
  pending: NewsItem[];
  atTop: boolean;
  /** Some page was already stored: the server-rendered first page is no longer shown. */
  seeded: boolean;
}

export const feedKey = (tab: FeedTab, department: string | null) => `${tab}|${department ?? ""}`;

/** Whether a news item belongs in the current feed tab and department. */
export function matchesFeed(item: NewsItem, feed: Pick<FeedState, "tab" | "department">) {
  const located = item.geo.point !== null;
  if (feed.tab === "map" ? !located : located) return false;
  return !feed.department || item.geo.departmentCode === feed.department;
}

const initialFeed: FeedState = {
  tab: "map",
  department: null,
  key: feedKey("map", null),
  items: [],
  cursor: null,
  status: "idle",
  done: false,
  pending: [],
  atTop: true,
  seeded: false,
};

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

  // --- Feed and breaking news (feature 007) ---
  feed: FeedState;
  /** News of the last 30 min, located or not, newest first (the ticker). */
  breaking: NewsItem[];
  /** Card hovered or focused in the feed: its point is highlighted on the map. */
  highlightId: string | null;
  /** "Ver en el mapa": the map flies to this item and opens its card (`seq` repeats requests). */
  focusRequest: { id: string; seq: number } | null;
  /** Live arrivals so far and the latest one (for the screen-reader announcer). */
  liveCount: number;
  lastLive: NewsItem | null;
  /** Starts a new feed query (tab or department changed): the list is emptied. */
  feedReset: (tab: FeedTab, department: string | null) => void;
  feedLoading: (key: string) => void;
  feedFailed: (key: string) => void;
  /** Appends a page (older items) for the query `key`. */
  feedAppend: (key: string, page: NewsPage) => void;
  /** Newest items fetched again (polling, reconnection): unseen ones are treated as live. */
  feedHead: (key: string, items: NewsItem[]) => void;
  showPending: () => void;
  setAtTop: (atTop: boolean) => void;
  /** One item delivered live (Realtime): map, feed and ticker. */
  addLive: (item: NewsItem, now?: number) => void;
  mergeBreaking: (items: NewsItem[], now?: number) => void;
  setHighlight: (id: string | null) => void;
  requestFocus: (id: string) => void;
}

const byNewest = (a: NewsItem, b: NewsItem) =>
  b.publishedAt.localeCompare(a.publishedAt) || b.id.localeCompare(a.id);

/** Live items go on top while the reader is at the top; otherwise they wait in `pending`. */
function withLiveFeed(feed: FeedState, incoming: NewsItem[]): FeedState {
  const known = new Set([...feed.items, ...feed.pending].map((i) => i.id));
  const fresh = incoming.filter((i) => !known.has(i.id) && matchesFeed(i, feed));
  if (fresh.length === 0) return feed;
  if (feed.atTop) return { ...feed, items: [...fresh, ...feed.items].sort(byNewest) };
  return { ...feed, pending: [...fresh, ...feed.pending].sort(byNewest) };
}

function withBreaking(breaking: NewsItem[], incoming: NewsItem[], now: number) {
  const byId = new Map(breaking.map((i) => [i.id, i]));
  for (const item of incoming) byId.set(item.id, item);
  return [...byId.values()].filter((i) => now - Date.parse(i.publishedAt) < NEW_MS).sort(byNewest);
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
    const { items, arrivals, breaking } = get();
    const keptItems = new Map([...items].filter(([, f]) => inWindow(f, now)));
    const keptArrivals = new Map([...arrivals].filter(([, start]) => now - start < PULSE_MS));
    set({
      items: keptItems,
      arrivals: keptArrivals,
      breaking: withBreaking(breaking, [], now),
      now,
    });
  },

  feed: initialFeed,
  breaking: [],
  highlightId: null,
  focusRequest: null,
  liveCount: 0,
  lastLive: null,
  feedReset: (tab, department) => {
    const key = feedKey(tab, department);
    if (get().feed.key === key && get().feed.status !== "error") return;
    set({ feed: { ...initialFeed, tab, department, key, seeded: true } });
  },
  feedLoading: (key) => {
    const { feed } = get();
    if (feed.key === key) set({ feed: { ...feed, status: "loading" } });
  },
  feedFailed: (key) => {
    const { feed } = get();
    if (feed.key === key) set({ feed: { ...feed, status: "error" } });
  },
  feedAppend: (key, page) => {
    const { feed } = get();
    if (feed.key !== key) return;
    const known = new Set(feed.items.map((i) => i.id));
    const older = page.items.filter((i) => !known.has(i.id));
    set({
      feed: {
        ...feed,
        items: [...feed.items, ...older],
        cursor: page.nextCursor,
        done: page.nextCursor === null,
        status: "idle",
        seeded: true,
      },
    });
  },
  feedHead: (key, items) => {
    const { feed } = get();
    if (feed.key !== key) return;
    set({ feed: withLiveFeed(feed, items) });
  },
  showPending: () => {
    const { feed } = get();
    if (feed.pending.length === 0) return;
    set({ feed: { ...feed, items: [...feed.pending, ...feed.items].sort(byNewest), pending: [] } });
  },
  setAtTop: (atTop) => {
    const { feed } = get();
    if (feed.atTop === atTop) return;
    // Back at the top: what was waiting is shown (nothing moves under the reader's eyes).
    const next = { ...feed, atTop };
    set({
      feed:
        atTop && feed.pending.length
          ? { ...next, items: [...feed.pending, ...feed.items].sort(byNewest), pending: [] }
          : next,
    });
  },
  addLive: (item, now = Date.now()) => {
    const feature = itemToFeature(item);
    if (feature) get().add(feature, now);
    const { feed, breaking, liveCount } = get();
    set({
      feed: withLiveFeed(feed, [item]),
      breaking: withBreaking(breaking, [item], now),
      liveCount: liveCount + 1,
      lastLive: item,
    });
  },
  mergeBreaking: (items, now = Date.now()) => {
    set({ breaking: withBreaking(get().breaking, items, now) });
  },
  setHighlight: (highlightId) => {
    if (get().highlightId !== highlightId) set({ highlightId });
  },
  requestFocus: (id) => set({ focusRequest: { id, seq: (get().focusRequest?.seq ?? 0) + 1 } }),
}));
