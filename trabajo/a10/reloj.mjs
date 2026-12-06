// Solo para pruebas: fija el reloj de Node (RELOJ=2026-12-06T02:00:00Z) para ver que el seed no depende de la hora.
const fixed = Date.parse(process.env.RELOJ);
if (Number.isFinite(fixed)) {
  const RealDate = Date;
  Date.now = () => fixed;
  globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } };
}
