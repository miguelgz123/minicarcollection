# Mejores vías y servicios de pago para el 3D de la portada (11 coches)
fecha: 2026-12-06 · para: decisión de Miguel «mejorar el 3D es urgente» (plan C1–C7, T-5005 abogado)

Método: skill `investigacion-web` + `investigacion.md`. Solo lectura de páginas públicas; sin altas, formularios, descargas ni contactos. Todas las fuentes se consultaron el **2026-12-06** (las de reventa o comparativas con interés comercial se marcan). Precios en USD salvo que se diga; IVA no incluido salvo que se diga. «Sin verificar» = no comprobado en fuente fiable.

## 1. Resumen y recomendación

1. **Portada (11 coches, máxima calidad):** no gastar aún en nada grande. Primero una **prueba de ~25–50 USD con el F50 y sus 6 vistas** en 3–4 generadores multivista; el candidato principal es **Hyper3D Rodin Gen-2.5** (hasta 5 imágenes, PBR, quads, hasta 200K quads) y el segundo **Tencent Hunyuan 3D (HY3D 3.6, API de Tencent Cloud)** (frontal + hasta 7 vistas, PBR, 2K–8K, ~0,7–1,5 USD por coche).
2. Ningún servicio de IA tiene hoy una comparativa independiente con coches (no la he encontrado); la calidad en superficies duras y pintura brillante es **hipótesis hasta probar**.
3. Si la prueba da geometría buena pero acabado mejorable: **IA como base + retoque por un modelador** (limpieza de malla y materiales). Presupuesto orientativo bajo (ver tabla), pendiente de presupuestos reales.
4. Si la IA no llega: **escanear el coche físico como splat** (Postshot o KIRI Pro, ~80 USD/año), que reproduce bien el brillo y el expositor ya lee `.spz`. Exige tener los 11 coches y es el único camino que no «inventa» la cara oculta.
5. **Modelar desde cero por encargo** es lo más caro (un dato suelto: 600–800 USD por coche en Fiverr, ~7–9 mil USD por 11) y no garantiza el casting Hot Wheels.
6. **Modelos hechos del coche real** (CGTrader desde ~17–20 USD): baratos, pero son el coche real, no el casting, y con riesgo de marca (editorial). No sirven para la portada.
7. **Catálogo a escala (C7):** API de bajo coste por modelo: **Hunyuan 3D vía Tencent Cloud** (≈0,4–0,9 USD con PBR) o **Tripo API** (0,20–0,30 USD multivista, según su página de desarrolladores). Con una sola foto, la calidad será la actual: no compensa.
8. **Coche del usuario (C6, automático):** API pay-per-use sin suscripción: Tripo API o Hunyuan 3D (Tencent). Rodin vía fal.ai (0,40 USD) también tiene API; Meshy exige plan Pro (19 EUR/mes) y Rodin propio exige Business (120 USD/mes).
9. **Riesgo legal:** no resuelto por ningún servicio de IA; marcas de coche y diseño del casting siguen siendo de terceros. Para el abogado de T-5005 (ver §6). No es asesoría legal.
10. **Aviso UE:** los pesos abiertos de Hunyuan3D excluyen UE/UK/Corea en su licencia; la API de Tencent Cloud es la vía limpia, pero **sus condiciones de uso comercial de la salida están sin verificar**.

## 2. Tabla comparativa

Coste «11 coches» = 11 × coste por coche con una sola generación buena; en la práctica cuenta 2–4 intentos por coche (multiplicar). Calidad en coches: **sin verificar** salvo que se diga.

