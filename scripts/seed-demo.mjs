// Crea usuarios demo, un garaje de ejemplo y anuncios para que el mercado no esté vacío.
// Re-ejecutable: borra y regenera solo los datos de los usuarios demo.
import crypto from 'node:crypto';
import { openDb } from '../lib/dbcore.mjs';
import { rng, hash32 } from '../lib/pricing.mjs';

const db = openDb();
const hashPass = (p) => {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(p, salt, 32).toString('hex')}`;
};

const DEMO = [
  ['demo', 'Madrid'], ['redline_rafa', 'Valencia'], ['sth_hunter', 'Barcelona'],
  ['garaje_lola', 'Sevilla'], ['jdm_iker', 'Bilbao'], ['vintage_paco', 'Zaragoza'],
];
// Contraseña de las cuentas demo (solo datos de prueba locales).
const DEMO_PASSWORD = 'demo1234';

const ids = [];
for (const [u, loc] of DEMO) {
  db.prepare('INSERT OR IGNORE INTO users (username, pass_hash, location) VALUES (?,?,?)').run(u, hashPass(DEMO_PASSWORD), loc);
  ids.push(db.prepare('SELECT id FROM users WHERE username = ?').get(u).id);
}
const inList = ids.join(',');
// Los vendedores de ejemplo enseñan su garaje; la cuenta «demo» empieza privada para probar el cambio.
db.exec(`UPDATE users SET public = 1 WHERE id IN (${ids.slice(1).join(',')})`);
db.exec(`DELETE FROM listings WHERE seller_id IN (${inList}); DELETE FROM garage WHERE user_id IN (${inList}); DELETE FROM wishlist WHERE user_id IN (${inList});`);

const r = rng(hash32('seed-v1'));
const pick = (sql, n) => db.prepare(sql).all(n);
const withImg = db.prepare("SELECT COUNT(*) c FROM cars WHERE image_url IS NOT NULL AND kind = 'car'").get().c > 200
  ? "AND kind = 'car' AND image_url IS NOT NULL" : "AND kind = 'car'";
const pool = [
  ...pick(`SELECT id, est_price FROM cars WHERE tier IN ('sth','rlc','redline','convention') ${withImg} ORDER BY RANDOM() LIMIT ?`, 60),
  ...pick(`SELECT id, est_price FROM cars WHERE tier IN ('premium','th','vintage') ${withImg} ORDER BY RANDOM() LIMIT ?`, 90),
  ...pick(`SELECT id, est_price FROM cars WHERE tier = 'mainline' ${withImg} ORDER BY RANDOM() LIMIT ?`, 110),
];
const CONDS = ['Nuevo', 'Como nuevo', 'Buen estado', 'Con uso'];
const PACKS = ['Blíster', 'Suelto'];
const addGarage = db.prepare('INSERT INTO garage (user_id, car_id, condition, packaging, qty, paid, created_at) VALUES (?,?,?,?,?,?,?)');
const addListing = db.prepare(`INSERT INTO listings (seller_id, car_id, garage_id, price, condition, packaging, description, status, buyer_id, created_at, sold_at)
  VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
const daysAgo = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 19).replace('T', ' ');

db.exec('BEGIN');
pool.forEach((car, i) => {
  const owner = ids[i % ids.length];
  const cond = CONDS[Math.floor(r() * CONDS.length)];
  const pack = PACKS[Math.floor(r() * PACKS.length)];
  const paid = Math.max(1, Math.round(car.est_price * (0.55 + r() * 0.6) * 100) / 100);
  const g = addGarage.run(owner, car.id, cond, pack, 1, paid, daysAgo(Math.floor(r() * 400)));
  const roll = r();
  if (owner !== ids[0] && roll < 0.5) {
    const price = Math.max(1, Math.round(car.est_price * (0.85 + r() * 0.4) * 100) / 100);
    addListing.run(owner, car.id, Number(g.lastInsertRowid), price, cond, pack,
      pack === 'Blíster' ? 'En su blíster original, cartón en buen estado.' : 'Suelto, guardado en vitrina.',
      'active', null, daysAgo(Math.floor(r() * 20)), null);
  } else if (owner !== ids[0] && roll < 0.62) {
    const price = Math.max(1, Math.round(car.est_price * (0.8 + r() * 0.4) * 100) / 100);
    const sold = Math.floor(r() * 60);
    const buyer = ids[1 + ((i + 1) % (ids.length - 1))];
    addListing.run(owner, car.id, null, price, cond, pack, null, 'sold', buyer === owner ? ids[1] : buyer, daysAgo(sold + 5), daysAgo(sold));
  }
});

