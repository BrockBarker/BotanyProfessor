import lessonsJson from '@/data/lessons.json';

import type { CourseData, Lesson, LessonImage } from './lessons';
import type { Photo } from './types';

/** The compiled course (see content/lessons/README.md). */
export const COURSE = lessonsJson as unknown as CourseData;

export function lessonById(id: string): Lesson | undefined {
  return COURSE.lessons.find((l) => l.id === id);
}

/** Adapt a lesson image to the Photo shape the photo components use (credit line, zoom). */
export function lessonPhoto(key: string, image: LessonImage): Photo {
  return { id: key, url: image.url, view: null, credit: image.credit, license: image.license, source: 'Wikimedia Commons', link: image.link };
}
