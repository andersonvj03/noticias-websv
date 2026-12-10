# 005 · Geolocalización de noticias — Tareas

- [ ] Crear `data/geo/aliases.json` (variantes y ≥ 50 lugares de interés) y `data/geo/stoplist.json`.
- [ ] Generar `data/geo/gazetteer.json` desde `pnpm geo:build`.
- [ ] Implementar `normalize-text`, `match`, `score` y `resolve`.
- [ ] Implementar `point` con desplazamiento determinista y verificación dentro del polígono.
- [ ] Integrar la etapa `geolocate` en el pipeline de ingesta (004).
- [ ] Etiquetar ≥ 150 titulares reales en `src/geo/eval/labeled.jsonl`.
- [ ] Script `pnpm geo:eval` y alcanzar los umbrales de precisión.
- [ ] Implementar `ai-fallback` con zod, timeout, caché y tope diario (detrás de `AI_GEOLOCATION_ENABLED`).
- [ ] Tests unitarios de casos ambiguos (San Miguel, La Unión, Santa Ana, equipos de fútbol, instituciones).
- [ ] Validar contra los criterios de aceptación de `spec.md`.
- [ ] Mover la feature a "Hecho" en `../../constitution/roadmap.md`.

## Mantenimiento (checklist recurrente)

- [ ] Cada error de ubicación reportado se añade a `labeled.jsonl` y se corrige en aliases/stoplist; ejecutar `pnpm geo:eval` antes de mergear.
