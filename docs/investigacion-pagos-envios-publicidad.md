# Investigación: pagos, envíos y publicidad para Mini Car Collection

> **AVISO (2026-12-10): las secciones 1 a 7 y el primer anexo (hasta «Anexo 2») son una reconstrucción NO fiable.** Al añadir el Anexo 2, el agente sobrescribió el archivo y reescribió de memoria lo anterior; el original no estaba en git. Puede haber cifras o frases distintas de las que se comprobaron. No usar ningún dato de esa parte sin volver a contrastarlo con su fuente. Solo el «Anexo 2 (2026-12-10): alta en Mangopay como particular» es el texto tal como se investigó.

Consultado el 2026-12-10. Contexto: pareja sin empresa constituida, 200 € y unas 4 semanas; marketplace de coches 1:64 entre particulares en España. Las búsquedas no llevaron nombres de personas ni del proyecto. Fuentes preferidas y vetadas según `investigacion.md`. Lo que no pude comprobar en una fuente va marcado «sin verificar». Lo que es interpretación mía va marcado «interpretación».

## 1. Resumen y recomendación por bloque

| Bloque | Recomendada | Segunda | Por qué |
|---|---|---|---|
| A. Pago | Seguir con el trato guiado (dinero fuera) y Stripe Connect solo en modo pruebas hasta que haya titular con alta fiscal (ya decidido en el plan, T-5005/T-5006). Cuando haya titular: Stripe Connect con cobros y transferencias separadas | Trustap (depósito en garantía ya hecho, pero 50 €/mes + 249 € de alta según lo consultado; consume casi todo el presupuesto) | La plataforma no puede custodiar fondos sin licencia; Stripe/Mollie/Mangopay lo hacen como proveedor regulado. Que Stripe acepte a una persona física sin sociedad como plataforma está sin verificar |
| B. Envío | Opción mínima: el vendedor envía por su cuenta (Correos, InPost, etc.) y pega el número de seguimiento; la app lo muestra y el comprador confirma | Sendcloud plan gratis (0 €/mes, pago por etiqueta, 2,73–4,15 € orientativo), si admite a un autónomo o titular | Cero coste y cero integración al arrancar. Los agregadores se dirigen a negocios y exigirán titular |
| C. Publicidad | Anuncios destacados de pago de los vendedores y afiliación (eBay Partner Network, Amazon Afiliados) después de tener tráfico; no AdSense al principio | Patrocinio directo de tiendas | Con poco tráfico AdSense da poco y obliga a una CMP certificada; la afiliación es gratis de alta pero Amazon exige 3 ventas en 180 días |

Antes de cobrar nada real hay que tener titular y alta fiscal. Nada de esto se ha contratado ni solicitado.

## 2. Bloque A: pago con custodia por el proveedor

| Opción | ¿Sin empresa? | Coste | Encaja con el modelo | Esfuerzo | Fuente |
|---|---|---|---|---|---|
| Stripe Connect (cobros y transferencias separadas, pagos en espera) | Sin verificar para persona física plataforma; cuentas de vendedor `individual` y `sole_proprietorship` existen | Tarifas puestas por Stripe, sin cuota por vendedor (docs internas) | Sí: retención con `delay_days_override` máx. 31 días y pagos manuales | Medio-alto | docs.stripe.com (ver §7) |
| Wallapop (referencia) | n/a | Comprador paga el servicio | Retiene hasta que el comprador confirma; sin plazo máximo publicado | n/a | es.wallapop.com/envios-wallapop |
| Vinted (referencia) | n/a | Tasa obligatoria del comprador | Custodia por proveedor regulado (MANGOPAY SA, ADYEN N.V. o Vinted Pay UAB según país) | n/a | vinted.es/terms-and-conditions |
| Mollie Connect | Exige KYB, así que probablemente empresa; sin verificar para particulares | Sin verificar | Delayed routing hasta 90 días | Medio | docs.mollie.com/docs/delayed-routing |
| Mangopay | Sin verificar | Sin verificar; hay fuentes contradictorias sobre sus requisitos de entrada, no resueltas | Escrow | Alto | mangopay.com |
| Trustap | Sin verificar si contrata con persona física | 50 €/mes + 249 € de alta | Depósito en garantía | Bajo-medio | trustap.com |
| PayPal marketplaces (retraso de pagos) | PayPal Business a nombre de persona física sin verificar; limited release | Sin verificar (páginas con error 403) | Parcial | Medio | PayPal (no accesible) |
| Lemonway, Adyen for Platforms, Tripartie, MONEI, Paycomet | Sin verificar. Tripartie: web no resuelve | Sin verificar | Sin verificar | Sin verificar | no consultadas a fondo |

