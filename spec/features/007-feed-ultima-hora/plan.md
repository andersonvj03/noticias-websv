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
