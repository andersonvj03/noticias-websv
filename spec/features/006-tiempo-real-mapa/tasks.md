# 006 · Noticias en tiempo real en el mapa — Tareas

- [x] Crear canal Realtime `news-live` con estado de conexión.
- [x] Crear `news-store` (Zustand) con dedupe, `recentIds` y sondeo de respaldo.
- [x] Añadir fuente GeoJSON con clustering y capas `news-clusters` / `news-points` con colores por categoría.
- [x] Zoom al hacer clic en cluster (`getClusterExpansionZoom` + `easeTo`).
- [x] Capa `news-pulse` con animación y soporte de `prefers-reduced-motion`.
- [x] `NewsPopup` con titular, medio, categoría, hora local y enlace a la fuente.
- [x] Contadores en vivo por departamento.
- [x] Estado de conexión en `LiveIndicator`; cerrar/reabrir canal con `visibilitychange`.
- [x] Throttle de `setData` para ráfagas.
- [x] E2E: insertar una noticia en la BD de pruebas y verificar que el punto aparece en ≤ 5 s.
- [x] Prueba de rendimiento con 500 noticias (simuladas en Playwright, sin tocar la base).
- [x] Validar contra los criterios de aceptación de `spec.md`.
- [x] Mover la feature a "Hecho" en `../../constitution/roadmap.md`.
