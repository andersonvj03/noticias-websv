import { DepartmentList } from "@/components/map/DepartmentList";
import { MapView } from "@/components/map/MapView";
import { NewsLive } from "@/components/map/NewsLive";
import { getDepartmentOptions } from "@/geo/departments";

/** Main area: the interactive map plus its keyboard-accessible department list. */
export function MapSlot() {
  return (
    <section
      aria-label="Mapa de noticias de El Salvador"
      className="relative min-h-0 flex-1 overflow-hidden bg-bg md:h-[60dvh] md:flex-none lg:h-auto"
    >
      <NewsLive />
      <MapView />
      <DepartmentList departments={getDepartmentOptions()} />
    </section>
  );
}
