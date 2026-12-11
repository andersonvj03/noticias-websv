/**
 * The timeline (feature 008): the last 24 h as 24 one-hour bars in El Salvador time.
 * El Salvador is UTC−6 all year (no daylight saving since 1987), so local hours start at
 * the same instants as UTC hours.
 */
const HOUR_MS = 3_600_000;
const SV_OFFSET_HOURS = -6;
export const BAR_COUNT = 24;

/** El Salvador hour of day (0–23) of an instant. */
export function svHour(ms: number): number {
  return (((Math.floor(ms / HOUR_MS) + SV_OFFSET_HOURS) % 24) + 24) % 24;
}

export interface HourBar {
  /** Start of the bar (ms, UTC). The last bar is the current, unfinished hour. */
  start: number;
  /** El Salvador hour of day shown under the bar. */
  hour: number;
}

/** The 24 bars ending with the current hour, oldest first. */
export function hourBars(now: number): HourBar[] {
  const current = Math.floor(now / HOUR_MS) * HOUR_MS;
  return Array.from({ length: BAR_COUNT }, (_, i) => {
    const start = current - (BAR_COUNT - 1 - i) * HOUR_MS;
    return { start, hour: svHour(start) };
  });
}

/** A range of bars: `from` included, `to` excluded (bar indexes 0–24). */
export interface BarRange {
  from: number;
  to: number;
}

/**
 * URL hours (`desde=14&hasta=18`) → bar indexes. `hasta` is excluded: 14–18 covers
 * 14:00–17:59. Hours refer to their latest occurrence in the window; a range may cross
 * midnight (22–3). When `hasta` does not come after `desde` in the window it means "now".
 */
export function hoursToBars(from: number, to: number, now: number): BarRange {
  const bars = hourBars(now);
  const start = bars.findIndex((b) => b.hour === from);
  let end = bars.findIndex((b) => b.hour === to);
  if (end <= start) end = BAR_COUNT;
  return { from: start, to: end };
}

/** Bar indexes → URL hours. */
export function barsToHours(range: BarRange, now: number): { from: number; to: number } {
  const bars = hourBars(now);
  const from = bars[range.from].hour;
  const to = range.to >= BAR_COUNT ? (bars[BAR_COUNT - 1].hour + 1) % 24 : bars[range.to].hour;
  return { from, to };
}

/** Time span of a bar range: `until` is `null` when it reaches the present (open end). */
export function barsToSpan(range: BarRange, now: number): { since: number; until: number | null } {
  const bars = hourBars(now);
  return {
    since: bars[range.from].start,
    until: range.to >= BAR_COUNT ? null : bars[range.to].start,
  };
}

/** Bar index of an instant, or −1 outside the window. */
export function barIndex(ms: number, now: number): number {
  const first = hourBars(now)[0].start;
  const i = Math.floor((ms - first) / HOUR_MS);
  return i >= 0 && i < BAR_COUNT ? i : -1;
}

/** "14:00" */
export const hourLabel = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
