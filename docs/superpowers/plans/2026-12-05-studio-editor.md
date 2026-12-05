# Studio editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the studio into a canvas editor: the chosen treatment large in the middle, click any part of it to edit that brief field in place, with checked nudges (headline size step, approved accent, image position), a looks filmstrip, undo and redo, and a phone sheet.

**Architecture:** Piece templates tag every field they draw with `data-edit="<brief path>"` (attributes only). Nudges are an optional `brief.nudges` object the registry declares per template, the rules check, and the builder applies (a fit-scale attribute the fit script reads; an accent custom property the CSS reads with today's colour as default). The studio draws a selection overlay in its own page over the canvas iframe and edits the brief; every change goes through the existing rebuild, fit check and export path.

**Tech Stack:** Plain ES modules (engine runs in Node and the browser), Vite 8, node:test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-05-studio-editor-design.md`

## Global Constraints

- No em or en dashes in any file, comment, commit or PR text (`npm run check`).
- Colours as `rgba(r, g, b, a)` with commas and SVG paths with commas (the secret guard reads 9+ space-separated digits as a phone number).
- Nothing in a piece uses `rgba()`, `opacity`, blur or blurred shadows (the piece tests refuse them); editor chrome lives only in studio files.
- With no `nudges`, every approved golden still matches: `npx playwright test goldens --project=chromium` passes unchanged.
- One export path (`studio/export.js`); editor outlines and toolbars never enter the piece HTML.
- Brief stays `"v": 1`; `nudges` is optional and additive.
- CSP: no inline scripts in pages; the piece fit script's sha256 in `public/_headers` must match the built script (`tests/deploy.test.mjs` computes it).
- Reduced motion: no animation; both themes; 375, 650 and 1440 px; WCAG AA.
- Commits carry no Co-Authored-By or Generated-with lines. Push only with `git push origin studio-editor`.

## Review Focus

- A field whose text is cut to fit (`data-cut`) is selected and edited: the inspector must say it is left out to fit and still edit the brief.
- Editing text to empty: the field leaves the brief (not an empty string), the piece rebuilds, and a required field shows the rule's refusal on the canvas.
- A brief from an old link with no `nudges`, or with a nudge the template does not declare: opens, builds as today, and the stray nudge is refused with a named reason.
- Switching look while a field is selected: selection moves to the same path in the new look if drawn there, else clears without error.
- Undo after a rebuild that failed to fit: returns to the earlier brief and the problems clear.

---

### Task 1: Tag every field the flyer and LinkedIn templates draw

**Files:**
- Modify: `engine/parts.js` (`fit`, `detailRows`, `rowsHtml`; add `editAttr`)
- Modify: `engine/pieces/flyer/{event,panel,person,award,recap}.js`, `engine/pieces/linkedin/{frame,event,person,award,announcement}.js`
- Test: `tests/edit-tags.test.mjs`

**Interfaces:**
- Produces: `editAttr(path: string) => string` returning ` data-edit="<path>"`; `fit(max, cls, html, tag = 'div', floor, edit?: string)`; `detailRows(brief) => [icon, text, field][]`; `rowsHtml` writes `data-edit="<field>"` on each row's text span. Paths use `copyFields` syntax: `title`, `accent`, `kicker`, `description`, `date`, `time`, `venue`, `cta`, `link`, `highlights[1]`, `speakers[0].name`, `speakers[0].role`, `speakers[0].affiliation`, `award`, `recipient`; image slots: `logo`, `photo`, `background`, `qr`, `partners[2]`, `speakers[0].photo`, `photos[3]`.

- [ ] **Step 1: Write the failing test** `every text field a flyer or LinkedIn sample draws is tagged with its brief path`: for each `sampleCases('/', piece)` (tests/helpers/samples.mjs) of `flyer` and `linkedin`, each treatment, build with `buildPiece`; for each `[path, text]` of `copyFields(brief)` whose escaped text appears in the html, `assert.match(html, new RegExp(` data-edit="${escapeRe(path)}"`))`. Second test `every image slot drawn is tagged`: for each of `logo, photo, background, qr` set in the sample's assets and drawn (its `src` in the html), the html has `data-edit="<slot>"`.
- [ ] **Step 2: Run** `node --test tests/edit-tags.test.mjs`. Expected: FAIL naming the first untagged path.
- [ ] **Step 3: Implement** `editAttr` and the helper changes in `engine/parts.js`, then add the tags in each template (on the element that holds the field; `fit(..., edit)` where the field is fitted).
- [ ] **Step 4: Run** `node --test tests/edit-tags.test.mjs` and `npm test`. Expected: PASS, 0 failures.
- [ ] **Step 5: Run** `npm run build` then `npx playwright test goldens --project=chromium`. Expected: every approved golden passes unchanged.
- [ ] **Step 6: Commit** `feat(engine): tag every field the flyer and LinkedIn templates draw`.

### Task 2: Checked nudges in the brief, the rules and the builder

**Files:**
- Modify: `engine/brief.js` (`validateBriefShape`), `engine/brief.schema.json` (`nudges`), `engine/pieces/registry.js` (`nudges` per piece template), `engine/rules.js` (`checkNudges`, called from `checkBrief`), `engine/pieces/index.js` (fit script reads `data-fit-scale`; builder applies nudges), `engine/pieces/flyer/flyer.css`, `engine/pieces/linkedin/linkedin.css` (accent colours as `var(--accent-ink, <today's colour>)`), regenerated `styles.js` via `npm run styles`, `public/_headers` (fit script hash)
- Test: `tests/nudges.test.mjs`

**Interfaces:**
- Consumes: `editAttr`, `fit(..., edit)` from Task 1.
- Produces: `brief.nudges = { size?: { [path]: -1 | 0 | 1 }, accent?: string, position?: { [slot]: 'top' | 'center' | 'bottom' } }`; `nudgeSpec(piece: string, template: string) => { size: string[], accent: boolean, position: string[] }` exported from `engine/pieces/registry.js`; `accentChoices(profile, ground: 'light'|'dark') => {id: string, color: string}[]` exported from `engine/rules.js` (the profile's accent tokens with contrast 3 or more on the ground); `checkNudges(brief, profile) => string[]` (refusal messages).
- Size step: the builder writes `data-fit-scale="0.9"` or `"1.1"` on the fitted element of a nudged path; the fit script multiplies the computed font size by it before shrinking, keeping the floor from the unscaled size.
- Flyer declares `size: ['title']`, `accent: true` where the treatment draws `.accent`, `position: ['photo', 'background']`; LinkedIn the same.

- [ ] **Step 1: Write the failing tests**: `a brief with no nudges builds the same html as before but for data-edit` (compare to a build with `nudges: {}`); `a size nudge of 1 writes data-fit-scale="1.1" on the title and -1 writes "0.9"`; `an accent nudge outside accentChoices is refused` (`checkNudges` returns a message containing `accent`); `a nudge the template does not declare is refused with its path`; `validateBriefShape accepts nudges and refuses nudges.size.title = 2`.
- [ ] **Step 2: Run** `node --test tests/nudges.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the brief, registry, rules and builder changes; move accent colours behind `var(--accent-ink, ...)` with today's values; run `npm run styles`.
- [ ] **Step 4: Run** `node --test tests/nudges.test.mjs` and `npm test`. Expected: PASS. If `tests/deploy.test.mjs` names a missing script hash, put the printed hash in `public/_headers` in place of the old fit script hash and rerun.
- [ ] **Step 5: Run** `npm run build` and the goldens. Expected: unchanged.
- [ ] **Step 6: Browser test** in `tests/browser/flyer.spec.js`: `a size nudge of 1 draws the title larger and still inside its fit box` (title font size bigger than without the nudge; `inspectPage` reports no problem).
- [ ] **Step 7: Commit** `feat(engine): checked nudges for headline size, accent and image position`.

### Task 3: Editor state: history and selection model

**Files:**
- Create: `studio/editor/history.js`, `studio/editor/paths.js`
- Test: `tests/editor-history.test.mjs`

**Interfaces:**
- Produces: `createHistory(initial: object, { limit = 100 } = {}) => { current(): object, push(brief: object, { coalesce?: string }): void, undo(): object|null, redo(): object|null, canUndo(): boolean, canRedo(): boolean }` (structured clones; consecutive pushes with the same `coalesce` key within 1200 ms merge into one step). `getPath(brief, path)`, `setPath(brief, path, value) => brief` (returns a new brief; empty string or empty array deletes the key), `slotOf(path) => 'text' | 'image' | 'list-item'` in `paths.js`.

- [ ] **Step 1: Write the failing tests**: `undo returns the previous brief and redo the next`; `typing pushes with the same coalesce key merge into one undo step`; `a push after undo drops the redo branch`; `setPath writes speakers[1].name and deletes title when set to ""`; `slotOf('speakers[0].photo') is image and slotOf('highlights[2]') is list-item`.
- [ ] **Step 2: Run** `node --test tests/editor-history.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** both modules.
- [ ] **Step 4: Run** the test and `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(studio): editor history and brief paths`.

### Task 4: The canvas, the selection overlay and in-place text editing

**Files:**
- Create: `studio/editor/canvas.js`, `studio/editor/overlay.js`, `studio/editor/editor.css` (imported by `studio/studio.css`)
- Modify: `studio/index.html` (workspace layout: top bar, left rail with Looks, Brief, Images tabs, canvas, inspector), `studio/main.js` (wire the canvas to the selected treatment's frame and to history), `studio/ui/previews.js` (expose the selected frame; keep `frame(id)`)
- Test: `tests/browser/editor.spec.js`

**Interfaces:**
- Consumes: `createHistory`, `getPath`, `setPath`, `slotOf` (Task 3); `data-edit` tags (Task 1).
- Produces: `createCanvas(root: HTMLElement, { onSelect(path: string|null): void, onCommitText(path: string, text: string): void }) => { show(frame: HTMLIFrameElement): void, select(path: string|null): void, refresh(): void }`. The overlay draws one outline per `[data-edit]` box from the iframe (scaled by the stage transform), hover and selected states, red outline with the check's message for a region `inspectPage` reports; Tab and Shift+Tab move the selection in reading order; Enter or double-click starts editing a text region (`contenteditable="plaintext-only"` on the frame element, removed on commit); Enter commits, Escape cancels; commit calls `onCommitText`.
- `window.__studio.select(path)` and `window.__studio.selected()` for tests.

- [ ] **Step 1: Write the failing browser tests**: `clicking the title on the canvas selects it and typing replaces it in the brief` (open `?starter=flyer`, click the region `[data-edit="title"]` via the overlay, press Enter, type `Robotics night`, press Enter; `window.__studio.brief().title === 'Robotics night'` and the rebuilt frame shows it); `Escape cancels an edit`; `Tab walks the regions in reading order`; `the exported PNG's piece html carries no editor outline or contenteditable` (export, then check the frame's html has no `contenteditable` and the studio overlay is not in the frame).
- [ ] **Step 2: Run** `npx playwright test editor --project=chromium`. Expected: FAIL.
- [ ] **Step 3: Implement** the layout, `canvas.js`, `overlay.js` and wiring; Looks tab lists the treatments as live thumbnails (today's preview cards, smaller); clicking one makes it the canvas.
- [ ] **Step 4: Run** the editor spec, then `npm run test:browser:quick -- --project=chromium`. Expected: PASS (update older studio specs only where they assert the removed grid layout, keeping their intent).
- [ ] **Step 5: Commit** `feat(studio): canvas with click to edit in place`.

### Task 5: The inspector: nudges, images and lists

**Files:**
- Create: `studio/editor/inspector.js`
- Modify: `studio/main.js`, `studio/editor/editor.css`, `studio/ui/uploads.js` (open a slot's upload from the inspector; focal drag on the canvas)
- Test: `tests/browser/editor.spec.js`

**Interfaces:**
- Consumes: `nudgeSpec`, `accentChoices`, `checkNudges` (Task 2); canvas `select` (Task 4); history.
- Produces: `createInspector(root, { onBrief(next: object, coalesce?: string): void, openUpload(slot: string): void }) => { show(path: string|null, brief: object, ctx: { piece, template, treatment, ground, profile }): void }`. Text: size minus and plus (only for declared paths), accent swatches (only when declared); a note when the field is left out to fit. Image: Replace, Remove, Top, Centre, Bottom, and a drag handle on the canvas for the focus point. List item: Earlier, Later, Remove, Add (speakers keep the protocol sort). Nothing selected: the brief form.

- [ ] **Step 1: Write the failing browser tests**: `A+ on the title sets nudges.size.title to 1 and the title draws larger`; `an accent swatch sets nudges.accent and only approved accents are offered`; `Later on speaker 1 swaps speakers 1 and 2`; `Top on the photo sets nudges.position.photo to top`; `Ctrl+Z after A+ removes the nudge`.
- [ ] **Step 2: Run** the spec. Expected: FAIL.
- [ ] **Step 3: Implement** the inspector; a small floating toolbar beside the selected region repeating its two main actions (size step for text, Replace for images); undo and redo buttons and keys in the top bar; one Download menu there (the piece's formats, through the existing export, refused with reasons when the piece has problems); and the brand status badge (On brand, or the count of problems; clicking a problem selects its path when it has one).
- [ ] **Step 4: Run** the spec and the quick suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat(studio): inspector with nudges, images and lists, undo and redo`.

### Task 6: Phones, both themes, reduced motion and the docs

**Files:**
- Modify: `studio/editor/editor.css`, `studio/editor/inspector.js` (bottom sheet under 760 px), `docs/site-look.md` (a Studio editor section), `README.md` (the studio section)
- Test: `tests/browser/editor.spec.js`, `tests/browser/studio.spec.js` (layout at 375, 650, 1440 in both themes)

- [ ] **Step 1: Write the failing tests**: `on a phone, tapping a region opens the inspector as a bottom sheet and Escape closes it`; `the editor has no horizontal scroll at 375, 650 and 1440 in both themes`; `with reduced motion the editor runs no animations`; `the studio text meets AA in both themes`.
- [ ] **Step 2: Run** them. Expected: FAIL where layout is unfinished.
- [ ] **Step 3: Implement** the phone layout and fix what the tests find; check screenshots at full size at 375, 650 and 1440 in both themes.
- [ ] **Step 4: Run** every gate: `npm run check`, `npm test`, `npm run test:browser:quick`, goldens, `npm run test:render`, `npm run build`, `npm run check:build`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(studio): phone sheet, themes and the editor docs`, then `git push origin studio-editor` and open a draft PR into `main` (based on PR #5).

### Task 7 (Phase 2, before the PR leaves draft): posters, certificates and slide covers

**Files:** `engine/pieces/{poster,certificate,slide}/*.js`, `tests/edit-tags.test.mjs` (extend the piece list), `engine/pieces/registry.js` (their nudges)

- [ ] **Step 1:** Extend both edit-tag tests to `poster`, `certificate`, `slide`. Run: FAIL.
- [ ] **Step 2:** Tag their fields; declare their nudges (title size; accent where drawn; photo position on the slide speaker).
- [ ] **Step 3:** Run `npm test`, the goldens and the editor spec on a poster and a certificate. Expected: PASS, goldens unchanged.
- [ ] **Step 4: Commit** `feat(engine): tag posters, certificates and slide covers for the editor`, push, mark the PR ready.
