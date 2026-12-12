/**
 * Course lessons: types and pure helpers. The content itself is written in
 * content/lessons/*.md and compiled into src/data/lessons.json (npm run build-lessons).
 * No React and no "@/" imports here, so tests can load this file directly.
 */

export type LessonImage = { url: string; credit: string; license: string; link: string };

/** The photo a page needs. `image` is filled in once a licensed photo has been chosen. */
export type PhotoSlot = { sci: string; part: string; show: string; image?: LessonImage };

export type ExampleGroup = { label: string; sci: string[] };

export type TeachPage = {
  kind: 'page';
  key: string;
  title: string;
  term?: string;
  lines: string[];
  tip?: string;
  warn?: string;
  examples?: ExampleGroup[];
  photo?: PhotoSlot;
};

export type CheckPage = { kind: 'check'; key: string; prompt: string; choices: string[]; answer: number; why: string };

export type LessonPage = TeachPage | CheckPage;

export type Lesson = {
  id: string;
  title: string;
  subtitle: string;
  track: 'spine' | 'topic';
  topic: string | null;
  depth: 'intro' | 'deep';
  order: number;
  minutes: number;
  status: 'draft' | 'approved';
  reviewer: string | null;
  pages: LessonPage[];
  quiz: CheckPage[];
};

export type Term = { term: string; say: string | null; meaning: string; root: string | null; tier: 'core' | 'advanced' };

export type TopicInfo = { id: string; title: string; blurb: string };

export type CourseData = {
  course: { spine: { title: string; blurb: string }; topics: TopicInfo[]; comingSoon: string[] };
  lessons: Lesson[];
  glossary: Term[];
};

export type LessonResult = { best: number; total: number; lastScore: number; finishedAt: number };

export function spineLessons(data: CourseData): Lesson[] {
  return data.lessons.filter((l) => l.track === 'spine').sort((a, b) => a.order - b.order);
}

export function topicLessons(data: CourseData, topic: string): Lesson[] {
  return data.lessons.filter((l) => l.track === 'topic' && l.topic === topic).sort((a, b) => a.order - b.order);
}

/** The first lesson in a list that has no saved result, or null when all are done. */
export function nextLesson(lessons: Lesson[], results: Record<string, LessonResult>): Lesson | null {
  return lessons.find((l) => !results[l.id]) ?? null;
}

export function findTerm(glossary: Term[], term: string): Term | undefined {
  const t = term.toLowerCase();
  return glossary.find((g) => g.term.toLowerCase() === t);
}

/** Keep only the examples that are in the person's local plant list, and drop groups left empty. */
export function localExamples(page: TeachPage, inDeck: (sci: string) => boolean): ExampleGroup[] {
  return (page.examples ?? []).map((e) => ({ label: e.label, sci: e.sci.filter(inDeck) })).filter((e) => e.sci.length > 0);
}

/** Merge a new quiz score into the saved result, keeping the best. */
export function recordResult(prev: LessonResult | undefined, score: number, total: number, now: number): LessonResult {
  return { best: Math.max(prev?.best ?? 0, score), total, lastScore: score, finishedAt: now };
}

export function scoreMessage(score: number, total: number): string {
  if (score === total) return 'Perfect score.';
  if (score >= total - 1) return 'Great work. Just one to brush up on.';
  if (score >= total / 2) return 'Good start. A second pass through the pages will lock it in.';
  return 'This one takes practice. Swipe through again, then retry the questions.';
}
