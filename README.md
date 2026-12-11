# Noticias Interactivas SV

Mapa en tiempo real de las noticias de El Salvador: cada noticia del día aparece sobre el departamento, municipio o distrito donde ocurre, con enlace al medio original.

> Estado: en construcción. Ver [`spec/constitution/roadmap.md`](spec/constitution/roadmap.md).

## Requisitos

- Node.js ≥ 24.15 (`.nvmrc`)
- pnpm (vía corepack: `corepack enable`, o anteponiendo `corepack` a cada comando)

## Puesta en marcha

```bash
pnpm install
cp .env.example .env.local   # rellena las variables
pnpm dev                     # http://localhost:3000
```

## Scripts

| Comando                               | Qué hace                                         |
| ------------------------------------- | ------------------------------------------------ |
| `pnpm dev`                            | Servidor de desarrollo                           |
| `pnpm build` / `pnpm start`           | Build y servidor de producción                   |
| `pnpm lint`                           | ESLint + tipos de rutas (`next typegen`) + `tsc` |
| `pnpm format` / `pnpm format:check`   | Prettier                                         |
| `pnpm test` / `pnpm test:watch`       | Tests unitarios (Vitest)                         |
| `pnpm test:e2e`                       | Tests E2E (Playwright, escritorio y móvil)       |
| `pnpm db:generate` / `pnpm db:migrate` | Migraciones (drizzle-kit)                        |
| `pnpm geo:build` / `pnpm geo:eval`    | Datos geográficos (features 002 y 005)           |
| `pnpm db:seed` / `pnpm ingest`        | Datos demo e ingesta manual (features 003 y 004) |

La primera vez que ejecutes los E2E: `pnpm exec playwright install chromium`.

## Base de datos

No hay Postgres local: el desarrollo usa un proyecto de Supabase (gratuito) con PostGIS. Rellena `.env.local` y ejecuta `pnpm db:migrate`.

- `pnpm db:seed` inserta noticias de prueba `[DEMO]` de medios ficticios.
- `pnpm db:seed --clear` las borra.
- Los tests de integración de la base (`*.integration.test.ts`) corren con `pnpm test` cuando existe `DATABASE_URL`. Se ejecutan dentro de una transacción que se deshace, así que no dejan datos.

El contrato de `GET /api/news` está en [`docs/api.md`](docs/api.md).

## Ingesta de noticias

Las noticias vienen de los RSS públicos de los medios de [`data/sources.json`](data/sources.json). Las reglas de categoría están en [`data/categories.json`](data/categories.json).

- `pnpm ingest` ejecuta una ingesta en local contra la base de `.env.local` y muestra un resumen por medio.
- En producción, `pg_cron` en Supabase llama a `/api/ingest` cada 5 minutos con `Authorization: Bearer <CRON_SECRET>`. El plan Hobby de Vercel solo permite crons diarios, por eso la programación vive en Supabase.
- `pnpm ingest:schedule` crea o actualiza esa tarea y guarda la URL y el secreto en Supabase Vault.
- `pnpm ingest:schedule --status` muestra las últimas ejecuciones.
- `pnpm ingest:schedule --remove` borra la tarea.

## Geolocalización

Cada noticia nueva se ubica con reglas sobre un buscador de lugares (gazetteer) de departamentos, municipios, distritos y lugares de interés. Las fuentes editables son [`data/geo/aliases.json`](data/geo/aliases.json) y [`data/geo/stoplist.json`](data/geo/stoplist.json); `pnpm geo:build` regenera el gazetteer a partir de ellas.

- **Respaldo con IA:** con `AI_GEOLOCATION_ENABLED=true` y una `ANTHROPIC_API_KEY`, las noticias que las reglas dejan como nacionales se consultan a Claude Haiku 5.5, con un tope diario.
- `pnpm geo:eval` mide la precisión sobre [`src/geo/eval/labeled.jsonl`](src/geo/eval/labeled.jsonl).
- `pnpm geo:backfill` ubica las noticias guardadas antes de esta función (`--dry-run` para solo simular).

## Datos geográficos

Los límites de departamentos, municipios y distritos (división territorial de 2024) vienen del COD-AB de OCHA publicado en HDX. Los originales están en `data/geo/raw/`, y `pnpm geo:build` genera a partir de ellos los GeoJSON simplificados de `public/geo/`. La fuente, la licencia y sus limitaciones están en [`data/geo/LICENSE.md`](data/geo/LICENSE.md).

## Claude Code

`.claude/settings.json` activa los plugins `frontend-design` y `context7` (marketplace oficial `claude-plugins-official`). Cada persona que clone el repo debe instalarlos una vez desde la app de Claude o con:

```bash
claude plugin install frontend-design@claude-plugins-official --scope project
claude plugin install context7@claude-plugins-official --scope project
```

## Documentación

El proyecto sigue Spec Driven Development: toda la documentación está en [`spec/`](spec/README.md) y las reglas para agentes en [`CLAUDE.md`](CLAUDE.md).
