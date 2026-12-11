#!/usr/bin/env node
// Deck builder for Botany Professor (Louisiana pilot).
//
// Joins our hand-written plant content (content/species/*.json) with:
//   - iNaturalist research-grade sighting counts around each region, to decide
//     which plants go in each region's deck and in what order;
//   - iNaturalist photos, keeping ONLY commercially usable licenses
//     (public domain, CC0, CC BY, CC BY-SA) and recording credit for each;
//   - an optional C-value list (content/fqa/louisiana.csv);
//   - caterpillar host records from HOSTS (Natural History Museum, London; CC0), see
//     builder/hosts.mjs. Skip them with --no-hosts.
//
// Writes the files the app bundles: src/data/species.json, src/data/decks.json, src/data/families.json,
// src/data/regions.json, plus builder/out/report.md and builder/out/photo-review.html.
//
// Usage:
//   node builder/build-decks.mjs                 # full build (needs internet)
//   node builder/build-decks.mjs --offline       # content only, no photos or counts
//   node builder/build-decks.mjs --regions la-acadiana,la-baton-rouge
//   node builder/build-decks.mjs --include-uncurated   # also add common local plants we have not written up yet
//
// iNaturalist asks API users to stay under ~60 requests a minute. This script waits
// RATE_MS between requests and caches every response in builder/.cache, so re-runs
// are fast and polite. Delete the cache to refresh.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { fetchHostRecords, HOSTS_CREDIT, matchHosts, rankHosts } from './hosts.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(ROOT, 'content');
const OUT_APP = join(ROOT, 'src', 'data');
const OUT_BUILD = join(ROOT, 'builder', 'out');
const CACHE = join(ROOT, 'builder', '.cache');

const API = 'https://api.inaturalist.org/v1';
const RATE_MS = 1100;
const USER_AGENT = 'BotanyProfessorDeckBuilder/0.1 (educational plant flash cards)';

// Licenses that allow use in an app we charge for. Anything with NC (noncommercial)
// or ND (no derivatives), and "all rights reserved" (null), is dropped.
export const COMMERCIAL_OK = new Set(['cc0', 'pd', 'cc-by', 'cc-by-sa']);
const LICENSE_LABEL = { cc0: 'CC0', pd: 'Public domain', 'cc-by': 'CC BY', 'cc-by-sa': 'CC BY-SA' };

// iNaturalist annotation ids: term 12 = Plant Phenology; 13 = Flowering, 14 = Fruiting.
const PHENOLOGY_TERM = 12;
const FLOWERING = 13;
const FRUITING = 14;

const MAX_PHOTOS = 12;

// ---------------------------------------------------------------------------
// args

function parseArgs(argv) {
  const args = { offline: false, regions: null, includeUncurated: false, maxPerDeck: 150, minCount: 1, hosts: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--offline') args.offline = true;
    else if (a === '--include-uncurated') args.includeUncurated = true;
    else if (a === '--no-hosts') args.hosts = false;
    else if (a === '--regions') args.regions = argv[++i].split(',');
    else if (a === '--max') args.maxPerDeck = Number(argv[++i]);
    else if (a === '--min-count') args.minCount = Number(argv[++i]);
    else if (a === '--help' || a === '-h') {
      console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 22).join('\n'));
      process.exit(0);
    } else throw new Error(`Unknown option ${a}`);
  }
  return args;
}

// ---------------------------------------------------------------------------
// content loading

