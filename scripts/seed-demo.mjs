// Datos de demostración: seis coleccionistas de ejemplo con garajes, anuncios, tratos con su chat,
// valoraciones, listas de deseos, listas propias y seguidos, para que la web se vea como con uso.
// Todo es inventado: ni personas ni tiendas reales. Los precios parten del modelo de lib/pricing.mjs.
//
// Re-ejecutable: borra y regenera solo los datos de los usuarios de ejemplo (sus coches, anuncios,
// tratos, mensajes, valoraciones, deseos, listas y seguidos). No toca el catálogo ni las sesiones.
// Determinista: con el mismo catálogo sale siempre lo mismo (mismos ids si la base solo tiene datos
// de ejemplo); las fechas se cuentan hacia atrás desde el momento en que se ejecuta.
import '../lib/env.mjs';
import { checkDemo, demoCommerce } from './demo-comercio.mjs';
import crypto from 'node:crypto';
import { openDb } from '../lib/dbcore.mjs';
import { rng, hash32 } from '../lib/pricing.mjs';

const db = openDb();
checkDemo(db);
const hashPass = (p) => {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(p, salt, 32).toString('hex')}`;
};

// Usuario, ciudad, días desde el alta y «sobre mí».
const DEMO = [
  ['demo', 'Madrid', 430, 'Colecciono series recientes de la línea básica y, desde hace poco, algún Redline de los setenta.'],
  ['redline_rafa', 'Valencia', 700, 'Redlines de los setenta y todo lo que lleve Spectraflame. Envío certificado y bien embalado.'],
  ['sth_hunter', 'Barcelona', 560, 'A la caza de Super Treasure Hunts. Vendo los repetidos para seguir buscando.'],
  ['garaje_lola', 'Sevilla', 520, 'Deportivos europeos y premium. Todo guardado en su blíster, con protector.'],
  ['jdm_iker', 'Bilbao', 480, 'Japoneses ante todo: Skyline, Supra, Civic… Si tienes alguno que no tenga, hablamos.'],
  ['vintage_paco', 'Zaragoza', 720, 'Coleccionando desde los ochenta. Vintage, algún Redline y mucho coche jugado con cariño.'],
];
// Contraseña de las cuentas demo (solo datos de prueba locales).
const DEMO_PASSWORD = 'demo1234';

const r = rng(hash32('seed-v2'));
const pickOne = (a) => a[Math.floor(r() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- fechas ----------
// Las horas usan su propio aleatorio: así los coches, precios y textos no cambian según la hora
// a la que se lance el seed (solo cambian las fechas, que se cuentan hacia atrás desde ahora).
const rt = rng(hash32('seed-v2-horas'));
const NOW = Date.now();
const H = 36e5;
const DAY = 864e5;
/** Fecha para la base (UTC, como datetime('now')); nunca en el futuro. */
const fmt = (ms) => new Date(Math.min(ms, NOW - 60e3)).toISOString().slice(0, 19).replace('T', ' ');
/** Hace `days` días, a una hora local de España razonable (UTC+1 en invierno). */
const at = (days, hour = 10 + Math.floor(rt() * 12)) => {
  const d = new Date(NOW - days * DAY);
  d.setUTCHours(hour - 1, Math.floor(rt() * 60), Math.floor(rt() * 60), 0);
  return d.getTime();
};
/** Hace unas `h` horas; si cae de madrugada, se lleva a la noche anterior (no depende de cuándo se lance el seed). */
const hoursAgo = (h) => {
  const [a, b, c] = [rt(), rt(), rt()]; // siempre tres, para no descolocar las horas que vienen detrás
  const ms = NOW - h * H - Math.floor(a * 600e3);
  const local = new Date(ms + H);
  if (local.getUTCHours() >= 9) return ms;
  local.setUTCDate(local.getUTCDate() - 1);
  local.setUTCHours(21 + Math.floor(b * 2), Math.floor(c * 60));
  return local.getTime() - H;
};
/** Lleva una hora de madrugada a la mañana siguiente (la gente no contesta a las cuatro). */
const daytime = (ms) => {
  const local = new Date(ms + H);
  const h = local.getUTCHours();
  if (h >= 9 && h < 24) return ms;
  if (h < 9) local.setUTCHours(9 + Math.floor(rt() * 4), Math.floor(rt() * 60));
  return local.getTime() - H;
};
const after = (ms, minH, maxH) => daytime(ms + (minH + rt() * (maxH - minH)) * H);

// ---------- precios ----------
/** Precio como lo pondría una persona: medios euros por debajo de 10, euros enteros hasta 100 y de 5 en 5 por encima. */
const human = (x) => (x < 10 ? Math.max(1, Math.round(x * 2) / 2) : x < 100 ? Math.round(x) : Math.round(x / 5) * 5);

// ---------- usuarios ----------
const ids = [];
const name = {};
const since = {};
for (const [u, loc, days, bio] of DEMO) {
  db.prepare('INSERT OR IGNORE INTO users (username, pass_hash, location) VALUES (?,?,?)').run(u, hashPass(DEMO_PASSWORD), loc);
  const id = db.prepare('SELECT id FROM users WHERE username = ?').get(u).id;
  ids.push(id);
  name[id] = u;
  since[id] = days;
}
const [demo, rafa, sth, lola, iker, paco] = ids;
const others = ids.slice(1);
const city = Object.fromEntries(DEMO.map(([u, loc], i) => [ids[i], loc]));
const inList = ids.join(',');

// ---------- textos ----------
const DESC = {
  'Blíster|Nuevo': [
    'En su blíster original, cartón sin dobleces.',
    'Sin abrir. El cartón tiene una esquina un poco tocada; el coche, perfecto.',
    'Nuevo en blíster. Lo envío en caja rígida para que el cartón no sufra.',
    'Blíster intacto, guardado con protector desde que lo compré.',
    'Sin abrir desde que lo compré; siempre guardado en caja.',
    'Cartón y burbuja perfectos. Ideal para colgar.',
    'Nuevo, sin abrir. Se envía con protector de cartón.',
  ],
  'Blíster|Como nuevo': [
    'Blíster cerrado; el cartón lleva una pequeña etiqueta de precio por detrás.',
    'Cartón algo curvado por el almacenaje, la burbuja está perfecta.',
    'Sin abrir, con algún roce leve en los bordes del cartón.',
  ],
  'Suelto|Como nuevo': [
    'Suelto, siempre en vitrina. Sin marcas en la pintura.',
    'Lo saqué del blíster para verlo y poco más. Está como nuevo.',
    'Suelto y sin roces. Lo envío bien protegido.',
    'Abierto, pero ha pasado toda su vida en una vitrina cerrada.',
  ],
  'Suelto|Buen estado': [
    'Suelto, con algún roce mínimo que casi no se ve.',
    'Buen estado general: ruedas rectas y pintura bien.',
    'Ha estado expuesto en una estantería; algo de polvo, ningún golpe.',
    'Algún roce pequeño en la base; por arriba está muy bien.',
  ],
  'Suelto|Con uso': [
    'Con marcas de uso en los cantos de la pintura. Por eso el precio.',
    'Pequeño roce en el alerón; el resto, bien.',
    'Jugado, pero completo y con las ruedas bien.',
    'Le falta algo de pintura en las aristas; ruedas y ejes, bien.',
  ],
};
const TAIL = ['', '', ' Envío certificado.', ' Envío desde {city}.', ' Puedo juntarlo con otros anuncios para ahorrar envío.', ' Entrega en mano en {city} o envío.'];
const describe = (pack, cond, seller) => pickOne(DESC[`${pack}|${cond}`]) + pickOne(TAIL).replace('{city}', city[seller]);
/** Estado y formato que casan: en blíster está nuevo o casi; suelto puede estar de todo. */
const condPack = () => {
  if (r() < 0.45) return { pack: 'Blíster', cond: r() < 0.7 ? 'Nuevo' : 'Como nuevo' };
  const x = r();
  return { pack: 'Suelto', cond: x < 0.35 ? 'Como nuevo' : x < 0.75 ? 'Buen estado' : 'Con uso' };
};
const ASK = ['Hola, me interesa. ¿Envías a {city}?', 'Buenas, ¿sigue disponible? Lo llevo buscando un tiempo.', '¡Hola! ¿Cuánto sería con el envío a {city}?',
  'Me lo quedo si puedes enviarlo esta semana.', 'Hola, ¿tienes alguna foto de la base?'];
const ACCEPTED = ['Reservado para ti. Te paso por aquí cómo hacer el pago.', 'Hecho. En cuanto me confirmes el pago lo preparo.', 'Perfecto, queda reservado.'];
const SHIPPED = ['Enviado por certificado, te paso el número de seguimiento por aquí.', 'Ya va de camino, bien protegido en caja.', 'Enviado esta mañana.'];
const THANKS = ['Ha llegado perfecto, ¡gracias!', 'Recibido, muy bien embalado.', 'Ya lo tengo en la vitrina. Gracias.'];
const TO_SELLER = {
  5: ['Trato rápido y muy bien embalado.', 'Todo perfecto, el coche tal cual la descripción.', 'Muy buen vendedor, repetiría.', 'Envío rapidísimo y bien protegido.', 'Coche impecable. Gracias.'],
  4: ['Todo correcto; el embalaje, un poco justo.', 'Bien; el cartón llegó algo más tocado de lo que esperaba.'],
  3: ['El coche tenía más roces de los que se veían en la descripción.'],
};
const TO_BUYER = {
  5: ['Pago al momento. Un placer.', 'Comprador serio y muy amable.', 'Todo correcto, rápido y sin problemas.'],
  4: ['Bien, aunque costó un poco concretar la forma de pago.'],
  3: ['Correcto, pero cambió dos veces la dirección de envío.'],
};
const stars = () => { const x = r(); return x < 0.7 ? 5 : x < 0.95 ? 4 : 3; };

// ---------- consultas preparadas ----------
const addGarage = db.prepare('INSERT INTO garage (user_id, car_id, condition, packaging, qty, paid, note, created_at) VALUES (?,?,?,?,1,?,?,?)');
const addListing = db.prepare(`INSERT INTO listings (seller_id, car_id, garage_id, price, condition, packaging, description, status, buyer_id, created_at, sold_at)
  VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
