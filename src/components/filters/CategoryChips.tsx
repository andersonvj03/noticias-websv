"use client";

import { useNewsStore } from "@/components/map/news-store";
import { CATEGORIES, categoryColorVar, type CategorySlug } from "@/lib/categories";

/** Category toggles with their color (several at once); "Todas" clears them. */
export function CategoryChips() {
  const selected = useNewsStore((s) => s.filters.categories);
  const setCategories = useNewsStore((s) => s.setCategories);

  const toggle = (slug: CategorySlug) => {
    const next = selected.includes(slug) ? selected.filter((c) => c !== slug) : [...selected, slug];
    // Canonical order, so the URL does not depend on the click order.
    setCategories(CATEGORIES.map((c) => c.slug).filter((c) => next.includes(c)));
  };

  const chip =
    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs whitespace-nowrap transition-colors";

  return (
    <div
      role="group"
      aria-label="Categorías"
      className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:thin]"
    >
      <button
        type="button"
        aria-pressed={selected.length === 0}
        onClick={() => setCategories([])}
        className={`${chip} border-line text-fg hover:border-accent aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-bg`}
      >
        Todas
      </button>
      {CATEGORIES.map((c) => {
        const on = selected.includes(c.slug);
        return (
          <button
            key={c.slug}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(c.slug)}
            className={`${chip} ${on ? "text-fg" : "border-line text-muted hover:text-fg"}`}
            style={
              on
                ? {
                    borderColor: categoryColorVar(c.slug),
                    backgroundColor: `color-mix(in oklab, ${categoryColorVar(c.slug)} 18%, transparent)`,
                  }
                : undefined
            }
          >
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ backgroundColor: categoryColorVar(c.slug) }}
            />
            {c.label}
          </button>
        );
      })}
    </div>
  );
}
