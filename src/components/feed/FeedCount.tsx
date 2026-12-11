"use client";

import { useNewsStore } from "@/components/map/news-store";

/** "N en el mapa": located news of the last 24 h, live. */
export function FeedCount() {
  const count = useNewsStore((s) => s.items.size);
  const loaded = useNewsStore((s) => s.loaded);
  return (
    <p className="font-mono text-xs text-muted tabular-nums">
      {loaded ? `${count} en el mapa` : "…"}
    </p>
  );
}
