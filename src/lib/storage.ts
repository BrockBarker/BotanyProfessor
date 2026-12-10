import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Settings, StudyState } from './types';

const KEY = 'botany-professor:v1';

export type Saved = { settings: Settings; study: StudyState };

export const EMPTY: Saved = {
  settings: { zip: null, regionId: null, kidMode: false },
  study: { plants: {}, days: [], achievements: {}, unseen: [] },
};

export async function load(): Promise<Saved> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<Saved>;
    return {
      settings: { ...EMPTY.settings, ...parsed.settings },
      study: { ...EMPTY.study, ...parsed.study },
    };
  } catch {
    return EMPTY;
  }
}

export async function save(data: Saved): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage full or unavailable: progress for this session is kept in memory.
  }
}
