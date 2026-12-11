import assert from 'node:assert/strict';
import { test } from 'node:test';

import { categoryMembers, familiesInDeck, familyProgress, parseFamily, planDaily, planGroupSession } from '../src/lib/families';
import { introduce } from '../src/lib/srs';
import type { Plant, PlantProgress } from '../src/lib/types';

const T0 = new Date(2026, 0, 5, 10, 0, 0).getTime();
const DAY = 24 * 60 * 60 * 1000;

function plant(sci: string, family: string): Plant {
  return {
    id: sci,
    sci,
    common: sci,
    otherNames: [],
    family,
    group: 'tree',
    woody: true,
    weed: false,
    status: 'native',
    ease: 1,
    views: ['whole'],
    spotIt: '',
    desc: {},
    funFact: null,
    toxic: null,
    edible: null,
    medicinal: null,
    lookalikes: [],
    curated: true,
    inatTaxonId: null,
    photos: [],
    cValue: null,
    cNote: 'not-rated',
    categories: { woody: true, herbaceous: false, weed: false, invasive: false, native: true, edible: false, medicinal: false },
  };
}

const PEA = 'Pea family (Fabaceae)';
const OAK = 'Beech family (Fagaceae)';
const PLANTS: Record<string, Plant> = Object.fromEntries(
  [
    plant('redbud', PEA),
    plant('liveoak', OAK),
    plant('mimosa', PEA),
    plant('clover', PEA),
    plant('wateroak', OAK),
    plant('pine', 'Pinaceae'),
  ].map((p) => [p.sci, p]),
);
const DECK = Object.keys(PLANTS);

test('parseFamily reads "Common (Scientific)" and bare names', () => {
  assert.deepEqual(parseFamily(PEA), { sci: 'Fabaceae', common: 'Pea family' });
  assert.deepEqual(parseFamily('Pinaceae'), { sci: 'Pinaceae', common: '' });
  assert.equal(parseFamily(''), null);
});

test('families: biggest first, members in deck order', () => {
  const fams = familiesInDeck(DECK, PLANTS);
  assert.deepEqual(
    fams.map((f) => [f.sci, f.members]),
    [
      ['Fabaceae', ['redbud', 'mimosa', 'clover']],
      ['Fagaceae', ['liveoak', 'wateroak']],
      ['Pinaceae', ['pine']],
    ],
  );
});

test('family session: only that family, ignoring the daily cap on plants being learned', () => {
  const progress: Record<string, PlantProgress> = {};
  // 20 plants elsewhere still being learned would normally block new plants.
  for (let i = 0; i < 20; i++) progress[`x${i}`] = introduce(`x${i}`, T0 + DAY);
  const pea = familiesInDeck(DECK, PLANTS)[0];
  const plan = planGroupSession(pea.members, PLANTS, progress, T0);
  assert.equal(plan.practice, false);
  assert.deepEqual(plan.rounds.flatMap((r) => r.teach).sort(), ['clover', 'mimosa', 'redbud']);
  assert.ok(plan.rounds.flatMap((r) => r.quiz).every((s) => pea.members.includes(s)));
});

test('family session: practice quiz on met plants when nothing is new or due', () => {
  const pea = familiesInDeck(DECK, PLANTS)[0];
  const progress: Record<string, PlantProgress> = {};
  for (const s of pea.members) progress[s] = { ...introduce(s, T0), due: T0 + 3 * DAY };
  const plan = planGroupSession(pea.members, PLANTS, progress, T0);
  assert.equal(plan.practice, true);
  assert.deepEqual(plan.rounds.flatMap((r) => r.quiz).sort(), ['clover', 'mimosa', 'redbud']);
  assert.ok(plan.rounds.every((r) => r.teach.length === 0));
  assert.deepEqual(familyProgress(pea, PLANTS, progress), { total: 3, met: 3, known: 0 });
});

test('category members keep deck order', () => {
  const plants = {
    ...PLANTS,
    clover: { ...PLANTS.clover, categories: { ...PLANTS.clover.categories, woody: false, herbaceous: true } },
  };
  assert.deepEqual(categoryMembers(DECK, plants, 'herbaceous'), ['clover']);
  assert.equal(categoryMembers(DECK, plants, 'woody').length, 5);
});

test('daily plan never dead-ends: past the pace it keeps going with new plants, then practice', () => {
  const progress: Record<string, PlantProgress> = {};
  // Nothing due and the learning cap reached: the paced plan is empty.
  const more = planDaily(DECK, PLANTS, progress, T0, { maxLearning: 0 });
  assert.equal(more.extra, true);
  assert.equal(more.practice, false);
  assert.equal(more.newCount, DECK.length);

  for (const s of DECK) progress[s] = { ...introduce(s, T0), due: T0 + 2 * DAY };
  const practice = planDaily(DECK, PLANTS, progress, T0);
  assert.equal(practice.practice, true);
  assert.ok(practice.rounds.length > 0);

  const paced = planDaily(DECK, PLANTS, {}, T0);
  assert.equal(paced.extra, false);
});
