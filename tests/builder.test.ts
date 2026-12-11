import assert from 'node:assert/strict';
import { test } from 'node:test';

// @ts-expect-error plain JavaScript module
import { buildCard, cValueFor, loadContent, orderDeck, parseCsv, photoFromInat, speciesKey } from '../builder/build-decks.mjs';

test('only commercially usable photo licenses are kept', () => {
  const base = { id: 1, url: 'https://inaturalist-open-data.s3.amazonaws.com/photos/1/square.jpg', attribution: '(c) A, some rights reserved (CC BY)' };
  assert.equal(photoFromInat({ ...base, license_code: 'cc-by' })?.license, 'CC BY');
  assert.equal(photoFromInat({ ...base, license_code: 'cc0' })?.license, 'CC0');
  assert.equal(photoFromInat({ ...base, license_code: 'cc-by-sa' })?.license, 'CC BY-SA');
  for (const bad of ['cc-by-nc', 'cc-by-nc-sa', 'cc-by-nd', 'cc-by-nc-nd', null, undefined, '']) {
    assert.equal(photoFromInat({ ...base, license_code: bad }), null, String(bad));
  }
  assert.equal(photoFromInat({ ...base, license_code: 'cc-by' })?.url, 'https://inaturalist-open-data.s3.amazonaws.com/photos/1/{size}.jpg');
});

test('species names roll varieties up to the species', () => {
  assert.equal(speciesKey('Malvaviscus arboreus var. drummondii'), 'malvaviscus arboreus');
  assert.equal(speciesKey('  Quercus   virginiana '), 'quercus virginiana');
});

test('C-values: natives from the list, non-natives never rated', () => {
  const fqa = { map: new Map([['quercus virginiana', { c: 5, native: 'native' }]]), source: 'x' };
  assert.deepEqual(cValueFor('Quercus virginiana', 'native', fqa), { cValue: 5, cNote: 'rated', cSource: 'x' });
  assert.equal(cValueFor('Triadica sebifera', 'invasive', fqa).cNote, 'not-native');
  assert.equal(cValueFor('Pinus taeda', 'native', fqa).cNote, 'not-rated');
});

test('CSV parsing handles quotes and commas', () => {
  assert.deepEqual(parseCsv('a,b\n"x, y",2\n'), [['a', 'b'], ['x, y', '2']]);
});

test('every content entry builds a valid card', () => {
  const content = loadContent();
  for (const s of content.species.values()) {
    const card = buildCard(s, content);
    assert.ok(['native', 'non-native', 'invasive'].includes(card.status), s.sci);
    assert.ok(card.spotIt.length > 10, `${s.sci} needs a spotIt line`);
    assert.ok(card.ease >= 1 && card.ease <= 5, s.sci);
    for (const l of card.lookalikes) assert.ok(l.tell.length > 10, `${s.sci} look-alike needs a tell`);
    if (card.status === 'invasive') assert.ok(card.categories.invasive);
  }
});

test('deck order: easy, common plants first', () => {
  const cards = {
    a: { ease: 1, curated: true },
    b: { ease: 1, curated: true },
    c: { ease: 4, curated: true },
    d: { ease: 1, curated: false },
  };
  const order = orderDeck(
    [
      { sci: 'c', count: 900 },
      { sci: 'b', count: 5 },
      { sci: 'a', count: 800 },
      { sci: 'd', count: 800 },
    ],
    cards,
  ).map((e: { sci: string }) => e.sci);
  assert.deepEqual(order, ['a', 'd', 'b', 'c']);
});

test('every species has leaf traits, and family traits match real families', async () => {
  // @ts-expect-error plain JavaScript module
  const { familiesFor, parseFamily } = await import('../builder/build-decks.mjs');
  const content = loadContent();
  const arrangements = ['alternate', 'opposite', 'whorled', 'basal', 'bundles', null];
  const types = ['simple', 'lobed', 'compound', 'twice-compound', 'three', 'palmate', 'finely-cut', 'needles', 'scales', 'grasslike', 'fern', 'fan', null];
  const familiesInContent = new Set<string>();
  for (const s of content.species.values()) {
    const card = buildCard(s, content);
    assert.ok(s.leaf, `${s.sci} needs an entry in content/leaf-traits.json`);
    assert.ok(arrangements.includes(card.leaf.arrangement), `${s.sci} arrangement ${card.leaf.arrangement}`);
    assert.ok(types.includes(card.leaf.type), `${s.sci} leaf type ${card.leaf.type}`);
    familiesInContent.add(parseFamily(card.family).sci);
  }
  for (const [sci, f] of Object.entries(content.families) as [
    string,
    { spotIt?: string; traits?: string[]; formerly?: { name: string; common: string; genera?: string[] }[] },
  ][]) {
    assert.ok(familiesInContent.has(sci), `families.json has ${sci} but no species uses it`);
    if (f.spotIt) assert.ok(f.spotIt.length > 10 && (f.traits?.length ?? 0) >= 2, sci);
    for (const old of f.formerly ?? []) assert.ok(old.name && old.common, `${sci} formerly entry`);
  }
  assert.deepEqual(parseFamily('Pea family (Fabaceae)'), { sci: 'Fabaceae', common: 'Pea family' });
  assert.deepEqual(parseFamily('Fabaceae'), { sci: 'Fabaceae', common: '' });
  const out = familiesFor({ a: { family: 'Pea family (Fabaceae)' } }, content.families);
  assert.equal(out.Fabaceae.common, 'Pea family');
  assert.ok(out.Fabaceae.traits.length > 0);
});
