# Flyer concept comps

Comps of the flyer concepts in the spec's starting set
(`docs/superpowers/specs/2026-12-08-ou-themes-concepts-checker-design.md`, section 6). The Section
Editor reviewed them on a comp sheet and kept all 15 (`decisions.md`). Part 2 moves them into
the engine one by one (`docs/superpowers/plans/2026-12-10-flyer-concepts-in-the-engine.md`):
a ported concept leaves this folder for `engine/pieces/flyer/concepts/` and becomes a master
flyer treatment. Nothing left here is part of the kit.

## Which path each concept takes

The comp sheet draws every kept concept, by one of two paths while the move is under way:

| Concept | Path |
|---|---|
| Spotlight (event), Event pass, Big date (dark and light), Cover story, Blueprint, Route, Floating cards, Photo cover, Split | engine: `engine/pieces/flyer/concepts/<id>.js`, built by `buildPiece` |
| Halo portrait (person and award), Quote, Spotlight, Cover story and Split (person), Gallery wall, Medal, Photo wall, Contact sheet, Photo cover (recap) | engine, person, award and recap flyers: built by `buildPiece`; the Halo portrait, Quote, Gallery wall, Medal, Photo wall and Contact sheet comps stay here until the comps retire |

An engine concept is built from a brief the sheet makes from `copy.json` (the theme is the
brief's `palette`, the copy's images are the brief's image slots), at post and story size, and
is tested in `tests/concepts.test.mjs`. A comp is drawn by its own module at post size and is
tested in `tests/comps.test.mjs`. The person, award and recap renders of the concepts are in the engine too (`people.js` holds what the person ones share, `awards.js` what the award ones share).

## Not shipped

The site build does not ship this folder. `vite.config.js` builds only `studio/index.html` and
`site/site.js` and copies `public/`, and `site/build.mjs` copies only its own pages, the
gallery and the derived assets. Neither file mentions `comps/`, and `tests/comps.test.mjs`
keeps it that way.

## Files

- `index.js`: `CONCEPT_IDS`, every kept concept id in the spec's order; `COMPS`, the comp
  modules not yet ported; `isPorted(id)`; and `seedVariant` and `fnv1a32`, now from
  `engine/variant.js`.
- `starter.css`: the base every comp builds on. The `.flyer` box at `--w` x `--h`, 72 px side
  margins, a 56 px bottom safe area, the logo slot (`.logo`, 96 px high, width auto, half a
  logo height clear) and the type scale.
- `copy.json`: sample copy per theme (`yp`, `wie`, `sight`, `lm`, `teal`) and template
  (`event`, `person`, `award`, `recap`), with fields that follow the sample briefs. Images
  are paths under `samples/assets/`. Award copy names the honour and never a prize. Person
  copy carries a short `quote`; award copy carries the featured recipient's `photo`; recap
  copy carries six photos.
- `<id>.js`: one comp each, for the concepts not yet ported. The helpers they share
  (`parts.js`) moved to `engine/pieces/flyer/concepts/parts.js`.

## A comp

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
offset blocks, fine rings and opaque sparkles. `tests/comps.test.mjs` checks every comp,
template, unit theme and variant, with the strict guards in `tests/helpers/print-safety.mjs`.

A ported concept follows the engine's contract instead: see the header of
`engine/pieces/flyer/concepts/runtime.js`.

## The sheet

```sh
node scripts/comp-sheet.mjs                       # every concept, themes yp,wie,sight,lm
node scripts/comp-sheet.mjs --concept spotlight   # one concept
node scripts/comp-sheet.mjs --themes yp,teal --variant 2 --template person
node scripts/comp-sheet.mjs --concept spotlight --sizes story   # an engine concept, story only
```

It writes `output/comp-sheet/<concept>-<theme>[-<template>][-light][-story][-v<n>].png`, the
documents under `output/comp-sheet/html/`, and `output/comp-sheet/index.html`: one section per
concept, one row per ground and size, one column per theme. Without `--template` the themes take
the concept's templates in turn; without `--variant` each uses its seed. `--sizes` (default
`post,story`) applies to engine concepts; comps are post size only. Each is checked in the page,
after the engine's page script for an engine concept: no text outside the flyer, none within
48 px of the bottom, none in the logo's clear space, every image loaded, Open Sans in use. A
failing one is still shown, with a red label, and the script exits 1.

