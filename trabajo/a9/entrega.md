# A9 · Expositor 3D de portada estable

Fecha: 2026-12-06 · Agente: productor · Plan: `docs/plan-de-accion.md` §1, fila A9.

## Qué se ha hecho

1. **Peso < 3 MB por coche.** El splat del F50 (`.ply` de Idol, 17,83 MB) se ha comprimido a **`.spz`**
   (formato de Niantic, MIT, que la librería ya lee con su `SpzLoader`): **2,65 MB** (2 649 003 bytes),
   con las mismas 225 846 gaussianas que ya se pintaban (el expositor descartaba al cargar las de alfa < 5).
   El `.ply` sigue en `public/hero3d/` sin tocar y ya no se sirve.
   - Se probó antes `.ksplat`: con armónicos de grado 0, su mínimo es 24 bytes por gaussiana → 5,4 MB con
     las mismas gaussianas. Para bajar de 3 MB habría que quitar la mitad de las opacas (pérdida visible),
     así que se descartó.
   - `components/estilos/data.ts`: el modelo de cada coche es el primero de `.spz` → `.glb` que exista y
     pese menos de 3 000 000 bytes; si ninguno cumple, foto. El `.ply` no entra nunca en la lista.
2. **Carga diferida** (`components/estilos/Expositor.tsx`, gancho `useTurno`): un modelo solo se pide cuando
   (a) la página ha disparado `load`, (b) la foto de ese coche está descargada y decodificada (`img.decode()`),
   (c) el navegador está libre (`requestIdleCallback`, con `setTimeout` de reserva en Safari) y (d) la foto
   está al menos un 25 % en pantalla (`IntersectionObserver`, sin margen). `eager` ya solo afecta a la foto.
   Las diapositivas del carrusel que quedan fuera (recortadas por el `overflow-x` de la pista) no cargan
   hasta que se ven. El código de `@google/model-viewer` y de `@mkkellogg/gaussian-splats-3d` se importa con
   `import()` dentro del efecto, solo cuando le toca a un coche: no va en el JS inicial. Antes, `model-viewer`
   se importaba al montar cualquier malla y la portada pedía el `.ply` de 17,8 MB en seguida (`eager`).
3. **Móvil y red** (`admite3D`): foto y ningún modelo si `max-width: 860px` (el corte de móvil del sitio),
   `prefers-reduced-motion: reduce`, `navigator.connection.saveData` o `effectiveType` `slow-2g`/`2g`/`3g`,
   o sin WebGL 2 (el contexto de prueba se suelta con `WEBGL_lose_context`). En pantallas táctiles grandes
   (tabletas) el splat se pinta a 1x (`ignoreDevicePixelRatio`).
4. **Sin modelo se ve la foto**: sin archivo (o > 3 MB) `Hero` pinta solo la `<img>` con `alt`; en el
   expositor la `<img alt="nombre del coche">` está desde el principio y solo se oculta cuando el modelo ha
   cargado; si falla el `import()`, la descarga o el formato, el splat se libera (`dispose`) y la malla
   desmonta `model-viewer` al recibir `error`. Mientras el 3D no se ve, su capa lleva `aria-hidden`.

Lectura de la tarea: «pantallas pequeñas» = el corte de móvil de todo el sitio (860 px). He añadido
`prefers-reduced-motion` (el coche gira solo) por accesibilidad; se quita en una línea si no se quiere.

## Peso por coche (lo que se sirve por defecto)

En la portada (estilo Ferrari, el de la web) solo giran el F50 (cabecera) y las tres diapositivas del carrusel
(Pagani, Huracán, Carrera GT); los demás coches salen como foto. La tabla vale para cualquier portada.

| Coche | Archivo servido por defecto | Peso (bytes) | Peso |
|---|---|---:|---:|
| Ferrari F50 (cabecera) | `ferrari-f50-2025-jbk56-rosso-barchetta.spz` | 2 649 003 | 2,65 MB |
| Pagani Huayra R (diapositiva 1) | `21-pagani-huayra-r-2024-hwf21-spectraflame-indigo-blue.glb` | 2 726 080 | 2,73 MB |
| Lamborghini Huracán (diapositiva 2) | `lamborghini-huracan-lp-610-4-2021-grj74-verde-ithaca.glb` | 2 309 892 | 2,31 MB |
| Porsche Carrera GT (diapositiva 3) | `porsche-carrera-gt-2025-jbk91-fayence-yellow.glb` | 2 418 384 | 2,42 MB |
| Lamborghini Countach | `lamborghini-countach-lp-5000-qv-2023-hkc47-giallo-sole.glb` | 2 795 316 | 2,80 MB |
| Porsche 911 GT3 | `porsche-911-gt3-2023-hkc44-shark-blue.glb` | 2 482 380 | 2,48 MB |
| McLaren 720S | `mclaren-720s-2023-hkc43-ventura-orange.glb` | 2 239 060 | 2,24 MB |
| McLaren Senna | `mclaren-senna-2025-jbl92-mira-orange.glb` | 2 368 884 | 2,37 MB |
| Nissan Skyline GT-R R34 | `nissan-skyline-gt-r-bnr34-2023-hnt21-silver.glb` | 2 304 724 | 2,30 MB |
| Lamborghini Aventador | `lamborghini-aventador-lp-700-4-2022-hff32-metalflake-grigio-telesto.glb` | 2 081 660 | 2,08 MB |
| Toyota GR Supra | `2021-toyota-gr-supra-2024-hrx54-yellow.glb` | 2 633 704 | 2,63 MB |

