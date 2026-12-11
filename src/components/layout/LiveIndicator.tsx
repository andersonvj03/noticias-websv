import type { NewsLiveStatus } from "@/components/map/news-store";

export type LiveStatus = NewsLiveStatus;

const LABELS: Record<LiveStatus, string> = {
  live: "En vivo",
  reconnecting: "Reconectando…",
  // Honest real-time: we only claim "En vivo" once the Realtime channel has joined.
  connecting: "Conectando…",
};

const DOT: Record<LiveStatus, string> = {
  live: "bg-live animate-live-pulse",
  reconnecting: "bg-cat-transito",
  connecting: "bg-muted",
};

export function LiveIndicator({
  status = "connecting",
  compact = false,
}: {
  status?: LiveStatus;
  /** Dot only; the label stays available to screen readers and as a tooltip. */
  compact?: boolean;
}) {
  return (
    <p
      className="flex items-center gap-2 font-mono text-xs tracking-wider whitespace-nowrap text-muted uppercase"
      role="status"
      title={compact ? LABELS[status] : undefined}
    >
      <span aria-hidden="true" className={`inline-block size-2 rounded-full ${DOT[status]}`} />
      <span className={compact ? "sr-only" : undefined}>{LABELS[status]}</span>
    </p>
  );
}
