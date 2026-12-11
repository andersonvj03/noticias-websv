"use client";

import { useEffect, useRef, useState } from "react";
import { useNewsStore } from "@/components/map/news-store";

/** At most one announcement every 30 s (spec 007), grouping what arrived meanwhile. */
export const ANNOUNCE_EVERY_MS = 30_000;

export function announcement(count: number, latestTitle: string | null) {
  if (count === 1 && latestTitle) return `Nueva noticia: ${latestTitle}`;
  return `${count} noticias nuevas`;
}

/** Polite live region that tells screen-reader users about live arrivals. */
export function LiveAnnouncer() {
  const [message, setMessage] = useState("");
  const announcedRef = useRef(0);
  const lastAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    announcedRef.current = useNewsStore.getState().liveCount;
    const flush = () => {
      timerRef.current = undefined;
      const { liveCount, lastLive } = useNewsStore.getState();
      const count = liveCount - announcedRef.current;
      if (count <= 0) return;
      announcedRef.current = liveCount;
      lastAtRef.current = Date.now();
      setMessage(announcement(count, lastLive?.title ?? null));
    };
    const unsubscribe = useNewsStore.subscribe((state, prev) => {
      if (state.liveCount === prev.liveCount || timerRef.current) return;
      const wait = Math.max(0, lastAtRef.current + ANNOUNCE_EVERY_MS - Date.now());
      timerRef.current = setTimeout(flush, wait);
    });
    return () => {
      unsubscribe();
      clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <p aria-live="polite" aria-atomic="true" className="sr-only" data-testid="live-announcer">
      {message}
    </p>
  );
}
