# Roadmap

Orden y estado de las features. Cada entrada apunta a su carpeta en `features/`.

## Hecho ✅

- **[001 · Base del proyecto](../features/001-base-proyecto/spec.md)** — terminada el 2026-12-10. Next.js 16 + Tailwind v4 + Drizzle/Supabase (PostGIS), tokens visuales, CI en GitHub Actions y despliegue en Vercel (https://noticias-websv.vercel.app) con previews por PR. Lighthouse móvil 100/100/100/100.
- **[002 · Mapa interactivo de El Salvador](../features/002-mapa-el-salvador/spec.md)** — terminada el 2026-12-10. Mapa MapLibre sin teselas con los 14 departamentos, 44 municipios y 262 distritos de 2024 (OCHA COD-AB), niveles por zoom cargados bajo demanda, colores del tema, zoom por clic o desde una lista accesible por teclado.
- **[003 · Modelo de datos y API de noticias](../features/003-modelo-datos-api/spec.md)** — terminada el 2026-12-10. Tablas `sources`/`news` en Supabase con PostGIS, invariantes en `CHECK`, RLS de solo lectura y Realtime; `GET /api/news` con filtros, cursor, GeoJSON y caché de 30 s en el CDN (contrato en `docs/api.md`).
- **[004 · Ingesta de noticias](../features/004-ingesta-noticias/spec.md)** — terminada el 2026-12-10. 8 medios salvadoreños por RSS (respetando robots.txt), normalización, deduplicación y clasificación por palabras clave; `pg_cron` en Supabase llama a `/api/ingest` cada 5 min (el plan Hobby de Vercel solo permite crons diarios).
- **[005 · Geolocalización de noticias](../features/005-geolocalizacion/spec.md)** — terminada el 2026-12-10. Gazetteer de 262 distritos con variantes, lugares de interés y stoplist; reglas con confianza ≥ 0,6 (ante la duda, `nacional`) integradas en la ingesta, respaldo opcional con Claude Haiku 5.5 y evaluación con 169 titulares reales etiquetados (`pnpm geo:eval`).
- **[006 · Noticias en tiempo real en el mapa](../features/006-tiempo-real-mapa/spec.md)** — terminada el 2026-12-11. Noticias de las últimas 24 h como puntos por categoría (halo «nuevo» y atenuadas tras 6 h), agrupadas en burbujas, con pulso al llegar por Supabase Realtime (sondeo de respaldo cada 60 s), tarjeta con enlace al medio y contadores en vivo por departamento.
- **[007 · Feed lateral y última hora](../features/007-feed-ultima-hora/spec.md)** — terminada el 2026-12-11. Feed del día sincronizado con el mapa (resaltado, «Ver en el mapa», filtro por departamento), pestañas «En el mapa» / «Nacional», banner de noticias nuevas, teletipo de los últimos 30 min, panel deslizable en móvil y anuncios para lectores de pantalla. Pendiente: revisión con lector de pantalla (ver `tasks.md`).
- **[008 · Filtros y línea de tiempo](../features/008-filtros-linea-tiempo/spec.md)** — terminada el 2026-12-11. Filtros por categoría, departamento (combobox accesible) y franja horaria compartibles en la URL (`?cat=…&dep=SM&desde=…&hasta=…`), histograma de 24 h con selección por arrastre o teclado y «Reproducir el día» con cola de noticias en vivo. Filtrar 500 noticias tarda ~18 ms.

## Siguiente 🔜

Orden de implementación propuesto. Una sola feature "en curso" a la vez.

Todas las features planificadas están hechas. Las siguientes saldrán del backlog.

**Hito MVP:** 001–007 desplegadas en producción con al menos 6 fuentes activas. ✅ Alcanzado el 2026-12-11 (8 fuentes activas).

## Backlog / ideas 💡

- **Página por departamento** (`/departamento/[slug]`) — URLs compartibles y SEO con las noticias del día de cada departamento.
- **Mapa de calor semanal** — densidad de noticias por categoría en los últimos 7 días.
- **Notificaciones push / PWA** — avisar de última hora en los departamentos que el usuario sigue (sin cuentas: preferencia local).
- **Agrupación de historias entre medios** — vista "cómo lo cuentan distintos medios" usando `storyId`.
- **Panel de salud de fuentes** — página interna con estado de cada feed, errores y latencia.
- **Corrección manual de ubicación** — herramienta interna para reasignar `geoLevel`/códigos (`geoMethod = manual`).
- **Capas de contexto** — alertas oficiales de Protección Civil / MARN sobre el mapa, si existen feeds públicos.

> Cada feature nueva se crea como `features/NNN-nombre-feature/` con `spec.md`, `plan.md` y `tasks.md` antes de tocar código.
