"use client";

import { useMemo, useRef, useState } from "react";
import { useNewsStore } from "@/components/map/news-store";
import { visibleContext, visibleNews } from "@/components/map/visible";
import { CATEGORIES, categoryColorVar } from "@/lib/categories";
import { formatClock } from "@/lib/format-time";
import {
  BAR_COUNT,
  barIndex,
  barsToHours,
  barsToSpan,
  hourBars,
  hourLabel,
  hoursToBars,
  type BarRange,
} from "@/lib/filters/hours";
import { useSelectedDepartment } from "./use-visible";
import { usePlayback } from "./use-playback";

const FULL: BarRange = { from: 0, to: BAR_COUNT };
const VIEW_W = BAR_COUNT * 10;
const VIEW_H = 36;

/**
 * Timeline under the map (feature 008): news per hour of the last 24 h (El Salvador time),
 * stacked by category, with a range picked by dragging or with two keyboard sliders, and
 * the "Reproducir el día" controls.
 */
export function Timeline() {
  usePlayback();
  const items = useNewsStore((s) => s.items);
  const filters = useNewsStore((s) => s.filters);
  const now = useNewsStore((s) => s.now);
  // Hour labels depend on the clock: render them once the browser has loaded the news, so
  // the server HTML (another clock) and the first client render match.
  const ready = useNewsStore((s) => s.loaded);
  const playback = useNewsStore((s) => s.playback);
  const setHours = useNewsStore((s) => s.setHours);
  const department = useSelectedDepartment();
  const chartRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ anchor: number; handle: "from" | "to" | null } | null>(null);
  const [draft, setDraft] = useState<BarRange | null>(null);

  const bars = useMemo(() => hourBars(now), [now]);
  const committed = filters.hours ? hoursToBars(filters.hours.from, filters.hours.to, now) : FULL;
  const range = draft ?? committed;

  // Histogram: category and department filters apply, hours and replay do not.
  const stacks = useMemo(() => {
    const ctx = visibleContext(
      {
        filters: { categories: filters.categories, hours: null },
        playback: { ...playback, clock: null },
        now,
      },
      department,
    );
    const counts = Array.from({ length: BAR_COUNT }, () => new Map<string, number>());
    for (const f of visibleNews(items.values(), ctx)) {
      const i = barIndex(Date.parse(f.properties.publishedAt), now);
      if (i >= 0)
        counts[i].set(f.properties.category, (counts[i].get(f.properties.category) ?? 0) + 1);
    }
    return counts;
  }, [items, filters.categories, playback, now, department]);
  const max = Math.max(1, ...stacks.map((m) => [...m.values()].reduce((a, b) => a + b, 0)));

  const commit = (next: BarRange) => {
    const clamped = {
      from: Math.max(0, Math.min(next.from, BAR_COUNT - 1)),
      to: Math.max(1, Math.min(next.to, BAR_COUNT)),
    };
    if (clamped.to <= clamped.from) clamped.to = clamped.from + 1;
    setHours(clamped.from === 0 && clamped.to === BAR_COUNT ? null : barsToHours(clamped, now));
  };

  /** Bar index under a pointer x (0–24, rounded to the nearest edge or bar). */
  const barAt = (clientX: number, edge: boolean) => {
    const rect = chartRef.current!.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * BAR_COUNT;
    return Math.max(0, Math.min(BAR_COUNT, edge ? Math.round(x) : Math.floor(x)));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (playback.status !== "idle") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const handle = (e.target as HTMLElement).dataset.handle as "from" | "to" | undefined;
    if (handle) {
      dragRef.current = { anchor: handle === "from" ? range.to : range.from, handle };
      return;
    }
    const bar = Math.min(barAt(e.clientX, false), BAR_COUNT - 1);
    dragRef.current = { anchor: bar, handle: null };
    setDraft({ from: bar, to: bar + 1 });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.handle) {
      const edge = barAt(e.clientX, true);
      setDraft(
        drag.handle === "from"
          ? { from: Math.min(edge, drag.anchor - 1), to: drag.anchor }
          : { from: drag.anchor, to: Math.max(edge, drag.anchor + 1) },
      );
    } else {
      const bar = Math.min(barAt(e.clientX, false), BAR_COUNT - 1);
      setDraft({ from: Math.min(bar, drag.anchor), to: Math.max(bar, drag.anchor) + 1 });
    }
  };

  const onPointerUp = () => {
    dragRef.current = null;
    if (draft) commit(draft);
    setDraft(null);
  };

  const onHandleKey = (handle: "from" | "to") => (e: React.KeyboardEvent) => {
    const step = {
      ArrowLeft: -1,
      ArrowDown: -1,
      ArrowRight: 1,
      ArrowUp: 1,
      PageDown: -6,
      PageUp: 6,
    }[e.key];
    let next: BarRange | null = null;
    if (step !== undefined) {
      next =
        handle === "from"
          ? { ...range, from: Math.min(range.from + step, range.to - 1) }
          : { ...range, to: Math.max(range.to + step, range.from + 1) };
    } else if (e.key === "Home") {
      next = handle === "from" ? { ...range, from: 0 } : { ...range, to: range.from + 1 };
    } else if (e.key === "End") {
      next = handle === "from" ? { ...range, from: range.to - 1 } : { ...range, to: BAR_COUNT };
    }
    if (!next) return;
    e.preventDefault();
    commit(next);
  };

  // --- Replay -----------------------------------------------------------------------------
  const play = () => {
    const store = useNewsStore.getState();
    if (playback.status === "paused") return store.resumePlayback();
    if (playback.status === "playing") return store.pausePlayback();
    const span = barsToSpan(range, now);
    store.startPlayback(span.since, span.until ?? Date.now());
  };
  const clockPos =
    playback.clock !== null
      ? ((playback.clock - bars[0].start) / (BAR_COUNT * 3_600_000)) * 100
      : null;
  const label = (i: number) =>
    ready ? hourLabel(i >= BAR_COUNT ? (bars[BAR_COUNT - 1].hour + 1) % 24 : bars[i].hour) : "";
  const rangeText =
    range.from === 0 && range.to === BAR_COUNT
      ? "Últimas 24 horas"
      : `${label(range.from)}–${range.to >= BAR_COUNT ? "ahora" : label(range.to)}`;

  return (
    <section aria-label="Línea de tiempo" className="flex flex-col gap-1.5" data-testid="timeline">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={play}
          aria-label={
            playback.status === "playing"
              ? "Pausar la reproducción"
              : playback.status === "paused"
                ? "Seguir reproduciendo"
                : "Reproducir el día"
          }
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-fg px-3 py-1 text-xs font-medium text-bg"
        >
          <span aria-hidden="true">{playback.status === "playing" ? "❚❚" : "▶"}</span>
          <span className="max-sm:sr-only">
            {playback.status === "playing"
              ? "Pausa"
              : playback.status === "paused"
                ? "Seguir"
                : "Reproducir el día"}
          </span>
        </button>
        {playback.status !== "idle" && (
          <>
            <button
              type="button"
              onClick={() => useNewsStore.getState().setPlaybackSpeed(playback.speed === 1 ? 2 : 1)}
              aria-label={`Velocidad ×${playback.speed}. Cambiar a ×${playback.speed === 1 ? 2 : 1}`}
              className="shrink-0 rounded-full border border-line px-2 py-1 font-mono text-[0.65rem] text-fg"
            >
              ×{playback.speed}
            </button>
            <button
              type="button"
              onClick={() => useNewsStore.getState().stopPlayback()}
              className="shrink-0 rounded-full border border-line px-2.5 py-1 text-xs text-fg"
            >
              Terminar
            </button>
            <p
              role="status"
              className="truncate font-mono text-[0.65rem] text-muted"
              data-testid="playback-status"
            >
              {playback.clock !== null && formatClock(new Date(playback.clock).toISOString())}
              {playback.queue.length > 0 &&
                ` · ${playback.queue.length} ${playback.queue.length === 1 ? "noticia nueva" : "noticias nuevas"} en espera`}
            </p>
          </>
        )}
        <p className="ml-auto shrink-0 font-mono text-[0.65rem] tracking-wider text-muted uppercase">
          {rangeText}
        </p>
        {(filters.hours || draft) && playback.status === "idle" && (
          <button
            type="button"
            onClick={() => setHours(null)}
            className="shrink-0 text-xs text-fg underline underline-offset-2"
          >
            Todo el día
          </button>
        )}
      </div>

      <div
        ref={chartRef}
        className="relative h-10 touch-none select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="size-full"
        >
          {stacks.map((stack, i) => {
            let y = VIEW_H;
            const inRange = i >= range.from && i < range.to;
            return (
              <g key={i} opacity={inRange ? 1 : 0.25}>
                <rect x={i * 10} y={0} width={10} height={VIEW_H} fill="transparent" />
                {CATEGORIES.map((c) => {
                  const n = stack.get(c.slug) ?? 0;
                  if (!n) return null;
                  const h = (n / max) * (VIEW_H - 2);
                  y -= h;
                  return (
                    <rect
                      key={c.slug}
                      x={i * 10 + 1}
                      y={y}
                      width={8}
                      height={h}
                      style={{ fill: categoryColorVar(c.slug) }}
                    />
                  );
                })}
                <rect
                  x={i * 10 + 1}
                  y={VIEW_H - 1}
                  width={8}
                  height={1}
                  style={{ fill: "var(--line)" }}
                />
              </g>
            );
          })}
        </svg>
        {/* Selection edges: keyboard sliders (WAI-ARIA multi-thumb slider). */}
        {(["from", "to"] as const).map((handle) => {
          const value = handle === "from" ? range.from : range.to;
          return (
            <div
              key={handle}
              role="slider"
              tabIndex={playback.status === "idle" ? 0 : -1}
              data-handle={handle}
              aria-label={handle === "from" ? "Desde" : "Hasta"}
              aria-valuemin={handle === "from" ? 0 : range.from + 1}
              aria-valuemax={handle === "from" ? range.to - 1 : BAR_COUNT}
              aria-valuenow={value}
              aria-valuetext={
                handle === "to" && value >= BAR_COUNT ? "ahora" : label(value) || undefined
              }
              onKeyDown={onHandleKey(handle)}
              className="absolute top-0 bottom-0 z-10 w-3 -translate-x-1/2 cursor-ew-resize rounded-sm focus-visible:outline-2 focus-visible:outline-accent"
              style={{ left: `${(value / BAR_COUNT) * 100}%` }}
            >
              <span
                aria-hidden="true"
                data-handle={handle}
                className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-accent"
              />
            </div>
          );
        })}
        {clockPos !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-alert"
            style={{ left: `${clockPos}%` }}
          />
        )}
      </div>
      <div aria-hidden="true" className="flex justify-between font-mono text-[0.58rem] text-muted">
        {[0, 6, 12, 18].map((i) => (
          <span key={i}>{label(i)}</span>
        ))}
        <span>ahora</span>
      </div>
    </section>
  );
}
