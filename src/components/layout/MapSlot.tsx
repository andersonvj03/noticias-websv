import type { ReactNode } from "react";

/**
 * Container that will host the MapLibre map (feature 002).
 * Until then it shows a graticule placeholder so the layout can be reviewed.
 */
export function MapSlot({ children }: { children?: ReactNode }) {
  return (
    <section
      aria-label="Mapa de noticias de El Salvador"
      className="relative h-[calc(100dvh-4.25rem)] min-h-80 overflow-hidden bg-bg md:h-[60dvh] lg:h-auto"
    >
      {children ?? <MapPlaceholder />}
    </section>
  );
}

function MapPlaceholder() {
  return (
    <div className="absolute inset-0">
      {/* Graticule: thin coordinate lines, like a nautical chart. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--line) 1px, transparent 1px), linear-gradient(to bottom, var(--line) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage: "radial-gradient(ellipse at center, black 30%, transparent 80%)",
        }}
      />
      <span className="absolute top-3 left-4 font-mono text-[0.65rem] tracking-widest text-muted">
        14°27′N
      </span>
      <span className="absolute bottom-3 left-4 font-mono text-[0.65rem] tracking-widest text-muted">
        13°09′N
      </span>
      <span className="absolute right-4 bottom-3 font-mono text-[0.65rem] tracking-widest text-muted">
        87°41′O
      </span>
      <div className="absolute inset-0 grid place-items-center p-6 text-center">
        <div className="max-w-sm">
          <p className="font-mono text-xs tracking-widest text-accent uppercase">Mapa</p>
          <p className="mt-2 font-display text-2xl leading-tight md:text-3xl">
            El mapa de El Salvador se dibujará aquí.
          </p>
          <p className="mt-3 text-sm text-muted">
            14 departamentos, 44 municipios y 262 distritos, con las noticias del día sobre cada
            uno.
          </p>
        </div>
      </div>
    </div>
  );
}
