# 004 · Ingesta de noticias — Tareas

- [x] Verificar feeds y condiciones de uso de los medios candidatos; registrar resultado en `data/sources.json`.
- [x] Esquema zod de fuentes y sincronización con la tabla `sources`.
- [x] Implementar `fetch` con timeout, ETag/Last-Modified y concurrencia limitada.
- [x] Implementar `parse` con `rss-parser` y validación zod.
- [x] Implementar `normalize` (URL canónica, hash, limpieza HTML, recorte, fechas UTC).
- [x] Implementar `classify` con `data/categories.json`.
- [x] Implementar `persist` con `ON CONFLICT DO NOTHING`.
- [x] Orquestador `run` con aislamiento de errores y resumen.
- [x] Route Handler `/api/ingest` protegido + programación + `pnpm ingest`. _(Programación con `pg_cron` en Supabase en lugar de `vercel.json`; ver Ajustes en `plan.md`.)_
- [x] Activar la tarea en producción con `pnpm ingest:schedule` después del merge y comprobarla con `--status`. _(Activa desde el 2026-12-10; primera ejecución automática: 200, 41 nuevas, 0 errores.)_
- [x] Tests unitarios con fixtures (normalize, dedupe, classify, fuente rota).
- [x] Test de integración: dos ejecuciones seguidas no duplican filas.
- [x] Validar contra los criterios de aceptación de `spec.md`.
- [x] Mover la feature a "Hecho" en `../../constitution/roadmap.md`.

## Mantenimiento (checklist recurrente)

- [ ] Revisar mensualmente fuentes con `lastError` o 0 ítems; actualizar o desactivar.
- [ ] Revisar términos de uso de las fuentes al añadir una nueva.
