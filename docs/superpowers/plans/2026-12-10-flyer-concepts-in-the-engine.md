# Flyer Concepts in the Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the 15 flyer concepts Sachintha kept (`comps/flyer-concepts/decisions.md`) into the engine as master-profile flyer treatments. Units can then pick them in the Studio, step through their variations, and download them at post and story size, with the same checks, goldens and gallery tiles as every other treatment.

**Architecture:** Each concept moves from `comps/flyer-concepts/<id>.js` to `engine/pieces/flyer/concepts/<id>.js` and becomes one treatment id per ground in `engine/profiles/ieee-master/treatments.js`. A small runtime (`concepts/runtime.js`) turns the engine's build context into the context a concept renders from. That context holds:
- the brief as concept copy;
- the theme family;
- the variant;
- the size;
- the engine's own logo slot, partner band and edit attributes.

`buildPiece` sends concept treatments to the runtime and adds the concept's CSS. The variant comes from `engine/variant.js`: the brief's `variant` when set, otherwise a seed from title, template and palette. The comp sheet script renders through `buildPiece` from then on, so there is one copy of each concept.

**Tech Stack:** Plain ES modules, `node --test`, Playwright (Chromium) browser specs and goldens (pixelmatch), the Studio (vanilla JS, Vite build), Workers Builds deploy on merge to `main`.

**Spec:** `docs/superpowers/specs/2026-12-08-ou-themes-concepts-checker-design.md`, section 6 (Part 2) and section 9 item 2. The kept list is `comps/flyer-concepts/decisions.md`.

## Global Constraints

- **Dashes:** zero em or en dashes in any file touched (`node scripts/dash-guard.mjs`, part of `npm run check`).
- **No prizes:** award pieces never mention prizes. Samples and concepts carry no cash amounts and never the word "win".
- **Print safety:** applies to every concept and every theme. Not allowed:
  - `rgba()`;
  - `opacity` below 1;
  - `blur`, `filter`, `backdrop-filter`;
  - `mask` (including `mask-image`), `mix-blend-mode`;
  - `box-shadow`, `text-shadow`.

  Glows are radial gradients between opaque colours that end exactly on the ground colour.