export function loadContent() {
  const dir = join(CONTENT, 'species');
  const species = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    for (const s of JSON.parse(readFileSync(join(dir, f), 'utf8'))) species.push(s);
  }
  const bySci = new Map();
  for (const s of species) {
    if (bySci.has(s.sci)) throw new Error(`Duplicate species in content: ${s.sci}`);
    bySci.set(s.sci, s);
  }
  // Leaf arrangement and type live in their own file so the species files stay easy to read.
  const leafTraits = JSON.parse(readFileSync(join(CONTENT, 'leaf-traits.json'), 'utf8')).species ?? {};
  for (const s of bySci.values()) if (leafTraits[s.sci] && !s.leaf) s.leaf = leafTraits[s.sci];
  return {
    species: bySci,
    regions: JSON.parse(readFileSync(join(CONTENT, 'regions.json'), 'utf8')),
    invasive: new Set(JSON.parse(readFileSync(join(CONTENT, 'invasive-louisiana.json'), 'utf8')).species),
    photoTags: JSON.parse(readFileSync(join(CONTENT, 'photo-tags.json'), 'utf8')).species ?? {},
    fqa: loadFqa(join(CONTENT, 'fqa', 'louisiana.csv')),
    families: JSON.parse(readFileSync(join(CONTENT, 'families.json'), 'utf8')).families ?? {},
    hostSynonyms: JSON.parse(readFileSync(join(CONTENT, 'host-synonyms.json'), 'utf8')).species ?? {},
  };
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

function loadFqa(path) {
  const map = new Map();
  if (!existsSync(path)) return { map, source: null };
  const rows = parseCsv(readFileSync(path, 'utf8'));
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  const iName = header.findIndex((h) => h === 'scientific_name' || h === 'scientific name' || h === 'name');
  const iC = header.findIndex((h) => h === 'c' || h === 'c_value' || h === 'cofc' || h === 'coefficient_of_conservatism');
  const iNative = header.findIndex((h) => h === 'native' || h === 'nativity');
  if (iName < 0 || iC < 0) throw new Error(`${path}: needs scientific_name and c columns`);
  for (const r of rows.slice(1)) {
    const name = speciesKey(r[iName]);
    const c = Number(r[iC]);
    if (!name || Number.isNaN(c)) continue;
    map.set(name, { c, native: iNative >= 0 ? r[iNative].trim().toLowerCase() : null });
  }
  return { map, source: 'content/fqa/louisiana.csv' };
}

/** "Malvaviscus arboreus var. drummondii" -> "malvaviscus arboreus" */
export function speciesKey(name) {
  return String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter((w) => !/^(var\.|ssp\.|subsp\.|×|x)$/i.test(w))
    .slice(0, 2)
    .join(' ')
    .toLowerCase();
}

export function slug(sci) {
  return sci.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// ---------------------------------------------------------------------------
// iNaturalist client (rate limited, cached)

let lastRequest = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function inat(path, params = {}) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null));
  const url = `${API}${path}${qs.toString() ? `?${qs}` : ''}`;
  const key = createHash('sha1').update(url).digest('hex');
  const file = join(CACHE, `${key}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));

  for (let attempt = 1; attempt <= 4; attempt++) {
    const wait = lastRequest + RATE_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequest = Date.now();
    let res;
    try {
      res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } });
    } catch (err) {
      if (attempt === 4) throw new Error(`Network error for ${url}: ${err.message}`);
      await sleep(2000 * attempt);
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      await sleep(5000 * attempt);
      continue;
    }
    if (!res.ok) throw new Error(`iNaturalist ${res.status} for ${url}`);
    const json = await res.json();
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(file, JSON.stringify(json));
    return json;
  }
  throw new Error(`Gave up on ${url}`);
}

/** GET a JSON URL (not iNaturalist) with the same caching and politeness as inat(). */
async function getJsonCached(url) {
  const file = join(CACHE, `${createHash('sha1').update(url).digest('hex')}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  for (let attempt = 1; attempt <= 4; attempt++) {
    const wait = lastRequest + RATE_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequest = Date.now();
    let res;
    try {
      res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } });
    } catch (err) {
      if (attempt === 4) throw new Error(`Network error for ${url}: ${err.message}`);
      await sleep(2000 * attempt);
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      await sleep(5000 * attempt);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const json = await res.json();
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(file, JSON.stringify(json));
    return json;
  }
  throw new Error(`Gave up on ${url}`);
}

/**
 * Caterpillar host records for each card, from HOSTS, keeping only butterflies and moths
 * seen in Louisiana. Adds `hosts` to the cards in place. Failures are reported, not fatal.
 */
