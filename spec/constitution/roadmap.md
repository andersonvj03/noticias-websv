# Roadmap

Orden y estado de las features. Cada entrada apunta a su carpeta en `features/`.

## Hecho ✅

_Aún nada. El proyecto arranca con la documentación SDD completa (2026-12-10)._

## Siguiente 🔜

Orden de implementación propuesto. Una sola feature "en curso" a la vez.

1. **[001 · Base del proyecto](../features/001-base-proyecto/spec.md)** — 🚧 _en curso_ — repositorio Next.js + Tailwind v4 + Drizzle/Supabase, tokens visuales, CI y despliegue vacío funcionando.
2. **[002 · Mapa interactivo de El Salvador](../features/002-mapa-el-salvador/spec.md)** — mapa MapLibre con departamentos, municipios y distritos, zoom y selección.
3. **[003 · Modelo de datos y API de noticias](../features/003-modelo-datos-api/spec.md)** — tablas `sources`/`news` con PostGIS y endpoint `/api/news` con filtros.
4. **[004 · Ingesta de noticias](../features/004-ingesta-noticias/spec.md)** — cron que recoge feeds de medios salvadoreños, normaliza y deduplica.
5. **[005 · Geolocalización de noticias](../features/005-geolocalizacion/spec.md)** — gazetteer territorial y asignación de ubicación con confianza.
6. **[006 · Noticias en tiempo real en el mapa](../features/006-tiempo-real-mapa/spec.md)** — puntos que aparecen con animación, agrupación y popups.
7. **[007 · Feed lateral y última hora](../features/007-feed-ultima-hora/spec.md)** — lista sincronizada con el mapa y teletipo de última hora.
8. **[008 · Filtros y línea de tiempo](../features/008-filtros-linea-tiempo/spec.md)** — filtrar por categoría, departamento y hora; reproducir el día.

**Hito MVP:** 001–007 desplegadas en producción con al menos 6 fuentes activas.

## Backlog / ideas 💡

- **Página por departamento** (`/departamento/[slug]`) — URLs compartibles y SEO con las noticias del día de cada departamento.
- **Mapa de calor semanal** — densidad de noticias por categoría en los últimos 7 días.
- **Notificaciones push / PWA** — avisar de última hora en los departamentos que el usuario sigue (sin cuentas: preferencia local).
- **Agrupación de historias entre medios** — vista "cómo lo cuentan distintos medios" usando `storyId`.
- **Panel de salud de fuentes** — página interna con estado de cada feed, errores y latencia.
- **Corrección manual de ubicación** — herramienta interna para reasignar `geoLevel`/códigos (`geoMethod = manual`).
- **Capas de contexto** — alertas oficiales de Protección Civil / MARN sobre el mapa, si existen feeds públicos.

> Cada feature nueva se crea como `features/NNN-nombre-feature/` con `spec.md`, `plan.md` y `tasks.md` antes de tocar código.