// La cuenta demo colecciona de verdad: lleva tres series recientes a medias (para «Mis series» y
// «te faltan») y tiene una lista de deseos, parte de ella a la venta en el mercado.
const demo = ids[0];
const sets = db.prepare(`SELECT series, year, COUNT(*) n FROM cars
  WHERE kind = 'car' AND year BETWEEN 2022 AND 2025 AND series IS NOT NULL AND image_url IS NOT NULL
    AND series LIKE 'HW %' GROUP BY series, year HAVING n BETWEEN 8 AND 24 ORDER BY RANDOM() LIMIT 3`).all();
[0.75, 0.5, 0.3].forEach((share, i) => {
  const set = sets[i];
  if (!set) return;
  const cars = db.prepare('SELECT id, est_price FROM cars WHERE series = ? AND year = ? ORDER BY name, id').all(set.series, set.year);
  cars.slice(0, Math.max(2, Math.round(cars.length * share))).forEach((car) => {
    const paid = Math.max(1, Math.round(car.est_price * (0.6 + r() * 0.5) * 100) / 100);
    addGarage.run(demo, car.id, 'Como nuevo', r() < 0.5 ? 'Blíster' : 'Suelto', 1, paid, daysAgo(Math.floor(r() * 200)));
  });
});
// Coches de escaparate con varios vendedores y un historial de ventas, para que la ficha (lista de
// vendedores y gráfico de precios reales) se vea como se verá con uso real.
const SHOWCASE = [
  'lamborghini-countach-lp-5000-qv-2023-hkc47-giallo-sole', 'porsche-911-gt3-2023-hkc44-shark-blue',
  'mclaren-720s-2023-hkc43-ventura-orange', 'nissan-skyline-gt-r-bnr34-2023-hnt21-silver',
  'ferrari-f50-2025-jbk56-rosso-barchetta', 'lamborghini-huracan-lp-610-4-2021-grj74-verde-ithaca',
];
const NOTES = [
  'En su blíster original, cartón sin dobleces. Envío en caja rígida.',
  'Suelto, siempre en vitrina. Sin marcas en la pintura.',
  'Pequeño roce en el alerón, se ve en la foto. Por eso el precio.',
  'Lo vendo porque lo tengo repetido. Envío certificado.',
  'Cartón con una esquina tocada; el coche, perfecto.',
];
for (const id of SHOWCASE) {
  const car = db.prepare('SELECT id, est_price FROM cars WHERE id = ?').get(id);
  if (!car) continue;
  const base = Math.max(6, car.est_price);
  ids.slice(1).forEach((seller, i) => {
    if (r() < 0.2) return;
    const pack = PACKS[Math.floor(r() * PACKS.length)];
    const cond = pack === 'Blíster' ? 'Nuevo' : CONDS[1 + Math.floor(r() * 3)];
    const price = Math.round(base * (0.8 + r() * 0.55) * 100) / 100;
    const g = addGarage.run(seller, id, cond, pack, 1, Math.round(price * 0.7 * 100) / 100, daysAgo(60 + Math.floor(r() * 300)));
    addListing.run(seller, id, Number(g.lastInsertRowid), price, cond, pack, NOTES[i % NOTES.length], 'active', null, daysAgo(Math.floor(r() * 25)), null);
  });
  // ventas pasadas, con una deriva suave al alza
  for (let k = 0; k < 9; k++) {
    const days = 330 - k * 36 + Math.floor(r() * 12);
    const price = Math.round(base * (0.72 + k * 0.035 + (r() - 0.5) * 0.12) * 100) / 100;
    const seller = ids[1 + (k % (ids.length - 1))];
    const buyer = ids[1 + ((k + 2) % (ids.length - 1))];
    addListing.run(seller, id, null, price, CONDS[k % CONDS.length], PACKS[k % 2], null, 'sold', buyer, daysAgo(days + 6), daysAgo(days));
  }
}
const addWish = db.prepare('INSERT OR IGNORE INTO wishlist (user_id, car_id) VALUES (?, ?)');
const mineIds = `SELECT car_id FROM garage WHERE user_id = ${demo}`;
for (const w of db.prepare(`SELECT DISTINCT car_id id FROM listings WHERE status = 'active' AND seller_id != ? AND car_id NOT IN (${mineIds}) ORDER BY RANDOM() LIMIT 4`).all(demo)) addWish.run(demo, w.id);
for (const w of db.prepare(`SELECT id FROM cars WHERE tier IN ('sth', 'rlc') ${withImg} AND id NOT IN (${mineIds}) ORDER BY RANDOM() LIMIT 4`).all()) addWish.run(demo, w.id);
db.exec('COMMIT');
const c = (t) => db.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c;
console.log(`Demo lista: ${c('users')} usuarios, ${c('garage')} coches en garajes, ${c('listings')} anuncios.`);
