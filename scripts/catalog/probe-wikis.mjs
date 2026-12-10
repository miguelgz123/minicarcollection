#!/usr/bin/env node
// Sondeo de wikis candidatas: ¿responde api.php?, licencia declarada, nº de artículos y nombre del sitio.
// Una petición cada vez, con pausa y User-Agent genérico. Sin reintentos: si un host no responde, se anota y se sigue.
//   node scripts/catalog/probe-wikis.mjs host1 host2 ...   → JSON por línea en la salida
const UA = 'diecast-catalog-builder/1.0 (generic research script; Node fetch)';
const PAUSA = 1500;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** @param {string} host */
export async function probe(host) {
  const url = `https://${host}/api.php?action=query&meta=siteinfo&siprop=rightsinfo%7Cstatistics%7Cgeneral&format=json&formatversion=2`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(20000) });
    if (res.status >= 300 && res.status < 400) return { host, ok: false, status: res.status, redirect: res.headers.get('location') };
    if (!res.ok) return { host, ok: false, status: res.status };
    const j = await res.json();
    const q = j.query || {};
    return {
      host, ok: true, status: res.status,
      sitename: q.general?.sitename, lang: q.general?.lang,
      licence: q.rightsinfo?.text, licenceUrl: q.rightsinfo?.url,
      articles: q.statistics?.articles, pages: q.statistics?.pages, images: q.statistics?.images, activeusers: q.statistics?.activeusers,
    };
  } catch (e) {
    return { host, ok: false, error: /** @type {Error} */ (e).message };
  }
}

if (process.argv[1] && process.argv[1].endsWith('probe-wikis.mjs')) {
  for (const h of process.argv.slice(2)) {
    console.log(JSON.stringify(await probe(h)));
    await sleep(PAUSA);
  }
}
