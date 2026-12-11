# 007 · Feed lateral y última hora

**Estado:** hecha (falta la revisión con lector de pantalla)

## Qué hace

Junto al mapa (o en un panel deslizable en móvil) hay una lista de noticias del día, de la más reciente a la más antigua, que se actualiza sola. Arriba de la página, un teletipo de **"Última hora"** recorre las noticias de los últimos 30 minutos. Lista y mapa están sincronizados: al pasar por una noticia en la lista se resalta su punto; al elegir un departamento en el mapa, la lista muestra solo ese departamento. Las noticias sin ubicación aparecen en la sección "Nacional".

## Por qué

El mapa enseña el "dónde", pero la lectura cómoda y accesible se hace en una lista. Además, es la vía accesible para usuarios de teclado y lectores de pantalla.

## Criterios de aceptación

- [x] La lista muestra tarjetas con titular, medio, categoría (chip de color), departamento y hora relativa; carga más al hacer scroll (paginación por cursor).
- [x] Las noticias nuevas se insertan arriba sin mover la posición de lectura; si el usuario está a mitad de lista aparece "N noticias nuevas ↑".
- [x] Hover/focus en una tarjeta resalta su punto en el mapa; "Ver en el mapa" centra el mapa en él.
- [x] Seleccionar un departamento en el mapa filtra la lista y muestra un chip "San Miguel ✕" para quitarlo.
- [x] Pestañas "En el mapa" / "Nacional" (sin ubicación).
- [x] El teletipo muestra las noticias de los últimos 30 min, se pausa al pasar el ratón o con foco, y se oculta si no hay ninguna.
- [x] En móvil el feed es un *bottom sheet* con tres alturas (asomado, medio, completo).
- [x] Las novedades se anuncian con `aria-live="polite"` (máx. un anuncio cada 30 s) y toda la lista es navegable por teclado.

## Fuera de alcance

- Filtros por categoría y hora (→ 008).
- Búsqueda de texto (backlog).