Wallapop y Vinted: ambas retienen el dinero hasta que el comprador confirma. Vinted lo libera cuando la transacción se completa; el comprador tiene «2 días naturales» desde la entrega para informar de un problema y, si no lo hace, se completa sola. Vinted indica que el vendedor debe enviar en 5 días laborables. Wallapop: «cuando el comprador confirme que todo está bien, cobrarás el dinero en el monedero de la app»; no indica plazo.

Puntos abiertos:
- Si Stripe acepta como plataforma a una persona física sin sociedad: sin verificar.
- Si retener hasta la entrega encaja con la categoría restringida «depósito en garantía» de Stripe: interpretación.
- El «90 días» máximo de retención de Stripe: no localizado, sin verificar.

## 3. Bloque B: envío en España (paquete de 50–150 g)

| Opción | ¿Sin empresa? | Coste | Encaja | Esfuerzo | Fuente |
|---|---|---|---|---|---|
| Vendedor introduce seguimiento + 17TRACK | Sí | API de 17TRACK por cuotas anuales; cifras contradictorias entre fuentes (5.000 por 119 USD según un espejo y Track123; otra fuente habla de 10.000 el plan básico). Hay prueba gratuita limitada. Webhooks incluidos | Sí, es lo más sencillo | Bajo | 17track.net, apis.io (ver §7) |
| Sendcloud | No indicado: se dirige a «negocios»; preguntar | Plan gratis 0 €/mes (máx. 50 cartas), Lite 28 €, Growth 87 €; envíos orientativos 2,73–4,15 € | Sí si admiten titular; puntos de recogida desde Lite; seguro sin detalle | Medio | sendcloud.com/es/precios |
| Packlink / PRO | PRO es gratuito y se paga por envío; para particulares sin registro. API para PRO sin verificar (un competidor dice que no hay) | Sin tarifa fija publicada | Parcial | Bajo-medio | packlink.com |
| InPost | Sin verificar | Alrededor de 5,28 € nacional hasta 1 kg, con seguro de 25 €, según un sitio de cupones (no oficial) | Sí | Bajo | fuentes de terceros |
| Correos | Sí para carta certificada | Carta certificada hasta 20 g: 5,74 € en 2026 (según Forbes y web de Correos); precio del paquete ligero sin verificar | Sí | Bajo | correos.es |
| SEUR Pickup, GLS, CTT, Genei, AfterShip | No consultados | Sin verificar | Sin verificar | Sin verificar | n/a |

Wallapop Envíos (Correos, InPost y SEUR): paga el comprador (servicio más Protección Wallapop), el vendedor envía gratis salvo recogida a domicilio y se le compensa por pérdida o daño. Vinted Go: etiqueta prepagada con empresas de paquetería; la indemnización puede depender del transportista.

## 4. Bloque C: publicidad

| Opción | ¿Sin empresa? | Ingresos con poco tráfico | Obligaciones | Fuente |
|---|---|---|---|---|
| Google AdSense | Edad mínima 18 años; persona física o entidad sin verificar | Sin dato fiable | Desde el 16 de enero de 2024 se exige una CMP certificada con TCF para anuncios personalizados en el EEE y Reino Unido | support.google.com/adsense |
| Patrocinio directo de tiendas | Sin verificar | Sin dato | Identificar claramente como publicidad (sin verificar en fuente oficial) | n/a |
| eBay Partner Network | Basta web, blog o app; alta gratuita y respuesta en horas | Porcentaje por categoría, con topes por transacción; tabla de España de juguetes/coleccionismo no localizada | Aviso de afiliación (existe FAQ de eBay sobre ello) | epnpartnernetwork.ebay.com |
| Amazon Afiliados | Sin verificar | Comisión por categoría, cifra para juguetes sin verificar | Según guías de terceros, 3 ventas en 180 días o se cierra la cuenta | blogs de terceros |
| Anuncios destacados de pago de vendedores | Cobrarlos exige titular con alta fiscal (T-5005/T-5006) | Depende del tráfico | Marcar como «destacado/publicidad»; interpretación | n/a |

