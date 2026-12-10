# 002 · Mapa interactivo de El Salvador — Plan

## Enfoque

MapLibre GL JS con un **estilo propio mínimo** (fondo sólido + capas GeoJSON locales) en lugar de teselas de terceros: el país es pequeño, el GeoJSON simplificado es ligero y así controlamos totalmente la estética "sala de redacción". Los límites se preparan una vez con un script (`pnpm geo:build`) y se sirven como estáticos.

## Implementación

1. Conseguir límites oficiales de la división territorial 2024 (CNR / geoportal oficial o datasets abiertos como geoBoundaries / HDX verificados contra la ley de reordenamiento) y guardarlos en `data/geo/raw/` con su licencia en `data/geo/LICENSE.md`.
2. Script `scripts/geo-build.ts` (mapshaper como devDependency): simplificar, reproyectar a EPSG:4326, generar `public/geo/departamentos.json`, `municipios.json`, `distritos.json` con propiedades `code`, `name`, `slug`, `parentCode` y centroides.
3. Componente cliente `src/components/map/SalvadorMap.tsx` (carga dinámica con `next/dynamic`, `ssr: false`): crea el mapa con `maxBounds` del país, estilo base en `src/components/map/style.ts` que lee los tokens CSS.
4. Capas: `departments-fill`, `departments-line`, `departments-label`; `municipalities-line` (minzoom 9) y `districts-line` (minzoom 10.5) cargadas al cruzar el zoom.
5. Interacción: `feature-state` para hover/selección; clic → `fitBounds` animado; botón `ResetViewButton`.
6. Accesibilidad: `DepartmentList` (lista de botones) fuera del canvas que llama a la misma acción de zoom; `aria-label` en el contenedor del mapa.
7. Store ligero del mapa (`src/components/map/map-store.ts`, Zustand) con `selectedArea` y `viewport`, para que feed y filtros lo compartan después.

## Decisiones

- **Estilo propio sin teselas** — cero coste y control visual; se descarta OpenStreetMap raster (estética ajena y peso) y proveedores con token.
- **Tres niveles por zoom** — evita cargar 262 polígonos en la vista inicial.
- **Zustand para estado compartido** — pequeño y sin boilerplate; se descarta Redux. (Nueva dependencia: justificada aquí.)

## Riesgos

- **Datos de límites 2024 desactualizados o con errores** — contrastar nombres y códigos con la ley de reorganización territorial; documentar la fuente.
- **Rendimiento en móviles modestos** — simplificación agresiva (tolerancia ajustada por nivel) y `maxZoom` razonable (12).
