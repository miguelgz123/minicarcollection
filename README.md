# Mini Car Collection

Mercado de miniaturas y garaje personal con nueve fabricantes, historial de precios, tiendas y pedidos agrupados por vendedor. El diseño de portada corresponde a `fase-1`. El producto se puede usar en español e inglés.

**[Guía del marketplace y preparación para abrir](docs/marketplace.md)** · [Estudio de mercado](docs/estudio-de-mercado.md)

## Desarrollo local

Usa Node 24 o superior con SQLite integrado. Desde la raíz de la aplicación, en una carpeta de datos de desarrollo nueva, ejecuta

```sh
npm ci
npm run db:setup
npm run dev
```

Abre [localhost:3210](http://localhost:3210). La cuenta de ejemplo `demo` con contraseña `demo1234` permite revisar [Administración](http://localhost:3210/admin) en desarrollo. En producción se autoriza exclusivamente mediante `ADMIN_USER_IDS`.

Si ya existe una base local, usa `npm run db:all` para actualizar el catálogo conservando los datos. `db:setup` regenera las cuentas de prueba y sus anuncios. Para la primera instalación de producción utiliza `node scripts/base-produccion.mjs <directorio-nuevo>`.

## Comprobaciones

```sh
npm run typecheck
npm run build
npm test
npm run test:e2e
npm run test:release
npm run fotos:portada -- --local
```

Las pruebas web arrancan servidores aislados con la compilación anterior. Playwright utiliza Chromium del sistema en Linux, la ruta de `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` o su navegador instalado con `npx playwright install chromium`.

## Estructura

- `app/` — pantallas (Next.js App Router) y acciones de servidor en `app/actions.ts`.
- `lib/` — base de datos (`dbcore.mjs`, `db.ts`), consultas, sesiones y el modelo de precios demo (`pricing.mjs`).
- `lib/kind.mjs` — separa coches 1:64, monster trucks y otros productos a partir de los textos del catálogo.
- `scripts/import-catalog.mjs` — carga `data/catalog/versions.ndjson` en `data/app.db` (re-ejecutable, conserva garajes y anuncios).
- `scripts/seed-demo.mjs` — seis coleccionistas de ejemplo con garajes, anuncios, tratos con su chat, valoraciones, deseos, listas y seguidos. Incluye tres anuncios de portada y 80 pedidos ficticios. La [guía del marketplace](docs/marketplace.md) explica cómo probar cada perfil.
- `scripts/catalog/` y `data/catalog/` — extractor del catálogo y sus resultados (ver `data/catalog/REPORT.md`).
- `components/client.tsx` — piezas interactivas: navegación, alta rápida, filtros automáticos, diálogos de confirmación.
- `public/cutout-worker.js`, `components/cutout.ts` — quitan el fondo de las fotos en el navegador (onnxruntime-web + modelos U²-Net de `public/models/`, Apache-2.0). Los recortes se guardan en el dispositivo, no en el servidor.
- `data/uploads/` — fotos propias de los usuarios, ya recortadas (se sirven por `/foto/<id>`).
- `tools/3d/` — generador local de modelos 3D a partir de una foto (piloto; ver `tools/3d/README.md`). `components/Model3D.tsx` es el visor.
- `docs/estudio-de-mercado.md` — estudio de mercado.
- `docs/auditoria-ux.md` — auditoría de UX, mejoras aplicadas y pendientes.
- `docs/auditoria-diseno.md` — auditoría de diseño desde el coleccionista: vitrina, series, lista de deseos y explorar.

## Datos, pagos y fotografías

- `npm run db:setup` carga seis usuarios ficticios. Sus operaciones carecen de valor económico. El catálogo incluye estimaciones y la ficha distingue las referencias de las ventas registradas.
- `lib/orders.mjs`, `lib/fees.mjs` y `lib/billing.ts` calculan y concilian pedidos en euros. La simulación se limita al desarrollo o a ensayos locales. Los cobros reales usan Stripe Connect en la cuenta del vendedor.
- La portada solicita los blísteres JBY31, JCP14 y HYW59 de Admiral747 en Hot Wheels Wiki. Comprueba los derechos de uso de cada foto antes de publicarla o guardar copias.
- Los perfiles y pedidos, los filtros internacionales, las suscripciones y la administración están documentados en [la guía de lanzamiento](docs/marketplace.md).

Proyecto independiente, sin relación con Mattel.
