import { create } from "zustand";
import type { CategorySlug } from "@/lib/categories";
import { svHour } from "@/lib/filters/hours";
import { NO_FILTERS, type Filters } from "@/lib/filters/schema";
import { itemToFeature } from "@/lib/realtime/news-row";
import type { NewsFeature, NewsFeatureCollection, NewsItem, NewsPage } from "@/types/news";
import { inWindow, NEW_MS, PULSE_MS, PULSE_STAGGER_MS } from "./news-data";

/** Feed tabs (feature 007): located news or national news (no point). */
export type FeedTab = "map" | "national";

export interface FeedState {
  tab: FeedTab;
  /** Department filter (SLV.0xx) from the selected area, or `null`. */
  department: string | null;
  /** Category and hour filters (feature 008) the list was loaded with. */
  categories: CategorySlug[];
  hours: Filters["hours"];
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

export interface FeedQuery {
  tab: FeedTab;
  department: string | null;
  categories: CategorySlug[];
  hours: Filters["hours"];
}

/** Identifies a feed query by its filters (hours, not instants: stable while time passes). */
export const feedKey = (q: FeedQuery) =>
  [
    q.tab,
    q.department ?? "",
    q.categories.join(","),
    q.hours ? `${q.hours.from}-${q.hours.to}` : "",
  ].join("|");

/**
 * Whether a live item belongs in the current feed. Live items are brand new, so an hour
 * range that ends before the current hour never takes them.
 */
export function matchesFeed(item: NewsItem, feed: FeedQuery, liveSpanOpen = true) {
  const located = item.geo.point !== null;
  if (feed.tab === "map" ? !located : located) return false;
  if (feed.categories.length && !feed.categories.includes(item.category)) return false;
  if (feed.hours && !liveSpanOpen) return false;
  return !feed.department || item.geo.departmentCode === feed.department;
}

export type PlaybackStatus = "idle" | "playing" | "paused";

export interface PlaybackState {
  status: PlaybackStatus;
  speed: 1 | 2;
  /** Virtual clock (ms): only news published up to it are shown while playing. */
  clock: number | null;
  /** Span being replayed. */
  from: number;
  to: number;
  /** Live arrivals held until the replay ends ("N noticias nuevas en espera"). */
  queue: NewsItem[];
}

const initialFeed: FeedState = {
  tab: "map",
  department: null,
  categories: [],
  hours: null,
  key: feedKey({ tab: "map", department: null, categories: [], hours: null }),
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
  feedReset: (query: FeedQuery) => void;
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

  // --- Filters and replay (feature 008) ---
  /** Category and hour filters; the department comes from the map selection. */
  filters: Pick<Filters, "categories" | "hours">;
  setCategories: (categories: CategorySlug[]) => void;
  setHours: (hours: Filters["hours"]) => void;
  playback: PlaybackState;
  startPlayback: (from: number, to: number) => void;
  pausePlayback: () => void;
  resumePlayback: () => void;
  setPlaybackSpeed: (speed: 1 | 2) => void;
  /** Moves the virtual clock; news it passes pulse as if they were arriving. */
  advancePlayback: (clock: number) => void;
  /** Ends the replay and releases the queued live news. */
  stopPlayback: () => void;
}

const byNewest = (a: NewsItem, b: NewsItem) =>
  b.publishedAt.localeCompare(a.publishedAt) || b.id.localeCompare(a.id);

/** Live items go on top while the reader is at the top; otherwise they wait in `pending`. */
function withLiveFeed(feed: FeedState, incoming: NewsItem[]): FeedState {
  const known = new Set([...feed.items, ...feed.pending].map((i) => i.id));
  const open = feedSpanIsOpen(feed.hours);
  const fresh = incoming.filter((i) => !known.has(i.id) && matchesFeed(i, feed, open));
  if (fresh.length === 0) return feed;
  if (feed.atTop) return { ...feed, items: [...fresh, ...feed.items].sort(byNewest) };
  return { ...feed, pending: [...fresh, ...feed.pending].sort(byNewest) };
}

/** An hour range reaches the present when its end is the next hour (or it has none). */
function feedSpanIsOpen(hours: Filters["hours"], now = Date.now()) {
  return !hours || hours.to === (svHour(now) + 1) % 24;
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
  feedReset: (query) => {
    const key = feedKey(query);
    if (get().feed.key === key && get().feed.status !== "error") return;
    set({ feed: { ...initialFeed, ...query, key, seeded: true } });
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
    const { playback } = get();
    if (playback.status !== "idle") {
      // Replaying the day: hold it until the end.
      if (!playback.queue.some((q) => q.id === item.id)) {
        set({ playback: { ...playback, queue: [...playback.queue, item] } });
      }
      return;
    }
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

  filters: { categories: NO_FILTERS.categories, hours: NO_FILTERS.hours },
  setCategories: (categories) => set({ filters: { ...get().filters, categories } }),
  setHours: (hours) => set({ filters: { ...get().filters, hours } }),
  playback: { status: "idle", speed: 1, clock: null, from: 0, to: 0, queue: [] },
  startPlayback: (from, to) =>
    set({ playback: { ...get().playback, status: "playing", clock: from, from, to, queue: [] } }),
  pausePlayback: () => {
    const { playback } = get();
    if (playback.status === "playing") set({ playback: { ...playback, status: "paused" } });
  },
  resumePlayback: () => {
    const { playback } = get();
    if (playback.status === "paused") set({ playback: { ...playback, status: "playing" } });
  },
  setPlaybackSpeed: (speed) => set({ playback: { ...get().playback, speed } }),
  advancePlayback: (clock) => {
    const { playback, items, arrivals } = get();
    if (playback.status === "idle" || playback.clock === null) return;
    // News published between the previous and the new clock "arrive": they pulse.
    const next = new Map(arrivals);
    const now = Date.now();
    let stagger = 0;
    for (const [id, f] of items) {
      const t = Date.parse(f.properties.publishedAt);
      if (t > playback.clock && t <= clock && stagger < 20) {
        next.set(id, now + stagger * PULSE_STAGGER_MS);
        stagger += 1;
      }
    }
    set({ playback: { ...playback, clock }, arrivals: stagger ? next : arrivals });
  },
  stopPlayback: () => {
    const { playback } = get();
    if (playback.status === "idle") return;
    set({ playback: { ...playback, status: "idle", clock: null, queue: [] } });
    for (const item of playback.queue) get().addLive(item);
  },
}));