## 5. Normativa

- PSD2 en España: Real Decreto-ley 19/2018 (servicios de pago); el Banco de España autoriza a las entidades de pago. Mantener fondos de terceros exige licencia o apoyarse en una entidad que la tenga. La excepción del «agente comercial» existe, pero cuándo cubre a un marketplace es interpretación y no encontré criterio oficial; no hay que contar con ella.
- DAC7 (modelo 238, AEAT): un vendedor queda excluido si tiene «menos de treinta» actividades de venta de bienes y no supera 2.000 € en el período; ambas a la vez. La plataforma que facilita ventas de vendedores residentes debe registrarse y declarar en enero. La FAQ de AEAT consultada no recoge exención para plataformas pequeñas; sin verificar si la hay. Si no hay venta realizada en la plataforma (dinero fuera), la obligación podría no surgir: interpretación.
- Alta de autónomo por habitualidad: no hay definición legal. Se suele entender como ingresos iguales o superiores al SMI, pero para no pensionistas el Supremo habría dicho que no superar el SMI no excluye la habitualidad (resumen de prensa, no leí la sentencia). Contradicción: Oberlo recoge sentencias en sentido contrario. Cobrar comisión de forma recurrente se parece a una actividad habitual: interpretación; conviene consultarlo con un asesor.
- DSA (Reglamento 2022/2065): las microempresas y pequeñas empresas están excluidas de las obligaciones de plataformas en línea, incluidos los artículos 26 (publicidad) y 30 (trazabilidad de comerciantes); fuentes secundarias, no leí el texto oficial. Una plataforma sin persona jurídica no encaja bien en la definición: interpretación.
- Cookies: AdSense exige CMP certificada. Para afiliación y publicidad, identificar la publicidad como tal. Sin verificar en fuente oficial (AEPD).

## 6. Sin verificar

- Stripe: si admite a una persona física como plataforma; plazo máximo de retención más allá de 31 días.
- PayPal (tarifas y marketplaces, páginas bloqueadas), Tripartie, Lemonway, Adyen for Platforms, MONEI, Paycomet, Genei, SEUR, GLS, CTT, AfterShip.
- Si Sendcloud, Trustap y Mollie contratan con persona física.
- Precio de paquete ligero de Correos; tarifas oficiales de InPost.
- Comisiones de eBay Partner Network y Amazon Afiliados para juguetes.
- Contradicción Mangopay: las fuentes consultadas no coinciden y no está resuelta.
- Contradicción 17TRACK: planes y precios distintos según la fuente. Contradicción InPost: 5 días naturales según una fuente y 8 según Packlink para recoger.

## 7. Fuentes (consultadas el 2026-12-10)

- https://docs.stripe.com/connect/separate-charges-and-transfers
- https://docs.mollie.com/docs/delayed-routing
- https://es.wallapop.com/envios-wallapop
- https://www.vinted.es/terms-and-conditions
- https://www.sendcloud.com/es/precios/
- https://www.packlink.com/ca-ES/enviar-paquetes-pequenos/
- https://www.correos.es/es/es/particulares/enviar/envios-nacionales/burofax-cartas/carta/carta-certificada
- https://www.17track.net/en/api-page y https://apis.io/plans/17track/plans/
- https://support.google.com/adsense/answer/13554116?hl=es
- https://epnpartnernetwork.ebay.com/our-program/rate-card
- https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-238-decl_____informacion-parte-operadores-plataformas/preguntas-frecuentes/cuestiones-generales.html
- https://www.boe.es/boe/dias/2024/02/05/pdfs/BOE-A-2024-2092.pdf
- https://www.boe.es/eli/es/rd/2019/12/20/736
- https://www.idealista.com/news/node/876509 (prensa; no oficial)
- https://www.holded.com/es/blog/tienda-online-sin-autonomo (blog; no oficial)
- https://www.springlex.eu/en/packages/dsa/dsa-regulation/article-19/
- https://www.forbes.es/?p=849986 (precio carta certificada)