| Vía / servicio | Calidad esperada en coches | Entrada | Salida | Coste por coche / total 11 | Plazo | Licencia / dueño | Fuente (consultado 2026-12-06) |
|---|---|---|---|---|---|---|---|
| **Hyper3D Rodin Gen-2.5** (API vía fal.ai) | Reseñas lo dan fuerte en «hard surface» y quads; **sin ejemplos de coches** | Hasta 5 imágenes (multivista) | GLB/USDZ/FBX/OBJ/STL; PBR; quads 4K–200K, triángulos hasta 2M | 0,40 USD (+0,80 con HighPack = 1,20) · 11 coches: 4,4–13,2 USD (×intentos) | Minutos (sin verificar) | Web propia: plan Creator 30 USD/mes «unlimited export and any use»; Business 120 USD/mes incluye licencia comercial y API; dueño de la salida no indicado. Vía fal.ai: sin verificar | https://fal.ai/models/fal-ai/hyper3d/rodin/v2.5/llms.txt · https://hyper3d.ai/pricing · https://help.scenario.com/articles/3791851266-rodin-hyper3d-gen-2-5-models-the-essentials |
| **Tencent Hunyuan 3D (HY3D 3.6 / 3.1)**, API Tencent Cloud | Se vende como lo más completo en vistas; **sin ejemplos de coches** | Frontal + hasta 7 vistas (3.6, publicación 27-nov-2026) | OBJ/GLB (+STL, USDZ, FBX); PBR (metal, rugosidad, normal); textura 2K/4K/8K; 1.000–2.000.000 caras | Docs Tencent: textura 25 cr + multivista 10 + PBR 10 = 45 cr; paquete 1.000 cr = 15 USD → ≈0,68 USD; pospago 0,02 USD/cr → 0,90. Artículo i-SCOOP: hasta 1,50 USD multivista con textura (contradice; ver §5) · 11 coches: ~8–17 USD | Segundos–minutos (sin verificar) | Pesos abiertos: excluyen UE/UK/Corea. API: por condiciones de Tencent Cloud International; uso comercial y dueño: **sin verificar** | https://www.tencentcloud.com/document/product/1284/75281 · https://www.i-scoop.eu/tencent-hy3d-3-6/ · https://huggingface.co/tencent/Hunyuan3D-2/blob/main/LICENSE (vía buscador) |
| **Tripo** (H3.5 / P2.0 / P1 multivista) | Tópico: «topología limpia»; **sin ejemplos de coches** | P1 multivista: 2–4 imágenes | GLB etc.; PBR/HD textura según opciones | Su página de desarrolladores: multivista 0,20–0,30 USD, textura 0,10–0,30. Revendedores: 1,52 USD (Cut.pro, 85 cr). Contradictorio · 11 coches: 3–17 USD | Sin verificar | Web/blog propios: licencia comercial en planes de pago, queda asociada al modelo; plan gratuito: no comercial. Enterprise API aparte | https://developers.tripo3d.ai/ · https://cut.pro/en/models/tripo-p1-multiview-to-3d · https://www.tripo3d.ai/blog/ai-3d-commercial-use-license (vía buscador) |
| **Meshy** (7.5 / 7.1 / 6) | Mejor en texturas; «ensamblados complejos, difícil» (comparativa de afiliados) | Multi-Image to 3D (nº máx. de imágenes: sin verificar) | GLB etc.; PBR; hasta 8K | API: 30 cr (textura 2K/4K) o 35 (8K) por modelo; plan Pro 19 EUR/mes con 1.000 cr (≈33 modelos) · 11 coches: ≈330–385 cr, cabe en un mes de Pro | Sin verificar | Planes de pago: uso comercial total y «You own the output» (su doc). Gratuito: CC BY 4.0 | https://docs.meshy.ai/en/api/pricing · https://docs.meshy.ai/en/webapp/pricing · https://meshy.ai/pricing |
| **Hitem3D (Sparc3D)** | Orientado a geometría muy fina (voxel 1536³); sin ejemplos de coches | 1–4 imágenes (frontal, trasera, izq., der.) | Malla/GLB con textura según versión | fal.ai: 0,50–0,90 USD (v2.x/1536 pro) · 11 coches: 5,5–10 USD | Sin verificar | Uso comercial en planes de pago, atribución en gratuito (fuente secundaria): sin verificar | https://fal.ai/models/hitem3d/hi3d/multi-view-to-3d · https://docs.scenario.com/get-started/generation/3d-model-generation/3d-model-generation-hitem3d |
| **Kaedim** | Servicio con revisión humana; sin ejemplos de coches | Imágenes | Malla | Fuentes dispares (Starter 22–29 USD/mes con 10–50 modelos; o Indie 400 USD/mes con 20 créditos); página oficial: prueba 7 días 50 USD | Sin verificar | Sin verificar | https://kaedim3d.com/plans · https://www.costbench.com/software/ai-3d-generation/kaedim/ |
| **Luma Genie / CSM** | Genie de texto a 3D: una fuente dice cerrado el 1-ene-2026 (sin confirmar oficialmente). CSM: sin precios fiables (una fuente dice adquirido por DeepMind) | — | — | No recomendable hoy | — | — | https://fast.io/resources/luma-ai-review-2026/ · https://costbench.com/compare/csm-vs-luma-genie/ |
| **Escaneo propio del coche real**: KIRI Engine Pro (splat 3DGS, PBR, objetos sin textura), Polycam, Postshot, Luma capture, Scaniverse/RealityScan (sin verificar) | Splat: brillo bien reproducido en general, pero **objeto de ~7 cm, pintura espejo y cristales son el caso difícil** (literatura de splatting reflectante). Malla fotogramétrica: necesita espray matificante (pierde el color, hay que repintar la textura) | 100–300 fotos con plato giratorio y luz suave | Splat `.ply` → `.spz` (ya hay herramienta); malla `.glb` | KIRI Pro 79,99 USD/año; Polycam: precios contradictorios (12–27 USD/mes); Postshot: tiene versión de pago con comercial/PLY/SPZ (importe: sin verificar). Coches: **hay que tenerlos** (precio de los 11: sin verificar). Total software: ~80–100 USD | ~1–3 h por coche con captura y entrenamiento (estimación mía, sin verificar) | Es nuestro: fotos propias. Postshot: licencia comercial en tarifa de pago | https://www.kiriengine.app/pricing · https://www.kiriengine.app/blog/kiri-engine-basic-vs-pro · https://activation.jawset.com/shop/pricing · https://forum.playcanvas.com/t/gaussian-splatting-mcmc-method/40962 · https://arxiv.org/html/2501.11020v1 · https://www.3dscanstore.com/blog/3d-scanning-reflective-objects |
| **Escaneo profesional de objetos pequeños** (luz estructurada/láser) | Alta en geometría; la pintura brillante exige espray | El coche físico (envío) | Malla; textura depende | Orientativo 150–500 USD (simple) y 250–1.200 USD/objeto (guías de proveedores), 11 coches: ~1.650–13.000 USD. Poco apropiado para web | Sin verificar | Normalmente del cliente | https://framesixty.com/3d-scanning-services/ · https://www.artec3d.com/learning-center/3d-scanning-cost |
| **Encargo a modelador** (CGTrader Modelry, Fiverr, Upwork, estudios) | Alta si el modelador es bueno; depende de las fotos de referencia | 3+ vistas / planos | GLB optimizado, PBR | CGTrader: desde 60 USD/modelo (precio base, coche: presupuesto aparte). Fiverr: muchos gigs a «consultar»; dato suelto 600–800 USD; «hasta 50 USD» es nivel básico. 11 coches: sin presupuesto real (orden de magnitud 7–9 mil USD si el dato suelto vale) | Días–semanas por coche (sin verificar) | Contrato: pedir cesión de derechos y entrega de fuentes | https://www.cgtrader.com/blog/need-a-special-3d-model-request-it · https://arsenal.cgtrader.com/faq-category/plans-pricing · https://fiverr.com/faithsod/create-high-quality-3d-car-models |
| **Modelos hechos del coche real** (CGTrader, TurboSquid, Sketchfab) | Detallados, pero **coche real**: proporciones, ruedas, decoración y escala distintas del casting Hot Wheels | — | FBX/GLB/OBJ, PBR 4K | Ej.: F50 1995 a 20 USD (licencia «Royalty Free No AI») y otra a 17 USD (STL). 11 coches: ~200–400 USD (supuesto, solo hay dato del F50) | Inmediato | Cada ficha manda. «Editorial» no permite uso comercial. «Standard» excluye marcas/logos/diseños de terceros | https://www.cgtrader.com/3d-models/car/sport-car/frrari-f50-1995-car · https://help.sketchfab.com/en/articles/16152225-store-license-usage-faq · https://www.turbosquid.com/help/en/articles/9937423-royalty-free-license-faq |

