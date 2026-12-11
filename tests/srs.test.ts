import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  carryMissed,
  chooseQuizKey,
  dayOf,
  grade,
  introduce,
  isKnown,
  planSession,
  quizKeys,
  requiredSteps,
  startOfDayPlus,
} from '../src/lib/srs';
import type { Photo, Plant, PlantProgress, View } from '../src/lib/types';

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date(2026, 0, 5, 10, 0, 0).getTime(); // 10 AM local

function photo(id: string, view: View | null): Photo {
  return { id, url: `https://x/${id}/{size}.jpg`, view, credit: 'c', license: 'CC BY', source: 'test', link: '' };
}

function plant(sci: string, views: (View | null)[]): Plant {
  return {
    id: sci,
    sci,
    common: sci,
    otherNames: [],
    family: '',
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
    photos: views.map((v, i) => photo(`${sci}-${i}`, v)),
    cValue: null,
    cNote: 'not-rated',
    categories: { woody: true, herbaceous: false, weed: false, invasive: false, native: true, edible: false, medicinal: false },
  };
}

test('quiz keys: labeled views, unlabeled photos, or the written clue', () => {
  assert.deepEqual(quizKeys(plant('a', ['whole', 'leaf', 'leaf'])), ['view:whole', 'view:leaf']);
  assert.deepEqual(quizKeys(plant('b', ['flower', null])), ['view:flower', 'photo:b-1']);
  assert.deepEqual(quizKeys(plant('c', [])), ['clue']);
});

test('required views: 3 when there are 3+ labeled views, never fewer than 2', () => {
  assert.equal(requiredSteps(plant('a', ['whole', 'leaf', 'bark', 'fruit'])), 3);
  assert.equal(requiredSteps(plant('a', ['whole', 'leaf'])), 2);
  assert.equal(requiredSteps(plant('a', [null])), 2);
  assert.equal(requiredSteps(plant('a', [])), 2);
});

test('only one new view counts per day, so knowing takes several days', () => {
  const pl = plant('oak', ['whole', 'leaf', 'bark']);
  let p = introduce('oak', T0);
  p = grade(pl, p, 'view:whole', true, T0);
  p = grade(pl, p, 'view:leaf', true, T0 + 60_000); // same day: no new step
  assert.equal(p.earned.length, 1);
  p = grade(pl, p, 'view:leaf', true, T0 + DAY);
  assert.equal(p.earned.length, 2);
  assert.equal(isKnown(p, pl), false);
  p = grade(pl, p, 'view:bark', true, T0 + 3 * DAY);
  assert.equal(isKnown(p, pl), true);
});

test('a wrong answer on a view takes that view away and brings the plant back tomorrow', () => {
  const pl = plant('oak', ['whole', 'leaf']);
  let p = introduce('oak', T0);
  p = grade(pl, p, 'view:whole', true, T0);
  p = grade(pl, p, 'view:leaf', true, T0 + DAY);
  assert.equal(isKnown(p, pl), true);
  p = grade(pl, p, 'view:leaf', false, T0 + 2 * DAY);
  assert.equal(isKnown(p, pl), false);
  assert.equal(p.box, 1);
  assert.equal(p.due, startOfDayPlus(T0 + 2 * DAY, 1));
});

test('a plant with a single photo can still be learned over two different days', () => {
  const pl = plant('rare', [null]);
  let p = introduce('rare', T0);
  p = grade(pl, p, 'photo:rare-0', true, T0);
  p = grade(pl, p, 'photo:rare-0', true, T0 + DAY);
  assert.equal(p.earned.length, 2);
  assert.equal(isKnown(p, pl), true);
});

test('right answers push the next review further out', () => {
  const pl = plant('oak', ['whole']);
  let p: PlantProgress = introduce('oak', T0);
  const gaps: number[] = [];
  let now = T0;
  for (let i = 0; i < 5; i++) {
    p = grade(pl, p, 'view:whole', true, now);
    gaps.push(Math.round((p.due - startOfDayPlus(now, 0)) / DAY));
    now = p.due + 9 * 60 * 60 * 1000;
  }
  assert.deepEqual(gaps, [1, 3, 7, 21, 60]);
});

