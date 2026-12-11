/**
 * Short, swipeable lessons on how plants work and how to tell them apart.
 * Pure data and helpers (no React, no "@/" imports) so tests can load it directly.
 */

/** Names of the drawings in components/LessonArt.tsx. */
export type ArtKey =
  | 'leaf-parts'
  | 'simple'
  | 'compound'
  | 'bud-test'
  | 'three'
  | 'alternate'
  | 'opposite'
  | 'whorled'
  | 'shapes'
  | 'lobes'
  | 'edges'
  | 'veins'
  | 'checklist';

export type LessonSlide = {
  /** Stable key, unique within a lesson. */
  key: string;
  art: ArtKey;
  title: string;
  /** Two or three short sentences. Plain words; a new term is explained the first time it appears. */
  lines: string[];
  /** A memory trick, shown in a highlight box. */
  tip?: string;
  /** A safety note, shown in red. */
  warn?: string;
  /** Local plants that show this idea, by scientific name. Tapping one opens its plant page. */
  examples?: { label: string; sci: string[] }[];
};

export type LessonQuestion = {
  key: string;
  art?: ArtKey;
  prompt: string;
  choices: string[];
  /** Index into choices. */
  answer: number;
  /** Shown after answering, right or wrong. */
  explain: string;
};

export type Lesson = {
  id: string;
  number: number;
  title: string;
  icon: string;
  blurb: string;
  slides: LessonSlide[];
  questions: LessonQuestion[];
};

/** A module in the course list. Only some have content yet. */
export type LessonListing = { id: string; number: number; title: string; icon: string; blurb: string; ready: boolean };

