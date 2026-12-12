# Course lessons

Each lesson is one plain-text file in this folder. Reviewers can edit these files directly
(on GitHub, use the pencil icon). After any change, run `npm run build-lessons` so the app
picks it up. The tests fail if the app's copy is out of date.

Glossary terms live in `../glossary.md`. Which topics show in the app, and in what order,
is set in `../course.json`.

## The parts of a lesson file

```
---
id: spine-2-spores-seeds        # never change once published (saved scores use it)
title: Spores or seeds
subtitle: How vascular plants start new plants
track: spine                    # spine (the ID spine) or topic (Leaves, Flowers...)
topic: leaves                   # topic lessons only
depth: intro                    # intro (short, core terms) or deep (optional deep dive)
order: 2                        # position within the spine or within its topic
status: draft                   # draft or approved
reviewer:                       # name of the reviewer who approved it
---

## Page title
term: spore
photo: Pleopeltis polypodioides | leaf | underside of a frond with round brown spore clusters
examples: Ferns near you = Osmunda spectabilis, Pleopeltis polypodioides
One sentence per line. Each line shows as its own short paragraph.
Keep pages to two or three lines.
tip: A memory trick, shown in a yellow box.
warn: A safety note, shown in red.

## Check
Q: A question asked between pages.
- [ ] A wrong answer
- [x] The right answer (exactly one)
- [ ] Another wrong answer
why: Shown after answering, right or wrong.

# Quiz

## Check
Q: End-of-lesson questions use the same format.
- [x] Right
- [ ] Wrong
why: Explanation.
```

## Notes for reviewers

- **One idea per page.** Two or three short lines. Split a page rather than make it longer.
- **term:** introduces one glossary term on that page. The app shows the term, how to say it
  and its plain meaning, taken from `glossary.md`, so a definition is written once.
- **photo:** says which photo the page needs: the plant (scientific name), the part
  (`whole`, `leaf`, `bark`, `flower`, `fruit`, `twig`, `bud`, `cone`, `seedling`, `spores`,
  `other`) and what the photo must clearly show. Once a photo is chosen, four more lines
  are added under it:
  ```
  photo-url: https://upload.wikimedia.org/...
  photo-credit: Name of the photographer
  photo-license: CC BY-SA 4.0
  photo-link: https://commons.wikimedia.org/wiki/File:...
  ```
  Only public domain, CC0, CC BY and CC BY-SA photos are allowed (no NC or ND).
- **examples:** local plants that show the idea, by scientific name. They must be plants
  in the app; the app shows their common names and opens their cards when tapped.
- **status:** set to `approved` and fill in `reviewer:` once a lesson is checked.
