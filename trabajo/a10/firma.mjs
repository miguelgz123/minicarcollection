// Firma de los datos de ejemplo sin fechas (para comprobar que dos ejecuciones del seed dan lo mismo).
// Uso: node trabajo/a10/firma.mjs [ruta de la base]
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
const db = new DatabaseSync(process.argv[2] ?? 'data/app.db', { readOnly: true });
const parts = {
  users: 'SELECT id, username, location, bio, public FROM users ORDER BY id',
  garage: 'SELECT id, user_id, car_id, condition, packaging, qty, paid, note FROM garage ORDER BY id',
  listings: 'SELECT id, seller_id, car_id, garage_id, price, condition, packaging, description, status, buyer_id FROM listings ORDER BY id',
  deals: 'SELECT id, listing_id, car_id, seller_id, buyer_id, price, status FROM deals ORDER BY id',
  messages: 'SELECT id, deal_id, sender_id, body FROM messages ORDER BY id',
  ratings: 'SELECT id, deal_id, from_id, to_id, stars, comment FROM ratings ORDER BY id',
  wishlist: 'SELECT user_id, car_id FROM wishlist ORDER BY user_id, car_id',
  lists: 'SELECT id, user_id, name, note, public FROM lists ORDER BY id',
  list_items: 'SELECT list_id, car_id FROM list_items ORDER BY list_id, car_id',
  follows: 'SELECT follower_id, followed_id FROM follows ORDER BY 1, 2',
};
for (const [t, sql] of Object.entries(parts)) {
  const rows = db.prepare(sql).all();
  console.log(`${t.padEnd(10)} ${String(rows.length).padStart(4)}  ${crypto.createHash('sha1').update(JSON.stringify(rows)).digest('hex').slice(0, 12)}`);
}
