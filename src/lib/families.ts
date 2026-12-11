// Grouping local plants by family or category. Pure functions, no React, so they can be unit tested.

import { isKnown, planSession, type PlanOptions, type Round, type SessionPlan, shuffle } from './srs';
import type { CategoryKey, Plant, PlantProgress } from './types';

export type FamilyGroup = { sci: string; common: string; members: string[] };

/** "Pea family (Fabaceae)" -> { sci: "Fabaceae", common: "Pea family" }; a bare "Fabaceae" works too. */
export function parseFamily(text: string | null | undefined): { sci: string; common: string } | null {
  const m = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(text ?? '');
  if (m) return { sci: m[2].trim(), common: m[1].trim() };
  const sci = (text ?? '').trim();
  return sci ? { sci, common: '' } : null;
}

export function familyName(f: { sci: string; common: string }): string {
  return f.common || f.sci;
}

/** Local families, biggest first. Members keep deck order (common and easy first). */
export function familiesInDeck(deck: string[], plants: Record<string, Plant>): FamilyGroup[] {
  const groups = new Map<string, FamilyGroup>();
  for (const sci of deck) {
    const plant = plants[sci];
    const f = plant && parseFamily(plant.family);
    if (!f) continue;
    const g = groups.get(f.sci) ?? { sci: f.sci, common: f.common, members: [] };
    g.members.push(sci);
    groups.set(f.sci, g);
  }
  return [...groups.values()].sort((a, b) => b.members.length - a.members.length || familyName(a).localeCompare(familyName(b)));
}

export function familyProgress(g: FamilyGroup, plants: Record<string, Plant>, progress: Record<string, PlantProgress>) {
  const met = g.members.filter((sci) => progress[sci]).length;
  const known = g.members.filter((sci) => isKnown(progress[sci], plants[sci])).length;
  return { total: g.members.length, met, known };
}

export type GroupPlan = SessionPlan & { practice: boolean };

/** Local plants in a category (edibles, natives, trees...), in deck order. */
export function categoryMembers(deck: string[], plants: Record<string, Plant>, cat: CategoryKey): string[] {
  return deck.filter((sci) => plants[sci]?.categories[cat]);
}

/**
 * A study session for one group of plants: a family, or a category like edibles. Same
 * teach-then-quiz rounds as the daily session, limited to the group. Choosing a group
 * is a deliberate pick, so the cap on plants still being learned does not apply here.
 * When nothing is new or due, it offers a practice quiz on every member already met.
 */
export function planGroupSession(
  members: string[],
  plants: Record<string, Plant>,
  progress: Record<string, PlantProgress>,
  now: number,
  opts: PlanOptions = {},
): GroupPlan {
  const plan = planSession(members, plants, progress, now, { ...opts, maxLearning: Infinity });
  if (plan.rounds.length) return { ...plan, practice: false };

  const met = shuffle(
    members.filter((sci) => plants[sci] && progress[sci]),
    opts.rand,
  );
  const size = Math.max(1, opts.reviewsPerRound ?? 6);
  const rounds: Round[] = [];
  for (let i = 0; i < met.length; i += size) rounds.push({ teach: [], quiz: met.slice(i, i + size), refresh: [] });
  return {
    rounds,
    queue: met.map((sci) => ({ sci, mode: 'quiz' as const })),
    dueCount: 0,
    newCount: 0,
    practice: rounds.length > 0,
  };
}

export type DailyPlan = GroupPlan & { extra: boolean };

/**
 * Today's session. Normally the paced plan (due reviews, plus new plants while few
 * are still being learned). When that is empty the person is never left with nothing
 * to do: it keeps going with more new plants past the daily pace, or, once every local
 * plant has been met, a practice quiz.
 */
export function planDaily(
  deck: string[],
  plants: Record<string, Plant>,
  progress: Record<string, PlantProgress>,
  now: number,
  opts: PlanOptions = {},
): DailyPlan {
  const paced = planSession(deck, plants, progress, now, opts);
  if (paced.rounds.length) return { ...paced, practice: false, extra: false };
  return { ...planGroupSession(deck, plants, progress, now, opts), extra: true };
}
