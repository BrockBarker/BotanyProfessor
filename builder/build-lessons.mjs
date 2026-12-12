/**
 * npm run build-lessons
 * Compiles content/lessons/*.md, content/glossary.md and content/course.json into
 * src/data/lessons.json. Run it after editing any lesson file.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { buildCourse } from './lessons.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = buildCourse(`${root}content`);
writeFileSync(`${root}src/data/lessons.json`, `${JSON.stringify(out, null, 1)}\n`);
const pages = out.lessons.reduce((n, l) => n + l.pages.length, 0);
console.log(`Wrote src/data/lessons.json: ${out.lessons.length} lessons, ${pages} pages, ${out.glossary.length} glossary terms.`);