async function addHosts(cards, content, placeId, report) {
  const byGenus = new Map(); // genus -> [{ card, names }]
  for (const card of Object.values(cards)) {
    const names = [card.sci, ...(content.hostSynonyms[card.sci] ?? [])];
    for (const g of new Set(names.map((n) => n.split(' ')[0]))) {
      if (!byGenus.has(g)) byGenus.set(g, []);
      byGenus.get(g).push({ card, names });
    }
  }
  const matched = new Map(); // card.sci -> insects
  let g = 0;
  for (const [genus, list] of byGenus) {
    g++;
    console.log(`[${g}/${byGenus.size}] caterpillar host records for ${genus}`);
    let records;
    try {
      records = await fetchHostRecords(genus, getJsonCached);
    } catch (err) {
      report.push(`- WARNING: could not fetch HOSTS records for ${genus}: ${err.message}`);
      continue;
    }
    for (const { card, names } of list) {
      const prev = matched.get(card.sci) ?? [];
      const found = matchHosts(records, names).filter((i) => !prev.some((p) => p.sci === i.sci));
      matched.set(card.sci, [...prev, ...found]);
    }
  }

  // Common names and Louisiana sightings for every butterfly and moth found.
  const insects = new Set();
  for (const list of matched.values()) for (const i of list) insects.add(i.sci);
  const info = new Map();
  let n = 0;
  for (const sci of insects) {
    n++;
    if (n % 25 === 1) console.log(`[${n}/${insects.size}] checking butterflies and moths seen in Louisiana`);
    const t = await findTaxon(sci);
    if (!t) continue;
    const obs = await inat('/observations', { taxon_id: t.id, place_id: placeId, verifiable: true, per_page: 0 });
    info.set(sci, { sci: t.name, common: t.preferred_common_name ?? null, count: obs.total_results ?? 0 });
  }

  let withHosts = 0;
  for (const card of Object.values(cards)) {
    const hosts = rankHosts(matched.get(card.sci) ?? [], info);
    if (hosts.length) {
      card.hosts = hosts;
      withHosts++;
    }
  }
  report.push(`## Caterpillar host plants`, ``, `${HOSTS_CREDIT}.`, ``,
    `${withHosts} of ${Object.keys(cards).length} plants have a butterfly or moth recorded on them in North America that has also been seen in Louisiana.`, ``);
}

async function resolvePlaceId(name) {
  const res = await inat('/places/autocomplete', { q: name.split(',')[0] });
  const hit =
    res.results.find((p) => p.display_name === name) ??
    res.results.find((p) => p.admin_level === 10 && p.name === name.split(',')[0]);
  if (!hit) throw new Error(`Could not find iNaturalist place "${name}"`);
  return hit.id;
}

async function speciesCountsNear(region) {
  const counts = new Map(); // speciesKey -> { count, taxon }
  for (let page = 1; page <= 4; page++) {
    const res = await inat('/observations/species_counts', {
      lat: region.lat,
      lng: region.lng,
      radius: region.radiusKm,
      iconic_taxa: 'Plantae',
      quality_grade: 'research',
      hrank: 'species',
      per_page: 500,
      page,
    });
    for (const r of res.results) {
      const k = speciesKey(r.taxon.name);
      const prev = counts.get(k);
      if (prev) prev.count += r.count;
      else counts.set(k, { count: r.count, taxon: r.taxon });
    }
    if (res.results.length < 500) break;
  }
  return counts;
}

async function findTaxon(sci) {
  const res = await inat('/taxa', { q: sci, rank: 'species,variety,subspecies', is_active: true, per_page: 10 });
  const key = speciesKey(sci);
  // Exact name first, then a synonym match (iNaturalist reports the name it matched on).
  return res.results.find((t) => speciesKey(t.name) === key) ?? res.results.find((t) => speciesKey(t.matched_term) === key) ?? null;
}

async function taxonDetails(ids, placeId) {
  const out = new Map();
  for (let i = 0; i < ids.length; i += 30) {
    const chunk = ids.slice(i, i + 30);
    const res = await inat(`/taxa/${chunk.join(',')}`, { preferred_place_id: placeId, locale: 'en' });
    for (const t of res.results) out.set(t.id, t);
  }
  return out;
}