- **Logos:** never redraw, stretch or recolour one. A concept draws the unit logo only through the engine's `logo(ctx, …)`, sized by height with `width: auto`. No IEEE or AG logo files enter the repository.
- **Contrast:** every text pair passes WCAG AA, at least 4.5:1, in every master palette: the six existing ones and `yp`, `wie`, `sight`, `lm`.
- **Existing treatments:** the three existing treatments per template keep their ids, markup and goldens. Every existing golden stays pixel-identical.
- **Variants:** `variant` applies to concepts only. It never changes an existing treatment or a concept's ground.
- **Award hero:** the award name is the hero on award concepts, and the recipient comes second.
- **Font:** master graphics use Open Sans. No new font ships.
- **Sizes:** each concept renders at post 1080 x 1350 and story 1080 x 1920, and `inspectPage` reports nothing at either size.
- **Branches:** work only in the worktree `IEEE-Web/ieee-design-flyers`, on branch `flyer-concepts-engine` cut from `origin/main` (767ca61). Open PRs to `main`. Merge only when Sachintha says so in chat; a merge deploys design.ieee.lk.
- **Commits:** no `Co-Authored-By` trailer and no "Generated with" line (Sachintha's standing rule).
- **Approvals:** `docs/approvals.md` rows are written only after Sachintha approves that treatment in chat at full resolution. Before that, a golden is never generated or committed for it.
- **Images:** inspect every rendered image at full resolution before it is shown.
- **Shell:** the fnm shell hook prints an error line on every command; ignore it. Use `npx playwright test …`, not `npm run test:browser -- …` (npm drops the arguments). Never run two Playwright runs at once.

## Review Focus

1. **Long copy at story and post size:** a 60-character title, 3 highlights and a long venue. The copy shrinks through `data-fit` and the zoom floor; it never overflows, and `inspectPage` stays clean. Pinned in Task 2 step 1 and in each port task: the "fullest" sample sweep includes every concept.
2. **Optional fields left out:**
   - With no description, link or QR, venue, kicker or time, the concept draws no empty box, rule or label for them.
   - With no date, a date-led concept is not offered: `availableTreatments` says why.

   Pinned in Task 1 (availability) and each port task (a bare-brief test).
3. **Partners supplied:** the partner band draws, the logos stay clear of the concept's decoration, and the bottom copy sits above the band. Pinned in Task 2 and each port task: the fullest sweep carries partners.
4. **Logo files:**
   - With only a light logo on a dark concept, the Studio offers the concept as unavailable with the engine's existing reason. It does not draw a placeholder into a download.
   - A square or tall logo keeps its clear space.

   Pinned in Task 2 step 1.
5. **A saved link with an odd `variant`** (negative, above the count, or not an integer): the schema rejects non-integers and negatives. A large integer wraps by modulo, so an old link always opens. Pinned in Task 1.

---

## File map

| File | What it does |
|---|---|
| `engine/variant.js` (new) | `fnv1a32`, `seedVariant`, `variantFor`. |
| `engine/brief.schema.json` | `variant` (integer, minimum 0); person `quote` (string, maxLength 160). |
| `engine/profiles/ieee-master/treatments.js` | Concept rows. `TreatmentMeta` gains `concept`, `variants`, `idea`, `needsCutout`, `needsPhotos`, `needsQuote`. |
| `engine/pieces/index.js` | Concept dispatch in `buildPiece`; the new needs in `availableTreatments`. |
| `engine/pieces/flyer/concepts/runtime.js` (new) | `conceptCopy`, `conceptCtx`, `buildConcept`. |
| `engine/pieces/flyer/concepts/parts.js` (new) | Moved from `comps/flyer-concepts/parts.js`. |
| `engine/pieces/flyer/concepts/index.js` (new) | `CONCEPTS` and `conceptById`. |
| `engine/pieces/flyer/concepts/<id>.js` (new, 15) | Moved and ported concept modules. |
| `comps/flyer-concepts/*` | Shrinks to `copy.json`, `README.md`, `decisions.md`. The concept modules and `parts.js` move to the engine. |
| `scripts/comp-sheet.mjs` | Renders through `buildPiece` from briefs made from `copy.json`. |
| `tests/helpers/print-safety.mjs` (new) | `printProblems` and the colour guards, moved out of `tests/comps.test.mjs`. |
| `tests/concepts.test.mjs` (new) | Replaces `tests/comps.test.mjs`. |
| `studio/main.js`, `studio/ui/previews.js` | Picker groups, concept titles and notes, "Try another variation". |
| `samples/ieee-master/flyer-person.json` | Adds `quote`. |

---

## PR A: the runtime and the event concepts

### Task 1: Variant seed, brief fields and concept availability

**Files:**
- Create: `engine/variant.js`
- Modify:
  - `engine/brief.schema.json`;
  - `engine/profiles/ieee-master/treatments.js` (typedef only, no rows yet);
  - `engine/pieces/index.js` (`availableTreatments`).
- Test: `tests/variant.test.mjs` (new), `tests/brief.test.mjs`, `tests/flyer.test.mjs`.

**Interfaces:**
- Produces:
  - `fnv1a32(text: string): number`;
  - `seedVariant({title, template, palette}, variants: number): number`, which moves from `comps/flyer-concepts/index.js` unchanged;
  - `variantFor(brief: object, meta: TreatmentMeta): number | null`. It returns null for a non-concept meta. Otherwise it returns `brief.variant % meta.variants` when `brief.variant` is an integer of at least 0, else `seedVariant({title: brief.title ?? brief.name, template: brief.template, palette: brief.palette}, meta.variants)`.
- `TreatmentMeta` gains these optional fields:
  - `concept?: true`;
  - `variants?: number`;
  - `idea?: string`;
  - `needsCutout?: boolean`;
  - `needsPhotos?: number` (the least number of recap photos);
  - `needsQuote?: boolean`.

- [ ] **Step 1: Write the failing tests.**
  - `fnv1a32('')` is `0x811c9dc5`, and `fnv1a32('a')` is `0xe40c292c`.
  - `seedVariant` is the same for the same brief and lands in `[0, variants)`.
  - `variantFor`:
    - returns null for `{ id: 'feature' }`;
    - returns 1 for `{ variant: 5 }` with a concept meta of 4 variants;
    - gives the seed when `variant` is absent.
  - Schema:
    - a brief with `variant: -1` or `variant: 1.5` fails; `variant: 7` passes;
    - a person brief with `quote` of 161 characters fails, and one of 160 passes.
  - `availableTreatments`, with test-only concept metas injected into a cloned profile:
    - `needsCutout` without `photo.cutout` gives `ok: false`, reason `this one needs a cut-out photo (a transparent background); add one under Your images`;
    - `needsPhotos: 3` with 2 photos gives `ok: false`, reason `this one needs at least 3 photos`;
    - `needsQuote` without `brief.quote` gives `ok: false`, reason `this one needs a short quote from the speaker`;
    - each is `ok: true` once the need is met.
- [ ] **Step 2: Run `node --test tests/variant.test.mjs tests/brief.test.mjs tests/flyer.test.mjs`.** Expected: FAIL (module not found, schema accepts the bad values).
- [ ] **Step 3: Implement.** The schema gets `"variant": { "type": "integer", "minimum": 0 }` at the top level, and `quote` (string, maxLength 160) on the person template's properties, following the file's existing per-template pattern. `availableTreatments` checks the new needs after the existing `needsDate` check, with the reasons above, verbatim. `comps/flyer-concepts/index.js` imports `fnv1a32` and `seedVariant` from `engine/variant.js` instead of defining them.
- [ ] **Step 4: Run `npm test` and `npm run check`.** Expected: PASS, with no existing test changed.
- [ ] **Step 5: Commit** `feat(engine): variant seed, quote field and concept availability`.

### Task 2: The concept runtime and the first concept (Spotlight, event)

**Files:**
- Create:
  - `engine/pieces/flyer/concepts/runtime.js`, `concepts/index.js`;
  - `concepts/parts.js` (moved from comps, with `git mv`);
  - `concepts/spotlight.js` (moved from comps and ported);
  - `tests/helpers/print-safety.mjs`;
  - `tests/concepts.test.mjs`.
- Modify:
  - `engine/pieces/index.js`;
  - `engine/profiles/ieee-master/treatments.js` (the `spotlight` row on `event`);
  - `scripts/comp-sheet.mjs`;
  - `comps/flyer-concepts/index.js`;
  - `tests/comps.test.mjs` (its guards move to the helper; its cases for ported concepts move to `tests/concepts.test.mjs`);
  - `tests/helpers/samples.mjs` (the fullest sweep includes concept treatments).

**Interfaces:**
- Consumes: `variantFor` (Task 1); `logo`, `partnerBand`, `editAttr`, `fit`, `headline`, `detailRows`, `focalPosition` from `engine/parts.js` and `engine/pieces/flyer/parts.js`; `MASTER_ACCENTS` from `accents.js`.
- Produces:
  - `conceptCopy(brief, assets): object`. This is the comp copy shape the concepts already read. The brief fields map by the same names, images become `{src, width, height, cutout?, focal?}` objects from `assets`, and `unit` and `web` come from `brief.unit` and `brief.web` when present.
  - `conceptCtx(ctx): {template, copy, theme, variant, ground, width, height, logo(opts): {html, box, clear}, partners(box): string, edit(path): string, fit, headline}`. `logo` and `partners` are the engine's own functions bound to `ctx`.
  - `buildConcept(ctx, concept): string`. It returns `<main class="flyer concept c-<id> g-<ground>">…</main>`.
  - `CONCEPTS` and `conceptById(id)`, keyed by concept id.
  - A concept module exports `concept = { id, name, idea, templates, grounds: ('light'|'dark')[], needs, variants, css, render(cctx) }`. For a concept on both grounds, `render` reads `cctx.ground`.
  - The treatment id is the concept id, except on both-ground concepts, which take `<id>-dark` and `<id>-light`.
  - `buildPiece` writes the concept's `css` after the profile CSS for a concept treatment only, and the body class gains `c-<id>`.

- [ ] **Step 1: Write the failing tests** in `tests/concepts.test.mjs`.
  - Building the master event sample with `treatment: 'spotlight'` at `post` and `story` returns HTML that contains:
    - `class="flyer concept c-spotlight`;
    - the engine logo markup (`data-clear=`);
    - `data-edit="title"`.
  - With the fullest sample (partners), the HTML contains the partner band markup.
  - `printProblems(css)` is empty for the concept's CSS in every palette after `applyMasterPaletteCss`.
  - The concept's text pairs hold 4.5:1 in all 10 palettes. Use the moved contrast helpers; the assertion shape is the one `tests/comps.test.mjs` uses today.
  - `variantFor` picks each of spotlight's variants when `variant` steps 0, 1, 2 and 3, and each builds.
  - The existing treatment ids still build unchanged. Assert the HTML of `feature` on the event sample is byte-identical before and after: snapshot it at the start of the task in a fixture.
- [ ] **Step 2: Run `node --test tests/concepts.test.mjs`.** Expected: FAIL.
- [ ] **Step 3: Implement the runtime, then port Spotlight's event render.**
  - The port replaces the comp's own logo `<img>` with `cctx.logo({ height: 72 })`.
  - It adds `cctx.edit()` on the title, description, date, time, venue, cta and link.
  - It wraps the title in the engine's `fit` box.
  - It draws `cctx.partners(logoBox)` at the foot.
  - It lays out from `cctx.height`, so story size has its own composition, not a stretched post. Story keeps the beam scene and uses the extra 570 px for air above the title and a larger date block.
  - The comp sheet script builds briefs from `copy.json` (`theme` becomes `palette`) and renders with `buildPiece`; its in-page checks stay.
- [ ] **Step 4: Verify.**
  - Run `npm test` and `npm run check`; expected PASS.
  - Run `npx playwright test tests/browser/flyer.spec.js --project=chromium`; expected PASS, with spotlight swept at post and story.
  - Run `node scripts/comp-sheet.mjs --concept spotlight --themes yp,wie,sight,lm,teal`; every line is ok.
  - Open the post and story PNGs at full resolution in yp and teal.
- [ ] **Step 5: Commit** `feat(engine): concept runtime and the spotlight event treatment`.

### Task 3: Port Event pass, Big date, Cover story and Blueprint (event)

**Files:**
- Create: `engine/pieces/flyer/concepts/{event-pass,big-date,cover-story,blueprint}.js` (moved and ported).
- Modify: `treatments.js` (rows `event-pass`, `big-date-dark`, `big-date-light`, `cover-story`, `blueprint` on `event`; the big-date rows get `needsDate: true`), `concepts/index.js`, `tests/concepts.test.mjs`, `comps/flyer-concepts/index.js`.

**Interfaces:** consumes `conceptCtx` and `buildConcept` (Task 2), with the same port rules as Task 2 step 3.

- [ ] **Step 1: Write the failing tests.** Extend `tests/concepts.test.mjs` with the Task 2 assertions for each new id. Add a bare-brief test: an event brief with only `title` and `date`. It must build at both sizes, and the HTML must contain no `class="venue"`, `class="qr"` or `class="link"` element.
- [ ] **Step 2: Run `node --test tests/concepts.test.mjs`.** Expected: FAIL.
- [ ] **Step 3: Port the four concepts.** The parked minor goes into this port: in Cover story v0 and v1, the masthead's last letter touches the date burst; move the burst clear of the masthead.
- [ ] **Step 4: Verify as in Task 2 step 4**, for the four concepts.
- [ ] **Step 5: Commit** `feat(engine): event pass, big date, cover story and blueprint treatments`.

### Task 4: Port Route, Floating cards, Photo cover and Split (event)

**Files:**
- Create: `engine/pieces/flyer/concepts/{route,floating-cards,photo-cover,split}.js`.
- Modify:
  - `treatments.js`: rows `route`, `floating-cards`, `photo-cover`, `split` on `event`. `photo-cover` gets `needsPhoto: true`; it reads the event's `background` image or `photo`, whichever the event brief carries (Task 2's `conceptCopy` decides and names the field in its JSDoc).
  - `concepts/index.js`, `tests/concepts.test.mjs`, `comps/flyer-concepts/index.js`.

