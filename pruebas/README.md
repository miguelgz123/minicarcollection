# pruebas/

Casos para medir si los agentes de esta empresa hacen bien su trabajo típico. Se ejecutan con `/probar` y el resultado sube en el bloque `sistema` de `resumen.json`.

## Un caso (`casos/<id>.md`)
```
id: P-01
origen: correccion de Miguel | escrito a partir de lo entregado (sin validar por Miguel)
entrada: el encargo, tal y como llegaría
esperado: cómo es un buen resultado, en 3-6 líneas
rubrica:
- criterio de sí o no
- criterio de sí o no
- criterio de sí o no
```

## Reglas
- Al menos 5 casos antes de activar la empresa (`ACTIVAR.md`).
- Cada corrección de Miguel a un entregable se convierte en un caso nuevo: es la mejor prueba que hay.
- Los casos no se cambian para que pasen. Si uno está mal planteado, se apunta para Miguel.
- `resultados/<AAAA-MM-DD>.md`: tabla de casos, criterios fallados y total.
