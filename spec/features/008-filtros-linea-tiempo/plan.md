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

## Notas de implementación

- **Sin dependencias nuevas.**
- **URL**: `?cat=clima,transito&dep=SM&desde=14&hasta=18` (`src/lib/filters/`). `dep` usa los códigos ISO 3166-2:SV (AH, CA, CH, CU, LI, PA, UN, MO, SM, SS, SV, SA, SO, US), con un test que los compara con `public/geo/departamentos.json`. `desde`/`hasta` son horas de El Salvador (UTC−6 todo el año) dentro de la ventana móvil de 24 h; `hasta` no se incluye, cada hora es su aparición más reciente, una franja puede cruzar la medianoche y, si `hasta` no llega después de `desde`, significa «ahora». Los valores inválidos se ignoran. Cada cambio añade una entrada al historial (con 400 ms de espera para no llenarlo al arrastrar) y «atrás» restaura los filtros.
- **Mapa y contadores** filtran en el navegador (`src/components/map/visible.ts`, el `visibleNews` del plan). Los contadores por departamento respetan categoría, hora y reproducción, pero no el departamento. Un cambio de filtro redibuja al momento (sin el throttle de 500 ms de las ráfagas de la ingesta): **18 ms con 500 noticias** medidos en `e2e/filters.spec.ts`.
- **Feed**: filtra a través de la API (`category`, `department`, `since`, `until`), porque desde la 007 pagina por cursor y la mayoría de las noticias son nacionales. La clave de la consulta usa las horas, no los instantes, para que no cambie mientras pasa el tiempo. La primera página que se renderiza en el servidor ya viene filtrada según la URL.
- **Departamento**: un combobox ARIA en la barra de filtros sustituye a la lista de botones de la 002 (dos selectores para lo mismo saturaban el móvil). Sigue sincronizado con la selección en el mapa; al elegir uno, el mapa acerca y oculta los puntos de los demás.
- **Línea de tiempo**: histograma SVG de 24 barras apiladas por categoría (respeta categoría y departamento, no la franja); la franja se elige arrastrando sobre las barras o los bordes, o con dos `role="slider"` (flechas, Re Pág/Av Pág ±6 h, Inicio/Fin). Las horas se pintan cuando el navegador ha cargado las noticias, para que la hidratación coincida.
- **Reproducir el día**: un reloj virtual (`use-playback.ts`) recorre la franja elegida (o las 24 h) en 20 s a ×1 y 10 s a ×2, con pausa y «Terminar». Las noticias que alcanza el reloj laten como si llegaran en vivo; el feed oculta lo publicado después del reloj. Las noticias en vivo esperan en una cola («N noticias nuevas en espera») y se publican al terminar.
- **Móvil**: los filtros se pliegan en «Filtros (N)»; la línea de tiempo queda encima del panel del feed.
