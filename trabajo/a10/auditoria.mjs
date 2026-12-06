// Auditoría de los datos de demostración (tarea A10). Solo lee.
// Uso: node trabajo/a10/auditoria.mjs [ruta de la base]   (por defecto data/app.db)
// Imprime cada comprobación con su recuento y unos ejemplos; al final, la cobertura de la cuenta «demo».
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const file = process.argv[2] ?? path.join(process.cwd(), 'data', 'app.db');
const db = new DatabaseSync(file, { readOnly: true });
const all = (sql, ...p) => db.prepare(sql).all(...p);
const one = (sql, ...p) => db.prepare(sql).get(...p);
const NOW = "datetime('now')";
let problems = 0;

function check(title, sql, { max = 5, ok = 0 } = {}) {
  const rows = all(sql);
  const bad = rows.length > ok;
  if (bad) problems++;
  console.log(`${bad ? 'RARO' : 'ok  '} · ${title}: ${rows.length}`);
  if (bad) for (const r of rows.slice(0, max)) console.log('       ', JSON.stringify(r));
}

console.log(`Base: ${file}\n`);
console.log('== Fechas ==');
for (const [t, col] of [['users', 'created_at'], ['garage', 'created_at'], ['listings', 'created_at'], ['listings', 'sold_at'],
  ['deals', 'created_at'], ['deals', 'updated_at'], ['messages', 'created_at'], ['ratings', 'created_at'], ['lists', 'created_at'], ['wishlist', 'created_at']]) {
  check(`${t}.${col} en el futuro`, `SELECT rowid, ${col} FROM ${t} WHERE ${col} > ${NOW}`);
}
check('anuncio vendido antes de publicarse', `SELECT id, created_at, sold_at FROM listings WHERE sold_at < created_at`);
check('actividad anterior al alta del usuario (garaje)', `SELECT g.id, u.username, g.created_at, u.created_at alta FROM garage g JOIN users u ON u.id = g.user_id WHERE g.created_at < u.created_at`);
check('actividad anterior al alta del usuario (anuncios)', `SELECT l.id, u.username, l.created_at, u.created_at alta FROM listings l JOIN users u ON u.id = l.seller_id WHERE l.created_at < u.created_at`);
check('compra anterior al alta del comprador', `SELECT l.id, u.username, l.sold_at, u.created_at alta FROM listings l JOIN users u ON u.id = l.buyer_id WHERE l.sold_at < u.created_at`);
check('trato anterior al anuncio', `SELECT d.id, d.created_at, l.created_at anuncio FROM deals d JOIN listings l ON l.id = d.listing_id WHERE d.created_at < l.created_at`);
check('trato con updated_at anterior a created_at', `SELECT id, created_at, updated_at FROM deals WHERE updated_at < created_at`);
check('mensajes anteriores al trato', `SELECT m.id, m.deal_id, m.created_at, d.created_at trato FROM messages m JOIN deals d ON d.id = m.deal_id WHERE m.created_at < d.created_at`);
check('mensajes desordenados (id y fecha no van a la par)', `SELECT a.id, a.deal_id, a.created_at, b.id id2, b.created_at at2 FROM messages a JOIN messages b ON b.deal_id = a.deal_id AND b.id > a.id WHERE b.created_at < a.created_at`);
check('mensajes de usuario tras cancelar o rechazar', `SELECT m.id, m.deal_id, d.status FROM messages m JOIN deals d ON d.id = m.deal_id WHERE d.status IN ('cancelled','declined') AND m.sender_id IS NOT NULL
  AND m.id > (SELECT MAX(id) FROM messages x WHERE x.deal_id = d.id AND x.sender_id IS NULL AND (x.body LIKE '#cancel%' OR x.body LIKE '#decline%' OR x.body LIKE '#soldelsewhere%'))`);