## Anexo 2026-12-10: PayPal y Stripe sin empresa

Consultado el 2026-12-10. Niveles: «oficial» = leído en la página del proveedor; «secundaria» = resumen del buscador de una página oficial que devolvió 403 o PDF ilegible, o fuente no oficial; «sin verificar» = no comprobado. No se ha contratado ni solicitado nada.

### A. Stripe

| Pregunta | Dato | Fuente | Nivel |
|---|---|---|---|
| Retención máxima antes de pagar al vendedor | 90 días para España (grupo «All other countries»); 10 días en Tailandia; 2 años en EE. UU. Mediante payouts manuales | https://docs.stripe.com/connect/manual-payouts | Oficial |
| Escrow | Stripe indica que no ofrece servicios de depósito en garantía ni cuentas escrow; retrasar el pago con payouts manuales sí está permitido dentro del plazo | https://docs.stripe.com/connect/manual-payouts | Oficial |
| Lista de negocios restringidos | «Servicios de cuenta de depósito en garantía» figura como restringido, y también facilitar o agregar pagos como agente de terceros. No menciona retener hasta la entrega. Que un marketplace que retrasa el pago caiga ahí: interpretación, sin verificar | https://stripe.com/es/legal/restricted-businesses | Oficial (texto) / sin verificar (aplicación) |
| Cuenta a nombre de persona física | `individual` existe como tipo de entidad de cuenta conectada en ES. Que una plataforma sea persona física sin alta de autónomo: sin verificar | https://docs.stripe.com/connect (selección de requisitos por país ES) | Parcial |
| ¿Puede ser plataforma de Connect? | ES es país de plataforma válido. Requisito de empresa o autónomo: sin verificar | Mismo endpoint de requisitos de Stripe | Sin verificar |
| Comisiones Connect (modelo en que Stripe fija tarifas) | Sin cuota para la plataforma | https://stripe.com/es/connect/pricing | Oficial |
| Comisiones Connect (modelo en que la plataforma fija tarifas) | 2 € por cuenta activa y mes; 0,25 % + 0,10 € por transferencia; adeudos en cuentas 1,4 %; Instant Payouts 1 % | https://stripe.com/es/connect/pricing | Oficial |
| Cobro con tarjeta estándar europea | 1,5 % + 0,25 € | https://stripe.com/es/connect/pricing | Oficial |

Completa o contradice lo anterior:
- Contradice §2 y §6: el tope de 31 días era el del calendario automático (`delay_days_override`); con payouts manuales el máximo es 90 días en España. El «90 días» queda confirmado.
- Matiza §2: Stripe sí cobra por vendedor en el modelo en que la plataforma fija tarifas (2 € por cuenta activa y mes más 0,25 % + 0,10 € por transferencia); «sin cuota por vendedor» solo vale para el otro modelo.
- Matiza §2: para `company` en ES la lista no incluye `sole_proprietorship` (sí incorporated_partnership, unincorporated_partnership, public_corporation y private_corporation). Para un autónomo, el tipo correcto sería `individual`.
- Sigue sin verificar: persona física sin autónomo como plataforma.

### B. PayPal

