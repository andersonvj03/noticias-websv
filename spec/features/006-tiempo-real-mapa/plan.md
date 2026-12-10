# 006 · Noticias en tiempo real en el mapa — Plan

## Enfoque

Una fuente GeoJSON de MapLibre con `cluster: true` alimentada desde un store cliente de noticias. Ese store se inicializa con la API (003) y se actualiza con Supabase Realtime (`postgres_changes`, `INSERT` en `public.news`). La animación de "pulso" se dibuja en una capa aparte solo con las noticias recién llegadas.

## Implementación

1. `src/lib/realtime/news-channel.ts`: cliente Supabase (clave anónima) → `channel('news-live').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'news' }, …).subscribe(status => …)`. Expone estado de conexión.
2. `src/components/map/news-store.ts` (Zustand): `byId`, `upsert(news)`, `recentIds`, estado de conexión; deduplica por `id`. Fallback de sondeo con `since=<último publishedAt>` cuando el estado no es `SUBSCRIBED`.
3. Fuente `news` en MapLibre: `type: 'geojson', cluster: true, clusterRadius: 50, clusterMaxZoom: 11`; capas `news-clusters` (filtro `['has','point_count']`, texto `{point_count_abbreviated}`), `news-points` (filtro `['!', ['has','point_count']]`, color por `match` de categoría desde tokens, opacidad por antigüedad).
4. Clic en cluster: `await source.getClusterExpansionZoom(id)` → `map.easeTo({ center, zoom })`.
5. Capa `news-pulse`: fuente separada con las noticias de `recentIds`; animación con `requestAnimationFrame` sobre `circle-radius`/`circle-opacity` durante 2 ciclos; desactivada con `prefers-reduced-motion`.
6. Tarjeta: `NewsPopup` (React portal dentro de `maplibregl.Popup`) con formato de hora en `America/El_Salvador`.
7. Contadores por departamento: `feature-state` `{ count }` en la capa de departamentos + etiqueta; recalculados al hacer `upsert`.
8. Indicador de conexión en `LiveIndicator` (verde en vivo / ámbar reconectando).
9. Las actualizaciones de `setData` se agrupan (throttle 500 ms) para ráfagas de la ingesta.

## Decisiones

- **Supabase Realtime en vez de SSE propio** — sin servidor persistente (Vercel es serverless); el SSE en Route Handlers quedaría limitado por la duración de las funciones. El sondeo cubre la caída.
- **Clustering nativo de MapLibre** — evita dependencias extra (supercluster ya va dentro).
- **Capa de pulso separada** — animar solo pocos puntos mantiene el rendimiento.

## Riesgos

- **Ráfagas de inserciones** (la ingesta mete 30 noticias de golpe) — throttle de `setData` y pulso escalonado.
- **Límites de conexiones Realtime del plan gratuito** — un solo canal por pestaña; cerrar al ocultar la pestaña (`visibilitychange`) y reabrir al volver.
- **RLS mal configurado bloquea eventos** — test E2E que inserta y espera el punto.
