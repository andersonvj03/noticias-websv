# 002 · Mapa interactivo de El Salvador — Tareas

- [x] Obtener límites oficiales 2024 (departamentos, municipios, distritos) y documentar fuente y licencia.
- [x] Escribir `scripts/geo-build.ts` y generar los tres GeoJSON simplificados en `public/geo/`.
- [x] Test: los GeoJSON tienen 14 / 44 / 262 features con `code`, `name` y `parentCode` válidos.
- [x] Instalar MapLibre GL JS y crear `SalvadorMap` con carga dinámica y `maxBounds`.
- [x] Crear estilo base que lee tokens CSS (oscuro/claro).
- [x] Añadir capas por nivel con `minzoom` y carga bajo demanda.
- [x] Implementar hover, selección, zoom animado y botón "Ver todo el país".
- [x] Crear `DepartmentList` accesible por teclado.
- [x] Crear `map-store` (Zustand) con `selectedArea` y `viewport`.
- [x] E2E Playwright: clic en "San Salvador" hace zoom y lo resalta; botón restablece la vista.
- [x] Medir peso de GeoJSON inicial (≤ 150 KB gzip). _(25 KB gzip; lo comprueban `geo:build` y `geo-data.test.ts`.)_
- [x] Validar contra los criterios de aceptación de `spec.md`.
- [x] Mover la feature a "Hecho" en `../../constitution/roadmap.md`.

## Mantenimiento (checklist recurrente)

- [ ] Si cambia la división territorial oficial, actualizar `data/geo/raw/`, ejecutar `pnpm geo:build` y regenerar el gazetteer (005).
