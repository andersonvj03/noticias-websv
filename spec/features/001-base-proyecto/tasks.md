# 001 · Base del proyecto — Tareas

- [x] Crear proyecto Next.js 16 con TS strict, App Router y `src/`; fijar Node en `.nvmrc` (24, ver Decisiones en `plan.md`).
- [x] Instalar y configurar Tailwind v4 (`@tailwindcss/turbopack`) con todos los tokens en `@theme static`.
- [x] Cargar Fraunces, IBM Plex Sans e IBM Plex Mono con `next/font`.
- [x] Implementar modo oscuro/claro con conmutador y respeto a `prefers-color-scheme`.
- [x] Construir `SiteHeader`, `LiveIndicator`, `MapSlot` y `FeedSlot` con layout responsive.
- [x] Configurar Drizzle + cliente Postgres y migración inicial con PostGIS (`drizzle/0000_init.sql`).
- [x] Configurar Prettier, ESLint, `tsc --noEmit`, Vitest y Playwright (9 tests unitarios, 6 E2E en escritorio y móvil).
- [x] Crear workflow de CI en GitHub Actions (`.github/workflows/ci.yml`).
- [x] Crear el repositorio en GitHub y subir el código (`andersonvj03/noticias-websv`).
- [x] Crear el proyecto de Supabase, rellenar `.env.local` y ejecutar `pnpm db:migrate` (PostGIS 3.3.7 en el esquema `extensions`). `DATABASE_URL` usa el *Transaction pooler* (us-east-1).
- [x] Enlazar con Vercel, cargar variables de entorno y verificar previews por PR. _(Proyecto `aevj/noticias-websv` en https://noticias-websv.vercel.app; preview verificado en el PR #1.)_
- [x] Crear `.env.example` y revisar `.gitignore`.
- [x] Pasar Lighthouse móvil y anotar resultados. _(Rendimiento 100, Accesibilidad 100, Prácticas recomendadas 100, SEO 100 en https://noticias-websv.vercel.app.)_
- [x] Validar contra los criterios de aceptación de `spec.md` (8/8 cumplidos).
- [x] Mover la feature a "Hecho" en `../../constitution/roadmap.md`.