check('pasos del trato en un tiempo imposible (todo el trato en menos de una hora)', `SELECT d.id, d.status, MIN(m.created_at) desde, MAX(m.created_at) hasta FROM deals d JOIN messages m ON m.deal_id = d.id
  WHERE d.status IN ('shipped','received') GROUP BY d.id HAVING (julianday(MAX(m.created_at)) - julianday(MIN(m.created_at))) * 24 < 1`);
check('valoración anterior a la recepción', `SELECT r.id, r.deal_id, r.created_at, (SELECT created_at FROM messages m WHERE m.deal_id = r.deal_id AND m.body LIKE '#received%') recibido FROM ratings r
  WHERE r.created_at < (SELECT created_at FROM messages m WHERE m.deal_id = r.deal_id AND m.body LIKE '#received%')`);

console.log('\n== Tratos y anuncios ==');
check('vendedor que se vende a sí mismo (anuncios)', `SELECT id, seller_id, buyer_id FROM listings WHERE buyer_id = seller_id`);
check('vendedor que se vende a sí mismo (tratos)', `SELECT id, seller_id, buyer_id FROM deals WHERE buyer_id = seller_id`);
check('anuncio vendido sin comprador o sin fecha', `SELECT id FROM listings WHERE status = 'sold' AND (buyer_id IS NULL OR sold_at IS NULL)`);
check('anuncio activo con comprador o fecha de venta', `SELECT id FROM listings WHERE status = 'active' AND (buyer_id IS NOT NULL OR sold_at IS NOT NULL)`);
check('tratos huérfanos (su anuncio no existe: no se ven, pero sus valoraciones cuentan)', `SELECT d.id, d.listing_id FROM deals d LEFT JOIN listings l ON l.id = d.listing_id WHERE l.id IS NULL`);
check('trato cuyo vendedor, coche o precio no coincide con el anuncio', `SELECT d.id FROM deals d JOIN listings l ON l.id = d.listing_id WHERE d.seller_id != l.seller_id OR d.car_id != l.car_id OR d.price != l.price`);
check('trato reservado/pagado/enviado con el anuncio no reservado', `SELECT d.id, d.status, l.status anuncio FROM deals d JOIN listings l ON l.id = d.listing_id WHERE d.status IN ('accepted','paid','shipped') AND l.status != 'reserved'`);
check('trato recibido con el anuncio no vendido a ese comprador', `SELECT d.id, l.status, l.buyer_id, d.buyer_id FROM deals d JOIN listings l ON l.id = d.listing_id WHERE d.status = 'received' AND (l.status != 'sold' OR l.buyer_id != d.buyer_id)`);
check('trato «interesado» sobre un anuncio que ya no está activo', `SELECT d.id, l.status FROM deals d JOIN listings l ON l.id = d.listing_id WHERE d.status = 'open' AND l.status != 'active'`);
check('anuncio reservado sin trato en curso', `SELECT l.id FROM listings l WHERE l.status = 'reserved' AND NOT EXISTS (SELECT 1 FROM deals d WHERE d.listing_id = l.id AND d.status IN ('accepted','paid','shipped'))`);
check('venta sin trato cerrado (las estadísticas del perfil no la cuentan)', `SELECT l.id, l.seller_id, l.buyer_id FROM listings l WHERE l.status = 'sold' AND NOT EXISTS (SELECT 1 FROM deals d WHERE d.listing_id = l.id AND d.status = 'received')`, { max: 3 });
check('trato atascado (en curso y sin movimiento en más de 21 días)', `SELECT id, status, updated_at FROM deals WHERE status IN ('open','accepted','paid','shipped') AND updated_at < datetime('now','-21 days')`);
check('estado del trato distinto del último paso del chat', `SELECT d.id, d.status, (SELECT body FROM messages m WHERE m.deal_id = d.id AND m.sender_id IS NULL AND m.body NOT LIKE '#rated%' ORDER BY m.id DESC LIMIT 1) ultimo FROM deals d
  WHERE NOT (
    (d.status = 'open' AND ultimo LIKE '#want%') OR (d.status = 'accepted' AND ultimo LIKE '#accept%') OR (d.status = 'paid' AND ultimo LIKE '#paid%') OR
    (d.status = 'shipped' AND ultimo LIKE '#shipped%') OR (d.status = 'received' AND ultimo LIKE '#received%') OR
    (d.status = 'cancelled' AND ultimo LIKE '#cancel%') OR (d.status = 'declined' AND (ultimo LIKE '#decline%' OR ultimo LIKE '#soldelsewhere%')))`);

