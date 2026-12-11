"use client";

import type { BBox } from "@/types/geo";
import { useMemo } from "react";
import { useMapStore } from "./map-store";
import { countByDepartment } from "./news-data";
import { useNewsStore } from "./news-store";

export interface DepartmentOption {
  code: string;
  name: string;
  bbox: BBox;
}

const LEVEL_LABEL = { departamento: "departamento", municipio: "municipio", distrito: "distrito" };

/**
 * Keyboard-accessible alternative to clicking the map (WCAG 2.2 AA): every department
 * is a button that triggers the same zoom, plus "Ver todo el país" to reset the view.
 */
export function DepartmentList({ departments }: { departments: DepartmentOption[] }) {
  const selectedArea = useMapStore((s) => s.selectedArea);
  const selectArea = useMapStore((s) => s.selectArea);
  const selectedDepartment = selectedArea?.code.slice(0, 7);
  const items = useNewsStore((s) => s.items);
  const now = useNewsStore((s) => s.now);
  const counts = useMemo(() => countByDepartment(items.values(), now), [items, now]);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-2 p-3 max-md:bottom-[7.5rem]">
      <div className="pointer-events-auto flex items-center justify-between gap-2 self-stretch">
        <p
          aria-live="polite"
          data-testid="selected-area"
          className="min-w-0 truncate rounded-sm bg-bg/80 px-2 py-1 font-mono text-[0.65rem] tracking-widest text-muted uppercase backdrop-blur"
        >
          {selectedArea ? (
            <>
              <span className="sr-only">Seleccionado: </span>
              <span className="text-fg">{selectedArea.name}</span> ·{" "}
              {LEVEL_LABEL[selectedArea.level]}
            </>
          ) : (
            "Todo el país"
          )}
        </p>
        <button
          type="button"
          onClick={() => selectArea(null)}
          disabled={!selectedArea}
          className="shrink-0 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-fg transition-colors hover:border-accent disabled:opacity-50"
        >
          Ver todo el país
        </button>
      </div>
      <nav aria-label="Departamentos" className="pointer-events-auto">
        <ul className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
          {departments.map((d) => {
            const active = selectedDepartment === d.code;
            const count = counts.get(d.code) ?? 0;
            return (
              <li key={d.code} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectArea({ ...d, level: "departamento" })}
                  className="group rounded-full border border-line bg-surface/90 px-3 py-1.5 text-xs whitespace-nowrap text-fg backdrop-blur transition-colors hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-bg"
                >
                  {d.name}
                  {count > 0 && " "}
                  {count > 0 && (
                    <span className="ml-0.5 font-mono text-[0.65rem] text-live group-aria-pressed:text-bg">
                      {count}
                      <span className="sr-only"> {count === 1 ? "noticia" : "noticias"} hoy</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
