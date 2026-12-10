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

## Ajustes durante la implementación

- **Fuente de límites: OCHA COD-AB (HDX `cod-ab-slv`)** — trae ya los tres niveles de 2024 (14 / 44 / 262) con códigos `SLV.001.001.001`; la asignación distrito → municipio se contrastó con el art. 1 del Decreto 762 (coincide en los 262, solo 6 diferencias de grafía). Licencia CC BY-IGO en HDX, pero la geometría deriva de GADM (no comercial): válido para este portafolio, a sustituir si el sitio se monetiza. Detalle y checksums en `data/geo/LICENSE.md`.
- **Códigos de OCHA como identificadores** — no hay un código oficial publicado para los 44 municipios / 262 distritos y los nombres de distrito se repiten, así que `code` es el pcode de OCHA (`promoteId` en MapLibre).
- **Una sola simplificación** — `geo:build` simplifica los distritos (15 % de vértices, precisión 0,0001°) y disuelve municipios y departamentos a partir de ellos: los tres niveles comparten bordes exactos. Resultado: 25 / 40 / 88 KB gzip.
- **Etiquetas como HTML, no capas `symbol`** — una capa de texto de MapLibre exige un servidor de *glyphs*; para no depender de terceros, los 14 nombres de departamento son `Marker` HTML con IBM Plex Mono (ocultos por debajo de zoom 7.6, donde se amontonan en móvil, y desde zoom 9) y los nombres de municipios y distritos se ven en un tooltip HTML.
- **Worker de MapLibre 6** — MapLibre calcula la URL de su *worker* a partir de su propio módulo, que el bundler reescribe; se fija con `setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url))` para que Turbopack lo emita como asset.
- **`maxBounds` amplio en latitud** — MapLibre no muestra nada fuera de `maxBounds`; con un margen pequeño un móvil vertical (360 × 740) no podía alejarse lo suficiente para ver el país entero. Queda en 91,4° O – 86,4° O y 11° N – 16,6° N.
- **Gestos cooperativos por debajo de 1024 px** — en móvil la página tiene que poder desplazarse más allá del mapa hasta el feed, así que mover el mapa requiere dos dedos.
- **Sin dependencias nuevas** — `maplibre-gl`, `zustand` y `mapshaper` ya estaban instaladas (001); los tipos `geojson` llegan con MapLibre.
- **Test E2E del conmutador de tema** — con el mapa la hidratación tarda algo más y un clic temprano se perdía; el test reintenta hasta que el tema se aplica.
