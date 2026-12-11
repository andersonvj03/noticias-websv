"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNewsStore } from "@/components/map/news-store";

type Snap = "peek" | "half" | "full";
const SNAPS: Snap[] = ["peek", "half", "full"];
/** How far the sheet is pushed down at each height (CSS, so it also works before hydration). */
const OFFSET: Record<Snap, string> = {
  peek: "calc(100% - var(--sheet-peek))",
  half: "calc(100% - 50dvh)",
  full: "0px",
};
const LABEL: Record<Snap, string> = { peek: "asomado", half: "a media altura", full: "completo" };
const PHONE = "(max-width: 767px)";

/**
 * On phones the feed is a bottom sheet with three heights (peeking, half, full) over the map;
 * from 768 px it is a plain side panel. Dragged with pointer events, or with the handle
 * button (click cycles, arrow keys move up and down). Focus entering a peeking sheet opens
 * it; "Ver en el mapa" lowers it so the map shows.
 */
export function MobileSheet({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  const sheetRef = useRef<HTMLElement>(null);
  const dragRef = useRef<{
    startY: number;
    startOffset: number;
    offset: number;
    moved: boolean;
  } | null>(null);
  const justDraggedRef = useRef(false);
  const [snap, setSnap] = useState<Snap>("peek");
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  // "Ver en el mapa" on a phone: get out of the way.
  useEffect(
    () =>
      useNewsStore.subscribe((state, prev) => {
        if (state.focusRequest !== prev.focusRequest && window.matchMedia(PHONE).matches) {
          setSnap("peek");
        }
      }),
    [],
  );

  /** Pixel offset of each snap for the current sheet height. */
  const offsets = () => {
    const height = sheetRef.current?.offsetHeight ?? 0;
    const peek = parseFloat(getComputedStyle(sheetRef.current!).getPropertyValue("--sheet-peek"));
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return {
      peek: height - peek * rem,
      half: height - window.innerHeight / 2,
      full: 0,
    } satisfies Record<Snap, number>;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!window.matchMedia(PHONE).matches) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const start = offsets()[snap];
    dragRef.current = { startY: e.clientY, startOffset: start, offset: start, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dy) > 4) drag.moved = true;
    if (drag.moved) {
      drag.offset = Math.min(offsets().peek, Math.max(0, drag.startOffset + dy));
      setDragOffset(drag.offset);
    }
  };

  const onPointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    justDraggedRef.current = drag?.moved ?? false;
    if (!drag?.moved) {
      setDragOffset(null);
      return;
    }
    const positions = offsets();
    const at = drag.offset;
    const nearest = SNAPS.reduce((best, s) =>
      Math.abs(positions[s] - at) < Math.abs(positions[best] - at) ? s : best,
    );
    setSnap(nearest);
    setDragOffset(null);
  };

  const onHandleClick = () => {
    // A drag also ends with a click: only a real tap cycles.
    if (justDraggedRef.current) {
      justDraggedRef.current = false;
      return;
    }
    setSnap(SNAPS[(SNAPS.indexOf(snap) + 1) % SNAPS.length]);
  };

  const onHandleKey = (e: React.KeyboardEvent) => {
    const i = SNAPS.indexOf(snap);
    if (e.key === "ArrowUp") setSnap(SNAPS[Math.min(i + 1, 2)]);
    else if (e.key === "ArrowDown") setSnap(SNAPS[Math.max(i - 1, 0)]);
    else return;
    e.preventDefault();
  };

  const translate = dragOffset !== null ? `${dragOffset}px` : OFFSET[snap];

  return (
    <aside
      ref={sheetRef}
      aria-labelledby={labelledBy}
      data-sheet={snap}
      onFocus={(e) => {
        // Keyboard focus moving into the list of a peeking sheet opens it.
        if (snap === "peek" && e.target !== e.currentTarget.querySelector("[data-sheet-handle]")) {
          if (window.matchMedia(PHONE).matches) setSnap("half");
        }
      }}
      style={{ "--sheet-y": translate } as React.CSSProperties}
      className={`flex flex-col border-line bg-surface [--sheet-peek:7.5rem] md:border-t lg:min-h-0 lg:border-t-0 lg:border-l max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:h-[calc(100dvh-4.5rem)] max-md:translate-y-(--sheet-y) max-md:rounded-t-xl max-md:border-t max-md:shadow-[0_-8px_30px_color-mix(in_oklab,var(--bg)_70%,transparent)] ${dragOffset === null ? "max-md:transition-transform max-md:duration-300 motion-reduce:transition-none" : ""}`}
    >
      <button
        type="button"
        data-sheet-handle
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={onHandleClick}
        onKeyDown={onHandleKey}
        aria-label={`Panel de noticias ${LABEL[snap]}. Pulsa para cambiar su altura`}
        className="flex h-6 w-full shrink-0 touch-none items-center justify-center md:hidden"
      >
        <span aria-hidden="true" className="h-1 w-10 rounded-full bg-line" />
      </button>
      {children}
    </aside>
  );
}
