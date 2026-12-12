# Botany Professor

Learn the plants around you. Enter a zip code and get a deck of flash cards for the
plants that grow near you, easiest and most common first. Each round teaches you a few
plants, then quizzes you on them with multiple choice (pick the name for a photo, or pick
the photo for a name). Plants you miss get one more look in the next round, and spaced
repetition brings each plant back on later days.

This is the first version: a **Louisiana pilot** (zip codes 700 to 714, nine regional
decks, 128 hand-written plant cards).

## What's in it

- **Zip code to deck.** The first three digits of a Louisiana zip pick one of nine
  regions. Each region's deck lists the written-up plants that people actually
  photograph there on iNaturalist, ordered easy and common first.
- **Learn, then quiz.** Each round starts with a short slideshow per plant, one photo
  and one idea per slide: "This is Sweetgum", its leaves (leaf type and arrangement,
  explained), bark, flowers, fruit, where to find it, its family, safety warnings and
  a fun fact. Then a multiple-choice quiz on those plants: pick the name for a photo of
  one view (whole plant, leaves, bark, flower or fruit), or pick the photo for a name.
- **Learn by group.** Home has "Learn by" tiles: plant family (with plain-language
  family traits in `content/families.json`), trees and woody, herbaceous, weeds,
  invasives, natives, edibles and medicinals. Each runs the same rounds on just that
  group. Leaf type and arrangement per species live in `content/leaf-traits.json`.
- **Food for caterpillars.** Plants that butterfly or moth caterpillars feed on get a
  slide and a plant-page section naming them (butterflies first). Records come from
  HOSTS (Natural History Museum, London, CC0): North American, species-level records
  only, and only butterflies and moths seen in Louisiana on iNaturalist. Plants with
  no records show nothing. Fetched by the deck builder (`--no-hosts` to skip); old
  plant names used for matching are in `content/host-synonyms.json`.
- **Current families.** Families follow APG IV. Family pages and slides mention older
  names from older field guides (for example maples, formerly Aceraceae).
- **Never a dead end.** When today's paced plan is done, "Keep learning" carries on
  with more new plants, and once every local plant is met it offers practice.
- **Zoom on photos.** Pinch any photo to zoom right where it sits; it springs back
  when you let go. Double-tap to zoom in and hold, drag to look around, double-tap
  again to go back. A sharper copy of the same photo loads once you zoom in. In the
  quiz's pick-the-photo grid, double-tap is off (a tap picks an answer); pinch still works.
- **Plant pages.** Name, family, native / non-native / invasive badge, a "how to spot it" line, a description list, a fun fact and look-alikes.
- **Safety.** Food and medicine sections stay closed until tapped and open with
  "Never eat or use a wild plant based on this app. Check with a local expert first."
  Poisonous plants carry a badge on the card front and a Poison Control link.
  Dangerous look-alikes get a red side-by-side warning card. Medicinal text describes
  traditional use and hazards only, never doses. There is no kid mode: everyone sees
  the same plain facts, and the same notice is shown once on the first screen.
- **Spaced repetition** (`src/lib/srs.ts`). Leitner boxes: right = longer gap
  (1, 3, 7, 21, 60 days); "not yet" = back later this session and again tomorrow.
  New plants unlock only while fewer than 12 plants are still being learned.
- **"Reliably known"** means you named the plant correctly from several different
  views (3 when the plant has photos of 3+ views, otherwise 2), on different days:
  at most one new view counts per plant per day, and a wrong answer on a view takes
  that view away again.
- **Progress and goals, in the app only** (`src/lib/progress.ts`). Species you can ID,
  levels at 10 / 25 / 50 / 100 / 200 species, streaks, percent of your local list
  known overall ("you know 30% of your local plant species") and by category
  (trees and woody, herbaceous, weeds, invasives, natives, edibles, medicinals).
  No push notifications.
- **Works offline** once installed: decks and text are bundled; photos are cached
  after first view and the next cards are prefetched.

## Run it on your phone

