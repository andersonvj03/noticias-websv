# 008 · Filtros y línea de tiempo — Plan

## Enfoque

Filtrado **en el cliente** sobre el `news-store` (las 24 h caben en memoria), con los filtros como estado serializado en la URL. En el mapa se usan expresiones `filter` de MapLibre para no regenerar el GeoJSON; el clustering se recalcula con `setData` solo cuando cambia el conjunto visible.

## Implementación

1. `src/lib/filters/schema.ts`: esquema zod de filtros + `parse/serialize` desde/hacia `URLSearchParams`.
2. Estado de filtros en el store + sincronía con la URL (`useSearchParams` + `router.replace` con `scroll: false`).
3. Selector derivado `visibleNews` (memoizado) usado por mapa, contadores y feed.
4. Mapa: como el clustering exige filtrar los datos de origen, `setData(visibleNewsGeoJSON)` con throttle; capas de pulso respetan filtros.
5. `CategoryChips.tsx`, `DepartmentCombobox.tsx` (patrón ARIA combobox).
6. `Timeline.tsx`: histograma SVG propio (24 barras, colores por categoría apilados), *brush* con dos manejadores accesibles (`role="slider"`, flechas para mover).
7. `usePlayback.ts`: reloj virtual que avanza de 00:00 a ahora en ~20 s, controla un filtro temporal `until` y pausa la entrada de noticias en vivo (las encola).
8. Estado vacío `EmptyState.tsx`.

## Decisiones

- **Filtrar en cliente** — instantáneo y sin coste de servidor; el volumen diario esperado (< 1 000) lo permite. Si crece, mover a la API.
- **Filtros en la URL** — enlaces compartibles y botón "atrás" coherente.
- **Histograma propio en SVG** — 24 barras no justifican una librería de gráficos.

## Riesgos

- **`setData` repetido con clustering** — throttle y comparación de conjuntos antes de actualizar.
- **Conflicto entre reproducción y tiempo real** — cola de noticias en vivo durante la reproducción, documentado en la UI ("3 noticias nuevas en espera").
