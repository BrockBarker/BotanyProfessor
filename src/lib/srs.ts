// Spaced repetition and the "reliably known" rule. Pure functions, no React, so
// they can be unit tested with plain Node.
//
// Scheduling is a Leitner box system: each right answer moves a plant up a box and
// pushes it further out (same session, 1 day, 3, 7, 21, 60 days). A "not yet"
// drops it to box 1: it comes back later this session and again tomorrow.
//
// "Reliably known" is separate from scheduling. A plant is known once you have
// named it correctly from enough different views (whole plant, leaves, bark,
// flower, fruit), and each view only counts on a different day: at most one new
// step per plant per day. Getting a view wrong takes that view's step away again.

import type { EarnedStep, Plant, PlantProgress, Photo, View } from './types';

export const INTERVAL_DAYS = [0, 1, 3, 7, 21, 60];
export const MAX_BOX = INTERVAL_DAYS.length - 1;
const DAY_MS = 24 * 60 * 60 * 1000;

export const VIEW_LABEL: Record<View, string> = {
  whole: 'Whole plant',
  leaf: 'Leaves',
  bark: 'Bark',
  flower: 'Flower',
  fruit: 'Fruit',
};

/** Local calendar day, YYYY-MM-DD. */
export function dayOf(ms: number): string {
  const d = new Date(ms);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Start of the local day `days` days after the day containing `ms`. */
export function startOfDayPlus(ms: number, days: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

export function labeledViews(plant: Plant): View[] {
  const seen = new Set<View>();
  for (const p of plant.photos) if (p.view) seen.add(p.view);
  return [...seen];
}

/**
 * The different things a quiz can show for a plant. A labeled view ("leaf") is one
 * key; each unlabeled photo is its own key; with no photos at all the quiz uses the
 * written clue.
 */
export function quizKeys(plant: Plant): string[] {
  const keys: string[] = labeledViews(plant).map((v) => `view:${v}`);
  for (const p of plant.photos) if (!p.view) keys.push(`photo:${p.id}`);
  return keys.length ? keys : ['clue'];
}

/** How many separate correct views (on separate days) make a plant "known". */
export function requiredSteps(plant: Plant): number {
  return Math.min(3, Math.max(2, labeledViews(plant).length));
}

export function isKnown(p: PlantProgress | undefined, plant: Plant): boolean {
  return !!p && p.earned.length >= requiredSteps(plant);
}

export function photosForKey(plant: Plant, key: string): Photo[] {
  if (key.startsWith('view:')) {
    const v = key.slice(5);
    return plant.photos.filter((p) => p.view === v);
  }
  if (key.startsWith('photo:')) {
    const id = key.slice(6);
    return plant.photos.filter((p) => p.id === id);
  }
  return [];
}

/** Best photos to introduce a plant: whole plant first, then a flower or fruit. */
export function introPhotos(plant: Plant): Photo[] {
  const order: (View | null)[] = ['whole', 'flower', 'fruit', 'leaf', null, 'bark'];
  const sorted = [...plant.photos].sort((a, b) => order.indexOf(a.view) - order.indexOf(b.view));
  const first = sorted[0];
  const second = sorted.find((p) => p !== first && p.view !== first?.view) ?? sorted[1];
  return [first, second].filter(Boolean) as Photo[];
}

function earnedKeys(p: PlantProgress): Set<string> {
  return new Set(p.earned.map((e) => e.key));
}

/**
 * Pick what to show next: a view the person has not mastered yet, avoiding a repeat
 * of the last thing shown. `rand` is injectable for tests.
 */
export function chooseQuizKey(plant: Plant, p: PlantProgress | undefined, rand: () => number = Math.random): string {
  const keys = quizKeys(plant);
  const done = p ? earnedKeys(p) : new Set<string>();
  const notDone = keys.filter((k) => !done.has(k));
  let pool = notDone.length ? notDone : keys;
  if (pool.length > 1 && p?.lastKey) pool = pool.filter((k) => k !== p.lastKey);
  // Labeled views first: they teach the most.
  const views = pool.filter((k) => k.startsWith('view:'));
  if (views.length) pool = views;
  return pool[Math.floor(rand() * pool.length)] ?? keys[0];
}

export function introduce(sci: string, now: number): PlantProgress {
  return { sci, introducedOn: dayOf(now), box: 0, due: now, lastSeen: now, lastKey: null, earned: [], correct: 0, wrong: 0 };
}

/** Record one answer. Returns a new progress object. */
export function grade(plant: Plant, prev: PlantProgress, key: string, correct: boolean, now: number): PlantProgress {
  const today = dayOf(now);
  const p: PlantProgress = { ...prev, earned: [...prev.earned], lastSeen: now, lastKey: key };
  if (correct) {
    p.correct += 1;
    p.box = Math.min(MAX_BOX, p.box + 1);
    p.due = startOfDayPlus(now, INTERVAL_DAYS[p.box]);
    const alreadyToday = p.earned.some((e) => e.day === today);
    if (!alreadyToday) {
      const done = earnedKeys(p);
      const allKeysDone = quizKeys(plant).every((k) => done.has(k));
      if (!done.has(key)) p.earned.push({ key, day: today });
      else if (allKeysDone) p.earned.push({ key: `day:${today}`, day: today });
    }
  } else {
    p.wrong += 1;
    p.box = 1;
    p.due = startOfDayPlus(now, 1);
    p.earned = p.earned.filter((e: EarnedStep) => e.key !== key);
  }
  return p;
}

export type QueueItem = { sci: string; mode: 'intro' | 'quiz' };

/**
 * A session is a run of rounds. Each round teaches a few plants (intro cards), then
 * quizzes you on those same plants with a few older ones mixed in. `refresh` lists
 * plants being taught again because you missed them in the last quiz.
 */
export type Round = { teach: string[]; quiz: string[]; refresh: string[] };

export type SessionPlan = { rounds: Round[]; queue: QueueItem[]; dueCount: number; newCount: number };

export type PlanOptions = {
  maxReviews?: number;
  maxNew?: number;
  maxLearning?: number;
  /** New plants taught per round. */
  teachSize?: number;
  /** Most older plants mixed into one quiz round. */
  reviewsPerRound?: number;
  rand?: () => number;
};

export function shuffle<T>(items: T[], rand: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Quiz order: shuffled, and never opening with the plant you saw last. */
export function quizOrder(taught: string[], reviews: string[], rand: () => number = Math.random): string[] {
  const q = shuffle([...taught, ...reviews], rand);
  const last = taught[taught.length - 1];
  if (q.length > 1 && q[0] === last) [q[0], q[1]] = [q[1], q[0]];
  return q;
}

/**
 * Build today's session as teach-then-quiz rounds. Due reviews are spread across the
 * quiz rounds; new plants unlock only while the pile of plants still being learned
 * stays small, so known plants have to pile up before more new ones arrive.
 */
export function planSession(
  deck: string[],
  plants: Record<string, Plant>,
  progress: Record<string, PlantProgress>,
  now: number,
  opts: PlanOptions = {},
): SessionPlan {
  const maxReviews = opts.maxReviews ?? 20;
  const maxNew = opts.maxNew ?? 8;
  const maxLearning = opts.maxLearning ?? 12;
  const teachSize = Math.max(1, opts.teachSize ?? 4);
  const reviewsPerRound = Math.max(1, opts.reviewsPerRound ?? 6);
  const rand = opts.rand ?? Math.random;

  const inDeck = deck.filter((sci) => plants[sci]);
  const due = inDeck
    .filter((sci) => progress[sci] && progress[sci].due <= now)
    .sort((a, b) => progress[a].due - progress[b].due)
    .slice(0, maxReviews);

  const learning = inDeck.filter((sci) => progress[sci] && !isKnown(progress[sci], plants[sci])).length;
  let newSlots = Math.max(0, Math.min(maxNew, maxLearning - learning));
  if (due.length >= 15) newSlots = Math.min(newSlots, 1);
  const fresh = inDeck.filter((sci) => !progress[sci]).slice(0, newSlots);

  const teachChunks: string[][] = [];
  for (let i = 0; i < fresh.length; i += teachSize) teachChunks.push(fresh.slice(i, i + teachSize));
  const roundCount = Math.max(teachChunks.length, Math.ceil(due.length / reviewsPerRound));
  const perRound = roundCount ? Math.ceil(due.length / roundCount) : 0;

  const rounds: Round[] = [];
  for (let r = 0; r < roundCount; r++) {
    const teach = teachChunks[r] ?? [];
    const reviews = due.slice(r * perRound, (r + 1) * perRound);
    rounds.push({ teach, quiz: quizOrder(teach, reviews, rand), refresh: [] });
  }

  const queue: QueueItem[] = rounds.flatMap((r) => [
    ...r.teach.map((sci) => ({ sci, mode: 'intro' as const })),
    ...r.quiz.map((sci) => ({ sci, mode: 'quiz' as const })),
  ]);
  return { rounds, queue, dueCount: due.length, newCount: fresh.length };
}

/**
 * Plants missed in round `index`'s quiz get taught again at the start of the next
 * round and quizzed again in it. If that was the last round, a short extra round is
 * added just for them.
 */
export function carryMissed(rounds: Round[], index: number, missed: string[], rand: () => number = Math.random): Round[] {
  const unique = [...new Set(missed)];
  if (!unique.length) return rounds;
  const next = [...rounds];
  const following = next[index + 1];
  if (following) {
    const teach = [...unique, ...following.teach.filter((s) => !unique.includes(s))];
    const others = following.quiz.filter((s) => !unique.includes(s));
    next[index + 1] = {
      teach,
      quiz: quizOrder(
        teach,
        others.filter((s) => !teach.includes(s)),
        rand,
      ),
      refresh: unique,
    };
  } else {
    next.push({ teach: unique, quiz: quizOrder(unique, [], rand), refresh: unique });
  }
  return next;
}

export function nextDueLabel(p: PlantProgress | undefined, now: number): string {
  if (!p) return 'New';
  const days = Math.round((startOfDayPlus(p.due, 0) - startOfDayPlus(now, 0)) / DAY_MS);
  if (p.due <= now) return 'Due now';
  if (days <= 0) return 'Later today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}