## Concepts so far

1. **Spotlight** (in the engine): light beams from above onto the title or the speaker. Dark
   ground; event (ported), person (the comp, in git). Variants: the main beam from the left or
   the right, and one beam or two.
2. **Event pass** (in the engine): the flyer is a ticket; the perforated stub carries the
   date and the QR. Light ground; event. Variants: the stub on the bottom or the right, and
   round or square notches.
3. **Big date** (in the engine, `big-date-dark` and `big-date-light`): giant date numerals,
   read from the copy's date, are the hero; the month and the title stand in the space at
   their foot. Dark and light grounds; event. Variants: the numerals centred or on the left
   edge, and the month stacked under them or inline beside them.
4. **Cover story** (in the engine): a magazine cover, with the unit's name (else the kicker)
   as the masthead, the event photo (the brief's `background`) as the cover and the event as
   the cover lines; the date is the burst sticker. Light ground; event. Variants: the
   masthead across the top or up the left edge, and the photo full bleed or framed.
5. **Blueprint** (in the engine): a drawing sheet with a drafting grid, a construction
   drawing and a dimension line that measures the title; the facts sit in the title block.
   Dark ground; event. Variants: a 40 or 60 px grid, and the dimension line horizontal or
   vertical.
6. **Route** (in the engine): a trail map; a dashed route on a light road runs from a start dot
   through numbered stops (the highlights, padded with the venue and the time; with no
   highlights, the date, the venue and the call to action) and ends in a
   ring in the second colour that holds the date. Contour lines rise behind the title. Light
   ground; event. Variants: the route across the middle or down the left side, and 3 or 4
   stops.
7. **Floating cards** (in the engine): the Finance Portal look; a tinted ground with a
   corner glow, and a cluster of floating cards: a tall deep feature card with the date,
   crowned by a bar in the second colour, over a white card of what to expect and one with the
   QR. Each card floats on a solid block in the light tint, never a shadow. Light ground;
   event. Variants: the feature card on the right or the left, and the glow at the top left or
   the top right.
8. **Photo cover** (in the engine; needs the event photo, the brief's `background`): the event photo full bleed with an opaque deep title
   band, edged by a thick rule in the second colour; no text ever sits on the photo. Dark
   ground; event. Variants: the band at the foot (the logo hangs on a deep tab) or the top,
   and the photo cropped wide or close on its focal point.
9. **Split** (in the engine): one diagonal band in the second colour splits the primary (title)
   from the deep (date and facts); halftone dots in the deep grow towards the edge. Dark
   ground; event. Variants: the edge rising or falling, and the split at 40 or 55 per cent
   (50 in a story).

10. **Halo portrait** (`halo-portrait.js`): the R10 appointment poster. The person's cut-out
    rises in a lit halo inside a fine inset frame, the bust clipped by the halo's circle (a
    clip path) while the head stays free; the year stands behind as a giant outlined
    numeral; one ring arc in the second colour, led by a bead, wraps the circle from an upper
    corner down round the bust. Under the halo: the name (person), or the award name as the
    hero with the recipient second (award). Dark ground; person and award. Variants: the arc
    from the upper left or the upper right, and the halo tight round the head or wide. With
    no photo, the initials stand in the halo.
11. **Quote** (`quote.js`): the speaker's own words are the poster. A bold quote mark in the
    second colour, the quote (`quote` in the person copy, else the topic) set large with its
    last sentence or clause in the second tone, the portrait on a deep lit backdrop floating
    on a tint block, the event on a tint band at the foot. Light ground; person. Variants:
    the mark at the top left over the quote (left edge axis, portrait at the foot) or giant
    behind the portrait (centre axis), and the portrait round or square.
12. **Gallery wall** (`gallery-wall.js`): the YP Hall of Fame piece in a light gallery. The
    recipient's portrait hangs in a deep moulded frame on a wire, on a tinted wall washed by
    a picture light, with confetti in the theme's colours; a nameplate crowned by a rule in
    the second colour names the recipient; under the dado rail the award name is the hero.
    Light ground; award. Variants: the frame portrait or landscape, and the plate under the
    frame (centre axis) or beside it as a museum label (left edge axis).

13. **Medal** (`medal.js`): the honour itself, drawn in theme colours (no photo, and not a
    logo). A medal on its striped ribbon, or a pleated rosette with two tails, stands in a
    burst of light: an opaque glow, fine rays stopped short of the copy, a dotted ring,
    confetti and sparkles in the theme's colours. The ribbon (or the rosette's pleats and
    tails) is the one accent, in the second colour, striped with the third (white when the
    third is the second). The medal's enamel band carries the awarding body, its face the year
    in a laurel. The award name is the hero, the recipient second and never more than three
    quarters of its size. Dark ground; award. Variants: a medal (even) or a rosette (odd), and
    the detail above the award name on the centre axis (0, 1) or high on the right beside a
    left column that settles to the foot (2, 3), where the medal's ribbon falls from the top
    edge.
