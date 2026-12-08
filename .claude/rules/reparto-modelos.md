# Reparto de modelos y gasto (Miguel, 2026-12-08)

El gasto se va sobre todo en arrastrar conversaciones largas, no en lo que se escribe. Esto manda sobre cualquier costumbre anterior.

**La sesión principal (gestor, en Fable) orquesta:** decide, encarga, lee el resultado y habla con Miguel. No produce, no lee documentos largos y no depura: lo encarga. Un cambio de pocas líneas sí lo hace ella.

| Trabajo | Quién |
|---|---|
| Leer webs o documentos y sacar datos, clasificar, ordenar tablas, dar formato, pasar pruebas y resumir el fallo | `ayudante` (haiku) |
| Producción rutinaria: con plantilla, repetida, textos internos, código sencillo; primera ronda de revisión | `productor` o `revisor` con `model: sonnet` en el encargo |
| Diseño, código difícil, piezas nuevas; revisión final de lo que sale fuera, mueve dinero o pide decisión de Miguel | `productor` o `revisor` tal cual (opus) |
| Investigar con criterio | `investigador` (sonnet) |

- Los agentes propios de la empresa se quedan con el modelo de su archivo.
- Si el barato falla dos veces en lo mismo, sube un escalón. No insistas.
- **Tarea nueva, agente nuevo.** Se retoma un agente (`SendMessage`) solo para corregir esa misma entrega o si se cortó a medias. Si ya es muy largo, empieza otro con `entrega.md` y la lista de cambios.
- **Encargo corto y completo:** qué entregar, rutas exactas, cómo se comprueba. Que devuelva un resumen, no el contenido entero.
- **Salidas cortas:** filtra lo que imprimen los comandos, lee solo el trozo que hace falta y mira pocas capturas, reducidas.
- **Esperas:** un proceso largo se lanza en segundo plano y se espera a su aviso, sin ir mirando.
- Modelos de otras empresas (GPT, Gemini) o locales: solo si Miguel lo pide.
