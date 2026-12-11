import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { recordResult, type LessonResult } from './lessons';

const KEY = 'botany-professor:lessons:v1';

type Results = Record<string, LessonResult>;

async function read(): Promise<Results> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Results) : {};
  } catch {
    return {};
  }
}

/** Quiz results for each lesson, kept on the phone. */
export function useLessonResults() {
  const [results, setResults] = useState<Results>({});
  // Re-read whenever the screen comes back into view, so a new score shows.
  useFocusEffect(
    useCallback(() => {
      read().then(setResults);
    }, []),
  );
  const save = useCallback(async (id: string, score: number, total: number) => {
    const current = await read();
    const next = { ...current, [id]: recordResult(current[id], score, total, Date.now()) };
    setResults(next);
    try {
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable: the result is kept for this session only.
    }
  }, []);
  return { results, save };
}
