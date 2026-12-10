// Wikitext helpers: cleaning to plain text, template extraction, wikitable -> grid.

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', times: '×', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', eacute: 'é', egrave: 'è', uuml: 'ü', ouml: 'ö', auml: 'ä', reg: '®', trade: '™', copy: '©', middot: '·', bull: '•', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', minus: '−', thinsp: ' ', ensp: ' ', emsp: ' ', zwnj: '', shy: '' };
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return Number.isFinite(n) ? String.fromCodePoint(n) : m; } catch { return m; }
    }
    const k = e.toLowerCase();
    return k in ENT ? ENT[k] : m;
  });
}

export function stripComments(s) { return s.replace(/<!--[\s\S]*?-->/g, ''); }

// Find the matching close of a bracket pair starting at index i (s.startsWith(open, i)).
function matchPair(s, i, open, close) {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s.startsWith(open, j)) { depth++; j += open.length - 1; }
    else if (s.startsWith(close, j)) { depth--; j += close.length - 1; if (depth === 0) return j + 1; }
  }
  return -1;
}

// Split on a separator only at top level (outside [[ ]] and {{ }}).
export function splitTop(s, sep) {
  const out = [];
  let depthL = 0, depthT = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s.startsWith('[[', i)) { depthL++; i++; continue; }
    if (s.startsWith(']]', i)) { if (depthL) depthL--; i++; continue; }
    if (s.startsWith('{{', i)) { depthT++; i++; continue; }
    if (s.startsWith('}}', i)) { if (depthT) depthT--; i++; continue; }
    if (!depthL && !depthT && s.startsWith(sep, i)) { out.push(s.slice(start, i)); start = i + sep.length; i += sep.length - 1; }
  }
  out.push(s.slice(start));
  return out;
}

// Extract templates {{name|...}} (top-level and nested) -> [{name, params:{}, start, end}]
export function findTemplates(text, nameRe) {
  const out = [];
  for (let i = text.indexOf('{{'); i !== -1; i = text.indexOf('{{', i + 2)) {
    const end = matchPair(text, i, '{{', '}}');
    if (end === -1) continue;
    const inner = text.slice(i + 2, end - 2);
    const parts = splitTop(inner, '|');
    const name = parts[0].trim().replace(/_/g, ' ');
    if (nameRe && !nameRe.test(name)) continue;
    const params = {};
    let pos = 1;
    for (const p of parts.slice(1)) {
      const eq = p.indexOf('=');
      const key = eq === -1 ? '' : p.slice(0, eq).trim();
      if (eq !== -1 && /^[\w .#-]{1,40}$/.test(key)) params[key.toLowerCase()] = p.slice(eq + 1).trim();
      else params[String(pos++)] = p.trim();
    }
    out.push({ name, params, start: i, end });
  }
  return out;
}

const FILE_RE = /\[\[\s*(?:File|Image|Archivo|Imagen)\s*:\s*([^\]|\n]+?)\s*(?:\|[^\]]*)?\]\]/i;
const FILE_RE_G = new RegExp(FILE_RE.source, 'gi');
export function normFile(name) {
  let n = decodeEntities(name).replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  try { if (/%[0-9a-f]{2}/i.test(n)) n = decodeURIComponent(n); } catch {}
  if (!n) return null;
  return n[0].toUpperCase() + n.slice(1);
}
export function firstFile(s) {
  if (!s) return null;
  const m = FILE_RE.exec(s);
  if (m) return normFile(m[1]);
  const b = /(?:^|[\s|=])(?:File|Image)\s*:\s*([^|\]\n}<]+\.(?:jpe?g|png|gif|webp|bmp))/i.exec(s);
  if (b) return normFile(b[1]);
  return null;
}
export function bareFile(s) {
  if (!s) return null;
  const f = firstFile(s);
  if (f) return f;
  const m = /^\s*([^|\]\[\n{}<>]+\.(?:jpe?g|png|gif|webp|bmp))\s*$/i.exec(s);
  return m ? normFile(m[1]) : null;
}

// Título de la página que se está leyendo, para las palabras mágicas {{PAGENAME}} y familia.
// Sin título, se quedan vacías (nunca se deja el nombre de la variable como texto).
let PAGE_TITLE = null;
export function setPageTitle(title) { PAGE_TITLE = title ? String(title).replace(/_/g, ' ') : null; }
const MAGIC_TITLE = /^(pagename|pagenamee|fullpagename|fullpagenamee|basepagename|rootpagename|subpagename|articlepagename)$/;

