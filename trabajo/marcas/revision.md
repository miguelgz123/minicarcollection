# Revisión · catálogo con más marcas (ronda 1, 2026-12-10)

Revisor. Solo lectura: no se ha ejecutado `next build` ni `npm test`, la base se abrió en modo solo lectura (SELECT) y las migraciones se probaron en una base en memoria. No se ha corregido nada.

**Veredicto: cambios** (3 puntos graves/medios de datos y producción, 3 de fichas de usuario; el resto son avisos).

## Lo que está bien (comprobado)
- Licencia: `curl` a `api.php?action=query&meta=siteinfo&siprop=rightsinfo` de `matchbox.fandom.com` y `m2machines.fandom.com` devuelve `"text":"CC-BY-SA"`, `https://www.fandom.com/licensing`. Coincide con los `FUENTE.md`. (La API no da la versión; el «3.0» viene de Help:Licensing, que cita la entrega.)
- Los 8 `FUENTE.md` (inno64, m2, maisto, majorette, matchbox, minigt, tarmac, tomica) tienen fuente, licencia, fecha 2026-12-09, recuentos y atribución; los recuentos coinciden con la base (`GROUP BY maker`).
- Atribución: `app/coche/[id]/page.tsx:297` muestra «Datos y foto: <wiki> (enlace a `source_url`), licencia CC BY-SA 3.0» para todas las marcas, igual que Hot Wheels. Las 9 marcas tienen `licence` y `source_url` en todas sus filas; todas las `image_url` son `static.wikia.nocookie.net`.
- Imágenes: ninguna imagen nueva en `data/catalog/**` ni en `trabajo/marcas/` ni en `git status`. Lo único en `data/uploads` es `anuncio-218.webp`, anterior. `raw/` (JSON de API, 18 MB en matchbox y tomica) está en `.gitignore`.
- Nada inventado: la base solo tiene 9 valores de `maker`; las 8 marcas sin fuente tienen 0 fichas. En las 8 marcas importadas `est_price = 0`, `trend_30d = 0` y `tier = 'mainline'` en el 100 % de las filas; `precios-core.mjs:527` solo usa el modelo de demostración si `est_price > 0`. No hay «0 €» presentado como dato.
- Hot Wheels: 56.404 es la cifra de antes. `data/catalog/versions.ndjson` (en git desde el primer commit) tiene 56.404 líneas y `data/catalog/REPORT.md` también; la base tiene 56.404 filas con `maker = 'Hot Wheels'` y `licence` rellena. No ha cambiado.
- Migraciones: base en memoria llevada a v4, con 3 filas HW (una con Toy # repetido) y `migrate()` → v7; segunda pasada sin cambios; `v5` y `v7` vueltos a ejecutar a mano sin error (idempotentes). La unicidad `(maker, maker_ref)` falla para dos Matchbox con la misma referencia y permite la misma referencia en Tomica. La ref repetida en HW queda a NULL, la limpia se copia.
- Foto de ficha de usuario: `users.public` es 0 por defecto y `/foto/[gid]` solo la sirve al dueño o si el garaje es público; la ficha del catálogo se crea sin foto; el formulario lo dice (`garaje/nuevo/page.tsx:69`).

## Hallazgos

**1. ALTA · La base de producción no lleva las marcas nuevas.** `scripts/base-produccion.mjs:21` solo ejecuta `import-catalog.mjs <data/catalog/versions.ndjson>` (sin `--marca=`), así que la base de producción queda con 56.404 fichas de Hot Wheels y 0 de las otras 8 marcas importadas (35.597 fichas). Sí cumple lo de no cargar datos de demostración (0 usuarios, 0 anuncios, 0 posts; comprobación añadida). Arreglo: después de la importación de Hot Wheels, un bucle sobre las claves de `scripts/catalog/marcas.mjs` con `import-catalog.mjs --marca=<clave>` y en la comprobación final exigir `COUNT(DISTINCT maker) >= 9`; actualizar el mensaje final y `docs/publicar.md`. Además, `data/catalog/<clave>/versions.ndjson` y `FUENTE.md` están sin seguir en git (`??`): tienen que entrar en el commit o el servidor no los tendrá.

**2. MEDIA-ALTA · Maisto: 291 de 1.244 fichas (23 %) tienen `name = 'PAGENAME'`** (variable de plantilla de MediaWiki sin expandir; el `casting` sí es correcto). Consulta: `SELECT count(*) FROM cars WHERE name='PAGENAME'` → Maisto 291, Matchbox 2 (`matchbox--2004-ford-excursion-2025-true-blue` y `-2026-aspen-green`, con `casting` también «PAGENAME»). Se ven en el buscador y en las fichas como modelo «PAGENAME». Arreglo: en el extractor (`scripts/catalog/*`) tratar `PAGENAME`/`{{PAGENAME}}` como el título de la página, reimportar Maisto y Matchbox. Hasta entonces, `entrega.md` no lo cita (solo dice que Maisto no trae escala).

**3. MEDIA · M2 Machines: 31 de 116 fichas (27 %) son malas.** 20 tienen como nombre/casting una referencia (`31500-S25`, `31500-DCS03`, `31500-FL03`) y 26 tienen como `series` la referencia de otra ficha (`series='63800-S02'`, `series='31500-DCS01'`); salen de las páginas de resumen (la imagen es `M2_15th_Overview.jpg`) y la combinación nombre/serie/referencia es incoherente. En la muestra de 10 al azar, 5 estaban mal. Arreglo: descartar en el extractor las filas cuyo nombre o serie coincide con el patrón `^\d{5}-[A-Z0-9]+$` y reimportar (quedarían ~85) o dejar M2 fuera de la lista de «importadas» hasta mejorar el extractor. La entrega dice «importada a medias» pero no que un cuarto son filas erróneas.

**4. MEDIA · Fichas de usuario sin moderación ni denuncia.** `REPORT_KINDS` (`lib/moderation.ts:11`) es `listing|user|deal|post|comment`: no se puede denunciar una ficha del catálogo. La ficha se publica al instante para todos (`app/marca-actions.ts:55`), con el nombre libre de hasta 120 caracteres (`lib/ficha-usuario.mjs:18`) sin pasar por ningún filtro (solo se colapsan espacios; admite caracteres de control o de dirección de texto). El texto legal promete el enlace «Denunciar» sobre contenido de terceros; en la ficha solo hay «Avísanos» (`/sugerir`). Arreglo mínimo: aplicar `cleanText` al nombre y la referencia; añadir `car` a `REPORT_KINDS` con la acción de ocultar (o un campo `hidden`) y ocultar las fichas `added_by` de usuarios suspendidos.

**5. MEDIA · Tope de fichas de usuario insuficiente.** El tope es 30 fichas/hora por usuario (`allow('ficha:<id>', 30, 3600)`, `marca-actions.ts:46`; la tabla `throttle` es de la base, así que persiste), es decir 720 al día y sin límite total por cuenta; el límite del garaje (5.000) cuenta coches, no fichas nuevas. Con cuentas nuevas, el catálogo se puede llenar de basura. Además, la reutilización solo funciona por referencia limpia: sin referencia, «'67 Mustang» de Matchbox se duplica con el importado. Arreglo: tope por día (p. ej. 50) y total por usuario (p. ej. 300), y reutilizar una ficha existente de la misma marca con el mismo `casting` (sin distinguir mayúsculas) cuando no hay referencia.

**6. BAJA · Texto de la ficha de usuario contradictorio.** `app/coche/[id]/page.tsx:298` dice «Ficha añadida por un coleccionista; la foto es suya», pero la ficha del catálogo se crea sin foto (y `legal.ts` dice «sin foto del catálogo»). Arreglo: «Ficha añadida por un coleccionista; sin foto del catálogo.» (y su traducción).

**7. BAJA · Majorette: años y series dudosos.** 23 de 42 fichas llevan como serie el título de la página («List of 1976»); 4 tienen un año distinto al de su serie (Ferrari año 1964 / serie 1968; Repco Brabham y Lotus 1964 / serie 1969). En la muestra de 10, 3 tenían el año dudoso. No hay páginas que no sean coches. Estimación: 10–30 % con año o serie dudosos. Ya está avisado en `FUENTE.md` solo lo de «List of»; añadir lo del año.

**8. BAJA · Buscador del tema (ya avisado en la entrega).** `components/estilos/Buscador.tsx` usa `key={m.casting}` y enlaza sin `fab`: un casting igual en dos marcas (ej. «'67 Mustang» en Hot Wheels y Matchbox) da claves repetidas y puede abrir el de otra marca. Hay que corregirlo (la condición de no tocar `components/estilos/` era de este encargo, no un motivo para dejarlo).

**9. INFORMATIVO · Nombres poco limpios, no basura.** Tomica: 2.038 de 9.655 nombres (21 %) con prefijo de catálogo («No. 79 …», «P-04 …», «(AGE3+)»). Mini GT: 296 de 1.535 (19 %) con nombres de más de 60 caracteres con la decoración de carrera. Matchbox: 2 `PAGENAME`; 77 series «List of …» (reales). Sin cambios exigidos.

## Porcentaje estimado de fichas malas (muestra de 10 al azar por marca + consultas de patrones)
| Marca | Fichas | Estimación mala | Qué |
|---|---|---|---|
| Hot Wheels | 56.404 | ~0 % (0/10) | sin cambios |
| Matchbox | 22.570 | <0,1 % | 2 `PAGENAME` |
| Tomica | 9.655 | ~0 % mala; 21 % nombre con prefijo | sin cambios exigidos |
| Mini GT | 1.535 | ~0 % mala; 19 % nombre largo | |
| Maisto | 1.244 | **23 %** | `PAGENAME` (muestra: 4/10) |
| Tarmac Works | 327 | ~0 % (0/10) | 29 «otros» bien separados |
| Inno Models | 108 | ~0 % (0/10) | 35 sin año |
| M2 Machines | 116 | **27 %** (muestra 5/10) | nombre = referencia, serie = otra referencia |
| Majorette | 42 | 10–30 % dudosa | año/serie incoherentes; 0 páginas que no sean coches |
Búsquedas de basura: 0 nombres con wikitexto (`[[`, `{{`, `<`), 0 con prefijo `Category:/User:/Template:/File:/List of`, 0 años fuera de 1950–2028.

## Textos legales (diff de `lib/legal.ts`, fecha 2026-12-06 → 2026-12-10; sin revisión de abogado, según 678cb75)
Cuatro párrafos cambiados, cada uno en español e inglés:
1. **Marcas e independencia.** Antes: «Hot Wheels es una marca de Mattel». Ahora: «Hot Wheels y Matchbox son marcas de Mattel, Inc.; las demás marcas de coches en miniatura que aparecen (Tomica, Mini GT, Majorette y otras) pertenecen a sus titulares. [El sitio] es un proyecto independiente hecho por coleccionistas, sin afiliación, patrocinio ni respaldo de Mattel ni de ninguno de esos fabricantes. Los nombres y marcas de los coches se usan solo para identificar los productos.»
2. **Contenido del catálogo.** Antes: datos e imágenes de la Hot Wheels Wiki. Ahora: de «wikis de Fandom mantenidas por la comunidad (Hot Wheels Wiki, Matchbox Wiki, Tomica Wiki y las de las demás marcas)», bajo CC BY-SA con enlace a la fuente en cada ficha, y se añade: «Las fichas que añaden los coleccionistas van marcadas como tales y sin foto del catálogo.» El segundo párrafo (titulares de derechos, enlace «Denunciar») no cambia. Ojo con los hallazgos 4 y 6: la promesa de «Denunciar» y de «marcadas como tales» solo se cumple a medias hoy.
3. **Quién los ve (privacidad).** Las fotos del catálogo se cargan «de los servidores de las wikis de Fandom de donde sale el catálogo» (antes, solo de la Hot Wheels Wiki), con la misma frase de que reciben la IP del usuario y de que no se les envía cuenta ni página.
4. **Fecha de actualización** a 2026-12-10.
No se ha tocado el resto de los textos (términos, cookies). No dice nada de qué licencia tiene el texto que escribe un coleccionista en una ficha pública ni de que esa ficha es visible para todos; Miguel puede querer una frase.

## A decidir por el productor
Arreglar 1–6 (obligatorios) y 8; 7 y 9 son avisos. Después de 2 y 3 reimportar esas marcas y actualizar los recuentos de `FUENTE.md` y `entrega.md`. Segunda ronda con solo esos puntos.
