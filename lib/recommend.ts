import { availableListing } from './orders.mjs';
import { all } from './db';
import { memo } from './memo';
import type { Car } from './queries';

// Recomendaciones de la portada. Reglas con puntos, sin servicios externos:
//   1. Gustos: lo que el usuario tiene (pesa 3), desea (2) y guarda en listas (1) da puntos a su modelo, marca,
//      serie, tipo (Super Treasure Hunt, premium…) y década. Lo último añadido pesa más.
//   2. Parecidos: coches que tienen otros coleccionistas con garaje PÚBLICO y al menos dos coches en común.
//   3. Extra si alguien lo vende ahora y un poco si es reciente.
// Después se reparte: un coche por modelo, dos por serie, tres por marca y cuatro por el mismo motivo. Un pequeño azar que cambia cada día hace
// que no salga siempre lo mismo. No entra nada que ya tenga o ya desee.

type Light = { id: string; casting: string | null; brand: string | null; series: string | null; tier: string; year: number | null };
export type Pick = Car & { why: { text: string; vars?: Record<string, string> } };

const SPECIAL = new Set(['sth', 'th', 'rlc', 'redline', 'premium', 'convention', 'vintage']);

/** Número entre 0 y 1 que depende del texto: el mismo coche cambia de suerte cada día, no en cada visita. */
function luck(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}
const top = (m: Map<string, number>, n: number) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
const marks = (n: number) => Array(n).fill('?').join(',');