const addDeal = db.prepare(`INSERT INTO deals (listing_id, car_id, seller_id, buyer_id, price, status, created_at, updated_at, buyer_seen, seller_seen)
  VALUES (?,?,?,?,?,?,?,?,?,?)`);
const addMsg = db.prepare('INSERT INTO messages (deal_id, sender_id, body, created_at) VALUES (?,?,?,?)');
const addRating = db.prepare('INSERT INTO ratings (deal_id, from_id, to_id, stars, comment, created_at) VALUES (?,?,?,?,?,?)');
const addWish = db.prepare('INSERT OR IGNORE INTO wishlist (user_id, car_id, created_at) VALUES (?,?,?)');
const addFollow = db.prepare('INSERT OR IGNORE INTO follows (follower_id, followed_id, created_at) VALUES (?,?,?)');
const carOf = db.prepare('SELECT id, name, tier, est_price, image_url FROM cars WHERE id = ?');
const gid = (res) => Number(res.lastInsertRowid);

/**
 * Inserta un trato con su conversación. `events` son pasos del sistema ('#paso|usuario'), mensajes de
 * personas y valoraciones, cada uno con su momento; se guardan en orden. `seen` permite dejar
 * mensajes sin leer a propósito (por defecto, cada uno ha leído hasta el final).
 */
