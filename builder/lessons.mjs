/**
 * Reads the course content (content/lessons/*.md, content/glossary.md, content/course.json)
 * and turns it into the JSON the app ships (src/data/lessons.json).
 *
 * The Markdown format is documented in content/lessons/README.md. It is meant for
 * reviewers: plain text, one file per lesson, no code.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PAGE_KEYS = new Set(['term', 'photo', 'photo-url', 'photo-credit', 'photo-license', 'photo-link', 'examples', 'tip', 'warn']);
const PARTS = new Set(['whole', 'leaf', 'bark', 'flower', 'fruit', 'twig', 'bud', 'cone', 'seedling', 'spores', 'other']);

function slug(s) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function fail(file, line, msg) {
  throw new Error(`${file}${line ? `:${line}` : ''}: ${msg}`);
}

function parseFrontMatter(text, file) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) fail(file, 1, 'missing front matter (--- ... ---) at the top');
  const meta = {};
  for (const raw of m[1].split('\n')) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const i = line.indexOf(':');
    if (i < 0) fail(file, 0, `front matter line needs "key: value": ${raw}`);
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: text.slice(m[0].length), bodyStart: m[0].split('\n').length };
}

/** "Label = Sci one, Sci two" or just "Sci one, Sci two". */
function parseExamples(value) {
  const eq = value.indexOf('=');
  const label = eq >= 0 ? value.slice(0, eq).trim() : '';
  const list = (eq >= 0 ? value.slice(eq + 1) : value)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return { label, sci: list };
}

function parseCheck(block, file) {
  let prompt = null;
  let why = null;
  const choices = [];
  let answer = -1;
  for (const { text, line } of block.lines) {
    const opt = text.match(/^- \[( |x|X)\] (.+)$/);
    if (opt) {
      if (opt[1].toLowerCase() === 'x') {
        if (answer >= 0) fail(file, line, 'a question can have only one right answer ([x])');
        answer = choices.length;
      }
      choices.push(opt[2].trim());
    } else if (/^Q:/i.test(text)) prompt = text.slice(2).trim();
    else if (/^why:/i.test(text)) why = text.slice(4).trim();
    else fail(file, line, `unexpected line in a question: ${text}`);
  }
  if (!prompt) fail(file, block.line, 'question is missing its "Q:" line');
  if (choices.length < 2) fail(file, block.line, 'question needs at least two "- [ ]" choices');
  if (answer < 0) fail(file, block.line, 'question needs one right answer marked "- [x]"');
  if (!why) fail(file, block.line, 'question is missing its "why:" line');
  return { kind: 'check', prompt, choices, answer, why };
}

function parsePage(block, file) {
  const page = { kind: 'page', title: block.title, lines: [] };
  const photo = {};
  for (const { text, line } of block.lines) {
    const m = text.match(/^([a-z-]+):\s*(.*)$/);
    if (m && PAGE_KEYS.has(m[1])) {
      const [, key, value] = m;
      if (key === 'term') page.term = value;
      else if (key === 'tip') page.tip = value;
      else if (key === 'warn') page.warn = value;
      else if (key === 'examples') (page.examples ??= []).push(parseExamples(value));
      else if (key === 'photo') {
        const [sci, part, show] = value.split('|').map((s) => s.trim());
        if (!sci || !part || !show) fail(file, line, 'photo needs "Scientific name | part | what it must show"');
        if (!PARTS.has(part)) fail(file, line, `photo part must be one of: ${[...PARTS].join(', ')}`);
        Object.assign(photo, { sci, part, show });
      } else photo[key.slice('photo-'.length)] = value;
    } else page.lines.push(text);
  }
  if (photo.sci) {
    page.photo = { sci: photo.sci, part: photo.part, show: photo.show };
    if (photo.url) {
      if (!photo.credit || !photo.license || !photo.link) {
        fail(file, block.line, 'a photo-url also needs photo-credit, photo-license and photo-link');
      }
      page.photo.image = { url: photo.url, credit: photo.credit, license: photo.license, link: photo.link };
    }
  } else if (photo.url) fail(file, block.line, 'photo-url needs a "photo:" line first');
  if (!page.lines.length) fail(file, block.line, `page "${block.title}" has no text`);
  return page;
}

