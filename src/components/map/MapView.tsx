"use client";

import dynamic from "next/dynamic";

/**
 * MapLibre reads `window` when imported, so the map is left out of the server render
 * (Next.js 16 guide: lazy-loading → "Skipping SSR"). `ssr: false` must live in a client
 * component; the fallback keeps the layout steady while the chunk loads.
 */
const SalvadorMap = dynamic(() => import("./SalvadorMap"), {
  ssr: false,
  loading: () => (
    <p className="absolute inset-0 grid place-items-center font-mono text-xs tracking-widest text-muted uppercase">
      Cargando mapa…
    </p>
  ),
});

export function MapView() {
  return <SalvadorMap />;
}
