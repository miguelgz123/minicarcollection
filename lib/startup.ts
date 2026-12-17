import fs from 'node:fs';
import { db, get, run } from './db';
import { paymentMode } from './orders.mjs';
import { isTrial, problems, warnings } from './config.mjs';
import { sweepDeals } from './dealcore.mjs';
import { logError } from './errlog.mjs';
import { mailDealClosed } from './notify';
import { dataPath } from './paths.mjs';
import { cleanThrottle } from './safe';

/** Comprueba la configuración y deja en marcha el repaso de plazos. Solo en producción. */
export function startServer() {
  if (isTrial()) {
    console.warn('[arranque] PRUEBA_LOCAL=1: sin comprobar la configuración. No usar en el servidor.');
    return;
  }
  const bad = problems(process.env, {
    // Una base local tampoco es apta para producción tras borrar la cuenta reservada.
    demoUsers: get<{ n: number }>(`SELECT EXISTS(SELECT 1 FROM users WHERE username='demo')
      OR EXISTS(SELECT 1 FROM payment_orders WHERE mode='sandbox') AS n`)!.n,
    cars: get<{ n: number }>('SELECT COUNT(*) n FROM cars')!.n,
  });
  if (bad.length) {
    console.error(`[arranque] La web no se abre hasta resolver esto:\n${bad.map((b) => `  - ${b}`).join('\n')}`);
    logError('arranque', `configuración incompleta: ${bad.map((b) => b.split(':')[0]).join(', ')}`);
    process.exit(1);
  }
  for (const w of warnings(process.env)) console.warn(`[arranque] Aviso: ${w}`);
  if (paymentMode()==='disabled') console.warn('[arranque] Cobros en pausa. Consulta docs/marketplace.md para activar Stripe.');
  if (!process.env.ADMIN_USER_IDS) console.warn('[arranque] Sin ADMIN_USER_IDS no hay moderadores: regístrate y pon tu número de usuario.');
  setTimeout(housekeeping, 60_000).unref();
  setInterval(housekeeping, 3_600_000).unref();
}

async function housekeeping() {
  try {
    const changed = sweepDeals(db);
    for (const c of changed) {
      if (c.freed) await fs.promises.rm(dataPath('uploads', `${c.freed}.webp`), { force: true });
      await mailDealClosed(c.id);
    }
    if (changed.length) console.log(`[plazos] ${changed.length} tratos resueltos por plazo`);
    run(`DELETE FROM resets WHERE created_at < datetime('now', '-1 day')`);
    run(`DELETE FROM sessions WHERE created_at < datetime('now', '-60 days')`);
    run(`DELETE FROM devices WHERE created_at < datetime('now', '-365 days')`);
    run(`DELETE FROM reports WHERE status != 'open' AND resolved_at < datetime('now', '-3 years')`);
    cleanThrottle();
  } catch (e) {
    logError('plazos', e);
  }
}
