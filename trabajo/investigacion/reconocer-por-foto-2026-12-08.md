# ¿Cuál es la forma más barata y fiable de saber qué coche es por una foto?
fecha: 2026-12-08 · para: escáner de la app móvil (plan §0, C9–C11)

## Respuesta corta
- Con IA por API, una foto cuesta unos 0,04 céntimos de dólar con el modelo más barato: 1.000 fotos, 0,39 $. El precio no decide; decide si acierta.
- En blíster sale gratis: el móvil lee el código del cartón. En nuestro catálogo, el código deja 5 coches o menos en el 82 % de los casos y uno solo en el 51 %.
- El buscador propio por parecido no cuesta por foto, pero hay que procesar 48.168 fotos de la wiki (hoy solo se enlazan) y los estudios dicen que confunde piezas casi iguales.
- Propuesta: código en el móvil → IA por API para coches sueltos → buscador propio más adelante, con fotos de usuarios que den permiso.

## Coste por 1.000 fotos (cálculo propio, sin IVA)
Supuesto: foto de 1000×750 (972 fichas en Claude) + instrucciones = 1.400 de entrada y 500 de salida. Los otros proveedores cuentan las imágenes de otra forma: su cifra es orientativa. Se medirá en la prueba.

| Opción | Entrada / salida por millón | 1.000 fotos |
|---|---|---|
| Leer el código del cartón en el móvil | — | 0 $ |
| Gemini 2.5 Flash-Lite | 0,10 / 0,40 $ | 0,34 $ |
| **Claude Haiku 5.5** | 0,10 / 0,50 $ | **0,39 $** |
| GPT-5.4 nano (no confirmado que admita fotos) | 0,20 / 1,25 $ | 0,91 $ |
| Gemini 3.5 Flash-Lite | 0,30 / 2,50 $ | 1,67 $ |
| Claude Sonnet 5.5 | 2 / 10 $ | 7,80 $ |
| Claude Opus 5.5 | 4 / 20 $ | 15,60 $ |
| Buscador por parecido con Gemini Embedding 2 | 0,00012 $ por foto | 0,12 $ + 5,80 $ una vez por el catálogo |
| Buscador por parecido propio (DINOv2) | — | 0 $ por foto; corre en nuestro servidor |

## Al mes, con 20 fotos por usuario y sin contar las que resuelva el código
| Usuarios activos | Fotos | Solo Haiku | Haiku y, en 1 de cada 5, Sonnet |
|---|---|---|---|
| 100 | 2.000 | 0,80 $ | 4 $ |
| 1.000 | 20.000 | 8 $ | 39 $ |
| 10.000 | 200.000 | 78 $ | 390 $ |

Meter una colección entera de 300 coches: 0,12 $ con Haiku; 0,59 $ con el repaso de Sonnet.

## Hallazgos
| Dato | Valor | Fuente (URL) | Consultado | Confianza |
|---|---|---|---|---|
| Precios de Claude; compra mínima 5 $, sin prueba gratis | tabla de arriba | https://platform.claude.com/docs/en/about-claude/pricing | 2026-12-08 | alta |
| Coste de una imagen en Claude | (ancho/28) × (alto/28), redondeando hacia arriba | https://platform.claude.com/docs/en/build-with-claude/vision | 2026-12-08 | alta |
| Precios de Gemini y de Gemini Embedding 2 | tabla de arriba | https://aistudio.google.com/docs/pricing | 2026-12-08 | alta |
| Gemini en apps para usuarios de la UE | solo con el servicio de pago, no con el gratuito | https://aistudio.google.com/docs/terms | 2026-12-08 | alta |
| GPT-5.4 nano | 0,20 / 1,25 $ | resumen de búsqueda de https://developers.openai.com/api/docs/pricing | 2026-12-08 | media |
| Buscar por parecido entre productos casi iguales | el mejor sistema del estudio, especializado, acierta el 58 % a la primera y el 74 % entre 5 | https://arxiv.org/abs/2603.17186 (autor ligado a una de las empresas evaluadas) | 2026-12-08 | media |
| DINOv2 | licencia Apache 2.0, código y pesos | https://github.com/facebookresearch/dinov2 | 2026-12-08 | alta |
| Leer texto y códigos de barras en el móvil con Capacitor | complementos de código abierto sobre ML Kit | https://capawesome.io/plugins/mlkit | 2026-12-08 | media |
| Apple rechaza apps que parecen una web, incluso con avisos y ubicación | casos contados por desarrolladores | https://developer.apple.com/forums/thread/806726 y otros | 2026-12-08 | media |
| Apps que ya lo hacen (HotScan, Diecast ID, Hot Wheels Value) | muy pocas valoraciones; su acierto no está comprobado | fichas de App Store | 2026-12-08 | baja |
| Códigos en nuestro catálogo | 46.404 coches con código válido: 51 % únicos, 82 % con 5 coches o menos. De 2010 en adelante lo tiene el 92 % | data/app.db | 2026-12-08 | alta |

