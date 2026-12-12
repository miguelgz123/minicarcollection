# Precios: mediana en las tarjetas, mínimo y máximo en la ficha, y cómo se actualiza

Entrega del productor, 2026-12-11. Encargo del gestor a partir de la frase de Miguel: «que muestre la mediana y luego que si entras en la ficha te salga el high y el low del último tiempo… y cómo hacemos para actualizarlo». Continúa `trabajo/precios/entrega.md`, que era solo la parte de servidor. No se ha hecho commit, no se ha borrado ningún archivo, no se ha leído `.env.local` y no se ha llamado a eBay: todavía no hay claves.

## Qué se ha hecho

### 1. Mediana en las tarjetas (Descubrir, sus dos vistas, y el mercado web y móvil)

- **`lib/precios-core.mjs`:** función nueva `preciosTarjetas(db, ids, env)`.
  - Lee la caché de eBay de toda la página en una sola consulta (`leerCacheLote`) y los anuncios propios en otra (`preciosPropiosLote`). Son 2 consultas por página, no una por tarjeta.
  - Nunca llama a eBay. Solo enseña caché válida (menos de 6 h) y con el interruptor encendido.
  - Por coche hay una sola fuente: si hay eBay, gana eBay; si no, la propia; nunca se mezclan. No se usa `est_price`.
- **`lib/precios.ts`:**
  - `preciosTarjetasDe(ids)`.
  - `precioModelo` y `preciosModelosDe`, para las tarjetas de modelo de Descubrir, que juntan varias versiones. Enseñan la mediana de una versión o el tramo entre la mediana más baja y la más alta, de una sola fuente. Nunca un promedio.
- **`components/PrecioRef.tsx`:**
  - `PrecioTarjeta`: «Mediana 34,00 €» y su origen. Para eBay, «eBay · precio pedido». Para lo propio, «Mini Car Collection», más «· datos de ejemplo» si lo son. Sin dato, no pinta nada.
  - `PrecioModeloLinea`, para las tarjetas de modelo.
  - Se eliminó `PrecioEbayLinea`, que había quedado sin uso.
- **Componentes y páginas:**
  - `components/ui.tsx`: `CarCard` y `ModelCard` reciben `precio`.
  - `components/ShopCard.tsx`: recibe `precio` en lugar de `referencia`.
  - `app/descubrir/page.tsx`, `app/mercado/page.tsx` y `app/m/mercado/page.tsx`: leen todos los precios de la página de una vez.
- **Estilos:** `app/estilos/paginas.css`, con `.pr-card`, `.pr-rango` y `.pr-r`.
- **Fuera de alcance:**
  - La portada, Novedades y las listas siguen sin precio, porque no lo pedía el encargo.
  - El garaje sigue sin eBay; hay una prueba que lo vigila.

### 2. Fichas web y móvil

- **`rangosFicha` en `lib/precios.ts`:** la mediana es la cifra principal, con «Mínimo» y «Máximo» debajo y el periodo escrito en claro.
- **eBay:**
  - Pone «Anuncios activos hoy», el nº de anuncios, la fecha y el enlace a la búsqueda. Nunca «vendido».
  - Con `PRECIOS_EBAY_HISTORICO=1` (solo el `1` exacto, y además con `PRECIOS_EBAY_AGREGADOS=1`):
    - se guarda una foto diaria por coche en `price_history` (una por día, con upsert) y se borra lo que pasa de 30 días;
    - la ficha enseña «Mínimo y máximo de los últimos 30 días (anuncios activos de eBay)» si hay 2 días o más con foto;
    - un resultado parcial (sin tasas del BCE) no deja foto.
  - Con el interruptor apagado no se guarda nada, no se enseña nada y se borra lo guardado (`limpiarCache` con `historico`).
- **Datos propios:**
  - La mediana y el rango, de los últimos 90 días y del último año.
  - Se respeta `hayRango` (10 muestras o más) y la regla «un vendedor = una muestra».
  - El texto dice «vendedores distintos».
- **Migración v8 en `lib/dbcore.mjs`:** tablas `price_history` y `price_refresh`.
- **Fichas:** `app/coche/[id]/page.tsx` y `app/m/coche/[id]/page.tsx` usan `rangosFicha`.

### 3. Cómo se actualiza

