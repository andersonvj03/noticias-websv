# 002 · Mapa interactivo de El Salvador

**Estado:** implementada (pendiente de revisión)

## Qué hace

El lector ve el mapa de El Salvador ocupando el área principal: los 14 departamentos dibujados con sus límites, nombres visibles y la posibilidad de acercarse para ver municipios (44) y distritos (262). Al pasar el ratón o tocar un departamento se resalta y muestra su nombre; al hacer clic se centra y hace zoom sobre él. Un botón "Ver todo el país" vuelve a la vista inicial.

## Por qué

El mapa es el corazón del producto: sin él no hay "qué pasa y dónde". Debe estar listo y pulido antes de pintar noticias encima.

## Criterios de aceptación

- [x] La vista inicial encuadra todo El Salvador en móvil (360 px) y escritorio, sin mostrar países vecinos como protagonistas.
- [x] Se dibujan los 14 departamentos; al hacer zoom ≥ 9 aparecen los límites de municipios y con zoom ≥ 10.5 los de distritos.
- [x] Hover/tap resalta el área y muestra su nombre; clic hace zoom animado al área seleccionada.
- [x] Botón "Ver todo el país" restablece la vista; el mapa no se puede desplazar fuera de los límites del país (con margen).
- [x] Los colores del mapa salen de los tokens del tema y cambian con modo oscuro/claro.
- [x] Hay una alternativa accesible: lista de departamentos navegable por teclado que produce el mismo zoom.
- [x] El GeoJSON total servido para la vista inicial pesa ≤ 150 KB comprimido; municipios y distritos se cargan bajo demanda.
- [x] Sin tokens de proveedor de mapas en el cliente.

## Fuera de alcance

- Puntos de noticias (→ 006) y filtros (→ 008).
- Relieve, calles o imágenes satelitales.
