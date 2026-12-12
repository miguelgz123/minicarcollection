# Entrega · nombre en la barra y cabecera de la portada en arco (11 dic 2026)

Encargo del gestor con dos cambios que pide Miguel y una ampliación a mitad: hacer el boceto `boceto-arco.jpg`. Sin commit, sin borrar nada y sin tocar `.env*`. El servidor de desarrollo del 3210 no se ha parado ni reiniciado.

## 1. «Mini Car Collection» siempre en la barra de escritorio

**Qué se ve.** Entre el logo «///» y la casita sale siempre el nombre (viene de `SITE.name` por `c.site`, sin texto escrito a mano) en todos los anchos de escritorio. El escritorio empieza en **861 px**: a 860 justos ya se aplica la cabecera de móvil (`max-width: 860px`), como hasta ahora.

**Cómo se hace sitio** (`app/estilos/mercado.css`, solo CSS; `chrome.tsx` no ha hecho falta tocarlo porque ya pintaba `c.site`):
- Se quita la regla que ocultaba el nombre por debajo de 1200 px.
- De 861 a 1100 px: huecos más estrechos (barra 14 px, menú 14 px, iconos 2 px, botones de visitante más cortos) y el nombre a 15 px con `letter-spacing .03em`. Por encima de 1100 px sigue como estaba (17 px).
- El nombre nunca parte línea (`white-space: nowrap`).
- **Cambio de comportamiento que hay que conocer:** el buscador cerrado es la lupa. Hasta 1200 px, al abrirlo los iconos de la derecha se esconden mientras está abierto, igual que en el móvil, y vuelven con Esc o con un clic fuera. Antes no se movía nada al abrirlo, pero el campo no habría tenido sitio con el nombre puesto (a 861 px solo quedaban unos 24 px). Por encima de 1200 px no cambia nada.

**Móvil (<861 px).** El nombre cabe junto a la lupa, tendencias y «Vender» **desde unos 480 px**, a 15 px. Por debajo de 480 px, que es casi cualquier móvil (390 px, por ejemplo), y con el buscador abierto se queda solo el logo, porque si no se montaba sobre la lupa (medido: a 390 px el nombre pisaba la lupa).

**Medidas** (`medir-barra.mjs` sobre el servidor de desarrollo; rectángulos en px, sin desbordar y sin solapes en todos):

| Ancho | Nombre | Casita | Lupa / buscador | Iconos derecha |
|---|---|---|---|---|
| 861 | 41–184 (15 px) | 198–238 | 413–477 | 491–832 |
| 1024 | 41–184 | 198–238 | 413–640 | 654–995 |
| 1280 | 54–238 (17 px) | 268–308 | 524–784 | 814–1237 |
| 1440 | 54–238 | 268–308 | 524–944 | 974–1397 |
| 600 (móvil) | 37–180 | (oculta) | 355–395 | 403–573 |
| 390 (móvil) | oculto | (oculta) | 160–200 | 208–378 |

Buscador abierto: a 861 y a 1100 px el campo mide 340 px y los iconos se esconden; a 1201 y a 1280 px mide 214–215 px y los iconos siguen ahí. En los cuatro casos, después de Esc los iconos vuelven y nada desborda. Con la sesión iniciada (cuenta de ejemplo `sth_hunter` de la base local de desarrollo) los iconos de la derecha ocupan menos que con «Entrar / Crear cuenta»: a 861 px van de 582 a 832 y el buscador de 413 a 568. A 1024, 1280 y 1440 px tampoco desborda ni se solapa nada. Capturas: `capturas/barra-861-sesion.jpg`, `capturas/barra-861.jpg`, `barra-861-busca.jpg`, `barra-1024.jpg`, `barra-1280.jpg`, `barra-1440.jpg`, `barra-600.jpg`.

## 2. Cabecera de la portada según el boceto del arco

Antes, la cabecera de la portada (`/`) tenía el titular, la frase y los botones a la izquierda y el carrusel de tres blísteres con flechas a la derecha. Ahora sigue el boceto, de arriba abajo:

