# 002 · Mapa interactivo de El Salvador — Tareas

- [ ] Obtener límites oficiales 2024 (departamentos, municipios, distritos) y documentar fuente y licencia.
- [ ] Escribir `scripts/geo-build.ts` y generar los tres GeoJSON simplificados en `public/geo/`.
- [ ] Test: los GeoJSON tienen 14 / 44 / 262 features con `code`, `name` y `parentCode` válidos.
- [ ] Instalar MapLibre GL JS y crear `SalvadorMap` con carga dinámica y `maxBounds`.
- [ ] Crear estilo base que lee tokens CSS (oscuro/claro).
- [ ] Añadir capas por nivel con `minzoom` y carga bajo demanda.
- [ ] Implementar hover, selección, zoom animado y botón "Ver todo el país".
- [ ] Crear `DepartmentList` accesible por teclado.
- [ ] Crear `map-store` (Zustand) con `selectedArea` y `viewport`.
- [ ] E2E Playwright: clic en "San Salvador" hace zoom y lo resalta; botón restablece la vista.
- [ ] Medir peso de GeoJSON inicial (≤ 150 KB gzip).
- [ ] Validar contra los criterios de aceptación de `spec.md`.
- [ ] Mover la feature a "Hecho" en `../../constitution/roadmap.md`.

## Mantenimiento (checklist recurrente)

- [ ] Si cambia la división territorial oficial, actualizar `data/geo/raw/`, ejecutar `pnpm geo:build` y regenerar el gazetteer (005).
