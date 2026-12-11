import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildQuestion, lookalikeTip, matchingPhoto, pickDistractors } from '../src/lib/quiz';
import type { Photo, Plant, View } from '../src/lib/types';

function photo(id: string, view: View | null): Photo {
  return { id, url: `https://x/${id}/{size}.jpg`, view, credit: 'c', license: 'CC BY', source: 'test', link: '' };
}

function plant(sci: string, o: Partial<Plant> & { views?: (View | null)[] } = {}): Plant {
  const views = o.views ?? ['whole', 'leaf'];
  return {
    id: sci,
    sci,
    common: `${sci} common`,
    otherNames: [],
    family: 'F',
    group: 'tree',
    woody: true,
    weed: false,
    status: 'native',
    ease: 1,
    views: ['whole'],
    spotIt: 'spot',
    desc: {},
    funFact: null,
    toxic: null,
    edible: null,
    medicinal: null,
    lookalikes: [],
    curated: true,
    inatTaxonId: null,
    cValue: null,
    cNote: 'not-rated',
    categories: { woody: true, herbaceous: false, weed: false, invasive: false, native: true, edible: false, medicinal: false },
    ...o,
    photos: o.photos ?? views.map((v, i) => photo(`${sci}-${i}`, v)),
  };
}

const seq = (vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};

const PLANTS: Record<string, Plant> = {
  ivy: plant('ivy', {
    family: 'Anacardiaceae',
    group: 'vine',
    woody: true,
    lookalikes: [{ name: 'Box elder', sci: 'boxelder', dangerous: true, tell: 'Box elder leaves sit in pairs.' }],
  }),
  boxelder: plant('boxelder', { family: 'Sapindaceae', group: 'tree' }),
  sumac: plant('sumac', { family: 'Anacardiaceae', group: 'shrub' }),
  creeper: plant('creeper', { family: 'Vitaceae', group: 'vine' }),
  grass: plant('grass', { family: 'Poaceae', group: 'grass', woody: false }),
  sedge: plant('sedge', { family: 'Cyperaceae', group: 'grass', woody: false }),
  nophoto: plant('nophoto', { family: 'Vitaceae', group: 'vine', views: [] }),
};
const POOL = Object.keys(PLANTS);

test('distractors: look-alikes first, then same family or group, never the answer itself', () => {
  const picks = pickDistractors(PLANTS.ivy, POOL, PLANTS, 3, { rand: () => 0 });
  assert.equal(picks[0], 'boxelder');
  assert.ok(picks.includes('sumac'), 'same family');
  assert.ok(!picks.includes('ivy'));
  assert.ok(!picks.includes('grass'), 'a grass is too easy to rule out for a vine');
});

test('name question: 4 different names including the answer, photos of the asked view', () => {
  const q = buildQuestion(PLANTS.ivy, 'view:leaf', POOL, PLANTS, { rand: seq([0.9, 0.1, 0.5, 0.3]) });
  assert.equal(q.kind, 'name');
  assert.equal(q.choices.length, 4);
  assert.equal(new Set(q.choices.map((c) => c.sci)).size, 4);
  assert.ok(q.choices.some((c) => c.sci === 'ivy'));
  assert.ok(q.photos.every((p) => p.view === 'leaf'));
});

test('picture question: 4 photos, wrong ones show the same view when they have it', () => {
  const q = buildQuestion(PLANTS.ivy, 'view:leaf', POOL, PLANTS, { rand: () => 0.01, pictureChance: 1 });
  assert.equal(q.kind, 'picture');
  assert.equal(q.choices.length, 4);
  assert.ok(
    q.choices.every((c) => c.photo),
    'every choice has a photo',
  );
  assert.ok(q.choices.every((c) => c.photo?.view === 'leaf'));
  assert.ok(!q.choices.some((c) => c.sci === 'nophoto'));
});

test('falls back to a name question when there are not enough photos to pick from', () => {
  const few = { ivy: PLANTS.ivy, boxelder: PLANTS.boxelder, nophoto: PLANTS.nophoto };
  const q = buildQuestion(PLANTS.ivy, 'view:leaf', Object.keys(few), few, { rand: () => 0.01, pictureChance: 1 });
  assert.equal(q.kind, 'name');
  assert.equal(q.choices.length, 3, 'small decks just get fewer choices');
});

test('clue questions when a plant has no photos', () => {
  const q = buildQuestion(PLANTS.nophoto, 'clue', POOL, PLANTS, { pictureChance: 1 });
  assert.equal(q.kind, 'name');
  assert.equal(q.photos.length, 0);
});

test('matchingPhoto prefers the same view, then a whole-plant shot', () => {
  assert.equal(matchingPhoto(PLANTS.sumac, 'leaf')?.view, 'leaf');
  assert.equal(matchingPhoto(PLANTS.sumac, 'bark')?.view, 'whole');
});

test('look-alike tip shows when you pick the look-alike, from either side', () => {
  assert.equal(lookalikeTip(PLANTS.ivy, 'boxelder', PLANTS), 'Box elder leaves sit in pairs.');
  assert.equal(lookalikeTip(PLANTS.boxelder, 'ivy', PLANTS), 'Box elder leaves sit in pairs.');
  assert.equal(lookalikeTip(PLANTS.ivy, 'grass', PLANTS), null);
});