function insertDeal({ listingId, carId, seller, buyer, price, status, events, seen = {} }) {
  events.sort((a, b) => a.t - b.t);
  const first = events[0].t;
  const last = events[events.length - 1].t;
  const id = gid(addDeal.run(listingId, carId, seller, buyer, price, status, fmt(first), fmt(last),
    fmt(seen.buyer ?? last + 20 * 60e3), fmt(seen.seller ?? last + 25 * 60e3)));
  for (const e of events) {
    if (e.rating) {
      const [from, to, n, comment] = e.rating;
      addRating.run(id, from, to, n, comment, fmt(e.t));
      addMsg.run(id, null, `#rated|${name[from]}`, fmt(e.t));
    } else addMsg.run(id, e.who ?? null, e.body, fmt(e.t));
  }
  return id;
}
const sys = (t, code, who) => ({ t, body: `#${code}|${who ? name[who] : ''}` });
const say = (t, who, body) => ({ t, who, body });

/** Pasos de un trato terminado, desde «lo quiero» hasta «recibido», con valoraciones opcionales. */
function closedDealEvents({ seller, buyer, wantAt, ask = r() < 0.6, rate = {} }) {
  const ev = [sys(wantAt, 'want', buyer)];
  if (ask) ev.push(say(wantAt + 60e3, buyer, pickOne(ASK).replace('{city}', city[buyer])));
  const acc = after(wantAt, 1, 20);
  ev.push(sys(acc, 'accept', seller));
  if (r() < 0.5) ev.push(say(acc + 90e3, seller, pickOne(ACCEPTED)));
  const paid = after(acc, 1, 30);
  ev.push(sys(paid, 'paid', buyer));
  const shipped = after(paid, 10, 48);
  ev.push(sys(shipped, 'shipped', seller));
  if (r() < 0.6) ev.push(say(shipped + 120e3, seller, pickOne(SHIPPED)));
  const received = after(shipped, 24, 96);
  ev.push(sys(received, 'received', buyer));
  if (r() < 0.3) ev.push(say(received + 180e3, buyer, pickOne(THANKS)));
  const toSeller = rate.toSeller ?? (r() < 0.75 ? stars() : null);
  const toBuyer = rate.toBuyer ?? (r() < 0.55 ? stars() : null);
  if (toSeller) ev.push({ t: after(received, 1, 48), rating: [buyer, seller, toSeller, rate.toSellerText ?? (r() < 0.8 ? pickOne(TO_SELLER[toSeller]) : null)] });
  if (toBuyer) ev.push({ t: after(received, 2, 72), rating: [seller, buyer, toBuyer, rate.toBuyerText ?? (r() < 0.7 ? pickOne(TO_BUYER[toBuyer]) : null)] });
  return { ev, received };
}

// =====================================================================
db.exec('BEGIN');

// ---------- limpieza de los datos de ejemplo anteriores ----------
const dealIds = `SELECT id FROM deals WHERE seller_id IN (${inList}) OR buyer_id IN (${inList})`;
db.exec(`
  DELETE FROM messages WHERE deal_id IN (${dealIds});
  DELETE FROM ratings WHERE deal_id IN (${dealIds}) OR from_id IN (${inList}) OR to_id IN (${inList});
  DELETE FROM deals WHERE seller_id IN (${inList}) OR buyer_id IN (${inList});
  DELETE FROM payment_orders WHERE mode='sandbox' AND (buyer_id IN (${inList}) OR seller_id IN (${inList}));
  DELETE FROM cart_items WHERE user_id IN (${inList}) OR listing_id IN (SELECT id FROM listings WHERE seller_id IN (${inList}));
  DELETE FROM listings WHERE seller_id IN (${inList});
  DELETE FROM garage WHERE user_id IN (${inList});
  DELETE FROM wishlist WHERE user_id IN (${inList});
  DELETE FROM follows WHERE follower_id IN (${inList}) OR followed_id IN (${inList});
  DELETE FROM list_items WHERE list_id IN (SELECT id FROM lists WHERE user_id IN (${inList}));
  DELETE FROM post_likes WHERE user_id IN (${inList}) OR post_id IN (SELECT id FROM posts WHERE user_id IN (${inList}));
  DELETE FROM post_comments WHERE user_id IN (${inList}) OR post_id IN (SELECT id FROM posts WHERE user_id IN (${inList}));
  DELETE FROM posts WHERE user_id IN (${inList});
`);
// Perfiles: ciudad, «sobre mí» y una fecha de alta anterior a todo lo que han hecho. Los vendedores
// enseñan su garaje; la cuenta «demo» empieza privada para poder probar el cambio.
for (const [u, loc, days, bio] of DEMO) {
  const id = ids[DEMO.findIndex((d) => d[0] === u)];
  db.prepare('UPDATE users SET location = ?, bio = ?, created_at = ?, public = ? WHERE id = ?').run(loc, bio, fmt(at(days)), id === demo ? 0 : 1, id);
}

// ---------- coches de cada coleccionista ----------
const SHOWCASE = [
  'lamborghini-countach-lp-5000-qv-2023-hkc47-giallo-sole', 'porsche-911-gt3-2023-hkc44-shark-blue',
  'mclaren-720s-2023-hkc43-ventura-orange', 'nissan-skyline-gt-r-bnr34-2023-hnt21-silver',
  'ferrari-f50-2025-jbk56-rosso-barchetta', 'lamborghini-huracan-lp-610-4-2021-grj74-verde-ithaca',
];
const TORERO = 'torero-1969-spectraflame-rose';
const skip = new Set([...SHOWCASE, TORERO]);
const withImg = db.prepare("SELECT COUNT(*) c FROM cars WHERE image_url IS NOT NULL AND kind = 'car'").get().c > 200
  ? "AND kind = 'car' AND image_url IS NOT NULL" : "AND kind = 'car'";
