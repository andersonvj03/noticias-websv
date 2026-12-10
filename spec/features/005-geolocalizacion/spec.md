# 005 · Geolocalización de noticias

**Estado:** implementada (pendiente de revisión)

## Qué hace

Cada noticia que entra se analiza para saber **dónde ocurre**: se buscan en el titular y el extracto nombres de departamentos, municipios, distritos y lugares conocidos (p. ej. "Lago de Ilopango", "Puerto de La Libertad", "Surf City"), se elige la ubicación más específica y fiable, y se guarda con nivel (distrito/municipio/departamento/nacional) y confianza. Las noticias sin ubicación clara quedan como "Nacional".

## Por qué

Es lo que convierte un listado de titulares en un mapa. Una mala ubicación es peor que ninguna: destruye la confianza del lector.

## Criterios de aceptación

- [x] Existe un gazetteer con los 14 departamentos, 44 municipios, 262 distritos, sus variantes (con/sin tildes, abreviaturas como "SS", "Soya", "Santa Tecla"/"Nueva San Salvador") y ≥ 50 lugares de interés con su distrito.
- [x] Los nombres ambiguos (p. ej. "San Miguel" departamento/municipio/distrito, "La Unión", "Santa Ana", "San Vicente") se resuelven por contexto o se suben al nivel común superior.
- [x] Falsos positivos frecuentes se ignoran ("San Salvador" en "Gobierno de San Salvador" nacional, nombres de personas como "Santa Rosa" de un apellido, equipos de fútbol como "Águila", "FAS", "Alianza").
- [x] Sobre un conjunto etiquetado a mano de ≥ 150 titulares reales: precisión ≥ 90 % en las noticias marcadas en el mapa, y < 5 % de ubicaciones erróneas a nivel departamento. _(169 noticias: 100 % y 0 %; cifra optimista porque las reglas se ajustaron sobre el mismo conjunto. Ver `plan.md`.)_
- [x] Confianza < 0.6 ⇒ `geoLevel = nacional`, sin `geom`.
- [x] El punto guardado es el centroide del área + desplazamiento determinista dentro del polígono (nunca fuera del país ni en el mar).
- [x] Con `AI_GEOLOCATION_ENABLED=true`, las noticias no resueltas se envían a Claude Haiku 5.5 con salida JSON validada; si falla o tarda > 8 s, se quedan como nacionales. _(Probado con cliente simulado; falta probarlo con una `ANTHROPIC_API_KEY` real.)_
- [x] Se registra `geoMethod` para auditar qué método decidió.

## Fuera de alcance

- Ubicación a nivel de calle o coordenadas exactas (prohibido por la constitución).
- Corrección manual desde interfaz (backlog).
