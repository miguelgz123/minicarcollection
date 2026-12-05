# estado/

Lo que la capa común lee de este proyecto: `resumen.json` y, para subirlo al panel por la puerta, `lineas.csv`, `tareas.md`, `para_miguel.csv`, `finanzas.csv`, `actividad.csv` y `decisiones/pendiente/`. Los formatos son los mismos que entiende la puerta: no cambies las columnas.

| Archivo | Columnas o forma | Dueño |
|---|---|---|
| `tareas.md` | Puntero al dueño del plan, `docs/plan-de-accion.md` (fases A-E, cada tarea con su «Hecho cuando») | el plan |
| `lineas.csv` | `id,linea,unidad,negocio,rama,fase,estado,aviso,objetivo` · estado = activa / propuesta / aparcada / pausada / cerrada · negocio = id del panel | este proyecto |
| `para_miguel.csv` | `id,fecha,negocio,linea,titulo,detalle,fecha_limite,estado,hecha_en,origen` · id `T-5000`+ · estado = pendiente / hecha. Lleva las filas del §6 del plan (ver `CLAUDE.md`) | este proyecto; la puerta marca `hecha` |
| `finanzas.csv` | `fecha,unidad,linea,concepto,tipo,importe_eur,estado,nota` · tipo = ingreso / gasto | este proyecto |
| `actividad.csv` | `fecha,hora,agente,unidad,linea,tarea,resultado,duracion_aprox_min` · solo se añade | este proyecto |
| `riesgos.csv` | `id,riesgo,probabilidad,impacto,mitigacion,dueno,estado` · 1-5 · estado = abierto / mitigado / cerrado / propuesto | este proyecto |
| `decisiones.md` | Registro con fecha de lo decidido | este proyecto |
| `decisiones/` | `pendiente/` → `respondida/` (la puerta) → `resuelta/`. Formato en `decisiones/README.md` (ids `D-5000`+) | este proyecto; la puerta entrega las respuestas |
| `resumen.json` | Lo regenera `/resumen` | generado |
