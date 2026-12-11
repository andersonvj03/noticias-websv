import { Suspense } from "react";
import { FeedCount } from "@/components/feed/FeedCount";
import { FirstFeedPage } from "@/components/feed/FirstFeedPage";
import { MobileSheet } from "@/components/feed/MobileSheet";
import { getDepartmentOptions } from "@/geo/departments";
import { CATEGORIES, categoryColorVar } from "@/lib/categories";

/**
 * Side panel with the live feed (feature 007); a bottom sheet on phones.
 * The first page streams from the server; the legend sits below the list.
 */
export function FeedSlot({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const departments = getDepartmentOptions();
  return (
    <MobileSheet labelledBy="feed-title">
      <div className="flex items-baseline justify-between border-b border-line px-4 py-3 md:px-6">
        <h2 id="feed-title" className="font-display text-lg font-semibold">
          Hoy en El Salvador
        </h2>
        <FeedCount />
      </div>

      <Suspense fallback={<FeedSkeleton />}>
        <FirstFeedPage searchParams={searchParams} departments={departments} />
      </Suspense>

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
    </MobileSheet>
  );
}

function FeedSkeleton() {
  return (
    <div className="min-h-0 flex-1 px-4 py-6 md:px-6">
      <p role="status" className="font-mono text-xs text-muted">
        Cargando noticias…
      </p>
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
