import { FilterBar } from "@/components/filters/FilterBar";
import { MapEmptyState } from "@/components/filters/MapEmptyState";
import { Timeline } from "@/components/filters/Timeline";
import { MapView } from "@/components/map/MapView";
import { NewsLive } from "@/components/map/NewsLive";
import { getDepartmentOptions } from "@/geo/departments";

/** Main area: filters, the interactive map and the timeline under it. */
export function MapSlot() {
  const departments = getDepartmentOptions();
  return (
    <section
      aria-label="Mapa de noticias de El Salvador"
      className="relative flex min-h-0 flex-1 flex-col bg-bg md:h-[60dvh] md:flex-none lg:h-auto"
    >
      <NewsLive />
      <FilterBar departments={departments} />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <MapView />
        <MapEmptyState />
      </div>
      <div className="border-t border-line bg-bg px-3 pt-2 pb-2 max-md:mb-[7.5rem] md:px-4">
        <Timeline />
      </div>
    </section>
  );
}