test('chooseQuizKey prefers views not yet earned and avoids repeating the last one', () => {
  const pl = plant('oak', ['whole', 'leaf', 'bark']);
  let p = introduce('oak', T0);
  p = grade(pl, p, 'view:whole', true, T0);
  for (let i = 0; i < 20; i++) {
    const k = chooseQuizKey(pl, p, () => i / 20);
    assert.notEqual(k, 'view:whole');
  }
});

test('planSession: new plants unlock only while few are still being learned', () => {
  const sp = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((s) => [s, plant(s, ['whole'])]));
  const deck = Object.keys(sp);
  const fresh = planSession(deck, sp, {}, T0, { maxNew: 3 });
  assert.equal(fresh.newCount, 3);
  assert.deepEqual(
    fresh.rounds.flatMap((r) => r.teach),
    ['a', 'b', 'c'],
  );

  const progress: Record<string, PlantProgress> = {};
  for (const s of ['a', 'b', 'c', 'd']) progress[s] = { ...introduce(s, T0 - DAY), due: T0 - 1000 };
  const plan = planSession(deck, sp, progress, T0, { maxNew: 3, maxLearning: 5 });
  assert.equal(plan.dueCount, 4);
  assert.equal(plan.newCount, 1); // 4 still learning, cap is 5
  assert.equal(plan.queue.filter((q) => q.mode === 'intro').length, 1);
});

test('planSession: each round teaches a few plants, then quizzes those same plants plus some reviews', () => {
  const names = 'abcdefghijklmnop'.split('');
  const sp = Object.fromEntries(names.map((s) => [s, plant(s, ['whole'])]));
  const progress: Record<string, PlantProgress> = {};
  for (const s of names.slice(10)) progress[s] = { ...introduce(s, T0 - DAY), due: T0 - 1000 }; // 6 due
  const plan = planSession(names, sp, progress, T0, { maxNew: 8, maxLearning: 20, teachSize: 4, reviewsPerRound: 6 });
  assert.equal(plan.rounds.length, 2);
  const seenReviews = new Set<string>();
  for (const r of plan.rounds) {
    assert.equal(r.teach.length, 4);
    for (const t of r.teach) assert.ok(r.quiz.includes(t), `${t} is quizzed in the round that taught it`);
    for (const q of r.quiz) if (!r.teach.includes(q)) seenReviews.add(q);
    assert.notEqual(r.quiz[0], r.teach[r.teach.length - 1], 'quiz does not open with the plant just shown');
  }
  assert.equal(seenReviews.size, 6, 'every due review lands in some quiz');

  // Reviews only: quiz-only rounds of at most 6.
  for (const s of names) progress[s] = { ...introduce(s, T0 - DAY), due: T0 - 1000 };
  const reviewOnly = planSession(names, sp, progress, T0, { reviewsPerRound: 6 });
  assert.ok(reviewOnly.rounds.every((r) => r.teach.length === 0 && r.quiz.length <= 6));
  assert.equal(reviewOnly.rounds.flatMap((r) => r.quiz).length, 16);
});

test('carryMissed: missed plants are taught again next round, or get a round of their own', () => {
  const rounds = [
    { teach: ['a', 'b'], quiz: ['b', 'a', 'x'], refresh: [] },
    { teach: ['c', 'd'], quiz: ['d', 'c', 'y'], refresh: [] },
  ];
  const next = carryMissed(rounds, 0, ['a', 'a']);
  assert.deepEqual(next[1].teach, ['a', 'c', 'd']);
  assert.deepEqual(next[1].refresh, ['a']);
  assert.deepEqual([...next[1].quiz].sort(), ['a', 'c', 'd', 'y']);
  assert.equal(rounds[1].teach.length, 2, 'input is not changed');

  const extra = carryMissed(next, 1, ['d']);
  assert.equal(extra.length, 3);
  assert.deepEqual(extra[2], { teach: ['d'], quiz: ['d'], refresh: ['d'] });
  assert.equal(carryMissed(rounds, 1, []), rounds);
});

test('dayOf uses the local calendar day', () => {
  assert.equal(dayOf(new Date(2026, 11, 31, 23, 59).getTime()), '2026-12-31');
});
