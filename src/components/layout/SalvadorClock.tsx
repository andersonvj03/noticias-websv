"use client";

import { useSyncExternalStore } from "react";

const formatter = new Intl.DateTimeFormat("es-SV", {
  timeZone: "America/El_Salvador",
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 15_000);
  return () => window.clearInterval(id);
}

// Minute precision so the snapshot is stable between ticks.
const getSnapshot = () => Math.floor(Date.now() / 60_000);
const getServerSnapshot = () => null;

/** Current date and time in El Salvador. Rendered only on the client to avoid hydration mismatches. */
export function SalvadorClock() {
  const minute = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (minute === null) return <span className="font-mono text-xs text-muted">&nbsp;</span>;

  const date = new Date(minute * 60_000);
  return (
    <time dateTime={date.toISOString()} className="font-mono text-xs text-muted tabular-nums">
      {formatter.format(date)} · SV
    </time>
  );
}
