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

## Ajustes durante la implementación

- **Módulos** (`src/geo/`):
  - `normalize-text` y `match` buscan los nombres. La búsqueda usa una expresión regular con los nombres de más largo a más corto, así «San Francisco Morazán» gana a «Morazán».
  - `resolve` agrupa la puntuación y la resolución.
  - `point` calcula el punto; `ai-fallback` y `locate` forman la etapa de la ingesta.
  - `gazetteer` construye `data/geo/gazetteer.json` desde `pnpm geo:build`: 436 nombres, 90 de ellos lugares de interés.
- **Mayúsculas como señal** — un topónimo solo cuenta si en el texto original sus palabras con mayúscula la llevan: «sociedad» no es el distrito Sociedad. Se exceptúan los conectores y los sustantivos genéricos («mercado San Miguelito», «playa San Diego»). Las siglas («SS», «MUPI») exigen coincidencia exacta.
- **Nombres débiles** (`aliases.json` → `weak`) — 71 nombres oficiales que se repiten, son palabras comunes o coinciden con lugares extranjeros (San José, Guadalupe, El Triunfo, California, Berlín…). Solo cuentan si el texto cita también su departamento o un municipio suyo.
- **Capitales homónimas** — «San Miguel», «Santa Ana», «La Unión», «San Salvador»… son a la vez departamento y distrito. Se resuelven al departamento salvo con «ciudad de», «distrito de», «alcaldía de», o con un lugar o distrito más concreto del mismo departamento.
- **Conflicto entre departamentos** — si el segundo departamento queda a menos de 0.15 puntos del primero, la noticia es nacional. El titular pesa más que el extracto (×1 frente a ×0.8).
- **Instituciones** — si el único lugar es «San Salvador» y aparece una institución nacional (Asamblea, ministerio, TSE, partidos…), la noticia es nacional.
- **Extranjero** — si el texto nombra otro país o una ciudad extranjera, la confianza se multiplica por 0.85.
- **Punto** — desplazamiento determinista por `urlHash` dentro de un disco del 15 % del lado menor del área. Se comprueba con `@turf/boolean-point-in-polygon` y se reduce a la mitad hasta 5 veces; si aun así cae fuera, se usa el punto interior. El test lo verifica en las 320 áreas con 5 desplazamientos cada una.
- **Solo noticias nuevas** — la ingesta consulta qué `url_hash` ya existen y solo clasifica y geolocaliza las nuevas, lo que hace de caché por `urlHash` para la IA.
- **IA (`ai-fallback.ts`)**:
  - `client.messages.parse` con `zodOutputFormat`, modelo `claude-haiku-5-5`, esfuerzo `low`, `timeout` de 8 s y `maxRetries: 0`.
  - La lista de 320 áreas va en el prompt de sistema con `cache_control`.
  - Un código inventado, una confianza menor de 0.6, una negativa o cualquier error dejan la noticia como nacional.
  - Límites: 200 llamadas al día (contadas por `geo_method = 'ia'`) y 6 por ejecución, para no pasar de los 60 s de la función.
  - Se probó con un cliente simulado: sin `ANTHROPIC_API_KEY` no se ha llamado a la API real.
- **`geo_method`** se guarda también en las noticias nacionales, para registrar qué método decidió. `null` significa que la noticia se guardó antes de la 005: `pnpm geo:backfill` las geolocaliza con las reglas.
- **Evaluación**:
  - `labeled.jsonl` tiene 169 noticias reales con titular y extracto tal como se publican (36 con ubicación), etiquetadas por Claude leyendo el texto completo y pendientes de revisión del autor.
  - Cuatro etiquetas se corrigieron al releer el extracto completo; la primera pasada se hizo con el extracto cortado.
  - Resultado: precisión del 100 % en el mapa, 0 % de errores de departamento y 91.7 % de recobrado.
  - **Atención:** las reglas se ajustaron mirando este mismo conjunto, así que la cifra es optimista. Hace falta un conjunto de control con noticias nuevas; cuando se hizo solo había 1.
  - Un test de Vitest falla en CI si la precisión baja de los umbrales.
- **Sin dependencias nuevas** — Turf y `@anthropic-ai/sdk` ya estaban instalados desde la 001.
