// Contraste WCAG 2.x (AA) de los colores del diseño de la web (Ferrari) en modo día y noche, antes y después de A11.
// Uso: node trabajo/a11/contraste.mjs            → tabla en Markdown por la salida estándar
//      node trabajo/a11/contraste.mjs --check    → sale con código 1 si algún par «después» no llega al mínimo
// Mínimos: texto normal 4,5:1 · texto grande (≥ 24 px, o ≥ 18,66 px en negrita) 3:1 · bordes y estados de controles 3:1.
// Los colores salen de app/globals.css, app/estilos/skin.css, app/estilos/chrome.css y app/estilos/a.css (portada).

const hex = (x) => {
  x = x.replace('#', '');
  if (x.length === 3) x = [...x].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
};
const lum = (c) => {
  const [r, g, b] = hex(c).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** Color semitransparente (rgb, alfa) pintado sobre un fondo opaco. */
const over = (rgb, a, bg) => '#' + hex(bg).map((v, i) => Math.round(rgb[i] * a + v * (1 - a)).toString(16).padStart(2, '0')).join('');

const MIN = { texto: 4.5, grande: 3, borde: 3 };

// [qué, modo, tipo, color antes, color después, fondo antes, fondo después (si cambia)]
const PARES = [
  // Texto principal y secundario
  ['Texto (--text) sobre fondo', 'día', 'texto', '#181818', '#181818', '#ffffff'],
  ['Texto (--text) sobre fondo', 'noche', 'texto', '#f4f4f4', '#f4f4f4', '#0f0f0f'],
  ['Texto secundario (--muted) sobre fondo', 'día', 'texto', '#707070', '#666666', '#ffffff'],
  ['--muted sobre --panel (paneles, tratos, ofertas)', 'día', 'texto', '#707070', '#666666', '#f7f7f7'],
  ['--muted sobre --surface-2 (contadores, sugerencia activa, mensajes del sistema)', 'día', 'texto', '#707070', '#666666', '#f4f4f4'],
  ['--muted sobre --stage (texto «sin foto» en el plató)', 'día', 'texto', '#707070', '#666666', '#ebebeb'],
  ['Texto secundario (--muted) sobre fondo', 'noche', 'texto', '#a0a0a0', '#a0a0a0', '#0f0f0f'],
  ['--muted sobre --surface-2', 'noche', 'texto', '#a0a0a0', '#a0a0a0', '#1d1d1d'],
  ['--muted sobre --stage', 'noche', 'texto', '#a0a0a0', '#a0a0a0', '#1f1f1f'],
  ['Marcador de posición (placeholder) en campos', 'día', 'texto', '#8b949e', '#666666', '#ffffff'],
  ['Marcador de posición (placeholder) en campos', 'noche', 'texto', '#8b949e', '#a0a0a0', '#0f0f0f'],
  ['Portada: rótulos grises de «La gama» y «Novedades» (#8f8f8f)', 'día', 'texto', '#8f8f8f', '#666666', '#ffffff'],
  ['Portada: rótulos grises de «La gama» y «Novedades»', 'noche', 'texto', '#8f8f8f', '#a0a0a0', '#0f0f0f'],
  ['Menú: números y buscador (blanco al 50 % sobre #181818)', 'día y noche', 'texto', over([255, 255, 255], 0.5, '#181818'), over([255, 255, 255], 0.5, '#181818'), '#181818'],
  ['Pie: aviso legal (#969696 sobre #181818)', 'día y noche', 'texto', '#969696', '#969696', '#181818'],
  // Rojo de la marca
  ['Rojo #da291c (rótulos, enlaces al pasar) sobre blanco', 'día', 'texto', '#da291c', '#da291c', '#ffffff'],
  ['Rojo #da291c sobre --panel', 'día', 'texto', '#da291c', '#da291c', '#f7f7f7'],
  ['Rojo #da291c sobre negro (enlaces de la portada al pasar)', 'noche', 'texto', '#da291c', '#f2473a', '#0f0f0f'],
  ['Rojo en cabecera, menú y pie oscuros al pasar (#181818)', 'día y noche', 'texto', '#da291c', '#f2473a', '#181818'],
  ['Rótulos en rojo (--brass de noche #f2473a) sobre fondo', 'noche', 'texto', '#f2473a', '#f2473a', '#0f0f0f'],
  ['Rótulos en rojo (#f2473a) sobre --panel', 'noche', 'texto', '#f2473a', '#f2473a', '#191919'],
  ['Botón principal: blanco sobre rojo #da291c', 'día y noche', 'texto', '#ffffff', '#ffffff', '#da291c'],
  ['Contador rojo (filtros, chat): blanco sobre #da291c', 'día y noche', 'texto', '#ffffff', '#ffffff', '#da291c'],
  // Insignias de tipo de pieza
  ['Insignia Red Line Club (#c9302c)', 'día', 'texto', '#181818', '#ffffff', '#c9302c'],
  ['Insignia Red Line Club (#c9302c)', 'noche', 'texto', '#f4f4f4', '#ffffff', '#c9302c'],
  ['Insignia Exclusivo (#7b4bb8)', 'día', 'texto', '#181818', '#ffffff', '#7b4bb8'],
  ['Insignia Exclusivo (#7b4bb8)', 'noche', 'texto', '#f4f4f4', '#ffffff', '#7b4bb8'],
  ['Insignia Vintage (#8a5a34)', 'día', 'texto', '#181818', '#ffffff', '#8a5a34'],
  ['Insignia Vintage (#8a5a34)', 'noche', 'texto', '#f4f4f4', '#ffffff', '#8a5a34'],
  ['Insignia Treasure Hunt (#b9c0c9)', 'día', 'texto', '#181818', '#111111', '#b9c0c9'],
  ['Insignia Treasure Hunt (#b9c0c9)', 'noche', 'texto', '#f4f4f4', '#111111', '#b9c0c9'],
  ['Insignia Redline (fondo blanco)', 'día', 'texto', '#181818', '#c9302c', '#ffffff'],
  ['Insignia Redline (fondo blanco)', 'noche', 'texto', '#f4f4f4', '#c9302c', '#ffffff'],
  ['Insignia «Tienes N» (--up)', 'día', 'texto', '#0b1f14', '#ffffff', '#1c7a4a'],
  ['Insignia «Tienes N» (--up)', 'noche', 'texto', '#0b1f14', '#0b1f14', '#5fc48c'],
  // Avisos
  ['Aviso correcto (--up sobre verde claro)', 'día', 'texto', '#1c7a4a', '#1c7a4a', over([53, 194, 122], 0.14, '#ffffff')],
  ['Aviso de error (--down sobre rosa claro)', 'día', 'texto', '#c22f45', '#c22f45', over([240, 86, 106], 0.14, '#ffffff')],
  ['Aviso correcto', 'noche', 'texto', '#5fc48c', '#5fc48c', over([53, 194, 122], 0.14, '#0f0f0f')],
  ['Aviso de error', 'noche', 'texto', '#f0717c', '#f0717c', over([240, 86, 106], 0.14, '#0f0f0f')],
  // Portada: mosaicos de color
  ['Mosaico gris «Mercado»: texto sobre la zona baja (#8a8a8a)', 'día', 'texto', '#ffffff', '#181818', '#8a8a8a'],
  ['Mosaico gris «Mercado»: titular sobre lo más claro (#b5b5b5)', 'día', 'grande', '#ffffff', '#181818', '#b5b5b5'],
  ['Mosaico amarillo «Los más buscados»: texto sobre #d98c00', 'día y noche', 'texto', '#ffffff', '#181818', '#d98c00'],
  ['Mosaico amarillo: borde inferior (antes #8a5600, después #c27a00)', 'día y noche', 'texto', '#ffffff', '#181818', '#8a5600', '#c27a00'],
  // Bordes de controles (WCAG 1.4.11)
  ['Borde de campos, desplegables y casillas', 'día', 'borde', '#bdbdbd', '#8a8a8a', '#ffffff'],
  ['Borde de campos sobre --panel', 'día', 'borde', '#bdbdbd', '#8a8a8a', '#f7f7f7'],
  ['Borde de campos, desplegables y casillas', 'noche', 'borde', '#505050', '#737373', '#0f0f0f'],
  ['Borde de campos sobre --panel', 'noche', 'borde', '#505050', '#737373', '#191919'],
  ['Botón «Filtros» (summary de .drop)', 'día', 'borde', '#e3e3e3', '#8a8a8a', '#ffffff'],
  ['Botón «Filtros» (summary de .drop)', 'noche', 'borde', '#2c2c2c', '#737373', '#0f0f0f'],
  ['Estrellas sin marcar al valorar un trato (radios)', 'día', 'borde', '#e3e3e3', '#8a8a8a', '#f7f7f7'],
  ['Estrellas sin marcar al valorar un trato (radios)', 'noche', 'borde', '#2c2c2c', '#737373', '#191919'],
  // Foco
  ['Anillo de foco: trazo exterior sobre fondo claro', 'día', 'borde', '#181818', '#181818', '#ffffff'],
  ['Anillo de foco: trazo exterior sobre fondo oscuro', 'noche', 'borde', '#f4f4f4', '#f4f4f4', '#0f0f0f'],
  ['Anillo de foco en zonas oscuras (cabecera, menú, pie, portada): trazo blanco', 'día y noche', 'borde', '#ffffff', '#ffffff', '#181818'],
  ['Anillo de foco: halo interior contra el trazo (separa ambos)', 'día', 'borde', '#ffffff', '#ffffff', '#181818'],
];

const f = (n) => n.toFixed(2).replace('.', ',');
const rows = PARES.map(([que, modo, tipo, a, b, bg, bg2]) => {
  const antes = ratio(a, bg), despues = ratio(b, bg2 ?? bg), min = MIN[tipo];
  return { que, modo, tipo, a, b, bg, bg2: bg2 ?? bg, antes, despues, min, okA: antes >= min, okD: despues >= min };
});

if (process.argv.includes('--check')) {
  const bad = rows.filter((r) => !r.okD);
  for (const r of bad) console.log(`NO LLEGA: ${r.que} (${r.modo}) ${f(r.despues)}:1 < ${r.min}:1`);
  console.log(`${rows.length} pares · antes no llegaban ${rows.filter((r) => !r.okA).length} · después no llegan ${bad.length}`);
  process.exit(bad.length ? 1 : 0);
}
console.log('| Qué | Modo | Tipo (mín.) | Antes | Después |');
console.log('|---|---|---|---|---|');
for (const r of rows) {
  const ant = `${r.a} / ${r.bg} → ${f(r.antes)} ${r.okA ? 'sí' : '**no**'}`;
  const des = r.a === r.b && r.bg === r.bg2 ? `sin cambio (${f(r.despues)} ${r.okD ? 'sí' : '**no**'})` : `${r.b} / ${r.bg2} → ${f(r.despues)} ${r.okD ? 'sí' : '**no**'}`;
  console.log(`| ${r.que} | ${r.modo} | ${r.tipo} (${String(r.min).replace('.', ',')}) | ${ant} | ${des} |`);
}
console.log(`\n${rows.length} pares · antes no llegaban ${rows.filter((r) => !r.okA).length} · después no llegan ${rows.filter((r) => !r.okD).length}`);
