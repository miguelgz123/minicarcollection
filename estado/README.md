# estado/

Lo único que la capa común lee de este proyecto es `resumen.json`. El resto es para uso interno del proyecto.

| Archivo | Qué es | Dueño |
|---|---|---|
| `resumen.json` | Foto del proyecto para el panel y la capa común. Lo regenera `/resumen` | generado |
| `tareas.md` | Tareas, o un puntero al plan del proyecto | ver el archivo |
| `finanzas.csv` | `fecha,concepto,tipo,importe_eur,fuente` · tipo = ingreso / gasto | este archivo |
| `riesgos.csv` | `id,riesgo,probabilidad,impacto,mitigacion,dueno,estado` · 1-5 · estado = abierto / mitigado / cerrado / propuesto | este archivo |
| `para_miguel.csv` | `id,para,que,estado,origen` | ver la cabecera del archivo |
| `decisiones.md` | Registro con fecha de todo lo decidido | este archivo |
| `decisiones/` | `pendiente/` → `respondida/` → `resuelta/` | este archivo |

## Esquema de `resumen.json`
```json
{
  "id": "", "fecha": "AAAA-MM-DD", "fase": 1, "estado": "activo",
  "metricas": [{"nombre": "", "valor": null, "objetivo": null, "fuente": ""}],
  "finanzas_mes": {"ingresos": null, "gastos": null},
  "riesgos_altos": [], "decisiones_pendientes": 0,
  "para_miguel": [], "alertas": [], "aprendizajes_nuevos": []
}
```

## Formato de una decisión (`decisiones/pendiente/D-NNN.md`)
```
# D-NNN · pregunta en una línea
fecha: AAAA-MM-DD · quién la abre: agente
contexto: 2-4 líneas
opciones: A) … B) … C) …
recomendación: X, porque …
respuesta de Miguel: (vacío hasta que conteste)
```
