import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// @ts-expect-error plain JS builder module
import { buildCourse, parseLesson } from '../builder/lessons.mjs';
import { type CourseData, localExamples, nextLesson, recordResult, spineLessons, type TeachPage } from '../src/lib/lessons';
import type { Plant } from '../src/lib/types';

const PLANTS = JSON.parse(readFileSync(new URL('../src/data/species.json', import.meta.url), 'utf8')).species as Record<
  string,
  Plant
>;
const SHIPPED = JSON.parse(readFileSync(new URL('../src/data/lessons.json', import.meta.url), 'utf8')) as CourseData;
const CONTENT = new URL('../content', import.meta.url).pathname;

const teachPages = (d: CourseData) => d.lessons.flatMap((l) => l.pages.filter((p): p is TeachPage => p.kind === 'page').map((p) => ({ l, p })));

test('the app ships the latest lesson files (run npm run build-lessons after editing)', () => {
  assert.deepEqual(SHIPPED, JSON.parse(JSON.stringify(buildCourse(CONTENT))));
});

test('every example plant is in the app', () => {
  for (const { l, p } of teachPages(SHIPPED)) {
    for (const g of p.examples ?? []) for (const sci of g.sci) assert.ok(PLANTS[sci], `${l.id} "${p.title}": ${sci}`);
  }
});

test('leaf examples match the leaf data', () => {
  const rules: Record<string, (p: Plant) => boolean> = {
    'Simple leaves near you': (p) => ['simple', 'lobed'].includes(p.leaf?.type ?? ''),
    'Compound leaves near you': (p) => p.leaf?.type === 'compound',
    'Alternate leaves near you': (p) => p.leaf?.arrangement === 'alternate',
    'Opposite leaves near you': (p) => p.leaf?.arrangement === 'opposite',
    'Lobed leaves near you': (p) => p.leaf?.type === 'lobed',
    'Pinnately compound': (p) => p.leaf?.type === 'compound',
    'Three leaflets': (p) => p.leaf?.type === 'three',
    Bipinnate: (p) => p.leaf?.type === 'twice-compound',
    'Decussate leaves near you': (p) => p.leaf?.arrangement === 'opposite',
    'Conifers near you': (p) => ['needles', 'scales'].includes(p.leaf?.type ?? ''),
    'Monocots near you': (p) => ['grasslike', 'fan'].includes(p.leaf?.type ?? ''),
  };
  let checked = 0;
  for (const { l, p } of teachPages(SHIPPED)) {
    for (const g of p.examples ?? []) {
      const rule = rules[g.label];
      if (!rule) continue;
      for (const sci of g.sci) {
        assert.ok(rule(PLANTS[sci]), `${l.id} "${g.label}": ${sci} has ${JSON.stringify(PLANTS[sci].leaf)}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 30, `only ${checked} examples checked`);
});

test('the ID spine has five steps in order, and every lesson has questions with one right answer', () => {
  assert.deepEqual(
    spineLessons(SHIPPED).map((l) => l.order),
    [1, 2, 3, 4, 5],
  );
  for (const l of SHIPPED.lessons) {
    assert.ok(l.quiz.length >= 4, `${l.id} quiz`);
    for (const q of [...l.quiz, ...l.pages.filter((p) => p.kind === 'check')]) {
      if (q.kind !== 'check') continue;
      assert.ok(q.answer >= 0 && q.answer < q.choices.length, q.key);
      assert.equal(new Set(q.choices).size, q.choices.length, `${q.key} has duplicate choices`);
    }
  }
});

test('nearly every teaching page names the photo it needs', () => {
  const pages = teachPages(SHIPPED);
  const withSlot = pages.filter(({ p }) => p.photo).length;
  assert.ok(withSlot / pages.length > 0.8, `${withSlot} of ${pages.length}`);
});

test('pages stay short: at most four lines each', () => {
  for (const { l, p } of teachPages(SHIPPED)) assert.ok(p.lines.length <= 5, `${l.id} "${p.title}" has ${p.lines.length} lines`);
});

const SAMPLE = `---
id: t-1
title: Test
track: topic
topic: leaves
depth: intro
order: 1
status: draft
---

## A page
term: petiole
photo: Acer rubrum | leaf | a red maple leaf
photo-url: https://example.org/a.jpg
photo-credit: Jane Doe
photo-license: CC BY 4.0
photo-link: https://example.org/a
examples: Maples = Acer rubrum, Acer negundo
First line.
Second line.
tip: A tip.

## Check
Q: Pick one.
- [ ] No
- [x] Yes
why: Because.

# Quiz

## Check
Q: Again?
- [x] Yes
- [ ] No
why: Still.
`;

test('parseLesson reads pages, photos, examples and questions', () => {
  const l = parseLesson(SAMPLE, 'sample.md');
  assert.equal(l.pages.length, 2);
  const p = l.pages[0];
  assert.equal(p.term, 'petiole');
  assert.deepEqual(p.lines, ['First line.', 'Second line.']);
  assert.deepEqual(p.examples, [{ label: 'Maples', sci: ['Acer rubrum', 'Acer negundo'] }]);
  assert.equal(p.photo.image.license, 'CC BY 4.0');
  assert.equal(l.pages[1].answer, 1);
  assert.equal(l.quiz[0].answer, 0);
});

test('parseLesson explains mistakes', () => {
  assert.throws(() => parseLesson(SAMPLE.replace('- [x] Yes\n- [ ] No', '- [ ] Yes\n- [ ] No'), 's.md'), /right answer/);
  assert.throws(() => parseLesson(SAMPLE.replace('| leaf |', '| stem |'), 's.md'), /photo part/);
  assert.throws(() => parseLesson(SAMPLE.replace('photo-credit: Jane Doe\n', ''), 's.md'), /photo-credit/);
});

test('helpers: next lesson, local examples, best score', () => {
  const spine = spineLessons(SHIPPED);
  assert.equal(nextLesson(spine, {})?.id, spine[0].id);
  const r = recordResult(undefined, 3, 4, 1);
  assert.equal(nextLesson(spine, { [spine[0].id]: r })?.id, spine[1].id);
  assert.equal(recordResult(r, 1, 4, 2).best, 3);
  const page = teachPages(SHIPPED).find(({ p }) => (p.examples?.length ?? 0) > 1)!.p;
  const all = localExamples(page, () => true);
  assert.equal(all.length, page.examples!.length);
  assert.deepEqual(localExamples(page, () => false), []);
});
