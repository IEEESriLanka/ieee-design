# OU themes and flyer concept comp sheet: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the four official unit themes (YP, WIE, SIGHT, Life Members) to every master piece,
document, deck and web token set. Then render a comp sheet of the 15 candidate flyer concepts in
three themes, so Sachintha can keep, change or drop each one before any concept enters the engine.

**Architecture:** Each theme is a new accent family in `engine/profiles/ieee-master/accents.js`,
with a new `second` role. The existing hex swap (`applyMasterPaletteCss`) carries a theme into every
existing treatment, and the theme's second colour replaces IEEE Cyan. The engine also writes the
theme as CSS custom properties (`--t-*`) on master pieces, ready for the concepts. The comp sheet is
a standalone harness: one small module per concept, rendered by Playwright into
`output/comp-sheet/`. It stays outside the engine until the gate.

**Tech Stack:** plain ES modules, `node --test`, Playwright, the kit's existing scripts.

**Spec:** `docs/superpowers/specs/2026-12-08-ou-themes-concepts-checker-design.md`. Read
sections 3, 5 and 6 before starting. Parts 3 and 4 (skills and checker) are outlined at the
end and get their own plans after their gates.

## Global Constraints

- Zero em or en dashes in any file you touch (`node scripts/dash-guard.mjs` is in `npm run check`).
- No prizes on award pieces. In samples and comps, write no cash amounts and no "win".
- Print safety on every comp and every theme value: no `rgba()`, `opacity` below 1, `blur`,
  `filter`, `backdrop-filter`, `mask`, `mix-blend-mode`, `box-shadow` or `text-shadow`. Glows
  are radial gradients between opaque colours that end exactly on the ground colour.
- Never redraw, stretch or recolour a logo. Comps use `samples/assets/sample-unit-logo*.png` in
  a logo slot sized by height with `width: auto`.
- No IEEE or AG logo files enter the repository (`docs/design.md` section 6).
- Every text pair a theme sets passes WCAG AA, at least 4.5:1.
- The six existing palettes (`blue`, `teal`, `purple`, `green`, `orange`, `red`) keep every
  value they have today, so existing goldens stay pixel-identical.
- Master graphics use Open Sans. No new font ships.
- Work only in the worktree `IEEE-Web/ieee-design-flyers`. Work on a branch, never on `main`.
  Push a branch and open a PR. Never merge.
