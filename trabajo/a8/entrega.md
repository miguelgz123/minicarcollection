# A8 · Barra inferior con el teclado abierto, en el chat y en formularios largos

Hecho cuando (plan §1): «No tapa botones de enviar ni campos».

## Qué se ha hecho

1. **Teclado abierto** (`components/estilos/TabBar.tsx`, `useTeclado`): mientras un campo que saca el teclado tiene el foco, se marca `<html data-teclado>` y el CSS oculta `.tabbar`. Cuentan `input` de texto, email, número, contraseña, búsqueda y fechas, además de `textarea`, `select` y `contenteditable`. No cuentan casillas, radios, botones, `file`, `range`, `color` ni los campos de solo lectura o desactivados.
   - Se escuchan `focusin` y `focusout` en el documento. Al perder el foco se espera 150 ms antes de decidir, para que la barra no parpadee al pasar de un campo a otro.
   - Como refuerzo, `visualViewport`: si la pantalla encoge más de 150 px, el teclado está abierto. Si después vuelve a su alto con el campo aún enfocado (teclado cerrado con «atrás» en Android), la barra vuelve, y se oculta otra vez si el teclado se reabre. La barra de direcciones (unos 56 px) no cuenta como teclado. Al girar el teléfono se descarta la medida anterior y vuelve a mandar solo el foco.
   - Al cambiar de página se revisa el foco, porque un campo que desaparece no siempre avisa con `focusout`.
2. **Android** (`app/layout.tsx`): `viewport.interactiveWidget: 'resizes-content'`. Con esto, el teclado encoge la página en vez de taparla. La opción existe en esta versión: Next 16.4.6, tipo `interactiveWidget?: 'resizes-visual' | 'resizes-content' | 'overlays-content'` en `node_modules/next/dist/lib/metadata/types/extra-types.d.ts`. También aparece en `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-viewport.md` («Also supported»), y `constants.js` la traduce a `interactive-widget`. iOS Safari la ignora.
3. **Chat** (`app/estilos/chrome.css`, bloque de la barra): la caja de escribir (`.chat-form`) es `position: sticky; bottom: 12px`, así que en móvil quedaba **debajo** de la barra fija (59 px + zona segura). Ahora, con la barra visible, se pega a `var(--tabbar-h) + 12px`. Con el teclado abierto baja a `safe-area + 12px`.
4. **Final de página y formularios largos**: el `body.con-tabbar` ya tenía un relleno inferior de 58 px + zona segura. Ahora usa `--tabbar-h` = 59 px (58 de botones + 1 de borde) + zona segura. Delante quedan además los 80 px de `main.wrap` y el pie. Se añade `scroll-padding-bottom` al `html` (solo con la barra) para que, al saltar a un campo con Tab, con «siguiente» o con un ancla, no quede bajo la barra.
5. **Escritorio**: todas las reglas nuevas están dentro de `@media (max-width: 860px)` y solo con `body.con-tabbar`. En escritorio `.tabbar` sigue en `display: none` y la marca `data-teclado` no tiene efecto.

Lectura de la tarea: no se ha rediseñado nada. Los únicos elementos fijos o pegajosos abajo de la web base son la barra y `.chat-form`. El conmutador `.e-sw` solo sale en los estilos de prueba, que no tienen barra, y los diálogos `dialog.confirm` van en la capa superior, por encima de la barra.

## Cómo se ha comprobado

- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: 928 traducidas, 0 sin traducir. No hay textos nuevos.
- `node trabajo/a8/prueba-teclado.mjs`: 35 de 35. La prueba transpila el `TabBar.tsx` real con el SWC de Next y simula el DOM, el foco y `visualViewport` (campos que ocultan y que no, paso entre campos sin parpadeo, teclado cerrado con foco, barra de direcciones, teclado físico, giro, cambio de página y desmontaje).
- No se ha arrancado el servidor ni ejecutado `next build`, por instrucción del gestor (hay otros productores trabajando).

## Queda sin verificar

- En el navegador de vista previa: lo comprueba el gestor (pasos en el informe de la tarea).
- En un móvil de verdad: la altura real del teclado en iOS y Android, si `resizes-content` encoge la página en Chrome Android y cómo se comporta la caja pegajosa del chat con el teclado de iOS, que no encoge la página: Safari desplaza la vista hasta el campo con el foco. El umbral de 150 px es una estimación, no una medida.

## Fuentes

- Documentación y tipos de Next 16.4.6 instalados en `node_modules/next` (consultados el 2026-12-06).
