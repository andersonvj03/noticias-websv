# 005 · Geolocalización de noticias — Plan

## Enfoque

Geolocalizador **basado en reglas + gazetteer** (rápido, gratis, explicable), con un paso opcional de IA como respaldo. Se integra en el pipeline de ingesta (004) como etapa `geolocate` entre `classify` y `persist`.

## Implementación

1. `scripts/geo-build.ts` (de 002) genera además `data/geo/gazetteer.json`: `{ term, normalized, level, code, parentCodes, weight }`, a partir de los GeoJSON + `data/geo/aliases.json` (variantes y lugares de interés, editable a mano).
2. `src/geo/normalize-text.ts`: minúsculas, quitar tildes, unificar espacios y comillas.
3. `src/geo/match.ts`: búsqueda de términos (Aho-Corasick o regex compilada con límites de palabra) → candidatos con posición y campo (titular/extracto).
4. `src/geo/score.ts`: puntuación por especificidad, campo (titular ×1.5), frecuencia, preposiciones previas ("en", "de", "desde") y coherencia jerárquica (distrito + su departamento citado ⇒ refuerzo). Lista de exclusión `data/geo/stoplist.json` (equipos, instituciones, apellidos).
5. `src/geo/resolve.ts`: elige ganador; si hay empate entre áreas de distinto departamento ⇒ nivel común superior o `nacional`; calcula `confidence`.
6. `src/geo/point.ts`: centroide (precalculado) + desplazamiento determinista por `urlHash`; comprobación `ST_Contains` (o turf en build) para garantizar que cae dentro.
7. `src/geo/ai-fallback.ts`: SDK de Anthropic, modelo `claude-haiku-5-5`, prompt con la lista de departamentos/municipios, salida JSON validada con zod; timeout 8 s; tope diario de llamadas.
8. `src/geo/eval/`: conjunto etiquetado `labeled.jsonl` + script `pnpm geo:eval` que imprime precisión/recobrado por nivel.

## Decisiones

- **Reglas primero, IA después** — coste ≈ 0 y comportamiento reproducible; la IA solo cubre el hueco y queda desactivable.
- **Subir de nivel ante la duda** — mejor "Departamento de San Miguel" correcto que un distrito equivocado.
- **Desplazamiento determinista** — el mismo artículo cae siempre en el mismo punto (sin "saltos" entre recargas).

## Riesgos

- **Topónimos repetidos y nombres de santos** — stoplist + reglas de contexto + conjunto de evaluación que crece con cada error detectado.
- **Coste de IA** — tope de llamadas/día y caché por `urlHash`.
- **Sesgo hacia San Salvador** (muchas noticias de gobierno central) — regla: menciones institucionales ("Asamblea", "Casa Presidencial") sin otro topónimo ⇒ `nacional`.
