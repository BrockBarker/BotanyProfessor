import type { CategoryKey } from './types';

/** Icon and a one-line, plain-language blurb for each "Learn by" category. */
export const CATEGORY_INFO: Record<CategoryKey, { icon: string; blurb: string }> = {
  woody: { icon: '🌳', blurb: 'Trees, shrubs and woody vines: plants whose stems stay woody all year.' },
  herbaceous: {
    icon: '🌼',
    blurb: 'Wildflowers, grasses, ferns and other soft-stemmed plants that die back to the ground.',
  },
  weed: { icon: '🌱', blurb: 'Plants that pop up in lawns, gardens, fields and sidewalk cracks.' },
  invasive: {
    icon: '🚫',
    blurb: 'Plants from somewhere else that spread fast and crowd out native plants. Learn them so you can spot them.',
  },
  native: {
    icon: '🏡',
    blurb: 'Plants that grew here before European settlement. Local birds, bees and butterflies depend on them.',
  },
  edible: {
    icon: '🫐',
    blurb: 'Plants with parts people eat. Never eat a wild plant based on this app. Check with a local expert first.',
  },
  medicinal: {
    icon: '🌿',
    blurb: 'Plants with a history of traditional use. Learn them for knowledge, never to treat yourself.',
  },
};
