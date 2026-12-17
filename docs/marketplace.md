# Mini Car Collection · Guía de revisión y lanzamiento

Este trabajo parte de `fase-1` en la revisión `7124188`. La revisión `4778c0e` de `main` conserva la portada anterior. Al preparar la entrega, comprobad que el código incluya `app/admin/page.tsx`, `lib/orders.mjs`, `components/estilos/Trio.tsx` y este documento.

## Cómo revisarlo en local

**Para probar la demo en Windows** necesitáis Node 24 o superior. Extraed `Mini-Car-Collection.zip` en una carpeta nueva junto al proyecto que ya tenéis. Abrid PowerShell en la carpeta que contiene `package.json` y ejecutad los siguientes comandos.

```powershell
node --version
npm.cmd ci
npm.cmd run db:setup
npm.cmd run dev
```

En Linux y macOS usad `npm` en lugar de `npm.cmd`. La aplicación estará en <http://localhost:3210>. La demo funciona sin copiar `.env.local` ni bases de datos del proyecto anterior. Dejad vacías las variables de Stripe durante la simulación. Si ya tenéis una base de desarrollo y queréis conservar sus datos, usad `npm run db:all` en lugar de `npm run db:setup`.

**Para integrarlo con Git**, el parche se aplica sobre la revisión `7124188` de `fase-1`. Desde una copia limpia de esa revisión, verificad `git status`, ejecutad `git apply --check ../Mini-Car-Collection-fase-1.patch` y, si pasa la comprobación, `git apply ../Mini-Car-Collection-fase-1.patch`. Estas rutas suponen que habéis descargado el parche en la carpeta superior. Revisad `git status` al terminar, incluidos los archivos nuevos. El ZIP ya incluye todos los cambios de la web.

| Recorrido | Dónde probarlo | Qué comprobar |
| --- | --- | --- |
| Portada | `/` | En modo día empieza con el Supra, en modo noche con el Nissan. Un toque lateral gira y otro en la pieza central abre su ficha. |
| Coleccionista | `/registro`, `/descubrir`, `/garaje` | Alta, colección privada o pública, favoritos y versiones de nueve fabricantes. |
| Comprador | `/mercado`, `/carrito`, `/pedidos` | Buscar por fabricante, modelo o referencia, filtrar por destino, formato y cartón, comparar con envío, reservar y pagar por vendedor. |
| Vendedor particular o profesional | `/cuenta#vendedor`, `/vender`, `/ventas` | País, tienda, preparación, precio final, condiciones, comisión, foto y stock. El vendedor profesional se identifica como tal en Mi cuenta. |
| Tiendas y comunidad | `/usuarios` y `/u/demo` | Encontrar una tienda por nombre y país, revisar ventas y valoraciones y navegar por su inventario. |
| Planes | `/planes` | Comparar el coste según las ventas mensuales. Probar Premium o Tienda y comprobar los permisos de exportación. |
| Equipo propietario | `/admin` | Usuarios, anuncios, pagos, exportación mensual, tarifas con historial, simulación de costes e ingresos, denuncias, catálogo, portada y registro de decisiones. |

En desarrollo se puede entrar como `demo` para revisar la administración. Para una compra, abrid perfiles de navegador separados con `redline_rafa` y `jdm_iker`. Las cuentas de ejemplo comparten la contraseña local `demo1234`. Publicad un JCP14 con precio de venta de 104 € y envío de 5,50 €. Desde el comprador, reservadlo, abrid el pedido y elegid **Simular pago**. Volved al vendedor, registrad el envío y comprobad desde el comprador que se puede confirmar la recepción y valorar la operación. El coche pasa entonces al garaje del comprador.

La demo local con el catálogo completo incluye 134 anuncios y 80 pedidos ficticios. Hay una oferta de ejemplo para cada uno de los tres modelos destacados. Las cifras del panel de treinta días solo incluyen los pedidos pagados dentro de ese periodo. En **Administración → Pedidos**, abrid un pedido pagado para revisar base, portes, comisiones y neto. Comparadlo con uno pendiente, que todavía no genera ingresos. Para evitar que alguien pierda acceso al portal mientras paga una cuota, cerrad las suscripciones abiertas en Stripe antes de suspender la cuenta.

El estudio del repositorio en [Estudio de mercado](estudio-de-mercado.md) describe la comparación de ofertas por referencia y el carrito de Cardmarket. La ficha agrupa vendedores e historial de precios por modelo, como en StockX. Los precios de ejemplo y las fuentes de referencia deben distinguirse de las ventas efectivamente cerradas.

## Comisiones y suscripciones

Propuesta inicial editable desde **Administración → Tarifas**. Los porcentajes se aplican al precio base de los artículos. El envío se excluye.

| Plan del vendedor | Cuota mensual | Venta | Compra incluida en el precio | Anuncios activos o reservados | Exportación |
| --- | ---: | ---: | ---: | ---: | --- |
| Gratis | 0 € | 8 % | 4 % | 300 | — |
| Premium | 3 € | 7 % | 4 % | 1.000 | Ventas |
| Tienda | 12 € | 5 % | 4 % | 5.000 | Ventas e inventario |

