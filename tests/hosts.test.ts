import assert from 'node:assert/strict';
import { test } from 'node:test';

// @ts-expect-error plain JavaScript module
import { fetchHostRecords, matchHosts, normalizeRecord, rankHosts } from '../builder/hosts.mjs';

// Shaped like HOSTS records on data.nhm.ac.uk.
const rec = (insectFamily: string, insect: string, host: string, location = 'Nearctic') => {
  const [ig, is] = insect.split(' ');
  const [hg, hs = ''] = host.split(' ');
  return {
    'Insect Family': insectFamily,
    'Insect Genus': ig,
    'Insect Species': is,
    'Hostplant Family': 'X (P)',
    'Hostplant Genus': hg,
    'Hostplant Species': hs,
    Location: location,
  };
};

const RECORDS = [
  rec('Nymphalidae', 'Danaus plexippus', 'Asclepias tuberosa'),
  rec('Nymphalidae', 'Danaus plexippus', 'Asclepias tuberosa'), // duplicate
  rec('Erebidae', 'Euchaetes egle', 'Asclepias tuberosa'),
  rec('Nymphalidae', 'Danaus chrysippus', 'Asclepias tuberosa', 'Palaearctic'), // not North America
  rec('Sphingidae', 'Some moth', 'Asclepias'), // genus only: too vague
  rec('Nymphalidae', 'Danaus gilippus', 'Asclepias curassavica'), // another milkweed
  rec('Saturniidae', 'Automeris io', 'Rhus radicans'), // old name for poison ivy
];

test('reads HOSTS records whatever the column spelling', () => {
  assert.deepEqual(
    normalizeRecord({
      hostplant_genus: 'Acer',
      HOSTPLANT_SPECIES: 'Rubrum',
      'Insect Genus': 'X',
      insect_species: 'y',
      location: 'Nearctic',
    }),
    {
      insectFamily: '',
      insectGenus: 'x',
      insectSpecies: 'y',
      hostGenus: 'acer',
      hostSpecies: 'rubrum',
      location: 'nearctic',
    },
  );
});

test('matches North American, species-level records only, including old plant names', () => {
  assert.deepEqual(
    matchHosts(RECORDS, ['Asclepias tuberosa']).map((i: { sci: string }) => i.sci),
    ['danaus plexippus', 'euchaetes egle'],
  );
  assert.deepEqual(
    matchHosts(RECORDS, ['Toxicodendron radicans', 'Rhus radicans']).map((i: { sci: string }) => i.sci),
    ['automeris io'],
  );
  assert.deepEqual(matchHosts(RECORDS, ['Quercus virginiana']), []);
});

test('ranking: only species seen in Louisiana, butterflies first, then most seen', () => {
  const insects = [
    { sci: 'euchaetes egle', family: 'erebidae' },
    { sci: 'danaus plexippus', family: 'nymphalidae' },
    { sci: 'rare moth', family: 'noctuidae' },
    { sci: 'unknown', family: 'noctuidae' },
  ];
  const info = new Map([
    ['euchaetes egle', { sci: 'Euchaetes egle', common: 'Milkweed Tussock Moth', count: 300 }],
    ['danaus plexippus', { sci: 'Danaus plexippus', common: 'Monarch', count: 5000 }],
    ['rare moth', { sci: 'Rare moth', common: null, count: 0 }],
  ]);
  assert.deepEqual(rankHosts(insects, info), [
    { sci: 'Danaus plexippus', common: 'Monarch', kind: 'butterfly', count: 5000 },
    { sci: 'Euchaetes egle', common: 'Milkweed Tussock Moth', kind: 'moth', count: 300 },
  ]);
});

test('fetches every page of records for a genus', async () => {
  const urls: string[] = [];
  const page = (n: number) => Array.from({ length: n }, () => RECORDS[0]);
  const fake = async (url: string) => {
    urls.push(url);
    return { result: { records: urls.length === 1 ? page(1000) : page(3) } };
  };
  const all = await fetchHostRecords('Asclepias', fake);
  assert.equal(all.length, 1003);
  assert.equal(urls.length, 2);
  assert.match(urls[0], /resource_id=877f387a-36a3-486c-a0c1-b8d5fb69f85a/);
  assert.match(urls[1], /offset=1000/);
});
