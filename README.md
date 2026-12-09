# Mini Car Collection

MVP de un marketplace y gestor de colección para coches Hot Wheels: catálogo con buscador, garaje personal con
valor de la colección, tendencias de precio y compraventa entre usuarios.

## Arrancar

```
npm install
npm run db:setup   # importa el catálogo y crea los datos demo
npm run dev        # http://localhost:3210
```

Requiere Node 24+ (usa el SQLite integrado, `node:sqlite`; no hay dependencias nativas).

Cuenta de prueba: usuario `demo`, contraseña `demo1234` (solo datos locales de ejemplo; se define en
`scripts/seed-demo.mjs`). En local, la pantalla de entrada tiene además un botón «Entrar con la cuenta demo»
(desactivado en producción).

## Estructura

- `app/` — pantallas (Next.js App Router) y acciones de servidor en `app/actions.ts`.
- `lib/` — base de datos (`dbcore.mjs`, `db.ts`), consultas, sesiones y el modelo de precios demo (`pricing.mjs`).
- `lib/kind.mjs` — separa coches 1:64, monster trucks y otros productos a partir de los textos del catálogo.
- `scripts/import-catalog.mjs` — carga `data/catalog/versions.ndjson` en `data/app.db` (re-ejecutable, conserva garajes y anuncios).
- `scripts/seed-demo.mjs` — seis coleccionistas de ejemplo con garajes, anuncios, tratos con su chat, valoraciones, deseos, listas y seguidos. Re-ejecutable y determinista (mismos datos cada vez); los recorridos de la cuenta demo están en `trabajo/a10/entrega.md`.
- `scripts/catalog/` y `data/catalog/` — extractor del catálogo y sus resultados (ver `data/catalog/REPORT.md`).
- `components/client.tsx` — piezas interactivas: navegación, alta rápida, filtros automáticos, diálogos de confirmación.
- `public/cutout-worker.js`, `components/cutout.ts` — quitan el fondo de las fotos en el navegador (onnxruntime-web + modelos U²-Net de `public/models/`, Apache-2.0). Los recortes se guardan en el dispositivo, no en el servidor.
- `data/uploads/` — fotos propias de los usuarios, ya recortadas (se sirven por `/foto/<id>`).
- `tools/3d/` — generador local de modelos 3D a partir de una foto (piloto; ver `tools/3d/README.md`). `components/Model3D.tsx` es el visor.
- `docs/estudio-de-mercado.md` — estudio de mercado.
- `docs/auditoria-ux.md` — auditoría de UX, mejoras aplicadas y pendientes.
- `docs/auditoria-diseno.md` — auditoría de diseño desde el coleccionista: vitrina, series, lista de deseos y explorar.

## Lo que es de demostración

- **Precios y tendencias**: salen de un modelo determinista (`lib/pricing.mjs`), no de ventas reales.
- **Compras**: no hay pago ni envío; comprar mueve el coche al garaje del comprador.
- **Usuarios, anuncios, tratos y valoraciones** de la base local: inventados por `scripts/seed-demo.mjs` (ni personas ni tiendas reales).
- **Imágenes**: se enlazan desde Hot Wheels Wiki (Fandom, CC BY-SA); no se almacenan.

Proyecto independiente, sin relación con Mattel.
