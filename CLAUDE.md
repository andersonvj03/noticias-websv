# Noticias Interactivas SV
Sitio web de noticias en tiempo real sobre un mapa interactivo de El Salvador: cada noticia del día aparece como un punto en el departamento, municipio o distrito donde ocurre. Para lectores salvadoreños (en el país y la diáspora), periodistas y analistas; también es pieza de portafolio.

## Stack
- Lenguaje: TypeScript estricto (Node 24 LTS ≥ 24.15, `pnpm`)
- Framework / runtime: Next.js 16 (App Router, React Server Components) + Tailwind CSS v4 (tokens con `@theme`)
- Mapa: MapLibre GL JS con GeoJSON propio de El Salvador (sin teselas ni tokens de proveedor)
- Base de datos: PostgreSQL + PostGIS en Supabase, con Drizzle ORM; tiempo real con Supabase Realtime
- Ingesta: cada 5 min (`pg_cron` en Supabase → `/api/ingest`) lee feeds RSS de medios salvadoreños; IA opcional con Claude Haiku 5.5 para geolocalizar
- Tests: Vitest (unitarios/integración) + Playwright (E2E)

## Comandos
pnpm no está instalado globalmente en la máquina del autor: ejecútalo como `corepack pnpm <script>`.
- `pnpm dev` — arranca el servidor en local (`http://localhost:3000`)
- `pnpm test` — ejecuta los tests unitarios (deben pasar antes de cada commit)
- `pnpm test:e2e` — tests E2E con Playwright (escritorio + móvil)
- `pnpm lint` — ESLint + `next typegen` + `tsc --noEmit` (antes de cada PR)
- `pnpm format:check` — Prettier (también lo comprueba la CI)
- `pnpm build` — compila para producción
- `pnpm db:generate` / `pnpm db:migrate` — migraciones con drizzle-kit
- `pnpm geo:build` (002), `pnpm db:seed` (003), `pnpm ingest` (004), `pnpm geo:eval` (005) — scripts en `scripts/` ejecutados con `tsx` y `.env.local`; hasta que llegue su feature salen con error "no implementado"

## Estructura del proyecto
- `src/app/` — rutas de Next.js y Route Handlers (`/api/news`, `/api/ingest`)
- `src/components/map/` — mapa MapLibre, capas, popups, stores (Zustand)
- `src/components/feed/` — feed lateral, tarjetas, teletipo de última hora
- `src/ingest/` — pipeline de ingesta: fetch → parse → normalize → dedupe → classify → geolocate → persist
- `src/geo/` — gazetteer, geolocalizador y fallback de IA
- `src/db/` — esquema Drizzle, cliente y consultas
- `data/` — `sources.json`, `categories.json`, `geo/` (límites, alias, stoplist, gazetteer)
- `public/geo/` — GeoJSON simplificado servido al cliente
- `spec/` — documentación SDD (constitución y features)

## Convenciones
- Código, identificadores y commits en inglés; textos de la interfaz y documentación en español.
- `camelCase` para variables y funciones, `PascalCase` para componentes y tipos, `kebab-case` para archivos que no son componentes.
- Tests al lado del archivo: `geolocate.ts` + `geolocate.test.ts`; E2E en `e2e/`.
- Validar con `zod` toda entrada externa (feeds, query params, respuestas de IA) antes de usarla.
- Errores en clases propias en `src/lib/errors.ts`; una fuente que falla nunca detiene la ingesta de las demás.
- Server Components por defecto; `"use client"` solo en mapa, filtros y feed en vivo.
- Fechas guardadas en UTC y mostradas en `America/El_Salvador` con `Intl.DateTimeFormat('es-SV')`.
- Colores y tipografías solo desde los tokens de `@theme` (nada de hex sueltos en componentes); respetar `prefers-reduced-motion`.
- Todo lo que está en el mapa debe ser alcanzable desde el feed por teclado (WCAG 2.2 AA).

## No hagas
- No instales dependencias sin avisar y justificarlo en el `plan.md` de la feature.
- No guardes ni muestres artículos completos de terceros: solo titular, extracto ≤ 300 caracteres, medio, hora y enlace.
- No hagas scraping de sitios sin feed o que lo prohíban; usa RSS/feeds oficiales.
- No subas archivos `.env*` ni claves (`SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `CRON_SECRET`); la `service_role` solo en el servidor.
- No dejes `/api/ingest` sin verificar `CRON_SECRET`.
- No geolocalices por debajo del nivel de distrito ni inventes ubicaciones: ante la duda, `nacional`.
- No uses `any` en TypeScript sin un comentario que lo justifique.
- No modifiques `spec/constitution/` sin mi OK explícito.
- Variables de entorno solo a través de `src/lib/env.ts` (validadas con zod), nunca `process.env` suelto en código nuevo.

## Flujo de trabajo
- Antes de una tarea no trivial, propón un plan y espera mi OK.
- Una tarea a la vez; al terminar, dime qué cambiaste para que lo revise.
- Si no estás seguro al 80%, pregunta. No inventes.
- Trabaja feature a feature según `spec/constitution/roadmap.md`: lee su `spec.md`, `plan.md` y `tasks.md` antes de tocar código y marca las tareas al completarlas.
- Para APIs de librerías (Next.js, MapLibre, Supabase, Drizzle, Tailwind, zod) consulta la documentación actual con el MCP Context7 (plugin activado en `.claude/settings.json`) antes de escribir código; no confíes en APIs de memoria.
- Para trabajo de interfaz usa la skill `frontend-design` (plugin activado en `.claude/settings.json`) y la dirección visual de `tech-stack.md` ("sala de redacción de noche").

## Documentación
- `AGENTS.md` — aviso de Next.js 16: antes de escribir código de Next, lee la guía correspondiente en `node_modules/next/dist/docs/`
- `spec/README.md` — cómo funciona el SDD en este proyecto
- `spec/constitution/mission.md` — qué construimos, para quién, principios y qué NO es
- `spec/constitution/tech-stack.md` — stack, modelo de datos, convenciones, estilo visual y límites duros
- `spec/constitution/roadmap.md` — orden y estado de las features
- `spec/features/NNN-*/` — spec, plan y tareas de cada feature