// El catálogo clasifica como coche algún juego de pistas («… Race Set») y prototipos sin año: fuera de los ejemplos.
const isCar = (c) => !/(set|playset|prototype)/i.test(c.name);
const sample = (where, n) => shuffle(db.prepare(`SELECT id, name, tier, est_price FROM cars WHERE ${where} ${withImg} AND year IS NOT NULL ORDER BY rid`).all()
  .filter((c) => !skip.has(c.id) && isCar(c))).slice(0, n);
const pool = [
  ...sample("tier IN ('sth','rlc','redline','convention')", 60),
  ...sample("tier IN ('premium','th','vintage')", 90),
  ...sample("tier = 'mainline'", 110),
];
const goodBuy = (c) => c.est_price >= 6 && c.est_price <= 60 && c.tier !== 'mainline';

// Plan por coche: se queda en el garaje, se anuncia o ya se vendió (y entonces está en el garaje del comprador).
const plan = pool.map((car, i) => {
  const owner = ids[i % ids.length];
  const { pack, cond } = condPack();
  const paid = owner !== demo && r() < 0.1 ? null : human(car.est_price * (0.55 + r() * 0.6));
  const addedDays = 20 + Math.floor(r() * (since[owner] - 40));
  const roll = r();
  const role = owner === demo ? 'keep' : roll < 0.5 ? 'active' : roll < 0.62 ? 'sold' : 'keep';
  return { car, owner, pack, cond, paid, addedDays, role };
});

// La cuenta demo vende siete de sus coches: cinco anunciados (dos con interesados), uno pagado que
// le toca enviar y dos ya vendidos y valorados.
const demoSell = plan.filter((p) => p.owner === demo && goodBuy(p.car)).slice(0, 7);
['active', 'active', 'active', 'active', 'active', 'paid', 'sold'].forEach((role, k) => { if (demoSell[k]) demoSell[k].role = role; });
const demoSold2 = plan.find((p) => p.owner === demo && p.role === 'keep' && p.car.est_price >= 4 && !demoSell.includes(p));
if (demoSold2) { demoSold2.role = 'sold'; demoSell.push(demoSold2); }
// Lo que compra la cuenta demo: un anuncio de cada vendedor, en una fase distinta del trato.
const buyFrom = (seller) => plan.find((p) => p.owner === seller && p.role === 'active' && goodBuy(p.car) && !p.tag);
const tag = (p, t) => { if (p) p.tag = t; return p; };
const B = {
  open: tag(buyFrom(iker), 'B-open'),
  accepted: tag(buyFrom(lola), 'B-accepted'),
  paid: tag(buyFrom(sth), 'B-paid'),
  shipped: tag(buyFrom(paco), 'B-shipped'),
  lost: tag(buyFrom(rafa), 'B-lost'), // se lo vendió a otra persona mientras demo preguntaba
};

const later = []; // filas de garaje de compras (se insertan al final, salvo si se revenden)
const owned = {}; // `${user}|${car}` -> filas compradas pendientes

for (const p of plan) {
  // Lo vendido ya no está en el garaje del vendedor (tampoco el coche que rafa vende a lola más abajo).
  if (p.role === 'sold' || p.tag === 'B-lost') continue;
  p.gid = gid(addGarage.run(p.owner, p.car.id, p.cond, p.pack, p.paid, null, fmt(at(p.addedDays))));
}

// Tres series recientes a medias en el garaje de demo (para «Mis series» y «te faltan»).
const seriesPool = shuffle(db.prepare(`SELECT series, year, COUNT(*) n FROM cars
  WHERE kind = 'car' AND year BETWEEN 2022 AND 2025 AND series IS NOT NULL AND image_url IS NOT NULL
    AND series LIKE 'HW %' GROUP BY series, year HAVING n BETWEEN 8 AND 24 ORDER BY series, year`).all());
const demoSeries = seriesPool.slice(0, 3);
[0.75, 0.5, 0.3].forEach((share, i) => {
  const set = demoSeries[i];
  if (!set) return;
  const cars = db.prepare('SELECT id, est_price FROM cars WHERE series = ? AND year = ? AND image_url IS NOT NULL ORDER BY name, id').all(set.series, set.year);
  cars.slice(0, Math.max(2, Math.round(cars.length * share))).forEach((car) => {
    const blister = r() < 0.5;
    addGarage.run(demo, car.id, blister ? 'Nuevo' : 'Como nuevo', blister ? 'Blíster' : 'Suelto', human(car.est_price * (0.6 + r() * 0.5)), null, fmt(at(5 + Math.floor(r() * 200))));
  });
});

// ---------- anuncios activos ----------
for (const p of plan) {
  if (p.role !== 'active' && p.role !== 'paid') continue;
  const price = human(p.car.est_price * (0.85 + r() * 0.4));
  // Los anuncios que tienen trato con demo se publicaron antes del trato (hace 8-22 días).
  const withDeal = p.tag || p.owner === demo;
  const created = withDeal ? at(8 + Math.floor(r() * 15)) : at(1 + Math.floor(r() * Math.min(25, p.addedDays - 2)));
  p.price = price;
  p.listedAt = created;
  p.listing = gid(addListing.run(p.owner, p.car.id, p.gid ?? null, price, p.cond, p.pack, describe(p.pack, p.cond, p.owner), 'active', null, fmt(created), null));
}

