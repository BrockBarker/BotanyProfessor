// Caterpillar host plants: which butterflies and moths eat each plant as caterpillars.
//
// Source: HOSTS, a database of the world's Lepidopteran hostplants, Natural History
// Museum, London (https://data.nhm.ac.uk/dataset/hosts). Released under CC0, so it is
// fine to use in a paid app; we still credit it. Common names and Louisiana sighting
// counts for each butterfly or moth come from iNaturalist.
//
// Rules, so the app never guesses:
// - Only records from the Nearctic (North America).
// - Only records naming the plant's species (or a listed old name), not just its genus.
// - Only butterflies and moths that have been seen in Louisiana on iNaturalist.

export const HOSTS_RESOURCE = '877f387a-36a3-486c-a0c1-b8d5fb69f85a';
export const HOSTS_API = 'https://data.nhm.ac.uk/api/3/action/datastore_search';
export const HOSTS_CREDIT = 'Caterpillar host records: HOSTS, Natural History Museum, London (CC0)';

export const BUTTERFLY_FAMILIES = new Set([
  'papilionidae',
  'pieridae',
  'lycaenidae',
  'riodinidae',
  'nymphalidae',
  'hesperiidae',
  'hedylidae',
]);

const key = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
const word = (s) =>
  String(s ?? '')
    .trim()
    .toLowerCase();

/** Read a HOSTS record whatever the exact column names are ("Hostplant Genus", "hostplant_genus", ...). */
export function normalizeRecord(rec) {
  const byKey = {};
  for (const [k, v] of Object.entries(rec)) byKey[key(k)] = v;
  return {
    insectFamily: word(byKey.insectfamily),
    insectGenus: word(byKey.insectgenus),
    insectSpecies: word(byKey.insectspecies),
    hostGenus: word(byKey.hostplantgenus),
    hostSpecies: word(byKey.hostplantspecies),
    location: word(byKey.location),
  };
}

/** "Genus species" in lower case, or null for genus-only or unnamed entries. */
function binomial(genus, species) {
  if (!genus || !species || /^(sp|spp)\.?$/.test(species) || species.includes('?')) return null;
  return `${genus} ${species.split(/\s+/)[0]}`;
}

/**
 * Butterflies and moths whose caterpillars are recorded on one of `plantNames` in
 * North America. Returns unique insect species, lower-case "genus species".
 */
export function matchHosts(records, plantNames) {
  const wanted = new Set(plantNames.map((n) => n.trim().toLowerCase().split(/\s+/).slice(0, 2).join(' ')));
  const out = new Map();
  for (const raw of records) {
    const r = normalizeRecord(raw);
    if (!r.location.includes('nearctic')) continue;
    const host = binomial(r.hostGenus, r.hostSpecies);
    if (!host || !wanted.has(host)) continue;
    const insect = binomial(r.insectGenus, r.insectSpecies);
    if (!insect || out.has(insect)) continue;
    out.set(insect, { sci: insect, family: r.insectFamily });
  }
  return [...out.values()];
}

/**
 * Turn matched insects into what the app shows: seen in Louisiana only, butterflies
 * first, then the most-seen moths. `info` maps lower-case insect names to
 * { sci, common, count } from iNaturalist.
 */
export function rankHosts(insects, info, max = 8) {
  return insects
    .map((i) => {
      const t = info.get(i.sci);
      if (!t || !t.count) return null;
      const kind = BUTTERFLY_FAMILIES.has(i.family) ? 'butterfly' : 'moth';
      return { sci: t.sci, common: t.common ?? null, kind, count: t.count };
    })
    .filter(Boolean)
    .sort((a, b) => (a.kind === b.kind ? b.count - a.count : a.kind === 'butterfly' ? -1 : 1))
    .slice(0, max);
}

/** All HOSTS records that mention a plant genus, page by page. `getJson(url)` does the fetching and caching. */
export async function fetchHostRecords(genus, getJson) {
  const records = [];
  const limit = 1000;
  for (let offset = 0; offset < 20000; offset += limit) {
    const qs = new URLSearchParams({ resource_id: HOSTS_RESOURCE, q: genus, limit: String(limit), offset: String(offset) });
    const res = await getJson(`${HOSTS_API}?${qs}`);
    const page = res?.result?.records ?? [];
    records.push(...page);
    if (page.length < limit) break;
  }
  return records;
}