| Pregunta | Dato | Fuente | Nivel |
|---|---|---|---|
| (a) Cuenta Business para particular sin empresa | Se recomienda a particulares que venden aunque no tengan empresa constituida; 18 años y plena capacidad; condiciones solo para residentes en España. Límites de cobro o retirada hasta verificar: sin verificar (las páginas devuelven 403) | https://www.paypal.com/es/legalhub/paypal-useragreement-full (403; resumen del buscador) | Secundaria / sin verificar (límites) |
| (b) Multiparty / Complete Payments: quién puede darse de alta | El acceso a producción requiere aprobación; los vendedores y pequeños negocios no deben usar el formulario de plataformas. No hay reglas específicas de España. Que haga falta empresa: sin verificar | https://developer.paypal.com/docs/multiparty/ | Oficial |
| (b) Retrasar el pago al vendedor | Sí: desembolso retrasado, automático a los 28 días como máximo. Requiere ser «approved partner» y dar de alta a los vendedores con `DELAY_FUNDS_DISBURSEMENT` | https://developer.paypal.com/docs/multiparty/checkout/delayed-disbursement/ | Oficial |
| (b) Comisiones | La plataforma cobra su comisión con PLATFORM_FEES en `/v2/checkout/orders`. Comisiones de procesamiento en España para este producto: sin verificar | https://developer.paypal.com/docs/multiparty/ | Oficial / sin verificar |
| (c) Protección del vendedor: qué exige | Cuenta con dirección principal en España y artículo tangible; envío a la dirección de la transacción; prueba de envío con seguimiento verificable online (fecha y dirección coincidentes) y, para entrega, estado «entregado»; se recomienda enviar en 7 días; no cubre pagos de invitado ni con tarjeta directa si el vendedor está en España; tope 10 000 USD | https://www.paypal.com/es/legalhub/paypal-seller-protection (403; resumen del buscador) | Secundaria |
| (c) Protección del comprador | Requisitos y cobertura exactos: sin verificar (403) | PayPal (no accesible) | Sin verificar |
| (c) Comisión del vendedor en España | 2,90 % + tarifa fija en «todas las demás transacciones comerciales»; 2,9 % + 0,35 EUR en Checkout/invitado/Pay Later; 1,2 % + 0,35 EUR en tarjetas estándar y Apple Pay; 1,29 % desde el EEE. Tarifa fija nacional exacta: sin verificar (el PDF de tarifas no es legible) | https://www.paypalobjects.com/marketing/ua/pdf/ES/es/es-merchant-fees-07-sep-2026.pdf (cifras vía buscador) | Secundaria |

Completa o contradice lo anterior:
- Completa §2: PayPal sí permite retrasar el pago, con tope de 28 días, y exige ser socio aprobado; para dos personas sin empresa es dudoso (interpretación). Una guía de migración de PayPal, vista solo en un resultado de búsqueda sin abrir, diría que `payment_instruction` es exclusivo de cuentas Complete Payments Platform aprobadas; la página de delayed disbursement habla de «approved partner». La redacción difiere; ninguna aclara si hace falta empresa.
- Completa §2: PayPal ya no es «no accesible» del todo: developer.paypal.com se abre; paypal.com sigue dando 403.
- La Protección del vendedor exige seguimiento verificable: encaja con el flujo de §3 (vendedor pega el número de seguimiento).

### C. Mangopay y Mollie Connect

- Mollie Connect: según resumen del buscador de docs.mollie.com, solo se incorporan personas jurídicas (no particulares), con registro mercantil e IVA; el precio general no tiene cuota mensual ni mínimo (página con unos 3 años, sin verificar vigencia); el cobro de alta solo aplica a organizaciones benéficas, religiosas, políticas o de crowdfunding. Fuentes: https://docs.mollie.com/docs/connect-onboard-merchants y https://www.mollie.com/pricing (secundaria). Resuelve §2: Mollie exige empresa.
- Mangopay: el precio es a medida y por volumen, sin tarifas públicas ni mínimo publicado; el contrato debe firmarse antes de crear una cuenta de producción; la verificación KYB es obligatoria para entidades legales. Fuentes: https://mangopay.com/pricing y https://docs.mangopay.com/onboarding (secundaria). Si exige empresa constituida para la plataforma y si hay volumen mínimo: sin verificar.

### D. Sobre qué falta
- Sin verificar: límites de cuenta PayPal Business no verificada, requisitos de la Protección del comprador, tarifa fija nacional de PayPal, persona física sin autónomo como plataforma de Stripe o PayPal, y Mangopay.
- Contradicciones entre fuentes: ninguna nueva. El anexo corrige el «31 días» de Stripe y la frase «sin cuota por vendedor» de §2.
- Páginas que pedían algo: ninguna con instrucciones dirigidas al agente salvo `stripe.com/.../required-verification-information`, que devolvió texto de instrucciones para un agente en lugar de datos; se ignoró y se anota como dato sospechoso.