- Commits carry no `Co-Authored-By` trailer and no "Generated with" line (Sachintha's standing rule).
- Inspect every rendered image at full resolution before you show it.
- The fnm shell hook prints an error line in this directory on every command. Ignore it.

## Review Focus

1. **Text in a theme colour on a pale ground.** A treatment that sets `#00629B` text on
   `#E6EFF5` becomes LM `#007377` on `#E6F1F1`, at 4.90:1. Task 1 maps every master text pair
   through the swap and asserts at least 4.5:1 for each new theme.
2. **The second colour used as text.** SIGHT orange on white is 2.96:1. Task 3 asserts that
   `#00B5E2` appears in no `color:` declaration in any master CSS, so the swap never turns
   the second colour into text.
3. **Old briefs with `palette: "purple"`.** They must render exactly as before. Task 1 freezes
   the six existing families in the test.
4. **A brief link with a theme id, opened by an older cached studio, or a typo such as
   `"YP"`.** Validation must reject the bad value with the list of valid ids, and must not fall
   back silently. Task 2 adds the case.
5. **The deck PPTX export in a new theme.** PowerPoint theme colours come from
   `resolveMasterAccent`, not the CSS swap. Task 3 asserts that `buildThemeXml` carries the
   second colour as `accent2`.

---

## Part 1: OU themes (branch `ou-themes-flyer-concepts`, PR 1)

### Task 0: Commit the spec and this plan

- [ ] **Step 1:** In the worktree, check the branch with `git branch --show-current`. Expected:
  `ou-themes-flyer-concepts`.
- [ ] **Step 2:** Run `node scripts/dash-guard.mjs`. Expected: no findings.
- [ ] **Step 3:** Commit `docs/superpowers/specs/2026-12-08-ou-themes-concepts-checker-design.md`
  and this plan with the message `docs: OU themes, concept library and flyer checker design and plan`.
  Change the spec's Status line to "approved by Sachintha, 2026-12-08" first.

### Task 1: The four theme families and the `second` role

**Files:**
- Modify: `engine/profiles/ieee-master/accents.js`
- Modify: `tests/master-accents.test.mjs`
- Create: `tests/theme-sources.test.mjs`
- Modify: `docs/sources.md` (a new "Unit themes" section)

**Interfaces:**
- Produces:
  - `ACCENT_IDS` = `['blue','teal','purple','green','orange','red','yp','wie','sight','lm']`.
  - `UNIT_THEME_IDS` = `['yp','wie','sight','lm']`.
  - Every family has a `second` field.
  - The new families also have `logoPage` (a URL string).
  - `themeCssVars(paletteId) => string`.

- [ ] **Step 1: Write the failing tests** in `tests/master-accents.test.mjs`. Keep the two
  existing tests. Update the first test's `assert.deepEqual(Object.keys(MASTER_ACCENTS), ACCENT_IDS)`
  only if needed. Add the following:

  - `test('the six existing families are unchanged')`. A literal `FROZEN` object holds today's
    six families, copied from the current file without `second`. Assert
    `const { second, logoPage, ...rest } = MASTER_ACCENTS[id]` equals `FROZEN[id]`.
  - `test('every family has a second colour equal to its hairline')`:
    `MASTER_ACCENTS[id].second === MASTER_ACCENTS[id].hairline` for all ten.
  - `test('unit themes carry the official colours')`, with exact values:

    | id | primary | deep | second |
    |---|---|---|---|
    | `yp` | `#00629B` | `#002855` | `#00843D` |
    | `wie` | `#772583` | `#4B1454` | `#78BE20` |
    | `sight` | `#00629B` | `#002855` | `#E87722` |
    | `lm` | `#007377` | `#00484B` | `#E87722` |

  - `test('unit themes pass every master text pair through the palette swap')`. For each id in
    `UNIT_THEME_IDS`, map each `[fg, bg]` in `profile.textPairs` (import `profile` from
    `engine/profiles/ieee-master/profile.js`) with
    `swap = (name) => applyMasterPaletteCss(profile.tokens[name], id)`. Assert
    `contrast(swap(fg), swap(bg)) >= 4.5`. Also assert `tint20` on each of the 5 `glowDark`
    stops, and `deep` on each of the 2 `glowLight` stops, at 4.5:1 or more.
  - `test('the swap maps IEEE Cyan to the second colour for unit themes')`. Assert
    `applyMasterPaletteCss('.a{border:3px solid #00B5E2}', 'yp')` includes `#00843D`, and that
    `applyMasterPaletteCss(x, 'blue') === x` still holds.
  - `test('themeCssVars writes the theme as custom properties')`.
    `themeCssVars('wie')` includes `--t-primary: #772583;`, `--t-deep: #4B1454;` and
    `--t-second: #78BE20;`. `themeCssVars(undefined)` includes `--t-primary: #00629B;`.
  - `test('unit themes name an official logo page')`. Each `logoPage` matches `^https://`.

- [ ] **Step 2:** Run `node --test tests/master-accents.test.mjs`. Expected: FAIL, because
  `UNIT_THEME_IDS` and `themeCssVars` are not exported.

- [ ] **Step 3: Implement in `accents.js`.**
  - Add `second` to the six existing families, set to the same hex as their `hairline`.
  - Change only two existing strings: blue `units` becomes
    `'Student Branches, Sections, ComSoc'`, and purple `units` becomes
    `'Photonics, Education Society'`. These two edits are text, not colour. The FROZEN test
    holds the new strings.
  - Append four families with these exact values:

    | role | `yp` | `sight` | `wie` | `lm` |
    |---|---|---|---|---|
    | name | `IEEE Young Professionals` | `IEEE SIGHT` | `IEEE Women in Engineering` | `IEEE Life Members` |
    | units | `Young Professionals (YP)` | `SIGHT groups` | `WIE Affinity Groups` | `Life Members (LM) Affinity Groups` |
    | primary / deep | as the table in Step 1 | | | |
    | hairline = second | `#00843D` | `#E87722` | `#78BE20` | `#E87722` |
    | onLight | `#00629B` | `#00629B` | `#772583` | `#007377` |
    | onDark | `#CCE0EB` | `#CCE0EB` | `#E4D3E6` | `#D9EAEB` |
    | tint10 | `#E6EFF5` | `#E6EFF5` | `#F1E9F3` | `#E6F1F1` |
    | tint20 | `#CCE0EB` | `#CCE0EB` | `#E4D3E6` | `#D9EAEB` (15 per cent, so the labels on primary pass AA) |
    | surfaceDark | `#003566` | `#003566` | `#581962` | `#005558` |
    | borderDark | `#1C5C8E` | `#1C5C8E` | `#6C2177` | `#00686C` |
    | footerDark | `#001D3D` | `#001D3D` | `#3C1043` | `#003A3C` |
    | glowDark | blue's five | blue's five | `#70227C #631D6E #571961 #681F73 #5C1A66` | `#006D70 #006063 #005457 #006468 #00585C` |
    | glowLight | blue's two | blue's two | `#EBDEEC #F7F2F8` | `#D9EAEB #F0F7F7` |
    | logoPage | `https://brand-experience.ieee.org/download/ieee-young-professionals-logos/` | `https://sight.ieee.org/groups/resources/` | `https://brand-experience.ieee.org/guidelines/sub-brand-resources/wie` | `https://life.ieee.org/about/ieee-life-members-brand/` |

  - YP and SIGHT reuse blue's values on purpose. Their only visible change in an existing
    treatment is the second colour.
  - Export `UNIT_THEME_IDS`.
  - `themeCssVars(paletteId)` resolves through `resolveMasterAccent`. It returns one line of
    declarations, in this order: `--t-primary`, `--t-deep`, `--t-second`, `--t-on-light`,
    `--t-on-dark`, `--t-tint10`, `--t-tint20`, `--t-surface-dark`, `--t-border-dark`,
    `--t-footer-dark`, `--t-glow-dark-0` to `-4`, `--t-glow-light-0` and `-1`. Each one is
    written as `name: #HEX;`.
  - Update the header comment, which says "official 10-20% tints". Say that LM's tint20 is at
    15 per cent.

- [ ] **Step 4:** Run `node --test tests/master-accents.test.mjs`. Expected: PASS.

- [ ] **Step 5: Write `docs/sources.md` "Unit themes (`ieee-master` palettes)".**
  - The section has a table with the header
    `| Theme | Role | Hex | Official name | Source | Page |`.
  - Add one row per official colour: `primary` and `second` for all four themes, and `deep`
    for `yp` and `sight`. WIE's and LM's deep shades are derived, so give them no row. Say so
    under the table.
  - Read the page numbers from the local PDFs in `Downloads/IEEE/2026/Branding/AG-official/`:
    `yp-guidelines.pdf` (the colour palette page), `wie-guidelines.pdf` (page 10) and
    `ht-guidelines.pdf` (the SIGHT identifiers page).
  - LM's source is the official wordmark pack `20-LM_013_Life_Members_Wordmark_Versions.zip`
    from `life.ieee.org/about/ieee-life-members-brand/`, with Page `wordmark files (PMS 322, 1585)`.
  - Add each guide's URL, file name, size in bytes and SHA-256, the way the Geographic
    Communities row does. Compute them with `sha256sum`.

- [ ] **Step 6: Write `tests/theme-sources.test.mjs`.**
  - Parse the rows under the "Unit themes" header in `docs/sources.md`.
  - `test('every unit theme colour matches docs/sources.md')`: for each row,
    `MASTER_ACCENTS[theme][role] === hex`. Every row has a non-empty Page cell.
  - `test('every unit theme has a sourced primary and second')`: the set of `theme|role`
    pairs includes `primary` and `second` for every id in `UNIT_THEME_IDS`.
  - Run `node --test tests/theme-sources.test.mjs`. Expected: PASS.

- [ ] **Step 7: Commit** with the message `feat(themes): YP, WIE, SIGHT and LM accent families with a second colour`.
  - `npm test` still fails in `tests/skills.test.mjs` and `tests/web-standards.test.mjs`,
    which enumerate the palettes. Task 2 fixes them.
  - Do not push until Task 2 is green.

### Task 2: Every list of palettes knows the four themes

**Files:**
- Modify: `engine/brief.schema.json:15-18`, `engine/document.schema.json:15-18` and `engine/deck.schema.json:22-25`
- Modify: `web/standards.js` (`DARK_LINK_HEX`) and `web/tokens.css`
- Modify: `skills/ieee-graphics.md:69-71`, `skills/ieee-slides.md` (Palette table, from line 45),
  `skills/ieee-web.md` (Palette table, from line 38) and `skills/ieee-documents.md` (wherever it lists palettes)
- Modify: `site/guides/slide-deck.md:33`, `site/guides/website.md:48`, `site/guides/claude-ai.md:33` and `site/get-the-kit.md:104`
- Modify: `scripts/review-sheet.mjs` (`unitTitles`)
- Test: `tests/master-accents.test.mjs`, the existing `tests/skills.test.mjs` and the existing `tests/web-standards.test.mjs`

**Interfaces:**
- Consumes: `ACCENT_IDS`, `MASTER_ACCENTS` and `UNIT_THEME_IDS` from Task 1.

- [ ] **Step 1: Write the failing test.** In `tests/master-accents.test.mjs`, add
  `test('brief, document and deck schemas list exactly ACCENT_IDS')`. Read the three schema
  files and `deepEqual` each `properties.palette.enum` with `ACCENT_IDS`. Also add
  `test('a mistyped palette is refused with the valid list')`:
  `validateBriefShape({ ...minimalFlyerBrief, palette: 'YP' })` has an error matching
  `/palette must be one of blue, .*yp, wie, sight, lm/`. Build `minimalFlyerBrief` from
  `samples/ieee-master/flyer-event.json`.
- [ ] **Step 2:** Run `node --test tests/master-accents.test.mjs`. Expected: FAIL on the schemas.
- [ ] **Step 3: Update the three schema enums and their descriptions.** In each description,
  name the new themes: `yp` Young Professionals, `wie` Women in Engineering, `sight` SIGHT,
  `lm` Life Members. Also change `purple` to Photonics and the Education Society.
- [ ] **Step 4: Update the web tokens.**
  - `DARK_LINK_HEX` gets `yp: '#6EC8F5'`, `sight: '#6EC8F5'`, `wie: '#E59CE8'` and `lm: '#5CE1E6'`.
  - Add four `:root[data-palette="<id>"]` blocks to `web/tokens.css`, after `red`, with the
    same properties as the `teal` block:
    - `--surface` tint10, `--surface-alt` tint20, `--brand` primary, `--brand-deep` deep;
    - `--accent` second, `--headline-accent` onLight, `--link` onLight;
    - `--btn-bg` primary, `--cta-primary-bg` deep, `--focus-ring` onLight;
    - `--glow-a` glowLight[0], and `--glow-b` as yp `#E6F3EC`, wie `#F2F8E9`,
      sight `#FDF1E9`, lm `#FDF1E9`;
    - `--band-bg` footerDark, `--band-card` surfaceDark, `--band-border` borderDark,
      `--band-muted` onDark, `--band-accent` second.
  - Add four dark lines in the style of line 222, with `--glow-a` as yp and sight `#0A335C`,
    wie `#45144F` and lm `#064247`.
  - Extend the comment list on line 6.
- [ ] **Step 5: Update the skill and site text.**
  - In each skill Palette table, add the four rows after `red`, in `ACCENT_IDS` order:
    primary / deep, accent (the second colour) or dark link, and the units. Mark `purple` as
    "Photonics, Education Society (WIE now uses `wie`)".
  - In `ieee-graphics.md`, change the palette sentence to add: `yp` for Young Professionals,
    `wie` for Women in Engineering, `sight` for SIGHT, `lm` for Life Members, and `purple`
    for Photonics and Education.
  - Change the site guides the same way. In `claude-ai.md` and `get-the-kit.md`, change
    "purple palette" / "purple WIE palette" to "wie theme".
  - Add four `unitTitles` rows to `scripts/review-sheet.mjs`:
    - yp: `YP Career Clinic 2027`, `IEEE Young Professionals Affinity Group`;
    - wie: `WIE Leadership Summit 2027`, `IEEE WIE Affinity Group`;
    - sight: `Clean Water Build Day`, `IEEE SIGHT Group`;
    - lm: `Life Members Heritage Lecture`, `IEEE Life Members Affinity Group`.
- [ ] **Step 6: Rebuild the adapters.** Run `npm run build:adapters`, then
  `npm run check:adapters`. Expected: the check reports no drift.
- [ ] **Step 7:** Run `npm test` and `npm run check`. Expected: all pass, 0 dash findings.
- [ ] **Step 8: Commit** with the message `feat(themes): offer the unit themes in schemas, web tokens, skills and guides`.

### Task 3: Theme custom properties on pieces, and every piece in every theme

**Files:**
- Modify: `engine/pieces/index.js:236-245` (the `:root` line)
- Create: `tests/unit-themes.test.mjs`

**Interfaces:**
- Consumes: `themeCssVars` and `UNIT_THEME_IDS` from Task 1.
- Produces: every master piece's `:root` carries the `--t-*` properties. Part 2's concept CSS
  reads them.

- [ ] **Step 1: Write the failing tests** in `tests/unit-themes.test.mjs`.
  - `test('every master sample builds in every unit theme')`. For each
    `samples/ieee-master/<piece>-*.json` and each theme, call
    `buildPiece({ brief: { ...brief, palette }, treatment, size, profile: 'ieee-master', assets })`
    for every treatment that `availableTreatments(brief, profile, logoFiles, assets)` marks ok.
    Take `assets` from `sampleAssets(briefFile, brief)` in `tests/helpers/samples.mjs`, the way
    `tests/flyer.test.mjs` does. Assert:
    - the HTML includes the theme's `--t-second: <hex>;`;
    - when the piece CSS contains `#00B5E2`, the HTML includes the second hex and not `#00B5E2`.
  - `test('a section piece carries no theme properties')`: a Section sample's HTML does not
    include `--t-primary`.
  - `test('IEEE Cyan is never a text colour in master CSS')`. For every
    `engine/pieces/*/*.css`, `engine/documents/*.css` and `engine/slides/**/*.css` file, no
    declaration matching `/(^|[;{\s])color\s*:\s*#00B5E2/i`.
  - `test('documents and decks build in every unit theme')`. Use
    `samples/ieee-master/document-*.md` and `deck-showcase.md` with `palette` set, through
    `parseDocument`/`buildDocument` and `parseDeck`/`buildDeck`, the way the review sheet does.
    Each builds with no thrown error and its HTML contains the theme primary.
  - `test('the PPTX theme carries the second colour as accent2')`. Call `buildThemeXml`; export
    it from `engine/slides/pptx.js` if it is not exported. For `sight`, assert the result
    includes `<a:accent2><a:srgbClr val="E87722"/>`.
- [ ] **Step 2:** Run `node --test tests/unit-themes.test.mjs`. Expected: FAIL on `--t-second`.
- [ ] **Step 3: Write the properties.** In `buildPiece`, for `profile.id === 'ieee-master'`
  only, append `themeCssVars(brief.palette)` inside the existing `:root { ... }` declaration
  list. Section pieces are unchanged.
- [ ] **Step 4:** Run `node --test tests/unit-themes.test.mjs` and then `npm test`. Expected: PASS.
- [ ] **Step 5: Check the goldens.** Run `npm run test:browser -- --grep @goldens`. Expected:
  every existing golden passes. The custom properties change no pixel.
- [ ] **Step 6: Commit** with the message `feat(themes): write theme custom properties on master pieces`.

### Task 4: Studio picker and logo help per theme

**Files:**
- Modify: `studio/ui/brief-form.js:262-274` (`paletteSelectHtml`)
- Modify: `studio/ui/uploads.js:138-141` (the master logo hint)
- Test: `tests/studio-facts.test.mjs` (unit) and `tests/browser/studio.spec.js`

**Interfaces:**
- Consumes: `MASTER_ACCENTS[id].logoPage` and `UNIT_THEME_IDS`.
- Produces: `logoHintText(paletteId: string|undefined) => string`, exported from `studio/ui/uploads.js`.

- [ ] **Step 1: Write the failing unit tests.**
  - `paletteSelectHtml('ieee-master', 'wie')` contains `<optgroup label="Affinity groups and programmes">`.
    It has 4 options, `wie` is selected, and the label reads `Unit colours`.
  - `logoHintText('yp')` contains `https://brand-experience.ieee.org/download/ieee-young-professionals-logos/`.
  - `logoHintText('teal')` equals today's hint text unchanged.
- [ ] **Step 2: Write the failing browser test.** In `studio.spec.js`, load the
  `flyer-event` sample, select `yp` in `#tb-palette`, and wait for the previews. The first
  preview frame's HTML contains `--t-second: #00843D`. The logo section's hint contains the
  YP link.
- [ ] **Step 3:** Run them. Expected: FAIL.
- [ ] **Step 4: Implement the picker and the hint.**
  - The picker label is `Unit colours`.
  - The options are grouped. `Chapters and societies` holds the first six ids; `Affinity
    groups and programmes` holds `UNIT_THEME_IDS`. The option text stays `name (units)`.
  - `logoHintText` returns today's text. For a unit theme, it adds:
    `Official <name> logo files: <a href="<logoPage>" target="_blank" rel="noopener">the download page</a>.`
  - Re-render the logo slot when the palette changes, if the studio does not already.
- [ ] **Step 5:** Run `npm test` and `npm run test:browser -- tests/browser/studio.spec.js`. Expected: PASS.
- [ ] **Step 6: Commit** with the message `feat(studio): unit colour picker groups and per-theme logo help`.

### Task 5: Theme samples, review sheet and Gate 1

**Files:**
- Create the following samples, each a copy of the existing sample for that template with
  `palette` set and copy rewritten for the unit:
  - `samples/ieee-master/flyer-yp.json` (event), with title `YP Career Clinic 2027`;
  - `samples/ieee-master/flyer-wie.json` (person), with the WIE keynote speaker and
    `person-cutout.png`;
  - `samples/ieee-master/flyer-sight.json` (event), with title `Clean Water Build Day`;
  - `samples/ieee-master/flyer-lm.json` (award), with title `Life Members Service Recognition`.
    It names the award as the hero and mentions no prize.
- Modify: `docs/approvals.md` (rows only after Sachintha's approval)
- Create: `tests/goldens/flyer/...` (written by `npm run goldens:update`, only after approval)

- [ ] **Step 1:** Write the four samples. Use only `samples/assets/` files, and invent no
  real person's name. Run `npm test`. Expected: PASS. The catalog now lists the entries:
  - `event-yp`, `person-wie`, `event-sight` and `award-lm` (`scripts/approvals.mjs`
    `approvalTemplate`);
  - each at 3 treatments and 2 sizes, so 24 entries.
- [ ] **Step 2:** Run `npm run sheet -- flyer`. Open the sheet at full resolution and check
  every theme entry yourself:
  - the second colour shows on the hairlines and rings;
  - no text is in the second colour;
  - glows end cleanly on the ground.
  Fix the theme values, not the treatments, if something is wrong.
- [ ] **Step 3: Check usage.** Call `get_usage`. Stop and tell Sachintha if the 5-hour window
  is at 80 per cent or more, or the weekly window at 85 per cent or more.
- [ ] **Step 4: Push and open the PR.** Push the branch. Open PR 1 titled
  `OU themes: YP, WIE, SIGHT and Life Members`. The body lists:
  - the theme table;
  - the WIE move from `purple`;
  - that the six existing palettes are unchanged;
  - the 24 theme entries waiting for approval.
  No "Generated with" line. CI `browser` fails on the 24 unapproved goldens by design (the
  goldens spec says so); say this in the PR body.
- [ ] **Step 5: Gate 1.** Send Sachintha the review sheet with SendUserFile and ask:
  "Approve the four themes on the existing treatments, or change a colour?" Wait for the answer.
- [ ] **Step 6: Record the approvals.** After approval, add the 12 rows to
  `docs/approvals.md` exactly as given: flyer, ieee-master, each of `event-yp`, `person-wie`,
  `event-sight` and `award-lm`, each with its 3 treatments, today's date and
  `Sachintha Wickramasinghe`.
- [ ] **Step 7: Write the goldens.** Run `npm run goldens:update`, then
  `npm run test:browser`. Expected: PASS.
- [ ] **Step 8: Commit** with the message `test(themes): approved goldens for the four unit themes`.
  Push, and confirm that CI `check` and `browser` are green. Do not merge.

**Revision, 2026-12-08, after Gate 1 feedback.** Sachintha's verdict on the sheet: the
existing layouts are not enough, the themes need all their official colours (YP orange as
well as green), and the designs and alignments must reach the bar of the hand-made pieces.
So Steps 6 to 8 wait. PR 1 stays open, and its theme goldens are approved only after the
concepts (Tasks 6 to 9) set the new bar. Task 5b adds the third colour.

### Task 5b: A third official colour per theme

**Files:** `engine/profiles/ieee-master/accents.js`, `engine/pieces/flyer/flyer.css` (the
`@profile ieee-master` part only) and its regenerated `styles.js`, `docs/sources.md`,
`tests/master-accents.test.mjs`, `tests/theme-sources.test.mjs` and `tests/unit-themes.test.mjs`.

**Interfaces:**
- Produces: every family has `third`. `themeCssVars` writes `--t-third`, and for unit themes
  also writes `--t-mark2: <third>;`.

- [ ] **Step 1: Write the failing tests.**
  - The `third` values are: yp `#E87722` (YP Orange, PMS 158); sight `#BA0C2F` (Red, from the
    HT guide's SIGHT page); wie `#00629B` (IEEE Blue, WIE guide page 10); lm `#E87722`. LM has
    only two official colours, so its third repeats its second.
  - The six existing families have `third` equal to `second`.
  - `themeCssVars('yp')` includes `--t-third: #E87722;` and `--t-mark2: #E87722;`.
    `themeCssVars('blue')` includes no `--t-mark2`.
  - Add a `docs/sources.md` row for yp `third`, sight `third` and wie `third`, each with its
    page. `theme-sources` requires a `third` row for yp, sight and wie.
  - In the built yp flyer, the ticks rule reads `var(--t-mark2`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Add `third` to every family.
  - `themeCssVars` appends `--t-third` after `--t-second`, and appends `--t-mark2` after
    `--t-mark` for unit themes only.
  - In the master flyer CSS, `.ticks li::before` becomes
    `var(--t-mark2, var(--t-mark, #00629B))`.
  - Regenerate `styles.js`.
  - The FROZEN test still holds: strip `third` like `second`.
- [ ] **Step 4: Run the checks.** Run `npm test` and `npm run check`, then
  `npx playwright test tests/browser/goldens.spec.js --grep flyer`. Expected: every existing
  golden passes. The new theme entries fail only as not yet approved.
- [ ] **Step 5: Commit** with the message `feat(themes): a third official colour per unit theme`.

---

## Part 2, first step: the concept comp sheet (branch `flyer-concept-comps`, from `ou-themes-flyer-concepts`)

The comps are design exploration, not engine code. The harness is shaped like an engine builder,
so the kept concepts port directly in Part 2's own plan.

**The quality bar (revision after Gate 1).** Every comp must stand next to these hand-made
pieces and not look basic. Each comp's implementer opens them at full resolution before
starting. They are in `Downloads/IEEE/2026/IEEE-Web/ieee.lk---revamp/output/`:
- `r10-leadership-2027/final/exports/01-heshan-mallawaarachchi-rsr-2027-1080x1350.png`
- `ypsl-hall-of-fame-2026/final/exports/ypsl-hall-of-fame-2026-1080x1350.png`
- `cqm-workshop-2026/exports/cqm-workshop-2026-1080x1350.png`
- `r10-recognition-2026/final/exports/`

What makes them work:
- **One composed scene.** Each is a scene with depth: a giant background numeral, a framed
  object, a halo, a full-bleed band. It is never a stack of boxes.
- **Layered depth.** Opaque glows, fine rings, sparkles and confetti sit behind a crisp
  foreground.
- **A strict centre or edge axis.** Every element sits on it. There is no stray alignment,
  and no big empty area without a purpose.
- **A big type contrast.** A huge title against small, letter-spaced labels. A two-tone
  title is allowed: one line in the deep colour, the next in the primary.
- **The theme's colours together.** YP confetti is green, orange and blue together.

Comps may use `second` and `third` (via `--t-second`, `--t-third`) for accents and motifs.
The anti-goal still holds: one strong idea per comp.

- **Themes:** the default comp themes are `yp,wie,sight,lm`, plus `teal` when it is asked for.
- **Placeholders:** the comps use sample cut-outs and photos from `samples/assets`. The
  `person-cutout.png` placeholder is a grey silhouette, so judge the composition, not the
  person.
- **Model:** the concept tasks are design work, so their implementers run on the most
  capable model.

### Task 6: Comp harness

**Files:**
- Create: `comps/flyer-concepts/README.md` (what this folder is; not shipped by `site/build.mjs`)
- Create: `comps/flyer-concepts/starter.css` (the shared base: `.flyer` root, safe area, logo slot, type scale)
- Create: `comps/flyer-concepts/copy.json` (sample copy per theme and template)
- Create: `comps/flyer-concepts/index.js` (the concept registry)
- Create: `scripts/comp-sheet.mjs`
- Create: `tests/comps.test.mjs`

**Interfaces:**
- Produces:
  - Concept module shape `comps/flyer-concepts/<id>.js`:
    `export const concept = { id, name, idea, templates: string[], ground: 'dark'|'light'|'both', needs: string[], variants: number, css: string, render(ctx) => string }`.
    `ctx = { template, copy, theme /* a MASTER_ACCENTS family */, variant /* 0..variants-1 */, ground, logo /* URL */ }`.
  - `comps/flyer-concepts/index.js` exports `CONCEPTS` (an array of `concept`), in the
    spec's order.
  - `scripts/comp-sheet.mjs` takes `--themes yp,wie,sight,lm` (the default), `--concept <id>` and
    `--variant <n>`. It writes `output/comp-sheet/<concept>-<theme>[-v<n>].png` and
    `output/comp-sheet/index.html`.
  - `wrapComp(concept, ctx) => string`, exported from `scripts/comp-sheet.mjs`, returns a full
    HTML document. It contains:
    - `fontsCss` from `engine/fonts.js` for Open Sans;
    - `:root { --w: 1080px; --h: 1350px; <themeCssVars(theme.id)> }`;
    - `starter.css`, then `concept.css`, then `<div class="flyer g-<ground>">` with `render(ctx)`.

- [ ] **Step 1: Write the failing tests** in `tests/comps.test.mjs`. They loop over `CONCEPTS`
  and run on every concept added later.
  - Every concept has every field. `templates` is a subset of
    `['event','person','award','recap']` and `variants` is at least 2.
  - For every concept, each of its templates, each of `yp`, `wie`, `sight` and `lm`, and every variant,
    the result of `wrapComp` has:
    - no `PRINT_FORBIDDEN_PATTERNS` match (`web/standards.js`), checked over the whole
      document, not only `@media print`;
    - no match for `/\b(mask|mix-blend-mode|filter)\s*:/`;
    - no `findDashes` findings;
    - no colour hex outside the theme's family values, `#FFFFFF`, `#000000`, `#75787B`,
      `#F1F2F2` and `#D6D7D7`.
  - An award template's copy contains no `/\$|Rs\.?|LKR|cash|prize/i`.
  - `test('the seed is stable')`. `seedVariant({ title, template, palette }, variants)` returns
    the same number on every call and a number in `[0, variants)`. Export it from
    `comps/flyer-concepts/index.js`: FNV-1a 32-bit over
    `${title}|${template}|${palette}`, modulo `variants`. Part 2 moves it into the engine.
- [ ] **Step 2:** Run `node --test tests/comps.test.mjs`. Expected: FAIL (the module is missing).
- [ ] **Step 3: Implement the harness.**
  - Write `starter.css` from the master flyer base in `engine/pieces/flyer/flyer.css`: the
    `.flyer` box at `var(--w)` x `var(--h)`, 72 px side margins, and a 56 px bottom safe area.
    The logo slot is `.logo` at a 96 px height, with `width: auto`, and its clear space is
    half its height.
  - `copy.json` holds `yp`, `wie`, `sight`, `lm` and `teal`, each with `event`, `person`, `award` and
    `recap`, following the sample brief fields. Write realistic copy: a YP career clinic, a
    WIE leadership talk and a RAS build night. The award names are the hero, with no prizes.
    Use only `samples/assets` images.
  - `comp-sheet.mjs` launches Playwright Chromium at `deviceScaleFactor: 1` and writes each
    `wrapComp` document to `output/comp-sheet/html/`. It loads each one by `file://` URL and
    awaits `document.fonts.ready` and the images.
    - In the page it checks that no element of `.flyer` text overflows the flyer box, and that
      no text sits within 48 px of the bottom.
    - A failing comp is still screenshotted, with a red label in the sheet.
    - The sheet `index.html` is a grid with one row per concept and one column per theme.
      Each cell shows the 1080 x 1350 image at half size, linked to the full PNG, under the
      concept's name, idea and templates.
- [ ] **Step 4: Add `spotlight` as the first real concept** to prove the harness. It is
  spec 6.2 row 1:
  - the idea: light beams from above onto the title or the speaker;
  - dark ground, templates `event` and `person`;
  - variants: beam from the left or the right, and one beam or two;
  - beams are opaque linear-gradient wedges that end exactly on `--t-deep`, and the second
    colour appears once, as the beam's rim line.
  Run `node --test tests/comps.test.mjs`. Expected: PASS.
- [ ] **Step 5:** Run `node scripts/comp-sheet.mjs --concept spotlight`. Open the three PNGs at
  full resolution. Check the beams, the logo clear space and the safe area.
- [ ] **Step 6: Commit** with the message `feat(comps): flyer concept comp harness and the spotlight comp`.

### Task 7: Event concepts (rows 2 to 9)

**Files:** create `comps/flyer-concepts/<id>.js` for `event-pass`, `big-date`, `cover-story`,
`blueprint`, `route`, `floating-cards`, `photo-cover` and `split`, and register each in `index.js`.

**Interfaces:** consumes the concept shape and `wrapComp` from Task 6.

Each concept carries the one idea from spec 6.2 and these decisions:

| id | ground | variants (at least these) | the one accent in `second` | needs |
|---|---|---|---|---|
| `event-pass` | light | stub on the right or the bottom; notch shape round or square | stub perforation line | date, qr |
| `big-date` | both (render dark and light) | day numerals left or centred; month stacked or inline | the month word or the underline | a parseable date |
| `cover-story` | light | masthead top or left-vertical; cover photo full or framed | the cover-line rule | photo |
| `blueprint` | dark | grid 40 or 60 px; dimension line horizontal or vertical | dimension arrows | none |
| `route` | light | route curving left-to-right or top-to-bottom; 3 or 4 stops | the end ring | highlights (3 or 4) |
| `floating-cards` | light | feature card left or right; glow at top-left or top-right | the feature card's top bar | none |
| `photo-cover` | dark | title band at the top or the bottom; photo crop focus | the band's edge rule | photo |
| `split` | dark | diagonal rising or falling; split at 40 or 55 per cent | the split edge line | none |

- **Grid lines.** Blueprint's grid is drawn with opaque `repeating-linear-gradient` between
  `--t-deep` and a fixed mid shade. No transparency.
- **Floating cards.** Following the Finance Portal guide
  (`Downloads/IEEE/2026/Finance App/Guide/build/template/guide.css`), the "float" is a solid
  2 px offset block in `--t-tint20`, not a shadow.
- **Photo cover.** The title band is opaque `--t-deep`. Never put text over the photo
  directly.

- [ ] **Step 1:** Build and register the first four concepts (`event-pass`, `big-date`,
  `cover-story`, `blueprint`). Run `node --test tests/comps.test.mjs`. Expected: PASS.
- [ ] **Step 2:** Run `node scripts/comp-sheet.mjs` for those four, and look at all 12 PNGs, plus
  `big-date` light, at full resolution. Fix overflow, clear space and anything that reads
  as a template with swapped colours.
- [ ] **Step 3:** Commit with the message `feat(comps): event pass, big date, cover story and blueprint`.
- [ ] **Step 4:** Build and register the other four (`route`, `floating-cards`, `photo-cover`,
  `split`). Run the tests. Expected: PASS.
- [ ] **Step 5:** Run the sheet and check those at full resolution.
- [ ] **Step 6:** Commit with the message `feat(comps): route, floating cards, photo cover and split`.

### Task 8: Person, award and recap concepts (rows 10 to 15)

**Files:** create `comps/flyer-concepts/<id>.js` for `halo-portrait`, `quote`, `gallery-wall`,
`medal`, `photo-wall` and `contact-sheet`, and register each.

| id | templates | ground | variants (at least these) | the one accent in `second` | needs |
|---|---|---|---|---|---|
| `halo-portrait` | person, award | dark | ring arc from the upper-left or the upper-right; halo tight or wide | the single ring arc | cut-out |
| `quote` | person | light | quote mark top-left or behind; portrait round or square | the quote mark | `quote` copy, photo |
| `gallery-wall` | award | light | frame portrait or landscape; nameplate under or beside | the nameplate rule | photo |
| `medal` | award | dark | ribbon or medal detail; detail above or beside the award name | the ribbon or medal | none |
| `photo-wall` | recap | dark | 2 or 3 justified rows; title tile first or last | the title tile's rule | 4 to 8 photos |
| `contact-sheet` | recap | light | 3 x 2 or 4 x 2 frames; frame numbers top or bottom | the grease-pencil circle on one frame | 6 to 8 photos |

- **The award name is the hero** on `gallery-wall`, `medal` and the award render of
  `halo-portrait`. The recipient comes second. No prize appears.
- **Halo portrait** follows the R10 appointment poster
  (`ieee.lk---revamp/output/r10-leadership-2027`).
- **Gallery wall** follows the YP Hall of Fame piece (`output/ypsl-hall-of-fame-2026`).
- **Photo wall** follows the education wall (`output/education-collage-2026`). Rows are
  justified to the same height, and photos are cropped by content, not squashed.

- [ ] **Step 1:** Build and register `halo-portrait`, `quote` and `gallery-wall`. Run the tests,
  then the sheet, and check at full resolution.
- [ ] **Step 2:** Commit with the message `feat(comps): halo portrait, quote and gallery wall`.
- [ ] **Step 3:** Build and register `medal`, `photo-wall` and `contact-sheet`. Run the tests,
  then the sheet, and check at full resolution.
- [ ] **Step 4:** Commit with the message `feat(comps): medal, photo wall and contact sheet`.

### Task 9: The comp sheet and Gate 2

**Files:** create `comps/flyer-concepts/decisions.md` (the keep, change or drop record).

- [ ] **Step 1:** Run `node scripts/comp-sheet.mjs` for all 15 concepts in `yp`, `wie` and `teal`,
  then once more with `--variant 1`, so Sachintha sees that the variation is real. Expected:
  - 45 PNGs, plus the variant set;
  - no red labels;
  - `node --test tests/comps.test.mjs` passes.
- [ ] **Step 2:** Do the anti-goal pass yourself. Put the 15 `yp` comps side by side. Any two
  that share a skeleton, or any comp with more than one competing effect, gets one change
  before Sachintha sees it. Note what you changed in `decisions.md`.
- [ ] **Step 3: Check usage** (the same thresholds as Task 5).
- [ ] **Step 4: Gate 2.**
  - Commit, and push `flyer-concept-comps`.
  - Send `output/comp-sheet/index.html` and its PNGs with SendUserFile.
  - Ask Sachintha to mark each concept keep, change (with the one detail) or drop.
- [ ] **Step 5: Record the answer.** Write it in `decisions.md` as a table:
  `| concept | decision | detail | date |`. Commit with the message
  `docs(comps): concept decisions from the comp sheet review`.
  - Make the changes one detail at a time, re-render, and show each to Sachintha.
  - The kept list is Part 2's input.

---

## Later parts (each gets its own plan after its gate)

- **Part 2: concepts in the engine** (branch from main after PR 1 merges). This part covers:
  - the kept comps as master treatment ids, one id per ground;
  - `seedVariant` moved to the engine, the brief `variant` field in the schema, and validation;
  - `studio` "Try another variation";
  - review-sheet rows, approvals and goldens at both sizes;
  - `inspectPage` clean on every sample.
  This part may split into an event PR and a person, award and recap PR.
- **Part 3: skills.** This part covers:
  - the concept catalogue and theme mapping in `skills/ieee-graphics.md`;
  - the kit starter (promoted from `comps/flyer-concepts/starter.css`);
  - `npm run check:flyer -- <file.html>`, reusing the comp harness checks plus `inspectPage`;
  - the new `skills/ieee-flyer-check.md` with its logo reference in words;
  - rebuilt adapters;
  - Gate: the 8.3 skill score in Claude.ai and ChatGPT.
- **Part 4: website checker.** This part covers:
  - `scripts/logo-fingerprints.mjs` and `engine/references/logo-fingerprints.json`, with the
    non-reproduction test;
  - `tests/checker-corpus/` and `npm run test:checker`, first;
  - then `/check/` with local colour, size, logo and OCR checks;
  - vendored, lazily loaded pdf.js and Tesseract.js;
  - the rebuild hand-off.
  Gate: the 8.3 targets on both sets, and full-resolution checks at 375, 650 and 1440 px in
  light and dark.
