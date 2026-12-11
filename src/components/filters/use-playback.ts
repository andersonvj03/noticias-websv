"use client";

import { useEffect } from "react";
import { useNewsStore } from "@/components/map/news-store";

/** "Reproducir el día" lasts about 20 s at ×1 (spec 008), whatever the span. */
export const PLAYBACK_MS = 20_000;

/** Next clock value after `elapsed` ms of real time. */
export function stepClock(
  clock: number,
  elapsed: number,
  span: { from: number; to: number },
  speed: number,
) {
  const rate = (span.to - span.from) / PLAYBACK_MS;
  return Math.min(span.to, clock + elapsed * rate * speed);
}

/** Drives the replay's virtual clock with requestAnimationFrame while it is playing. */
export function usePlayback() {
  const status = useNewsStore((s) => s.playback.status);
  useEffect(() => {
    if (status !== "playing") return;
    let frame = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const store = useNewsStore.getState();
      const { playback } = store;
      if (playback.status !== "playing" || playback.clock === null) return;
      const clock = stepClock(playback.clock, t - last, playback, playback.speed);
      last = t;
      store.advancePlayback(clock);
      if (clock >= playback.to) {
        store.stopPlayback();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [status]);
}
