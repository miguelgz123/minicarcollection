// Modelo de precios DEMO. No son ventas reales: es una estimación determinista
// por coche (misma entrada, mismo resultado) para poder enseñar valor de garaje
// y tendencias mientras no haya una fuente de precios de mercado conectada.

export function hash32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TIERS = {
  sth: 'Super Treasure Hunt',
  th: 'Treasure Hunt',
  rlc: 'Red Line Club',
  convention: 'Convención / exclusivo',
  redline: 'Redline (1968-1977)',
  premium: 'Premium',
  vintage: 'Vintage (1978-1994)',
  mainline: 'Mainline',
};

export function tierOf(car) {
  const s = `${car.series || ''} ${car.notes || ''}`.toLowerCase();
  const series = (car.series || '').toLowerCase();
  if (/super treasure hunt|\bsth\b|super t-?hunt/.test(s)) return 'sth';
  if (/treasure hunt|t-?hunt/.test(series)) return 'th';
  if (/red line club|\brlc\b|hwc\b|hotwheelscollectors|sELECTIONs/i.test(series)) return 'rlc';
  if (/convention|sdcc|comic-?con|nationals|employee|toy fair|mexico convention/.test(series)) return 'convention';
  if (car.year && car.year >= 1968 && car.year <= 1977) return 'redline';
  if (/car culture|premium|boulevard|team transport|pop culture|retro entertainment|replica entertainment|100%|elite 64|garage|real riders|ultra hots|classics|cool classics|heritage|vintage racing|id\b|fast & furious|forza|gran turismo/.test(series)) return 'premium';
  if (car.year && car.year >= 1978 && car.year <= 1994) return 'vintage';
  return 'mainline';
}

const RANGES = {
  sth: [28, 190],
  th: [4, 28],
  rlc: [45, 320],
  convention: [60, 420],
  redline: [30, 380],
  premium: [8, 42],
  vintage: [5, 45],
  mainline: [1.5, 6],
};

const HOT = /skyline|gt-?r|porsche|civic|supra|datsun|510|bmw|ferrari|lamborghini|mustang|camaro|volkswagen|vw |beetle|kombi|drag bus|bone shaker|twin mill|deora|mazda rx|nsx|silvia|ae86|corvette|mercedes|mclaren|gasser|land rover|bronco|charger/i;

export function estimate(car) {
  const tier = tierOf(car);
  const r = rng(hash32(car.id));
  const [lo, hi] = RANGES[tier];
  // sesgo hacia la parte baja del rango: la mayoría de coches valen poco
  let price = lo + (hi - lo) * Math.pow(r(), 2.6);
  if (HOT.test(`${car.name} ${car.casting || ''}`)) price *= 1.25 + r() * 0.6;
  if (tier === 'mainline' && car.year) price *= 1 + Math.max(0, 2026 - car.year) * 0.035;
  if (tier === 'th' && car.year && car.year <= 2012) price *= 2.2;
  const trend = Math.round((((r() + r() + r()) / 3 - 0.44) * 70) * 10) / 10; // aprox. -30%..+39%
  price = price < 10 ? Math.round(price * 20) / 20 : Math.round(price);
  return { tier, est_price: price, trend_30d: trend };
}

/** Histórico mensual (24 puntos) que termina en el precio actual. */
export function priceHistory(id, estPrice, trend30, months = 24) {
  const r = rng(hash32(id + '#h'));
  const out = [];
  let p = estPrice;
  const now = new Date();
  for (let i = 0; i < months; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push({ date: d.toISOString().slice(0, 7), price: Math.max(0.5, Math.round(p * 100) / 100) });
    const step = i === 0 ? trend30 / 100 : (r() - 0.46) * 0.14;
    p = p / (1 + step);
  }
  return out.reverse();
}
