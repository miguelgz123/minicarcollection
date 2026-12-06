# Prueba 1 del 3D: Ferrari F50 en cinco generadores (fal.ai, 2026-12-06)

Mismas vistas para todos (`trabajo/3d/f50-entrada/`: cinco generadas con Gemini y la de tres cuartos delantera, que es la foto original). Cada modelo, una sola generación, sin repetir. Se comparan en el mismo visor que usa la web (`model-viewer`), con la misma luz.

**Verlo:** con el servidor encendido, `http://localhost:3210/dev/3d-prueba1/` (botones para poner todos en el mismo ángulo). Los archivos están en `public/dev/3d-prueba1/` y `trabajo/_pruebas/3d-prueba1/` (ambos fuera de git).

## Resultado

Puntuación 0–5 con la ficha de `investigacion-servicios-3d.md` §4, mirando el modelo en pantalla grande desde tres cuartos delantera y trasera, lateral y bajos. Es mi valoración a ojo; la decisión de calidad es de Miguel (C4).

| | Silueta | Detalle (faros, tomas, líneas) | Ruedas y cristales | Cara oculta | Pintura | Media | Peso bruto | Coste |
|---|---|---|---|---|---|---|---|---|
| **Tripo H3.5** (4 vistas) | 5 | 5 | 5 | 4 (bajos planos negros) | 4,5 (brillante; cristal algo blanquecino) | **4,7** | 146 MB · 4,9 M triángulos | por créditos (sin importe exacto) |
| **Meshy 6** (4 vistas) | 5 | 4 | 3 (llantas blancas lisas) | 4 | 3,5 (semimate) | **3,9** | 10,8 MB · 100 K | 0,40 $ |
| **Rodin 2.5** (5 vistas) | 5 | 4 | 4 | 4 | 2,5 (mate, como plástico: le quité los brillos con `texture_delight`) | **3,9** | 12,9 MB · 150 K | 0,40 $ |
| **TRELLIS 2** (1 foto) | 4 | 4 | 4 | 3 | 4,5 (metalizado muy realista, con algún reflejo horneado) | **3,9** | 10,8 MB · 287 K | ~0,05–0,10 $ |
| **Hunyuan 3D 3.1 Pro** (6 vistas) | 3 (trasera deformada, morro blando) | 2,5 (faros casi perdidos) | 5 (llantas cromadas muy buenas) | 3 | 4,5 | **3,6** | 49 MB · 300 K | por unidades (sin importe exacto) |
| Actual (TripoSR local, 1 foto) | 2 | 1 | 1 | 1 | 1 | 1,2 | 2,4 MB | — |

**Ganador: Tripo H3.5 multivista.** Es el único que pasa el umbral (media ≥ 4 y nada por debajo de 2). Parece el juguete: ruedas de Hot Wheels con su llanta, líneas de puertas, tomas laterales, pilotos, tapa del motor y escudo nítidos.

**Segundo nivel, muy parejos:** Meshy y Rodin tienen la mejor geometría limpia; a Rodin le falta el brillo por el ajuste que elegí (se puede repetir sin `texture_delight`). TRELLIS 2 es sorprendente para una sola foto y casi gratis: buen candidato para el catálogo grande (C7) y para el coche del usuario (C6).

## Coste de la prueba

Rodin 0,40 $ + Meshy 0,40 $ + TRELLIS ~0,05–0,10 $ + Hunyuan y Tripo (fal no da el importe por trabajo; por la tarifa, del orden de 0,5–1,5 $ cada uno). **Total estimado: 2–4 USD.** El importe exacto está en el panel de facturación de fal.

## Lo que falta para ponerlo en la portada

1. **Peso.** El de Tripo pesa 146 MB (4,9 millones de triángulos y texturas 4K). Hay que reducirlo a unos 100 K triángulos y comprimir las texturas para que quede por debajo de 3 MB. Dos caminos:
   - Instalar `@gltf-transform/cli` como herramienta de desarrollo (no tuve permiso para instalarla; lo decide Miguel).
   - O repetir en Tripo con `face_limit` (p. ej. 100 000) y textura `standard`, que ya sale mucho más ligero (unos 0,5–1 $ más).
