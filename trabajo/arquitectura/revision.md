# B1 · Revisión de `docs/arquitectura.md`

## Ronda 1 · 2026-12-09 · revisor

**Veredicto: cambios**

Comprobado contra el código (`lib/config.mjs`, `app/salud/route.ts`, `lib/photo.mjs`, `scripts/backup.mjs`, `lib/dbcore.mjs`, `lib/notify.ts`, `lib/startup.ts`, `components/movil/cliente.tsx`, `next.config.mjs`, `docs/publicar.md`) y contra las webs de Hetzner, Brevo y Codemagic el 9 dic. Las cuentas de coste salen (23 € + 124–129 $ el primer mes; 12 € + 14–25 $ con 1.000 usuarios, 64 $ en el peor caso).

Cambios, por orden de importancia:

1. **Haiku para coches sueltos sin datos (§4.6).** El 10/10 es de 10 coches *en blíster* (la investigación dice «Falta: coches sueltos»). Hay que decirlo así y añadir que el criterio del paso 2 del plan (más del 70 % en sueltos, 100–200 fotos) sigue sin medirse.
2. **Hetzner (§4.3, §5, §6.1, §8).** La página oficial (hetzner.com/cloud/cost-optimized) da el CX23 a 5,99 € *con* IPv4 incluida, no 5,49 + 0,50, y el 9 dic marca «currently unavailable», igual que todos los CPX. La fuente docs.hetzner.com/.../price-adjustment/ da 404. Hace falta un plan B con precio y fuente (otro proveedor de la UE, o el CPX22, de 16,99 a 19,99 €), su efecto en el coste y una decisión para Miguel antes del 11.
3. **Presentado como hecho y no lo está.** El reinicio automático del servicio (§4.1 y §4.3: `publicar.md` solo arranca con `npx next start`) y el vigilante de `/salud` (§4.1) van como **(por hacer)**. Lo mismo el cifrado de las copias (tabla del §3: `backup.mjs` no cifra) y el límite por IP con Caddy, que necesita un módulo aparte (sin verificar).
4. **Riesgos que faltan en el §7.**
   - **TestFlight:** los probadores externos necesitan la revisión beta de Apple, que puede no llegar el 15. Los internos se dan de alta en App Store Connect.
   - **Google Play:** antes de la prueba cerrada piden la URL de privacidad, el formulario de seguridad de datos y la verificación de identidad de la cuenta nueva.
   - **RGPD:** contratos de encargado con Hetzner, Brevo, Anthropic y Google, y garantía para enviar datos a EE. UU. (Anthropic y Firebase).
   - **Seguridad del servidor el 14:** acceso SSH solo con clave, cortafuegos con 80, 443 y 22, actualizaciones automáticas y claves fuera de git. Se remite a B14.
5. **Decisión 5 (créditos de Claude Max).** Mandar fotos de probadores reales con un plan de consumo puede no tener contrato de encargado ni las condiciones de la API comercial. La recomendación debe depender de leer esas condiciones antes del 15. Si no están claras, cuenta de API de prepago (5 $) desde el principio.
6. **Presupuesto (§5).** «Quedan unos 50 €» no cuenta al abogado (T-5005), que es obligatorio antes del 16. Hay que decirlo y avisar de que puede no caber.
7. **Fuentes (§8).** Brevo: brevo.com/en/free-smtp-server/ da 404. Los 300 al día están confirmados en help.brevo.com/hc/en-us/articles/208580669. Codemagic: «1 compilación a la vez» no sale en la página citada, así que quitarlo o poner «sin verificar». Los 500 minutos gratis solo valen con cuenta personal, no con equipo.

Correcto: 500 min M2 y 0,095 $/min (Codemagic), 300/día gratis sin plazo (Brevo), BX11 a 3,20 € sin permanencia, variables obligatorias, `/salud`, límites de fotos, topes de correo, copias con `VACUUM INTO` y las 14 últimas, la foto redibujada sin EXIF en `/m`, las 27 pruebas, el 82 % y las cuentas.