**Interfaces:** the same as Task 3.

- [ ] **Step 1: Failing tests,** as in Task 3 step 1, for these four ids.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Port the four concepts.** Route reads its stops from `highlights`. With none, it draws the date, the venue and the call to action as its three stops.
- [ ] **Step 4: Verify as in Task 2 step 4.**
- [ ] **Step 5: Commit** `feat(engine): route, floating cards, photo cover and split treatments`.

### Task 5: The Studio shows concepts and steps their variation

**Files:**
- Modify: `studio/main.js`, `studio/ui/previews.js` (and its CSS in `studio/studio.css`), `studio/template-facts.js` if treatment titles live there.
- Test: `tests/browser/studio-concepts.spec.js` (new).

**Interfaces:**
- Consumes: `TreatmentMeta.concept`, `.idea` and `.variants`; `conceptById(id).name` for the title.
- Produces:
  - Previews come in two groups, "Classic" (the existing treatments) and "Concepts".
  - A concept card shows its name and its `idea` as the note.
  - Each concept card has a "Try another variation" button. It sets `brief.variant` to the shown variant plus 1, so every concept card re-renders, and the link fragment carries `variant`.
  - "Back to the default variation" deletes `brief.variant`.

- [ ] **Step 1: Write the failing spec.**
  - The Studio is opened on the master event sample with a logo uploaded.
  - The previews show a "Concepts" heading followed by at least 9 concept cards.
  - Clicking "Try another variation" on the spotlight card changes that card's rendered HTML and adds `variant` to the URL fragment.
  - Reloading that URL shows the same variation.
  - A "Classic" card has no variation button.