2. **Fotos de entrada.** Cinco de las seis vistas son de Gemini. Con fotos reales del juguete (frontal, trasera, los dos laterales, cenital y tres cuartos, fondo liso) el resultado será más fiel, sobre todo en la cara oculta.
3. **Bajos.** Tripo no recibe vista inferior: los deja negros y planos. En la portada casi no se ven.
4. **Orientación.** Cada generador entrega el coche mirando a un lado distinto: al montarlo en el expositor hay que girarlo (se hace una vez por coche).

## Siguiente paso propuesto

Repetir con Tripo para los 11 coches de portada (≈ 11 × 0,5–1,5 $ ≈ 6–17 $, más algún reintento), con el peso ya limitado, y montarlos en el expositor. Antes conviene probar el F50 con fotos reales si Miguel puede hacerlas.

# Prueba 2: mejorar Tripo para que se parezca más a las fotos (2026-12-06 15:00)

Miguel elige Tripo y pide que se parezca más a las imágenes. Dos intentos más en fal (máximo acordado unos 2 USD) y un ajuste local gratis:

| Versión | Qué cambia | Resultado | Peso |
|---|---|---|---|
| Tripo prueba 1 | vistas recortadas a cuadrado (el frontal salía ensanchado) y 4,9 M triángulos | referencia | 146 MB |
| **Tripo prueba 2, 4 vistas** | mismas vistas con **escala común** (misma altura del coche y misma línea de suelo), `texture_alignment: original_image`, tope de 300 K caras | misma calidad que la 1; proporciones casi idénticas (largo/alto 3,71 frente a 3,70; ancho/alto 1,61 frente a 1,62): Tripo ya acertaba. **Pesa 9 veces menos** | 16 MB · 299 K |
| Tripo prueba 2, solo la foto real | una sola imagen, la foto original de tres cuartos | **color** más fiel (rojo burdeos del juguete) pero carrocería ondulada y trasera inventada: **descartada** | 16 MB · 293 K |
| **Tripo prueba 2 + color de la foto** (recomendada) | la de 4 vistas con el color de la carrocería ajustado al de la foto real con `tools/3d/color-carroceria.py` (local, sin coste) y texturas a 2K | rojo más profundo y sin los brillos rosados horneados; ruedas y negros intactos | **10,9 MB** · 299 K |

Lo que aún no se parece a las fotos: el **cristal** sale blanquecino (en la foto es gris oscuro, viene de las vistas de Gemini) y los **bajos** siguen planos (no hay vista inferior en Tripo multivista).

Coste de la prueba 2: dos generaciones de Tripo (sin importe exacto en fal; estimado ≤ 2 USD). **Gasto acumulado estimado: 3–6 USD de los 10 €.**

Para la portada falta bajar de 10,9 MB a < 3 MB: reducir a ~100 K triángulos y comprimir (herramienta `@gltf-transform/cli`, sin instalar; o pedir a Tripo `face_limit` 100 000 en la próxima tanda).

Ver: `http://localhost:3210/dev/3d-prueba1/tripo.html`.

# Prueba 3: igual que el Hot Wheels con las seis fotos (2026-12-06, sin coste)

Miguel pide centrarse en las fotos de todos los ángulos, sobre todo **los bajos**, para que sea igual que el juguete. Todo se hace en local sobre el modelo de Tripo de la prueba 2 (sin gastar en fal):

1. `tools/3d/proyectar-vistas.py`: cada cara toma el color de la foto que la ve de frente (lateral y su reflejo para el otro costado, frontal, cenital, inferior), con prueba de visibilidad, fundido en los bordes, sin copiar los reflejos blancos de las fotos y sin costuras.
2. Foto lateral con las **ventanillas oscurecidas** antes de proyectar (en la de Gemini salen blancas; en las reales son gris ahumado): `trabajo/3d/f50-fotos-v3/lateral.jpg`. Se detectan como los huecos blancos encerrados por la silueta del coche.
3. `tools/3d/color-carroceria.py --quitar-brillos 40 --rugosidad-pintura 0.28`: color de la carrocería de la foto real, reflejos horneados de Tripo quitados y pintura con brillo de barniz (Tripo la dejaba como un espejo).
4. `tools/3d/proyectar-bajos.py`: **chasis de la foto inferior** (placa «MATTEL INC.», «HW F50», logo de Hot Wheels, mecánica), orientado por la geometría (el alerón marca la trasera) y con el texto al derecho; plástico mate.