export function photoFromInat(photo, extra = {}) {
  if (!photo?.url) return null;
  const license = (photo.license_code ?? '').toLowerCase();
  if (!COMMERCIAL_OK.has(license)) return null;
  const url = photo.url.replace(/\/(square|small|thumb|medium|large|original)\.(\w+)(\?.*)?$/, '/{size}.$2');
  if (!url.includes('{size}')) return null;
  return {
    id: `inat-${photo.id}`,
    url,
    view: extra.view ?? null,
    credit: photo.attribution ?? 'iNaturalist contributor',
    license: LICENSE_LABEL[license],
    source: 'iNaturalist',
    link: `https://www.inaturalist.org/photos/${photo.id}`,
  };
}

async function observationPhotos(taxonId, placeId, view) {
  const params = {
    taxon_id: taxonId,
    place_id: placeId,
    quality_grade: 'research',
    photo_license: [...COMMERCIAL_OK].filter((l) => l !== 'pd').join(','),
    order_by: 'votes',
    per_page: 20,
  };
  if (view === 'flower') Object.assign(params, { term_id: PHENOLOGY_TERM, term_value_id: FLOWERING });
  if (view === 'fruit') Object.assign(params, { term_id: PHENOLOGY_TERM, term_value_id: FRUITING });
  const res = await inat('/observations', params);
  const photos = [];
  for (const obs of res.results) {
    // Only the first photo of an annotated observation reliably shows the flower or fruit.
    const list = view ? obs.photos.slice(0, 1) : obs.photos.slice(0, 2);
    for (const p of list) {
      const ph = photoFromInat(p, { view });
      if (ph) photos.push({ ...ph, obsLink: `https://www.inaturalist.org/observations/${obs.id}` });
    }
  }
  return photos;
}

async function gatherPhotos(sci, taxon, placeId, wantedViews, tags) {
  const seen = new Set();
  const photos = [];
  const add = (p) => {
    if (!p || seen.has(p.id) || (tags.exclude ?? []).includes(p.id)) return;
    seen.add(p.id);
    if (tags.views?.[p.id]) p.view = tags.views[p.id];
    photos.push(p);
  };

  // Curated taxon photos first: they tend to be the clearest pictures of the plant.
  for (const tp of taxon?.taxon_photos ?? []) add(photoFromInat(tp.photo));
  if (wantedViews.includes('flower')) (await observationPhotos(taxon.id, placeId, 'flower')).slice(0, 3).forEach(add);
  if (wantedViews.includes('fruit')) (await observationPhotos(taxon.id, placeId, 'fruit')).slice(0, 3).forEach(add);
  if (photos.length < 6) (await observationPhotos(taxon.id, placeId, null)).slice(0, 6).forEach(add);

  return photos.slice(0, MAX_PHOTOS);
}

function establishmentFromTaxon(t, placeId) {
  const em = t?.establishment_means?.establishment_means
    ?? t?.listed_taxa?.find((l) => l.place?.id === placeId)?.establishment_means
    ?? null;
  if (!em) return null;
  return ['native', 'endemic'].includes(em) ? 'native' : 'non-native';
}

/** "Pea family (Fabaceae)" -> { sci: "Fabaceae", common: "Pea family" }; a bare "Fabaceae" works too. */
export function parseFamily(text) {
  const m = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(text ?? '');
  if (m) return { sci: m[2].trim(), common: m[1].trim() };
  const sci = (text ?? '').trim();
  return sci ? { sci, common: '' } : null;
}