- [ ] **Step 2: Run `npx playwright test tests/browser/studio-concepts.spec.js --project=chromium`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the spec, then `npx playwright test --grep-invert=@goldens --project=chromium`.** Expected: PASS. Take a full-resolution screenshot of the Studio at 1440 px in light and dark.
- [ ] **Step 5: Commit** `feat(studio): concept group and try another variation`.

### Task 6: Gate A, then goldens, gallery and PR A

**Files:** `docs/approvals.md`, `tests/goldens/flyer/ieee-master/*`, `site/assets/gallery/*`, `site/assets/manifest.json`, `comps/flyer-concepts/decisions.md`.

- [ ] **Step 1: Render the review sheet:** `npm run sheet -- flyer --profile ieee-master`. Build a gate image of the 10 event concept ids at post and story size in the default palette, plus yp and sight, from the single tiles. Check it at full resolution.
- [ ] **Step 2: Check usage** (`get_usage`). Stop if the 5-hour window is above 80% or the weekly window above 85%, unless Sachintha says to go on.
- [ ] **Step 3: Gate A.** Send the gate image and the Studio screenshot. Ask Sachintha to approve each of the 10 ids, or to name the one detail to change. Changes are made one detail at a time, then re-shown.
- [ ] **Step 4: After approval:**
  - Add one row per approved id to `docs/approvals.md`: `flyer | ieee-master | event | <id> | <date> | Sachintha Wickramasinghe`.
  - Run `npm run goldens:update -- flyer`, then `git checkout --` every changed existing golden. Only the new files stay; existing goldens must not move.
  - Run `npm run site:assets` and keep only the new gallery files and the manifest.
  - Run `npm test`, `npm run check`, `npm run check:adapters` and `npx playwright test --grep-invert=@goldens --project=chromium`. Expected: PASS. If `check:adapters` fails because the skill adapters list treatments, run `node scripts/build-adapters.mjs` and include the result.
