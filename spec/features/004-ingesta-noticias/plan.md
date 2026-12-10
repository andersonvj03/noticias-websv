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

## Ajustes durante la implementación

- **Programación con `pg_cron` en vez de Vercel Cron** — el equipo de Vercel está en el plan Hobby, donde los Cron Jobs solo pueden ejecutarse una vez al día, y Vercel Schedules (beta) no baja de 15 minutos. Por decisión del autor, Supabase llama a `/api/ingest` cada 5 minutos con `pg_cron` + `pg_net`. La URL y el `CRON_SECRET` se guardan en Supabase Vault, nunca en el repositorio ni en el texto de la tarea. `pnpm ingest:schedule` crea o actualiza la tarea, y acepta `--status` y `--remove`. Se actualizaron `tech-stack.md` y `CLAUDE.md`. No hay `vercel.json`.
- **Catálogo verificado (2026-12-10)** — 8 medios con RSS fresco permitido por `robots.txt`: Diario El Salvador, Diario Co Latino, La Página, ContraPunto, Diario La Huella, El Diario de Hoy, Última Hora SV y GatoEncerrado. Se descartaron:
  - La Prensa Gráfica, Factum y YSUCA, porque su `robots.txt` lo prohíbe (La Prensa Gráfica además bloquea con 403);
  - El Faro, Canal 12, El Mundo, TCS y YSKL, porque no tienen un feed que funcione.

  Las notas de `robots` y de términos de cada medio están en `data/sources.json`. Diario El Salvador prohíbe en sus términos la «extracción masiva automatizada»: se usa su RSS oficial y solo titular, extracto y enlace (decisión revisable).
- **Casos especiales de feed**:
  - El Diario de Hoy usa `sitemap.rss`, que solo trae titular y fecha, porque su `/feed` está abandonado.
  - La CDN de La Huella sirve copias antiguas, así que se añade un parámetro anticaché (`cacheBust`) que cambia cada 5 minutos. Ese medio va sin peticiones condicionales, porque la URL cambia en cada consulta.
  - Varios feeds incluyen el artículo completo (`content:encoded`), que se ignora siempre.
- **Feed vacío = error de la fuente** — un feed válido sin noticias queda en `lastError` («El feed llegó sin noticias») para que se note en la revisión mensual. Pasó con Diario El Salvador el mismo día de la verificación.
- **`robots.txt` propio** — intérprete mínimo (RFC 9309: grupos, `*`, `$`, la regla más larga gana). Un `robots.txt` inexistente (4xx) permite la lectura; un error 5xx o un tiempo agotado hacen que esa fuente se salte en esa ejecución.
- **Estado por fuente en `sources`** (migración `0004`): `slug`, `etag`, `last_modified` y `last_success_at`. El catálogo se sincroniza por `slug` al inicio de cada ejecución, y las fuentes que desaparecen de él se desactivan.
- **Sin agrupación por `storyId`** — la agrupación de titulares casi idénticos de medios distintos (`tech-stack.md`) queda pendiente: no es un criterio de esta feature.
- **Fixtures sintéticas** — los tests usan feeds inventados con la estructura real (WordPress, sitemap RSS, Atom, XML roto), para no guardar en el repositorio textos de terceros.
- **Primera ingesta real**: 125 noticias en 5,6 s. La segunda dio 0 nuevas y 80 duplicadas, con varias respuestas 304.
- **Sin dependencias nuevas.**
