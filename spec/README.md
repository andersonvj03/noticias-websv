# spec/ — Spec Driven Development de Noticias Interactivas SV

Documentación SDD del proyecto: primero se escribe la spec, luego el plan, luego las tareas, y solo entonces se toca el código.

## Estructura

```
spec/
├── constitution/                 ← reglas estables del proyecto
│   ├── mission.md                ← qué construimos y para quién
│   ├── tech-stack.md             ← tecnologías, modelo de datos, estilo y límites
│   └── roadmap.md                ← orden y estado de las features
├── features/
│   ├── 001-base-proyecto/
│   ├── 002-mapa-el-salvador/
│   ├── 003-modelo-datos-api/
│   ├── 004-ingesta-noticias/
│   ├── 005-geolocalizacion/
│   ├── 006-tiempo-real-mapa/
│   ├── 007-feed-ultima-hora/
│   └── 008-filtros-linea-tiempo/
│       ├── spec.md               ← qué hace + criterios de aceptación
│       ├── plan.md               ← cómo se implementa
│       └── tasks.md              ← checklist de tareas
└── _plantillas/feature/          ← plantilla vacía para nuevas features
```

## Flujo para una feature nueva

1. Copiar `_plantillas/feature/` a `features/NNN-nombre-feature/` con el siguiente número libre.
2. Escribir `spec.md`: qué hace, por qué y criterios de aceptación medibles.
3. Escribir `plan.md`: enfoque técnico y decisiones, respetando `constitution/tech-stack.md`.
4. Desglosar en `tasks.md` y marcar el progreso.
5. Implementar y validar (`pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm build`).
6. Actualizar `constitution/roadmap.md` (mover la feature a "Hecho").

> La constitución manda: si una feature choca con `mission.md` o `tech-stack.md`, se replantea la feature, no la constitución.