## Contradicciones y huecos
- Nadie publica cuánto acierta la IA con coches 1:64. Lo difícil es la versión exacta (año, color, ruedas), no el modelo.
- No se ha encontrado si el código de barras distingue cada coche: se usa el código de 5 letras y números.

## Sin verificar
- Lectura del código a través del plástico y con reflejos.
- Condiciones de privacidad de cada proveedor para fotos de usuarios (antes de la beta).

## Añadido: modelos chinos abiertos y tope de 5 céntimos (pregunta de Miguel, 8 dic)
Mismo supuesto por foto (1.400 fichas de entrada y 500 de salida).

| Opción | Entrada / salida por millón | 1.000 fotos |
|---|---|---|
| Qwen3.5-9B en Prime Intellect | 0,0425 / 0,0625 $ | 0,09 $ |
| Qwen3.5-9B en DeepInfra | 0,08 / 0,12 $ | 0,17 $ |
| Qwen3.5-9B en Together | 0,17 / 0,25 $ | 0,36 $ |
| Qwen3-VL-8B en Parasail | 0,25 / 0,75 $ | 0,73 $ |
| Qwen en el PC de Miguel (RTX 3060, 12 GB) | solo luz | 0 $ de API |

- Licencia Apache 2.0 en los dos: permite uso comercial. Fuentes: https://huggingface.co/Qwen/Qwen3.5-9B y https://huggingface.co/Qwen/Qwen3-VL-8B-Instruct (confianza alta). Precios: https://openrouter.ai/qwen/qwen3.5-9b y https://openrouter.ai/qwen/qwen3-vl-8b-instruct (media; varían por proveedor).
- Que Qwen3.5-9B lee imágenes sale del resumen de búsqueda de OpenRouter; falta comprobar que cada proveedor acepte fotos.
- OpenRouter no ofrece para ellos proceso dentro de la UE: revisar privacidad antes de usarlos con fotos de usuarios.
- Memoria: la versión comprimida de Qwen3-VL-8B ocupa 6,1 GB (registro de Ollama); cabe en la RTX 3060. Segundos por foto: sin medir.
- Tope de 5 céntimos: por foto se cumple de sobra (Haiku, 0,04 céntimos; la dudosa con repaso de Sonnet, 0,82). Por usuario al mes (20 fotos) también: 0,8 céntimos, o 3,9 con repaso.
- Servir la app desde el PC de casa no compensa: hay que tenerlo siempre encendido, y la luz de un PC en reposo (unos 60–100 W, estimado) ya cuesta más que la API con pocos usuarios.
- Orden de prueba: Qwen en local (gratis) → si no llega al listón, Qwen o Haiku por API.

## Primer ensayo con Qwen en local (8 dic)
Qwen3.5-9B comprimido (Q4_K_M, conversión de Unsloth) con llama.cpp b13071 en la RTX 3060. Guion: `tools/foto/probar.py`. Los archivos están en `data/ia/` (6,6 GB, fuera de git). Ninguna foto ha salido del PC.

