# 006 · Noticias en tiempo real en el mapa — Tareas

- [ ] Crear canal Realtime `news-live` con estado de conexión.
- [ ] Crear `news-store` (Zustand) con dedupe, `recentIds` y sondeo de respaldo.
- [ ] Añadir fuente GeoJSON con clustering y capas `news-clusters` / `news-points` con colores por categoría.
- [ ] Zoom al hacer clic en cluster (`getClusterExpansionZoom` + `easeTo`).
- [ ] Capa `news-pulse` con animación y soporte de `prefers-reduced-motion`.
- [ ] `NewsPopup` con titular, medio, categoría, hora local y enlace a la fuente.
- [ ] Contadores en vivo por departamento.
- [ ] Estado de conexión en `LiveIndicator`; cerrar/reabrir canal con `visibilitychange`.
- [ ] Throttle de `setData` para ráfagas.
- [ ] E2E: insertar una noticia en la BD de pruebas y verificar que el punto aparece en ≤ 5 s.
- [ ] Prueba de rendimiento con 500 noticias de seed.
- [ ] Validar contra los criterios de aceptación de `spec.md`.
- [ ] Mover la feature a "Hecho" en `../../constitution/roadmap.md`.
