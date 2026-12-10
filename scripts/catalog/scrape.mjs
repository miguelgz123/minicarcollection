#!/usr/bin/env node
// Hot Wheels catalog scraper (hotwheels.fandom.com MediaWiki API) -> data/catalog/*.ndjson
//
//   node scripts/catalog/scrape.mjs            # resumable: reuses data/catalog/raw cache
//   node scripts/catalog/scrape.mjs --refresh  # re-list and re-download everything
//   node scripts/catalog/scrape.mjs --no-images  # skip image URL resolution (offline rebuild)
//   node scripts/catalog/scrape.mjs --marca=matchbox  # otra wiki con la misma estructura -> data/catalog/matchbox/
//
// Stages: 1) list all main-namespace articles  2) cache wikitext (50 pages/request)
//         3) parse casting pages (version tables) + list/series pages (fallback rows)
//         4) resolve photo file names to image URLs (imageinfo, 50/request, cached)
//         5) write versions.ndjson, castings.ndjson, stats.json
// Node built-ins only (global fetch). No dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { api, OUT, RAW, readJson, writeJson, pageUrl, useWiki, ROOT } from './lib-fetch.mjs';
import { MARCAS } from './marcas.mjs';
import { listAllPages, fetchAllWikitext, iterCachedPages } from './fetch-pages.mjs';
import { clean, setPageTitle, extractTables, toGrid, findTemplates, firstFile, bareFile, normFile, slugify, stripComments } from './lib-wikitext.mjs';

const ARGS = new Set(process.argv.slice(2));
// Perfil de marca (scripts/catalog/marcas.mjs): sin --marca=<clave>, Hot Wheels exactamente como antes.
// Con perfil, la salida va a data/catalog/<clave>/ y no toca la de Hot Wheels.
const MARCA_KEY = (process.argv.find((a) => a.startsWith('--marca=')) || '').slice(8) || null;
const PERFIL = MARCA_KEY ? MARCAS[MARCA_KEY] : null;
if (MARCA_KEY && (!PERFIL || PERFIL.modo !== 'tablas')) throw new Error(`--marca=${MARCA_KEY}: no hay perfil de tablas en scripts/catalog/marcas.mjs`);
if (PERFIL) useWiki(PERFIL.host, path.join(ROOT, 'data', 'catalog', MARCA_KEY));
const MIN_YEAR = PERFIL ? PERFIL.minYear : 1968;
const MAX_YEAR = 2027;
const MARCA_NOMBRE = PERFIL ? PERFIL.marca : 'Hot Wheels';
// Años que se reconocen en el texto: desde 1950 si la marca es anterior a Hot Wheels; si no, el patrón de siempre.
const Y = MIN_YEAR < 1960 ? '19[5-9]\\d|20[0-2]\\d' : '19[6-9]\\d|20[0-2]\\d';
const RE_YEAR = new RegExp(`\\b(${Y})\\b`);
const RE_TITLE_START = new RegExp(`^(?:List of )?(${Y})\\b`);
const RE_TITLE_PAREN = new RegExp(`\\((${Y})\\)\\s*$`);
const RE_HEADING_YEAR = new RegExp(`^\\D{0,20}(${Y})\\D{0,30}$`);
const RE_YEAR_LIST = new RegExp(`^List of (19|20)\\d\\d ${MARCA_NOMBRE}( \\(by Series\\))?$`, 'i');

