import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { COURSE, LESSONS, lessonExampleNames, localExamples, recordResult } from '../src/lib/lessons';
import type { Plant } from '../src/lib/types';

const PLANTS = JSON.parse(readFileSync(new URL('../src/data/species.json', import.meta.url), 'utf8')).species as Record<
  string,
  Plant
>;
const ART = readFileSync(new URL('../src/components/LessonArt.tsx', import.meta.url), 'utf8');

test('every lesson example is a plant in the app', () => {
  for (const lesson of Object.values(LESSONS)) {
    for (const sci of lessonExampleNames(lesson)) assert.ok(PLANTS[sci], `${lesson.id}: ${sci} is not in species.json`);
  }
});

test('leaves lesson: example traits match the leaf data', () => {
  const leaves = LESSONS.leaves;
  const group = (slide: string, label: string) =>
    leaves.slides.find((s) => s.key === slide)!.examples!.find((e) => e.label === label)!.sci;
  for (const sci of group('opposite', 'Leaves in pairs')) assert.equal(PLANTS[sci].leaf?.arrangement, 'opposite', sci);
  for (const sci of group('arrangement', 'Alternate leaves near you')) assert.equal(PLANTS[sci].leaf?.arrangement, 'alternate', sci);
  for (const sci of group('compound', 'Compound leaves near you')) assert.equal(PLANTS[sci].leaf?.type, 'compound', sci);
  for (const sci of group('simple', 'Simple leaves near you')) assert.ok(['simple', 'lobed'].includes(PLANTS[sci].leaf?.type ?? ''), sci);
  for (const sci of group('three', 'Leaves in threes')) assert.equal(PLANTS[sci].leaf?.type, 'three', sci);
  for (const sci of group('three', 'Split twice')) assert.equal(PLANTS[sci].leaf?.type, 'twice-compound', sci);
  for (const sci of group('lobes', 'Lobed leaves near you')) assert.equal(PLANTS[sci].leaf?.type, 'lobed', sci);
  for (const sci of group('whorled', 'In rings')) assert.equal(PLANTS[sci].leaf?.arrangement, 'whorled', sci);
  for (const sci of group('whorled', 'Flat rosettes')) assert.equal(PLANTS[sci].leaf?.arrangement, 'basal', sci);
});

test('questions have a valid answer and every drawing exists', () => {
  for (const lesson of Object.values(LESSONS)) {
    const keys = [...lesson.slides.map((s) => s.key), ...lesson.questions.map((q) => q.key)];
    assert.equal(new Set(keys).size, keys.length, 'keys are unique');
    for (const q of lesson.questions) {
      assert.ok(q.answer >= 0 && q.answer < q.choices.length, q.key);
    }
    for (const art of [...lesson.slides.map((s) => s.art), ...lesson.questions.map((q) => q.art)].filter(Boolean)) {
      assert.ok(ART.includes(`  ${art}: (`) || ART.includes(`  '${art}': (`), `drawing ${art}`);
    }
  }
});

test('course lists 12 modules, leaves is ready', () => {
  assert.equal(COURSE.length, 12);
  assert.equal(COURSE.find((c) => c.id === 'leaves')?.ready, true);
});

test('localExamples drops plants not in the deck', () => {
  const slide = LESSONS.leaves.slides.find((s) => s.key === 'whorled')!;
  const out = localExamples(slide, (sci) => sci !== 'Galium aparine');
  assert.deepEqual(out.map((e) => e.label), ['Flat rosettes']);
});

test('recordResult keeps the best score', () => {
  const a = recordResult(undefined, 3, 5, 1);
  const b = recordResult(a, 2, 5, 2);
  assert.equal(b.best, 3);
  assert.equal(b.lastScore, 2);
});