// ---------- ventas pasadas (todas con su trato cerrado, como las deja la web) ----------
const sales = [];
for (const p of plan.filter((x) => x.role === 'sold' && x.owner !== demo)) {
  const buyer = pickOne(others.filter((u) => u !== p.owner));
  sales.push({ car: p.car, seller: p.owner, buyer, pack: p.pack, cond: p.cond, price: human(p.car.est_price * (0.8 + r() * 0.4)), wantDays: 14 + Math.floor(r() * 220) });
}
// Coches de escaparate: varios vendedores y un historial de ventas con una deriva suave al alza,
// para que la ficha (vendedores y gráfico de precios reales) se vea como con uso.
const showcase = SHOWCASE.map((id) => carOf.get(id)).filter(Boolean);
for (const car of showcase) {
  const base = Math.max(6, car.est_price);
  for (let k = 0; k < 9; k++) {
    const { pack, cond } = condPack();
    sales.push({ car, seller: others[k % 5], buyer: others[(k + 2) % 5], pack, cond,
      price: human(base * (0.72 + k * 0.035 + (r() - 0.5) * 0.12)), wantDays: 335 - k * 36 + Math.floor(r() * 10) });
  }
}
sales.sort((a, b) => b.wantDays - a.wantDays);
for (const s of sales) {
  const wantAt = at(s.wantDays);
  const listedAt = at(s.wantDays + 1 + Math.floor(r() * 18));
  // Si el vendedor lo había comprado aquí antes, ese ejemplar sale de su garaje.
  const prev = owned[`${s.seller}|${s.car.id}`];
  if (prev?.length && prev[0].at < listedAt) { const i = later.indexOf(prev.shift()); if (i >= 0) later.splice(i, 1); }
  const { ev, received } = closedDealEvents({ seller: s.seller, buyer: s.buyer, wantAt });
  const l = gid(addListing.run(s.seller, s.car.id, null, s.price, s.cond, s.pack, describe(s.pack, s.cond, s.seller), 'sold', s.buyer, fmt(listedAt), fmt(received)));
  insertDeal({ listingId: l, carId: s.car.id, seller: s.seller, buyer: s.buyer, price: s.price, status: 'received', events: ev });
  const row = { user: s.buyer, car: s.car.id, cond: s.cond, pack: s.pack, paid: s.price, at: received };
  later.push(row);
  (owned[`${s.buyer}|${s.car.id}`] ??= []).push(row);
}

// Anuncios activos de escaparate: si el vendedor compró ese coche aquí, anuncia ese ejemplar.
for (const car of showcase) {
  const base = Math.max(6, car.est_price);
  others.forEach((seller) => {
    if (r() < 0.2) return;
    const bought = owned[`${seller}|${car.id}`]?.shift();
    if (bought && later.includes(bought)) later.splice(later.indexOf(bought), 1);
    const { pack, cond } = bought ?? condPack();
    const price = human(base * (0.8 + r() * 0.55));
    const addedAt = bought ? bought.at : at(60 + Math.floor(r() * 300));
    const g = gid(addGarage.run(seller, car.id, cond, pack, bought ? bought.paid : human(price * 0.7), bought ? 'Comprado en el mercado' : null, fmt(addedAt)));
    const listed = Math.max(addedAt + 2 * DAY, at(1 + Math.floor(r() * 25)));
    addListing.run(seller, car.id, g, price, cond, pack, describe(pack, cond, seller), 'active', null, fmt(Math.min(listed, NOW - DAY)), null);
  });
}

// ---------- los tratos de la cuenta demo ----------
const key = {};
const reserve = db.prepare(`UPDATE listings SET status = 'reserved' WHERE id = ?`);
const markSold = db.prepare(`UPDATE listings SET status = 'sold', buyer_id = ?, sold_at = ?, garage_id = NULL WHERE id = ?`);

