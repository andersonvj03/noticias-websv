# Tech stack y convenciones

Cómo está construido **Noticias Interactivas SV** y las reglas que todo el código debe respetar. Ningún `plan.md` de feature puede contradecir este archivo.

> Versiones verificadas con Context7 el 2026-12-10 (metadatos de búsqueda). Confirmar en npm antes de fijarlas en `package.json`.

## Tecnologías

- **Lenguaje:** TypeScript en modo `strict` (front, API e ingesta).
- **Framework / runtime:** Next.js 16 (App Router, React Server Components) sobre Node 24 LTS (≥ 24.15, lo exigen Vitest 5 y jsdom 31). Gestor de paquetes: `pnpm`.
- **Mapa:** MapLibre GL JS (librería `/maplibre/maplibre-gl-js`; línea 5.x o 6.x según disponibilidad estable en npm) con GeoJSON propio de El Salvador. Sin teselas de pago ni tokens de proveedor.
- **Estilos:** Tailwind CSS v4, con tokens de diseño declarados en CSS mediante `@theme` (sin `tailwind.config.js`).
- **Base de datos:** PostgreSQL 16 en Supabase con extensión PostGIS. ORM: Drizzle ORM (`drizzle-orm/pg-core`) + `drizzle-kit` para migraciones.
- **Tiempo real:** Supabase Realtime (`postgres_changes`, evento `INSERT` sobre `public.news`). Respaldo: sondeo cada 60 s a `/api/news?since=`.
- **Ingesta:** worker TypeScript (`src/ingest/`) ejecutado cada 5 min por `pg_cron` + `pg_net` en Supabase, que llama al Route Handler protegido (el plan Hobby de Vercel solo permite crons diarios). Parseo con `rss-parser`, validación con `zod`.
- **Clasificación opcional con IA:** Claude Haiku 5.5 (`claude-haiku-5-5`) solo como respaldo cuando el gazetteer no resuelve la ubicación o la categoría. Desactivable por variable de entorno.
- **Tests:** Vitest (unitarios e integración) + Playwright (E2E del mapa y el feed).
- **Lint / formato:** ESLint (config de Next) + Prettier.
- **Despliegue:** Vercel (web + API) y Supabase (BD + Realtime + programación de la ingesta). Rama `main` = producción; cada PR genera un preview.

## Archivos / módulos clave

- `src/app/` — rutas de Next.js (página del mapa, `/departamento/[slug]`, `/api/*`).
- `src/app/api/news/route.ts` — API pública de lectura de noticias (filtros, paginación).
- `src/app/api/ingest/route.ts` — endpoint que dispara la ingesta (solo el programador `pg_cron`, protegido con `CRON_SECRET`).
- `src/components/map/` — mapa MapLibre, capas, marcadores, popups y animaciones.
- `src/components/feed/` — feed lateral, teletipo de última hora, tarjeta de noticia.
- `src/ingest/` — fuentes, parsers, normalización, deduplicación.
- `src/geo/` — gazetteer, geolocalizador y utilidades geoespaciales.
- `src/db/` — esquema Drizzle, cliente y consultas.
- `data/geo/` — GeoJSON simplificado de departamentos, municipios y distritos + `gazetteer.json`.
- `data/sources.json` — catálogo de medios y feeds (versionado y público).
- `spec/` — esta documentación (SDD).

## Comandos

- `pnpm dev` — arranca Next.js en local (`http://localhost:3000`).
- `pnpm test` — ejecuta Vitest.
- `pnpm test:e2e` — ejecuta Playwright.
- `pnpm lint` — ESLint + comprobación de tipos (`tsc --noEmit`).
- `pnpm build` — compila para producción.
- `pnpm db:generate` / `pnpm db:migrate` — genera y aplica migraciones con drizzle-kit.
- `pnpm ingest` — ejecuta una ingesta manual en local (útil para depurar fuentes).
- `pnpm geo:build` — regenera el GeoJSON simplificado y el gazetteer desde `data/geo/raw/`.

## Modelo de datos / dominio

