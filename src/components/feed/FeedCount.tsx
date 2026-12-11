"use client";

import { useVisibleNews } from "@/components/filters/use-visible";

/** "N en el mapa": located news of the last 24 h that pass the filters, live. */
export function FeedCount() {
  const { loaded, visible } = useVisibleNews();
  return (
    <p className="font-mono text-xs text-muted tabular-nums">
      {loaded ? `${visible.length} en el mapa` : "…"}
    </p>
  );
}
