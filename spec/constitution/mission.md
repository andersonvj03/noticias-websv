# Misión

Referencia que decide si una feature "encaja" o no en **Noticias Interactivas SV**.

## Qué construimos

Un sitio web de noticias en tiempo real centrado en un **mapa interactivo de El Salvador**: cada noticia que surge durante el día aparece como un punto animado sobre el departamento o municipio donde ocurre, de modo que el lector entiende de un vistazo **qué está pasando y dónde**.

Piezas principales del producto:

1. **Mapa vivo** — mapa de El Salvador (14 departamentos, 44 municipios y 262 distritos según la reorganización territorial de 2024) donde las noticias aparecen, pulsan y se agrupan según su ubicación.
2. **Motor de ingesta** — proceso programado que recoge noticias de medios salvadoreños (RSS/feeds públicos), las normaliza, elimina duplicados y las guarda.
3. **Geolocalizador** — asigna a cada noticia una ubicación (distrito → municipio → departamento) a partir de su texto, con un nivel de confianza.
4. **Feed en tiempo real** — lista lateral y teletipo ("última hora") que se actualizan solos, sincronizados con el mapa.
5. **Filtros y línea de tiempo** — por categoría, departamento y hora del día, para recorrer lo ocurrido en las últimas 24 h.

## Para quién

- **Lector salvadoreño (en el país o en la diáspora)** que quiere saber rápido qué ocurre en su departamento o en todo el país hoy.
- **Periodistas, analistas y estudiantes** que necesitan una vista geográfica de la actualidad (seguridad, clima, tránsito, política local).
- **Autor del proyecto / reclutadores**: es una pieza de portafolio que demuestra ingesta de datos, tiempo real, geoespacial y diseño de interfaz cuidado.

## Principios

- **Primero el lugar** — toda noticia visible en el mapa tiene una ubicación; si no se puede geolocalizar con confianza suficiente, va solo al feed "Nacional / sin ubicación", nunca a un punto inventado.
- **Siempre al medio original** — mostramos titular, extracto breve, medio y hora, y enlazamos a la fuente. No copiamos artículos completos ni imágenes sin licencia.
- **Tiempo real honesto** — se indica la hora de publicación y la de detección; nada se presenta como "en vivo" si viene con retraso.
- **Rápido en un móvil modesto** — la mayoría del público lee desde el teléfono con datos móviles: el mapa debe ser usable en 3G/4G y en pantallas de 360 px.
- **Neutralidad editorial** — no seleccionamos ni reescribimos noticias por línea política; la mezcla de fuentes es pública y documentada.

## Qué NO es

- No es un medio de comunicación: no produce ni edita noticias propias.
- No es un agregador que republica artículos completos (problemas de derechos de autor).
- No es una red social: sin comentarios, cuentas de usuario ni contenido generado por usuarios en la versión inicial.
- No es una herramienta de vigilancia: no geolocaliza personas, solo hechos públicos al nivel de distrito o superior.
- No cubre noticias internacionales salvo que ocurran o impacten directamente en territorio salvadoreño.