1. **Arco con tres cartones en abanico.** El del centro va recto y delante. Los de los lados van inclinados hacia fuera, un poco más abajo y más oscuros. Todos giran alrededor del mismo punto, muy por debajo del arco, así que al cambiar de modelo el abanico gira como una rueda (.9 s). Cada cartón lleva arriba el logo «/// MINICAR» y «1:64», en medio de 2 a 4 datos del modelo y abajo el coche en su burbuja de plástico en 3D, que se mece suavemente. Debajo de cada cartón va una línea corta: el nombre y, debajo, año · marca.
   - Clic en uno de los lados: gira y pasa al centro. Clic en el del centro: abre su ficha. Ya no hay flechas.
   - Los de detrás son botones con nombre («Ver '21 Pagani Huayra R»). Intro o Espacio los giran, el foco pasa al enlace del nuevo modelo del centro y se anuncia su nombre (`aria-live`).
   - Gira solo cada 5 s hasta que alguien lo toca. Se para con el ratón encima, con el foco dentro, fuera de la pantalla o con la pestaña oculta. En el móvil también se desliza con el dedo.
   - Si el sistema pide menos movimiento, no gira solo, no hay animación de giro y el coche no se mece.
2. **Titular a todo lo ancho:** «LA COLECCIÓN & EL MERCADO DE LOS COCHES A ESCALA», en versalitas (`text-transform`, el texto se guarda en minúsculas para traducirlo bien) y con la fuente **Cormorant Garamond** (Google Fonts, licencia SIL Open Font License), pesos 500 y 600. La carga `next/font/google` y Next la sirve desde la propia web: en el CSS compilado sale `src:url(../media/….woff2)` y la portada no pide nada a `fonts.googleapis`/`gstatic`. En inglés: «The collection & the marketplace of scale model cars».
3. **Abajo a la izquierda, lista con viñetas** y cifras reales de la base, como antes: «134 a la venta ahora, de coleccionista a coleccionista» (si no hubiera ninguna: «Compra y vende de coleccionista a coleccionista»), «81.286 coches en el catálogo». He añadido una tercera línea, «Tu colección ordenada en un garaje digital», porque el boceto pide una lista y esa es una función real de la web (sale de `SITE.description`). Si no se quiere, se quita sin más.
4. **Abajo a la derecha, dos botones con borde:** «Mercado de valores» con el icono `IcoTrend` → `/tendencias` y «Comprar / Vender» → `/mercado`, este último en rojo. Una línea fina cierra la cabecera.
5. **Quitado de la cabecera:** «Busca por marca» con sus enlaces, los botones «Comprar» y «Vender», el titular «El mercado de los coches a escala» y la frase larga.

**Móvil (390 px):** el cartón del centro entero y los de los lados asomando por los bordes (abanico más pequeño y más abierto, 184 px y 28°), el titular en tres líneas, la lista debajo y los dos botones en fila a todo lo ancho.

**Día y noche:** todo usa los colores del tema (`--bg`, `--text`, `--muted`, `--line-2`). El relleno del arco tiene un tono claro de día y uno oscuro de noche. Capturas reducidas en `capturas/portada-{390,1024,1280,1440}-{dia,noche}.jpg`.

### Datos de los cartones (nada de mercado ni inventado)
Salen de la ficha de cada coche en la base (`curiosidades()` en `components/estilos/Mercado.tsx`): los 4 primeros que existan de **Serie (nº)**, **Color**, **Ruedas** y **Fabricado en**, con **Base**, **Cristales**, **Interior** y **Toy #** de reserva. El país se traduce con `COUNTRIES` (Thailand → Tailandia). He dejado fuera la decoración (`tampo`) y las notas porque son textos largos en inglés de la wiki y no caben en un cartón. Tampoco hay potencia ni velocidad del coche real.
- Ferrari F50 (2025): Car Culture: Timeless Icons (1/5) · Rosso Barchetta · Gray RRE · Tailandia
- '21 Pagani Huayra R (2024): RLC Exclusive · Spectraflame indigo blue · Blue chrome rim, BRR10SPM · China
- Lamborghini Huracán LP 610-4 (2021): Car Culture: Exotic Envy (5/5) · Verde Ithaca · RR5SPM · Tailandia

En el móvil, un valor que no cabe en una línea se corta con «…» (por ejemplo, la serie del F50).

### Archivos tocados
- `app/estilos/mercado.css`: la barra (punto 1); el bloque de la cabecera de la portada y del abanico, cambiado en su sitio; el bloque móvil de la portada; la regla de menos movimiento.
- `components/estilos/Trio.tsx`: reescrito en su sitio. Sigue siendo una pieza suelta y reutilizable: `Trio({ items, label })` con `TrioItem = { id, href, img, name, sub, tone, specs }`. Ya no lleva precio, nota ni número de ofertas.
- `components/estilos/Mercado.tsx`: la nueva cabecera en `HomeMercado` y `curiosidades()`.
- `components/estilos/fonts.ts`: Cormorant Garamond como `--f-titular` en el tema ferrari.
- `lib/i18n/en/home.ts`: 7 frases nuevas (titular, lista, «Comprar / Vender», «carrusel»).
- Scripts de comprobación en esta carpeta: `cdp.mjs`, `medir-barra.mjs`, `prueba-portada.mjs`, `capturar.mjs`, `capturar-barra.mjs`.

### Lo que queda sin uso (no se ha borrado de los archivos de traducción)
- En `lib/i18n/en/`, 6 frases que ya no usa nadie: «Busca por marca», «El mercado de los coches a escala», las dos frases largas de antes, «Desde {price}» y «Nadie lo vende aún. ¿Lo tienes?». No molestan: i18n-check solo mira que lo usado esté traducido.
- `d.brands` ya no se usa en esta cabecera, pero sí en el menú (`chrome.tsx`) y en las otras portadas de `homes.tsx` y `temas-b.tsx`: se queda.
- Las reglas CSS de la cabecera vieja (`.mk-hero-txt`, `.mk-btns`, `.mk-hot`, `.trio-info`, `.bl-name`, `.bl-foot`) no las usaba ninguna otra página. Se han cambiado en su sitio por las nuevas y git guarda la versión anterior.

## Comprobaciones (resultados reales)
- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: 1490 frases traducidas, 0 sin traducir.
- `npx next build`: correcta («Compiled successfully»).
- `npm test` (contra la build): **133 de 133 pasan**, 0 fallan. No ha hecho falta cambiar ninguna prueba: ninguna miraba las flechas, el precio de la cabecera, «Busca por marca» ni el titular viejo. Lo comprobé con grep en `pruebas/auto/` y la prueba de la portada mira otras secciones («Así funciona», «Te pueden gustar»…).
- `node trabajo/portada/prueba-portada.mjs` (Chrome sin ventana contra el servidor de desarrollo): **23 de 23 OK**:
  - sin desbordar a 390, 1024, 1280 y 1440 px;
  - tres modelos y uno delante; el del frente enlaza a `/coche/…`; los de detrás son botones «Ver …»;
  - sin flechas, sin precios, sin «Desde» y sin «Busca por marca»;
  - titular en versalitas con Cormorant;
  - botones a `/tendencias` (con icono) y a `/mercado`; lista con cifras; 2–4 datos por cartón;
  - el clic en uno de detrás lo trae al frente; Intro lo trae y el foco pasa a su enlace, y se anuncia; Espacio también funciona; el clic en el del frente abre su ficha;
  - con menos movimiento, la transición dura 0 s; sin esa preferencia, sí hay animación.
- `medir-barra.mjs` y la prueba del buscador abierto: la tabla de arriba.
- Capturas revisadas a ojo: 390, 1024, 1280 y 1440, de día y de noche.
- Autorrevisión con los 7 puntos: es lo pedido, funciona, los datos son reales, el estado queda anotado en actividad, el formato es el del proyecto, no hay copias `antes-*` y no sale nada fuera.

## Fuentes
Ninguna externa. Los datos de los cartones y las cifras salen de `data/app.db` (consultada el 2026-12-11). La licencia de Cormorant Garamond (SIL OFL) es la que publica Google Fonts para esa familia; no la he vuelto a consultar en la web.

## Sin verificar
- La prueba de clics y teclado no se ha pasado contra la build con `next start`, porque esa build se niega a arrancar sin la configuración de producción (SITE_URL, SMTP, datos legales…). La build sí la cubre `npm test`, y la prueba se ha pasado en el servidor de desarrollo.
- Safari y Firefox; lectores de pantalla reales (solo se han comprobado roles, nombres, foco y `aria-live`).
- La animación del giro solo se ha visto por su resultado y en capturas fijas, no en vídeo.
- La traducción de la cabecera al inglés no se ha visto en pantalla: solo se ha comprobado que las claves existen.

---

# Entrega · portada sin el semicírculo y franja de marcas de coche (11 dic 2026, tarde)

Encargo del gestor con dos cambios de Miguel en la portada (`/`). Sin commit, sin quitar archivos y sin tocar `.env*`. El servidor de desarrollo del 3210 no se ha parado.

## 1. Fuera el semicírculo gris (el «abanico» de fondo)

- Quitado el `<span className="trio-arc">` de `components/estilos/Trio.tsx` y sus tres reglas de `app/estilos/mercado.css` (día, noche y móvil).
- Los cartones no cambian: siguen girando al hacer clic, el del centro abre la ficha y los de los lados mantienen la misma inclinación (22° en escritorio, 28° en móvil). Tampoco cambian el titular, la lista ni los dos botones.
- **Espaciado:** el escenario reservaba 66 px arriba (46 px en móvil) para que cupiera la curva del arco. Ahora reserva 8 px (6 px en móvil). Desde el borde de la cabecera hasta el cartón más alto quedan 38 px en escritorio y 26 px en móvil, y no queda ningún hueco vacío arriba.
- **Inclinación de los laterales (lo decide Miguel):** sin el arco, la inclinación ya no sigue ninguna curva dibujada. Aun así se lee como un abanico de cartas en la mano, y en las capturas no queda raro. No la he cambiado. Si se quiere, hay dos opciones: ponerlos rectos (`--ang: 0deg`) o bajar el ángulo (por ejemplo, 12°). Son dos variables de `.trio-stage` en `mercado.css`.
- `node trabajo/portada/prueba-portada.mjs` sigue en verde: **22 de 22 OK** (el script tiene ahora 22 comprobaciones; ninguna mira el semicírculo).

## 2. Franja de marcas de coche

**Dónde:** justo debajo de la tira «Últimas ventas» (su línea fina de abajo se mantiene) y antes del «Escaparate». La franja es `Brands()` en `components/estilos/Mercado.tsx`.

**Qué marcas:** salen todas las de la base, ordenadas de más a menos coches. Es la misma consulta que usa `d.brands`/`topBrands` (`kind = 'car' AND brand IS NOT NULL`), pero sin el límite de 8: `brandList()` de `lib/queries.ts`, ordenada en el componente. Hoy son **63**: Chevrolet (6.513), Ford, Nissan, Dodge, Toyota… hasta Yamaha.

**Cómo se ve:**
- En escritorio hay una sola fila que se desplaza en horizontal, con «Marcas» en rojo a la izquierda (como «Últimas ventas») y dos flechas redondas («Marcas anteriores» / «Más marcas») que avanzan el 80 % de lo que se ve. Cada flecha se oculta cuando se llega a su extremo. Las cajas miden 104×60 y el logo 38 px.
- En móvil se desplaza con el dedo, sin flechas ni rótulo. Las cajas miden 88×54 y el logo 32 px.
- Los logos están en gris (`--muted`) y toman el color de su marca al pasar el ratón o con el foco del teclado. Si ese color no llega a un contraste de 3:1 con el fondo, se usa el color del texto. Pasa de noche con los azules marinos y los negros (Ford, Volkswagen, Mazda, Jeep…) y lo calcula `logoMarca()`. Las marcas en texto pasan de gris al color del texto. Funciona de día y de noche.
- Cada enlace lleva a `/descubrir?marca=<Marca>` (con `encodeURIComponent`), tiene el nombre accesible «Ver coches de Ferrari» y el nombre de la marca como `title`. El SVG va con `aria-hidden`.
- Si el sistema pide menos movimiento, no hay transición de color y las flechas desplazan sin animación.

**Origen de los logos:** paquete npm `simple-icons` **16.40.0**, licencia del paquete CC0-1.0 (comprobada con `npm view` el 2026-12-11). Está añadido a `package.json` como `"simple-icons": "^16.40.0"`. El `package-lock.json` solo suma ese paquete (+20 líneas).
- Hizo falta `--legacy-peer-deps`: `npm install` normal fallaba por un conflicto que ya existía entre `three@0.187` y `@google/model-viewer`, que pide `three@^0.183`. Con `--dry-run` comprobé antes que solo se añadía `simple-icons` y nada más del árbol cambiaba.
- Los iconos se importan con nombre (`siFerrari`…) en `lib/logos-marcas.ts`, solo en el servidor, y se pintan como `<svg><path>` dentro de la página. El navegador no pide nada a terceros: en la portada solo hay peticiones a `localhost:3210` y a `static.wikia.nocookie.net`, que son las fotos del catálogo y ya estaban antes.
- **Aviso de simple-icons** (`node_modules/simple-icons/DISCLAIMER.md`): la licencia CC0 cubre el proyecto, pero «no significa que todos los iconos sean CC0». Los logos siguen siendo marcas de sus dueños y simple-icons pide que cada uno se asegure de tener permiso. Ninguno de los 37 iconos usados trae un campo `license` propio. Toyota, Cadillac, Audi y Acura traen un enlace a sus normas de marca (`guidelines`), que no he leído. Su uso aquí es nominativo (identificar el filtro), pero no es una revisión legal.

**Con logo (37):** Chevrolet, Ford, Nissan, Toyota, Volkswagen, Porsche, Honda, Ferrari, Lamborghini, BMW, Mazda, Jeep, Mitsubishi, Cadillac, Subaru, Audi, McLaren, Mini, Aston Martin, Volvo, Fiat, Renault, Bugatti, Suzuki, Rolls-Royce, Chrysler, Bentley, Tesla, Citroën, Maserati, Peugeot, Ducati, Koenigsegg, Hyundai, Acura, Kia y Yamaha (con el icono «Yamaha Motor Corporation», el fabricante de vehículos, no el de instrumentos).

**En texto, en la misma caja (26):** Dodge, Pontiac, Mercedes-Benz, Plymouth, Shelby, Land Rover, Jaguar, Datsun, GMC, Hummer, Peterbilt, Lotus, Kenworth, Mercury, Buick, Oldsmobile, Alfa Romeo, Lincoln, AMC, Willys, Lancia, Pagani, Lexus, Harley-Davidson, Studebaker y DeLorean. simple-icons no tiene ninguno de estos y no se ha dibujado ni inventado nada. Mercedes-Benz y Harley-Davidson van en dos líneas, cortadas por el guion, y no se sale ninguna.
- Para volver a sacar la lista (si cambian la base o el paquete): `node trabajo/portada/marcas-iconos.mjs data/app.db`. Una marca nueva en la base sin entrada en `LOGOS` sale en texto sin tocar nada.

**Nota de marcas en el pie:** ya había un aviso de marcas en el pie del tema (`LEGAL` en `components/estilos/chrome.tsx`: «…las demás marcas pertenecen a sus titulares…»). Le he añadido detrás, solo en el pie del tema ferrari, que es el de esta portada, la frase: «Los logotipos de marcas de coche de la portada son marcas registradas de sus dueños, proceden de Simple Icons y solo identifican el filtro de cada marca.» Lleva traducción en `lib/i18n/en/base.ts`. No he tocado `lib/legal.ts` (la página de aviso legal): ya dice que «los nombres y marcas de los coches se usan solo para identificar los productos», y además tiene cambios de otra tarea sin commit.

## Archivos tocados (esta tanda)
- `components/estilos/Trio.tsx`: fuera el semicírculo y el comentario actualizado.
- `components/estilos/Mercado.tsx`: `Brands()` y su sitio entre `Ticker` y el Escaparate.
- `components/estilos/FilaMarcas.tsx` (nuevo): la fila desplazable con sus flechas (cliente).
- `lib/logos-marcas.ts` (nuevo): marca → icono de simple-icons y colores con contraste.
- `app/estilos/mercado.css`: fuera `.trio-arc`, menos hueco arriba, el bloque `.mk-brands` (escritorio, móvil y menos movimiento).
- `components/estilos/chrome.tsx`: la nota de logos en el pie del tema ferrari.
- `lib/i18n/en/home.ts` (5 frases) y `lib/i18n/en/base.ts` (la nota del pie).
- `package.json` y `package-lock.json`: `simple-icons`.
- Scripts en esta carpeta: `capturar-marcas.mjs` (comprobaciones y capturas) y `marcas-iconos.mjs` (qué marcas tienen icono).

## Comprobaciones (resultados reales)
- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: 1496 frases traducidas, 0 sin traducir.
- `npx next build`: correcta («Compiled successfully»).
- `npm test`: **133 de 133 pasan**, 0 fallan.
- `node trabajo/portada/capturar-marcas.mjs` (Chrome sin ventana contra el servidor de desarrollo): **40 de 40 OK**:
  - a 390 y a 1280 px, de día y de noche:
    - sin semicírculo;
    - la franja entre «Últimas ventas» y el Escaparate;
    - 63 enlaces a `/descubrir?marca=…` con «Ver coches de …»;
    - una sola fila con desplazamiento horizontal;
    - todas las cajas iguales;
    - la página no desborda;
    - Ferrari pasa de gris a `#D40000` con el ratón y Toyota de gris a `#EB0A1E` con el foco;
  - la flecha «Más marcas» desplaza la fila (0 → 912 px) y se enciende la de volver;
  - al hacer clic en Ferrari, Mercedes-Benz y Citroën se abre `/descubrir?marca=…` con el filtro puesto y resultados: 234, 269 y 32 modelos.
- Durante la prueba apareció un fallo y quedó corregido: la regla general del tema `body.t-ferrari main a:hover` (color latón) ganaba al color de la marca al pasar el ratón. Se resolvió subiendo la especificidad (`.mk.mk …`).
- `node trabajo/portada/prueba-portada.mjs`: 22 de 22 OK (la ruleta sigue igual).
- Capturas (revisadas a ojo) en `capturas/`:
  - `marcas-{390,1280}-{dia,noche}.jpg`: de arriba hasta el Escaparate;
  - `marcas-{390,1280}-{dia,noche}-hover.jpg`: la franja con Ferrari bajo el ratón;
  - `marcas-filtro-ferrari.jpg`: el filtro abierto.
  - Las de antes (`portada-*.jpg`) no las he sobrescrito, así que siguen mostrando la cabecera con el semicírculo.
  - En las capturas de página entera a 390 px, la barra fija de abajo del móvil sale pintada encima de la tira «Últimas ventas». Es cosa de la captura, que fija esa barra a 844 px; en la pantalla real queda abajo del todo.
- Autorrevisión, 7 puntos:
  - es lo pedido;
  - funciona (las pruebas de arriba);
  - no hay datos inventados (marcas y recuentos de la base, logos del paquete);
  - el estado queda anotado en actividad;
  - el formato es el del proyecto;
  - no hay copias `antes-*`;
  - no sale nada fuera.

## Fuentes (consultadas el 2026-12-11)
- Paquete npm `simple-icons` 16.40.0: versión y licencia con `npm view simple-icons version license`; `DISCLAIMER.md` y `data/simple-icons.json` del paquete instalado (campos `license` y `guidelines`).
- Marcas y recuentos: `data/app.db`, tabla `cars`.

## Sin verificar
- **Las 37 marcas no se han revisado una por una en la web de cada fabricante.** No he comprobado que cada logo sea el vigente ni que su uso encaje con sus normas de marca (Toyota, Cadillac, Audi y Acura publican normas). Tampoco hay revisión legal del uso de logos: lo decide Miguel.
- La prueba en mi navegador: el hover en móvil real (en pantalla táctil no hay hover, solo el foco), Safari, Firefox y lectores de pantalla reales.
- La franja en inglés no se ha visto en pantalla: solo se ha comprobado que las claves existen (i18n-check).
- La build con `next start`, por lo mismo que en la entrega anterior: falta la configuración de producción. La build sí la cubre `npm test`.

---

# Tanda 3 (2026-12-11): titular grotesco, subtítulos sin viñetas y franja de fabricantes

Entrego tres cambios en la portada `/`, comprobados con `prueba-fabricantes.mjs` (CDP, 1280 día y 390 noche) y con tsc, i18n, build y `npm test`.

## Qué cambia
1. **Titular.** Pasa de Cormorant Garamond a **Archivo** (OFL, servida en local con `next/font`), peso 800, ancho `wdth 84`, mayúsculas e interletrado -0,022em. El tamaño es `clamp(2.1rem, 4.5vw, 4.5rem)` (57,6 px a 1280) y `clamp(1.85rem, 9.4vw, 2.7rem)` en móvil. Archivo ya estaba en el repo para el tema koenigsegg. La elijo frente a Instrument Sans, la fuente de la barra, porque esa llega solo a 700 y no da el negro que pide el titular. Cormorant sale de `fonts.ts`.
2. **Subtítulos.** El `<ul>` desaparece. Quedan tres `<p>` alineados a la izquierda, cada uno con la marca «///» en rojo, la cifra o palabra clave en Archivo 800 y el texto fino en gris: «134 a la venta ahora…», «81.286 coches en el catálogo» y «Garaje digital para tener tu colección ordenada». Las cifras salen de la base (`d.s.active`, `d.s.cars`). Si no hay anuncios activos, la primera línea dice «Compra y vende de coleccionista a coleccionista». Los botones siguen abajo a la derecha.
3. **Franja de fabricantes.** Sustituye a la de marcas de coche y va entre «Últimas ventas» y el Escaparate.
   - Salen los 17 fabricantes de `MARCAS_JUGUETE`: primero los que tienen fichas, de más a menos, y después los que están en construcción.
   - **9 llevan logo en color** sacado de Wikimedia Commons: Hot Wheels, Matchbox, Tomica, Mini GT, Bburago, Greenlight, Inno Models, Majorette y Johnny Lightning.
   - **8 llevan el nombre en texto grande rojo** en la misma caja: Maisto, Tarmac Works, M2 Machines, Kaido House, BBR, Pop Race, Jada y Auto World. En Commons no hay logo de ellos con licencia clara.
   - Cada caja enlaza a `/descubrir?fab=<slug>` con el nombre accesible «Ver coches de X».
   - La fila corre sola en bucle, como la cinta de ventas: hay dos copias y la segunda lleva `aria-hidden` y `tabIndex=-1`. Se para con el ratón encima o con el foco.
   - Con `prefers-reduced-motion`, o si hay menos de 8 fabricantes, queda como rejilla fija de 4 columnas (2 en móvil).
   - Las cajas son claras también de noche para que se vean los logos negros (Mini GT, Matchbox).
   - Los archivos se han copiado tal cual se descargaron, sin editarlos. El de Majorette trae mucho margen transparente y lo amplío con CSS (`scale: 1.55`).
   - Pie: la nota de marcas registradas queda, actualizada a los logotipos de fabricantes, con un enlace a `/marcas/FUENTES.md` que da autores y licencias.

## Archivos
- Nuevos:
  - `public/marcas/`: hot-wheels.svg, matchbox.svg, mini-gt.svg, bburago.svg, tomica.png, greenlight.png (miniatura de 500 px de Commons), inno-models.png, majorette.png y johnny-lightning.png.
  - `public/marcas/FUENTES.md`.
  - `lib/logos-fabricantes.ts`.
  - `trabajo/portada/prueba-fabricantes.mjs`.
- Modificados:
  - `components/estilos/Mercado.tsx`: `Fabricantes()` sustituye a `Brands()` y los subtítulos sustituyen a la lista.
  - `components/estilos/fonts.ts`: fuera Cormorant y Archivo entra en ferrari.
  - `app/estilos/mercado.css`: titular, `.mk-points` y `.mk-fab`, sustituyendo a `.mk-brands*`.
  - `components/estilos/chrome.tsx`: nota del pie y enlace.
  - `lib/i18n/en/base.ts` y `lib/i18n/en/home.ts`: frases nuevas.
- Se quedan en el repo sin uso, como se pidió: `components/estilos/FilaMarcas.tsx` y `lib/logos-marcas.ts`. La dependencia `simple-icons` de `package.json` ahora solo la importa `lib/logos-marcas.ts`. No la he quitado.

## Comprobaciones (resultados reales)
- `npx tsc --noEmit`: sin salida (0 errores).
- `node tools/i18n-check.mjs`: «Frases traducidas: 1503 · sin traducir: 0».
- `npx next build`: compila, TypeScript bien y 48/48 páginas.
- `npm test`: 133 pruebas, 133 bien, 0 fallos.
- `node trabajo/portada/prueba-fabricantes.mjs`: **todo bien, 0 fallos.**
  - Comprobado a 1280 día y a 390 noche:
    - titular en Archivo 800, mayúsculas e interletrado negativo;
    - 3 subtítulos sin `<ul>`, con 3 marcas «///» y la cifra en Archivo;
    - botones dentro de la vista;
    - franja colocada entre «Últimas ventas» y el Escaparate, sin restos de `.mk-brands`;
    - 17 enlaces `/descubrir?fab=` con «Ver coches de …»;
    - copia del bucle fuera del tabulador;
    - 9 logos cargados y ninguno roto;
    - animación `cinta` en marcha;
    - la página no desborda;
    - modo correcto;
    - la fila se para con el ratón encima.
  - Con menos movimiento: rejilla quieta de 4 columnas y sin la copia.
  - Clic en Hot Wheels, Majorette (logos) y Kaido House (texto): abre `/descubrir?fab=…` con el filtro puesto («Hot Wheels (56.404)», «Majorette (42)», «Kaido House (en construcción)»).
- Capturas vistas a ojo: `capturas/fabricantes-1280-dia.jpg` y `capturas/fabricantes-390-noche.jpg`.
- Fallo arreglado en la prueba: `img.decode()` se quedaba esperando en las imágenes `lazy` que no llegan a cargarse. Ahora se fuerzan a `eager` y se espera como mucho 4 s.
- Autorrevisión:
  - es lo pedido;
  - funciona;
  - no hay logos dibujados ni inventados (los archivos de Commons van sin tocar);
  - no hay datos inventados (cifras de la base);
  - no hay copias `antes-*`;
  - no sale nada fuera.

## Fuentes (consultadas el 2026-12-11)
- Wikimedia Commons, vía API (`list=search` e `imageinfo/extmetadata`) y páginas de archivo. El detalle por logo está en `public/marcas/FUENTES.md`:
  - en dominio público (PD-textlogo): Hot_wheels_textlogo.svg, Matchbox_Logo.svg, Tomica_brand_textlogo.png, MINI_GT_logo.svg, Bburago_logo_(red).svg y Greenlight_collectibles_logo.png;
  - INNO_Models_Logo.png: CC BY 4.0 (INNO Models);
  - Majorette_Logo_in_2025.png: CC BY-SA 4.0 (JoNuttanon1994);
  - Johnny_lightning_brand_logo.png: CC BY-SA 4.0 (Fernando Martello).
- Archivo, en Google Fonts por `next/font/google`: licencia SIL OFL 1.1.

## Sin verificar
- **Licencias de Majorette y Johnny Lightning.** Commons las marca como «obra propia» del que las subió, con CC BY-SA. Para un logotipo es una afirmación dudosa: lo que sí sigue en pie es la marca registrada. El PD-textlogo de los demás también es el criterio de Commons, no una revisión legal. Si se quiere ir sobre seguro, esos dos pueden pasar a texto cambiando una línea en `lib/logos-fabricantes.ts`.
- **Logos vigentes.** No he comprobado en la web de cada fabricante que el logo sea el actual (Matchbox y Tomica han cambiado de logo otras veces).
- **El enlace del pie** a `/marcas/FUENTES.md` sirve el Markdown tal cual: se lee, pero no está maquetado.
- **Navegadores y pantallas.** No se ha probado en Safari, Firefox ni con un lector de pantalla real. En pantalla táctil no hay hover, así que la pausa solo funciona con el foco.
- **Inglés.** No se ha visto en pantalla: solo se ha comprobado que las claves existen (i18n-check).
- **Barra de pestañas en la captura de 390.** La barra fija de abajo tapa los botones porque la captura es de página larga. En el móvil real esa barra va pegada al borde de la pantalla y los botones se ven al bajar (no es de este cambio).

# Tanda 4 (2026-12-11): fabricantes, tira de ventas, titular, pestañas de lotes/tiendas/particulares, novedades, «Así funciona» y ruleta

Lo empezó un productor que se cortó a medias sin dejar nota; otro productor lo terminó y lo comprobó. Abajo se distingue lo de cada uno («anterior» / «este»). Se comprueba con `prueba-pestanas.mjs` y `prueba-trio.mjs` (navegador sin ventana), `medir-t4.mjs` (medidas en el DOM), capturas reducidas, `tsc --noEmit` e `i18n-check`.

## Qué ha cambiado, punto por punto
1. **Franja de fabricantes** (`section.mk-fab`): ya no tiene la caja «Marcas» de la izquierda. Ocupa todo el ancho (1265 px a 1280) y conserva el `aria-label` «Marcas de coches en miniatura». (anterior: `Fabricantes()` en `components/estilos/Mercado.tsx`, `.mk-fab` en `app/estilos/mercado.css`)
2. **Tira «Últimas ventas»** (`section.mk-tick`): lleva delante el «///» de la cabecera (`<Mark />`), en el mismo rojo, rgb(218, 41, 28). (anterior)
3. **Titular**: ahora usa **Bricolage Grotesque** 700, con eje de tamaño óptico (`opsz`), en mayúsculas y minúsculas normales y sin versalitas. Se carga con `next/font/google` como variable `--f-titular` (`components/estilos/fonts.ts`). La misma fuente se aplica a las cifras y palabras clave de los tres subtítulos (`.mk-points b`: «131», «81.286», «Garaje digital»). (este)
   - Archivo sigue en los nombres de texto de la franja de fabricantes y en el tema koenigsegg.
   - Capturas a 1280 noche:
     - **A (aplicada)**: Bricolage Grotesque 700, `capturas/titular-opcion-A.jpg`;
     - B: Syne 700, `capturas/titular-opcion-B.jpg`;
     - C: Unbounded 600, `capturas/titular-opcion-C.jpg`.
   - A en móvil: `capturas/titular-opcion-A-390-dia.jpg`.
   - B y C se inyectan solo en el Chrome de prueba (`capturar-titular.mjs`, con `setBypassCSP`). En la web no se cargan.
   - Las tres fuentes tienen licencia SIL OFL 1.1.
   - Por qué A: es moderna y redondeada sin llegar a infantil, y se lee bien en dos líneas. B (Syne) es más rara y estrecha. C (Unbounded) es la más «juvenil», pero muy ancha y pesada en móvil.
4. **Pestañas «Lotes», «Tiendas» y «Particulares»** en el escaparate. Funcionan igual que las otras tres: `tablist`, flechas, Inicio y Fin, panel de cartas y «Ver todos →» al mercado con su filtro. Si una pestaña está vacía, muestra un mensaje y un enlace «Vender un coche» a `/vender`.
   - Datos (anterior):
     - migración 10 en `lib/dbcore.mjs`: `listings.is_lot` (0 por defecto) y `users.seller_type` ('particular' por defecto);
     - raíles y facetas en `lib/market.ts`.
   - Formularios (anterior):
     - casilla «Es un lote de varios coches» en `/vender` (con ayuda) y en `/m/vender`;
     - «Cómo vendes» (Particular / Tienda) en `/cuenta#vendo`, con `setSellerType` en `app/account-actions.ts`.
   - Mercado y anuncio (anterior):
     - filtros «Anuncio» y «Vendedor» en `/mercado`;
     - chips de tipo en `/m/mercado`;
     - insignias «Lote» y «Tienda» en `ShopCard`;
     - ficha del anuncio con el tipo de anuncio y de vendedor.
   - Este productor:
     - 23 traducciones al inglés que faltaban (`lib/i18n/en/home.ts`);
     - ejemplos solo en la semilla de demo;
     - las pruebas.
   - **Regla 3**: lo que ya existía no se ha reclasificado. Todo queda como pieza suelta y particular, y lo cambia el propio usuario.
   - **Ejemplos de demo** (`scripts/seed-demo.mjs`, que solo toca las 6 cuentas de demo): @redline_rafa vende como tienda, y cuatro anuncios activos sin tratos de @garaje_lola y @vintage_paco son lotes, con una descripción que lo dice. La semilla se ha vuelto a pasar en la base de desarrollo.
   - Anuncios activos en la base de desarrollo tras la semilla: 131 en total, de ellos 4 lotes, 19 de tienda y 112 de particulares.
   - Cartas por pestaña (agrupadas por coche, máximo 7): Lotes 4, Tiendas 7, Particulares 7.
   - En `/mercado`: `?tipo=lote` da 4 cartas, `?vende=tienda` 19 y `?vende=particular` 48 en la primera página.
5. **Novedades 2026** (`.fe-news-sl`): sin la fila de puntos (`.mk .fe-news-sl .sl-dots { display: none }`, solo ahí). Flechas y teclado siguen igual. (anterior)
6. **«Todas las novedades»** (`a.fe-all`): quitado de esa sección. (anterior)
7. **«Así funciona»** (anterior): el titular es más grande y proporcionado solo en la portada, mediante la clase `mine-how` en `app/page.tsx`.
   - La entradilla pasa de 14 a 16 px.
   - El `h2` mide 34,6 px a 1280 y 27,2 a 390, igual que el de «la pieza del día».
   - `.sec-head` del resto de páginas no cambia.
- **Ruleta de la cabecera (Trio)** (anterior, `components/estilos/Trio.tsx`): se reescribió para que, con clics rápidos o a mitad de giro, no se apilen los cartones ni se pisen los nombres.
  - Cómo lo hace: lleva la cuenta de «desde dónde gira» y de si está girando (900 ms). Durante el giro oculta los nombres, y el cartón que cruza por detrás se vuelve invisible.
  - Los laterales son botones y el frontal es un enlace. Con teclado, el foco pasa al nuevo frontal.

## Cómo se ha comprobado (resultados reales, 2026-12-11)
- `prueba-pestanas.mjs` (nuevo), a 1280 noche y 390 día: **todo bien**.
  - Seis pestañas, cada una con clic: queda seleccionada, se ve solo su panel y el «Ver todos» apunta a su filtro.
  - Lotes y Tiendas llevan insignia en todas sus cartas.
  - Teclado: flecha derecha ×5 (el foco sigue), Inicio, Fin y flecha derecha desde la última, que vuelve a la primera.
  - Sin desbordamiento horizontal.
  - Las páginas de filtro cargan sin error: `/mercado?tipo=lote`, `?vende=tienda`, `?vende=particular`, `/m/mercado?tipo=lote` y `?vende=tienda`.
  - Fallo de la prueba, no de la web: en móvil, la captura de página larga movía la vista. La prueba vuelve a colocar la fila de pestañas después de cada captura.
- `prueba-trio.mjs`: 5 clics rápidos en el cartón de la derecha, midiendo cada 50 ms. **0 cruces de nombres** durante el giro (30 medidas a 1280 y 39 a 390). Al final quedan tres cartones en p0, p1 y p2 con sus nombres sin pisarse. Capturas: `capturas/trio-1280-noche-fin.jpg` y `capturas/trio-390-dia-fin.jpg`.
- `medir-t4.mjs` (medidas de los puntos 1, 2, 5, 6 y 7) da lo que se pedía: logo en la tira, sin caja «Marcas», puntos ocultos, sin `fe-all` y los tamaños de arriba.
- Con sesión de demo en el navegador de prueba (sin enviar ningún formulario):
  - `/cuenta#vendo` muestra «Cómo vendes» con Particular marcado;
  - `/vender?garaje=…` y `/m/vender?coche=…` muestran la casilla de lote, sin marcar.
- Capturas reducidas, vistas a ojo:
  - `capturas/pestana-{lote,tienda,particular}-1280-noche.jpg` y `capturas/pestana-lote-390-dia.jpg`;
  - `capturas/mercado-lote-1280-noche.jpg`;
  - `capturas/t4-{tira-fabricantes,novedades,asi-funciona}-{1280-noche,390-dia}.jpg` (`capturar-t4.mjs`).
- `npx tsc --noEmit`: sin errores. `node tools/i18n-check.mjs`: 1639 traducidas, 0 sin traducir.
- No se han lanzado `next build` ni `npm test`: los pasa el gestor al final.
- `docs/arquitectura.md`: nuevo §4.15, «Lotes, tiendas y particulares».
- Autorrevisión:
  - es lo pedido;
  - no hay datos inventados (los ejemplos solo están en la semilla de demo, y dicho);
  - no hay copias `antes-*` de archivos;
  - no sale nada fuera.

## Fuentes (consultadas el 2026-12-11)
- Google Fonts, a través de `next/font/google`: Bricolage Grotesque, Syne y Unbounded, todas con licencia SIL OFL 1.1.

## Sin verificar
- **El mensaje de pestaña vacía** no se ha visto en pantalla, porque con la semilla las tres pestañas tienen anuncios. Solo se ha leído el código: `.es-empty` con «Aún no hay…» y el enlace a `/vender`.
- **De punta a punta.** No se ha enviado ningún formulario: no se ha probado el guardado de «Cómo vendes» ni la publicación de un lote. Tampoco se han pasado `next build` ni `npm test`.
- **Textos legales y vendedores profesionales.** `lib/legal.ts` solo tiene una frase, en las condiciones: «Si vendes de forma habitual como actividad económica, debes indicarlo y cumplir la normativa de consumo (deberes de información, desistimiento, garantía) y tus obligaciones fiscales.».
  - Falta lo propio de un vendedor profesional: datos del vendedor que ve el comprador, desistimiento de 14 días, garantía y aviso de si se compra a un profesional o a un particular. El propio archivo dice que es un borrador pensado para compraventa entre particulares.
  - No se ha añadido texto legal, como se pidió.
- **El titular en inglés** y en Safari o Firefox no se ha visto en pantalla.
- **Insignias en cartas agrupadas.** Una carta agrupada por coche solo lleva insignia si todos sus anuncios son lotes o de tienda.
