const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

const clock = new Intl.DateTimeFormat("es-SV", {
  timeZone: "America/El_Salvador",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "10:42" in El Salvador time, whatever the reader's time zone. */
export function formatClock(iso: string): string {
  return clock.format(new Date(iso));
}

/** "hace 12 min", "hace 3 h"… relative to `now` (ms). Future times (clock skew) read as "ahora". */
export function formatAgo(iso: string, now: number): string {
  const elapsed = now - new Date(iso).getTime();
  if (elapsed < MINUTE_MS) return "ahora";
  if (elapsed < HOUR_MS) return `hace ${Math.floor(elapsed / MINUTE_MS)} min`;
  if (elapsed < 24 * HOUR_MS) return `hace ${Math.floor(elapsed / HOUR_MS)} h`;
  const days = Math.floor(elapsed / (24 * HOUR_MS));
  return `hace ${days} ${days === 1 ? "día" : "días"}`;
}

/** "hace 12 min · 10:42" (spec 006). */
export function formatNewsTime(iso: string, now: number): string {
  return `${formatAgo(iso, now)} · ${formatClock(iso)}`;
}
