---
description: Regenera estado/resumen.json y estado/para_miguel.csv
---
Regenera `estado/resumen.json` siguiendo el esquema de `estado/README.md`. Usa solo datos que estén en esta carpeta:
- `fase` y `estado`: de `proyecto.yaml`.
- `metricas`: las del plan del proyecto. Cada una con su `fuente`. Si un valor no se puede comprobar, pon `null`, nunca un número estimado.
- `finanzas_mes`: suma de `estado/finanzas.csv` del mes en curso. Si no hay filas, `null`.
- `riesgos_altos`: filas de `estado/riesgos.csv` con probabilidad × impacto ≥ 12 y estado distinto de `cerrado`.
- `decisiones_pendientes`: número de archivos en `estado/decisiones/pendiente/`.
- `para_miguel`: las filas pendientes de `estado/para_miguel.csv`.
- `aprendizajes_nuevos`: playbooks de `aprendizajes/` con fecha de este mes.
Pon `fecha` en la zona horaria Europe/Madrid. No toques ningún otro archivo, salvo regenerar `para_miguel.csv` cuando sea una copia (ver `estado/README.md`).
