export type LiveStatus = "live" | "reconnecting" | "idle";

const LABELS: Record<LiveStatus, string> = {
  live: "En vivo",
  reconnecting: "Reconectando…",
  // Honest real-time: until ingestion exists (feature 004/006) we don't claim to be live.
  idle: "En preparación",
};

const DOT: Record<LiveStatus, string> = {
  live: "bg-live animate-live-pulse",
  reconnecting: "bg-cat-transito",
  idle: "bg-muted",
};

export function LiveIndicator({
  status = "idle",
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