Resultado (`public/dev/3d-prueba1/tripo10-final.glb`, 11,6 MB): los dos costados iguales y como la foto lateral (ruedas grises de cinco radios, faldón rojo, escudo), cristales ahumados, chasis igual que la foto inferior. Las zonas claras que se ven en algunos bordes son reflejos del entorno del visor, no están en la textura (comprobado con una vista plana de la textura, `trabajo/3d/textura-plana.py`); al montarlo en la portada se ajusta la luz.

Pendiente: la trasera no tiene foto pura (solo tres cuartos) y sigue con la textura de Tripo; bajar a < 3 MB; repetir la cadena con los otros 10 coches cuando haya vistas.

Cadena completa (sin coste):
```
python tools/3d/proyectar-vistas.py tripo.glb carpeta-fotos paso1.glb --inicio 0.35 --pleno 0.75
python tools/3d/color-carroceria.py paso1.glb foto-real.png paso2.glb --max-tex 2048 --quitar-brillos 40 --rugosidad-pintura 0.28
python tools/3d/proyectar-bajos.py paso2.glb carpeta-fotos/cenital.jpg carpeta-fotos/inferior.jpg final.glb
```

# Prueba 4: vuelta a la versión buena + solo los bajos (2026-12-06, sin coste)

Miguel: la versión 3 «lo has empeorado mucho». Comprobado en el visor: la pintura sale manchada y borrosa. Proyectar las fotos de Gemini (menos detalle y no alineadas al milímetro con la malla) borra el detalle nítido que Tripo ya traía en su textura (líneas, tomas, faros). **Lección: no se proyectan fotos encima de la textura de Tripo; solo se tocan las zonas que Tripo no ve (los bajos).**

Versión 4 (`public/dev/3d-prueba1/tripo12-bajos.glb`, 11,3 MB): la de la prueba 2 + color, intacta, con **solo los bajos** pintados con la foto inferior (`tools/3d/proyectar-bajos.py`). El script ahora solo copia lo que es coche en la foto (silueta erosionada, sin fondo blanco ni sombras grises), porque en un costado se colaba una franja gris.

```
python tools/3d/color-carroceria.py tripo.glb foto-real.png paso1.glb --max-tex 2048
python tools/3d/proyectar-bajos.py paso1.glb carpeta-fotos/cenital.jpg carpeta-fotos/inferior.jpg final.glb
```

`tools/3d/proyectar-vistas.py` queda guardado pero no se usa en la cadena.

# Prueba 5: generadores nuevos de fal (2026-12-06, OK de Miguel: «Sí, los dos»)

Miguel, sobre la versión 4: «el bajo está mal hecho y los logos también, además los brillos no me acaban». Dos generadores que no habíamos probado, con las mismas vistas ya subidas (trabajos en `prueba1-trabajos.md`, prueba 5):

| | Resultado | Peso |
|---|---|---|
| **Hunyuan 3D 3.6** (frontal + derecha, izquierda, cenital, **inferior** y tres cuartos; PBR, 4K) | **El mejor hasta ahora.** Carrocería limpia y brillante como un juguete de metal, alerón, tomas, pilotos, rejilla del motor, escudo y ruedas grises de cinco radios nítidos. Es el único que **modela el relieve del chasis** (ejes, largueros, mecánica). Fallos: pinta la base del color de la carrocería, faros con un dibujo raro y cristal claro. | 16 MB · 300 K caras |
| Hi3D 3.0 calidad máxima (3 vistas; no admite cenital ni inferior) | Descartado: mancha blanca sobre el capó, llantas blancas, bajos lisos. | 16 MB |

Ajuste local (gratis): `tools/3d/bajos-plastico.py` pasa a plástico negro mate la base (caras que miran abajo y son del color de la carrocería), sin tocar la forma ni el resto de la textura → `public/dev/3d-prueba1/hunyuan36-bajos.glb` (15,4 MB). **Recomendado como base.**

Lo que sigue sin estar: los textos del chasis (ningún generador escribe letras pequeñas; la foto inferior es de Gemini), los faros y el cristal claro, el peso (< 3 MB para la portada).

Coste: dos generaciones; fal no da el importe por trabajo (estimado 2–3 USD). **Gasto acumulado estimado: 5–9 USD de los 10 €**; el importe exacto está en el panel de fal.