/** Parse one lesson file. Pure, so tests can call it on strings. */
export function parseLesson(text, file = 'lesson.md') {
  const { meta, body, bodyStart } = parseFrontMatter(text.replace(/\r\n/g, '\n'), file);
  for (const k of ['id', 'title', 'track', 'depth', 'order', 'status']) {
    if (!meta[k]) fail(file, 0, `front matter is missing "${k}"`);
  }
  if (!['spine', 'topic'].includes(meta.track)) fail(file, 0, 'track must be spine or topic');
  if (meta.track === 'topic' && !meta.topic) fail(file, 0, 'topic lessons need "topic:"');
  if (!['intro', 'deep'].includes(meta.depth)) fail(file, 0, 'depth must be intro or deep');
  if (!['draft', 'approved'].includes(meta.status)) fail(file, 0, 'status must be draft or approved');

  // Split the body into blocks: "## Title" starts a page, "## Check" a question, "# Quiz" the end quiz.
  const blocks = [];
  let inQuiz = false;
  let current = null;
  body.split('\n').forEach((raw, i) => {
    const line = bodyStart + i;
    const text = raw.trim();
    if (!text || text.startsWith('<!--')) return;
    if (/^# Quiz$/i.test(text)) {
      inQuiz = true;
      current = null;
      return;
    }
    const h = text.match(/^## (.+)$/);
    if (h) {
      current = { title: h[1].trim(), quiz: inQuiz, line, lines: [] };
      blocks.push(current);
      return;
    }
    if (text.startsWith('#')) fail(file, line, `unknown heading: ${text}`);
    if (!current) fail(file, line, 'text before the first "## " heading');
    current.lines.push({ text, line });
  });

  const pages = [];
  const quiz = [];
  for (const b of blocks) {
    const isCheck = /^check$/i.test(b.title);
    if (b.quiz && !isCheck) fail(file, b.line, 'only "## Check" questions can go under "# Quiz"');
    const item = isCheck ? parseCheck(b, file) : parsePage(b, file);
    (b.quiz ? quiz : pages).push(item);
  }
  pages.forEach((p, i) => (p.key = `${meta.id}-p${i + 1}-${slug(p.kind === 'page' ? p.title : 'check')}`));
  quiz.forEach((q, i) => (q.key = `${meta.id}-q${i + 1}`));
  if (!pages.length) fail(file, 0, 'lesson has no pages');
  if (!quiz.length) fail(file, 0, 'lesson has no "# Quiz" questions');

  return {
    id: meta.id,
    title: meta.title,
    subtitle: meta.subtitle ?? '',
    track: meta.track,
    topic: meta.topic ?? null,
    depth: meta.depth,
    order: Number(meta.order),
    minutes: Math.max(2, Math.round((pages.length + quiz.length) / 3)),
    status: meta.status,
    reviewer: meta.reviewer || null,
    pages,
    quiz,
  };
}

/** Parse the glossary table: | Term | Say it | Meaning | Word root | Tier | */
export function parseGlossary(text, file = 'glossary.md') {
  const rows = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|'));
  const terms = [];
  rows.slice(2).forEach((row, i) => {
    const cells = row
      .slice(1, -1)
      .split('|')
      .map((c) => c.trim());
    if (cells.length !== 5) fail(file, 0, `row ${i + 1} needs 5 cells: ${row}`);
    const [term, say, meaning, root, tier] = cells;
    if (!term || !meaning) fail(file, 0, `row ${i + 1} needs a term and a meaning`);
    if (!['core', 'advanced'].includes(tier)) fail(file, 0, `row ${i + 1}: tier must be core or advanced`);
    terms.push({ term, say: say || null, meaning, root: root || null, tier });
  });
  return terms;
}

/** Read everything under contentDir and return the app's lessons.json object. */
export function buildCourse(contentDir) {
  const lessonDir = join(contentDir, 'lessons');
  const lessons = readdirSync(lessonDir)
    .filter((f) => f.endsWith('.md') && f !== 'README.md')
    .sort()
    .map((f) => parseLesson(readFileSync(join(lessonDir, f), 'utf8'), `content/lessons/${f}`));
  const glossary = parseGlossary(readFileSync(join(contentDir, 'glossary.md'), 'utf8'), 'content/glossary.md');
  const course = JSON.parse(readFileSync(join(contentDir, 'course.json'), 'utf8'));

  const ids = new Set();
  for (const l of lessons) {
    if (ids.has(l.id)) throw new Error(`two lessons share the id "${l.id}"`);
    ids.add(l.id);
  }
  const known = new Map(glossary.map((t) => [t.term.toLowerCase(), t]));
  for (const l of lessons) {
    for (const p of l.pages) {
      if (p.kind === 'page' && p.term && !known.has(p.term.toLowerCase())) {
        throw new Error(`${l.id}: term "${p.term}" is not in content/glossary.md`);
      }
    }
  }
  for (const t of course.topics) {
    if (!lessons.some((l) => l.topic === t.id)) throw new Error(`course.json lists topic "${t.id}" with no lessons`);
  }

  lessons.sort((a, b) => (a.track === b.track ? (a.topic ?? '').localeCompare(b.topic ?? '') || a.order - b.order : a.track === 'spine' ? -1 : 1));
  return { course, lessons, glossary };
}
