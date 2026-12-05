---
name: cumplimiento-previo
description: Criterios comunes de cumplimiento que aplica cada empresa antes de dejar algo en la bandeja de salida (correos, publicaciones, anuncios, webs, campañas, pagos). Los mantiene la función de Cumplimiento de la capa común. Úsala siempre antes de bandeja_salida/pendiente/.
---

# Cumplimiento previo

No es asesoramiento jurídico: señala riesgos para que Miguel decida o consulte a un profesional.

## Veredicto
Primera línea del elemento de la bandeja: `cumplimiento: ok | aviso | bloqueo — motivo`.
- `ok`: ningún punto de la lista falla.
- `aviso`: hay algo que Miguel debe saber o decidir, pero se puede enviar si lo acepta.
- `bloqueo`: incumple algo de la lista. No entra en la bandeja.

## Va siempre a la Cumplimiento central (`aviso` como mínimo y la nota «revisión central»)
- Lo primero que una empresa envía o publica de un tipo nuevo (primer correo a clientes, primera publicación, primer anuncio, primera web).
- Cualquier campaña o contacto a varias personas.
- Lo que toque datos personales de terceros, salud, menores, dinero de otros o propiedad intelectual dudosa.

## Lista
1. **Comunicaciones comerciales (LSSI art. 21):** sin correo comercial a quien no lo pidió ni consintió. Contacto en frío por correo: `bloqueo`.
2. **Identificación (LSSI art. 10):** una web o tienda con actividad económica muestra titular, NIF, domicilio y contacto. Sin eso, nada se publica en ella.
3. **Datos personales (RGPD):** información del art. 13/14 si se recogen datos; base de licitud; mínimos datos; nada de datos de terceros sin base.
4. **Cookies (LSSI art. 22.2):** aviso y consentimiento si hay cookies no necesarias o analítica.
5. **Consumo:** precios finales con IVA, gastos de envío claros, derecho de desistimiento cuando aplique, sin prácticas engañosas.
6. **Promesas:** sin resultados garantizados ni cifras sin fuente. Lo de ejemplo se marca como ejemplo.
7. **Datos inventados:** ningún cliente, testimonio, cifra o nombre propio ficticio presentado como real.
8. **Propiedad intelectual y marcas:** imágenes y textos propios o con licencia citada; marcas ajenas solo para describir, sin logotipos.
9. **Publicidad:** identificada como tal; afiliación declarada.
10. **Empleo de Miguel:** nada de material, clientes, nombre ni información de su empleador. Miguel confirmó la compatibilidad de la consultoría en D-001 (24/11/2026). Un servicio nuevo de su sector que vaya más allá de esa respuesta queda en `aviso` hasta que él lo confirme.
11. **Plataformas:** cumple las normas de la plataforma donde se publica (marketplaces, redes, tiendas).
12. **Dinero:** un pago, una compra o una puja nunca sale de la bandeja como envío: es nivel N3 y lo hace Miguel.

## Cómo dejar las notas
Debajo de la cabecera del elemento, antes de `--- contenido ---`, una lista numerada con cada punto revisado que tenga algo que decir, con la fuente (ley y artículo) y la fecha de consulta si se ha comprobado en el BOE u otra fuente oficial.
