"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useMapStore } from "@/components/map/map-store";
import { foldText } from "@/geo/normalize-text";
import { selectDepartment, type DepartmentOption } from "./filter-actions";
import { useSelectedDepartment, useVisibleNews } from "./use-visible";

const ALL = "__all__";
const LEVEL = { departamento: "departamento", municipio: "municipio", distrito: "distrito" };

/**
 * Department filter following the WAI-ARIA combobox pattern (list autocomplete):
 * type to narrow, arrows to move, Enter to choose, Escape to close. Synced with the map
 * selection; each option shows its news count under the other filters.
 */
export function DepartmentCombobox({ departments }: { departments: DepartmentOption[] }) {
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const selectedArea = useMapStore((s) => s.selectedArea);
  const department = useSelectedDepartment();
  const { byDepartment } = useVisibleNews();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  const selectedName = departments.find((d) => d.code === department)?.name ?? "";
  const text = query ?? selectedName;

  const options = useMemo(() => {
    const q = foldText(query ?? "");
    const matches = departments.filter((d) => !q || foldText(d.name).includes(q));
    return [{ code: ALL, name: "Todo el país" }, ...matches];
  }, [departments, query]);

  const choose = (code: string) => {
    selectDepartment(code === ALL ? null : code, departments);
    setQuery(null);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const delta = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + delta + options.length) % options.length);
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      const option = options[active];
      if (option) choose(option.code);
    } else if (e.key === "Escape") {
      setQuery(null);
      setOpen(false);
    }
  };

  const activeId = open && options[active] ? `${id}-opt-${options[active].code}` : undefined;

  return (
    <div className="relative flex min-w-0 items-center gap-2">
      <label htmlFor={`${id}-input`} className="sr-only">
        Departamento
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={`${id}-input`}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          placeholder="Todo el país"
          value={text}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(e.target.value ? 1 : 0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => {
            setQuery(null);
            setOpen(false);
          }}
          onKeyDown={onKeyDown}
          className="w-44 rounded-full border border-line bg-surface py-1 pr-7 pl-3 text-xs text-fg placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[0.6rem] text-muted"
        >
          ▾
        </span>
        {open && (
          <ul
            id={listId}
            role="listbox"
            aria-label="Departamentos"
            className="absolute top-full left-0 z-30 mt-1 max-h-72 w-56 overflow-y-auto rounded-sm border border-line bg-surface py-1 shadow-lg"
          >
            {options.map((o, i) => {
              const count = o.code === ALL ? null : (byDepartment.get(o.code) ?? 0);
              const selected = o.code === ALL ? department === null : o.code === department;
              return (
                <li
                  key={o.code}
                  id={`${id}-opt-${o.code}`}
                  role="option"
                  aria-selected={selected}
                  // mousedown: choose before the input's blur closes the list.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(o.code);
                  }}
                  onMouseEnter={() => setActive(i)}
                  className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-xs ${
                    i === active ? "bg-accent/15 text-fg" : "text-fg"
                  } ${selected ? "font-semibold" : ""}`}
                >
                  {o.name}
                  {count !== null && (
                    <span className={`font-mono ${count ? "text-live" : "text-muted"}`}>
                      {count}
                      <span className="sr-only"> {count === 1 ? "noticia" : "noticias"}</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {selectedArea && (
        <button
          type="button"
          onClick={() => {
            choose(ALL);
            inputRef.current?.focus();
          }}
          className="shrink-0 rounded-full border border-line px-2.5 py-1 text-xs text-fg transition-colors hover:border-accent"
        >
          Ver todo el país
        </button>
      )}
      <p aria-live="polite" data-testid="selected-area" className="sr-only">
        {selectedArea
          ? `Seleccionado: ${selectedArea.name} · ${LEVEL[selectedArea.level]}`
          : "Todo el país"}
      </p>
      {selectedArea && selectedArea.level !== "departamento" && (
        <p className="truncate font-mono text-[0.65rem] tracking-widest text-muted uppercase">
          {selectedArea.name} · {LEVEL[selectedArea.level]}
        </p>
      )}
    </div>
  );
}
