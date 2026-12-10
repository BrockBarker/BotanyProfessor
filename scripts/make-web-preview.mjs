#!/usr/bin/env node
// Turns `npx expo export --platform web` output into ONE self-contained HTML file
// (scripts inlined, image assets as data: URIs) that can be opened from anywhere,
// including inside a sandboxed frame such as a Claude artifact page.
//
//   npx expo export --platform web --output-dir dist
//   node scripts/make-web-preview.mjs dist dist-preview/index.html

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';

const [exportDir = 'dist', outFile = 'dist-preview/index.html'] = process.argv.slice(2);
let html = readFileSync(join(exportDir, 'index.html'), 'utf8');

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
};

function inlineAssets(js) {
  return js.replace(/"(\/assets\/[^"]+\.(png|jpe?g|gif|webp|ttf))"/g, (whole, path) => {
    const file = join(exportDir, path);
    if (!existsSync(file)) return whole;
    return `"data:${MIME[extname(file)]};base64,${readFileSync(file).toString('base64')}"`;
  });
}

const scripts = [];
html = html.replace(/<script\s+src="([^"]+)"[^>]*><\/script>/g, (_, src) => {
  const js = inlineAssets(readFileSync(join(exportDir, src.replace(/^\//, '')), 'utf8'));
  // Keep the HTML parser from seeing script or comment tags inside the code.
  scripts.push(js.replace(/<(!--|\/?script)/gi, '\\x3C$1'));
  return '';
});
if (!scripts.length) throw new Error('No scripts found in index.html');

// In a sandboxed frame, changing the address can throw. The app keeps its own
// navigation state, so ignore those errors and start at the home screen.
const shim = `<script>(function(){for(var k of ['pushState','replaceState']){var o=history[k].bind(history);history[k]=function(){try{return o.apply(null,arguments)}catch(e){}}}try{history.replaceState(null,'','/')}catch(e){}})();</script>`;

html = html
  .replace(/^<!doctype html>/i, '<!DOCTYPE html>')
  .replace(/<link rel="icon"[^>]*>/g, '')
  .replace(
    '</title>',
    '</title>\n<meta name="claude:search" content="A phone flash card app for learning local plants, Louisiana pilot. Enter a zip code, then swipe through plant cards: right if you know it, left if not yet. Shows plant descriptions, native or invasive status, safety notes and progress goals.">',
  )
  .replace('<head>', () => `<head>${shim}`)
  // A function replacer, so "$&" and friends inside the code are not treated as patterns.
  .replace('</body>', () => `${scripts.map((s) => `<script>${s}</script>`).join('\n')}</body>`);

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, html);
console.log(`Wrote ${outFile} (${(html.length / 1024 / 1024).toFixed(2)} MB)`);
