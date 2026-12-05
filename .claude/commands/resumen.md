---
description: Regenera estado/resumen.json (lo único que la capa común lee de esta empresa, junto con lo que sube la puerta)
---

Regenera `estado/resumen.json` con este esquema. Usa solo datos de esta carpeta. Si un valor no se puede comprobar, `null`, nunca una estimación.

```json
{
  "id": "", "fecha": "AAAA-MM-DD", "fase": 1, "estado": "preparado",
  "metricas": [{"nombre": "", "valor": null, "objetivo": null, "fuente": ""}],
  "finanzas_mes": {"ingresos": null, "gastos": null},
  "riesgos_altos": [], "decisiones_pendientes": 0, "para_miguel": [], "alertas": [],
  "aprendizajes_nuevos": [],
  "sistema": {
    "tareas_hechas_7d": 0, "aprobadas_a_la_primera_7d": 0, "con_cambios_7d": 0, "rechazadas_7d": 0,
    "esperando_miguel": 0, "acciones_n1_hoy": 0,
    "pruebas_ok": null, "pruebas_total": null, "fecha_ultima_prueba": null
  }
}
```

De dónde sale cada campo:
- `fase` y `estado`: `proyecto.yaml`.
- `metricas`: las de `proyecto.yaml > metricas`, con su valor medido y su fuente.
- `finanzas_mes`: suma de `estado/finanzas.csv` del mes en curso (sin las filas «fuera de presupuesto»). Sin filas, `null`.
- `riesgos_altos`: filas de `estado/riesgos.csv` con probabilidad × impacto ≥ 12 y estado distinto de `cerrado`.
- `decisiones_pendientes`: archivos de `estado/decisiones/pendiente/`.
- `para_miguel`: ids de las filas pendientes de `estado/para_miguel.csv`.
- `aprendizajes_nuevos`: playbooks de `aprendizajes/` con fecha de este mes.
- `sistema`: de las filas de los últimos 7 días de `estado/actividad.csv` (calcúlalo con un script, sin leer el archivo entero en la conversación). Tareas hechas = filas del productor. A la primera = filas del revisor con «a la primera: sí». `esperando_miguel` = decisiones pendientes + bandeja pendiente + tareas pendientes de Miguel. Pruebas: el último archivo de `pruebas/resultados/`.

Pon `fecha` en hora de Madrid. No toques ningún otro archivo.