console.log('\n== Valoraciones ==');
check('valoración sin trato', `SELECT r.id, r.deal_id FROM ratings r LEFT JOIN deals d ON d.id = r.deal_id WHERE d.id IS NULL`);
check('valoración de un trato no terminado', `SELECT r.id, d.status FROM ratings r JOIN deals d ON d.id = r.deal_id WHERE d.status != 'received'`);
check('valoración entre personas que no son las del trato', `SELECT r.id FROM ratings r JOIN deals d ON d.id = r.deal_id WHERE NOT ((r.from_id = d.buyer_id AND r.to_id = d.seller_id) OR (r.from_id = d.seller_id AND r.to_id = d.buyer_id))`);
check('valoración sin su aviso «ha dejado su valoración» en el chat', `SELECT r.id FROM ratings r JOIN users u ON u.id = r.from_id WHERE NOT EXISTS (SELECT 1 FROM messages m WHERE m.deal_id = r.deal_id AND m.body = '#rated|' || u.username)`);

console.log('\n== Precios (frente al modelo de lib/pricing.mjs y al resto de anuncios del coche) ==');
check('anuncio a menos de la mitad o más del doble del precio del modelo', `SELECT l.id, l.status, c.tier, l.price, c.est_price FROM listings l JOIN cars c ON c.id = l.car_id WHERE c.est_price > 0 AND (l.price < c.est_price * 0.5 OR l.price > c.est_price * 2)`);
check('mismo coche: anuncio activo más caro que el doble del más barato', `SELECT car_id, MIN(price) min, MAX(price) max FROM listings WHERE status = 'active' GROUP BY car_id HAVING MAX(price) > 2 * MIN(price)`);
check('precio pedido con céntimos poco humanos (p. ej. 47,79 €)', `SELECT id, price FROM listings WHERE price >= 10 AND ROUND(price * 100) % 100 NOT IN (0, 50, 90, 95)`, { max: 4 });
check('lo pagado en el garaje, absurdo frente al modelo (menos de un tercio o más del triple)', `SELECT g.id, g.paid, c.est_price FROM garage g JOIN cars c ON c.id = g.car_id WHERE g.paid IS NOT NULL AND c.est_price > 0 AND (g.paid < c.est_price / 3 OR g.paid > c.est_price * 3)`);

console.log('\n== Imágenes ==');
check('anuncios de coches sin imagen', `SELECT l.id, l.car_id FROM listings l JOIN cars c ON c.id = l.car_id WHERE c.image_url IS NULL AND l.photo IS NULL`);
check('coches de garaje sin imagen', `SELECT g.id, g.car_id FROM garage g JOIN cars c ON c.id = g.car_id WHERE c.image_url IS NULL AND g.photo IS NULL`);
check('anuncios, deseos o listas de juegos de pista o prototipos (el catálogo los marca como coche)', `SELECT 'anuncio' t, l.id, c.name FROM listings l JOIN cars c ON c.id = l.car_id WHERE c.name LIKE '% set' OR c.name LIKE '% set %' OR c.name LIKE '%prototype%' OR c.year IS NULL
  UNION ALL SELECT 'deseo', w.user_id, c.name FROM wishlist w JOIN cars c ON c.id = w.car_id WHERE c.name LIKE '% set' OR c.name LIKE '% set %' OR c.name LIKE '%prototype%'
  UNION ALL SELECT 'lista', i.list_id, c.name FROM list_items i JOIN cars c ON c.id = i.car_id WHERE c.name LIKE '% set' OR c.name LIKE '% set %' OR c.name LIKE '%prototype%'`);
