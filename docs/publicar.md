# Publicar la web

Guía para abrir la web (tarea B16). Vale cualquier servidor con **Node 24, disco persistente y un solo proceso**. No vale un alojamiento sin disco (Vercel, por ejemplo): la base es un archivo SQLite.

## 1. Lo que tiene que estar decidido antes
- Titular (nombre, NIF, domicilio, correo) y revisión de los textos por un abogado (T-5005).
- Nombre y dominio (T-5003), alojamiento (T-5003) y correo (T-5004).
- Si el alojamiento está fuera de la UE, la política de privacidad tiene que decir con qué garantía se envían los datos.

## 2. Instalar
1. Copiar el código desde git. `public/dev/` y las bases locales no van en git: no hay que subirlas a mano.
2. `npm ci`
3. Copiar `.env.example` como `.env.production.local` y rellenarlo.
4. Con el mismo `DATA_DIR`: `npm run db:import`. **Nunca** `npm run db:seed` ni `npm run db:setup`: crean cuentas con contraseña conocida. La web se niega a arrancar si las encuentra.
5. `npm run build` y arrancar con `npx next start -H 127.0.0.1 -p 3210`, detrás de Caddy o nginx con https. El puerto 3210 no se abre a internet. En el proxy, límite de peticiones por IP (por ejemplo, 10 por segundo): el catálogo con filtro de color tarda 130 ms y solo hay un proceso.
6. Registrarse, mirar el número de usuario en la base y ponerlo en `ADMIN_USER_IDS`.

Si falta algo obligatorio, la web no arranca y dice qué es. `PRUEBA_LOCAL=1` se salta esa comprobación: solo en este equipo.

## 3. Copias
- `npm run backup` cada noche (cron), con `BACKUP_DIR` fuera de `DATA_DIR`. Guarda las 14 últimas.
- Hay que llevar la copia **fuera del servidor**. Las copias contienen datos personales: cifradas y con acceso limitado.
- Una copia antigua trae de vuelta cuentas que se borraron después: al restaurar hay que volver a borrarlas.
- Restaurar: `node scripts/restore.mjs <copia> <carpeta nueva>` y arrancar con `DATA_DIR` en la carpeta nueva.

## 4. Comprobar antes de abrir
- `npm test` pasa (27 pruebas: arranque, registro, trato completo, contraseña, límites, copias, borrado).
- `/salud` responde `ok`; el vigilante del servidor mira esa dirección.
- Un correo de verdad llega a Gmail y a Outlook (SPF, DKIM y DMARC del dominio puestos).
- `/legal/privacidad` sin «PENDIENTE».
- Recorrido en un móvil de verdad: registro, añadir un coche, anuncio con foto, trato y chat.

## Plazos de los tratos (`lib/dealcore.mjs`)
| Paso | Plazo | Si se pasa |
|---|---|---|
| Interesado | 14 días | Se cancela |
| Reservado | 7 días | Se cancela y el coche vuelve a la venta |
| Pagado | 30 días (el comprador puede cerrarlo a los 10) | Se cierra, el anuncio se retira y queda una denuncia para el moderador |
| Enviado | 45 días | Se da por recibido |

Cuentan desde el último paso, no desde el último mensaje. Una denuncia abierta los pausa. Para valorar hay 60 días.
