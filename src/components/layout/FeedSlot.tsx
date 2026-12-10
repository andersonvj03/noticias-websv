import type { ReactNode } from "react";
import { CATEGORIES, categoryColorVar } from "@/lib/categories";

/**
 * Side panel that will host the live feed (feature 007).
 * Until then it shows the empty state and the category legend.
 */
export function FeedSlot({ children }: { children?: ReactNode }) {
  return (
    <aside
      aria-labelledby="feed-title"
      className="flex flex-col border-line bg-surface md:border-t lg:border-t-0 lg:border-l"
    >
      <div className="flex items-baseline justify-between border-b border-line px-4 py-3 md:px-6">
        <h2 id="feed-title" className="font-display text-lg font-semibold">
          Hoy en El Salvador
        </h2>
        <p className="font-mono text-xs text-muted tabular-nums">0 noticias</p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">{children ?? <EmptyFeed />}</div>

      <footer className="border-t border-line px-4 py-3 md:px-6">
        <h3 className="font-mono text-[0.65rem] tracking-widest text-muted uppercase">
          Categorías
        </h3>
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
          {CATEGORIES.map((c) => (
            <li key={c.slug} className="flex items-center gap-1.5 text-xs">
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ backgroundColor: categoryColorVar(c.slug) }}
              />
              {c.label}
            </li>
          ))}
        </ul>
      </footer>
    </aside>
  );
}

function EmptyFeed() {
  return (
    <div className="px-4 py-6 md:px-6">
      <p className="text-sm text-muted">
        Todavía no hay noticias. Cuando la ingesta esté activa, aparecerán aquí en tiempo real, con
        enlace al medio original.
      </p>
      {/* Skeleton cards preview the rhythm of the future feed. */}
      <ul aria-hidden="true" className="mt-6 space-y-5">
        {[0, 1, 2].map((i) => (
          <li key={i} className="space-y-2 border-l-2 border-line pl-3 opacity-60">
            <div className="h-2 w-24 rounded-sm bg-line" />
            <div className="h-3 w-full rounded-sm bg-line" />
            <div className="h-3 w-3/4 rounded-sm bg-line" />
          </li>
        ))}
      </ul>
    </div>
  );
}
