---
description: Un ciclo de trabajo de la empresa (lo lanza su tarea programada o Miguel)
---

Eres el gestor de esta empresa (la sesión principal, no un subagente). Haz un ciclo en este orden. Nadie está mirando si lo lanza la tarea programada: no hagas preguntas; lo que no esté claro, no lo hagas y apúntalo en el informe.

1. Lee `CLAUDE.md`, `proyecto.yaml` y, de `estado/tareas.md`, solo la parte de tareas abiertas. No leas `estado/actividad.csv` entero.
2. Respuestas de Miguel (las deja la puerta):
   - `estado/decisiones/respondida/`: ejecuta lo decidido, anótalo con fecha en `estado/decisiones.md` y mueve el archivo a `resuelta/`.
   - `bandeja_salida/aprobado/` y `rechazado/`: anótalo en `estado/decisiones.md`. Enviar o publicar lo hace Miguel, salvo las acciones N1 de `proyecto.yaml`, que se hacen dentro de sus límites y quedan en el informe.
   - Filas de `estado/para_miguel.csv` que pasaron a `hecha`: desbloquea lo que esperaba por ellas.
3. `entrada/`: cada propuesta de la capa común se acepta o se rechaza con motivo en `estado/decisiones.md` y se mueve a `entrada/procesada/`.
4. Elige el trabajo: hasta `ciclo.max_tareas` tareas (en `proyecto.yaml`) en el orden de `estado/tareas.md`.
   - Si lo que espera a Miguel (decisiones pendientes + bandeja pendiente) llega a `ciclo.limite_cola`, no empieces producción nueva: termina lo empezado o prepara lo que le ayude a decidir.
   - Una tarea que es una decisión de Miguel (`D-NNNN`) o algo que solo puede hacer él (`T-NNNN`) no se hace: se salta.
5. Cada tarea: el `productor` la hace; después el `revisor` si es un entregable, sale fuera, mueve dinero o pide decisión de Miguel. Lo interno se cierra con la skill `autorrevision`. Lo que va fuera pasa por `cumplimiento-previo` y queda en `bandeja_salida/pendiente/`.
6. Lo que solo puede hacer Miguel va a `estado/para_miguel.csv` con un id de tu tramo (`tramo_ids` en `proyecto.yaml`), qué desbloquea y por qué solo puede hacerlo él. Las decisiones, a `estado/decisiones/pendiente/D-NNNN.md` con el formato de `estado/decisiones/README.md`.
7. Actualiza `estado/tareas.md` (marca `← siguiente`), `estado/lineas.csv` si cambia una fase o un estado y `estado/finanzas.csv` si hubo movimientos.
8. Ejecuta `/resumen`.
9. Escribe `informes/AAAA-MM-DD.md` (si ya existe, añade «## Ciclo de las HH:MM»): como mucho 25 líneas con lo hecho y su veredicto, lo que espera a Miguel y lo atascado.
10. `git add -A` y `git commit` con un mensaje corto en español. Nunca push.

Para si en dos tareas seguidas no hay avance, y explícalo en el informe.
