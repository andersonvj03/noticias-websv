# 004 · Ingesta de noticias — Plan

## Enfoque

Pipeline por etapas, cada una función pura y testeable: **fetch → parse → normalize → dedupe → classify → (geolocate) → persist**. Se dispara con Vercel Cron llamando a un Route Handler protegido; en local, con un script.

## Implementación

1. `data/sources.json` + esquema zod `src/ingest/sources.ts`; comando para sincronizarlo con la tabla `sources`.
2. Candidatas a verificar (feed real, condiciones de uso): La Prensa Gráfica, El Diario de Hoy (elsalvador.com), Diario El Mundo, Diario Co Latino, El Faro, Diario La Huella, Diario El Salvador, YSKL / Canal 12 / Canal 4 si publican feed. Solo entran las que tengan feed público y condiciones compatibles.
3. `src/ingest/fetch.ts`: `fetch` con timeout 10 s, `If-None-Match`/`If-Modified-Since` (guardar `etag`/`lastModified` en `sources`), concurrencia limitada (4).
4. `src/ingest/parse.ts`: `rss-parser` → `RawItem`; validación zod.
5. `src/ingest/normalize.ts`: URL canónica (quita `utm_*`, `fbclid`, fragmentos), `urlHash` sha256, limpieza de HTML, recorte a 300 caracteres, fechas a UTC (si falta, `detectedAt`).
6. `src/ingest/classify.ts`: reglas de palabras clave por categoría (archivo `data/categories.json`), con pesos en titular > extracto.
7. `src/ingest/persist.ts`: `INSERT … ON CONFLICT (url_hash) DO NOTHING RETURNING id`; actualizar `sources.lastFetchedAt/lastError`.
8. `src/ingest/run.ts`: orquesta, aísla errores por fuente (`Promise.allSettled`), devuelve resumen.
9. `src/app/api/ingest/route.ts` (`GET`, verifica `CRON_SECRET`) + `vercel.json` con cron `*/5 * * * *`. `scripts/ingest.ts` para `pnpm ingest`.
10. Fixtures XML reales anonimizadas en `src/ingest/__fixtures__/` para tests.

## Decisiones

- **RSS antes que scraping** — legal, estable y barato; el scraping queda prohibido por la constitución salvo feeds oficiales.
- **Clasificación por reglas** — determinista, gratis y auditable; la IA queda como mejora opcional (005/backlog).
- **Peticiones condicionales (ETag)** — reduce carga a los medios y a nuestra cuota.

## Riesgos

- **Pocos medios con RSS activo** — verificar al inicio; si no hay 6, documentar y considerar Google News RSS filtrado por El Salvador como fuente complementaria (enlaza al medio original).
- **Cambios de formato del feed** — tests con fixtures + panel/alerta cuando una fuente da 0 ítems varias veces seguidas.
- **Límite de duración de funciones serverless** — timeout por fuente y concurrencia acotada.
