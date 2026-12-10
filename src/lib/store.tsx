import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { deckSpecies, PLANTS } from './data';
import { allAchievements, computeStats, newlyEarned, streak, type Achievement, type Stats } from './progress';
import { dayOf, grade, introduce } from './srs';
import { EMPTY, load, save, type Saved } from './storage';
import type { Settings, StudyState } from './types';

type Store = {
  loaded: boolean;
  settings: Settings;
  study: StudyState;
  deck: string[];
  stats: Stats;
  streakDays: number;
  achievements: Achievement[];
  /** When the app loaded or last recorded an answer. */
  now: number;
  setRegion: (zip: string, regionId: string) => void;
  setKidMode: (on: boolean) => void;
  meet: (sci: string) => void;
  answer: (sci: string, key: string, correct: boolean) => Achievement[];
  markSeen: () => void;
  resetProgress: () => void;
};

const Ctx = createContext<Store | null>(null);

function withAchievements(study: StudyState, settings: Settings, now: number): { study: StudyState; fresh: Achievement[] } {
  const deck = deckSpecies(settings.regionId);
  const stats = computeStats(deck, PLANTS, study.plants);
  const list = allAchievements(stats, streak(study.days, now), settings.kidMode);
  const fresh = newlyEarned(study, list);
  if (!fresh.length) return { study, fresh };
  const achievements = { ...study.achievements };
  for (const a of fresh) achievements[a.id] = now;
  return { study: { ...study, achievements, unseen: [...study.unseen, ...fresh.map((a) => a.id)] }, fresh };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Saved>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const dataRef = useRef(data);

  useEffect(() => {
    load().then((d) => {
      dataRef.current = d;
      setData(d);
      setNow(Date.now());
      setLoaded(true);
    });
  }, []);

  // Save shortly after each change.
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => save(data), 300);
    return () => clearTimeout(t);
  }, [data, loaded]);

  const update = useCallback((fn: (d: Saved) => Saved) => {
    const next = fn(dataRef.current);
    dataRef.current = next;
    setData(next);
    return next;
  }, []);

  const setRegion = useCallback(
    (zip: string, regionId: string) => {
      update((d) => ({ ...d, settings: { ...d.settings, zip, regionId } }));
    },
    [update],
  );

  const setKidMode = useCallback(
    (on: boolean) => {
      update((d) => ({ ...d, settings: { ...d.settings, kidMode: on } }));
    },
    [update],
  );

  const meet = useCallback(
    (sci: string) => {
      update((d) => {
        if (d.study.plants[sci]) return d;
        return { ...d, study: { ...d.study, plants: { ...d.study.plants, [sci]: introduce(sci, Date.now()) } } };
      });
    },
    [update],
  );

  const answer = useCallback(
    (sci: string, key: string, correct: boolean) => {
      const now = Date.now();
      setNow(now);
      let fresh: Achievement[] = [];
      update((d) => {
        const plant = PLANTS[sci];
        if (!plant) return d;
        const prev = d.study.plants[sci] ?? introduce(sci, now);
        const today = dayOf(now);
        let study: StudyState = {
          ...d.study,
          plants: { ...d.study.plants, [sci]: grade(plant, prev, key, correct, now) },
          days: d.study.days.includes(today) ? d.study.days : [...d.study.days, today].slice(-400),
        };
        const res = withAchievements(study, d.settings, now);
        study = res.study;
        fresh = res.fresh;
        return { ...d, study };
      });
      return fresh;
    },
    [update],
  );

  const markSeen = useCallback(() => {
    update((d) => (d.study.unseen.length ? { ...d, study: { ...d.study, unseen: [] } } : d));
  }, [update]);

  const resetProgress = useCallback(() => {
    update((d) => ({ ...d, study: EMPTY.study }));
  }, [update]);

  const value = useMemo<Store>(() => {
    const deck = deckSpecies(data.settings.regionId);
    const stats = computeStats(deck, PLANTS, data.study.plants);
    const streakDays = streak(data.study.days, now);
    return {
      loaded,
      settings: data.settings,
      study: data.study,
      deck,
      stats,
      streakDays,
      achievements: allAchievements(stats, streakDays, data.settings.kidMode),
      now,
      setRegion,
      setKidMode,
      meet,
      answer,
      markSeen,
      resetProgress,
    };
  }, [data, loaded, now, setRegion, setKidMode, meet, answer, markSeen, resetProgress]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
