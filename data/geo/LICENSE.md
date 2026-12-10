# Límites territoriales: fuente y licencia

## Fuente

- **Conjunto:** El Salvador — Subnational Administrative Boundaries (COD-AB), OCHA, publicado en HDX.
- **Página:** https://data.humdata.org/dataset/cod-ab-slv
- **Archivo:** `slv_admin_boundaries.geojson.zip` (descargado el 2026-12-10). En `raw/` se guardan sin modificar `slv_admin1.geojson` (14 departamentos), `slv_admin2.geojson` (44 municipios) y `slv_admin3.geojson` (262 distritos).
- **Versión:** 01, `valid_from` 2024-08-19 (división territorial vigente desde el 1 de mayo de 2024).
- **SHA-256:**
  - `slv_admin1.geojson` — `a8538e45ea5d70a4dce44d7fa06c0624deb18da5561db99c26880565cb8d333a`
  - `slv_admin2.geojson` — `c6634b7c5c2f26fd9366c80d58766730345010ce41ca7064881935532427dfcd`
  - `slv_admin3.geojson` — `11e10cb4a918e3d3b554ca35b4149cf8b2e7d6d364b1c85e30b0fb17df8b9aff`

## Verificación

La asignación de los 262 distritos a los 44 municipios coincide con el art. 1 del **Decreto Legislativo n.º 762** (Ley Especial para la Reestructuración Municipal, 2023). Solo 6 nombres de distrito difieren en la grafía: por ejemplo, «Delgado» en lugar de «Ciudad Delgado» y «San Salvador» en lugar de «San Salvador y Capital de la República».

Los códigos (`SLV.001.001.001`) son de OCHA y no son oficiales de DIGESTYC ni del CNR. Se usan como identificadores estables porque los nombres de distrito se repiten.

## Licencia

- HDX publica el conjunto bajo **Creative Commons Attribution for Intergovernmental Organisations (CC BY-IGO)**.
- La geometría de origen es de **GADM** (www.gadm.org), cuya licencia permite el uso académico y no comercial, pero no la redistribución ni el uso comercial sin permiso.
- Este proyecto es una pieza de portafolio sin ánimo de lucro y cita ambas fuentes. **Si el sitio llegara a monetizarse, hay que sustituir estos límites** por una fuente con licencia abierta, como geoBoundaries o OpenStreetMap, o pedir permiso a GADM.

Atribución mostrada en el mapa: «Límites: OCHA COD-AB / GADM».