Declararse profesional es gratuito. La suscripción es opcional. En igualdad de condiciones, por debajo de 300 € de ventas base al mes cuesta menos Gratis. Entre 300 y 450 € compensa Premium. Por encima de 450 € compensa Tienda. En los importes de corte hay empate. La comparación es orientativa porque se redondea por artículo. Los precios de los planes están en `lib/fees.mjs`. Un cambio de precio de suscripción requiere migrar las suscripciones existentes y comunicarlo a los clientes.

**Ejemplo de un artículo en Gratis.** Para un precio anunciado de 104 €, la base es 100 €. La comisión de compra incluida es 4 € y la de venta 8 €. El comprador paga al vendedor 104 € más envío. Stripe descuenta 12 € a favor de Mini Car Collection y el vendedor recibe 92 € más envío antes de costes de Stripe e impuestos. Con portes de 5,50 €, el comprador paga 109,50 € y al vendedor le corresponden 97,50 € antes de esos costes. Se aplica una sola vez el porte más alto por vendedor.

La web trabaja en céntimos de euro. La opción USD es informativa. Los anuncios guardan la tarifa que acepta el vendedor en cada publicación o edición. En la reserva se toma el plan vigente de esa tabla. Un cambio de porcentajes posterior respeta las reservas ya cerradas. Para cobrar por un anuncio antiguo hace falta editarlo y aceptar sus tarifas. Las ventas cerradas fuera de la web carecen de un cobro del que descontar la comisión.

**Escala de ingresos.** A 30 € de precio base por venta y con todas las ventas en Gratis, cada operación produce 3,60 € de comisiones brutas. Alcanzar un millón de euros al año por esa vía exige unas 277.778 operaciones, unas 23.149 al mes. El beneficio depende de impuestos, actividad real, descuentos, devoluciones, captación, atención al cliente y demás costes. En `/admin?ver=tarifas#simulador` podéis cambiar estos supuestos y estimar el volumen necesario. El CSV mensual agrupa los pedidos por fecha de pago UTC e incorpora los reembolsos acumulados al descargarlo. Las cuotas activas del panel son una estimación mensual. Las facturas efectivamente cobradas se consultan en Stripe Billing.

## Fotografías originales

El carrusel usa los contornos de las tres fotografías de Admiral747 en Hot Wheels Wiki. Cada referencia apunta al archivo original y también tiene una URL reducida de la misma imagen. La interfaz nunca genera cartones alternativos.