- **(a) Al abrir la ficha:** se mantiene como estaba. Si la caché tiene más de 6 h, la ficha consulta eBay; si se acabó el cupo, enseña lo propio.
- **(b) Refresco por lotes:**
  - `lib/refresco-precios.mjs` hace el trabajo: `colaRefresco`, `ejecutarRefresco` y `textoResumen`. `scripts/refrescar-precios.mjs` es el guion que se lanza, también con `npm run precios:refrescar`.
  - Cola por prioridad: coches con anuncio, en garajes, en listas de deseos, en otras listas y el resto. El dato de «vistos» no existe en la base, así que las listas ocupan ese hueco.
  - Niveles de refresco:
    - con interés (anuncio, garaje, deseo o lista): cada día;
    - con muestra: cada 7 días;
    - sin muestra: cada 30 días;
    - lo nunca refrescado entra siempre.
    - Hay una holgura de 2 h para que el timer diario no se salte coches.
  - Una búsqueda por texto: las versiones que comparten marca y `textoBusqueda` se resuelven con una sola llamada, que es la misma búsqueda que haría la ficha, así que no se pierde precisión.
  - Presupuesto:
    - el guion gasta como mucho `PRECIOS_EBAY_TOPE_DIA − PRECIOS_EBAY_RESERVA_FICHAS`;
    - la reserva es la mitad del tope por defecto (250 de 500) y nunca más que el tope;
    - lo que queda es para las fichas.
  - Se para:
    - al llegar al tope o al `--limite`;
    - tras 3 errores seguidos;
    - si no hay tasas del BCE.
  - Códigos de salida:
    - 0: terminado, parado por el tope o el límite, o interruptor apagado (borra lo guardado);
    - 1: sin claves u opción inválida;
    - 2: sin tasas o con errores seguidos.
  - `--dry-run` no escribe ni llama a nada. El resumen final no lleva claves.
  - Unidades de systemd de ejemplo: `deploy/minicarcollection-precios@.service` y `deploy/minicarcollection-precios@.timer`, el timer a las 07:00.
  - `deploy/minicarcollection.conf.example` lleva las variables nuevas comentadas.
- **(c) Documentación:** `docs/arquitectura.md` §4.12, con las variables nuevas y el apartado «Cómo se actualizan los precios de eBay».

### 4. Texto legal

`lib/legal.ts`, en español y en inglés: las tarjetas pueden mostrar solo la mediana, marcada «eBay · precio pedido». Si se activa, la ficha puede mostrar el mínimo y el máximo de los últimos 30 días, a partir de un resumen diario que se borra a los 30 días.

### Traducciones

`lib/i18n/en/precios.ts`, con 16 entradas nuevas.

### Pruebas

- **`pruebas/auto/precios.test.mjs`:** 47 tests, con fixtures ficticios y `fetch` inyectado. Cubren:
  - los listados: no llaman a eBay, se comprueba en el código; son 2 consultas por página, contando los `prepare`, y sin red;
  - eBay gana sin mezclar, sin dato no aparece nada, y si el interruptor está apagado o la caché caducó se cae a lo propio;
  - lo propio a 90 días;
  - el histórico: apagado borra; encendido deja una foto por día, enseña con 2 días, borra a los 30 y no guarda lo parcial;
  - la cola: prioridades y niveles;
  - el tope y la reserva: la ficha aún puede consultar;
  - los errores seguidos, sin claves, sin tasas y el interruptor apagado;
  - el dry-run;
  - el guion lanzado como proceso: exit 0 sin el secreto en la salida, y exit 1 con una opción desconocida.
- **La prueba inestable `includes('50')`:** ahora compara los valores, `v !== 50 && v !== 2`.
- **`pruebas/auto/web.test.mjs`:** con el interruptor encendido y la caché sembrada:
  - `/mercado`, `/m/mercado` y `/descubrir` en sus dos vistas enseñan la mediana 77,77 con «precio pedido» y nada de la ficha (ni 66,66 ni 88,88);
  - el garaje no enseña nada;
  - el registro del servidor no tiene ninguna llamada a `item_summary` ni a `oauth2`.

## Cómo se ha comprobado (2026-12-11)

