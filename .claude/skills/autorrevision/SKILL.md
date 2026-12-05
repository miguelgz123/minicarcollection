---
name: autorrevision
description: Lista de comprobación para cerrar trabajo interno que no necesita revisor (actualizar el estado, ordenar tareas, notas, investigación previa, scripts de apoyo). Úsala antes de dar por hecha una tarea interna.
---

# Autorrevisión

Una tarea interna está hecha si se cumplen todas:

1. **Pedido:** hace lo que decía la tarea, ni más ni menos.
2. **Funciona:** lo que se ejecuta, se ha ejecutado; lo que se abre, se ha abierto.
3. **Datos:** ningún dato inventado; cada dato de fuera tiene fuente y fecha, o está marcado «sin verificar».
4. **Estado coherente:** `estado/tareas.md`, `estado/lineas.csv` y `estado/para_miguel.csv` dicen lo mismo; no hay tareas obsoletas abiertas.
5. **Formato:** los CSV conservan sus columnas y se leen como UTF-8; los ids siguen su tramo.
6. **Sin copias:** nada de carpetas `antes-*`; lo anterior está en git.
7. **Nada sale:** no hay envíos, publicaciones ni pagos.

Si alguna falla, la tarea no está hecha: se arregla o se apunta como bloqueo en el informe.

Usa el `revisor` en lugar de esta lista si el trabajo es un entregable, va al exterior, mueve dinero o pide una decisión de Miguel.
