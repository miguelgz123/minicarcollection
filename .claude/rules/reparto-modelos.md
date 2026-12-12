# Reparto de modelos y gasto (Miguel, 2026-12-08; esfuerzo: 2026-12-12)

El gasto se va sobre todo en arrastrar conversaciones largas, no en lo que se escribe. Esto manda sobre cualquier costumbre anterior.

**La sesión principal (gestor, en Fable) orquesta:** decide, encarga, lee el resultado y habla con Miguel. No produce, no lee documentos largos y no depura: lo encarga. Un cambio de pocas líneas sí lo hace ella.

| Trabajo | Quién |
|---|---|
| Leer webs o documentos y sacar datos, clasificar, ordenar tablas, dar formato, pasar pruebas y resumir el fallo | `ayudante` (haiku) |
| Producción rutinaria: con plantilla, repetida, textos internos, código sencillo; primera ronda de revisión | `productor` o `revisor` con `model: sonnet` en el encargo |
| Diseño, código difícil, piezas nuevas; revisión final de lo que sale fuera, mueve dinero o pide decisión de Miguel | `productor` o `revisor` tal cual (opus, esfuerzo medium) |
| Investigar con criterio | `investigador` (sonnet) |

## Esfuerzo (Miguel, 2026-12-12; en prueba, se revisa cada semana)

La semana del 5 al 12/12 se agotó el cupo: dos tercios se fueron en productores en opus a high y xhigh. Escalera, de menos a más; se empieza abajo y se sube solo con motivo:

1. **Opus medium:** lo normal del `productor` (es lo que trae su archivo).
2. **Opus high:** si la tarea es complicada o se le complica al productor. Se pide con `effort: high` en el encargo.
3. **Fable medium:** tareas más complejas que eso.
4. **Fable high:** solo casos muy concretos que necesitan un resultado muy bueno. Rara vez.

- **xhigh no se usa**, ni en la sesión principal ni en subagentes. Si la sesión está en xhigh, indica el esfuerzo en cada encargo y avisa a Miguel para que lo baje en el selector.
- Cada subida de escalón se anota en una línea en `entrega.md` (qué escalón y por qué), para revisarlo.

- Los agentes propios de la empresa se quedan con el modelo de su archivo.
- Si el barato falla dos veces en lo mismo, sube un escalón. No insistas.
- **Tarea nueva, agente nuevo.** Se retoma un agente (`SendMessage`) solo para corregir esa misma entrega o si se cortó a medias. Si ya es muy largo, empieza otro con `entrega.md` y la lista de cambios.
- **Encargo corto y completo:** qué entregar, rutas exactas, cómo se comprueba. Que devuelva un resumen, no el contenido entero.
- **Salidas cortas:** filtra lo que imprimen los comandos, lee solo el trozo que hace falta y mira pocas capturas, reducidas.
- **Esperas:** un proceso largo se lanza en segundo plano y se espera a su aviso, sin ir mirando.
- Modelos de otras empresas (GPT, Gemini) o locales: solo si Miguel lo pide.