// ---------------------------------------------------------------- header mapping
function fieldFor(h) {
  h = (h || '').toLowerCase().replace(/\s+/g, ' ').replace(/[:*]/g, '').trim();
  if (!h) return null;
  for (const [re, f] of (PERFIL && PERFIL.headers) || []) if (re.test(h)) return f;
  if (/^(col(l|lector)?\.? ?(#|no\.?|number|num)|collector ?#|col#|collector no\.?)$/.test(h)) return 'collectorNumber';
  if (/^(year|release year|year released|released)$/.test(h)) return 'year';
  if (/^(series ?(#|no\.?|number)|# in series|number in series|#|no\.|seq\. ?#|first edition #|segment #)$/.test(h)) return 'seriesNumber';
  if (/^(series|series name|series \/ card|mini collection|subset|theme|segment|line|debut series|assortment|set|collection|pack|pack name|5-pack|series \/ set)$/.test(h)) return 'series';
  if (/^(color|colour|body color|body colour|color \/ chassis|colors|body|paint|main color)$/.test(h)) return 'color';
  if (/^(tampos?|graphics?|tampo \/ graphics|deco|decoration|livery|tampo design)$/.test(h)) return 'tampo';
  if (/^(base|chassis)( color| colour)? ?(\/ ?(type|material))?$/.test(h) || /^base ?(type|material)$/.test(h)) return 'baseColor';
  if (/^(window|windows|windshield|canopy|glass)( color| colour)?$/.test(h)) return 'windowColor';
  if (/^(interior)( color| colour)?$/.test(h)) return 'interiorColor';
  if (/^(wheels?|wheel types?|tires?|wheel type \/ color)$/.test(h)) return 'wheelType';
  if (/^(toy ?(#|no\.?|number)|sku|item ?#|product ?#|model ?#|asst\.? ?#|toy# ?)$/.test(h)) return 'toyNumber';
  if (/^(country|origin|made in|country of origin|country made)$/.test(h)) return 'country';
  if (/^notes?( ?\/ ?variations?)?$/.test(h) || /^(variations?|comments?|remarks|description|details)$/.test(h)) return 'notes';
  if (/^(casting name|casting|model name|name|model|car name|vehicle|vehicle name|car|casting \/ name|truck|vehicles|cars)$/.test(h)) return 'name';
  if (/^(photo|image|picture|pic)\b/.test(h) || /\bphoto$/.test(h)) return 'photo';
  return null;
}
function photoRank(h) {
  h = h.toLowerCase();
  if (/real world|screenshot|in-game|logo|sketch/.test(h)) return 9;
  if (/^(photo|image|picture)$/.test(h)) return 0;
  if (/loose|car|vehicle/.test(h)) return 1;
  if (/^photo ?1$|photo 1/.test(h)) return 2;
  if (/card|box|pack|set/.test(h)) return 5;
  return 3;
}

const EMPTY = /^(-+|–|—|\?+|n\/?a|tba|tbd|none|unknown|\.+|x|not applicable|\(none\)|×)$/i;
function val(raw) {
  let s = clean(raw == null ? raw : String(raw).replace(/<br\s*\/?\s*(?=<)/gi, ' '));
  if (s) s = s.replace(/\bBase Codes\|/gi, '').replace(/\s*\b(Base|Production) codes?(\(s\))?:?\s*$/i, '').trim();
  if (s && s.includes('|')) {
    // leftovers of malformed wiki markup ("rowspan=3 |text", "[[Page|label]" ...): keep the visible part
    const segs = s.split('|').map((x) => x.replace(/^[\[\]\s]+|[\[\]\s]+$/g, '')).filter(Boolean);
    s = segs.length ? segs[segs.length - 1] : '';
  }
  if (s) s = s.replace(/\]\)?$/, '').replace(/<(?=\/?\s*\d)/g, '/').trim();
  if (!s || EMPTY.test(s)) return null;
  return s.length > 600 ? s.slice(0, 597).trimEnd() + '...' : s;
}
function yearOf(s) {
  if (!s) return null;
  const m = RE_YEAR.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  return y >= MIN_YEAR && y <= MAX_YEAR ? y : null;
}
const SERIES_NUM = /^\(?#?\s*(\d{1,4}\s*(?:\/|of)\s*\d{1,4})\)?$/i;
function splitSeries(raw) {
  if (raw == null) return { series: null, seriesNumber: null };
  raw = String(raw);
  for (let g = 0; g < 3; g++) raw = raw.replace(/\[\[(?!\s*(?:File|Image)\s*:)[^\[\]|]*\|([^\[\]]*)\]\]/gi, '$1');
  const parts = raw.split(/<\s*br\s*\/?\s*>|\n/i).map((p) => val(p)).filter(Boolean);
  let seriesNumber = null;
  const keep = [];
  for (const p of parts) {
    const m = SERIES_NUM.exec(p);
    if (m && !seriesNumber) seriesNumber = m[1].replace(/\s*of\s*/i, '/').replace(/\s+/g, '');
    else keep.push(p);
  }
  let series = keep.join(' / ') || null;
  if (series && !seriesNumber) {
    const m = /^(.*\D)\s+#?\(?(\d{1,3}\/\d{1,3})\)?$/.exec(series);
    if (m) { series = m[1].trim(); seriesNumber = m[2]; }
  }
  return { series, seriesNumber };
}

// ---------------------------------------------------------------- table -> rows
// Returns {cols, rows:[{...fields, photoFile}]} or null if the table is not a product table.
function parseProductTable(table) {
  if (!table.rows.length) return null;
  const grid = toGrid(table.rows);
  // header row: first row (within the first 3) that maps >= 2 known fields
  let hi = -1, map = null;
  for (let i = 0; i < Math.min(3, grid.length); i++) {
    const labels = grid[i].map((c) => (c ? clean(c.raw) || '' : ''));
    const fields = labels.map(fieldFor);
    const known = fields.filter(Boolean);
    const isHeaderish = grid[i].filter(Boolean).every((c) => c.header) || labels.every((l) => l.length < 40);
    if (new Set(known).size >= 2 && isHeaderish) { hi = i; map = { labels, fields }; break; }
  }
  if (hi === -1) return null;
  const cols = {}; // field -> [col indexes]
  map.fields.forEach((f, i) => { if (f) (cols[f] = cols[f] || []).push(i); });
  if (cols.photo) cols.photo.sort((a, b) => photoRank(map.labels[a]) - photoRank(map.labels[b]) || a - b);
  const ncol = map.fields.length;
  const rows = [];
  for (let r = hi + 1; r < grid.length; r++) {
    const g = grid[r];
    if (!g || !g.length) continue;
    const real = table.rows[r] || [];
    // full-width separator / sub-heading rows
    if (real.length === 1 && real[0].colspan >= Math.max(3, ncol - 2)) continue;
    // repeated header rows
    const labels = g.map((c) => (c ? clean(c.raw) || '' : ''));
    if (labels.filter((l, i) => l && map.labels[i] && l.toLowerCase() === map.labels[i].toLowerCase()).length >= 2) continue;
    if (real.length && real.every((c) => c.header) && labels.map(fieldFor).filter(Boolean).length >= 2) continue;
    const cell = (f) => { const idx = cols[f]; if (!idx) return null; for (const i of idx) { if (g[i] && g[i].raw && g[i].raw.trim()) return g[i].raw; } return null; };
    const row = {};
    for (const f of ['collectorNumber', 'toyNumber', 'color', 'tampo', 'baseColor', 'windowColor', 'interiorColor', 'wheelType', 'country', 'notes', 'name']) row[f] = val(cell(f));
    row.nameRaw = cell('name');
    const yr = cell('year');
    row.year = yearOf(clean(yr));
    row.yearText = val(yr);
    const s = splitSeries(cell('series'));
    row.series = s.series;
    row.seriesNumber = val(cell('seriesNumber')) || s.seriesNumber;
    if (row.seriesNumber && row.seriesNumber.length > 30) row.seriesNumber = null;
    let photo = null;
    for (const i of cols.photo || []) { photo = g[i] && bareFile(g[i].raw); if (photo) break; }
    if (!photo) for (const c of g) { if (c && /\[\[\s*(File|Image)\s*:/i.test(c.raw)) { photo = firstFile(c.raw); if (photo) break; } }
    row.photoFile = photo;
    const filled = ['toyNumber', 'color', 'tampo', 'series', 'wheelType', 'baseColor', 'name', 'collectorNumber'].filter((f) => row[f]).length;
    if (!filled && !photo) continue;
    rows.push(row);
  }
  return { cols, rows, labels: map.labels };
}

// ---------------------------------------------------------------- casting info
function castingInfo(page) {
  const text = stripComments(page.text);
  const t = findTemplates(text, /^casting$/i)[0];
  if (!t) return null;
  const P = t.params;
  const titleName = page.title.replace(/\s*\((?:[^()]*)\)\s*$/, '');
  const name = val(P.name) || titleName;
  const yearsText = val((P.years || P.year || '').replace(/<\s*br\s*\/?\s*>/gi, '; '));
  let debutYear = yearOf(yearsText) || yearOf(clean(P.series || '')) || yearOf(clean(P.debut || ''));
  const designer = val((P.designer || P.designers || P['designed by'] || '').replace(/<\s*br\s*\/?\s*>/gi, '; '));
  const imageFile = bareFile(P.image || P.img || P.photo || '') || null;
  // description: first prose paragraph of the "Description" section, else of the page
  let body = text.slice(0, t.start) + text.slice(t.end);
  const sec = /^==+\s*'*\s*Description\s*'*\s*==+\s*$/im.exec(body);
  if (sec) body = body.slice(sec.index + sec[0].length);
  let description = null;
  const chunks = body.split(/\n\s*\n|\n(?===)/);
  for (const ch of chunks) {
    const c = ch.trim();
    if (!c || /^(==|\{\||\||!|<gallery|\[\[(File|Image|Category):|\*|#|__)/i.test(c)) { if (/^==/.test(c) && description === null && sec) break; continue; }
    const d = clean(c.replace(/\{\|[\s\S]*?\|\}/g, ''));
    if (d && d.length >= 25) { description = d; break; }
  }
  if (description && description.length > 400) {
    const cut = description.slice(0, 400);
    const dot = cut.lastIndexOf('. ');
    description = dot > 150 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, '') + '...';
  }
  return { name, titleName, designer, debutYear, producedYears: yearsText, description, imageFile, toyNumber: val(P.number) };
}

// ---------------------------------------------------------------- main build
const NON_PRODUCT_TITLE = /(^mega brands$|^fisher-price$|^mattel games$|^barbie$|^list of sets and cases$|^lionchief$|^kinder joy$|video game|\(game\)|\(film\)|\(tv series\)|episode|acceleracers|battle force 5|world race|collector'?s? guide|price guide|\(book\)|wheel types?$|^list of hot wheels (wheel|designers|video)|track builder unleashed|unleashed|mario kart$)/i;

function titleYear(title) {
  let m = RE_TITLE_START.exec(title) || RE_TITLE_PAREN.exec(title) || RE_YEAR.exec(title);
  return m ? Number(m[1]) : null;
}
function linkTarget(raw) {
  if (!raw) return null;
  const m = /\[\[\s*:?([^\]|#]+?)\s*(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/.exec(raw.replace(/\[\[\s*(?:File|Image)\s*:[^\]]*\]\]/gi, ''));
  if (!m) return null;
  const t = m[1].replace(/_/g, ' ').trim();
  if (/^(File|Image|Category|User|Template):/i.test(t)) return null;
  return t ? t[0].toUpperCase() + t.slice(1) : null;
}
const normToy = (t) => (t ? t.toUpperCase().replace(/[^A-Z0-9]/g, '') : '');
function toyKeys(t) {
  if (!t) return [];
  return [...new Set(String(t).toUpperCase().split(/[\s,;/&]+|\bOR\b|\bAND\b/).map((x) => x.replace(/[^A-Z0-9-]/g, '')).filter((x) => /^(?=.*\d)[A-Z0-9-]{4,}$/.test(x)).map((x) => x.replace(/-/g, '')))];
}

const CODE3 = /\bcode[ -]?3\b/i;
function headingYear(t) {
  for (let i = t.headings.length - 1; i >= 0; i--) {
    const h = t.headings[i];
    if (RE_HEADING_YEAR.test(h)) return yearOf(h);
  }
  return null;
}

async function build() {
  const castings = new Map(); // page title -> casting record
  const deferred = new Map(); // casting-template page title -> tables listing other models
  const versions = [];
  const redirectLike = new Map();
  const stats = { code3TablesSkipped: 0, pages: 0, castingPages: 0, castingPagesWithoutRows: [], versionTables: 0, fallbackTables: 0 };
  const allPages = [];
  for (const p of iterCachedPages()) { allPages.push(p); }
  stats.pages = allPages.length;

  // ---- pass 1: casting pages
  for (const page of allPages) {
    setPageTitle(page.title);
    const info = castingInfo(page);
    if (!info) continue;
    stats.castingPages++;
    const sourceUrl = pageUrl(page.title);
    const rec = { title: page.title, ...info, sourceUrl, versions: [] };
    castings.set(page.title, rec);
    const tables = extractTables(page.text);
    const parsed = [];
    for (const t of tables) {
      if (CODE3.test(t.headings.join(' / '))) { stats.code3TablesSkipped++; continue; }
      const pt = parseProductTable(t);
      if (!pt || !pt.rows.length) continue;
      const c = pt.cols;
      if (c.name) {
        // a table naming other models (set contents, series line-ups) is handled in pass 2
        const own = new Set([slugify(info.name), slugify(info.titleName), slugify(page.title)]);
        const named = pt.rows.filter((r) => r.name);
        const other = named.filter((r) => !own.has(slugify(r.name)));
        if (named.length && other.length / named.length > 0.5) { (deferred.get(page.title) || deferred.set(page.title, []).get(page.title)).push({ t, pt }); continue; }
      }
      // a version table lists releases of this casting: needs a year column, or body details
      const score = ['year', 'color', 'tampo', 'wheelType', 'toyNumber', 'series', 'baseColor', 'country'].filter((f) => c[f]).length;
      if (score < 3 && !(c.year && score >= 2)) continue;
      if (!c.year && !c.color && !c.toyNumber) continue;
      parsed.push({ t, pt });
    }
    const headings = new Set(parsed.map((x) => x.t.heading || ''));
    for (const { t, pt } of parsed) {
      stats.versionTables++;
      const h = t.heading || '';
      const sectionNote = headings.size > 1 && h && !/^(versions?|releases?|variations?|description|gallery|casting versions?)$/i.test(h) ? h : null;
      const hy = headingYear(t);
      for (const row of pt.rows) {
        if (!row.year && hy) row.year = hy;
        let notes = row.notes;
        if (!row.year && row.yearText && !/^\d{4}$/.test(row.yearText)) notes = [`Year: ${row.yearText}`, notes].filter(Boolean).join('. ');
        if (sectionNote) notes = notes ? `[${sectionNote}] ${notes}` : `[${sectionNote}]`;
        rec.versions.push({
          casting: info.name, name: row.name || info.name, year: row.year, series: row.series, seriesNumber: row.seriesNumber,
          collectorNumber: row.collectorNumber, toyNumber: row.toyNumber, color: row.color, tampo: row.tampo, baseColor: row.baseColor,
          windowColor: row.windowColor, interiorColor: row.interiorColor, wheelType: row.wheelType, country: row.country, notes,
          photoFile: row.photoFile, sourceUrl, _primary: true, _castingTitle: page.title,
        });
      }
    }
    if (!rec.versions.length) stats.castingPagesWithoutRows.push(page.title);
  }

  // casting names must be unambiguous: when several pages share an infobox name, use the page title
  const nameCount = new Map();
  for (const rec of castings.values()) nameCount.set(rec.name.toLowerCase(), (nameCount.get(rec.name.toLowerCase()) || 0) + 1);
  const setName = (rec, n) => { for (const v of rec.versions) { if (v.name === v.casting) v.name = rec.name; v.casting = n; } rec.name = n; };
  for (const rec of castings.values()) if (nameCount.get(rec.name.toLowerCase()) > 1 && rec.name !== rec.title) setName(rec, rec.title);
  const taken = new Set();
  for (const rec of castings.values()) { // page titles are unique, so this always terminates with unique names
    if (taken.has(rec.name)) setName(rec, taken.has(rec.title) ? rec.title + ' (' + rec.sourceUrl.split('/wiki/')[1] + ')' : rec.title);
    taken.add(rec.name);
  }
  // index of what the casting pages already cover
  const seenToy = new Set();
  const seenCastingYear = new Set();
  const seenCastingToy = new Set();
  const seenCastingYearColor = new Set();
  const castingByLower = new Map();
  for (const [title, rec] of castings) {
    castingByLower.set(title.toLowerCase(), title);
    for (const v of rec.versions) {
      for (const k of toyKeys(v.toyNumber)) { seenToy.add(k); seenCastingToy.add(title + '|' + k); }
      if (v.year) seenCastingYear.add(title + '|' + v.year);
      seenCastingYearColor.add(title + '|' + (v.year || '') + '|' + slugify(v.color || ''));
    }
    if (rec.toyNumber) for (const k of toyKeys(rec.toyNumber)) seenToy.add(k);
  }

  // ---- pass 2: list / series pages -> rows the casting pages do not cover (fallback)
  const fallback = [];
  const fbSeen = new Set();
  const listCheck = { rows: 0, covered: 0, byYear: {} };
  for (const page of allPages) {
    setPageTitle(page.title);
    const isCastingPage = castings.has(page.title);
    if (isCastingPage && !deferred.has(page.title)) continue;
    if (NON_PRODUCT_TITLE.test(page.title)) continue;
    if (/\{\{\s*(disambig|designer|company tem|video_game_tem|game tep|episode tem|tv_tem|hw book tem)/i.test(page.text)) continue;
    const isYearList = RE_YEAR_LIST.test(page.title);
    const ty = titleYear(page.title);
    const sourceUrl = pageUrl(page.title);
    // Una página «List of …» es un índice, no una serie: sus filas se quedan sin serie.
    const pageSeries = /^list of\b/i.test(page.title) ? null : page.title.replace(/\s*\((?:19|20)\d\d\)\s*$/, '');
    const cand = isCastingPage ? deferred.get(page.title) : extractTables(page.text).map((t) => ({ t, pt: parseProductTable(t) }));
    for (const { t, pt } of cand) {
      if (!pt || !pt.cols.name) continue;
      if (CODE3.test(t.headings.join(' / '))) { stats.code3TablesSkipped++; continue; }
      const hy = headingYear(t);
      const c = pt.cols;
      if (!(c.toyNumber || c.color || c.series || c.year)) continue;
      const lab = pt.labels.join('|').toLowerCase();
      if (/truck type|crash attack|strength|screenshot|in-game|driver|rider|birthplace|born|character|contents|store name|episode|film/.test(lab)) continue;
      stats.fallbackTables++;
      for (const row of pt.rows) {
        if (!row.name) continue;
        // "Model (2nd Color)" style suffixes describe the row, not the casting
        let shown = row.name;
        let extra = null;
        const sm = /^(.*?)\s*\((\d(?:st|nd|rd|th) colou?r|new colou?r|recolou?r|second colou?r|[^()]*variation|[^()]*exclusive[^()]*|treasure hunt|super treasure hunt|\$?uper treasure hunt|sth|th|zamac|new model|new casting)\)\s*$/i.exec(shown);
        if (sm && sm[1]) { shown = sm[1].trim(); extra = sm[2]; }
        if (shown.length > 120) continue;
        const target = linkTarget(row.nameRaw);
        const castingTitle = (target && (castings.has(target) ? target : castingByLower.get(target.toLowerCase()))) || castingByLower.get(shown.toLowerCase()) || null;
        const year = row.year || hy || ty;
        const keys = toyKeys(row.toyNumber);
        let covered;
        if (castingTitle) {
          covered = keys.some((k) => seenCastingToy.has(castingTitle + '|' + k))
            || (row.color ? seenCastingYearColor.has(castingTitle + '|' + (year || '') + '|' + slugify(row.color)) : seenCastingYear.has(castingTitle + '|' + year));
        } else covered = keys.length ? keys.some((k) => seenToy.has(k)) : false;
        if (isYearList) {
          listCheck.rows++;
          const by = (listCheck.byYear[ty] = listCheck.byYear[ty] || { rows: 0, covered: 0 });
          by.rows++;
          if (covered) { listCheck.covered++; by.covered++; }
        }
        if (covered) continue;
        if (!year && !keys.length) continue; // too weak to be a catalog row
        if (!keys.length && !row.color) continue;
        const series = row.series || (isYearList ? null : pageSeries);
        const dk = (keys[0] || '') + '|' + slugify(shown) + '|' + (year || '') + '|' + slugify(row.color || '') + '|' + (keys.length ? '' : slugify(series || ''));
        if (fbSeen.has(dk)) {
          // enrich earlier duplicate with any extra detail
          const prev = fallback.find((f) => f._dk === dk);
          if (prev) for (const f of ['series', 'seriesNumber', 'collectorNumber', 'color', 'tampo', 'baseColor', 'windowColor', 'interiorColor', 'wheelType', 'country', 'photoFile']) if (!prev[f] && row[f]) prev[f] = row[f];
          continue;
        }
        fbSeen.add(dk);
        const cname = castingTitle ? castings.get(castingTitle).name : shown;
        fallback.push({
          casting: cname, name: shown, year, series, seriesNumber: row.seriesNumber, collectorNumber: row.collectorNumber, toyNumber: row.toyNumber,
          color: row.color, tampo: row.tampo, baseColor: row.baseColor, windowColor: row.windowColor, interiorColor: row.interiorColor,
          wheelType: row.wheelType, country: row.country, notes: [extra, row.notes].filter(Boolean).join('. ') || null,
          photoFile: row.photoFile, sourceUrl, _primary: false, _castingTitle: castingTitle, _dk: dk, _yearList: isYearList,
        });
      }
    }
  }
  // prefer richer series-page rows over bare year-list rows for the same toy number
  const richToy = new Set();
  for (const f of fallback) if (!f._yearList) for (const k of toyKeys(f.toyNumber)) richToy.add(k);
  const fallbackKept = fallback.filter((f) => !(f._yearList && toyKeys(f.toyNumber).some((k) => richToy.has(k))));

  for (const rec of castings.values()) versions.push(...rec.versions);
  versions.push(...fallbackKept);
  stats.primaryVersions = versions.length - fallbackKept.length;
  stats.fallbackVersions = fallbackKept.length;
  stats.listCheck = listCheck;
  return { castings, versions, stats };
}

// ---------------------------------------------------------------- images
async function resolveImages(files) {
  const cacheFile = path.join(RAW, 'imageinfo.json');
  const cache = readJson(cacheFile, {});
  const todo = [...files].filter((f) => !(f in cache));
  console.error(`images: ${files.size} unique files, ${todo.length} to resolve`);
  const B = 50;
  for (let i = 0; i < todo.length; i += B) {
    const slice = todo.slice(i, i + B);
    const titles = slice.map((f) => 'File:' + f);
    let r;
    try {
      r = await api({ action: 'query', prop: 'imageinfo', iiprop: 'url', redirects: '1', titles: titles.join('|') }, { post: true });
    } catch (e) {
      console.error(`  image batch failed (${e.message}); skipping for now`);
      continue;
    }
    const q = r.query || {};
    const fwd = new Map();
    for (const n of q.normalized || []) fwd.set(n.from, n.to);
    const red = new Map();
    for (const n of q.redirects || []) red.set(n.from, n.to);
    const urlBy = new Map();
    for (const p of q.pages || []) urlBy.set(p.title, p.imageinfo && p.imageinfo[0] ? p.imageinfo[0].url : null);
    for (let k = 0; k < slice.length; k++) {
      let t = titles[k];
      if (fwd.has(t)) t = fwd.get(t);
      if (red.has(t)) t = red.get(t);
      cache[slice[k]] = urlBy.has(t) ? urlBy.get(t) : null;
    }
    if ((i / B) % 20 === 0) { writeJson(cacheFile, cache); process.stderr.write(`\r  images resolved: ${Math.min(i + B, todo.length)}/${todo.length}`); }
  }
  writeJson(cacheFile, cache);
  process.stderr.write('\n');
  return cache;
}

// ---------------------------------------------------------------- output
function writeOutputs({ castings, versions, stats }, img) {
  const PLACEHOLDER = /^(image[ _-]?not[ _-]?available|no[ _-]?image|noimage|placeholder|coming[ _-]?soon|photo[ _-]?needed|no[ _-]?photo|nophoto|wiki\.png|example\.)/i;
  // a "photo" reused on many different pages is a placeholder graphic, not a picture of the car
  const usage = new Map();
  for (const v of versions) if (v.photoFile) (usage.get(v.photoFile) || usage.set(v.photoFile, new Set()).get(v.photoFile)).add(v.sourceUrl);
  const generic = new Set([...usage].filter(([, pages]) => pages.size >= 8).map(([file]) => file));
  const url = (f) => (f && !PLACEHOLDER.test(f) && !/image[ _-]?not[ _-]?available/i.test(f) && !generic.has(f) && img[f]) || null;
  const vCount = new Map();
  for (const v of versions) if (v._castingTitle) vCount.set(v._castingTitle, (vCount.get(v._castingTitle) || 0) + 1);
  // casting slugs
  const slugUsed = new Map();
  const castingSlug = new Map();
  for (const [title] of castings) {
    let s = slugify(title) || 'casting';
    const n = (slugUsed.get(s) || 0) + 1;
    slugUsed.set(s, n);
    castingSlug.set(title, n > 1 ? `${s}-${n}` : s);
  }
  const idUsed = new Map();
  const vOut = fs.createWriteStream(path.join(OUT, 'versions.ndjson.tmp'));
  const decade = {};
  let withImg = 0, withColor = 0, withYear = 0, withToy = 0;
  const yearCount = {};
  for (const v of versions) {
    const cslug = v._castingTitle ? castingSlug.get(v._castingTitle) : slugify(v.casting) || 'unknown';
    const base = [cslug, v.year || 'nd', slugify(v.toyNumber || '').slice(0, 24), slugify(v.color || '').slice(0, 40)].filter(Boolean).join('-');
    const n = (idUsed.get(base) || 0) + 1;
    idUsed.set(base, n);
    const id = n > 1 ? `${base}-${n}` : base;
    const imageUrl = url(v.photoFile);
    if (v.country && /^[\d.,$ ]+$/.test(v.country)) v.country = null;
    const o = {
      id, casting: v.casting, name: v.name, year: v.year ?? null, series: v.series ?? null, seriesNumber: v.seriesNumber ?? null,
      collectorNumber: v.collectorNumber ?? null, toyNumber: v.toyNumber ?? null, color: v.color ?? null, tampo: v.tampo ?? null,
      baseColor: v.baseColor ?? null, windowColor: v.windowColor ?? null, interiorColor: v.interiorColor ?? null, wheelType: v.wheelType ?? null,
      country: v.country ?? null, notes: v.notes ?? null, imageUrl, sourceUrl: v.sourceUrl,
    };
    vOut.write(JSON.stringify(o) + '\n');
    if (imageUrl) withImg++;
    if (o.color) withColor++;
    if (o.toyNumber) withToy++;
    if (o.year) { withYear++; const d = Math.floor(o.year / 10) * 10 + 's'; decade[d] = (decade[d] || 0) + 1; yearCount[o.year] = (yearCount[o.year] || 0) + 1; }
    v._img = imageUrl;
  }
  vOut.end();
  const lines = [];
  let cImg = 0, cDesigner = 0, cDebut = 0;
  for (const [title, c] of castings) {
    const years = c.versions.map((v) => v.year).filter(Boolean);
    const debutYear = c.debutYear || (years.length ? Math.min(...years) : null);
    const imageUrl = url(c.imageFile) || (c.versions.find((v) => v._img) || {})._img || null;
    if (imageUrl) cImg++;
    if (c.designer) cDesigner++;
    if (debutYear) cDebut++;
    lines.push(JSON.stringify({
      slug: castingSlug.get(title), name: c.name, designer: c.designer, debutYear, producedYears: c.producedYears,
      description: c.description, imageUrl, sourceUrl: c.sourceUrl, versionCount: vCount.get(title) || 0,
    }));
  }
  fs.writeFileSync(path.join(OUT, 'castings.ndjson'), lines.join('\n') + '\n');
  return new Promise((resolve) => vOut.on('finish', () => {
    fs.renameSync(path.join(OUT, 'versions.ndjson.tmp'), path.join(OUT, 'versions.ndjson'));
    const total = versions.length;
    const pct = (n, d = total) => (d ? Math.round((n / d) * 1000) / 10 : 0);
    const out = {
      code3TablesSkipped: stats.code3TablesSkipped, placeholderImagesIgnored: [...generic].slice(0, 50),
      generatedAt: new Date().toISOString(), wikiPages: stats.pages, castings: castings.size, castingPagesWithoutRows: stats.castingPagesWithoutRows.length,
      versions: total, versionsFromCastingPages: stats.primaryVersions, versionsFromListPages: stats.fallbackVersions,
      versionTables: stats.versionTables, pctWithImage: pct(withImg), pctWithColor: pct(withColor), pctWithYear: pct(withYear), pctWithToyNumber: pct(withToy),
      castingsWithImagePct: pct(cImg, castings.size), castingsWithDesignerPct: pct(cDesigner, castings.size), castingsWithDebutYearPct: pct(cDebut, castings.size),
      perDecade: Object.fromEntries(Object.entries(decade).sort()), perYear: yearCount,
      yearListCrossCheck: stats.listCheck, castingPagesWithoutRowsSample: stats.castingPagesWithoutRows.slice(0, 400),
    };
    writeJson(path.join(OUT, 'stats.json'), out);
    resolve(out);
  }));
}

// ---------------------------------------------------------------- run
const refresh = ARGS.has('--refresh');
if (!ARGS.has('--offline')) {
  console.error('1/5 listing pages');
  const pages = await listAllPages(refresh);
  console.error(`2/5 caching wikitext for ${pages.length} pages`);
  if (refresh) fs.rmSync(path.join(RAW, 'pages'), { recursive: true, force: true });
  await fetchAllWikitext(pages);
}
console.error('3/5 parsing');
const built = await build();
const files = new Set();
for (const v of built.versions) if (v.photoFile) files.add(v.photoFile);
for (const c of built.castings.values()) if (c.imageFile) files.add(c.imageFile);
let img = readJson(path.join(RAW, 'imageinfo.json'), {});
if (ARGS.has('--no-images') || ARGS.has('--offline')) console.error('4/5 images: using cache only');
else { console.error('4/5 resolving image URLs'); if (refresh) fs.rmSync(path.join(RAW, 'imageinfo.json'), { force: true }); img = await resolveImages(files); }
console.error('5/5 writing output');
const out = await writeOutputs(built, img);
const { perYear, castingPagesWithoutRowsSample, yearListCrossCheck, ...brief } = out;
console.log(JSON.stringify({ ...brief, yearListCrossCheck: { rows: yearListCrossCheck.rows, covered: yearListCrossCheck.covered } }, null, 2));
