// Refresco diario de la caché de precios de eBay, por orden de interés y sin pasar del tope.
//   npm run precios:refrescar                 → refresca lo que toque hoy (necesita PRECIOS_EBAY_AGREGADOS=1 y claves)
//   npm run precios:refrescar -- --dry-run    → dice qué haría, sin llamar a eBay ni al BCE y sin escribir precios
//                                              (abrir la base aplica las migraciones pendientes, como cualquier guion)
//   npm run precios:refrescar -- --limite=50  → como mucho 50 búsquedas en esta pasada
// Cupo: PRECIOS_EBAY_TOPE_DIA menos PRECIOS_EBAY_RESERVA_FICHAS (lo que se deja para las fichas que se abren durante
// el día) menos lo ya gastado hoy. Se para al llegar ahí o tras 3 errores seguidos. Cómo decide la cola y por qué una
// búsqueda sirve a varias versiones: lib/refresco-precios.mjs. Programarlo: docs/arquitectura.md §4.12.
// Salida: 0 si termina, llega al tope o al límite, o si el interruptor está apagado; 1 sin claves; 2 sin tasas o
// tras errores seguidos. El resumen nunca lleva claves ni tokens.
import '../lib/env.mjs';
import { openDb } from '../lib/dbcore.mjs';
import { buscarActivos, descargarTasasBce } from '../lib/ebay-api.mjs';
import { guardarTasas, leerTasas, leerTasasBce } from '../lib/precios-core.mjs';
import { ejecutarRefresco, textoResumen } from '../lib/refresco-precios.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const lim = args.find((a) => a.startsWith('--limite='));
const limite = lim ? Number.parseInt(lim.slice('--limite='.length), 10) : Infinity;
if (lim && !(Number.isInteger(limite) && limite >= 0)) {
  console.error('--limite tiene que ser un número entero (0 o más).');
  process.exit(1);
}
const desconocidos = args.filter((a) => a !== '--dry-run' && !a.startsWith('--limite='));
if (desconocidos.length) {
  console.error(`Opción desconocida: ${desconocidos.join(' ')}. Uso: node scripts/refrescar-precios.mjs [--dry-run] [--limite=N]`);
  process.exit(1);
}

const db = openDb();
/** @type {import('../lib/precios-core.mjs').FuenteEbay} */
const ebay = {
  buscar: ({ marca, modelo, mercado }) => buscarActivos({ marca, modelo, mercado, env: process.env }),
  tasas: async () => {
    const hoy = leerTasas(db);
    if (hoy) return hoy;
    const xml = await descargarTasasBce();
    const t = xml ? leerTasasBce(xml) : null;
    if (!t || !Object.keys(t).length) return null;
    guardarTasas(db, t);
    return t;
  },
};

try {
  const r = await ejecutarRefresco({ db, env: process.env, ebay: dryRun ? null : ebay, dryRun, limite });
  console.log(textoResumen(r));
  process.exitCode = r.parado === 'sin_fuente' ? 1 : r.parado === 'sin_tasas' || r.parado === 'errores' ? 2 : 0;
} finally {
  db.close();
}