check('anuncios que no son coches (monster trucks y otros)', `SELECT l.id, c.kind FROM listings l JOIN cars c ON c.id = l.car_id WHERE c.kind != 'car'`);

console.log('\n== Garajes ==');
check('usuarios con el garaje vacío', `SELECT u.username FROM users u WHERE NOT EXISTS (SELECT 1 FROM garage g WHERE g.user_id = u.id)`);
check('anuncio activo sin su coche en el garaje del vendedor', `SELECT l.id FROM listings l LEFT JOIN garage g ON g.id = l.garage_id AND g.user_id = l.seller_id WHERE l.status = 'active' AND g.id IS NULL`);
check('comprador sin el coche que compró en su garaje (y sin haberlo revendido)', `SELECT l.id, l.buyer_id, l.car_id FROM listings l WHERE l.status = 'sold' AND NOT EXISTS (SELECT 1 FROM garage g WHERE g.user_id = l.buyer_id AND g.car_id = l.car_id)
  AND NOT EXISTS (SELECT 1 FROM listings x WHERE x.seller_id = l.buyer_id AND x.car_id = l.car_id AND x.created_at > l.sold_at)`, { max: 3 });
check('vendedor que sigue teniendo el coche vendido sin haber comprado otro', `SELECT l.id, l.seller_id, l.car_id FROM listings l WHERE l.status = 'sold' AND l.garage_id IS NULL
  AND (SELECT COUNT(*) FROM garage g WHERE g.user_id = l.seller_id AND g.car_id = l.car_id) > (SELECT COUNT(*) FROM listings x WHERE x.buyer_id = l.seller_id AND x.car_id = l.car_id AND x.status = 'sold')`, { max: 3 });
check('garajes casi repetidos (más del 30 % de coches en común entre dos usuarios)', `SELECT a.user_id u1, b.user_id u2, COUNT(*) comunes FROM (SELECT DISTINCT user_id, car_id FROM garage) a JOIN (SELECT DISTINCT user_id, car_id FROM garage) b ON a.car_id = b.car_id AND a.user_id < b.user_id
  GROUP BY a.user_id, b.user_id HAVING COUNT(*) * 1.0 / MIN((SELECT COUNT(DISTINCT car_id) FROM garage WHERE user_id = a.user_id), (SELECT COUNT(DISTINCT car_id) FROM garage WHERE user_id = b.user_id)) > 0.3`);
check('deseos que el usuario ya tiene en el garaje', `SELECT w.user_id, w.car_id FROM wishlist w JOIN garage g ON g.user_id = w.user_id AND g.car_id = w.car_id`);
check('listas vacías', `SELECT l.id, l.name FROM lists l WHERE NOT EXISTS (SELECT 1 FROM list_items i WHERE i.list_id = l.id)`);

console.log('\n== Textos y perfiles ==');
check('estado y formato contradictorios (en blíster pero «Con uso»)', `SELECT id, condition, packaging FROM listings WHERE packaging = 'Blíster' AND condition IN ('Con uso','Buen estado')`, { max: 3 });
check('descripción que contradice el formato o el estado', `SELECT id, packaging, condition, description FROM listings WHERE (packaging = 'Suelto' AND description LIKE '%blíster%' AND description NOT LIKE '%del blíster%') OR (packaging = 'Blíster' AND description LIKE 'Suelto%') OR (condition = 'Nuevo' AND description LIKE '%roce%')`, { max: 3 });
check('misma descripción repetida en más de 6 anuncios activos', `SELECT description, COUNT(*) n FROM listings WHERE status = 'active' AND description IS NOT NULL GROUP BY description HAVING n > 6`);
check('anuncios activos sin descripción', `SELECT id FROM listings WHERE status = 'active' AND (description IS NULL OR description = '')`, { max: 3 });
check('perfiles sin ciudad', `SELECT username FROM users WHERE location IS NULL OR location = ''`);
check('perfiles sin «sobre mí»', `SELECT username FROM users WHERE bio IS NULL OR bio = ''`);

