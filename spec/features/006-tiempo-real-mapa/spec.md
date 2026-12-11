# 006 · Noticias en tiempo real en el mapa

**Estado:** implementada (pendiente de revisión)

## Qué hace

Las noticias de las últimas 24 h aparecen como puntos de color (según categoría) sobre el mapa. Cuando entra una noticia nueva, el punto **aparece en vivo con un pulso** sin recargar la página, y un contador por departamento se actualiza. Los puntos cercanos se agrupan en burbujas con número que se separan al acercarse. Al tocar un punto se abre una tarjeta con titular, medio, hora y enlace a la fuente.

## Por qué

Es la experiencia central prometida: ver el país "moverse" a lo largo del día.

## Criterios de aceptación

- [ ] Al cargar, el mapa muestra las noticias geolocalizadas de las últimas 24 h (desde `/api/news?format=geojson`).
- [ ] Una noticia insertada en la BD aparece en el mapa en ≤ 5 s sin recargar, con animación de pulso (o cambio de color si `prefers-reduced-motion`).
- [ ] Si se pierde la conexión Realtime, se muestra "Reconectando…" y se hace sondeo cada 60 s; al reconectar no hay duplicados.
- [ ] Los puntos se agrupan (clusters) en zoom bajo; clic en un cluster hace zoom hasta separarlos.
- [ ] Clic/tap en un punto abre una tarjeta con titular, medio, categoría, hora local ("hace 12 min · 10:42") y botón "Leer en <medio>" (abre en nueva pestaña con `rel="noopener"`).
- [ ] Las noticias de más de 6 h se muestran atenuadas; las de menos de 30 min con halo "nuevo".
- [ ] Cada departamento muestra un contador de noticias del día que se actualiza en vivo.
- [ ] Con 500 noticias en pantalla, la interacción se mantiene fluida (≥ 50 fps en escritorio de gama media).

## Fuera de alcance

- Lista/feed (→ 007) y filtros (→ 008).
- Notificaciones push (backlog).