function expandTemplates(s) {
  // innermost-first replacement, bounded
  for (let guard = 0; guard < 30 && s.includes('{{'); guard++) {
    const before = s;
    s = s.replace(/\{\{([^{}]*)\}\}/g, (m, inner) => {
      const parts = inner.split('|');
      const name = parts[0].trim().toLowerCase().replace(/:$/, '');
      if (MAGIC_TITLE.test(name)) return PAGE_TITLE || '';
      if (/^(nowrap|nobr|small|big|center|c|color|colour|font color|fontcolor|font|abbr|tooltip|tt|lang|nihongo|sic|uc|lc|ucfirst)$/.test(name)) {
        const args = parts.slice(1).filter((p) => !/^\s*(style|class|size|title)\s*=/.test(p));
        if (/^(abbr|tooltip|tt)$/.test(name)) return args[0] || '';
        if (name === 'lang' && args.length > 1) return args[1];
        return args[args.length - 1] || '';
      }
      if (name === '!') return '|';
      if (/^(tm|trademark)$/.test(name)) return '™';
      if (/^(w|wikipedia|wp)$/.test(name)) return (parts[2] || parts[1] || '').trim();
      if (/^(flag|flagicon|country)$/.test(name)) return (parts[1] || '').trim();
      if (/^(n\/a|na)$/.test(name)) return 'N/A';
      if (/^(tbd|tba)$/.test(name)) return 'TBD';
      if (parts.length === 1 && /^[a-z0-9 .'\-]{1,30}$/i.test(parts[0].trim()) && !/^(clear|clr|br|-|stub|reflist|toc|notoc|unknown|cn|citation needed|fact|dubious|\?)$/i.test(name)) {
        // parameterless inline templates are commonly wheel-type shortcuts (e.g. {{5SP}}) -> keep the name
        return parts[0].trim();
      }
      return '';
    });
    if (s === before) break;
  }
  return s.replace(/\{\{|\}\}/g, '');
}

const CH = (...c) => String.fromCharCode(...c);
const INVISIBLE_RE = new RegExp('[' + CH(0x200b) + '-' + CH(0x200f) + CH(0x2028, 0x2029, 0xfeff) + ']', 'g');
const WS_RE = new RegExp('[' + CH(0xa0, 9, 13, 10) + ']+', 'g');
// Convert a wikitext fragment to clean plain text.
export function clean(input) {
  if (input == null) return null;
  let s = String(input);
  s = stripComments(s);
  s = s.replace(/<ref[^>]*\/>/gi, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '');
  s = s.replace(/<(gallery|math|score|imagemap|tabber|tabview)[^>]*>[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<\/?nowiki[^>]*>/gi, '');
  s = s.replace(FILE_RE_G, '');
  // file links whose caption contains inner links
  s = s.replace(/\[\[\s*(?:File|Image)\s*:[^\[\]]*(?:\[\[[^\]]*\]\][^\[\]]*)*\]\]/gi, '');
  s = expandTemplates(s);
  s = s.replace(/\[\[\s*(?:Category|Categoría)\s*:[^\]]*\]\]/gi, '');
  for (let g = 0; g < 4; g++) s = s.replace(/\[\[([^\[\]|]*)\|([^\[\]]*)\]\]/g, '$2').replace(/\[\[:?([^\[\]|]*)\]\]/g, '$1');
  s = s.replace(/\[(?:https?:)?\/\/[^\s\]]+\s+([^\]]+)\]/g, '$1').replace(/\[(?:https?:)?\/\/[^\s\]]+\]/g, '');
  s = s.replace(/<\s*br\s*\/?\s*>/gi, ' ').replace(/<\/?(p|div|li|tr|td|th|hr)[^>]*>/gi, ' ');
  s = s.replace(/<[^>\n]{0,400}>/g, '');
  s = s.replace(/'{2,5}/g, '');
  s = decodeEntities(decodeEntities(s));
  s = s.replace(/__[A-Z]+__/g, '').replace(INVISIBLE_RE, '').replace(WS_RE, ' ');
  s = s.replace(/\[\[|\]\]/g, '').replace(/\s{2,}/g, ' ').replace(/\s+([,;])/g, '$1').trim();
  s = s.replace(/^[|!]+\s*/, '').replace(/^(\/\s*)+|(\s*\/)+$/g, '').trim();
  return s || null;
}