## 3. Notas por vía

**Generadores de IA.** Las comparativas encontradas son de afiliados o de revendedores (3D AI Studio, Krea, Medium) y no incluyen coches; colocan a Rodin primero en fidelidad, a Tripo en topología y a Meshy en texturas. Hunyuan se presenta como el más barato. Tómalo como pista, no como prueba (https://www.krea.ai/blog/best-ai-3d-model-generators-2026, https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/best-image-to-3d-tools-2026). Lo que sí está comprobado en fuente primaria: cuántas vistas acepta cada uno, formatos, PBR y precio por llamada. Lo que más ayudará con el F50: usar las 6 vistas reales (frontal, trasera, lateral, cenital, inferior, tres cuartos), así el modelo no inventa la cara oculta (la queja actual).

**Peso de la web (<3 MB).** Todos devuelven GLB pesado. Hay que decimar y comprimir (Draco/meshopt + KTX2); una malla de 50K triángulos con texturas 2K comprimidas cabe, sin verificar. Pedir en la API ~50K–100K triángulos desde el principio.

**Escaneo del coche físico.** Problemas conocidos: reflejos que confunden a la fotogrametría; el espray matificante lo resuelve pero tapa el color (hay que rehacer la textura a mano) y el splat sin espray es el atajo; en splatting, Postshot en modo MCMC funcionó mejor en superficies pulidas según un usuario (opinión de foro, confianza baja). Dificultad específica del juguete de 7 cm: enfoque macro y profundidad de campo (sin verificar en fuente). **Implica tener los 11 coches (o al menos el F50) en mano: lo haría Miguel.**

**Foto de entrada y licencia de la foto (importante).** `docs/hoja-de-ruta.md` §9 dice que las fotos de la wiki se enlazan y no se almacenan (CC BY-SA, cada foto con su licencia). Subir esas fotos a un generador de terceros y guardar el modelo resultante es una obra derivada de fotos ajenas: **no lo hagas con fotos de la wiki sin que lo revise el abogado**; para la portada usar fotos propias o con permiso (las 6 vistas del F50: confirmar su origen; no lo he comprobado).

## 4. Plan de prueba barato (antes de gastar en grande)

**Coche:** Ferrari F50 (`data/3d/refs/f50/`: frontal, trasera, lateral, cenital, inferior, delantera34).
**Servicios y coste estimado (pago por uso, sin suscripción cuando se pueda):**

| Prueba | Cómo | Coste estimado |
|---|---|---|
| A. Rodin Gen-2.5 | Vía API en fal.ai (cuenta con saldo), 5 vistas, High y HighPack, 3 intentos | ~4 USD |
| B. Hunyuan 3D (3.6 o 3.1) | Cuenta Tencent Cloud International con el paquete mínimo de 1.000 créditos (15 USD; hay 200 créditos gratis en la API Profesional, caducan al año) | ~15 USD (los créditos sobran para ~20 intentos) |
| C. Tripo multivista (P1/H3.5) | Plataforma de desarrolladores, pago por uso | ~3 USD |
| D. Hitem3D v2.x 1536 pro | fal.ai | ~3 USD |
| E. (opcional) Meshy Pro un mes | 19 EUR, Multi-Image | ~20 EUR |
| F. (opcional, solo si hay F50 físico) Splat con KIRI Pro o Postshot | 150–200 fotos con móvil + plato giratorio, luz difusa, sin espray | ~0–30 USD (KIRI anual 79,99 USD) |

**Total A–D ≈ 25 USD; con E y F ≈ 50–70 USD.** Reparto de altas: ver §7.

**Cómo juzgar la calidad** (misma ficha para cada resultado, mirándolo en el expositor real con `model-viewer` y con el GLB comprimido a <3 MB):
1. Silueta y proporciones frente a las vistas lateral y cenital (superpuestas): ¿ruedas redondas, alerón recto, distancia entre ejes igual?
2. Bordes de panel, tomas de aire, rejillas y faros: ¿nítidos o derretidos?
3. Cristales y llantas: ¿separados de la carrocería o fusionados?
4. Cara oculta y bajos: ¿coincide con trasera e inferior?
5. Pintura: PBR con metalizado/brillo creíble bajo la luz del expositor, sin hornear reflejos en la textura.
6. Ruido y peso: triángulos tras decimar, tamaño final en MB, tiempo de carga en móvil.
7. Puntuación 0–5 en cada punto; **umbral**: ≥4 de media y ningún 0–1 para aprobar. Comparar con el TripoSR/Idol actuales como referencia mínima. Anotar cuántos intentos hicieron falta (coste real por coche = coste × intentos).

**Decisión tras la prueba:** gana el que cumpla el umbral al menor coste real; si ninguno lo cumple, pasar a IA + retoque por modelador (pedir presupuesto del F50 a 2–3 modeladores con las mismas 6 vistas) o a escaneo del coche físico.

## 5. Contradicciones y huecos

- **Precio de Hunyuan 3.6:** documentación de Tencent (créditos 25+10+10 con textura, multivista y PBR) da ≈0,68–0,90 USD; el artículo i-SCOOP da de 0,50 a 1,50 USD según vistas y textura. No elijo: depende de la versión (3.0/3.1/3.6) y la consola; mirarlo en la consola al hacer la prueba.
- **Precio de Tripo:** su página de desarrolladores da 0,20–0,30 USD multivista; revendedores dan 1,52 USD (Cut.pro) o 100 créditos (3D AI Studio). La página oficial de precios dio 403 (no se salta).
- **Licencia comercial de Rodin:** la web oficial la liga a Business (120 USD/mes) pero Creator dice «uso ilimitado»; una guía de terceros dice que hasta el plan gratuito la tiene. Contradicción sin resolver; el contrato manda.
- **Polycam y Kaedim:** cada fuente da un precio distinto; no hay cifra fiable.
- **Calidad en coches:** ninguna comparativa independiente de coches con IA. Todo lo que dicen «la calidad» son reseñas generales o de afiliados.
- **Hueco:** precio real de modelar un casting Hot Wheels por encargo (no hay presupuestos), servicios profesionales de escaneo de objetos de 7 cm con fotogrametría, y plazos de generación de los servicios.
- **Dato sospechoso:** ninguna página consultada pedía acciones raras. Los resultados de buscadores incluyeron anuncios de reventa (3D AI Studio, Cut.pro) con interés comercial.

## 6. Riesgos legales (para el abogado de T-5005; no es asesoría legal)

| Hecho | Fuente | Confianza |
|---|---|---|
| TurboSquid: no licencia marcas ni «trade dress» de terceros salvo que lo diga; el comprador debe despejar esos derechos. Un modelo de coche puede llevar logos, marcas y diseño ornamental protegidos. | https://www.turbosquid.com/help/en/articles/9937423-royalty-free-license-faq | Alta (primaria) |
| Sketchfab: licencia «Editorial» no vale para uso comercial; «Standard» no puede incluir marcas, logos o diseños con derechos de otro. | https://help.sketchfab.com/en/articles/16152225-store-license-usage-faq | Alta |
| Ford y GM exigen condiciones propias en TurboSquid (aprobación, usos permitidos). Ferrari/Lamborghini/Porsche: no he encontrado su política en marketplaces. | https://www.turbosquid.com/help/en/articles/9937458-ford-license-restrictions · https://www.turbosquid.com/help/en/articles/9937496-general-motors-license-legal | Media |
| España (Alicante, 2023, tribunal de marca de la UE): carrocería del Ferrari 488 GTB tratada como obra de arte aplicado; copiarla con escáner e impresión 3D puede infringir marca y derechos de autor. | https://legalblogs.wolterskluwer.com/trademark-blog/the-alicante-appellate-court-ruled-that-ferrari-488-gtb-is-a-work-of-art-in-case-there-was-ever-any-doubt-the-3d-printing-of-derivative-bodyworks-to-be-installed-on-original-cars-may-entail-trade-mark-and-copyright-infringement/ | Media (blog jurídico) |
| Ferrari mantiene su marca de forma del 250 GTO solo para «juguetes y coches a escala» (tras impugnación por falta de uso). | https://sports-entertainment.brooklaw.edu/sports/trademark-turbocharge-accelerating-innovation-and-protecting-legacy/ | Media |
| Ferrari demandó a GTA IV por el coche «Turismo» y perdió: el juez no vio copia de rasgos esenciales. | https://www.yorku.ca/osgoode/iposgoode/?p=40269 | Media |
| Mattel: no he encontrado una política publicada sobre modelos 3D de aficionados; sus términos reservan los derechos y hay retiradas de modelos 3D con «Hot Wheels» en el nombre (foro, anécdota). | https://corporate.mattel.com/terms-conditions · https://forum.bambulab.com/t/they-will-delete-the-models-and-not-give-a-chance-to-fix-the-word-hotwheel/247445 | Media / baja |
| Hunyuan3D de pesos abiertos: licencia excluye UE, UK y Corea del Sur. | https://huggingface.co/tencent/Hunyuan3D-2/blob/main/LICENSE | Media (vía buscador) |

Preguntas para el abogado: (a) mostrar en 3D el casting de Mattel con su decoración (logos de marca de coche incluidos) en una web comercial; (b) uso de marcas de coche en el nombre y en el 3D; (c) fotos de la wiki como entrada; (d) condiciones de salida de Tencent, Tripo, Rodin y Meshy; (e) licencia de los modelos de marketplace.

## 7. Qué necesitaría Miguel (lo haría él)

1. Decidir presupuesto de la prueba (≈25 USD; tope 70 USD con E y F). Pago: tarjeta; **N3** en `estado/para_miguel.csv` (siguiente id libre del tramo T-5000+).
2. Altas y pagos (yo no las hago): cuenta en **fal.ai** con saldo (Rodin, Hitem3D); cuenta **Tencent Cloud International** con paquete de 15 USD (comprobar facturación/IVA); cuenta **Tripo** (desarrolladores); opcional **Meshy Pro** (19 EUR/mes).
3. **Confirmar de dónde son las 6 fotos del F50** y que se pueden enviar a terceros; si no, hacer fotos propias del juguete.
4. **Tener el F50 físico** (y luego los otros 10) si se quiere escaneo; prever plato giratorio, luz difusa y espray matificante opcional (≈ pocas decenas de EUR, sin verificar). Coste de comprar los coches: sin verificar.
5. Pedir 2–3 presupuestos de modeladores (CGTrader Modelry; Fiverr/Upwork) con las 6 vistas: solo pidiendo presupuesto, sin comprar; contacto externo = N2.
6. Entregar al abogado de T-5005 las preguntas del §6.
7. Revisar los términos de cada servicio antes de pagar (ownership, uso comercial, retención de datos).

## 8. Sin verificar

- Calidad real en coches de todos los generadores; plazos de generación.
- Nº máximo de imágenes de Meshy y Hitem3D multivista; límites de Tripo.
- Polycam, Scaniverse y RealityScan (no consultados en fuente primaria); precio de Postshot.
- Condiciones de uso y propiedad de la salida de la API de Tencent, de Rodin vía fal.ai y de Tripo API.
- Precio y plazo reales de un modelador para un casting Hot Wheels; precio de escaneo profesional de objetos de 7 cm.
- Origen y licencia de las 6 fotos del F50.
- Peso final bajo 3 MB con cada resultado.