const LEAVES: Lesson = {
  id: 'leaves',
  number: 3,
  title: 'Leaves',
  icon: '🍃',
  blurb: 'Simple or compound, how they line up on the stem, shapes, edges and veins.',
  slides: [
    {
      key: 'why',
      art: 'checklist',
      title: 'Leaves are a plant’s name tag',
      lines: [
        'Flowers come and go in a few weeks, but leaves stay out for months. That makes them the easiest clue for naming a plant.',
        'In this lesson you will learn five quick questions to ask any leaf.',
      ],
    },
    {
      key: 'parts',
      art: 'leaf-parts',
      title: 'The parts of a leaf',
      lines: [
        'The flat green part is the blade. It catches sunlight and makes food for the plant.',
        'The little stalk that holds it is the petiole (PET-ee-ole). The big middle vein is the midrib.',
        'Where the stalk meets the twig there is a tiny bud. It is next year’s leaf or branch, waiting.',
      ],
      tip: 'Remember the bud. It is the secret to the next two slides.',
    },
    {
      key: 'simple',
      art: 'simple',
      title: 'Question 1: simple or compound?',
      lines: [
        'A simple leaf has one blade on its stalk. Most leaves you know are simple.',
        'Even a leaf with deep lobes, like a maple, is still simple if it is all one piece.',
      ],
      examples: [{ label: 'Simple leaves near you', sci: ['Cercis canadensis', 'Diospyros virginiana', 'Callicarpa americana', 'Acer rubrum'] }],
    },
    {
      key: 'compound',
      art: 'compound',
      title: 'Compound leaves',
      lines: [
        'A compound leaf is split into many small blades called leaflets, all on one stalk.',
        'A pecan leaf can be a foot and a half long with up to 17 leaflets. It is one leaf, not 17!',
      ],
      examples: [{ label: 'Compound leaves near you', sci: ['Carya illinoinensis', 'Fraxinus pennsylvanica', 'Acer negundo', 'Sambucus canadensis'] }],
    },
    {
      key: 'bud-test',
      art: 'bud-test',
      title: 'The bud test',
      lines: [
        'Not sure if you are holding a leaf or a leaflet? Look where it joins the stem.',
        'A real leaf has a bud at its base. A leaflet never does.',
      ],
      tip: 'Bud at the base = a whole leaf. No bud = a leaflet.',
    },
    {
      key: 'three',
      art: 'three',
      title: 'Leaves in threes, and twice-split leaves',
      lines: [
        'Some compound leaves have exactly three leaflets, like clover. Others split twice, so the leaflets have leaflets, like a feather made of feathers.',
        'Twice-split leaves look soft and lacy, like Mimosa.',
      ],
      warn: '“Leaves of three, let it be.” Poison ivy has three leaflets, and the middle one has a longer stalk. Its oil gives most people an itchy rash.',
      examples: [
        { label: 'Leaves in threes', sci: ['Toxicodendron radicans', 'Trifolium repens', 'Pueraria montana'] },
        { label: 'Split twice', sci: ['Albizia julibrissin', 'Melia azedarach', 'Nandina domestica'] },
      ],
    },
    {
      key: 'arrangement',
      art: 'alternate',
      title: 'Question 2: how do they line up?',
      lines: [
        'Look at how leaves sit along the stem. This is called the arrangement.',
        'Alternate leaves take turns: one here, the next a little higher on the other side, like a zigzag. Most plants do this.',
      ],
      examples: [{ label: 'Alternate leaves near you', sci: ['Carya illinoinensis', 'Liquidambar styraciflua', 'Celtis laevigata', 'Quercus phellos'] }],
    },
    {
      key: 'opposite',
      art: 'opposite',
      title: 'Opposite leaves',
      lines: [
        'Opposite leaves come in pairs, one on each side of the stem at the same spot.',
        'Only a few big trees here do this, so spotting pairs narrows things down fast.',
      ],
      tip: 'Say “MAD”: Maples, Ashes and Dogwoods are the common trees with leaves in pairs.',
      examples: [{ label: 'Leaves in pairs', sci: ['Acer rubrum', 'Fraxinus pennsylvanica', 'Cornus florida', 'Callicarpa americana'] }],
    },
    {
      key: 'whorled',
      art: 'whorled',
      title: 'Rings and rosettes',
      lines: [
        'Whorled leaves grow three or more at the same spot, in a ring around the stem.',
        'Basal leaves all grow from the bottom of the plant. A flat circle of them on the ground is a rosette.',
      ],
      examples: [
        { label: 'In rings', sci: ['Galium aparine'] },
        { label: 'Flat rosettes', sci: ['Taraxacum officinale', 'Salvia lyrata', 'Plantago lanceolata'] },
      ],
    },
    {
      key: 'shapes',
      art: 'shapes',
      title: 'Question 3: what shape is it?',
      lines: [
        'Trace the outline with your finger. Is it an oval, a heart, a long thin lance, or a needle?',
        'Redbud leaves are almost perfect hearts. Willow leaves are long and thin.',
      ],
      examples: [
        { label: 'Heart', sci: ['Cercis canadensis', 'Viola sororia'] },
        { label: 'Long and thin', sci: ['Salix nigra', 'Quercus phellos'] },
        { label: 'Needles', sci: ['Pinus taeda'] },
      ],
    },
    {
      key: 'lobes',
      art: 'lobes',
      title: 'Lobes: fingers on a leaf',
      lines: [
        'Some leaves have big bumps or fingers called lobes.',
        'Sweetgum leaves look like stars. Sassafras can grow ovals, mittens and three-fingered leaves all on the same tree!',
      ],
      examples: [{ label: 'Lobed leaves near you', sci: ['Liquidambar styraciflua', 'Sassafras albidum', 'Acer rubrum', 'Passiflora incarnata'] }],
    },
    {
      key: 'edges',
      art: 'edges',
      title: 'Question 4: what is the edge like?',
      lines: [
        'Run your finger along the edge. Botanists call it the margin.',
        'It can be smooth all the way around, toothed like a saw, or wavy.',
      ],
      examples: [
        { label: 'Smooth edges', sci: ['Cercis canadensis', 'Diospyros virginiana', 'Magnolia virginiana'] },
        { label: 'Toothed edges', sci: ['Ulmus americana', 'Prunus serotina', 'Vitis rotundifolia'] },
      ],
    },
    {
      key: 'veins',
      art: 'veins',
      title: 'Question 5: how do the veins run?',
      lines: [
        'Hold a leaf up to the light. Veins that branch like a net are the most common kind.',
        'Veins that run side by side, like lines on paper, are called parallel. Grasses, irises and palms have them.',
      ],
      examples: [
        { label: 'Net veins', sci: ['Acer rubrum', 'Platanus occidentalis'] },
        { label: 'Parallel veins', sci: ['Arundinaria gigantea', 'Iris fulva', 'Typha latifolia'] },
      ],
    },
    {
      key: 'recap',
      art: 'checklist',
      title: 'Your leaf checklist',
      lines: [
        '1. Simple or compound? (Find the bud.)',
        '2. Alternate, opposite, whorled or basal?',
        '3. What shape? Any lobes?',
        '4. Smooth, toothed or wavy edge?',
        '5. Net veins or parallel veins?',
      ],
      tip: 'Try it on the next leaf you see outside. Then check yourself with five quick questions.',
    },
  ],
  questions: [
    {
      key: 'q-compound',
      art: 'compound',
      prompt: 'This stalk holds 9 small blades. How many leaves is that?',
      choices: ['9 leaves', '1 compound leaf', 'It depends on the season'],
      answer: 1,
      explain: 'All the leaflets share one stalk, and there is one bud at its base, so it is one compound leaf.',
    },
    {
      key: 'q-bud',
      art: 'bud-test',
      prompt: 'Where do you look to tell a leaf from a leaflet?',
      choices: ['The tip of the blade', 'The color underneath', 'Where it joins the stem, for a bud'],
      answer: 2,
      explain: 'A whole leaf has a bud where its stalk meets the twig. Leaflets never do.',
    },
    {
      key: 'q-opposite',
      art: 'opposite',
      prompt: 'Which of these trees has leaves in pairs (opposite)?',
      choices: ['Pecan', 'Red maple', 'Sweetgum', 'Willow oak'],
      answer: 1,
      explain: 'Maples, ashes and dogwoods (“MAD”) have leaves in pairs. Pecan, sweetgum and oaks take turns (alternate).',
    },
    {
      key: 'q-three',
      art: 'three',
      prompt: 'Poison ivy leaves are split into how many leaflets?',
      choices: ['Three', 'Five', 'Lots, like a feather'],
      answer: 0,
      explain: '“Leaves of three, let it be.” Look for a middle leaflet on a longer stalk than the two side ones.',
    },
    {
      key: 'q-veins',
      art: 'veins',
      prompt: 'Grass leaves have veins that run side by side. What is that called?',
      choices: ['Net veins', 'Parallel veins', 'Toothed veins'],
      answer: 1,
      explain: 'Parallel veins run side by side from base to tip, like lines on notebook paper.',
    },
  ],
};

