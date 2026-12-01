# Hot Wheels catalog — build report

Generated 2026-12-01. Exact machine-readable numbers for the latest run are in `stats.json` (rewritten on every run).

## Source

Only one source was needed: the **Hot Wheels Fandom wiki** (https://hotwheels.fandom.com), read through its public MediaWiki API (`/api.php`). It did not block or rate-limit the scraper. Text content on Fandom is CC BY-SA; photos are uploaded by wiki contributors and each has its own licence — the catalog stores only the image URL, not the image.

How it was read:

1. `list=allpages` — every non-redirect article in the main namespace (11,431 pages), so no casting can be missed through an incomplete category.
2. `prop=revisions` (wikitext, 50 pages per request) — cached in `raw/pages/batch-NNNN.json`.
3. Pages carrying the `{{casting}}` infobox (6,678) are casting pages; their "Versions" wikitables are parsed by header text (column order varies), with rowspan/colspan expansion, link/template/HTML stripping and `[[File:…]]` photo extraction.
4. All other pages (year lists, series, multipacks, premium lines, 1:18/1:43 lines, Monster Trucks …) are parsed as a **fallback**: a row is added only if its toy number / casting+year+colour is not already covered by a casting page.
5. `prop=imageinfo` (50 files per request) resolves about 45,000 photo file names to real URLs — cached in `raw/imageinfo.json`.

## Counts

| Metric | Value |
|---|---|
| Wiki pages read | 11,431 |
| Castings (`castings.ndjson`) | 6,678 |
| — with at least one version row | 5,986 |
| Versions (`versions.ndjson`) | 56,404 |
| — from casting pages | 50,372 |
| — fallback rows from list/series pages | 6,032 |
| Versions with image URL | 85.4 % |
| Versions with colour | 92.1 % |
| Versions with year | 96.7 % |
| Versions with toy number | 83.3 % |
| Castings with image / designer / debut year | 91.2 % / 83.1 % / 99.4 % |

Versions per decade (rows with a year): 1960s 926 · 1970s 2,153 · 1980s 1,880 · 1990s 6,398 · 2000s 14,701 · 2010s 16,261 · 2020s 12,228. Every single year from 1968 to 2027 has rows (`stats.json`, key `perYear`); no empty years or decades.

## Verification done

- `scripts/catalog/verify.mjs` re-reads 10 well-known castings as **rendered HTML** (a different code path from the wikitext parser) and compares row counts. All 10 matched exactly: Custom Camaro 47, Bone Shaker 159, Twin Mill 121, '67 Camaro 172, Nissan Skyline GT-R (BNR34) 49, Deora II 63, Rodger Dodger 77, Volkswagen Drag Bus 99, Red Baron 46, Purple Passion 140.
- Cross-check against the wiki's own "List of YEAR Hot Wheels" pages: 15,492 of 15,592 listed releases (99.4 %) were already present from casting pages; the remaining ~100 were added as fallback rows. (The wiki's list pages for 1970–1973 have no model-name table, so those years are not part of this cross-check; they are still covered from casting pages.)
- No duplicate `id`s, no duplicate casting names or slugs; every row has all 18 keys.
- A sample image URL was fetched successfully (HTTP 200 with a browser User-Agent).

## Known gaps and caveats (read before importing)

- **Completeness is bounded by the wiki.** Nobody has a full list of every Hot Wheels variation; this is everything the wiki documents in tables. Older years (1970s–80s) and international lines (Leo India, CIPSA Mexico, etc.) are thinner there, and 1,857 rows (3.3 %) have no year because the wiki leaves it blank.
- **692 casting pages have no version rows** (`versionCount: 0`). Mostly playsets, track sets and accessories that use the casting infobox but only have a gallery, or series pages whose rows were attributed to the individual castings. Sample in `stats.json`, key `castingPagesWithoutRowsSample`.
- **"Code 3" tables are excluded on purpose** (126 tables): they are unofficial third-party customs, not Mattel releases, and their tables are frequently misaligned.
- **2027 rows exist (543):** the wiki already lists announced 2027 releases. Filter on `year <= 2026` if you only want released cars.
- **Casting names:** the car commonly called "Nissan Skyline GT-R R34" is titled `Nissan Skyline GT-R (BNR34)` on the wiki. When several pages share an infobox name (e.g. the 2006 and 1973 "Bone Shaker"), `casting` is the unique page title (`Bone Shaker (1973)`) and `name` keeps the display name.
- **Fallback rows are sparser** (often only name, year, series, toy #, photo). They can be recognised by `sourceUrl` pointing to a list/series page rather than a casting page. About 2,400 of them belong to products with no casting page (1:18 / 1:43 lines, Monster Jam, cycles, etc.), where `casting` equals `name`.
- **Section labels in notes:** when a casting page has several version tables, the section title is kept as a prefix in `notes`, e.g. `[Open Roof Versions] …`, `[USA Versions]`.
- **One row = one wiki table row.** Cells such as `White or Dark Brown` (several variations in one row) are kept verbatim, not split. Text is as contributors typed it: spelling and colour naming are not normalised (`USA` / `US` / `U.S.A.`), and a small number of rows in malformed tables may have values shifted by a column.
- **Images:** 14.6 % of rows have no photo on the wiki (or only the "Image Not Available" placeholder, which is mapped to `null`). Casting `imageUrl` is the infobox image, which is often the designer's sketch rather than a photo. The image host returns 403 to requests without a browser-like User-Agent (plain `curl`); browsers and `<img>` tags work. URLs can change if a contributor re-uploads a file — mirror the images if stability matters.
- `id` is `casting-year-toyNumber-colour` plus `-2`, `-3` … for otherwise identical rows in page order. It is stable across re-runs as long as the wiki rows do not change or get reordered.

## Files

- `versions.ndjson` — one release/variation per line (schema as specified).
- `castings.ndjson` — one casting per line.
- `stats.json` — counts, per-year histogram, cross-check detail, sample of casting pages without rows.
- `raw/` — API cache (about 70 MB): `allpages.json`, `pages/batch-*.json`, `imageinfo.json`. Safe to delete; it only makes re-runs fast.

## How to re-run

No dependencies; Node 18+ (uses global `fetch`). From the project root:

```
node scripts/catalog/scrape.mjs              # resumable; reuses raw/ cache, fetches only what is missing
node scripts/catalog/scrape.mjs --offline    # re-parse the cache only, no network (~10 s)
node scripts/catalog/scrape.mjs --refresh    # drop the cache and re-download everything (~10 min)
node scripts/catalog/verify.mjs ["Page title" ...]   # spot-check against rendered wiki HTML
```

Requests are sequential with a 250 ms delay (`HW_DELAY_MS` to change), a generic User-Agent, `maxlag`, and exponential backoff. To pick up new wiki edits use `--refresh` (the cache is keyed by page id, not revision).

Scripts: `scrape.mjs` (pipeline), `fetch-pages.mjs` (page listing + wikitext cache), `lib-fetch.mjs` (API client), `lib-wikitext.mjs` (wikitext cleaning and table parser), `verify.mjs`.
