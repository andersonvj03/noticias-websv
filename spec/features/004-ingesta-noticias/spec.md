# 004 · Ingesta de noticias

**Estado:** implementada (pendiente de revisión)

## Qué hace

Cada 5 minutos, un proceso automático consulta los feeds RSS/Atom públicos de medios salvadoreños, extrae las noticias nuevas (titular, extracto, enlace, imagen del feed, hora), las limpia, descarta duplicadas, les asigna una categoría y las guarda. Las fuentes se gestionan en un catálogo versionado (`data/sources.json`).

## Por qué

Sin un flujo constante de noticias el mapa está vacío. Es la pieza que hace que el sitio esté "vivo" durante todo el día.

## Criterios de aceptación

- [x] El catálogo incluye al menos 6 medios salvadoreños con feed público verificado (nombre, URL del feed, web, licencia/condiciones revisadas). _(8 medios en `data/sources.json`.)_
- [x] Una ejecución procesa todas las fuentes activas en < 60 s y registra por fuente: nuevas, duplicadas, errores. _(5–9 s con los 8 medios.)_
- [x] Una noticia ya guardada (misma URL canónica) no se inserta dos veces, aunque cambien parámetros `utm_*` o el feed la repita.
- [x] El extracto se limpia de HTML y se recorta a ≤ 300 caracteres sin cortar palabras.
- [x] Cada noticia recibe una categoría del enum (por reglas de palabras clave; `otros` si no hay coincidencia).
- [x] Una fuente caída o con XML inválido se marca con `lastError` y no impide procesar las demás.
- [x] `/api/ingest` responde 401 sin `Authorization: Bearer <CRON_SECRET>`.
- [x] Se respeta `robots.txt` y un *User-Agent* identificable del proyecto (sin datos personales).
- [x] `pnpm ingest` permite ejecutarla en local contra la BD de desarrollo.

## Fuera de alcance

- Asignar la ubicación (→ 005; esta feature deja `geoLevel = nacional` provisionalmente o llama al geolocalizador cuando exista).
- *Scraping* de páginas HTML sin feed.
- Redes sociales (X, Facebook) como fuente.