- [ ] **Step 5: Commit** `test(concepts): approved goldens for the event concepts`, push, and open PR A with body text from the plan's Goal and Gate A's approvals. Wait for CI `check` and `browser` to pass. Merge only on Sachintha's word in chat, then verify `https://design.ieee.lk/gallery/` serves the new tiles.

---

## PR B: person, award and recap concepts

Cut from `origin/main` after PR A merges (branch `flyer-concepts-people`), or stacked on PR A's branch if Sachintha wants both in review together.

### Task 7: Person concepts

**Files:**
- Create: `engine/pieces/flyer/concepts/{halo-portrait,quote}.js`.
- Modify:
  - add person renders in `spotlight.js`, `cover-story.js` and `split.js`;
  - `treatments.js` rows on `person`:
    - `spotlight`, `cover-story`, `split`;
    - `halo-portrait`, with `needsCutout: true`;
    - `quote`, with `needsPhoto: true, needsQuote: true`;
  - `samples/ieee-master/flyer-person.json`: add `"quote": "Your first job will not define you. What you learn in your first five years, and who you learn it from, will."`
  - `tests/concepts.test.mjs`.

The quote is 113 characters with no dashes. Adding it must leave the existing person goldens pixel-identical: the classic treatments do not read `quote`. Assert that with the golden test before committing.

