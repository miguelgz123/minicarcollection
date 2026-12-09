// Deja importar los .ts de lib/ desde node (sin Next): resuelve rutas sin extensión y el alias «@/».
// Uso: node --import ./trabajo/servidor/ts-hook.mjs <guion>
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = ${JSON.stringify(new URL('../../', import.meta.url).href)};
export async function resolve(spec, ctx, next) {
  if (spec.startsWith('@/')) spec = new URL(spec.slice(2), root).href;
  if ((spec.startsWith('.') || spec.startsWith('file:')) && !/\.[cm]?[jt]sx?$/.test(spec)) {
    const base = new URL(spec, ctx.parentURL);
    for (const ext of ['.ts', '.mjs', '.tsx']) {
      const u = new URL(base.href + ext);
      if (fs.existsSync(fileURLToPath(u))) return next(u.href, ctx);
    }
  }
  return next(spec, ctx);
}`));