- **11 coches de portada** (fotos limpias, casi todos deportivos muy conocidos: lo más fácil). Modelo a la primera, 6; entre 5 modelos, 10. Versión exacta entre 5 coches, 8.
- **5 fotos más sin respuesta segura** (su número ya es de otro coche del garaje de ejemplo). A ojo: acierta la furgoneta VW; llama Ford a un Willys de los 40 y no reconoce un Pontiac GTO clásico. En las otras dos no se sabe. Con clásicos cambia de respuesta de una pasada a otra.
- Más detalle de imagen (1.024 fichas como mínimo, lo que recomienda el programa) no mejora: 10 de 11 y 7 de 11.
- Tiempo: 10 s de media, entre 3 y 13; la primera tarda 45. Fichas por foto: 399 de entrada y 82 de salida, menos de lo supuesto.
- El fallo del Countach es del buscador, no del modelo: hay ocho Countach en el catálogo y el bueno queda fuera de los cinco.
- **No sirve para decidir**: son pocas fotos, fáciles y sin blísteres. Falta la muestra real (T-5010).

## Los 100 $ de API al mes que incluye Claude Max
Fuentes, consultadas el 2026-12-08: https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers y https://www.anthropic.com/legal/credit-terms (confianza alta).

- Se activan en claude.ai, Ajustes > Facturación > «API credits», eligiendo una organización de la Console; luego no se puede cambiar sin soporte.
- Caducan cada mes y no se acumulan. Al gastarse, la API se para hasta el mes siguiente; no se cobra nada al plan.
- Sirven para «build and run your own applications». No dicen nada expreso de apps comerciales con usuarios. Solo los puede usar el titular de la cuenta y no se pueden transferir.
- Dan para unas 256.000 fotos al mes con Haiku, o 51.000 repasando una de cada cinco con Sonnet (0,39 y 1,95 $ por cada 1.000).

## Primera prueba con fotos reales (2026-12-09)
20 fotos de Miguel: 10 coches, cada uno con una foto por delante (coche en el blíster) y otra por detrás (cartón con el código). El código real de cada coche se sacó a mano mirando el cartón de cada foto. Medido con el primer candidato y con los 5 primeros.

| | Delante, 1º | Delante, entre 5 | Detrás, 1º | Detrás, entre 5 | Tiempo por foto |
|---|---|---|---|---|---|
| Haiku 5.5 (API, ~0,0003 $ por foto) | 8/10 | 10/10 | 10/10 | 10/10 | 2 s |
| Qwen3.5-9B (local) | 9/10 | 10/10 | 2/10 (4/10 con el arreglo del sufijo) | 2/10 (4/10) | 15 s |

Por qué falla:
- **Cajas Silver Series (premium):** delante viene impreso el código del surtido (JDY87 en el Panamera, HRT81 en el '67 911 R), no el del coche. Los modelos lo leen como si fuera el del coche. Si no existe en el catálogo no pasa nada, porque se cae al nombre. En el '67 911 R el nombre deja dos versiones rojas casi iguales (JBY86 y JBY91) y sale primero la que no es.
- **911 Turbo Cabriolet granate (HYW37), delante:** Haiku pone primero el rojo de 2026 (JJM67). El color «amethyst» y el rojo se confunden con la luz. El Qwen lo acierta.
- **Qwen detrás:** solo lee bien el código en 4 de 10 traseras. En el resto devuelve texto que no es del coche y acaba en candidatos absurdos (un Cadillac). En 2 de las 4 lo lee con el sufijo del lote («HYY03-N521»). El guion ya corta en el primer guion y, vueltas a emparejar sin llamar al modelo, esas dos aciertan.
- Conclusión: con la foto del cartón, Haiku acierta siempre la versión exacta. Con la foto del coche, acierta el modelo siempre y la versión 8 de 10 veces. El Qwen local vale para delante, pero no lee bien el código pequeño de detrás.
- Falta: coches sueltos, sin caja, y fotos con peor luz.
