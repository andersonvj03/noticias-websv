# API de noticias

API pública de solo lectura. Las noticias solo las escribe la ingesta (feature 004), con credenciales de servidor.

## `GET /api/news`

Devuelve las noticias filtradas, de la más reciente a la más antigua.

### Parámetros (query string)

| Parámetro    | Tipo                              | Por defecto      | Notas                                                                                                    |
| ------------ | --------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------- |
| `since`      | fecha ISO 8601 con zona           | `until` − 24 h   | Inclusivo. Ejemplos: `2026-12-10T00:00:00-06:00`, `2026-12-10T06:00:00Z`.                                 |
| `until`      | fecha ISO 8601 con zona           | ahora            | Exclusivo. El rango `since`–`until` no puede superar 90 días (retención de datos).                         |
| `category`   | una o varias categorías           | todas            | Repetido (`?category=salud&category=clima`) o separado por comas (`?category=salud,clima`).               |
| `department` | código de departamento            | todos            | De `SLV.001` a `SLV.014` (códigos de `public/geo/departamentos.json`).                                    |
| `scope`      | `all` \| `map` \| `national`       | `all`            | `map`: solo noticias con ubicación; `national`: solo las nacionales (sin punto). GeoJSON siempre es `map`. |
| `limit`      | entero                            | 50 (GeoJSON 500) | Máximo 100 en JSON y 1000 en GeoJSON.                                                                     |
| `cursor`     | texto opaco                       | —                | El `nextCursor` de la página anterior. No se admite con `format=geojson`.                                 |
| `format`     | `json` \| `geojson`               | `json`           |                                                                                                          |

Categorías: `seguridad`, `politica`, `economia`, `clima`, `transito`, `salud`, `educacion`, `deportes`, `cultura`, `sucesos`, `otros`.

Los parámetros desconocidos se ignoran.

### Respuesta `format=json` (feed)

```json
{
  "items": [
    {
      "id": "80c9e07e-0eb4-4785-af08-7e7dc90e6284",
      "title": "Titular tal como lo publica el medio",
      "summary": "Extracto del feed, como mucho 300 caracteres.",
      "url": "https://medio.example/noticia",
      "imageUrl": null,
      "category": "seguridad",
      "publishedAt": "2026-12-10T22:54:41.220Z",
      "detectedAt": "2026-12-10T22:56:02.385Z",
      "source": { "id": "b3bdea24-…", "name": "Nombre del medio" },
      "geo": {
        "level": "distrito",
        "confidence": 0.9,
        "departmentCode": "SLV.010",
        "municipalityCode": "SLV.010.002",
        "districtCode": "SLV.010.002.001",
        "point": [-89.19, 13.69]
      }
    }
  ],
  "nextCursor": "WyIyMDI2LTEyLTEwVDIyOjU0OjQxLjIyMDAwMFoiLCI4MGM5…"
}
```

- Las fechas van en UTC. La interfaz las muestra en `America/El_Salvador`.
- `geo.level` puede ser `distrito`, `municipio`, `departamento` o `nacional`. Una noticia `nacional` tiene `point: null` y no se dibuja en el mapa.
- `point` es `[longitud, latitud]`: el centro del área con un pequeño desplazamiento, nunca una dirección exacta.
- **Paginación:** si `nextCursor` no es `null`, pide la página siguiente (más antigua) con los mismos filtros y `cursor=<nextCursor>`. El cursor se basa en `(publishedAt, id)`, no en un desplazamiento, así que las noticias que lleguen entre una página y otra no provocan duplicados ni saltos.

### Respuesta `format=geojson` (mapa)

Es un `FeatureCollection` que incluye **solo las noticias geolocalizadas**. Se sirve con `Content-Type: application/geo+json`.

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "id": "80c9e07e-0eb4-4785-af08-7e7dc90e6284",
      "geometry": { "type": "Point", "coordinates": [-89.906726, 13.860499] },
      "properties": {
        "title": "Titular",
        "url": "https://medio.example/noticia",
        "category": "seguridad",
        "publishedAt": "2026-12-10T22:54:41.220Z",
        "sourceName": "Nombre del medio",
        "geoLevel": "departamento",
        "departmentCode": "SLV.001",
        "municipalityCode": null,
        "districtCode": null
      }
    }
  ]
}
```

### Errores

| Código | Cuándo                         | Cuerpo                                          |
| ------ | ------------------------------ | ----------------------------------------------- |
| 400    | Algún parámetro no es válido   | `{ "error": "limit debe estar entre 1 y 100" }` |
| 500    | Falla la base de datos         | `{ "error": "No se pudieron cargar…" }`         |

Las respuestas de error llevan `Cache-Control: no-store`.

### Caché

Las respuestas correctas llevan `Cache-Control: public, s-maxage=30, stale-while-revalidate=60`. El CDN de Vercel guarda cada URL durante 30 s y puede servir la copia anterior otros 60 s mientras la refresca. Los cambios en tiempo real llegarán por Supabase Realtime (feature 006).

## Acceso directo a la base (Supabase)

Las tablas `news` y `sources` tienen Row Level Security. Los roles `anon` y `authenticated` solo tienen permiso `SELECT`: pueden leer todas las noticias y solo las fuentes activas. Ningún rol público puede escribir. La tabla `news` está publicada en Realtime (`supabase_realtime`).
