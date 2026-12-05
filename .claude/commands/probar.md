---
description: Ejecuta las pruebas de calidad de pruebas/ y deja el resultado
---

Las pruebas miden si los agentes de esta empresa hacen bien su trabajo típico. Cada caso es un archivo `pruebas/casos/<id>.md` con: `entrada` (el encargo), `esperado` (cómo es un buen resultado) y `rubrica` (3 a 5 criterios de sí o no). Los casos que salen de correcciones reales de Miguel valen más: llevan `origen: correccion de Miguel`.

1. Para cada caso, lanza el `productor` con la entrada, trabajando en `trabajo/_pruebas/<AAAA-MM-DD>/<id>/`.
2. Lanza el `revisor` con la rúbrica del caso: cada criterio, cumple o no, con el motivo.
3. Un caso pasa si cumple todos los criterios.
4. Escribe `pruebas/resultados/<AAAA-MM-DD>.md`: tabla de casos, criterios fallados y total (pasan X de Y).
5. Ejecuta `/resumen` para que suba `pruebas_ok` y `pruebas_total`.

Ejecuta todos los casos aunque alguno falle. No cambies los casos para que pasen: si uno está mal planteado, apúntalo para Miguel.
