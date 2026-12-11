import type { Photo } from './types';

/** Short credit line, e.g. "© Jane Doe · CC BY". Every photo shown must carry its credit. */
export function creditLine(p: Photo): string {
  const who = p.credit
    .replace(/^\(c\)\s*/i, '')
    .replace(/,?\s*(some|all|no) rights reserved.*$/i, '')
    .trim();
  return p.license === 'Public domain' || p.license === 'CC0' ? `${who || p.source} · ${p.license}` : `© ${who} · ${p.license}`;
}