// Como comprador. 1) Interesado: ha escrito a @jdm_iker y espera respuesta.
if (B.open) {
  const p = B.open;
  const t = Math.max(p.listedAt + 6 * H, hoursAgo(26));
  key.compra_interesado = insertDeal({ listingId: p.listing, carId: p.car.id, seller: p.owner, buyer: demo, price: p.price, status: 'open', events: [
    sys(t, 'want', demo), say(t + 60e3, demo, `Hola, ¿sigue disponible? Lo tengo en mi lista de deseos desde hace tiempo. ¿Lo enviarías a Madrid?`),
  ] });
}
// 2) Reservado: @garaje_lola ha aceptado; a demo le toca pagar.
if (B.accepted) {
  const p = B.accepted;
  const t = Math.max(p.listedAt + 4 * H, at(3, 18));
  const acc = after(t, 2, 5);
  key.compra_reservado = insertDeal({ listingId: p.listing, carId: p.car.id, seller: p.owner, buyer: demo, price: p.price, status: 'accepted', events: [
    sys(t, 'want', demo), say(t + 60e3, demo, '¡Hola! Me lo quedo. ¿Cómo prefieres que te pague?'),
    sys(acc, 'accept', lola), say(acc + 120e3, lola, 'Reservado para ti. Te paso por aquí los datos para el pago cuando me digas.'),
    say(after(acc, 1, 3), demo, 'Perfecto, mañana a primera hora te lo pago.'),
  ] });
  reserve.run(p.listing);
}
// 3) Pagado: demo ha pagado a @sth_hunter, que tiene que enviarlo.
if (B.paid) {
  const p = B.paid;
  const t = Math.max(p.listedAt + 4 * H, at(5, 12));
  const acc = after(t, 3, 8);
  const paid = at(2, 10);
  key.compra_pagado = insertDeal({ listingId: p.listing, carId: p.car.id, seller: p.owner, buyer: demo, price: p.price, status: 'paid', events: [
    sys(t, 'want', demo), say(t + 60e3, demo, 'Buenas, ¿lo puedes enviar en caja rígida?'),
    sys(acc, 'accept', sth), say(acc + 90e3, sth, 'Sí, siempre los mando en caja. Queda reservado.'),
    sys(paid, 'paid', demo), say(paid + 60e3, demo, 'Pago hecho. Avísame cuando salga.'),
    say(after(paid, 2, 6), sth, 'Recibido, gracias. Lo envío en cuanto pueda pasar por la oficina de correos.'),
  ] });
  reserve.run(p.listing);
}
// 4) Enviado: @vintage_paco lo ha mandado; demo aún no ha leído el aviso (sale como no leído).
if (B.shipped) {
  const p = B.shipped;
  const t = Math.max(p.listedAt + 4 * H, at(6, 11));
  const acc = after(t, 2, 6);
  const paid = after(acc, 3, 20);
  const shipped = hoursAgo(5);
  key.compra_enviado = insertDeal({ listingId: p.listing, carId: p.car.id, seller: p.owner, buyer: demo, price: p.price, status: 'shipped', events: [
    sys(t, 'want', demo), say(t + 60e3, demo, 'Hola, me interesa. ¿Envías a Madrid?'),
    say(t + 3 * H, paco, 'Sí, envío a toda España. Si te parece bien, te lo reservo.'),
    sys(acc, 'accept', paco), sys(paid, 'paid', demo),
    sys(shipped, 'shipped', paco), say(shipped + 120e3, paco, 'Enviado por certificado, bien protegido en caja. Te paso aquí el número de seguimiento.'),
  ], seen: { buyer: shipped - 2 * H } });
  reserve.run(p.listing);
}
// 5) Recibido y valorado: el Torero de 1969 que demo compró a @redline_rafa.
const torero = carOf.get(TORERO);
if (torero) {
  const price = human(torero.est_price * 1.05);
  const listedAt = at(41);
  const l = gid(addListing.run(rafa, TORERO, null, price, 'Buen estado', 'Suelto', 'Redline original de 1969, Spectraflame rosa con algún roce en los cantos. Ruedas rectas.', 'active', null, fmt(listedAt), null));
  const want = at(22, 19);
  const acc = after(want, 1, 3);
  const paid = after(acc, 10, 16);
  const shipped = after(paid, 18, 26);
  const received = after(shipped, 40, 56);
  key.compra_recibido = insertDeal({ listingId: l, carId: TORERO, seller: rafa, buyer: demo, price, status: 'received', events: [
    sys(want, 'want', demo), say(want + 60e3, demo, 'Hola, me interesa. ¿Envías a Madrid?'),
    say(want + 40 * 60e3, rafa, 'Sí, sin problema. Envío certificado.'),
    sys(acc, 'accept', rafa), sys(paid, 'paid', demo),
    sys(shipped, 'shipped', rafa), say(shipped + 120e3, rafa, 'Enviado certificado, te paso el seguimiento por aquí.'),
    sys(received, 'received', demo), say(received + 120e3, demo, 'Ha llegado perfecto. ¡Gracias!'),
    { t: after(received, 0.2, 1), rating: [demo, rafa, 5, 'Trato rápido y muy bien embalado.'] },
    { t: after(received, 3, 20), rating: [rafa, demo, 5, 'Pago al momento y muy buena comunicación. Un placer.'] },
  ] });
  markSold.run(demo, fmt(received), l);
  later.push({ user: demo, car: TORERO, cond: 'Buen estado', pack: 'Suelto', paid: price, at: received });
}
// 6) Rechazado: demo preguntó por un coche de @redline_rafa, pero se lo quedó @garaje_lola.
if (B.lost) {
  const p = B.lost;
  const want = Math.max(p.listedAt + 3 * H, at(16, 11));
  const lolaWant = want + 2 * H;
  const acc = after(lolaWant, 2, 6);
  const paid = after(acc, 3, 12);
  const shipped = after(paid, 16, 30);
  const received = after(shipped, 40, 70);
  key.compra_rechazada = insertDeal({ listingId: p.listing, carId: p.car.id, seller: rafa, buyer: demo, price: p.price, status: 'declined', events: [
    sys(want, 'want', demo), say(want + 60e3, demo, '¿Me harías un pequeño descuento si espero a juntarlo con otro?'),
    say(after(want, 3, 6), rafa, 'Ahora mismo no puedo bajarlo, lo siento: hay otra persona que lo quiere al precio del anuncio.'),
    sys(received + 1000, 'soldelsewhere', null),
  ] });
  insertDeal({ listingId: p.listing, carId: p.car.id, seller: rafa, buyer: lola, price: p.price, status: 'received', events: [
    sys(lolaWant, 'want', lola), say(lolaWant + 60e3, lola, 'Me lo quedo al precio del anuncio.'),
    sys(acc, 'accept', rafa), sys(paid, 'paid', lola), sys(shipped, 'shipped', rafa), sys(received, 'received', lola),
    { t: after(received, 1, 10), rating: [lola, rafa, 5, pickOne(TO_SELLER[5])] },
  ] });
  markSold.run(lola, fmt(received), p.listing);
  later.push({ user: lola, car: p.car.id, cond: p.cond, pack: p.pack, paid: p.price, at: received });
}

