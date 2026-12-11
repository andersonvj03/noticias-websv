# 005 · Geolocalización de noticias — Tareas

- [x] Crear `data/geo/aliases.json` (variantes y ≥ 50 lugares de interés) y `data/geo/stoplist.json`.
- [x] Generar `data/geo/gazetteer.json` desde `pnpm geo:build`.
- [x] Implementar `normalize-text`, `match`, `score` y `resolve`.
- [x] Implementar `point` con desplazamiento determinista y verificación dentro del polígono.
- [x] Integrar la etapa `geolocate` en el pipeline de ingesta (004).
- [x] Etiquetar ≥ 150 titulares reales en `src/geo/eval/labeled.jsonl`.
- [x] Script `pnpm geo:eval` y alcanzar los umbrales de precisión.
- [x] Implementar `ai-fallback` con zod, timeout, caché y tope diario (detrás de `AI_GEOLOCATION_ENABLED`).
- [x] Tests unitarios de casos ambiguos (San Miguel, La Unión, Santa Ana, equipos de fútbol, instituciones).
- [x] Validar contra los criterios de aceptación de `spec.md`.
- [x] Ejecutar `pnpm geo:backfill` en producción después del merge.
- [ ] Etiquetar un conjunto de control con noticias nuevas (no vistas al ajustar las reglas) y medirlo con `pnpm geo:eval`.
- [x] Mover la feature a "Hecho" en `../../constitution/roadmap.md`.

## Mantenimiento (checklist recurrente)

- [ ] Cada error de ubicación reportado se añade a `labeled.jsonl` y se corrige en aliases/stoplist; ejecutar `pnpm geo:eval` antes de mergear.
