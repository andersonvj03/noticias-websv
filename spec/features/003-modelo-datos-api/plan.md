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