// Como vendedor. Interesados en dos anuncios de demo (uno sin leer) y una venta pagada que le toca enviar.
const dSell = demoSell.filter((p) => p.role === 'active');
if (dSell[0]) {
  const p = dSell[0];
  const t = hoursAgo(3);
  key.venta_interesado_sin_leer = insertDeal({ listingId: p.listing, carId: p.car.id, seller: demo, buyer: lola, price: p.price, status: 'open', events: [
    sys(t, 'want', lola), say(t + 60e3, lola, 'Hola, ¿sigue disponible? ¿Cuánto sería el envío a Sevilla?'),
  ], seen: { seller: t - 6 * H } });
}
if (dSell[1]) {
  const p = dSell[1];
  const t = Math.max(p.listedAt + 5 * H, at(2, 20));
  const offer = human(p.price * 0.85);
  key.venta_interesado_oferta = insertDeal({ listingId: p.listing, carId: p.car.id, seller: demo, buyer: iker, price: p.price, status: 'open', events: [
    sys(t, 'want', iker), say(t + 60e3, iker, `¡Buenas! ¿Me lo dejarías en ${String(offer).replace('.', ',')} €?`),
    say(after(t, 1, 3), demo, 'Por uno solo no puedo bajar, pero si te llevas dos anuncios te pago yo el envío.'),
    say(after(t, 4, 10), iker, 'Vale, miro qué más tienes y te digo.'),
  ] });
}
const pPaid = demoSell.find((p) => p.role === 'paid');
if (pPaid) {
  const t = Math.max(pPaid.listedAt + 4 * H, at(4, 13));
  const acc = after(t, 1, 4);
  const paid = Math.max(after(acc, 20, 40), hoursAgo(20));
  key.venta_pagada_por_enviar = insertDeal({ listingId: pPaid.listing, carId: pPaid.car.id, seller: demo, buyer: sth, price: pPaid.price, status: 'paid', events: [
    sys(t, 'want', sth), say(t + 60e3, sth, 'Lo quiero. ¿Puedes enviarlo en caja rígida?'),
    sys(acc, 'accept', demo), say(acc + 60e3, demo, 'Claro. Reservado; te paso por aquí los datos para el pago.'),
    sys(paid, 'paid', sth), say(paid + 60e3, sth, 'Pago hecho. Avísame cuando salga.'),
  ] });
  reserve.run(pPaid.listing);
}
// Dos ventas terminadas y valoradas (una de 5 estrellas y otra de 4).
demoSell.filter((p) => p.role === 'sold').forEach((p, k) => {
  const buyer = k === 0 ? paco : iker;
  const price = human(p.car.est_price * (0.95 + r() * 0.2));
  const wantAt = at(k === 0 ? 16 : 44, 17);
  const { ev, received } = closedDealEvents({ seller: demo, buyer, wantAt, ask: true, rate: k === 0
    ? { toSeller: 5, toSellerText: 'Llegó perfecto y antes de lo previsto. Vendedor de fiar.', toBuyer: 5, toBuyerText: 'Pago rápido, todo correcto.' }
    : { toSeller: 4, toSellerText: 'Todo correcto; el embalaje, un poco justo.', toBuyer: 5, toBuyerText: 'Comprador serio y muy amable.' } });
  const l = gid(addListing.run(demo, p.car.id, null, price, p.cond, p.pack, describe(p.pack, p.cond, demo), 'sold', buyer, fmt(at(k === 0 ? 24 : 58)), fmt(received)));
  key[`venta_recibida_${k + 1}`] = insertDeal({ listingId: l, carId: p.car.id, seller: demo, buyer, price, status: 'received', events: ev });
  later.push({ user: buyer, car: p.car.id, cond: p.cond, pack: p.pack, paid: price, at: received });
});

// Lo comprado entra en el garaje del comprador, como hace la web al confirmar «recibido».
for (const row of later) addGarage.run(row.user, row.car, row.cond, row.pack, row.paid, 'Comprado en el mercado', fmt(row.at));

// ---------- lista de deseos de demo ----------
const mine = new Set(db.prepare('SELECT car_id FROM garage WHERE user_id = ?').all(demo).map((x) => x.car_id));
const tagged = new Set(Object.values(B).filter(Boolean).map((p) => p.car.id));
if (B.open) addWish.run(demo, B.open.car.id, fmt(at(40)));
plan.filter((p) => p.owner !== demo && p.role === 'active' && !tagged.has(p.car.id) && !mine.has(p.car.id)).slice(0, 3)
  .forEach((p) => addWish.run(demo, p.car.id, fmt(at(5 + Math.floor(r() * 80)))));
shuffle(db.prepare(`SELECT id, name FROM cars WHERE tier IN ('sth','rlc') ${withImg} ORDER BY rid`).all()).filter((c) => !mine.has(c.id) && isCar(c)).slice(0, 4)
  .forEach((c) => addWish.run(demo, c.id, fmt(at(10 + Math.floor(r() * 150)))));

// ---------- listas propias (se reutiliza el id si ya existían, para que los enlaces no cambien) ----------
const LISTS = [
  { user: demo, name: 'Clásicos japoneses', note: 'Los japoneses que quiero conseguir. Si tienes alguno, escríbeme.', public: 1, days: 70,
    cars: () => [...[...mine].filter((id) => /nissan|toyota|honda|mazda|datsun|acura|skyline|supra|civic/i.test(id)).slice(0, 3),
      ...shuffle(db.prepare(`SELECT id, name FROM cars WHERE tier = 'premium' AND brand IN ('Nissan','Toyota','Honda','Mazda','Datsun') ${withImg} ORDER BY rid`).all().filter(isCar).map((c) => c.id)).slice(0, 6)] },
  { user: demo, name: 'Favoritos de la vitrina', note: 'Los que nunca vendería.', public: 0, days: 120,
    cars: () => db.prepare(`SELECT g.car_id id FROM garage g JOIN cars c ON c.id = g.car_id WHERE g.user_id = ? ORDER BY c.est_price DESC, c.id LIMIT 6`).all(demo).map((c) => c.id) },
  { user: rafa, name: 'Redlines que busco', note: 'Si tienes alguno, escríbeme.', public: 1, days: 200,
    cars: () => shuffle(db.prepare(`SELECT id, name FROM cars WHERE tier = 'redline' ${withImg} AND id NOT IN (SELECT car_id FROM garage WHERE user_id = ?) ORDER BY rid`).all(rafa).filter(isCar).map((c) => c.id)).slice(0, 6) },
];
const keep = [];
for (const L of LISTS) {
  const created = at(L.days);
  const old = db.prepare('SELECT id FROM lists WHERE user_id = ? AND name = ? ORDER BY id LIMIT 1').get(L.user, L.name);
  const id = old ? old.id : gid(db.prepare('INSERT INTO lists (user_id, name, note, public, created_at) VALUES (?,?,?,?,?)').run(L.user, L.name, L.note, L.public, fmt(created)));
  if (old) db.prepare('UPDATE lists SET note = ?, public = ?, created_at = ? WHERE id = ?').run(L.note, L.public, fmt(created), id);
  [...new Set(L.cars())].forEach((car, k) => db.prepare('INSERT OR IGNORE INTO list_items (list_id, car_id, added_at) VALUES (?,?,?)').run(id, car, fmt(created + (k + 1) * DAY * 3)));
  keep.push(id);
  if (L.user === demo) key[`lista_${L.public ? 'publica' : 'privada'}`] = id;
}
db.exec(`DELETE FROM lists WHERE user_id IN (${inList}) AND id NOT IN (${keep.join(',')})`);

