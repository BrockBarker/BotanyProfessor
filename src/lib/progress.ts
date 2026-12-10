// Levels, percent-known by category, streaks and achievements. Pure functions.
// Achievements are only ever shown inside the app; there are no push notifications.

import { dayOf, isKnown, startOfDayPlus } from './srs';
import type { CategoryKey, Plant, PlantProgress, StudyState } from './types';

export const LEVELS = [
  { level: 1, min: 0, name: 'Seedling' },
  { level: 2, min: 10, name: 'Sprout' },
  { level: 3, min: 25, name: 'Backyard Botanist' },
  { level: 4, min: 50, name: 'Trail Naturalist' },
  { level: 5, min: 100, name: 'Field Botanist' },
  { level: 6, min: 200, name: 'Botany Professor' },
] as const;

export function levelFor(known: number) {
  let current: (typeof LEVELS)[number] = LEVELS[0];
  for (const l of LEVELS) if (known >= l.min) current = l;
  const next = LEVELS.find((l) => l.min > known) ?? null;
  return { ...current, next, toNext: next ? next.min - known : 0 };
}

export const CATEGORY_LABEL: Record<CategoryKey, { label: string; plural: string }> = {
  woody: { label: 'Trees and woody plants', plural: 'trees and woody plants' },
  herbaceous: { label: 'Herbaceous plants', plural: 'herbaceous (non-woody) plants' },
  weed: { label: 'Weeds', plural: 'weeds' },
  invasive: { label: 'Invasives', plural: 'invasive plants' },
  native: { label: 'Natives', plural: 'native plants' },
  edible: { label: 'Edibles', plural: 'edible plants' },
  medicinal: { label: 'Medicinals', plural: 'medicinal plants' },
};

export const CATEGORY_ORDER: CategoryKey[] = ['woody', 'herbaceous', 'weed', 'invasive', 'native', 'edible', 'medicinal'];

export function visibleCategories(kidMode: boolean): CategoryKey[] {
  return kidMode ? CATEGORY_ORDER.filter((c) => c !== 'edible' && c !== 'medicinal') : CATEGORY_ORDER;
}

export type Stats = {
  total: number;
  known: number;
  learning: number;
  percent: number;
  byCategory: Record<CategoryKey, { known: number; total: number; percent: number }>;
  treesKnown: number;
  treesTotal: number;
};

const pct = (a: number, b: number) => (b > 0 ? Math.floor((a / b) * 100) : 0);

export function computeStats(deck: string[], plants: Record<string, Plant>, progress: Record<string, PlantProgress>): Stats {
  const byCategory = Object.fromEntries(
    CATEGORY_ORDER.map((c) => [c, { known: 0, total: 0, percent: 0 }]),
  ) as Stats['byCategory'];
  let known = 0;
  let learning = 0;
  let total = 0;
  let treesKnown = 0;
  let treesTotal = 0;
  for (const sci of deck) {
    const plant = plants[sci];
    if (!plant) continue;
    total++;
    const k = isKnown(progress[sci], plant);
    if (k) known++;
    else if (progress[sci]) learning++;
    if (plant.group === 'tree') {
      treesTotal++;
      if (k) treesKnown++;
    }
    for (const c of CATEGORY_ORDER) {
      if (!plant.categories[c]) continue;
      byCategory[c].total++;
      if (k) byCategory[c].known++;
    }
  }
  for (const c of CATEGORY_ORDER) byCategory[c].percent = pct(byCategory[c].known, byCategory[c].total);
  return { total, known, learning, percent: pct(known, total), byCategory, treesKnown, treesTotal };
}

/** Days in a row with study, counting today or (if not studied yet today) yesterday. */
export function streak(days: string[], now: number): number {
  const set = new Set(days);
  let cursor = now;
  if (!set.has(dayOf(cursor))) cursor = startOfDayPlus(now, -1);
  let n = 0;
  while (set.has(dayOf(cursor))) {
    n++;
    cursor = startOfDayPlus(cursor, -1);
  }
  return n;
}

export type Achievement = {
  id: string;
  title: string;
  message: string;
  /** For locked achievements: how close you are, 0..1. */
  progress: number;
  earned: boolean;
  kidSafe: boolean;
};

/** Every achievement, earned or not, for the current state. */
export function allAchievements(stats: Stats, streakDays: number, kidMode: boolean): Achievement[] {
  const list: Achievement[] = [];
  const add = (id: string, title: string, message: string, have: number, need: number, kidSafe = true) => {
    if (need <= 0) return;
    list.push({ id, title, message, progress: Math.min(1, have / need), earned: have >= need, kidSafe });
  };

  add('first-plant', 'First plant!', 'You can reliably identify your first plant.', stats.known, 1);
  for (const l of LEVELS.slice(1)) {
    add(
      `level-${l.level}`,
      `Level ${l.level}: ${l.name}`,
      `You can identify ${l.min} species. Welcome to Level ${l.level}: ${l.name}.`,
      stats.known,
      l.min,
    );
  }
  for (const p of [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]) {
    add(
      `overall-${p}`,
      `${p}% of your local plants`,
      `Congratulations, you know ${p}% of your local plant species.`,
      stats.percent,
      p,
    );
  }
  const cat = stats.byCategory;
  add(
    'natives-10',
    'First 10 natives',
    'You can identify 10 plants native to Louisiana.',
    cat.native.known,
    Math.min(10, cat.native.total),
  );
  add(
    'invasives-5',
    'Invasive spotter',
    'You can identify 5 invasive plants. Now you can spot them taking over.',
    cat.invasive.known,
    Math.min(5, cat.invasive.total),
  );
  add(
    'edibles-5',
    'Kitchen botanist',
    'You know 5 edible plants and their look-alikes. Still check with an expert before eating anything.',
    cat.edible.known,
    Math.min(5, cat.edible.total),
    false,
  );
  add('all-trees', 'Tree master', 'You have mastered every tree on your local list.', stats.treesKnown, stats.treesTotal);
  for (const c of visibleCategories(kidMode)) {
    const { known, total } = cat[c];
    for (const p of [25, 50, 75, 100]) {
      add(
        `cat-${c}-${p}`,
        `${p}% of ${CATEGORY_LABEL[c].label.toLowerCase()}`,
        `You know ${Math.ceil((total * p) / 100)} of your ${total} local ${CATEGORY_LABEL[c].plural}.`,
        pct(known, total),
        p,
        c !== 'edible' && c !== 'medicinal',
      );
    }
  }
  for (const d of [3, 7, 30]) add(`streak-${d}`, `${d}-day streak`, `You studied ${d} days in a row.`, streakDays, d);

  return kidMode ? list.filter((a) => a.kidSafe) : list;
}

/** Achievements earned now that were not recorded before. */
export function newlyEarned(state: StudyState, achievements: Achievement[]): Achievement[] {
  return achievements.filter((a) => a.earned && !state.achievements[a.id]);
}

export function percentLine(stats: Stats): string {
  return `You know ${stats.percent}% of your local plant species (${stats.known} of ${stats.total}).`;
}