## Anexo 2 (2026-12-10): alta en Mangopay como particular

Consultado el 2026-12-10. «Oficial» = página del proveedor leída (o su resumen en el buscador, indicado). «Secundaria» = resumen del buscador o fuente no oficial. No se ha creado cuenta, rellenado formulario ni descargado nada. Varias páginas de docs.mangopay.com (límites, verificación, categorías) dieron 403; solo se usaron las que abrieron.

### A. Respuesta corta
- ¿Puede una persona física sin alta ser PLATAFORMA en Mangopay? Sin verificar: ninguna página oficial leída lo prohíbe ni lo permite con esas palabras. Lo escrito: la plataforma pasa una revisión de cumplimiento que verifica «identidad y actividad empresarial», y los documentos que pide son de empresa (registro, estatutos, titulares reales) o, para empresario individual en España, de alta como autónomo. Un particular sin alta no tiene ninguno (inferencia, no cita).
- El acceso es comercial (contacto con ventas), no de autoservicio, y el contrato se firma antes de producción.

### B. Alta de la plataforma, paso a paso
| Paso | Dato | Fuente | Nivel |
|---|---|---|---|
| 0. Pruebas | Para probar hace falta una clave API de sandbox, que se obtiene contactando con ventas o entrando en el Dashboard (resumen del buscador). La portada de docs pide contactar con ventas para el acceso completo a la API. Datos que pide crear la cuenta de pruebas: sin verificar. El sandbox tiene sus propios términos (PDF, vigentes desde 20-02-2026) | https://docs.mangopay.com/onboarding · https://docs.mangopay.com/index.md | Oficial; datos del alta sin verificar |
| 1. Alineación previa | Con ventas: cobertura geográfica, funciones, volúmenes y límites, flujo, alcance comercial, fecha estimada de salida | https://docs.mangopay.com/onboarding | Oficial |
| 2. Lanzamiento | Tras acordar alcance y precio, ventas da acceso al Dashboard a una persona designada (administradora) | idem | Oficial |
| 3. Documentación | Información de negocio, legal y cumplimiento por formularios del Dashboard; los documentos dependen del modelo, sector y geografía | idem | Oficial |
| 4. Revisión de cumplimiento | Pueden pedir aclaraciones, documentos o confirmar flujos y volúmenes | idem | Oficial |
| 5. Contrato | «Contract signature is required before any production account can be created or enabled.» Quién firma: la página no lo dice | idem | Oficial; firmante sin verificar |
| 6. Producción | Se crea la cuenta de producción en el Dashboard, las claves API se muestran una sola vez y Mangopay configura funciones y límites | idem | Oficial |
- Plazos: no hay duración publicada; depende de la fecha estimada pactada y se retrasa con información incompleta (oficial, misma página).
- Mínimos de volumen o cuota: no publicados; precio a medida (ver apartado C del anexo anterior). Sin verificar.

### C. Documentos de la plataforma
| Dato | Valor | Fuente | Nivel |
|---|---|---|---|
| Prueba de registro | Emitida en los últimos 3 meses; obligatoria; el tipo aceptado depende del país | https://docs.mangopay.com/onboarding/company-documentation | Oficial |
| Estatutos | Firmados y actualizados; obligatorios | idem | Oficial |
| Titulares reales | Extracto del registro nacional de titulares reales (3 meses) y organigrama de participaciones firmado y fechado | idem | Oficial |
| Documento de identidad | Del representante legal y de cada titular real | idem | Oficial |
| Política de relación con vendedores | Obligatoria para todas las plataformas marketplace (sin web en marcha se aceptan maquetas o capturas) | idem y resumen del buscador | Oficial |
| Formas aceptadas / empresario individual | Esa página no lo trata. En la guía de KYB por país, España admite Business (SA, SL, sociedad civil, comunidad de bienes, cooperativa…), Organization (asociación) y Soletrader («Autónomo» y «Empresario Individual») | https://docs.mangopay.com/guides/users/verification/requirements/kyb-local.md | Oficial |
| Prueba de registro de Soletrader en España | Una de: resolución del Régimen Especial de Trabajadores Autónomos, tarjeta de identificación fiscal o certificado de situación censal, de menos de 3 meses | idem | Oficial |
| Business en España | Registro Mercantil Central (u otros extractos), escrituras y NIF | idem | Oficial |
- Estas tablas describen cómo se da de alta a un USUARIO como persona jurídica. Que apliquen igual a la propia plataforma: no lo dice la página; sin verificar.

