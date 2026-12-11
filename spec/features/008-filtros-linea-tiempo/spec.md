# 008 · Filtros y línea de tiempo

**Estado:** implementada (pendiente de revisión)

## Qué hace

El lector puede filtrar lo que ve en mapa y feed por **categoría** (seguridad, clima, tránsito…), **departamento** y **franja horaria**. Una línea de tiempo bajo el mapa muestra un histograma de noticias por hora de las últimas 24 h; arrastrando sus extremos se elige una franja, y un botón ▶ "Reproducir el día" anima la aparición de las noticias en orden cronológico.

## Por qué

Con decenas o cientos de noticias diarias, el mapa se satura. Los filtros permiten responder preguntas concretas ("¿qué pasó con el clima en el oriente esta tarde?") y la reproducción es un momento "wow" para el portafolio.

## Criterios de aceptación

- [ ] Chips de categoría con su color; se pueden activar varias; "Todas" las restablece.
- [ ] Selector de departamento (combobox accesible) sincronizado con la selección en el mapa.
- [ ] Histograma de 24 barras (una por hora, hora de El Salvador) con rango seleccionable arrastrando o con teclado.
- [ ] Mapa, contadores y feed reflejan los filtros en < 200 ms con 500 noticias.
- [ ] Los filtros se reflejan en la URL (`?cat=clima,transito&dep=SM&desde=14&hasta=18`) y al abrir esa URL se restauran.
- [ ] "Reproducir el día" muestra las noticias hora a hora en ~20 s, con pausa y velocidad ×1/×2; mientras se reproduce, las noticias en vivo se acumulan y se muestran al terminar.
- [ ] Si un filtro deja 0 resultados se muestra un estado vacío con botón "Quitar filtros".

## Fuera de alcance

- Rangos de más de 24 h / histórico (backlog).
- Búsqueda de texto libre (backlog).