- [ ] **Step 1: Failing tests.** Task 2's assertions for each person id. A person brief with an ordinary photo (not a cut-out) gives `halo-portrait` `ok: false`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Port.** Halo portrait follows the R10 appointment poster. The parked minor goes in here: the quote YP left-layout event label sits clear of the portrait ring.
- [ ] **Step 4: Verify** as in Task 2 step 4. Also run `npx playwright test tests/browser/goldens.spec.js --project=chromium -g "person"` and expect the existing person goldens to PASS.
- [ ] **Step 5: Commit** `feat(engine): person concept treatments`.

### Task 8: Award and recap concepts

**Files:**
- Create: `engine/pieces/flyer/concepts/{gallery-wall,medal,photo-wall,contact-sheet}.js`.
- Modify:
  - add the award render to `halo-portrait.js` and the recap render to `photo-cover.js`;
  - `treatments.js` rows on `award`:
    - `halo-portrait`, with `needsCutout: true`;
    - `gallery-wall`, with `needsPhoto: true`;
    - `medal`;
  - `treatments.js` rows on `recap`:
    - `photo-cover`, with `needsPhotos: 1`;
    - `photo-wall`, with `needsPhotos: 3`;
    - `contact-sheet`, with `needsPhotos: 3`;
  - `tests/concepts.test.mjs`.

- [ ] **Step 1: Failing tests.**
  - Task 2's assertions for each id.
  - On award concepts, the award name's font size is larger than the recipient's, read from the inline style or class that sets it.
  - No award concept's HTML matches `/\bwin\b|prize|Rs\.?\s?\d|LKR|\$\d/i`.
  - Contact sheet with 5 photos (the master recap sample) repeats no photo `src`.
  - Photo wall with 3, 5 and 8 photos builds at both sizes.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Port.** Gallery wall follows the YP Hall of Fame piece, and Photo wall follows the education wall.
- [ ] **Step 4: Verify as in Task 2 step 4.**
- [ ] **Step 5: Commit** `feat(engine): award and recap concept treatments`.

### Task 9: Retire the comp modules, Gate B and PR B

**Files:**
- Delete what is left of `comps/flyer-concepts/*.js`, except what `scripts/comp-sheet.mjs` still imports.
- Modify:
  - `comps/flyer-concepts/README.md` (now: copy and decisions for the engine's concepts);
  - `tests/comps.test.mjs` (removed, or reduced to the "not shipped" guard);
  - `docs/approvals.md`, goldens, gallery assets.

- [ ] **Step 1:**
  - Remove the dead comp modules.
  - Run `node scripts/comp-sheet.mjs` (all concepts, yp, wie, sight, lm); every line should be ok.
  - Run `npm test` and `npm run check`; expected PASS.
- [ ] **Step 2: Gate B,** as Task 6 steps 1 to 3, for the 11 person, award and recap ids at both sizes.
- [ ] **Step 3: Goldens, gallery and checks,** as Task 6 step 4.
- [ ] **Step 4: Commit** `test(concepts): approved goldens for the person, award and recap concepts`. Push, open PR B, and wait for CI to pass. Merge only on Sachintha's word, then verify the live gallery.

---

## Execution notes

- **Models:**
  - The concept port tasks (2, 3, 4, 7 and 8) are design work. Their story-size compositions are new, so they run on the most capable model.
  - Tasks 1, 5 and 9 and the fix rounds run on a mid-tier model.
- **Order and parallelism:** Tasks 3 and 4 depend only on Task 2. They touch different concept files but share `treatments.js` and `concepts/index.js`, so they run one after the other, never in parallel.
- **Ledger:** `.superpowers/sdd/2026-12-10-flyer-concepts-in-the-engine/progress.md`.
