export type View = 'whole' | 'leaf' | 'bark' | 'flower' | 'fruit';

export type Photo = {
  id: string;
  /** URL with a {size} placeholder: square | small | medium | large | original */
  url: string;
  view: View | null;
  credit: string;
  license: string;
  source: string;
  link: string;
  obsLink?: string;
};

export type Status = 'native' | 'non-native' | 'invasive' | 'unknown';

export type CategoryKey = 'woody' | 'herbaceous' | 'weed' | 'invasive' | 'native' | 'edible' | 'medicinal';

export type SafetyText = { summary: string; caution?: string; hazards?: string; reviewed: boolean };

export type Lookalike = { name: string; sci: string; dangerous: boolean; tell: string };

export type LeafArrangement = 'alternate' | 'opposite' | 'whorled' | 'basal' | 'bundles';
export type LeafType =
  | 'simple'
  | 'lobed'
  | 'compound'
  | 'twice-compound'
  | 'three'
  | 'palmate'
  | 'finely-cut'
  | 'needles'
  | 'scales'
  | 'grasslike'
  | 'fern'
  | 'fan';

export type Plant = {
  id: string;
  sci: string;
  common: string;
  otherNames: string[];
  family: string;
  group: string;
  woody: boolean | null;
  weed: boolean;
  status: Status;
  ease: number;
  views: View[];
  spotIt: string;
  desc: Partial<Record<'leaves' | 'bark' | 'flowers' | 'fruit' | 'size' | 'habitat' | 'season', string>>;
  leaf?: { arrangement: LeafArrangement | null; type: LeafType | null };
  funFact: string | null;
  toxic: { level: 'poisonous' | 'deadly' | 'skin-irritant'; note: string } | null;
  edible: SafetyText | null;
  medicinal: SafetyText | null;
  lookalikes: Lookalike[];
  hosts?: CaterpillarHost[];
  curated: boolean;
  inatTaxonId: number | null;
  photos: Photo[];
  cValue: number | null;
  cNote: 'not-native' | 'not-rated' | 'rated';
  cSource?: string;
  categories: Record<CategoryKey, boolean>;
};

/** Plain-language traits for a plant family, keyed by its scientific name. */
export type FormerFamily = { name: string; common: string; genera?: string[] };

export type FamilyInfo = {
  sci: string;
  common: string;
  spotIt: string | null;
  traits: string[];
  funFact: string | null;
  /** Older family names (pre-APG IV) you may meet in older field guides. */
  formerly?: FormerFamily[];
};

/** A butterfly or moth whose caterpillars eat this plant (HOSTS records, seen in Louisiana). */
export type CaterpillarHost = { sci: string; common: string | null; kind: 'butterfly' | 'moth'; count: number };

export type DeckEntry = { sci: string; count: number };
export type Deck = { name: string; species: DeckEntry[] };
export type Region = { id: string; name: string; zip3: string[] };

/** One step toward "reliably known": a correct ID from one view, on one day. */
export type EarnedStep = { key: string; day: string };

export type PlantProgress = {
  sci: string;
  introducedOn: string;
  /** Leitner box, 0 (brand new) to 5 (long-term). */
  box: number;
  /** When it is next due, ms since epoch. */
  due: number;
  lastSeen: number;
  lastKey: string | null;
  earned: EarnedStep[];
  correct: number;
  wrong: number;
};

export type StudyState = {
  plants: Record<string, PlantProgress>;
  /** Local days (YYYY-MM-DD) with at least one answer, for streaks. */
  days: string[];
  /** Achievement id -> ms when earned. */
  achievements: Record<string, number>;
  /** Achievement ids the person has not looked at yet. */
  unseen: string[];
};

export type Settings = {
  zip: string | null;
  regionId: string | null;
  kidMode: boolean;
};
