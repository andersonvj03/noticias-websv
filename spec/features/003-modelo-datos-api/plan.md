# 003 · Modelo de datos y API de noticias — Plan

## Enfoque

Esquema en Drizzle (`pgTable`, `pgEnum`) con un tipo personalizado para `geometry(Point, 4326)`, migraciones con drizzle-kit y políticas RLS en SQL. La API es un Route Handler de Next.js que valida la query con zod y consulta vía Drizzle.

## Implementación

1. `src/db/schema.ts`: `categoryEnum`, `geoLevelEnum`, `geoMethodEnum`; tablas `sources` y `news` (columnas de `tech-stack.md`), `customType` `point4326` para `geom`.
2. Migración SQL adicional: índices (`url_hash` único, GiST en `geom`, `published_at DESC`, `(department_code, published_at)`), `CHECK` de la invariante geográfica, RLS + políticas `select` para `anon`.
3. Habilitar la publicación Realtime de Supabase sobre `public.news` (se usará en 006).
4. `src/db/queries/news.ts`: `listNews(filters)` con paginación por cursor (`published_at`, `id`) y `listNewsGeoJSON(filters)` usando `ST_AsGeoJSON`.
5. `src/lib/validation/news-query.ts`: esquema zod de la query.
6. `src/app/api/news/route.ts`: `GET` → valida → consulta → `Response.json` con cabeceras de caché.
7. `scripts/seed.ts` + `pnpm db:seed`: fuentes de ejemplo y noticias ficticias marcadas `[DEMO]`.
8. Tipos compartidos en `src/types/news.ts` (inferidos con `InferSelectModel`).

## Decisiones

- **Cursor en vez de offset** — el feed recibe inserciones constantes; offset duplicaría o saltaría elementos.
- **GeoJSON generado en Postgres** — menos código y menos memoria en la función serverless.
- **RLS desde el principio** — la clave anónima se usa en el cliente para Realtime; sin RLS sería escribible.

## Riesgos

- **Tipos de PostGIS en Drizzle** — `customType` + tests de ida y vuelta (insert/select) para el punto.
- **Conexiones serverless** — usar el pooler transaccional de Supabase y `prepare: false` en postgres-js.

## Ajustes durante la implementación

- **Columna `geometry` nativa de Drizzle** — Drizzle 0.45 ya trae `geometry({ type: "point", mode: "xy", srid: 4326 })`, así que no hace falta `customType`. drizzle-kit genera `geometry(point)` sin el SRID, por lo que la migración `0001` se corrigió a mano a `geometry(Point, 4326)`. Comprobado en `geometry_columns`.
- **RLS y políticas en el esquema** — con `pgPolicy` y `enableRLS()` de Drizzle y los roles de `drizzle-orm/supabase`. `drizzle.config.ts` declara `entities.roles.provider = "supabase"` para no crear esos roles.
- **Permisos de tabla explícitos (`0003`)** — este proyecto de Supabase no da `SELECT` a `anon` en las tablas nuevas, así que sin `GRANT` el navegador (y Realtime) no podría leer nada. Se da solo `SELECT` a `anon` y `authenticated`. Lo descubrieron los tests de integración.
- **Invariantes extra en la BD** — además de `nacional ⇔ geom IS NULL` y de que todo punto tenga departamento: un nivel `distrito` o `municipio` exige su código, `geo_confidence` está entre 0 y 1 y `summary` tiene como mucho 300 caracteres.
- **GeoJSON sin paginar, hasta 1000** — el mapa necesita todas las noticias localizadas del periodo a la vez, así que `format=geojson` admite `limit` hasta 1000 (500 por defecto) y no admite `cursor`. El límite de 100 del spec se mantiene para el feed (`format=json`).
- **Cursor con microsegundos** — el cursor guarda `published_at` en texto con microsegundos para que dos noticias del mismo milisegundo no se salten ni se repitan.
- **`since` inclusivo y `until` exclusivo** — así los rangos consecutivos no se solapan.
- **Seed** — 3 medios ficticios y 46 noticias `[DEMO]` (los 14 departamentos en los tres niveles y 4 nacionales; 1 de cada 10 tiene más de 24 h, para probar el filtro por defecto). Sus URLs usan el dominio reservado `.invalid`. `pnpm db:seed --clear` las borra. Van en la misma base que producción por decisión del autor y no se verán en la interfaz hasta la 006.
- **Tests de integración** (`news.integration.test.ts`) — corren contra Supabase dentro de una transacción que se deshace al final. Se saltan si no hay `DATABASE_URL`, como en CI.
- **`src/db/client.ts`** ahora lee `DATABASE_URL` desde `src/lib/env.ts` (regla de `CLAUDE.md`).
- **Sin dependencias nuevas.**