console.log('\n== Estadísticas de perfil (dealStats frente a /ventas) ==');
check('ventas del perfil (tratos recibidos) distintas de «Vendidos» en /ventas', `SELECT u.username, (SELECT COUNT(*) FROM deals d WHERE d.seller_id = u.id AND d.status = 'received') perfil,
  (SELECT COUNT(*) FROM listings l WHERE l.seller_id = u.id AND l.status = 'sold') ventas FROM users u WHERE perfil != ventas`);
check('compras del perfil distintas de «Compras» en /ventas', `SELECT u.username, (SELECT COUNT(*) FROM deals d WHERE d.buyer_id = u.id AND d.status = 'received') perfil,
  (SELECT COUNT(*) FROM listings l WHERE l.buyer_id = u.id AND l.status = 'sold') compras FROM users u WHERE perfil != compras`);

console.log('\n== Cobertura de la cuenta «demo» ==');
const demo = one(`SELECT id FROM users WHERE username = 'demo'`);
if (demo) {
  const d = demo.id;
  const need = (label, n, min = 1) => { const bad = n < min; if (bad) problems++; console.log(`${bad ? 'FALTA' : 'ok   '} · ${label}: ${n}`); };
  for (const [st, lab] of [['open', 'interesado'], ['accepted', 'reservado'], ['paid', 'pagado'], ['shipped', 'enviado'], ['received', 'recibido']]) {
    need(`compra en fase «${lab}»`, one(`SELECT COUNT(*) n FROM deals WHERE buyer_id = ? AND status = ?`, d, st).n);
  }
  need('compra recibida y valorada por demo', one(`SELECT COUNT(*) n FROM deals x JOIN ratings r ON r.deal_id = x.id AND r.from_id = ? WHERE x.buyer_id = ? AND x.status = 'received'`, d, d).n);
  need('tratos con mensajes escritos por personas', one(`SELECT COUNT(DISTINCT m.deal_id) n FROM messages m JOIN deals x ON x.id = m.deal_id WHERE (x.buyer_id = ? OR x.seller_id = ?) AND m.sender_id IS NOT NULL`, d, d).n, 3);
  need('lista de deseos', one(`SELECT COUNT(*) n FROM wishlist WHERE user_id = ?`, d).n);
  need('listas propias con coches', one(`SELECT COUNT(*) n FROM lists l WHERE l.user_id = ? AND EXISTS (SELECT 1 FROM list_items i WHERE i.list_id = l.id)`, d).n);
  need('coches en el garaje', one(`SELECT COUNT(*) n FROM garage WHERE user_id = ?`, d).n, 10);
  need('anuncios activos', one(`SELECT COUNT(*) n FROM listings WHERE seller_id = ? AND status = 'active'`, d).n, 3);
  need('anuncios con un interesado', one(`SELECT COUNT(*) n FROM deals WHERE seller_id = ? AND status = 'open'`, d).n);
  need('ventas completadas', one(`SELECT COUNT(*) n FROM deals WHERE seller_id = ? AND status = 'received'`, d).n);
  need('valoraciones recibidas como vendedor', one(`SELECT COUNT(*) n FROM ratings r JOIN deals x ON x.id = r.deal_id WHERE r.to_id = ? AND x.seller_id = ?`, d, d).n);
}

console.log('\n== Recuentos ==');
for (const t of ['users', 'garage', 'listings', 'deals', 'messages', 'ratings', 'wishlist', 'lists', 'list_items', 'follows']) {
  console.log(`  ${t}: ${one(`SELECT COUNT(*) n FROM ${t}`).n}`);
}
console.log(`  anuncios por estado: ${all(`SELECT status, COUNT(*) n FROM listings GROUP BY status ORDER BY status`).map((r) => `${r.status} ${r.n}`).join(', ')}`);
console.log(`  tratos por estado: ${all(`SELECT status, COUNT(*) n FROM deals GROUP BY status ORDER BY status`).map((r) => `${r.status} ${r.n}`).join(', ')}`);
console.log(`\nComprobaciones con algo raro o que falta: ${problems}`);
