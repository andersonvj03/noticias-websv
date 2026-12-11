"use client";

import { useNewsStore } from "@/components/map/news-store";
import { LiveIndicator } from "./LiveIndicator";

/** LiveIndicator bound to the real Realtime connection state. */
export function ConnectedLiveIndicator({ compact = false }: { compact?: boolean }) {
  const status = useNewsStore((s) => s.status);
  return <LiveIndicator status={status} compact={compact} />;
}
