# 001 · Base del proyecto

**Estado:** en curso

## Qué hace

Deja listo el esqueleto del sitio: una página inicial con la identidad visual del proyecto (cabecera "Noticias Interactivas SV", indicador "en vivo", área reservada para el mapa y el feed), desplegada en una URL pública, con base de datos conectada y un pipeline que valida cada cambio.

## Por qué

Todas las demás features dependen de tener el stack, los tokens visuales y el despliegue funcionando. Hacerlo primero evita decisiones improvisadas y permite enseñar avances reales desde el día uno.

## Criterios de aceptación

- [x] `pnpm dev` arranca el sitio en `http://localhost:3000` y muestra la página base sin errores en consola.
- [x] `pnpm lint`, `pnpm test` y `pnpm build` terminan sin errores en local y en CI (GitHub Actions) en cada PR. _(Primer CI en verde sobre `main`, run 48653736218.)_
- [x] Los tokens de color, tipografías y modo oscuro/claro de `tech-stack.md` están definidos con `@theme` y se ven en la página base.
- [x] El layout responde a los tres tamaños (móvil < 768 px, tablet, escritorio) con los huecos del mapa y del feed.
- [x] Drizzle conecta con Supabase y `pnpm db:migrate` aplica una migración inicial (extensión PostGIS habilitada).
- [x] El sitio está desplegado en Vercel y cada PR genera un preview.
- [x] Existe `.env.example` con todas las variables necesarias y `.env*` está en `.gitignore`.
- [x] Lighthouse (móvil) en la página base: Performance ≥ 90, Accesibilidad ≥ 95. _(PageSpeed Insights móvil sobre producción: 100 / 100 / 100 / 100; FCP y LCP 0,9 s.)_

## Fuera de alcance

- El mapa real (→ 002), datos de noticias (→ 003) y cualquier lógica de ingesta (→ 004).