// ---- tables -------------------------------------------------------------
// Returns [{heading, headings:[...], caption, rows:[[{raw, header, rowspan, colspan}]]}]
export function extractTables(text) {
  text = stripComments(text);
  const lines = text.split(/\r?\n/);
  const tables = [];
  const stack = [];
  const heads = [];
  const flush = () => {
    while (stack.length) {
      const tb = stack.pop();
      if (tb.cur && tb.cur.length) tb.rows.push(tb.cur);
      tables.push({ headings: tb.headings, heading: tb.headings[tb.headings.length - 1] || null, rows: tb.rows, caption: tb.caption || null });
    }
  };
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const t = line.trim();
    const h = /^(={2,6})\s*(.*?)\s*\1\s*$/.exec(t);
    if (h) {
      flush(); // a section heading ends any table that was never closed
      const lvl = h[1].length; while (heads.length && heads[heads.length - 1].lvl >= lvl) heads.pop(); heads.push({ lvl, text: clean(h[2]) || '' }); continue;
    }
    if (/^:*\s*\{\|/.test(t)) {
      flush(); // this wiki has no real nested tables; an open table here was simply never closed
      stack.push({ headings: heads.map((h) => h.text), rows: [], cur: null, cell: null });
      continue;
    }
    if (!stack.length) continue;
    const tb = stack[stack.length - 1];
    if (/^\|\}/.test(t)) {
      if (tb.cur && tb.cur.length) tb.rows.push(tb.cur);
      stack.pop();
      if (!stack.length) tables.push({ headings: tb.headings, heading: tb.headings[tb.headings.length - 1] || null, rows: tb.rows, caption: tb.caption || null });
      continue;
    }
    if (/^\|-/.test(t)) { if (tb.cur && tb.cur.length) tb.rows.push(tb.cur); tb.cur = []; tb.cell = null; continue; }
    if (/^\|\+/.test(t)) { tb.caption = clean(t.slice(2)); continue; }
    if (t[0] === '!' || t[0] === '|') {
      const header = t[0] === '!';
      if (!tb.cur) tb.cur = [];
      let parts = splitTop(t.slice(1), '||');
      if (header) parts = parts.flatMap((p) => splitTop(p, '!!'));
      for (const p of parts) {
        const cell = parseCell(p, header);
        tb.cur.push(cell);
        tb.cell = cell;
      }
      continue;
    }
    if (tb.cell) tb.cell.raw += '\n' + line; // continuation of previous cell
  }
  flush(); // unclosed table at end of page
  return tables;
}

function parseCell(p, header) {
  let attrs = '';
  let raw = p;
  const segs = splitTop(p, '|');
  if (segs.length > 1 && !/\[\[|\{\{|<br/i.test(segs[0]) && (/^\s*$/.test(segs[0]) || /\b(rowspan|colspan|style|class|align|valign|bgcolor|width|height|scope|nowrap|data-sort-value|id|title)\b\s*(=|$)/i.test(segs[0]))) {
    attrs = segs[0];
    raw = segs.slice(1).join('|');
  }
  const num = (re) => { const m = re.exec(attrs); const n = m ? parseInt(m[1], 10) : 1; return n > 0 && n < 500 ? n : 1; };
  return { raw, header, rowspan: num(/rowspan\s*=\s*["']?\s*(\d+)/i), colspan: num(/colspan\s*=\s*["']?\s*(\d+)/i) };
}

// Expand rowspan/colspan into a grid of {raw, header, spanned}
export function toGrid(rows) {
  const grid = [];
  const carry = []; // col -> {cell, left}
  for (const row of rows) {
    const out = [];
    let c = 0;
    const place = () => { while (carry[c] && carry[c].left > 0) { out[c] = { ...carry[c].cell, spanned: true }; carry[c].left--; c++; } };
    for (const cell of row) {
      place();
      for (let k = 0; k < cell.colspan; k++) {
        out[c] = { raw: cell.raw, header: cell.header, spanned: k > 0, colspan: cell.colspan };
        carry[c] = cell.rowspan > 1 ? { cell: { raw: cell.raw, header: cell.header, colspan: cell.colspan }, left: cell.rowspan - 1 } : null;
        c++;
      }
    }
    while (c < carry.length) { if (carry[c] && carry[c].left > 0) { out[c] = { ...carry[c].cell, spanned: true }; carry[c].left--; } c++; }
    grid.push(out);
  }
  return grid;
}

export function slugify(s) {
  return String(s || '').normalize('NFKD').replace(new RegExp('[' + CH(0x300) + '-' + CH(0x36f) + ']', 'g'), '').toLowerCase().replace(/&/g, ' and ').replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