No se sirve: `ferrari-f50-2025-jbk56-rosso-barchetta.ply` (17 826 208 bytes) ni `ferrari-f50-…glb`
(2 368 500 bytes, queda de reserva si se quita el `.spz`). Los `.spz` no se comprimen más al servirse (ya van
en gzip), así que el peso en red es el del archivo.

## Cómo se ha comprobado

- `npx tsc --noEmit`: código de salida 0, sin mensajes.
- `node tools/i18n-check.mjs`: 928 traducidas, 0 sin traducir.
- Selección de modelo: misma lógica que `heroModel` ejecutada en Node sobre `HERO_CARS` → la tabla de arriba.
- Fidelidad del `.spz`: `node trabajo/a9/verificar-spz.mjs <ply> <spz>` lee el `.spz` con el `SpzLoader` de
  la propia librería (el mismo lector que usa el expositor) y lo compara gaussiana a gaussiana con el `.ply`:
  225 846 leídas de 225 846 esperadas, 0 sin pareja; posición ±0,00012 unidades (el coche mide ~1);
  color ≤ 1,9 niveles de 255 (media 1,05); alfa ≤ 0,5; escala ≤ 3,2 %; rotación media 0,88°, p99 6,5°,
  máximo 12° (cuantización de 8 bits del formato SPZ v2). Orientación: el lector no gira ejes, así que la
  media vuelta del expositor sigue valiendo.
- La conversión es determinista: dos ejecuciones dan el mismo archivo byte a byte (`cmp`).
- Estadística de opacidad del `.ply`: `node trabajo/a9/stats.mjs <ply>` (de ahí el descarte de `.ksplat`).

## Qué queda sin verificar (lo mide el gestor en el navegador)

- No he arrancado servidor ni `next build` (orden del gestor). Falta ver en el navegador que el `.spz` se
  pinta igual que el `.ply` (se espera que sí por las cifras de arriba; la calidad final del 3D la decide
  Miguel en C4) y medir la portada en 375 px y en escritorio.
- En 375 px **no** debe salir ninguna petición a `/hero3d/` ni el trozo JS de `model-viewer` o de
  `gaussian-splats-3d`/three; sí las fotos `/hero/*.webp`.
- En escritorio (≥ 861 px), después de `load`: una sola petición a
  `/hero3d/ferrari-f50-2025-jbk56-rosso-barchetta.spz` y el trozo de `gaussian-splats-3d`; nunca el `.ply`.
  Los `.glb` del carrusel y el trozo de `model-viewer` solo al ver su diapositiva (como mucho la primera si
  el carrusel entra en la primera pantalla).
- El `SpzLoader` descomprime y prepara las gaussianas en el hilo principal (igual que antes el `.ply`):
  puede haber una tarea larga en escritorio después de la carga, que no afecta al LCP.

## Fuentes (consultadas el 2026-12-06)

- `node_modules/@mkkellogg/gaussian-splats-3d/README.md` (v0.4.7): formatos `.ksplat` y niveles de compresión.
- `node_modules/@mkkellogg/gaussian-splats-3d/build/gaussian-splats-3d.module.js`: `SplatBuffer.CompressionLevels`
  (bytes por gaussiana) y el lector SPZ (`deserializePackedGaussians`, `unpackGaussians`: cabecera de 16 bytes,
  versión 1-2, posición 24 bits, `COLOR_SCALE` 0,15, escala `exp(b/16-10)`, rotación xyz de 8 bits).
- Opción `ignoreDevicePixelRatio` del `Viewer`: mismo archivo.

## Archivos

- Tocados: `components/estilos/Expositor.tsx`, `components/estilos/data.ts`, `tools/3d/README.md` (una línea).
- Creados: `tools/3d/ply-a-spz.mjs`, `public/hero3d/ferrari-f50-2025-jbk56-rosso-barchetta.spz` (fuera de git,
  como el resto de `public/hero3d/`), `trabajo/a9/stats.mjs`, `trabajo/a9/verificar-spz.mjs`, esta entrega.
- Pruebas intermedias (fuera de git, en `trabajo/_pruebas/a9/`): dos `.spz` de prueba y la salida de `tsc`.
