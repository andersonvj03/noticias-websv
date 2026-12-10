# 003 · Modelo de datos y API de noticias — Tareas

- [ ] Definir enums y tablas `sources` / `news` en `src/db/schema.ts` con `customType` para `geom`.
- [ ] Generar migración y añadir índices, `CHECK` geográfico y políticas RLS.
- [ ] Activar la publicación Realtime para `public.news`.
- [ ] Implementar `listNews` (cursor) y `listNewsGeoJSON`.
- [ ] Esquema zod para la query y `GET /api/news` con cabeceras de caché.
- [ ] Script `pnpm db:seed` con noticias `[DEMO]` repartidas por departamentos.
- [ ] Tests: validación de query (casos válidos/400), paginación sin duplicados, invariante geográfica rechazada por la BD.
- [ ] Test: el rol `anon` no puede insertar en `news`.
- [ ] Documentar el contrato de la API en `docs/api.md`.
- [ ] Validar contra los criterios de aceptación de `spec.md`.
- [ ] Mover la feature a "Hecho" en `../../constitution/roadmap.md`.

## Mantenimiento (checklist recurrente)

- [ ] Al añadir una categoría: actualizar enum, migración, paleta `--color-cat-*` y filtros (008).
