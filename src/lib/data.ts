import decksJson from '@/data/decks.json';
import familiesJson from '@/data/families.json';
import regionsJson from '@/data/regions.json';
import speciesJson from '@/data/species.json';

import type { Deck, FamilyInfo, Plant, Region } from './types';

export const PLANTS = (speciesJson as unknown as { species: Record<string, Plant> }).species;
export const DATA_MODE = (speciesJson as unknown as { mode: 'online' | 'offline' }).mode;
export const DATA_BUILT_AT = (speciesJson as unknown as { builtAt: string }).builtAt;
export const DECKS = (decksJson as unknown as { decks: Record<string, Deck> }).decks;
export const FAMILIES = (familiesJson as unknown as { families: Record<string, FamilyInfo> }).families;
export const REGIONS = (regionsJson as unknown as { regions: Region[] }).regions;

export type ZipResult = { ok: true; region: Region } | { ok: false; message: string };

export function regionForZip(zip: string): ZipResult {
  const clean = zip.trim();
  if (!/^\d{5}$/.test(clean)) return { ok: false, message: 'Enter a 5-digit zip code.' };
  const region = REGIONS.find((r) => r.zip3.includes(clean.slice(0, 3)));
  if (!region || !DECKS[region.id]) {
    return { ok: false, message: 'This first version covers Louisiana zip codes only (700 to 714). More states are coming.' };
  }
  return { ok: true, region };
}

export function deckSpecies(regionId: string | null): string[] {
  if (!regionId || !DECKS[regionId]) return [];
  return DECKS[regionId].species.map((e) => e.sci).filter((sci) => PLANTS[sci]);
}

export function sightings(regionId: string | null, sci: string): number {
  if (!regionId) return 0;
  return DECKS[regionId]?.species.find((e) => e.sci === sci)?.count ?? 0;
}

export function plantById(id: string): Plant | undefined {
  return Object.values(PLANTS).find((p) => p.id === id);
}

export function photoUrl(url: string, size: 'square' | 'small' | 'medium' | 'large' | 'original' = 'large'): string {
  return url.replace('{size}', size);
}
