import { DepartmentList } from "@/components/map/DepartmentList";
import { MapView } from "@/components/map/MapView";
import { NewsLive } from "@/components/map/NewsLive";
import { getDepartmentOptions } from "@/geo/departments";

/** Main area: the interactive map plus its keyboard-accessible department list. */
export function MapSlot() {
  return (
    <section
      aria-label="Mapa de noticias de El Salvador"
      className="relative h-[calc(100dvh-4.25rem)] min-h-80 overflow-hidden bg-bg md:h-[60dvh] lg:h-auto"
    >
      <NewsLive />
      <MapView />
      <DepartmentList departments={getDepartmentOptions()} />
    </section>
  );
}