export const LESSONS: Record<string, Lesson> = { [LEAVES.id]: LEAVES };

/** The whole course, in the order a beginner would take it. */
export const COURSE: LessonListing[] = [
  { id: 'names', number: 1, icon: '🏷️', title: 'How plants are named', blurb: 'Scientific names, genus and species, and why common names can fool you.' },
  { id: 'tree-of-life', number: 2, icon: '🌳', title: 'The plant family tree', blurb: 'Mosses, ferns, conifers and flowering plants, and the big families to know first.' },
  { id: 'leaves', number: 3, icon: '🍃', title: 'Leaves', blurb: LEAVES.blurb },
  { id: 'stems', number: 4, icon: '🪵', title: 'Stems, twigs and bark', blurb: 'Buds, leaf scars, thorns and bark, so you can name trees in winter.' },
  { id: 'flower-parts', number: 5, icon: '🌸', title: 'Flower parts', blurb: 'Petals, sepals, stamens and pistils, and what each one does.' },
  { id: 'flower-shapes', number: 6, icon: '🌼', title: 'Flower shapes and clusters', blurb: 'Symmetry, umbels, spikes and composite heads like daisies.' },
  { id: 'fruits', number: 7, icon: '🫐', title: 'Fruits and seeds', blurb: 'Berries, nuts, pods and capsules, and how seeds travel.' },
  { id: 'roots', number: 8, icon: '🥕', title: 'Roots and growth forms', blurb: 'Taproots and bulbs, trees, shrubs, vines and herbs.' },
  { id: 'ecology', number: 9, icon: '🏞️', title: 'Plant ecology', blurb: 'Habitats, native and invasive plants, and what C-values mean.' },
  { id: 'wildlife', number: 10, icon: '🦋', title: 'Plants and wildlife', blurb: 'Pollinators, caterpillar host plants, and food for birds.' },
  { id: 'people', number: 11, icon: '🧺', title: 'People and plants', blurb: 'Food and medicine, poisonous lookalikes, and foraging safely.' },
  { id: 'identify', number: 12, icon: '🔎', title: 'How to identify a plant', blurb: 'A field method: what to look at first, and common mix-ups.' },
].map((l) => ({ ...l, ready: Boolean(LESSONS[l.id]) }));

/** Every scientific name a lesson points to, for checking against the local plant list. */
export function lessonExampleNames(lesson: Lesson): string[] {
  return [...new Set(lesson.slides.flatMap((s) => s.examples?.flatMap((e) => e.sci) ?? []))];
}

/** Keep only the examples that are in the person's local deck, and drop groups left empty. */
export function localExamples(slide: LessonSlide, inDeck: (sci: string) => boolean): { label: string; sci: string[] }[] {
  return (slide.examples ?? []).map((e) => ({ label: e.label, sci: e.sci.filter(inDeck) })).filter((e) => e.sci.length > 0);
}

export type LessonResult = { best: number; total: number; lastScore: number; finishedAt: number };

/** Merge a new quiz score into the saved result, keeping the best. */
export function recordResult(prev: LessonResult | undefined, score: number, total: number, now: number): LessonResult {
  return { best: Math.max(prev?.best ?? 0, score), total, lastScore: score, finishedAt: now };
}

export function scoreMessage(score: number, total: number): string {
  if (score === total) return 'Perfect! You are ready to read leaves like a botanist.';
  if (score >= total - 1) return 'Great job! Just one to brush up on.';
  if (score >= total / 2) return 'Good start. Swipe through the slides once more and try again.';
  return 'Leaves take practice. Go through the slides again, then give it another try.';
}
