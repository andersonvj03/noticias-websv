# 001 · Base del proyecto — Plan

## Enfoque

Crear el proyecto con `create-next-app` (TypeScript, App Router, ESLint, `src/`), añadir Tailwind v4 vía `@tailwindcss/postcss`, conectar Drizzle a Supabase y montar un layout editorial con los tokens de `tech-stack.md`. CI mínima en GitHub Actions y despliegue continuo en Vercel.

## Implementación

1. Inicializar con `pnpm create next-app` (Next 16, TS strict, App Router, `src/`), Node 24 en `.nvmrc`.
2. Tailwind v4: instalar `tailwindcss` + `@tailwindcss/postcss`, registrar en `postcss.config.mjs`, y en `src/app/globals.css`: `@import "tailwindcss";` + bloque `@theme { --color-ink: …; --font-display: …; }` con todos los tokens.
3. Tipografías con `next/font/google` (Fraunces, IBM Plex Sans, IBM Plex Mono) expuestas como variables CSS — `src/app/layout.tsx`.
4. Modo oscuro por defecto + claro con `prefers-color-scheme` y conmutador manual (atributo `data-theme` en `<html>`).
5. Layout base — `src/app/page.tsx` y `src/components/layout/` (`SiteHeader`, `LiveIndicator`, `MapSlot`, `FeedSlot`), con la rejilla responsive descrita en la constitución.
6. Drizzle — `src/db/client.ts` (postgres-js), `src/db/schema.ts` vacío, `drizzle.config.ts`; migración `0000_init.sql` con `CREATE EXTENSION IF NOT EXISTS postgis;`.
7. Calidad — Prettier, ESLint, `tsc --noEmit` en `pnpm lint`; Vitest configurado con un test de humo; Playwright con un test que abre la home.
8. CI — `.github/workflows/ci.yml`: install → lint → test → build.
9. Vercel — proyecto enlazado, variables de entorno, previews por PR.
10. `.env.example` (`DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `ANTHROPIC_API_KEY`, `AI_GEOLOCATION_ENABLED`).

## Decisiones

- **Tailwind v4 con `@theme`** — los tokens viven en CSS y se reutilizan en MapLibre leyendo las variables; se descarta `tailwind.config.js` (v3).
- **Supabase** — Postgres + PostGIS + Realtime en un solo servicio gratuito para portafolio; se descarta montar Postgres + WebSocket propios.
- **Drizzle en vez de Prisma** — SQL explícito, soporte cómodo de tipos personalizados (geometría) y migraciones ligeras.

### Ajustes durante la implementación (2026-12-10)

- **Tailwind vía `@tailwindcss/turbopack`, no `@tailwindcss/postcss`** — es la integración que genera `create-next-app` 16.5 (Turbopack es el bundler por defecto); no hay `postcss.config.mjs`.
- **`@theme static`** — fuerza a emitir todas las variables de color aunque ninguna utilidad las use, porque MapLibre (002) las leerá desde JS.
- **Node 24 en `.nvmrc` y `engines: >=24.15`** — Vitest 5 y jsdom 31 lo exigen según la guía de testing de Next 16. `tech-stack.md` actualizado a Node 24 con el OK del autor (2026-12-10).
- **`cacheComponents` + `partialPrefetching` activos** — vienen por defecto en Next 16.5; la home se prerenderiza estática y lo dinámico (reloj) va en cliente.
- **`next typegen` antes de `tsc`** en `pnpm lint` — los tipos globales `LayoutProps`/`PageProps` se generan, no existen hasta entonces.
- **Nueva dependencia `server-only`** — impide importar `src/db/client.ts` desde un componente de cliente (protege `DATABASE_URL`).
- **`pnpm-workspace.yaml` permite el build de `esbuild`** — lo necesitan Vitest y drizzle-kit; pnpm 12 bloquea scripts de instalación por defecto.
- **Migraciones con `DATABASE_URL_DIRECT`** (puerto 5432); la app usa `DATABASE_URL` (pooler 6543, `prepare: false`).

## Riesgos

- **Cuotas del plan gratuito (Vercel/Supabase)** — vigilar ejecuciones de cron y conexiones; usar el pooler de Supabase (puerto 6543) en serverless.
- **Fuentes web pesadas** — subset latino y solo los pesos usados.