- `sources` — medios: `id`, `name`, `feedUrl`, `homepage`, `active`, `lastFetchedAt`, `lastError`.
- `news` — noticia:
  - `id` (uuid), `sourceId`, `url` (única, canónica sin parámetros `utm_*`), `urlHash` (sha256, índice único para deduplicar).
  - `title`, `summary` (máx. 300 caracteres, recortado del feed; nunca el artículo completo), `imageUrl` (solo si viene en el feed).
  - `category` — enum: `seguridad`, `politica`, `economia`, `clima`, `transito`, `salud`, `educacion`, `deportes`, `cultura`, `sucesos`, `otros`.
  - `publishedAt` (hora del medio), `detectedAt` (hora de ingesta). Ambas en UTC; se muestran en `America/El_Salvador` (UTC−6, sin horario de verano).
  - `departmentCode`, `municipalityCode`, `districtCode` — códigos de la división territorial 2024; pueden ser `null` según el nivel resuelto.
  - `geom` — `geometry(Point, 4326)`: centroide del área resuelta más un pequeño desplazamiento determinista (por `urlHash`) para que no se apilen puntos idénticos.
  - `geoLevel` — `distrito | municipio | departamento | nacional`. `nacional` ⇒ `geom` es `null` y no se pinta en el mapa.
  - `geoConfidence` — 0–1. Por debajo de 0.6 se trata como `nacional`.
  - `geoMethod` — `gazetteer | ia | manual`.
- **Invariante:** una noticia con `geoLevel = nacional` nunca tiene `geom`; una con `geom` siempre tiene al menos `departmentCode`.
- **Deduplicación:** mismo `urlHash` ⇒ misma noticia. Titulares casi idénticos (similitud ≥ 0.9) de medios distintos en la misma hora se agrupan en un `storyId` común.
- **Retención:** el mapa muestra por defecto las últimas 24 h; los datos se conservan 90 días.

## Convenciones

- Código, identificadores y commits en **inglés**; contenido visible, documentación y `spec/` en **español**.
- `camelCase` para variables y funciones, `PascalCase` para componentes y tipos, `kebab-case` para archivos que no son componentes.
- Tests junto al archivo: `geolocate.ts` + `geolocate.test.ts`. E2E en `e2e/`.
- Toda entrada externa (feeds, query params, respuestas de IA) se valida con `zod` antes de usarse.
- Errores: clases propias en `src/lib/errors.ts`; una fuente que falla se registra y **no** detiene la ingesta de las demás.
- Server Components por defecto; `"use client"` solo en componentes interactivos (mapa, filtros, feed en vivo).
- Fechas con `Intl.DateTimeFormat('es-SV', { timeZone: 'America/El_Salvador' })`; tiempos relativos ("hace 5 min") en el cliente.
- Accesibilidad: todo lo que está en el mapa también es alcanzable desde el feed (teclado y lector de pantalla).

## Estilo visual

Dirección: **"sala de redacción de noche"** — editorial, sobria y con datos vivos; nada de plantillas genéricas.

- **Color (tokens en `@theme`):**
  - `--color-ink` `#0B0F14` (fondo oscuro por defecto), `--color-paper` `#F4F1EA` (modo claro, tono papel).
  - `--color-land` `#1A2330` (relleno de departamentos), `--color-border` `#2C3A4D`.
  - `--color-flag` `#0F47AF` (azul de la bandera, acento principal) y `--color-flag-soft` `#3D6FD1`.
  - `--color-alert` `#E5484D` (última hora), `--color-live` `#3DD68C` (indicador "en vivo").
  - Categorías: paleta de 11 colores accesibles sobre fondo oscuro, definida como `--color-cat-<categoria>`.
- **Tipografías:** `Fraunces` (titulares, serif editorial con carácter), `IBM Plex Sans` (texto de interfaz) e `IBM Plex Mono` (horas, contadores, códigos). Cargadas con `next/font` y `display: swap`.
- **Movimiento:** las noticias nuevas entran con un "pulso" (anillo que se expande 2 veces) y el teletipo se desliza; se respeta `prefers-reduced-motion` (sin pulso, solo cambio de color).
- **Layout:** escritorio = mapa a ~65 % + feed lateral; tablet = mapa arriba, feed abajo; móvil (< 768 px) = mapa a pantalla completa con feed en *bottom sheet* arrastrable. Breakpoints de Tailwind por defecto.
- **Contraste:** WCAG 2.2 AA como mínimo en texto y marcadores.

## Límites duros

- No añadir dependencias sin avisar y justificarlo en el `plan.md` de la feature.
- No guardar ni mostrar el cuerpo completo de artículos de terceros; solo titular, extracto ≤ 300 caracteres, medio, hora y enlace.
- No hacer *scraping* de sitios que lo prohíban en `robots.txt` o en sus términos; preferir siempre RSS/feeds oficiales.
- No subir archivos `.env*` ni claves (Supabase `service_role`, `ANTHROPIC_API_KEY`, `CRON_SECRET`) al repositorio. La clave `service_role` solo se usa en el servidor.
- No exponer el endpoint de ingesta sin `CRON_SECRET`.
- No usar proveedores de mapas que exijan token de pago en el cliente.
- No usar `any` en TypeScript sin un comentario que lo justifique.
- No geolocalizar por debajo del nivel de distrito (nada de direcciones exactas ni personas).
