// The Learn part of each round: a short slideshow per plant, one photo and one idea per
// slide. Pure functions, no React, so they can be unit tested.

import { familyName, formerFamilyLine, parseFamily } from './families';
import type { FamilyInfo, LeafArrangement, LeafType, Photo, Plant, View } from './types';

export type SlideKind =
  | 'intro'
  | 'leaves'
  | 'bark'
  | 'flowers'
  | 'fruit'
  | 'where'
  | 'family'
  | 'wildlife'
  | 'safety'
  | 'lookalikes'
  | 'fun';

export type Chip = { label: string; explain: string };

export type Slide = {
  kind: SlideKind;
  title: string;
  lines: string[];
  photo?: Photo;
  /** Emoji shown in place of a photo when there is none for this slide. */
  icon: string;
  chips?: Chip[];
  warn?: boolean;
};

export const ARRANGEMENT: Record<LeafArrangement, Chip> = {
  alternate: { label: 'Alternate', explain: 'One leaf at a time, staggered up the stem.' },
  opposite: { label: 'Opposite', explain: 'Leaves in pairs, right across from each other.' },
  whorled: { label: 'Whorled', explain: '3 or more leaves in a ring around the stem.' },
  basal: { label: 'Basal', explain: 'All the leaves come up from the base of the plant.' },
  bundles: { label: 'In bundles', explain: 'Needles grow in small bunches held together at the base.' },
};

export const LEAF_TYPE: Record<LeafType, Chip> = {
  simple: { label: 'Simple', explain: 'One whole leaf, not split into leaflets.' },
  lobed: { label: 'Lobed', explain: 'One leaf with deep bumps or fingers, but not split apart.' },
  compound: { label: 'Compound', explain: 'Split into separate leaflets along one stalk, like a feather.' },
  'twice-compound': { label: 'Twice-compound', explain: 'Split into leaflets, and those are split again. Looks lacy.' },
  three: { label: '3 leaflets', explain: 'Each leaf is made of 3 leaflets.' },
  palmate: { label: 'Palmate', explain: 'Leaflets fan out from one point, like fingers on a hand.' },
  'finely-cut': { label: 'Finely cut', explain: 'Cut into thin, lacy or thread-like pieces.' },
  needles: { label: 'Needles', explain: 'Thin, narrow needles instead of flat leaves.' },
  scales: { label: 'Scales', explain: 'Tiny scales pressed flat against the twig.' },
  grasslike: { label: 'Grass-like', explain: 'Long and narrow, like a blade of grass.' },
  fern: { label: 'Fern fronds', explain: 'Fronds cut into many small leaflets, with spores instead of seeds.' },
  fan: { label: 'Fan', explain: 'A big fan split into stiff pointed strips.' },
};

function photoOf(plant: Plant, view: View): Photo | undefined {
  return plant.photos.find((p) => p.view === view);
}

export function buildSlides(plant: Plant, opts: { family?: FamilyInfo; siblings?: string[]; intro?: Photo } = {}): Slide[] {
  const slides: Slide[] = [];
  const d = plant.desc;
  const fam = parseFamily(plant.family);

  const where =
    plant.status === 'invasive'
      ? 'an invasive plant'
      : plant.status === 'native'
        ? 'a native plant'
        : plant.status === 'non-native'
          ? 'a plant brought here from somewhere else'
          : null;
  slides.push({
    kind: 'intro',
    title: `This is ${plant.common}`,
    lines: [plant.spotIt, where ? `It is ${where}.` : ''].filter(Boolean),
    photo: opts.intro ?? plant.photos[0],
    icon: '🌿',
  });

  if (d.leaves || plant.leaf?.arrangement || plant.leaf?.type) {
    const chips: Chip[] = [];
    if (plant.leaf?.type) chips.push({ ...LEAF_TYPE[plant.leaf.type], label: `Leaf: ${LEAF_TYPE[plant.leaf.type].label}` });
    if (plant.leaf?.arrangement) {
      chips.push({ ...ARRANGEMENT[plant.leaf.arrangement], label: `Arrangement: ${ARRANGEMENT[plant.leaf.arrangement].label}` });
    }
    slides.push({
      kind: 'leaves',
      title: 'Leaves',
      lines: d.leaves ? [d.leaves] : [],
      chips,
      photo: photoOf(plant, 'leaf'),
      icon: '🍃',
    });
  }
  if (d.bark) {
    slides.push({
      kind: 'bark',
      title: plant.woody ? 'Bark' : 'Stems',
      lines: [d.bark],
      photo: photoOf(plant, 'bark'),
      icon: '🪵',
    });
  }
  if (d.flowers)
    slides.push({ kind: 'flowers', title: 'Flowers', lines: [d.flowers], photo: photoOf(plant, 'flower'), icon: '🌼' });
  if (d.fruit)
    slides.push({ kind: 'fruit', title: 'Fruit and seeds', lines: [d.fruit], photo: photoOf(plant, 'fruit'), icon: '🫐' });

  const whereLines = [d.habitat && `Where: ${d.habitat}`, d.size && `Size: ${d.size}`, d.season && `When: ${d.season}`].filter(
    Boolean,
  ) as string[];
  if (whereLines.length) slides.push({ kind: 'where', title: 'Where to find it', lines: whereLines, icon: '📍' });

  if (fam) {
    const name = familyName({ sci: fam.sci, common: opts.family?.common ?? fam.common });
    const lines = [
      `${plant.common} is in the ${name}${name.toLowerCase().includes(fam.sci.toLowerCase()) ? '' : ` (${fam.sci})`}.`,
    ];
    const older = formerFamilyLine(plant.sci.split(' ')[0], opts.family?.formerly);
    if (older) lines.push(older);
    if (opts.family?.spotIt) lines.push(`Family trait: ${opts.family.spotIt}`);
    const sib = (opts.siblings ?? []).filter((s) => s !== plant.common).slice(0, 4);
    if (sib.length) lines.push(`Local relatives: ${sib.join(', ')}.`);
    slides.push({ kind: 'family', title: 'Its family', lines, icon: '🌳' });
  }

  if (plant.hosts?.length) {
    const lines = [`${plant.common} is a host plant: caterpillars of these feed on it.`];
    for (const h of plant.hosts.slice(0, 5))
      lines.push(`${h.kind === 'butterfly' ? '🦋' : '🐛'} ${h.common ?? h.sci} (${h.kind})`);
    slides.push({ kind: 'wildlife', title: 'Food for caterpillars', lines, icon: '🐛' });
  }

  const dangerous = plant.lookalikes.filter((l) => l.dangerous);
  const harmless = plant.lookalikes.filter((l) => !l.dangerous);
  if (plant.toxic || dangerous.length) {
    const lines: string[] = [];
    if (plant.toxic) lines.push(plant.toxic.note);
    for (const l of dangerous.slice(0, 2)) lines.push(`Don't mix it up with ${l.name}: ${l.tell}`);
    slides.push({
      kind: 'safety',
      title: plant.toxic
        ? `${plant.common} is ${plant.toxic.level === 'skin-irritant' ? 'a skin irritant' : plant.toxic.level}`
        : 'Watch out for look-alikes',
      lines,
      icon: '⚠️',
      warn: true,
    });
  } else if (harmless.length) {
    const lines = harmless.slice(0, 2).map((l) => `${l.name}: ${l.tell}`);
    slides.push({ kind: 'lookalikes', title: 'Easy to mix up with', lines, icon: '🔍' });
  }

  if (plant.funFact) slides.push({ kind: 'fun', title: 'Fun fact', lines: [plant.funFact], icon: '✨' });
  return slides;
}
