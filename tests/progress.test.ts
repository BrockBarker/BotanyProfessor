import assert from 'node:assert/strict';
import { test } from 'node:test';

import { allAchievements, computeStats, LEVELS, levelFor, newlyEarned, streak } from '../src/lib/progress';
import { startOfDayPlus } from '../src/lib/srs';
import type { Plant, PlantProgress } from '../src/lib/types';

const T0 = new Date(2026, 0, 5, 10, 0, 0).getTime();

function plant(sci: string, cats: Partial<Plant['categories']>, group = 'wildflower'): Plant {
  return {
    id: sci, sci, common: sci, otherNames: [], family: '', group, woody: !!cats.woody, weed: false, status: 'native',
    ease: 1, views: ['whole'], spotIt: '', desc: {}, funFact: null, toxic: null, edible: null, medicinal: null,
    lookalikes: [], curated: true, inatTaxonId: null, photos: [], cValue: null, cNote: 'not-rated',
    categories: { woody: false, herbaceous: !cats.woody, weed: false, invasive: false, native: false, edible: false, medicinal: false, ...cats },
  };
}

function known(sci: string): PlantProgress {
  return { sci, introducedOn: '2026-01-01', box: 3, due: T0 + 1e9, lastSeen: T0, lastKey: null, correct: 3, wrong: 0,
    earned: [{ key: 'a', day: '2026-01-01' }, { key: 'b', day: '2026-01-02' }] };
}

test('levels step up at 10, 25, 50, 100 and 200 species', () => {
  assert.equal(levelFor(0).name, 'Seedling');
  assert.equal(levelFor(9).toNext, 1);
  assert.equal(levelFor(25).level, 3);
  assert.equal(levelFor(25).name, 'Backyard Botanist');
  assert.equal(levelFor(199).level, 5);
  assert.equal(levelFor(250).next, null);
});

test('stats: percent known overall and by category', () => {
  const plants = {
    oak: plant('oak', { woody: true, native: true }, 'tree'),
    pine: plant('pine', { woody: true, native: true }, 'tree'),
    tallow: plant('tallow', { woody: true, invasive: true }, 'tree'),
    clover: plant('clover', { weed: true, edible: true }),
  };
  const s = computeStats(Object.keys(plants), plants, { oak: known('oak'), clover: known('clover') });
  assert.equal(s.known, 2);
  assert.equal(s.percent, 50);
  assert.deepEqual(s.byCategory.woody, { known: 1, total: 3, percent: 33 });
  assert.equal(s.byCategory.native.percent, 50);
  assert.equal(s.treesTotal, 3);

  const ach = allAchievements(s, 0);
  assert.ok(ach.find((a) => a.id === 'first-plant')?.earned);
  assert.ok(ach.find((a) => a.id === 'overall-50')?.earned);
  assert.ok(!ach.find((a) => a.id === 'overall-60')?.earned);
  const fresh = newlyEarned({ plants: {}, days: [], achievements: { 'first-plant': 1 }, unseen: [] }, ach);
  assert.ok(!fresh.some((a) => a.id === 'first-plant'));
  assert.ok(fresh.some((a) => a.id === 'overall-50'));
});

test('everyone gets the edible and medicinal goals (no kid mode)', () => {
  const plants = { clover: plant('clover', { edible: true, medicinal: true }) };
  const s = computeStats(['clover'], plants, { clover: known('clover') });
  const ids = allAchievements(s, 0).map((a) => a.id);
  assert.ok(ids.some((id) => id.includes('edible')));
  assert.ok(ids.some((id) => id.includes('medicinal')));
});

test('levels step up at 10, 25, 50, 100 and 200 species', () => {
  assert.deepEqual(
    LEVELS.map((l) => l.min),
    [0, 10, 25, 50, 100, 200],
  );
  assert.equal(levelFor(9).level, 1);
  assert.equal(levelFor(10).level, 2);
  assert.equal(levelFor(200).name, 'Botany Professor');
  assert.equal(levelFor(30).toNext, 20);
});

test('streak counts consecutive days ending today or yesterday', () => {
  const d = (n: number) => {
    const t = new Date(startOfDayPlus(T0, n));
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  };
  assert.equal(streak([d(0), d(-1), d(-2), d(-4)], T0), 3);
  assert.equal(streak([d(-1), d(-2)], T0), 2);
  assert.equal(streak([d(-3)], T0), 0);
});
