# Flyer concept comps

Comps of the flyer concepts in the spec's starting set
(`docs/superpowers/specs/2026-12-08-ou-themes-concepts-checker-design.md`, section 6). The Section
Editor reviews them on a comp sheet and marks each one keep, change or drop (section 6.4). Only
kept concepts are built into the engine, in Part 2. Nothing here is part of the kit yet.

## Not shipped

The site build does not ship this folder. `vite.config.js` builds only `studio/index.html` and
`site/site.js` and copies `public/`, and `site/build.mjs` copies only its own pages, the
gallery and the derived assets. Neither file mentions `comps/`, and `tests/comps.test.mjs`
keeps it that way.

## Files

- `index.js`: `CONCEPTS`, every concept in the spec's order, and `seedVariant`, the FNV-1a
  32-bit hash of `title|template|palette` modulo the concept's variant count (Part 2 moves
  it into the engine).
- `starter.css`: the base every comp builds on. The `.flyer` box at `--w` x `--h`, 72 px side
  margins, a 56 px bottom safe area, the logo slot (`.logo`, 96 px high, width auto, half a
  logo height clear) and the type scale.
- `copy.json`: sample copy per theme (`yp`, `wie`, `sight`, `lm`, `teal`) and template
  (`event`, `person`, `award`, `recap`), with fields that follow the sample briefs. Images
  are paths under `samples/assets/`. Award copy names the honour and never a prize.
- `parts.js`: small helpers the comps share.
- `<id>.js`: one concept each.

## A concept

```js
export const concept = {
  id, name, idea,           // the idea in one line
  templates,                // some of 'event', 'person', 'award', 'recap'
  ground,                   // 'dark', 'light' or 'both'
  needs,                    // what the brief must supply, for example a cut-out
  variants,                 // at least 2: the variation axes, combined
  css,                      // the concept's own styles, after starter.css
  render(ctx),              // the flyer's inner HTML
};
// ctx = { template, copy, theme /* a MASTER_ACCENTS family */, variant, ground, logo /* URL */ }
```

Colours come from the theme's custom properties (`--t-primary`, `--t-deep`, `--t-second`,
`--t-third`, the tints and the dark glows). A comp may use any hex of its theme family plus
`#FFFFFF`, `#000000`, `#75787B`, `#F1F2F2` and `#D6D7D7`. Print safety is absolute: no
`rgba()`, no opacity below 1, no blur, filter, backdrop filter, mask, blend mode, box shadow or
text shadow. Depth comes from opaque gradients that end exactly on the ground colour, solid
offset blocks, fine rings and opaque sparkles. `tests/comps.test.mjs` checks every concept,
template, unit theme and variant.

## The sheet

```sh
node scripts/comp-sheet.mjs                       # every concept, themes yp,wie,sight,lm
node scripts/comp-sheet.mjs --concept spotlight   # one concept
node scripts/comp-sheet.mjs --themes yp,teal --variant 2 --template person
```

It writes `output/comp-sheet/<concept>-<theme>[-<template>][-v<n>].png`, the comp documents
under `output/comp-sheet/html/`, and `output/comp-sheet/index.html`: one row per concept, one
column per theme. Without `--template` the themes take the concept's templates in turn; without
`--variant` each comp uses its seed. Each comp is checked in the page: no text outside the
flyer, none within 48 px of the bottom, none in the logo's clear space, every image loaded,
Open Sans in use. A failing comp is still shown, with a red label, and the script exits 1.

## Concepts so far

1. **Spotlight** (`spotlight.js`): light beams from above onto the title or the speaker. Dark
   ground; event and person. Variants: the main beam from the left or the right, and one beam
   or two.
2. **Event pass** (`event-pass.js`): the flyer is a ticket; the perforated stub carries the
   date and the QR. Light ground; event. Variants: the stub on the bottom or the right, and
   round or square notches.
3. **Big date** (`big-date.js`): giant date numerals, read from the copy's date, are the
   hero; the month and the title stand in the space at their foot. Dark and light grounds;
   event. Variants: the numerals centred or on the left edge, and the month stacked under
   them or inline beside them.
4. **Cover story** (`cover-story.js`): a magazine cover, with the unit's name as the
   masthead, the event photo (`photo` in the event copy) as the cover and the event as the
   cover lines; the date is the burst sticker. Light ground; event. Variants: the masthead
   across the top or up the left edge, and the photo full bleed or framed.
5. **Blueprint** (`blueprint.js`): a drawing sheet with a drafting grid, a construction
   drawing and a dimension line that measures the title; the facts sit in the title block.
   Dark ground; event. Variants: a 40 or 60 px grid, and the dimension line horizontal or
   vertical.
6. **Route** (`route.js`): a trail map; a dashed route on a light road runs from a start dot
   through numbered stops (the highlights, padded with the venue and the time) and ends in a
   ring in the second colour that holds the date. Contour lines rise behind the title. Light
   ground; event. Variants: the route across the middle or down the left side, and 3 or 4
   stops.
7. **Floating cards** (`floating-cards.js`): the Finance Portal look; a tinted ground with a
   corner glow, and a cluster of floating cards: a tall deep feature card with the date,
   crowned by a bar in the second colour, over a white card of what to expect and one with the
   QR. Each card floats on a solid block in the light tint, never a shadow. Light ground;
   event. Variants: the feature card on the right or the left, and the glow at the top left or
   the top right.
8. **Photo cover** (`photo-cover.js`): the event photo full bleed with an opaque deep title
   band, edged by a thick rule in the second colour; no text ever sits on the photo. Dark
   ground; event. Variants: the band at the foot (the logo hangs on a deep tab) or the top,
   and the photo cropped wide or close on its focus point (`photoFocus`, optional).
9. **Split** (`split.js`): one diagonal band in the second colour splits the primary (title)
   from the deep (date and facts); halftone dots in the deep grow towards the edge. Dark
   ground; event. Variants: the edge rising or falling, and the split at 40 or 55 per cent.

`parts.js` also holds `inkOn` (the first ink that holds AA on every given ground),
`darkGlow` (the brightest glow shade that keeps white type at AA) and `leadTone` (the first
tone of a two-tone title on light), which the concepts above use to pick type colours by
computed contrast in every theme.
