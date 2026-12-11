// Multiple-choice questions. Pure functions, no React, so they can be unit tested.
//
// Two kinds of question:
// - "name": one photo (or the written clue when there are no photos) and 4 names.
// - "picture": one name and 4 photos to pick from.
// Wrong answers are chosen to be tempting: the plant's own look-alikes first, then
// plants from the same family or group, then other trees for a tree, herbs for an herb.

import { photosForKey, shuffle } from './srs';
import type { Photo, Plant, View } from './types';

export type Choice = { sci: string; photo?: Photo };

export type Question = {
  kind: 'name' | 'picture';
  sci: string;
  /** The quiz key being tested (a view, a photo or the clue). Graded against this. */
  key: string;
  /** For "name" questions: the photos to show. */
  photos: Photo[];
  choices: Choice[];
};

const VIEW_PREFERENCE: (View | null)[] = ['whole', 'leaf', 'flower', 'fruit', null, 'bark'];

/** How tempting `other` is as a wrong answer for `plant`. */
export function similarity(plant: Plant, other: Plant): number {
  let score = 0;
  const looks = plant.lookalikes.map((l) => l.sci.toLowerCase());
  const looksBack = other.lookalikes.map((l) => l.sci.toLowerCase());
  if (looks.includes(other.sci.toLowerCase()) || looksBack.includes(plant.sci.toLowerCase())) score += 6;
  if (plant.family && plant.family === other.family) score += 3;
  if (plant.group && plant.group === other.group) score += 2;
  if (plant.woody !== null && plant.woody === other.woody) score += 1;
  return score;
}

/** Up to `n` wrong answers from `pool`, most tempting first with a little randomness. */
export function pickDistractors(
  plant: Plant,
  pool: string[],
  plants: Record<string, Plant>,
  n: number,
  opts: { met?: Set<string>; rand?: () => number; needPhoto?: boolean } = {},
): string[] {
  const rand = opts.rand ?? Math.random;
  const name = plant.common.toLowerCase();
  const scored = [...new Set(pool)]
    .filter((sci) => sci !== plant.sci && plants[sci] && plants[sci].common.toLowerCase() !== name)
    .filter((sci) => !opts.needPhoto || plants[sci].photos.length > 0)
    .map((sci) => {
      const other = plants[sci];
      // Plants you have already met make fairer wrong answers than names you have never seen.
      const familiar = opts.met?.has(sci) ? 1.5 : 0;
      return { sci, score: similarity(plant, other) + familiar + rand() * 2 };
    })
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, n).map((s) => s.sci);
}

/** A photo of `other` that matches the view being asked about, so leaves are compared with leaves. */
export function matchingPhoto(other: Plant, view: View | null): Photo | undefined {
  if (view) {
    const same = other.photos.find((p) => p.view === view);
    if (same) return same;
  }
  return [...other.photos].sort((a, b) => VIEW_PREFERENCE.indexOf(a.view) - VIEW_PREFERENCE.indexOf(b.view))[0];
}

/**
 * Build one question about `plant`, testing `key`. About one question in four is a
 * "picture" question when there are enough photos for it.
 */
export function buildQuestion(
  plant: Plant,
  key: string,
  pool: string[],
  plants: Record<string, Plant>,
  opts: { met?: Set<string>; rand?: () => number; pictureChance?: number; choices?: number } = {},
): Question {
  const rand = opts.rand ?? Math.random;
  const wrongCount = (opts.choices ?? 4) - 1;
  const keyPhotos = photosForKey(plant, key);

  if (keyPhotos.length && rand() < (opts.pictureChance ?? 0.25)) {
    const wrong = pickDistractors(plant, pool, plants, wrongCount, { ...opts, rand, needPhoto: true });
    if (wrong.length === wrongCount) {
      const target = keyPhotos[Math.floor(rand() * keyPhotos.length)] ?? keyPhotos[0];
      const choices: Choice[] = [
        { sci: plant.sci, photo: target },
        ...wrong.map((sci) => ({ sci, photo: matchingPhoto(plants[sci], target.view) })),
      ];
      return { kind: 'picture', sci: plant.sci, key, photos: [], choices: shuffle(choices, rand) };
    }
  }

  const wrong = pickDistractors(plant, pool, plants, wrongCount, { ...opts, rand });
  const choices: Choice[] = shuffle([plant.sci, ...wrong], rand).map((sci) => ({ sci }));
  return { kind: 'name', sci: plant.sci, key, photos: keyPhotos.slice(0, 2), choices };
}

/** If the wrong pick was a known look-alike, the tip that tells them apart. */
export function lookalikeTip(plant: Plant, pickedSci: string, plants: Record<string, Plant>): string | null {
  const picked = plants[pickedSci];
  const direct = plant.lookalikes.find((l) => l.sci.toLowerCase() === pickedSci.toLowerCase());
  if (direct) return direct.tell;
  const back = picked?.lookalikes.find((l) => l.sci.toLowerCase() === plant.sci.toLowerCase());
  return back?.tell ?? null;
}