// ---------- a quién sigue cada uno ----------
for (const [a, b] of [[demo, rafa], [demo, iker], [demo, lola], [lola, demo], [sth, demo], [rafa, paco], [paco, rafa], [iker, sth], [lola, rafa], [sth, iker]]) {
  addFollow.run(a, b, fmt(at(10 + Math.floor(r() * 180))));
}

// ---------- comunidad: unas pocas publicaciones de ejemplo (solo en esta base; producción sale sin ninguna) ----------
// Textos genéricos de coleccionista, sin precios ni datos de nadie. El coche enlazado sale del garaje de quien publica.
const addPost = db.prepare('INSERT INTO posts (user_id, body, car_id, garage_id, created_at) VALUES (?,?,?,?,?)');
const addComment = db.prepare('INSERT INTO post_comments (post_id, user_id, body, created_at) VALUES (?,?,?,?)');
const addLike = db.prepare('INSERT OR IGNORE INTO post_likes (post_id, user_id, created_at) VALUES (?,?,?)');
const fromGarage = (u) => db.prepare('SELECT id, car_id FROM garage WHERE user_id = ? ORDER BY created_at DESC, id LIMIT 1').get(u);
const POSTS = [
  { user: rafa, days: 12, car: true, body: 'Hoy ha entrado este en la vitrina. Llevaba tiempo detrás de él.',
    comments: [[demo, 'Qué buena pieza. ¿Lo tienes en blíster o suelto?'], [rafa, 'Suelto, pero en muy buen estado.']], likes: [demo, lola, paco] },
  { user: lola, days: 7, car: false, body: '¿Cómo guardáis los blísteres para que no se doblen las esquinas? Acepto ideas.',
    comments: [[sth, 'Protectores de plástico y en vertical, nunca apilados.'], [iker, 'Yo uso cajas de archivo con separadores.']], likes: [demo, sth] },
  { user: iker, days: 4, car: true, body: 'Ordenando la colección por años. Este es de los que más me gustan.',
    comments: [], likes: [sth] },
  { user: demo, days: 2, car: true, body: 'Primera publicación desde la cuenta de demostración. Este es uno de mis favoritos.',
    comments: [[lola, '¡Bienvenido a la comunidad!']], likes: [lola, rafa] },
];
for (const P of POSTS) {
  const g = P.car ? fromGarage(P.user) : undefined;
  const when = at(P.days);
  const id = gid(addPost.run(P.user, P.body, g ? g.car_id : null, g ? g.id : null, fmt(when)));
  P.comments.forEach(([u, text], k) => addComment.run(id, u, text, fmt(when + (k + 1) * 3 * H)));
  P.likes.forEach((u, k) => addLike.run(id, u, fmt(when + (k + 1) * 2 * H)));
  if (P.user === demo) key.publicacion = id;
}

// ---------- lotes y tienda (ejemplos de demostración) ----------
// Para que se vean las pestañas «Lotes», «Tiendas» y «Particulares» de la portada y los filtros del mercado. Inventado
// como todo lo de este archivo: @redline_rafa vende como tienda y cuatro anuncios activos de @garaje_lola y
// @vintage_paco sin tratos son lotes. Los datos reales nunca se reclasifican: quedan como pieza suelta y particular.
db.prepare(`UPDATE users SET seller_type = CASE WHEN id = ? THEN 'tienda' ELSE 'particular' END WHERE id IN (${inList})`).run(rafa);
const LOT_TEXT = 'Lote: este coche y otros dos de la misma serie, por un solo precio. Pregunta por fotos de todos.';
for (const { id } of db.prepare(`SELECT id FROM listings WHERE seller_id IN (?, ?) AND status = 'active'
    AND id NOT IN (SELECT listing_id FROM deals WHERE listing_id IS NOT NULL) ORDER BY id LIMIT 4`).all(lola, paco)) {
  db.prepare('UPDATE listings SET is_lot = 1, description = ? WHERE id = ?').run(LOT_TEXT, id);
}
demoCommerce(db,ids);
db.exec('COMMIT');

// ---------- resumen ----------
const c = (t, w = '') => db.prepare(`SELECT COUNT(*) c FROM ${t} ${w}`).get().c;
console.log(`Demo lista: ${c('users')} usuarios, ${c('garage')} coches en garajes, ${c('listings')} anuncios (${c('listings', "WHERE status = 'active'")} activos), `
  + `${c('deals')} tratos, ${c('messages')} mensajes, ${c('ratings')} valoraciones, ${c('wishlist')} deseos, ${c('lists')} listas, ${c('follows')} seguidos, `
  + `${c('posts')} publicaciones, ${c('post_comments')} comentarios, ${c('post_likes')} me gusta.`);
console.log('Recorridos de la cuenta demo (ids):', JSON.stringify(key));
