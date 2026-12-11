# 007 · Feed lateral y última hora — Plan

## Enfoque

El feed lee del mismo `news-store` que el mapa (006), de modo que ambos ven exactamente los mismos datos. La primera página se renderiza en servidor (RSC) para un primer pintado rápido y SEO; después, el cliente toma el control.

## Implementación

1. `src/components/feed/NewsFeed.tsx` (cliente) con lista virtualizada si supera 100 elementos (`@tanstack/react-virtual`, nueva dependencia justificada por rendimiento móvil).
2. `src/components/feed/NewsCard.tsx`: tarjeta con `<article>`, titular en Fraunces, metadatos en Plex Mono, chip de categoría.
3. Primera página: `src/app/page.tsx` llama a `listNews` en servidor y pasa el resultado como estado inicial del store (hidratación).
4. Scroll infinito con `IntersectionObserver` → `/api/news?cursor=`.
5. Banner "N noticias nuevas ↑": el store distingue `pendingIds` cuando el usuario no está arriba.
6. Sincronía: `hoveredNewsId` y `selectedArea` en el store; el mapa aplica `feature-state` de resaltado; "Ver en el mapa" → `flyTo`.
7. `BreakingTicker.tsx`: selector de noticias < 30 min, animación CSS (`@keyframes` en translateX) con pausa en `:hover`/`:focus-within`; respeta `prefers-reduced-motion` (lista estática rotando cada 6 s).
8. `MobileSheet.tsx`: bottom sheet con tres *snap points* (implementación propia con pointer events, sin librería).
9. Región `aria-live` con anuncios agrupados.

## Decisiones

- **Un único store para mapa y feed** — evita estados divergentes.
- **RSC para la primera página** — mejor LCP en móviles y contenido indexable.
- **Bottom sheet propio** — es sencillo y evita una dependencia pesada.

## Riesgos

- **Saltos de scroll al insertar** — insertar arriba solo cuando el usuario está en la parte superior; si no, acumular en `pendingIds`.
- **Ruido para lectores de pantalla** — anuncios agrupados y con límite de frecuencia.

## Notas de implementación

- **Sin dependencias nuevas**: `@tanstack/react-virtual` ya estaba en `package.json` desde la 001.
- **Un único store** (`src/components/map/news-store.ts`): además del mapa (006) guarda el feed (pestaña, departamento, páginas, cursor, `pending`), el teletipo (`breaking`), la tarjeta resaltada y las peticiones de «Ver en el mapa». Cada `INSERT` de Realtime se convierte en un `NewsItem` (`rowToItem`), también las noticias nacionales, y llega a las tres vistas.
- **API**: nuevo parámetro `scope=all|map|national` en `GET /api/news` (documentado en `docs/api.md`), porque la mayoría de las noticias son nacionales y filtrarlas en el navegador obligaría a paginar mucho para llenar una pestaña.
- **Primera página en servidor**: `FirstFeedPage` se ejecuta en cada petición dentro de `<Suspense>` (`connection()`), así que la cabecera y el mapa forman parte del HTML estático (Partial Prerender) y las 30 primeras noticias llegan en streaming. Si no hay base (CI), el cliente pide la página. Las horas relativas se renderizan con el reloj del servidor (`renderedAt`) para que la hidratación coincida.
- **Noticias nuevas**: arriba si el lector está en la parte superior; si no, en el banner «N noticias nuevas ↑» (al volver arriba se muestran solas). Sin Realtime, el feed vuelve a leer la primera página cada 60 s.
- **Resaltado en el mapa**: capa aparte `news-highlight` (visible aunque el punto esté dentro de una burbuja). «Ver en el mapa» acerca a zoom 11,5 (por encima del agrupado) y abre la tarjeta del punto.
- **Teletipo**: lee `/api/news?since=` redondeado al minuto (comparte la caché del CDN) cada minuto, más los `INSERT` en vivo. Marquesina CSS con dos copias (la segunda `aria-hidden`), pausa con `:hover` / `:focus-within`; con movimiento reducido, un titular cada 6 s.
- **Móvil (< 768 px)**: el feed es un panel inferior con tres alturas; la página ya no se desplaza, así que el mapa deja de usar gestos cooperativos en teléfonos. El foco entrando en el panel asomado lo abre, y «Ver en el mapa» lo baja.
- **Anuncios**: `LiveAnnouncer` agrupa las llegadas y habla como mucho cada 30 s.
- **E2E** (`e2e/feed.spec.ts`): la API está simulada (también en JSON, respetando `scope`, `department` y `since`); en local el feed del servidor viene de la base real, así que los tests cambian de pestaña para recargarlo desde el simulacro. Un test solo local inserta una noticia `[DEMO]` y comprueba que llega al feed y al teletipo.
- De paso: el test de ingesta contra Supabase (`run.integration.test.ts`) tenía el límite de 5 s por defecto y a veces fallaba por la latencia; ahora tiene 20 s.