/** Family traits for the families that have at least one plant in the decks. */
export function familiesFor(species, traits) {
  const out = {};
  for (const card of Object.values(species)) {
    const f = parseFamily(card.family);
    if (!f || out[f.sci]) continue;
    const t = traits[f.sci];
    out[f.sci] = {
      sci: f.sci,
      common: f.common,
      spotIt: t?.spotIt ?? null,
      traits: t?.traits ?? [],
      funFact: t?.funFact ?? null,
      formerly: t?.formerly ?? [],
    };
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

function familyFromTaxon(t) {
  const fam = t?.ancestors?.find((a) => a.rank === 'family');
  if (!fam) return null;
  return fam.preferred_common_name ? `${fam.preferred_common_name} (${fam.name})` : fam.name;
}

// ---------------------------------------------------------------------------
// card assembly

export function categoriesFor(card) {
  return {
    woody: !!card.woody,
    herbaceous: card.woody === false,
    weed: !!card.weed,
    invasive: card.status === 'invasive',
    native: card.status === 'native',
    edible: !!card.edible,
    medicinal: !!card.medicinal,
  };
}

export function cValueFor(sci, status, fqa) {
  if (status !== 'native') return { cValue: null, cNote: 'not-native' };
  const hit = fqa.map.get(speciesKey(sci));
  if (!hit) return { cValue: null, cNote: 'not-rated' };
  return { cValue: hit.c, cNote: 'rated', cSource: fqa.source };
}

export function buildCard(content, { invasive, fqa, taxon = null, placeId = null, photos = [] }) {
  const status = content.status ?? (invasive.has(content.sci) ? 'invasive' : establishmentFromTaxon(taxon, placeId) ?? 'unknown');
  const card = {
    id: slug(content.sci),
    sci: content.sci,
    common: content.common ?? taxon?.preferred_common_name ?? content.sci,
    otherNames: content.otherNames ?? [],
    family: content.family ?? familyFromTaxon(taxon) ?? '',
    group: content.group ?? 'plant',
    woody: content.woody ?? null,
    weed: content.weed ?? false,
    status,
    ease: content.ease ?? 4,
    views: content.views ?? ['whole', 'leaf'],
    spotIt: content.spotIt ?? '',
    desc: content.desc ?? {},
    leaf: { arrangement: content.leaf?.arrangement ?? null, type: content.leaf?.type ?? null },
    funFact: content.funFact ?? null,
    toxic: content.toxic ?? null,
    edible: content.edible ?? null,
    medicinal: content.medicinal ?? null,
    lookalikes: content.lookalikes ?? [],
    curated: !!content.spotIt,
    inatTaxonId: taxon?.id ?? null,
    photos,
  };
  Object.assign(card, cValueFor(card.sci, card.status, fqa));
  card.categories = categoriesFor(card);
  return card;
}

/**
 * Lower = learn earlier. Mixes how easy a plant is to recognize (from our content)
 * with how often people around this region photograph it.
 */
export function difficulty(card, count, maxCount) {
  const commonness = maxCount > 0 ? Math.log1p(count) / Math.log1p(maxCount) : 0;
  const curatedPenalty = card.curated ? 0 : 0.75;
  return card.ease + 2 * (1 - commonness) + curatedPenalty;
}

export function orderDeck(entries, cards) {
  const maxCount = Math.max(0, ...entries.map((e) => e.count));
  return [...entries].sort((a, b) => {
    const da = difficulty(cards[a.sci], a.count, maxCount);
    const db = difficulty(cards[b.sci], b.count, maxCount);
    return da - db || b.count - a.count || a.sci.localeCompare(b.sci);
  });
}

// ---------------------------------------------------------------------------
// main

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const content = loadContent();
  const regions = content.regions.regions.filter((r) => !args.regions || args.regions.includes(r.id));
  const builtAt = new Date().toISOString();
  const report = [`# Deck build report`, ``, `Built ${builtAt} (${args.offline ? 'offline: content only, no photos or sighting counts' : 'online'})`, ``];

  const cards = {};
  const decks = {};

  if (args.offline) {
    for (const s of content.species.values()) cards[s.sci] = buildCard(s, content);
    const entries = [...content.species.keys()].map((sci) => ({ sci, count: 0 }));
    for (const r of regions) {
      decks[r.id] = { name: r.name, species: orderDeck(entries, cards).slice(0, args.maxPerDeck) };
    }
    report.push(`Offline build: every region gets all ${entries.length} written-up plants, ordered by ease.`);
  } else {
    const placeId = await resolvePlaceId(content.regions.inatPlaceName);
    console.log(`Louisiana iNaturalist place id: ${placeId}`);

    // 1. Which plants are seen near each region.
    const regionCounts = {};
    for (const r of regions) {
      console.log(`Counting plants near ${r.name}...`);
      regionCounts[r.id] = await speciesCountsNear(r);
    }

    // 2. Decide the species pool: everything we wrote up, plus (optionally) the most
    //    common uncurated plants.
    const pool = new Map(); // speciesKey -> { sci, content|null, taxonId|null }
    for (const s of content.species.values()) pool.set(speciesKey(s.sci), { sci: s.sci, content: s, taxonId: null });
    for (const counts of Object.values(regionCounts)) {
      for (const [k, v] of counts) {
        const hit = pool.get(k);
        if (hit) hit.taxonId ??= v.taxon.id;
        else if (args.includeUncurated) pool.set(k, { sci: v.taxon.name.split(' ').slice(0, 2).join(' '), content: null, taxonId: v.taxon.id });
      }
    }
    // Plants we wrote up but did not see in any region: maybe iNaturalist uses a different name.
    for (const [k, p] of pool) {
      if (p.taxonId || !p.content) continue;
      const t = await findTaxon(p.sci);
      if (!t) {
        report.push(`- WARNING: no iNaturalist taxon found for ${p.sci}`);
        continue;
      }
      p.taxonId = t.id;
      const inatKey = speciesKey(t.name);
      if (inatKey !== k) {
        report.push(`- Note: iNaturalist calls ${p.sci} "${t.name}"; using its sightings.`);
        for (const counts of Object.values(regionCounts)) if (counts.has(inatKey)) counts.set(k, counts.get(inatKey));
      }
    }

    // 3. Taxon details + photos for each species in the pool that appears in some region.
    const inAnyRegion = [...pool.entries()].filter(([k]) =>
      Object.values(regionCounts).some((c) => (c.get(k)?.count ?? 0) >= args.minCount));
    const details = await taxonDetails(inAnyRegion.map(([, p]) => p.taxonId).filter(Boolean), placeId);
    let n = 0;
    for (const [, p] of inAnyRegion) {
      n++;
      const taxon = details.get(p.taxonId) ?? null;
      const base = p.content ?? { sci: p.sci };
      console.log(`[${n}/${inAnyRegion.length}] photos for ${p.sci}`);
      const photos = taxon ? await gatherPhotos(p.sci, taxon, placeId, base.views ?? ['whole', 'leaf', 'flower', 'fruit'], content.photoTags[p.sci] ?? {}) : [];
      cards[p.sci] = buildCard(base, { ...content, taxon, placeId, photos });
    }

    // 3b. Caterpillar host plants.
    if (args.hosts) await addHosts(cards, content, placeId, report);

    // 4. Build each region's ordered deck. Plants with no usable photo are left out.
    for (const r of regions) {
      const counts = regionCounts[r.id];
      const entries = [];
      for (const [k, p] of pool) {
        const count = counts.get(k)?.count ?? 0;
        if (count < args.minCount || !cards[p.sci] || cards[p.sci].photos.length === 0) continue;
        entries.push({ sci: p.sci, count });
      }
      decks[r.id] = { name: r.name, species: orderDeck(entries, cards).slice(0, args.maxPerDeck) };

      const missing = [...counts.entries()]
        .filter(([k]) => !pool.get(k)?.content)
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 25)
        .map(([, v]) => `${v.taxon.preferred_common_name ?? '?'} (${v.taxon.name}, ${v.count} sightings)`);
      report.push(`## ${r.name}`, ``, `${decks[r.id].species.length} plants in the deck.`, ``,
        `Most-seen local plants we have not written up yet:`, ``, ...missing.map((m) => `- ${m}`), ``);
    }

    const noPhotos = Object.values(cards).filter((c) => c.photos.length === 0).map((c) => c.sci);
    report.push(`## Plants with no commercially usable photo`, ``, ...(noPhotos.length ? noPhotos.map((s) => `- ${s}`) : ['- none']), ``);
    const viewGaps = Object.values(cards)
      .filter((c) => c.photos.length)
      .map((c) => ({ sci: c.sci, labeled: new Set(c.photos.map((p) => p.view).filter(Boolean)) }))
      .filter((c) => c.labeled.size < 2)
      .map((c) => `- ${c.sci}: labeled views [${[...c.labeled].join(', ') || 'none'}]`);
    report.push(`## Plants needing photo sorting (fewer than 2 labeled views)`, ``,
      `Open builder/out/photo-review.html to label photos, then paste the result into content/photo-tags.json.`, ``, ...viewGaps, ``);
  }

  // Keep only species that are in at least one deck.
  const used = new Set(Object.values(decks).flatMap((d) => d.species.map((e) => e.sci)));
  const speciesOut = Object.fromEntries(Object.entries(cards).filter(([sci]) => used.has(sci)).sort(([a], [b]) => a.localeCompare(b)));

  mkdirSync(OUT_APP, { recursive: true });
  mkdirSync(OUT_BUILD, { recursive: true });
  writeFileSync(join(OUT_APP, 'species.json'), JSON.stringify({ builtAt, mode: args.offline ? "offline" : "online", species: speciesOut }, null, 1));
  writeFileSync(join(OUT_APP, 'decks.json'), JSON.stringify({ builtAt, decks }, null, 1));
  writeFileSync(join(OUT_APP, 'families.json'), JSON.stringify({ families: familiesFor(speciesOut, content.families) }, null, 1));
  writeFileSync(join(OUT_APP, 'regions.json'), JSON.stringify({
    state: content.regions.state,
    regions: content.regions.regions.map(({ id, name, zip3 }) => ({ id, name, zip3 })),
  }, null, 1));
  writeFileSync(join(OUT_BUILD, 'report.md'), report.join('\n'));
  writeFileSync(join(OUT_BUILD, 'photo-review.html'), photoReviewPage(speciesOut));
  console.log(`Wrote ${Object.keys(speciesOut).length} species and ${Object.keys(decks).length} decks. Report: builder/out/report.md`);
}