1. Install **Expo Go** from the App Store or Google Play.
2. On your Mac (Node 20 or newer):

   ```bash
   git clone https://github.com/BrockBarker/BotanyProfessor.git
   cd BotanyProfessor
   npm install
   npm run build-decks     # downloads sighting counts and photos, about 10 to 15 minutes the first time
   npx expo start
   ```

3. Scan the QR code with your phone's camera (iPhone) or with Expo Go (Android).
   The phone and Mac need to be on the same Wi-Fi.

Skipping `npm run build-decks` still works: the repo ships a preview build of the
data with no photos, and cards show a written clue instead.

## Put it on your iPhone with TestFlight

The repo is set up for Expo's cloud builds (`eas.json`, bundle id
`com.brockbarker.botanyprofessor`, build numbers counted up automatically). These steps
need your own Expo and Apple sign-ins, so you run them:

```bash
npm install -g eas-cli         # once
git pull && npm install
npm run build-decks            # recommended: puts real photos in the build
eas login                      # your Expo account (free at expo.dev)
eas init                       # once: links this app to your Expo account; commit the app.json change it makes
eas build --platform ios --profile production --auto-submit
```

The build asks you to sign in to your Apple Developer account, makes the signing
certificates for you, builds in the cloud (about 15 to 30 minutes), then uploads to
App Store Connect. The first upload creates the app record there. About 10 to 30
minutes after that the build appears in TestFlight; open App Store Connect, go to
TestFlight, add yourself as an internal tester, and install it from the TestFlight app.

For later builds, only the last command is needed.

## Web preview

`npm run web-preview` writes `dist-preview/index.html`, a single self-contained file of
the whole app that opens in any browser (it is what the shared preview page runs).

## Plant data: the deck builder

`builder/build-decks.mjs` runs ahead of time, never on users' phones, so we stay
well inside iNaturalist's request limits (it waits about a second between requests
and caches every response in `builder/.cache/`).

It writes `src/data/species.json`, `src/data/decks.json` and `src/data/regions.json`,
plus `builder/out/report.md` (which common local plants still need writing up, and
which have no usable photo) and `builder/out/photo-review.html`.

- **Photo licenses.** Only public domain, CC0, CC BY and CC BY-SA photos are kept.
  Anything noncommercial (NC), no-derivatives (ND) or all-rights-reserved is dropped,
  so the app can be sold. Every photo shows its credit and license on the card, and
  tapping the credit opens the original.
- **Photo views.** Flower and fruit photos are found through iNaturalist's
  phenology annotations. Other photos start unsorted. Open
  `builder/out/photo-review.html`, label each photo (whole plant, leaf, bark, flower,
  fruit, or exclude), and paste the result into `content/photo-tags.json`.
- **C-values.** Left out of the first version; the app does not show them. The
  builder can still join a list from `content/fqa/louisiana.csv` (see
  `content/fqa/README.md`) if they come back later.
- Options: `--offline`, `--regions la-acadiana,la-baton-rouge`, `--include-uncurated`,
  `--max 150`.

## Plant content

`content/species/*.json` holds our own plain-language text for each plant. See
`content/README.md` for the format and writing rules. **All of it is a draft until a
botanist reviews it**, edible and medicinal sections especially; the app says so on
those sections.

## Development

```bash
npm test            # unit tests for scheduling, progress, and the builder
npm run typecheck
npx expo lint
npx expo start --web   # quick look in a browser
```

Code map: screens in `src/app/`, components in `src/components/`, logic in `src/lib/`.

## Before charging for it

- Confirm with iNaturalist that using sighting counts in a paid app is fine (or
  switch to GBIF downloads filtered to CC0 / CC BY records).
- Get permission for any invasive list we bundle (and any C-value list, if those come back).
- Botanist review of every card, especially food, medicine and look-alikes (David,
  with senior professors, reviews the food and medicine text).
- Plants of Louisiana (USGS) photos are public domain and would fill photo gaps; that
  source is not wired in yet.
