# 003 · Modelo de datos y API de noticias

**Estado:** implementada (pendiente de revisión)

## Qué hace

Define dónde y cómo se guardan las fuentes y las noticias, y ofrece una API de lectura (`GET /api/news`) que devuelve las noticias filtradas por fecha, categoría y área, lista para el mapa (GeoJSON) y para el feed (JSON paginado).

## Por qué

La ingesta (004), la geolocalización (005) y la interfaz (006–008) necesitan un contrato de datos estable. Fijarlo antes evita retrabajo.

## Criterios de aceptación

- [x] Existen las tablas `sources` y `news` con los campos, enum de categorías e invariantes descritos en `tech-stack.md`.
- [x] `news.url_hash` tiene índice único; `news.geom` tiene índice GiST; `published_at` tiene índice descendente.
- [x] La invariante "`geo_level = nacional` ⇔ `geom IS NULL`" se garantiza con un `CHECK` en la BD.
- [x] `GET /api/news` acepta `since`, `until` (ISO), `category` (múltiple), `department` (código), `limit` (≤ 100) y `cursor`; parámetros inválidos ⇒ 400 con mensaje claro.
- [x] `GET /api/news?format=geojson` devuelve un `FeatureCollection` solo con noticias geolocalizadas.
- [x] Por defecto devuelve las últimas 24 h ordenadas por `published_at` descendente.
- [x] Respuesta cacheable 30 s en el CDN (`s-maxage=30, stale-while-revalidate=60`).
- [x] Row Level Security activado: el rol anónimo solo puede leer `news` y `sources` activas; nadie anónimo puede escribir.
- [x] Script de *seed* con ~40 noticias ficticias repartidas por departamentos para desarrollo. _(46 noticias `[DEMO]`; `pnpm db:seed --clear` las borra.)_

## Fuera de alcance

- Escritura desde la API pública (solo la ingesta escribe, con clave de servidor).
- Búsqueda de texto completo (backlog).