function photoReviewPage(species) {
  const data = Object.values(species)
    .filter((c) => c.photos.length)
    .map((c) => ({ sci: c.sci, common: c.common, views: c.views, photos: c.photos.map((p) => ({ id: p.id, url: p.url.replace('{size}', 'small'), view: p.view })) }));
  return `<!doctype html><html><head><meta charset="utf-8"><title>Photo review</title>
<style>body{font-family:system-ui;margin:20px;background:#f6f7f2}h2{margin:24px 0 6px}.row{display:flex;flex-wrap:wrap;gap:10px}
.ph{background:#fff;border-radius:8px;padding:6px;width:180px}.ph img{width:180px;height:180px;object-fit:cover;border-radius:6px}
.ph select{width:100%;margin-top:4px}textarea{width:100%;height:200px}</style></head><body>
<h1>Label photo views</h1><p>Pick what each photo mainly shows. "Exclude" drops a bad photo. When done, copy the JSON at the bottom into <code>content/photo-tags.json</code> (the "species" object) and rebuild.</p>
<div id="list"></div><h2>Result</h2><textarea id="out"></textarea>
<script>
const data=${JSON.stringify(data)};
const state={};
const opts=['','whole','leaf','bark','flower','fruit','exclude'];
function render(){const el=document.getElementById('list');el.innerHTML='';for(const s of data){const h=document.createElement('h2');h.textContent=s.common+' ('+s.sci+')';el.appendChild(h);
const row=document.createElement('div');row.className='row';for(const p of s.photos){const d=document.createElement('div');d.className='ph';const img=document.createElement('img');img.src=p.url;img.loading='lazy';d.appendChild(img);
const sel=document.createElement('select');for(const o of opts){const op=document.createElement('option');op.value=o;op.textContent=o||'(unsorted)';sel.appendChild(op);}sel.value=p.view||'';
sel.onchange=()=>{state[s.sci]=state[s.sci]||{exclude:[],views:{}};const t=state[s.sci];t.exclude=t.exclude.filter(x=>x!==p.id);delete t.views[p.id];
if(sel.value==='exclude')t.exclude.push(p.id);else if(sel.value)t.views[p.id]=sel.value;document.getElementById('out').value=JSON.stringify(state,null,2);};
d.appendChild(sel);row.appendChild(d);}el.appendChild(row);}}
render();
</script></body></html>`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