/** `skip`: coches que ya salen en otra parte de la página. */
export function recommend(userId: number, limit = 10, skip: string[] = []): Pick[] {
  const likes = all<Light & { w: number }>(
    `SELECT c.id, c.casting, c.brand, c.series, c.tier, c.year, s.w FROM (
       SELECT car_id, 3 w, created_at at FROM garage WHERE user_id = ?
       UNION ALL SELECT car_id, 2, created_at FROM wishlist WHERE user_id = ?
       UNION ALL SELECT i.car_id, 1, i.added_at FROM list_items i JOIN lists l ON l.id = i.list_id WHERE l.user_id = ?
     ) s JOIN cars c ON c.id = s.car_id WHERE c.kind = 'car' ORDER BY s.at DESC LIMIT 400`, userId, userId, userId);
  if (likes.length === 0) return [];

  const taste = { casting: new Map<string, number>(), brand: new Map<string, number>(), series: new Map<string, number>(), tier: new Map<string, number>(), decade: new Map<string, number>() };
  const add = (m: Map<string, number>, k: string | null, w: number) => { if (k) m.set(k, (m.get(k) ?? 0) + w); };
  let sum = 0;
  likes.forEach((c, i) => {
    const w = c.w * (i < 10 ? 1.5 : 1);
    sum += w;
    add(taste.casting, c.casting, w); add(taste.brand, c.brand, w); add(taste.series, c.series, w);
    if (SPECIAL.has(c.tier)) add(taste.tier, c.tier, w);
    if (c.year) add(taste.decade, String(Math.floor(c.year / 10)), w);
  });
  /** Parte de los gustos del usuario que se lleva este valor, de 0 a 1. */
  const share = (m: Map<string, number>, k: string | null) => (k ? (m.get(k) ?? 0) / sum : 0);

  // Coleccionistas parecidos: solo garajes públicos, y solo cuenta cuántos tienen cada coche.
  const alike = new Map(all<{ car_id: string; n: number }>(
    `WITH mine AS (SELECT DISTINCT car_id FROM garage WHERE user_id = ?),
       near AS (SELECT g.user_id FROM garage g JOIN users u ON u.id = g.user_id
         WHERE g.car_id IN (SELECT car_id FROM mine) AND g.user_id != ? AND u.public = 1 AND u.suspended = 0 AND u.deleted_at IS NULL
         GROUP BY g.user_id HAVING COUNT(DISTINCT g.car_id) >= 2 ORDER BY COUNT(DISTINCT g.car_id) DESC LIMIT 50)
     SELECT car_id, COUNT(DISTINCT user_id) n FROM garage WHERE user_id IN (SELECT user_id FROM near) GROUP BY car_id ORDER BY n DESC LIMIT 200`, userId, userId).map((r) => [r.car_id, r.n]));

  // Candidatos: de sus modelos, sus marcas y sus series, más lo de los parecidos. Nada de lo que ya tiene o desea.
  const castings = top(taste.casting, 40), brands = top(taste.brand, 6), series = top(taste.series, 15), ids = [...alike.keys()];
  const COLS = 'id, casting, brand, series, tier, year';
  const OK = `kind = 'car' AND image_url IS NOT NULL`;
  const pool = new Map<string, Light>();
  const take = (sql: string, ...p: (string | number)[]) => { for (const c of all<Light>(sql, ...p)) pool.set(c.id, c); };
  if (castings.length) take(`SELECT ${COLS} FROM cars WHERE casting IN (${marks(castings.length)}) AND ${OK} ORDER BY year DESC LIMIT 1200`, ...castings);
  for (const b of brands) take(`SELECT ${COLS} FROM cars WHERE brand = ? AND ${OK} ORDER BY year DESC LIMIT 250`, b);
  if (series.length) take(`SELECT ${COLS} FROM cars WHERE series IN (${marks(series.length)}) AND ${OK} ORDER BY year DESC LIMIT 600`, ...series);
  if (ids.length) take(`SELECT ${COLS} FROM cars WHERE id IN (${marks(ids.length)}) AND ${OK}`, ...ids);
  for (const r of all<{ car_id: string }>('SELECT car_id FROM garage WHERE user_id = ? UNION SELECT car_id FROM wishlist WHERE user_id = ?', userId, userId)) pool.delete(r.car_id);
  for (const id of skip) pool.delete(id);
  const selling = new Set(all<{ car_id: string }>(`SELECT DISTINCT car_id FROM listings l WHERE ${availableListing()} AND seller_id != ?`, userId).map((r) => r.car_id));

  const day = new Date().toISOString().slice(0, 10);
  const now = new Date().getFullYear();
  const maxAlike = Math.max(1, ...alike.values());
  const scored = [...pool.values()].map((c) => {
    const parts = {
      alike: 3 * ((alike.get(c.id) ?? 0) / maxAlike),
      casting: taste.casting.has(c.casting ?? '') ? 1.2 + 4 * share(taste.casting, c.casting) : 0,
      series: taste.series.has(c.series ?? '') ? 0.8 + 4 * share(taste.series, c.series) : 0,
      brand: 5 * share(taste.brand, c.brand),
    };
    const rest = 2.5 * share(taste.tier, c.tier) + 1.5 * share(taste.decade, c.year ? String(Math.floor(c.year / 10)) : null)
      + (selling.has(c.id) ? 1 : 0) + (c.year && c.year >= now - 2 ? 0.4 : 0) + luck(c.id + day + userId) * 1.5;
    // El motivo que más pesa es el que se le cuenta al usuario.
    const best = Object.entries(parts).sort((a, b) => b[1] - a[1])[0][0];
    return { c, best, score: parts.alike + parts.casting + parts.series + parts.brand + rest };
  }).sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const used = new Map<string, number>();
  const chosen: typeof scored = [];
  // Primera pasada, variada; si el usuario tiene muy poco guardado no llena, y la segunda afloja los topes.
  for (const loose of [false, true]) for (const s of scored) {
    if (chosen.length >= limit) break;
    const cast = s.c.casting ?? s.c.id;
    const caps: [string, number][] = [[`b:${s.c.brand}`, loose ? 8 : 3], [`s:${s.c.series}`, loose ? 3 : 2], [`m:${s.best}`, loose ? limit : 4]];
    if (seen.has(cast) || caps.some(([k, max]) => (used.get(k) ?? 0) >= max)) continue;
    seen.add(cast);
    for (const [k] of caps) used.set(k, (used.get(k) ?? 0) + 1);
    chosen.push(s);
  }
  const full = new Map(chosen.length ? all<Car>(`SELECT * FROM cars WHERE id IN (${marks(chosen.length)})`, ...chosen.map((s) => s.c.id)).map((c) => [c.id, c]) : []);
  return chosen.map(({ c, best }) => {
    const why = best === 'alike' ? { text: 'Lo tienen coleccionistas con tus gustos' }
      : best === 'casting' ? { text: 'Otra versión de un modelo que te gusta' }
      : best === 'series' && c.series ? { text: 'De la serie {name}', vars: { name: c.series } }
      : c.brand ? { text: 'Porque te gustan los {name}', vars: { name: c.brand } }
      : { text: 'En la línea de tu colección' };
    return { ...full.get(c.id)!, why };
  });
}

/**
 * Para quien aún no tiene nada: los modelos con más versiones del catálogo, uno por marca, en su versión más reciente
 * con foto. Son los que más probabilidades hay de tener en casa, y marcar un par ya sirve para recomendar.
 */
export const starters = memo(function (limit: number = 10) {
  const rows = all<{ brand: string; casting: string; n: number }>(
    `SELECT brand, casting, COUNT(*) n FROM cars WHERE kind = 'car' AND brand IS NOT NULL AND casting IS NOT NULL
     GROUP BY casting HAVING MAX(year) >= ? ORDER BY n DESC LIMIT 200`, new Date().getFullYear() - 3);
  const seen = new Set<string>();
  const out: Car[] = [];
  for (const r of rows) {
    if (seen.has(r.brand)) continue;
    const car = all<Car>(`SELECT * FROM cars WHERE casting = ? AND kind = 'car' AND image_url IS NOT NULL ORDER BY year DESC, rid DESC LIMIT 1`, r.casting)[0];
    if (!car) continue;
    seen.add(r.brand);
    out.push(car);
    if (out.length >= limit) break;
  }
  return out;
});