14. **Photo wall** (`photo-wall.js`): the education wall as a poster. The photos fill the flyer
    edge to edge in justified rows (every row the full width, every photo in a row the same
    height, the photo rows one height), cropped by content with `object-fit: cover`, with gaps
    of the dark ground. The title tile is one tile of the wall: a deep panel lit from its
    bottom right corner with contour rings, carrying the logo, the date, the two-tone title, a
    rule in the second colour (the one accent), the thanks and the unit. With five photos or
    more the tile shares its row with a photo; otherwise it spans its row as a band (split
    into title and thanks columns when wide and short). Fewer than four photos compose with
    fewer rows; none makes the tile the whole flyer; past eight, the first eight are used
    (`wallLayout`). Dark ground; recap. Variants: two photo rows (even) or three (odd), and
    the tile first, at the top left (0, 1), or last, at the bottom right (2, 3).
15. **Contact sheet** (`contact-sheet.js`): the photographer's contact sheet on a light table.
    Two film strips in the deep run edge to edge, with sprocket holes and the frame numbers
    printed along one edge; the photos are the frames, cropped by content. One frame, the
    pick, is ringed by a hand-drawn grease-pencil loop in the second colour (the one accent).
    The two-tone title stands above the strips between sparkles and crop marks; the thanks
    sits below. Frames past the photos are never a repeated photo: a "Thank you" frame with
    the title, then a date frame with the unit, then unexposed frames (`sheetFrames`). Light
    ground; recap. Variants: 3 x 2 frames (even) or 4 x 2 (odd), and the frame numbers on the
    strips' top edge (0, 1) or bottom edge (2, 3).

On award flyers the first listed award is the hero and the rest are listed smaller, as
"Also honoured" (`featuredAward`, `alsoLine`). The award photo is `photo` on the award copy,
as in the engine's award brief, or on the award entry.

`parts.js` also holds `inkOn` (the first ink that holds AA on every given ground),
`darkGlow` (the brightest glow shade that keeps white type at AA) and `leadTone` (the first
tone of a two-tone title on light), which the concepts above use to pick type colours by
computed contrast in every theme, and `backdropCore` (the bright centre of a deep portrait
backdrop that keeps a white monogram at AA), `initials`, `featuredAward` and `alsoLine`.
Medal, photo wall and contact sheet pick their type colours the same way (`medalInks`,
`wallInks`, `sheetInks`).
