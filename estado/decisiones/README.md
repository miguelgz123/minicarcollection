# Decisiones abiertas

Cada cosa que Miguel tiene que decidir es un archivo. Así sube a su panel, él contesta con un toque y la respuesta vuelve aquí.

- `pendiente/`: esperan a Miguel.
- `respondida/`: Miguel ya contestó; falta ejecutarlo.
- `resuelta/`: ejecutado y anotado en `estado/decisiones.md`.

El registro con fecha de lo decidido sigue siendo `estado/decisiones.md`.

## Formato

Nombre del archivo: `D-NNNN.md`, con el número siguiente al más alto que exista en las tres carpetas, dentro del tramo de este proyecto (`tramo_ids: 5000` en `proyecto.yaml`: D-5000, D-5001…).

```
id: D-5000
fecha: 2026-12-05
negocio: hotwheels
linea: garaje164
tipo: validacion
pregunta: ¿Qué hacemos con la demo de Garaje 1:64 tras verla?
recomendacion: a
opciones:
- a: Sigue: pasa a la fase B del plan
- b: Cambia: dime qué
- c: Para el proyecto

--- contexto ---

Lo que Miguel necesita para decidir, en Markdown: dónde está la demo, qué se sabe,
qué no, y qué pasa con cada opción.
```

(Es un ejemplo de formato, no una decisión abierta.)

- `negocio`: el id de este proyecto en el panel (`negocio_panel` en `proyecto.yaml`; mientras sea `null`, `hotwheels`).
- `linea`: un id de `estado/lineas.csv` de este proyecto, o vacío.
- `tipo`: `validacion` (fase 3), `apertura` (abrir una línea o una idea), `contacto` (cómo o a quién se contacta), `gasto`, `otro`.
- `recomendacion`: la clave de una opción, o vacío si no hay base para recomendar.
- `opciones`: de dos a cinco. Si es una pregunta abierta, se deja sin opciones y Miguel escribe.
- Una decisión, una pregunta. Si hay que decidir lo mismo para siete líneas, son siete archivos.

## Cuando Miguel contesta

La puerta (o el panel local) añade al principio del archivo:

```
respuesta: a
respondida: 2026-11-22
```

o `respuesta_texto: <lo que escribió>` si no eligió una opción, y lo mueve a `respondida/`.

## Cuando se ejecuta

El gestor (la sesión principal, en `/ciclo`) hace lo decidido (por ejemplo, cambiar la fase en `estado/lineas.csv`), añade `resuelta: AAAA-MM-DD` al archivo, lo anota en `estado/decisiones.md` bajo la fecha y lo mueve a `resuelta/`.

Si la respuesta es un texto que no se entiende o pide algo que rompe una regla, no se ejecuta: se abre una decisión nueva que lo aclare.