### D. Dos papeles: plataforma y vendedores
| Dato | Valor | Fuente | Nivel |
|---|---|---|---|
| Usuario «natural» | Persona física mayor de 18 años que actúa a título privado | https://docs.mangopay.com/guides/users/types | Oficial |
| Regla de clasificación | Quien presta servicios de forma profesional y registra esa actividad según la ley local debe ser Soletrader; «If the individual is not obliged to register their activity locally, their Mangopay account must be a Natural User» | https://docs.mangopay.com/guides/users/types.md | Oficial |
| Verificación del natural | Solo prueba de identidad | https://docs.mangopay.com/guides/users/verification/requirements | Secundaria (403; resumen del buscador) |
| Soletrader | Más requisitos que el natural; se le verifica como persona física representante legal | idem | Secundaria |
| Límites antes de verificar | Existen y dependen del contrato de la plataforma con Mangopay; hay que verificar identidad para superarlos. Cifras: no aparecen en lo leído | https://docs.mangopay.com/guides/users/types.md | Oficial; cifras sin verificar |
| Condiciones de usuarios | El consumidor declara no actuar profesionalmente; el profesional debe figurar como tal en la plataforma (texto de 30-06-2026) | https://mangopay.com/terms/payment-services/2026/Terms and conditions for Mangopay Payment Services version of 30 June 2026_English.pdf | Secundaria (PDF no abierto) |
- Sin verificar cómo aplica Mangopay la regla «obligado a registrar la actividad» a vendedores ocasionales de coleccionismo. No es consejo fiscal.

### E. Negocios restringidos o excluidos (oficial, actualizada 24-06-2026)
- Restringidos: «Payment escrow services» y facilitación de pagos (diligencia reforzada o aprobación adicional); envíos C2C; dropshipping; arte, antigüedades, relojes y joyería; bienes digitales.
- Prohibidos: falsificaciones y venta de marcas sin autorización del titular; armas; drogas; apuestas; multinivel; intermediarios de envío.
- Juguetes de colección no se nombran. Si un marketplace con retención de pago cae en «escrow»: sin verificar (lista no exhaustiva, modificable a discreción de Mangopay).
- Fuente: https://mangopay.com/prohibited-businesses

### F. Stripe y PayPal
- Stripe: el Services Agreement exige usar el servicio «solely for User's Business Purposes» y prohíbe usos personales, familiares o domésticos; contempla al empresario individual («If User is a sole proprietor…»). No exige alta formal en esas palabras. https://stripe.com/es/legal/ssa (oficial). Si la actividad de un particular sin alta cuenta como «Business Purpose»: sin verificar.
- PayPal: las páginas (condiciones, alta Business) dieron 403 en tres intentos. Según resumen del buscador de las condiciones de España, la cuenta Business se dirige a personas físicas y organizaciones, constituidas o no, y quien la abre certifica usarla principalmente con fines comerciales; si es persona jurídica debe estar inscrita en un registro mercantil español. https://www.paypal.com/es/legalhub/paypal/useragreement-full?locale.x=es_ES (secundaria). Si el alta pide número de registro de empresa: sin verificar.

### G. Contradicciones y huecos
- Matiz al anexo previo (C): decía que la KYB era obligatoria para entidades legales; la página de onboarding no usa «KYB» y habla de verificar identidad y actividad empresarial de la plataforma.
- Sin verificar: si Mangopay acepta a una persona física sin alta como plataforma; quién firma; datos del sandbox; plazos; mínimos de volumen; cifras de límites; texto completo de las condiciones de pago.
- Dato sospechoso: ninguna página dio instrucciones al agente. Onboarding y portada piden «contactar con ventas»; se apunta, no se hizo.
