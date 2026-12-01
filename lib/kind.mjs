// Clasifica cada entrada del catálogo: coche a escala 1:64 ('car'), monster truck ('monster')
// u otro producto ('other': skates de dedo, otras escalas, aviones, naves, radiocontrol…).
// La wiki no trae este dato, así que se deduce del nombre de la serie y del modelo.

const MONSTER = /monster\s*(trucks?|jam|duo)|demolition doubles|freestyle wreckers|crash legends/i;
const OTHER = new RegExp(
  [
    'skate', 'fingerboard', 'tony hawk',
    '\\b1[:/](8|10|12|18|24|32|43|50|87)\\b', // otras escalas
    'sky busters', 'starships?', 'pull-?back', 'battle force', '\\br/?c\\b', 'radio control',
    '\\belite\\b(?! 64)', 'play ?sets?', 'track ?sets?', 'micro', 'key ?chains?', 'world of cars',
  ].join('|'),
  'i',
);

/** Clasificación de una versión solo por sus propios textos. */
export function kindOf({ series, casting, name }) {
  const s = `${series ?? ''} | ${casting ?? ''} | ${name ?? ''}`;
  if (MONSTER.test(s)) return 'monster';
  if (OTHER.test(s)) return 'other';
  return 'car';
}

/**
 * Clasifica un catálogo entero. Muchas versiones de un monster truck van en series de nombre neutro
 * («Standard», «Tour Favorites»), así que si la mayoría de las versiones de un modelo no son coches,
 * se arrastra a todo el modelo. `monsterCastings` son los modelos que la propia wiki describe como
 * monster trucks. Devuelve Map id → kind.
 */
export function classify(rows, monsterCastings = new Set()) {
  const own = new Map();
  const tally = new Map();
  for (const r of rows) {
    const k = kindOf(r);
    own.set(r.id, k);
    const key = r.casting ?? r.name;
    const t = tally.get(key) ?? { car: 0, monster: 0, other: 0 };
    t[k]++;
    tally.set(key, t);
  }
  const out = new Map();
  for (const r of rows) {
    const t = tally.get(r.casting ?? r.name);
    const n = t.car + t.monster + t.other;
    // La descripción sola no basta («Nissan Hardbody» es un 1:64 con estética de monster truck):
    // hace falta además alguna versión en una serie de monster trucks.
    const hinted = monsterCastings.has(r.casting ?? r.name) && t.monster > 0;
    const major = t.monster * 2 > n || hinted ? 'monster' : t.other * 2 > n ? 'other' : null;
    const k = own.get(r.id);
    out.set(r.id, k === 'car' && major ? major : k);
  }

  // Las series de Monster Jam con nombre neutro («Standard», «Tour Favorites 2»…) se reconocen porque
  // la mayoría de lo que contienen ya es monster truck; sus versiones arrastran a su vez al modelo.
  // Se repite unas pocas veces hasta que deja de haber cambios.
  for (let round = 0; round < 4; round++) {
    const bySeries = new Map();
    for (const r of rows) {
      if (!r.series) continue;
      const t = bySeries.get(r.series) ?? { m: 0, n: 0 };
      t.n++;
      if (out.get(r.id) === 'monster') t.m++;
      bySeries.set(r.series, t);
    }
    const byCasting = new Map();
    for (const r of rows) {
      const s = r.series && bySeries.get(r.series);
      const monsterish = out.get(r.id) === 'monster' || (s && s.m >= 4 && s.m * 2 > s.n);
      const key = r.casting ?? r.name;
      const t = byCasting.get(key) ?? { m: 0, n: 0 };
      t.n++;
      if (monsterish) t.m++;
      byCasting.set(key, t);
    }
    let changed = 0;
    for (const r of rows) {
      if (out.get(r.id) !== 'car') continue;
      const t = byCasting.get(r.casting ?? r.name);
      if (t.m * 2 > t.n) { out.set(r.id, 'monster'); changed++; }
    }
    if (!changed) break;
  }
  return out;
}

/** Modelos cuya descripción en la wiki empieza diciendo que son monster trucks. */
export function monsterCastingsFrom(castings) {
  const set = new Set();
  for (const c of castings) if (/monster\s*(jam|trucks?)/i.test((c.description ?? '').slice(0, 220))) set.add(c.name);
  return set;
}

export const KIND_LABEL = { car: 'Coches 1:64', monster: 'Monster trucks', other: 'Otros productos' };
