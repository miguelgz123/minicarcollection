# Bandeja de salida

Todo lo que va al exterior pasa por aquí. Nada se envía desde otra carpeta.

- `pendiente/`: borradores que esperan a Miguel. Cada archivo empieza con la línea de Cumplimiento.
- `aprobado/`: Miguel mueve aquí lo que aprueba. Puede editar el texto antes.
- `rechazado/`: Miguel mueve aquí lo que rechaza y añade el motivo en la primera línea.
- `enviado/`: lo que ya ha salido, con fecha y destinatario.

## Formato de cada elemento

```
cumplimiento: ok | aviso | bloqueo — motivo
tipo: correo | mensaje | publicación | pago | otro
unidad: 
línea: 
destinatario: 
motivo: por qué se propone enviar esto

--- contenido ---
```

El envío lo hace Miguel. Los agentes no envían.
