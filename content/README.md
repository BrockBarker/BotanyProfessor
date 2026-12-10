# Plant content

Hand-written, plain-language text for each plant card. The deck builder joins this
with sighting counts and photos to make the decks the app ships with.

**Everything here is a draft until a botanist has reviewed it.** Edible and medicinal
text especially: each of those sections carries `"reviewed": false` until an expert
signs off, and the app shows a "not yet expert-reviewed" note while it is false.

## Files

- `species/*.json` – one array of plant entries per group (trees, shrubs and vines,
  wildflowers and weeds, water plants, grasses and ferns).
- `regions.json` – the Louisiana pilot regions: which zip codes map to which deck and
  the point the builder searches around.
- `invasive-louisiana.json` – species we mark as invasive, with the reason.
- `fqa/` – optional coefficient-of-conservatism (C-value) lists in CSV form. See
  `fqa/README.md`. Nothing is bundled until reuse permission is confirmed.
- `photo-tags.json` – manual photo choices and view labels (whole plant, leaf, bark,
  flower, fruit) that override what the builder picks automatically.

## Entry format

```jsonc
{
  "sci": "Quercus virginiana",          // scientific name (matches iNaturalist)
  "common": "Southern live oak",
  "otherNames": ["Live oak"],
  "family": "Beech family (Fagaceae)",
  "group": "tree",                      // tree | shrub | vine | wildflower | grass | fern | water | epiphyte
  "woody": true,                        // trees, shrubs and woody vines
  "weed": false,                        // common lawn/garden/roadside weed
  "status": "native",                   // native | non-native | invasive (in Louisiana)
  "ease": 1,                            // 1 = very easy to recognize ... 5 = tricky
  "views": ["whole", "leaf", "bark", "fruit"],  // views worth learning for this plant
  "spotIt": "One line: the single best clue.",
  "desc": { "leaves": "", "bark": "", "flowers": "", "fruit": "", "size": "", "habitat": "", "season": "" },
  "funFact": "",
  "toxic": { "level": "poisonous", "note": "" },   // poisonous | deadly | skin-irritant
  "edible": { "summary": "", "caution": "", "reviewed": false },
  "medicinal": { "summary": "", "hazards": "", "reviewed": false },
  "lookalikes": [ { "name": "", "sci": "", "dangerous": true, "tell": "How to tell them apart" } ]
}
```

Rules for writing:

- Write for a curious 10-year-old and their grandparent. No jargon without a plain
  explanation right next to it.
- Medicinal sections describe traditional use and known hazards only. Never dosages
  or preparation steps.
- Every plant with a dangerous look-alike lists it, with the clue that tells them apart.
- Write our own words. Facts are free; other people's sentences are not.
