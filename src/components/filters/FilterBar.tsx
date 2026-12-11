"use client";

import { useState } from "react";
import { useNewsStore } from "@/components/map/news-store";
import { CategoryChips } from "./CategoryChips";
import { DepartmentCombobox } from "./DepartmentCombobox";
import type { DepartmentOption } from "./filter-actions";
import { useFilterUrl } from "./use-filter-url";
import { useSelectedDepartment } from "./use-visible";

/**
 * Filters above the map (feature 008): categories and department. On phones they fold
 * into a "Filtros (N)" button.
 */
export function FilterBar({ departments }: { departments: DepartmentOption[] }) {
  useFilterUrl(departments);
  const [open, setOpen] = useState(false);
  const categories = useNewsStore((s) => s.filters.categories.length);
  const hours = useNewsStore((s) => (s.filters.hours ? 1 : 0));
  const department = useSelectedDepartment() ? 1 : 0;
  const active = categories + hours + department;

  return (
    <div className="border-b border-line bg-bg px-3 py-2 md:px-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="filter-panel"
        onClick={() => setOpen((o) => !o)}
        className="rounded-full border border-line px-3 py-1 text-xs font-medium text-fg md:hidden"
      >
        Filtros{active ? ` (${active})` : ""} <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      <div
        id="filter-panel"
        className={`flex-col gap-2 max-md:mt-2 md:flex md:flex-row md:items-center md:gap-3 ${open ? "flex" : "hidden"}`}
      >
        <DepartmentCombobox departments={departments} />
        <div className="min-w-0 md:flex-1">
          <CategoryChips />
        </div>
      </div>
    </div>
  );
}
