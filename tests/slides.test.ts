import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { buildSlides } from '../src/lib/slides';
import type { FamilyInfo, Plant } from '../src/lib/types';

const PLANTS = JSON.parse(readFileSync(new URL('../src/data/species.json', import.meta.url), 'utf8')).species as Record<
  string,
  Plant
>;
const FAMILIES = JSON.parse(readFileSync(new URL('../src/data/families.json', import.meta.url), 'utf8')).families as Record<
  string,
  FamilyInfo
>;

test('sweetgum: intro, leaves with leaf type and arrangement, bark, fruit, where, family', () => {
  const p = PLANTS['Liquidambar styraciflua'];
  const slides = buildSlides(p, { family: FAMILIES.Altingiaceae, siblings: [] });
  assert.equal(slides[0].title, 'This is Sweetgum');
  const leaves = slides.find((s) => s.kind === 'leaves');
  assert.deepEqual(
    leaves?.chips?.map((c) => c.label),
    ['Leaf: Lobed', 'Arrangement: Alternate'],
  );
  for (const kind of ['bark', 'fruit', 'where', 'family'])
    assert.ok(
      slides.some((s) => s.kind === kind),
      kind,
    );
  const fam = slides.find((s) => s.kind === 'family');
  assert.match(fam!.lines[0], /Sweetgum is in the Sweetgum family \(Altingiaceae\)\./);
});

test('family slide adds the family trait and local relatives', () => {
  const p = PLANTS['Albizia julibrissin'];
  const slides = buildSlides(p, { family: FAMILIES.Fabaceae, siblings: ['Eastern redbud', 'Kudzu'] });
  const fam = slides.find((s) => s.kind === 'family')!;
  assert.ok(fam.lines.some((l) => l.startsWith('Family trait: Seeds grow in a pod')));
  assert.ok(fam.lines.some((l) => l === 'Local relatives: Eastern redbud, Kudzu.'));
});

test('poisonous plants and dangerous look-alikes get a warning slide', () => {
  const ivy = buildSlides(PLANTS['Toxicodendron radicans']);
  assert.ok(ivy.some((s) => s.kind === 'safety' && s.warn));
  const hemlock = buildSlides(PLANTS['Cicuta maculata']);
  const warn = hemlock.find((s) => s.kind === 'safety')!;
  assert.match(warn.title, /deadly/);
});

test('every plant gets 4+ slides with no empty text', () => {
  for (const p of Object.values(PLANTS)) {
    const slides = buildSlides(p);
    assert.ok(slides.length >= 4, `${p.sci} has ${slides.length} slides`);
    for (const s of slides) for (const l of s.lines) assert.ok(l.trim().length > 0, `${p.sci} ${s.kind}`);
    assert.equal(new Set(slides.map((s) => s.kind)).size, slides.length, `${p.sci}: slide kinds are unique (used as keys)`);
  }
});

test('family slide mentions older family names for that genus only', () => {
  const maple = buildSlides(PLANTS['Acer rubrum'], { family: FAMILIES.Sapindaceae }).find((s) => s.kind === 'family')!;
  assert.ok(maple.lines.includes('Older guides put it in the maple family (Aceraceae).'), maple.lines.join(' | '));
  const pea = buildSlides(PLANTS['Cercis canadensis'], { family: FAMILIES.Fabaceae }).find((s) => s.kind === 'family')!;
  assert.ok(pea.lines.includes('Also called Leguminosae.'));
});

test('wildlife slide only when there are caterpillar host records', () => {
  const plain = PLANTS['Asclepias tuberosa'];
  assert.ok(!buildSlides(plain).some((s) => s.kind === 'wildlife'));
  const withHosts = {
    ...plain,
    hosts: [
      { sci: 'Danaus plexippus', common: 'Monarch', kind: 'butterfly' as const, count: 5000 },
      { sci: 'Euchaetes egle', common: null, kind: 'moth' as const, count: 30 },
    ],
  };
  const slide = buildSlides(withHosts).find((s) => s.kind === 'wildlife')!;
  assert.deepEqual(slide.lines.slice(1), ['🦋 Monarch (butterfly)', '🐛 Euchaetes egle (moth)']);
});
