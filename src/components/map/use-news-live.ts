"use client";

import { useEffect } from "react";
import { getBrowserSupabase, subscribeToNews } from "@/lib/realtime/news-channel";
import { rowToItem } from "@/lib/realtime/news-row";
import type { NewsFeatureCollection, NewsPage } from "@/types/news";
import { useNewsStore } from "./news-store";

/** Every located item of the last 24 h (the API default window). */
const WINDOW_URL = "/api/news?format=geojson&limit=1000";
/** Fallback while Realtime is down (spec 006). */
const POLL_MS = 60_000;
/** The API is cached 30 s on the CDN: a second catch-up after reconnecting sees past it. */
const CATCH_UP_AGAIN_MS = 35_000;
const TICK_MS = 60_000;
const BREAKING_MS = 30 * 60_000;

async function fetchWindow(live: boolean) {
  const response = await fetch(WINDOW_URL);
  if (!response.ok) throw new Error(`GET /api/news → ${response.status}`);
  const collection = (await response.json()) as NewsFeatureCollection;
  useNewsStore.getState().mergeWindow(collection, { live });
}

/**
 * News of the last 30 min for the ticker, located or not. `since` is rounded to the minute
 * so every reader in that minute shares the CDN-cached answer.
 */
async function fetchBreaking() {
  const since = new Date(Math.floor((Date.now() - BREAKING_MS) / 60_000) * 60_000).toISOString();
  const response = await fetch(`/api/news?limit=50&since=${encodeURIComponent(since)}`);
  if (!response.ok) throw new Error(`GET /api/news → ${response.status}`);
  const page = (await response.json()) as NewsPage;
  useNewsStore.getState().mergeBreaking(page.items);
}

/**
 * Keeps the news store current: the API at start, then Supabase Realtime, with polling
 * while the channel is down. The channel is closed while the tab is hidden (one connection
 * per visible tab keeps us within the free plan) and reopened, with a catch-up, on return.
 */
export function useNewsLive() {
  useEffect(() => {
    const store = useNewsStore.getState;
    const supabase = getBrowserSupabase();
    const sourceNames = new Map<string, string>();
    let unsubscribe: (() => void) | null = null;
    let catchUpTimer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;

    const refresh = () => fetchWindow(store().loaded).catch(() => {});
    const refreshBreaking = () => fetchBreaking().catch(() => {});

    async function loadSourceNames() {
      if (!supabase) return;
      const { data } = await supabase.from("sources").select("id, name");
      for (const s of data ?? []) sourceNames.set(s.id as string, s.name as string);
    }

    async function onInsert(row: unknown) {
      const sourceId = (row as { source_id?: unknown } | null)?.source_id;
      if (typeof sourceId === "string" && !sourceNames.has(sourceId)) await loadSourceNames();
      const item = rowToItem(row, sourceNames);
      if (item && !disposed) store().addLive(item);
    }

    function connect() {
      if (!supabase || unsubscribe) return;
      unsubscribe = subscribeToNews(supabase, {
        onInsert: (row) => void onInsert(row),
        onStatus: (status) => {
          const wasLive = store().status === "live";
          store().setStatus(status);
          // Back online after a gap: fetch what was inserted meanwhile.
          if (status === "live" && !wasLive && store().loaded) {
            void refresh();
            clearTimeout(catchUpTimer);
            catchUpTimer = setTimeout(() => void refresh(), CATCH_UP_AGAIN_MS);
          }
        },
      });
    }

    function disconnect() {
      unsubscribe?.();
      unsubscribe = null;
    }

    function onVisibility() {
      if (document.visibilityState === "hidden") {
        disconnect();
        store().setStatus("reconnecting");
      } else {
        store().tick();
        connect();
        if (!supabase) void refresh();
      }
    }

    if (!supabase) store().setStatus("reconnecting");
    // If this first load fails, the poll below retries it (without pulsing everything).
    void refresh().finally(() => void loadSourceNames().finally(connect));
    void refreshBreaking();

    const poll = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (store().status !== "live" || !store().loaded) void refresh();
    }, POLL_MS);
    const tick = setInterval(() => {
      store().tick();
      // The ticker also catches what Realtime may have missed (cheap: cached per minute).
      if (document.visibilityState === "visible") void refreshBreaking();
    }, TICK_MS);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      disconnect();
      clearInterval(poll);
      clearInterval(tick);
      clearTimeout(catchUpTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
}
