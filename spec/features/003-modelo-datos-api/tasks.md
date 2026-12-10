# 003 · Modelo de datos y API de noticias — Tareas

- [x] Definir enums y tablas `sources` / `news` en `src/db/schema.ts` con `customType` para `geom`.
- [x] Generar migración y añadir índices, `CHECK` geográfico y políticas RLS.
- [x] Activar la publicación Realtime para `public.news`.
- [x] Implementar `listNews` (cursor) y `listNewsGeoJSON`.
- [x] Esquema zod para la query y `GET /api/news` con cabeceras de caché.
- [x] Script `pnpm db:seed` con noticias `[DEMO]` repartidas por departamentos.
- [x] Tests: validación de query (casos válidos/400), paginación sin duplicados, invariante geográfica rechazada por la BD.
- [x] Test: el rol `anon` no puede insertar en `news`.
- [x] Documentar el contrato de la API en `docs/api.md`.
- [x] Validar contra los criterios de aceptación de `spec.md`.
- [x] Mover la feature a "Hecho" en `../../constitution/roadmap.md`.

## Mantenimiento (checklist recurrente)

- [ ] Al añadir una categoría: actualizar enum, migración, paleta `--color-cat-*` y filtros (008).
