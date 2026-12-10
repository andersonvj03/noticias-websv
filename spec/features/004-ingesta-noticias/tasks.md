# 004 · Ingesta de noticias — Tareas

- [ ] Verificar feeds y condiciones de uso de los medios candidatos; registrar resultado en `data/sources.json`.
- [ ] Esquema zod de fuentes y sincronización con la tabla `sources`.
- [ ] Implementar `fetch` con timeout, ETag/Last-Modified y concurrencia limitada.
- [ ] Implementar `parse` con `rss-parser` y validación zod.
- [ ] Implementar `normalize` (URL canónica, hash, limpieza HTML, recorte, fechas UTC).
- [ ] Implementar `classify` con `data/categories.json`.
- [ ] Implementar `persist` con `ON CONFLICT DO NOTHING`.
- [ ] Orquestador `run` con aislamiento de errores y resumen.
- [ ] Route Handler `/api/ingest` protegido + cron en `vercel.json` + `pnpm ingest`.
- [ ] Tests unitarios con fixtures (normalize, dedupe, classify, fuente rota).
- [ ] Test de integración: dos ejecuciones seguidas no duplican filas.
- [ ] Validar contra los criterios de aceptación de `spec.md`.
- [ ] Mover la feature a "Hecho" en `../../constitution/roadmap.md`.

## Mantenimiento (checklist recurrente)

- [ ] Revisar mensualmente fuentes con `lastError` o 0 ítems; actualizar o desactivar.
- [ ] Revisar términos de uso de las fuentes al añadir una nueva.