| Comprobación | Resultado |
|---|---|
| `npx tsc --noEmit` | sin errores |
| `node tools/i18n-check.mjs` | 1483 traducidas, 0 sin traducir |
| `npx next build` | exit 0 |
| `npm test` | **133 tests, 133 pasan, 0 fallan** (antes eran 121) |
| `node scripts/refrescar-precios.mjs --dry-run` (base local) | exit 0. Resumen: interruptor apagado, «no se consultaría eBay y se borraría lo guardado». No imprime claves. |
| `--limite=abc` | exit 1 |
| Servidor de desarrollo, `/coche/porsche-911-gt3-2023-hkc44-shark-blue` | La ficha enseña la mediana, el detalle propio y «Mínimo y máximo, a partir de 10 vendedores distintos». |
| Servidor de desarrollo, `/descubrir?q=911 GT3`, en las dos vistas | La tarjeta del HKC44 enseña «Mediana 34,00 € · Mini Car Collection · datos de ejemplo». |
| Servidor de desarrollo, `/mercado` y `/m/mercado` | **No** enseñan la línea de la mediana (ver abajo). |

**El mercado en el servidor de desarrollo:**

- El código compilado en `.next/dev`, la página y `ShopCard`, es el nuevo: calcula `precios` y pasa `precio: precios.get(c.id)`.
- `preciosTarjetas` llamado directamente sobre `data/app.db` con los mismos ids devuelve «propio 34» para el HKC44.
- Descubrir, en el mismo proceso, sí lo enseña.
- La prueba web, que levanta `next start` con el build nuevo, comprueba la mediana en `/mercado` y `/m/mercado`, y pasa.
- La explicación más probable es que el servidor de desarrollo, arrancado antes de estos cambios, sigue con un módulo viejo de `ShopCard` en memoria; `touch` no lo refrescó. No está demostrado.
- No lo he reiniciado porque el encargo lo prohíbe. Hay que mirarlo después de reiniciar el servidor de desarrollo.

## Decisiones propias

1. **eBay en las tarjetas va contra la decisión del 10 de diciembre «eBay solo en la ficha».**
   - Se ha hecho porque lo pide este encargo, con estos límites: una sola fuente, solo la caché, marcado como «precio pedido», sin llamar desde los listados.
   - El riesgo con el contrato de eBay sigue ahí: 8.1.4 (datos derivados sin permiso por escrito) y 9.3 (competir con eBay), según `docs/investigacion-precios-ebay.md`.
   - Con `PRECIOS_EBAY_AGREGADOS` sin poner, en las tarjetas solo sale lo propio.
2. **El histórico de 30 días va apagado por defecto.** El mismo documento lo califica de riesgo **alto**: 8.1.3 pide información de menos de 6 h y 8.1(b)(1) obliga a borrar lo que ya no es público. Encenderlo es cosa de Miguel (D-5002 y D-5003).
3. **«Vistos» no existe:** la cuarta prioridad son las listas que no son de deseos.
4. **Tarjetas de modelo:** el tramo de medianas, nunca un promedio.
5. **El guion exige las tasas del BCE.** Sin ellas sale con 2, en lugar de guardar resultados parciales.
6. **Timer a las 07:00:** es un ejemplo y no está instalado.
7. **La base local ya está en v8:** migró al ejecutar el dry-run. Hasta entonces el servidor de desarrollo la tenía en v7.

## Fuentes

- `docs/investigacion-precios-ebay.md`: contrato de eBay, Browse API y cupos, consultados el 2026-12-11 según ese documento. No he vuelto a abrir las URLs.
- D-5002 (eBay solo como agregados) y `estado/decisiones/pendiente/D-5003.md` (no lo he tocado).
- `trabajo/precios/entrega.md`, la entrega anterior de la parte de servidor.

## Sin verificar

- **Todo lo de eBay real:**
  - claves y token;
  - respuestas reales de `item_summary/search`;
  - el cupo real;
  - que los enlaces abran la búsqueda correcta;
  - que agrupar por texto dé el mismo resultado que la ficha con datos reales.
- **El timer de systemd:** las unidades no se han probado en un servidor.
- **El mercado en el servidor de desarrollo:** queda por confirmar tras reiniciarlo (ver arriba).
- **El aspecto visual:** las tarjetas y la ficha con eBay solo se han visto en HTML, sin captura.