| Referencia | Edición de 2025 | Fotografía |
| --- | --- | --- |
| JBY31 | Nissan Skyline GT-R (BNR34), Fast & Furious, Brian O’Conner, 3/5 | [Original](https://static.wikia.nocookie.net/hotwheels/images/c/c0/Silver_Series_2025_Fast_%26_Furious_Brian_O%27Conner_Nissan_Skyline_GT-R_%28BNR34%29_Silver_Thailand_JBY31.jpg/revision/latest) |
| JCP14 | 1997 Toyota Supra, Red Line Club, Spectraflame British Racing Green | [Original](https://static.wikia.nocookie.net/hotwheels/images/6/66/RLC_2025_1997_Toyota_Supra_China_JCP14.jpg/revision/latest) |
| HYW59 | Ferrari F40 Competizione, HW Exotics, 4/5, Rosso Corsa | [Original](https://static.wikia.nocookie.net/hotwheels/images/f/f1/Mainline_2025_Ferrari_F40_Competizione_Red_Malaysia_HYW59.jpg/revision/latest) |

En `/admin?ver=portada` se puede consultar el enlace y guardar una copia autorizada en la base, incluida en las copias de seguridad. Antes de guardar, comparad modelo, año, color y edición y comprobad los derechos de uso del autor y del arte del fabricante. La validación de proporciones ayuda a detectar un recorte equivocado y no acredita la autenticidad. Si la fuente falla, el navegador prueba la versión completa. Si tampoco está disponible, se conservan los accesos a los modelos.

`npm run fotos:portada -- --local` valida referencias y rutas sin red. `npm run fotos:portada` comprueba la descarga cuando Internet está disponible. Con autorización, `npm run fotos:portada -- --guardar` guarda las tres fotos originales en `public/hero/originales/` antes de compilar. Esas copias de disco están excluidas de Git. La aplicación da prioridad a la copia de administración, seguida de la del disco y después de la wiki.

## Pasar de simulación a cobros

1. **Aislar los entornos.** Usad bases, claves y endpoints independientes para desarrollo, pruebas de proveedor y producción. No copiéis las cuentas de prueba a producción. Las claves van en configuración privada del servidor. Nunca se comparten por chat ni se incluyen en el repositorio.
2. **Activar Stripe Connect Standard.** Comprobad con Stripe la disponibilidad de cargos directos, cobro de comisiones y liquidación en euros en cada país objetivo. El vendedor debe verificar su correo, indicar su país, completar el alta en Stripe y confirmar el estado en Mi cuenta. La web comprueba la habilitación de cobros y pagos al vendedor.
3. **Configurar Stripe Billing.** Activad el portal de cliente para facturas, cambios de método de pago y cancelación al cierre del periodo. Desactivad los cambios libres de productos en el portal. La aplicación crea las cuotas mensuales con el precio de cada plan y comprueba su importe, periodo, cliente y estado.
4. **Configurar dos destinos de eventos.** Registrad los eventos de la tabla inferior como eventos completos de API v1. Usad una versión de eventos compatible con el SDK fijado en el archivo de dependencias. Guardad la clave de firma de cada destino en su variable correspondiente.
5. **Ensayar con Stripe en pruebas.** En desarrollo configurad `SITE_URL`, una clave de prueba en `STRIPE_SECRET_KEY` y las dos claves de firma. Repetid una venta, interrupción de pago, reintento, caducidad, reembolso total y parcial, devolución de la comisión, disputa y ciclo de suscripción. Revisad importes y eventos en ambos paneles. Sin claves, la simulación local permite recorrer la interfaz.
6. **Activar producción solo tras el ensayo.** Usad `SITE_URL` con HTTPS, las tres claves reales del entorno correspondiente y `STRIPE_LIVE=1`. No defináis `PRUEBA_LOCAL` en el servidor. Un servidor de producción sin la configuración de cobro completa conserva la consulta del catálogo y deja la venta en pausa.

| Ámbito en Stripe | Ruta y variable de firma | Eventos |
| --- | --- | --- |
| Plataforma | `/api/stripe/platform` · `STRIPE_WEBHOOK_SECRET` | `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `checkout.session.expired`, `application_fee.refunded` |
| Cuentas conectadas | `/api/stripe/connect` · `STRIPE_CONNECT_WEBHOOK_SECRET` | `account.updated`, `account.application.deauthorized`, `checkout.session.completed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed` |

Cada sesión de compra se crea en la cuenta conectada del vendedor con `stripeAccount`. La plataforma recibe la suma de las dos comisiones mediante `application_fee_amount`. La aplicación carece de una cartera de fondos de compradores. Stripe gestiona la tarjeta, la dirección de entrega y el pago del vendedor. Un regreso a la página de éxito no demuestra que se haya pagado. El estado se confirma por evento firmado y consulta al proveedor, o mediante **Comprobar pago** con consulta autenticada a Stripe. La aplicación limita los cobros a tarjeta y separa simulación, pruebas y producción.

El vendedor tramita los reembolsos desde Stripe. La devolución de la comisión se gestiona por separado en la cuenta de plataforma y se concilia al recibir el evento. Ante una disputa, revisad el pedido en Stripe y en el panel antes de decidir. La devolución completa retira la oferta. Si el coche ya se entregó, comprobad la devolución física antes de volver a anunciarlo. El seguimiento del transporte lo introduce el vendedor. No hay integración automática con transportistas.

Referencias del proveedor para la revisión previa al alta [Cargos directos](https://docs.stripe.com/connect/direct-charges), [eventos de Connect](https://docs.stripe.com/connect/webhooks) y [portal de clientes](https://docs.stripe.com/customer-management).

## Preparar el servidor sin publicar desde este entorno

- Usad los ejemplos `.env.example` y `deploy/minicarcollection.conf.example`. Configurad la URL, el disco persistente, el correo SMTP y el remitente, el titular fiscal, su dirección, contacto, alojamiento y los proxies. Proteged las copias con `BACKUP_KEY` y probad una restauración en otra carpeta.
- Para un directorio de producción **nuevo** ejecutad `node scripts/base-produccion.mjs /ruta/nueva`. El comando comprueba catálogo, búsqueda, integridad y ausencia de cuentas de ejemplo. `DATA_DIR` debe apuntar exactamente a esa ruta. Para una instalación existente, guardad una copia con `npm run backup`, revisad `node scripts/migrar.mjs --ver`, ejecutad `node scripts/migrar.mjs` y después `npm run db:all` si hay cambios del catálogo.
- Compilad con `npm ci` y `npm run build` antes de iniciar el servicio. En la red privada de preparación, registrad primero las cuentas de los propietarios. Comprobad cada ID real en **Mi cuenta** y configurad `ADMIN_USER_IDS` con los ID comprobados, separados por comas. Reiniciad el servicio y verificad el acceso de cada titular y el rechazo de una cuenta normal. No reservéis permisos para números de cuenta futuros.
- Revisad `/salud`, `/salud?estricto=1`, las alertas de correo, las copias y el listado de preparación en `/admin`. El diseño actual usa un servidor Node con SQLite y disco persistente. Para abrir a gran escala probad antes la carga y los tiempos de respuesta con el inventario real.
- Antes de operar en cada país, verificad con asesoría la fiscalidad de comisiones y suscripciones, la identificación de vendedores profesionales, la información precontractual, protección al consumidor, desistimiento, información sobre importación y aduanas, protección de datos, licencias y obligaciones de información de plataformas. El cargo directo evita custodiar el importe de los artículos en la web. Las obligaciones legales y contractuales del operador dependen de la jurisdicción y del contrato con el proveedor.
