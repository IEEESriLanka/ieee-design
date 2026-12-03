# IEEE Design Kit, Plan 1: engine, studio and graphics. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working `design.ieee.lk` that turns a brief plus the user's own logos and photos into pixel-exact flyers, A4 posters, certificates, LinkedIn cards and slide covers, in the IEEE master brand or the Sri Lanka Section profile, with the same output from a local renderer and an `ieee-graphics` skill that writes the brief.

**Architecture:** Templates, tokens, rules and checks are plain ES modules in `engine/` with no Node APIs, so they run unchanged in the browser and in Node. The studio (`studio/`) imports the engine, renders each treatment into a fixed-size iframe, runs the in-page checks, and exports through one function. The local renderer (`render/`) drives the built studio in Playwright and calls that same export, so the two can never drift.

**Tech Stack:** Node 20+, ES modules with JSDoc types, Vite (studio build), `@playwright/test` (browser tests across Chromium, Firefox, WebKit), `node:test` (engine unit tests), `pixelmatch` + `pngjs` (golden comparison), `jspdf` (raster PDF for print pieces), Cloudflare Workers static assets (`wrangler`). The export library is chosen by the Task 2 spike.

**Spec:** `docs/design.md` in the kit repository (a copy of the approved `docs/superpowers/specs/2026-12-03-ieee-design-kit-design.md` from the ieee.lk repo). Roadmap: `docs/plans/roadmap.md`.

**Where this runs:** a clone of `IEEESriLanka/ieee-design` (public, empty). Engine source to port: `handbook/flyer/` and `handbook/brand/flyer-look.md` in the ieee.lk repository (private; read from a local checkout).

## Global Constraints

- Profiles: `ieee-master` (default) and `ieee-sri-lanka-section`. The Section look never appears on another unit's work.
- Piece sizes: flyer post 1080x1350 and story 1080x1920 (PNG); A4 poster 210x297 mm portrait and certificate A4 landscape 297x210 mm (PDF and PNG, PNG at 2x); LinkedIn card 1200x627 (PNG); slide cover 1920x1080 (PNG).
- Studio PDF for print pieces is a 300 dpi raster inside an A4 PDF; the local renderer also offers a vector PDF via Playwright `page.pdf`.
- One export path: `render/` opens the studio and calls the studio's export. It never builds its own HTML.
- Uploaded images never leave the browser. The brief travels in the URL fragment `#brief=<base64url JSON>`. No analytics that capture brief content or images.
- No IEEE master brand files in the repository. The Section's identifier files ship byte for byte from the official pack. Tests use a fake fixture logo reading "SAMPLE UNIT".
- Never recolour, stretch, crop or redraw a logo. No `whiteLogo`-style pixel painting.
- Partners: at most 6, on a white band, scaled to a common visual weight, always smaller than the IEEE identifier.
- Section award pieces refuse any prize, cash, plaque, trophy, fee waiver or other award instrument; the master profile warns.
- No blurred shadows, `rgba()`, `opacity` or `filter: blur` in any template CSS. Glows are radial gradients between opaque colours ending exactly on the ground colour.
- No em or en dashes (U+2013, U+2014) in repository prose, skills or generated copy; CI fails on one.
- Fonts shipped: Open Sans, Lora, Outfit, Poppins (OFL), plus Noto Sans Sinhala and Noto Sans Tamil (OFL) as fallbacks. No Calibri, Formata, Caslon or Cambria files.
- Outfit and Poppins only in the Section profile, only to match an earlier piece in that face. Default face Open Sans.
- Section person pieces need a cut-out (transparent background) or an ExCom headshot with `photoOnGradient: true`; master person pieces accept an ordinary photo in a circle or rounded frame.
- Licence MIT for code and guidance; `NOTICE` excludes identifier files and IEEE marks.
- No `Co-Authored-By: Claude` trailers and no "Generated with Claude Code" lines in commits or PRs.
- No credentials, phone numbers, sheet links or personal data in any file. Reference files from the author's computer are never committed.
- Every template and treatment is approved by Sachintha at full resolution before its golden is committed.

## Review Focus

1. **Sinhala or Tamil copy** (a Section flyer titled in Sinhala): the title renders in Noto Sans Sinhala, not tofu boxes, and the fit check still measures it. Test in Task 4.
2. **A phone photo upload** (a 12 MB JPEG, or an iPhone HEIC): a JPEG is downscaled to the slot's print size before rendering; a HEIC the browser cannot decode gets a clear "convert to JPEG or PNG" message, never a blank slot. Test in Task 9.
3. **A broken or truncated brief link** (a chat app cut the fragment): the studio says the brief could not be read, shows the paste box, and never throws. Test in Task 3.
4. **A logo with a solid white box** marked "for dark grounds": the studio's ground guess flags it ("this file has a white background") before the user confirms, so a white rectangle never lands on navy. Test in Task 6.
5. **Export before fonts load** (slow connection, first visit): export waits for `document.fonts.ready` and every image's `decode()`, so no file ships in a fallback face. Test in Task 2.

---

### Task 1: Repository scaffold and guards

**Files:**
- Create: `package.json`, `LICENSE` (MIT, "IEEE Sri Lanka Section"), `NOTICE`, `README.md` (one-paragraph placeholder), `.gitignore` (`node_modules/`, `dist/`, `output/`, `test-results/`), `docs/design.md` (spec copy), `docs/plans/roadmap.md`, `docs/plans/plan-1-graphics.md` (this file), `docs/decisions.md`
- Create: `scripts/dash-guard.mjs`, `scripts/secret-guard.mjs`, `.githooks/pre-push`, `.github/workflows/ci.yml`
- Test: `tests/guards.test.mjs`

**Interfaces:**
- Produces: `findDashes(text: string): {line: number, column: number}[]`; `findSecrets(text: string, file: string): {line: number, kind: string}[]`; npm scripts `test` (`node --test tests/`), `test:browser` (`playwright test`), `check` (both guards over tracked files).

- [ ] **Step 1: Write the failing tests**

```js
test('findDashes reports em and en dashes with positions', () => {
  assert.deepEqual(findDashes('ok\nA \u2014 B'), [{ line: 2, column: 3 }]);
  assert.deepEqual(findDashes('12 to 14 May'), []);
  assert.equal(findDashes('a\u2013b').length, 1);
});
test('findSecrets flags tokens and phone numbers, not placeholders', () => {
  assert.equal(findSecrets('KEY="ghp_' + 'a'.repeat(36) + '"', 'x.js').length, 1);
  assert.equal(findSecrets('call +94 77 123 4567', 'x.md').length, 1);
  assert.equal(findSecrets('KEY="YOUR_KEY_HERE"', 'x.js').length, 0);
});
```

- [ ] **Step 2: Run** `npm test` and confirm both fail (modules missing).
- [ ] **Step 3: Implement** both guards. Phone pattern: an optional `+`, then 9 to 15 digits with optional spaces or dashes. Placeholder pattern as in the ieee.lk secret guard: `^(?:\s*|\[.*\]|<.*>|(?:YOUR_|REPLACE_|replace-with-|CHANGE_ME|EXAMPLE_|TEST_ONLY_|test-only-|placeholder)[\w\s.-]*)$` (case-insensitive) on the quoted value.
- [ ] **Step 4: Wire** `npm run check` into `ci.yml` (Node 20, `npm ci`, `npm run check`, `npm test`) and into `.githooks/pre-push`; set `core.hooksPath .githooks` in the README's setup step.
- [ ] **Step 5: Run** `npm run check && npm test`. Expected: PASS, and `docs/design.md` has no dashes.
- [ ] **Step 6: Commit** `chore: scaffold, licence, dash and secret guards, CI`.

### Task 2: Export spike and the export function

The main risk. Settle it before any template work.

**Files:**
- Create: `studio/export.js`, `tests/browser/export.spec.js`, `tests/fixtures/export-sample.html` (Open Sans text at 3 sizes, a radial glow, a PNG with alpha, a hairline border, a 1080x1350 frame)
- Modify: `docs/decisions.md` (record the library chosen, the candidates tried, and the measured diffs per browser)

**Interfaces:**
- Produces: `exportPng(frame: HTMLIFrameElement, opts: {width: number, height: number, scale?: number}): Promise<Blob>`; `exportPdfA4(frame: HTMLIFrameElement, opts: {orientation: 'portrait'|'landscape', dpi?: 300}): Promise<Blob>`; `whenReady(doc: Document): Promise<void>` (awaits `document.fonts.ready` and `decode()` on every `img`).

- [ ] **Step 1: Write the failing browser test** (runs in chromium, firefox, webkit projects)

```js
test('export matches what the browser draws', async ({ page }) => {
  await page.goto('/tests/fixtures/export-sample.html');
  const shot = await page.locator('#frame').screenshot();
  const exported = await page.evaluate(() => window.__exportSample());
  expect(diffRatio(shot, exported)).toBeLessThanOrEqual(0.005); // pixelmatch threshold 0.1
});
test('export waits for fonts', async ({ page }) => {
  await page.route('**/*.woff2', async r => { await new Promise(s => setTimeout(s, 1500)); r.continue(); });
  await page.goto('/tests/fixtures/export-sample.html?export=now');
  expect(await page.evaluate(() => window.__fontUsedInExport())).toBe('Open Sans');
});
```

- [ ] **Step 2: Run** `npx playwright test export` and confirm failure.
- [ ] **Step 3: Spike** at least two capture libraries (for example `modern-screenshot` and `html-to-image`) behind `exportPng`. Keep the one that passes in all three engines. If WebKit cannot pass, `exportPng` throws `UnsupportedBrowserError` there, and the studio (Task 9) shows "use Chrome, Edge or Firefox for downloads". Record the numbers in `docs/decisions.md`.
- [ ] **Step 4: Implement** `exportPdfA4` as the PNG at 300 dpi (2480x3508 portrait) placed full-page with `jspdf`.
- [ ] **Step 5: Run** the browser tests. Expected: PASS in Chromium and Firefox at minimum, WebKit pass or the documented error.
- [ ] **Step 6: Commit** `feat(studio): export spike and the single export path`.

### Task 3: Brief schema and link

**Files:**
- Create: `engine/brief.schema.json`, `engine/brief.js`
- Test: `tests/brief.test.mjs`

**Interfaces:**
- Produces: `validateBriefShape(brief: object): {ok: boolean, errors: string[]}` (schema only, no brand rules); `briefToFragment(brief: object): string` (returns `#brief=` plus base64url of UTF-8 JSON); `briefFromFragment(hash: string): {brief: object|null, error: string|null}`; `placeholderSlots(brief: object): {slot: string, label: string}[]` (fields whose value starts with `upload:`).
- Schema `v: 1`, required `profile` (`ieee-master` | `ieee-sri-lanka-section`), `piece` (`flyer` | `poster` | `certificate` | `linkedin` | `slide`), `template`; optional `treatment`, `size` (`post` | `story`, flyer only), `font`, content fields per template, image slots `logo`, `logos[]`, `partners[]`, `photo`, `photos[]` (each a path string, an `upload:` placeholder, or `{src, focal, ground}`).

- [ ] **Step 1: Write the failing tests**

```js
test('round trip through the fragment keeps Sinhala text', () => {
  const b = { v: 1, profile: 'ieee-sri-lanka-section', piece: 'flyer', template: 'event', title: 'සම්මන්ත්‍රණය', date: '6 Nov', venue: 'Kelaniya' };
  assert.deepEqual(briefFromFragment(briefToFragment(b)).brief, b);
});
test('a truncated fragment returns an error, not a throw', () => {
  const f = briefToFragment({ v: 1, profile: 'ieee-master', piece: 'flyer', template: 'event' });
  const r = briefFromFragment(f.slice(0, f.length - 7));
  assert.equal(r.brief, null);
  assert.match(r.error, /could not be read/);
});
test('upload placeholders become slots', () => {
  assert.deepEqual(placeholderSlots({ photo: 'upload: speaker cut-out', partners: ['upload: partner 1'] }),
    [{ slot: 'photo', label: 'speaker cut-out' }, { slot: 'partners[0]', label: 'partner 1' }]);
});
test('unknown profile fails the schema', () => {
  assert.equal(validateBriefShape({ v: 1, profile: 'ieee-x', piece: 'flyer', template: 'event' }).ok, false);
});
```

- [ ] **Step 2: Run** `npm test` and confirm failure.
- [ ] **Step 3: Implement** with a small hand-written validator over the schema (no runtime dependency) so it runs in the browser.
- [ ] **Step 4: Run** tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): brief schema, fragment link and upload placeholders`.

### Task 4: Profiles, fonts and profile choice

**Files:**
- Create: `engine/profiles/ieee-master/profile.js`, `engine/profiles/ieee-sri-lanka-section/profile.js`, `engine/profiles/index.js`, `engine/fonts/` (woff2 for the six families, with `OFL.txt` each), `engine/fonts.css`
- Create: `engine/profiles/ieee-sri-lanka-section/identifiers/` (hand-off: Sachintha downloads the official identifier pack from the Drive folder linked on `www.ieee.lk/brand-guidelines` and places the files here unchanged; the task records each file's SHA-256 in `identifiers/manifest.json`)
- Test: `tests/profiles.test.mjs`

**Interfaces:**
- Produces: `getProfile(id: string): Profile` where `Profile = {id, name, tokens: Record<string,string>, fonts: {body, heading, allowed: string[]}, pieces: Record<piece, Record<template, string[]>>, rules: {prize: 'refuse'|'warn', cutout: 'required'|'preferred', personGround: string|null}, identifiers: IdentifierFile[], textPairs: [fgToken: string, bgToken: string][], brandNote: string}` (`textPairs` lists every text-on-ground pair any treatment uses; `brandNote` is the Markdown the studio's rules panel and the skills show); `chooseProfile(input: {text?: string, pinned?: string, logoNames?: string[]}): {id: string, reason: string}`; `contrastRatio(fg: string, bg: string): number`.
- Section tokens: copy `TOKENS` from ieee.lk `handbook/flyer/templates.mjs` verbatim (IEEE Blue `#00629B`, ExCom `#0F6092` to `#011F32`, navy `#05223E`, gold `#D4A84B`, and the rest).
- Master tokens: IEEE Blue `#00629B`; secondary Cyan `#00B5E2`, Teal `#009CA6`, Dark Teal `#007377`, Dark Green `#006341`, Green `#00843D`, Olive `#658D1B`, Bright Green `#78BE20`, Yellow `#FFD100`, Dark Yellow `#FFC72C`, Orange `#FFA300`, Dark Orange `#E87722`, Red `#BA0C2F`, Dark Red `#861F41`, Purple `#981D97`, Dark Purple `#772583`; neutrals Dark Blue `#002855`, Black `#000000`, Gray `#75787B`, White `#FFFFFF` (from the ieee-benefits `DESIGN.md`, pinned commit recorded in `docs/sources.md`).

- [ ] **Step 1: Write the failing tests**

```js
test('the Section is chosen only for the Section', () => {
  assert.equal(chooseProfile({ text: 'flyer for IEEE Sri Lanka Section AGM' }).id, 'ieee-sri-lanka-section');
  assert.equal(chooseProfile({ text: 'IEEE SL workshop' }).id, 'ieee-sri-lanka-section');
  assert.equal(chooseProfile({ text: 'IEEE Student Branch of University of Moratuwa' }).id, 'ieee-master');
  assert.equal(chooseProfile({ text: 'IEEE WIE Sri Lanka affinity group' }).id, 'ieee-master');
  assert.equal(chooseProfile({}).id, 'ieee-master');
  assert.equal(chooseProfile({ text: 'Section', pinned: 'ieee-master' }).id, 'ieee-master');
});
test('every text and ground pair a profile allows meets WCAG AA', () => {
  for (const p of ['ieee-master', 'ieee-sri-lanka-section'].map(getProfile))
    for (const [fg, bg] of p.textPairs) assert.ok(contrastRatio(p.tokens[fg], p.tokens[bg]) >= 4.5, `${p.id} ${fg} on ${bg}`);
});
test('identifier files match the manifest', () => { /* sha256 of each file equals manifest.json */ });
test('Outfit and Poppins are Section-only', () => {
  assert.deepEqual(getProfile('ieee-master').fonts.allowed, ['open-sans', 'lora']);
});
```

- [ ] **Step 2: Run** and confirm failure.
- [ ] **Step 3: Implement.** `chooseProfile` order: `pinned` wins; then the Section only if the text names the Section itself (`/\bIEEE\s+(Sri\s+Lanka|SL)\s+Section\b/i`, `/\bIEEE\s+SL\b/i` not followed by `Student Branch|SB|WIE|YP|chapter|affinity|SIGHT|CS|PES|IAS|...`, or "the Section" with `pinned` absent and a Section identifier among `logoNames`); else master with a reason string naming why. Large display sizes use `fontsCss` with `unicode-range` fallbacks to Noto Sans Sinhala and Noto Sans Tamil.
- [ ] **Step 4: Add** a Sinhala render check to `tests/browser/fonts.spec.js`: a 72 px Sinhala line in Open Sans stack renders with glyph width > 0 for every character (no `.notdef`).
- [ ] **Step 5: Run** both suites. Expected: PASS.
- [ ] **Step 6: Commit** `feat(engine): master and Section profiles, fonts, profile choice`.

### Task 5: Brand rules

**Files:**
- Create: `engine/rules.js`
- Test: `tests/rules.test.mjs`

**Interfaces:**
- Consumes: `getProfile` (Task 4), `validateBriefShape` (Task 3).
- Produces: `checkBrief(brief: object, profile: Profile, images?: Record<string, ImageInfo>): {refusals: string[], warnings: string[]}`; `ImageInfo = {width: number, height: number, hasAlpha: boolean, edgeAlpha: number}`.
- Port `mentionsPrize`, `hasDash`, `textFields`, `copyFields` and the required-field rules from ieee.lk `handbook/flyer/rules.mjs` (prize regex copied verbatim).

- [ ] **Step 1: Write the failing tests**

```js
const S = getProfile('ieee-sri-lanka-section'), M = getProfile('ieee-master');
test('prizes refuse in the Section, warn in master', () => {
  const b = { v: 1, piece: 'flyer', template: 'award', awards: [{ award: 'Best Paper', recipient: 'A' }], citation: 'wins LKR 50,000' };
  assert.equal(checkBrief({ ...b, profile: S.id }, S).refusals.length, 1);
  const m = checkBrief({ ...b, profile: M.id }, M);
  assert.equal(m.refusals.length, 0); assert.equal(m.warnings.length, 1);
});
test('dashes refuse in any copy field', () => { /* title 'A \u2013 B' -> refusal naming the field */ });
test('Section person needs a cut-out unless photoOnGradient', () => {
  const b = { v: 1, profile: S.id, piece: 'flyer', template: 'person', name: 'A B', role: 'Chair', photo: 'p.jpg' };
  assert.equal(checkBrief(b, S, { photo: { hasAlpha: false, edgeAlpha: 1 } }).refusals.length, 1);
  assert.equal(checkBrief({ ...b, photoOnGradient: true }, S, { photo: { hasAlpha: false, edgeAlpha: 1 } }).refusals.length, 0);
  assert.equal(checkBrief({ ...b, profile: M.id }, M, { photo: { hasAlpha: false, edgeAlpha: 1 } }).refusals.length, 0);
});
test('seven partners refuse', () => { /* partners length 7 -> 'partners takes at most 6 logos' */ });
test('Outfit on a master brief refuses', () => { /* font: 'outfit' with ieee-master */ });
```

- [ ] **Step 2: Run** and confirm failure. **Step 3: Implement.** **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): brand rules per profile`.

### Task 6: Logo slots and ground guessing

**Files:**
- Create: `engine/slots.js`, `studio/image-probe.js`
- Test: `tests/slots.test.mjs`, `tests/browser/image-probe.spec.js`

**Interfaces:**
- Produces: `pickLogo(files: LogoFile[], ground: 'light'|'dark'): LogoFile|null` where `LogoFile = {src, ground: 'light'|'dark', confirmed: boolean}`; `clearSpace(logoHeightPx: number, rule: {unit: 'height', factor: number}): number`; `fitPartners(partners: {width, height}[], band: {width, height, gap}): {x, y, width, height}[]` (equal visual weight by area, each strictly smaller than the identifier box); `treatmentAvailable(treatment: TreatmentMeta, files: LogoFile[]): {ok: boolean, reason?: string}`.
- Produces (browser): `probeImage(file: File): Promise<{info: ImageInfo, guessGround: 'light'|'dark', warnings: string[], bitmap: ImageBitmap}>`.

- [ ] **Step 1: Write the failing tests**

```js
test('dark treatments need a dark-ground logo', () => {
  const files = [{ src: 'a.png', ground: 'light', confirmed: true }];
  assert.equal(pickLogo(files, 'dark'), null);
  assert.deepEqual(treatmentAvailable({ ground: 'dark' }, files), { ok: false, reason: 'add a reversed logo to use this one' });
});
test('partners stay smaller than the identifier', () => { /* every box area < identifier area */ });
```

```js
// browser
test('a white-boxed logo is flagged before it is used on navy', async ({ page }) => {
  const r = await probeFixture(page, 'tests/fixtures/logo-white-box.png');
  expect(r.warnings).toContain('this file has a white background');
  expect(r.guessGround).toBe('light');
});
```

- [ ] **Step 2: Run, Step 3: Implement** (`guessGround`: mean luminance of opaque pixels; `white background` when more than 90 percent of the border pixels are opaque and near white). **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): logo slots, partner band, ground guessing`.

### Task 7: In-page checks

**Files:**
- Create: `engine/checks.js`
- Test: `tests/browser/checks.spec.js`, fixtures `tests/fixtures/overflow.html`, `tests/fixtures/collide.html`

**Interfaces:**
- Produces: `inspectPage(doc: Document, opts: {safeBottom: number}): string[]`, ported from ieee.lk `handbook/flyer/render.mjs` `layoutProblems` (the `[data-fit]` overflow check with the 2 px tolerance, and the block collision check including the "collides with the block above" rule and `SAFE_BOTTOM = 56`).

- [ ] **Step 1: Write the failing tests:** overflow fixture returns `['text in .title is too long to fit; shorten it']`; collide fixture returns one collision message; a clean fixture returns `[]`.
- [ ] **Step 2 to 4:** run, port, run. Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): fit and collision checks in the page`.

### Task 8: Flyer templates in both profiles

**Files:**
- Create: `engine/pieces/flyer/{event,person,award,recap}.js`, `engine/pieces/flyer/flyer.css`, `engine/pieces/index.js`, `engine/wall.js` (port `wallLayout` from ieee.lk `handbook/flyer/images.mjs`)
- Create: `engine/profiles/ieee-sri-lanka-section/treatments.js` (the 12 treatments and notes, ported from ieee.lk `TREATMENTS` and `TREATMENT_NOTES`)
- Create: `engine/profiles/ieee-master/treatments.js` (new: 3 treatments per template, notes written the same way)
- Test: `tests/flyer.test.mjs`, `tests/browser/flyer.spec.js`

**Interfaces:**
- Consumes: Tasks 3 to 7.
- Produces: `buildPiece({brief, treatment, size, profile, assets}): {html: string, width: number, height: number, ground: 'light'|'dark'}`; `availableTreatments(brief, profile, logoFiles): {id: string, note: string, ok: boolean, reason?: string}[]`; `samples/<profile>/flyer-<template>.json` (one sample brief each, fake names and the "SAMPLE UNIT" logo for master).

- [ ] **Step 1: Write the failing tests:** each sample brief builds every treatment with no `inspectPage` problems at post and story size; Section `event/navy` HTML contains no `rgba(`, `opacity`, `blur`, `box-shadow` with a blur radius; master treatments never reference ExCom tokens; a Section person treatment uses the ExCom gradient.
- [ ] **Step 2: Run** and confirm failure.
- [ ] **Step 3: Port** the Section templates from ieee.lk `handbook/flyer/templates.mjs` and `flyer.css` into the new module shape, replacing `whiteLogo` use with `pickLogo`. Design the master treatments in the master palette to the quality bar in spec section 8.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): flyer templates for both profiles`.

### Task 9: The studio

**Files:**
- Create: `studio/index.html`, `studio/main.js`, `studio/ui/{brief-form,uploads,previews,problems,downloads,header,footer}.js`, `studio/studio.css`, `vite.config.js`
- Test: `tests/browser/studio.spec.js`

**Interfaces:**
- Consumes: everything above; `exportPng`, `exportPdfA4` (Task 2).
- Produces: a static build in `dist/`; `window.__studio = {loadBrief(brief), setImage(slot, File), treatments(): string[], download(treatment, format): Promise<Blob>}` for the local renderer and tests.

Behaviour (spec 7.5): open from fragment, paste, or blank form per piece; upload buttons per placeholder slot; person slot refuses a non-cut-out on the Section profile with the reason; logo uploads ask light or dark ground, prefilled from `probeImage`; JPEGs larger than the slot's print size are downscaled with `createImageBitmap` resize; an undecodable file says "convert to JPEG or PNG"; recap uploads take 3 to 30 photos with a draggable focal point per photo (written to `{src, focal}`); all treatments side by side with notes and problems; a "Brand rules" panel one click away showing the profile's `brandNote`, and every refusal names its rule; a treatment with problems cannot be downloaded; profile switch warns when a non-Section brief moves to the Section profile; master pieces without a logo show "Your unit logo" and block download; IEEE global header and compliance footer; light and dark themes.

- [ ] **Step 1: Write the failing browser tests**

```js
test('a chatbot link opens with the brief and asks for the photo', async ({ page }) => {
  await page.goto('/' + briefToFragment(sampleSectionPerson));
  await expect(page.getByRole('button', { name: 'Upload speaker cut-out' })).toBeVisible();
});
test('a broken link shows the paste box', async ({ page }) => {
  await page.goto('/#brief=eyJ2Ijox');
  await expect(page.getByText('could not be read')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Paste a brief' })).toBeVisible();
});
test('a HEIC upload gets a clear message', async ({ page }) => { /* setInputFiles fixture.heic -> 'convert to JPEG or PNG' */ });
test('a 12 MB JPEG is downscaled before rendering', async ({ page }) => { /* bitmap width <= slot print width */ });
test('master without a logo cannot be downloaded', async ({ page }) => { /* download buttons disabled, 'Your unit logo' visible */ });
test('no network request carries image bytes', async ({ page }) => { /* record requests during upload and export; none has a body over 1 KB */ });
test('layouts at 375, 650 and 1440 in both themes have no horizontal scroll', async ({ page }) => { /* scrollWidth <= innerWidth */ });
```

- [ ] **Step 2: Run** and confirm failure. **Step 3: Implement.** **Step 4: Run** `npx playwright test studio`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(studio): the design.ieee.lk studio`.

### Task 10: Local renderer

**Files:**
- Create: `render/cli.mjs`, `render/render.mjs`
- Test: `tests/browser/render.spec.js`

**Interfaces:**
- Consumes: the built studio (`npm run build`) served by `vite preview`, and `window.__studio`.
- Produces: `npm run render -- <brief.json> [--treatment t] [--story|--both] [--vector-pdf]`, writing `output/<YYYY-MM-DD>-<slug>/` with one PNG per treatment (and PDF for print pieces) and `options.png`; `renderBrief(briefPath: string, opts): Promise<string[]>` (file paths). Image paths in the brief resolve relative to the brief file.

- [ ] **Step 1: Failing test:** rendering `samples/ieee-sri-lanka-section/flyer-event.json` produces 3 PNGs and `options.png`, each 1080x1350, byte-identical to `window.__studio.download` for the same inputs.
- [ ] **Step 2 to 4:** run, implement with Playwright driving the preview server, run. Expected: PASS.
- [ ] **Step 5: Commit** `feat(render): local renderer drives the studio's export`.

### Task 11: Review sheets and goldens

**Files:**
- Create: `scripts/review-sheet.mjs`, `tests/goldens/` (PNG per piece, template, treatment, profile, size), `tests/browser/goldens.spec.js`, `docs/approvals.md`

**Interfaces:**
- Produces: `npm run sheet -- <piece> [--profile id]` writes `output/review/<piece>-<profile>.png`, every treatment of every template lettered with its note; `npm run goldens:update -- <piece>` writes goldens only for entries listed as approved in `docs/approvals.md` (`| piece | profile | template | treatment | approved on | by |`).

- [ ] **Step 1: Failing test:** the goldens spec compares every approved entry within pixelmatch threshold 0.1 and at most 0.2 percent of pixels; an entry without a golden fails with "not yet approved".
- [ ] **Step 2: Implement** both scripts.
- [ ] **Step 3: Hand-off.** Produce the flyer sheets for both profiles at full resolution and send them to Sachintha. Record each approval in `docs/approvals.md` exactly as given; change templates and re-sheet for anything not approved.
- [ ] **Step 4: Run** `npm run goldens:update -- flyer` then `npx playwright test goldens`. Expected: PASS.
- [ ] **Step 5: Commit** `test: flyer goldens approved by Sachintha`.

### Tasks 12 to 15: The other four pieces

One task each, same shape as Task 8 plus a Task 11 approval round:

| Task | Piece | Templates | Notes |
|---|---|---|---|
| 12 | A4 poster | event (agenda block up to 8 rows, QR slot) | `exportPdfA4` portrait and 2x PNG; `--vector-pdf` locally |
| 13 | Certificate | participation, appreciation, award | recipient name is the hero; identifier top centre or top left (Section rule); signature slots (up to 3, image plus name and role); no prize wording |
| 14 | LinkedIn card | event, person, award, announcement | 1200x627; text safe area 60 px all round |
| 15 | Slide cover | talk | 1920x1080; identifier on the slide; speaker line; unit lockup |

Each task: create `engine/pieces/<piece>/`, treatments in both profiles' `treatments.js`, samples in `samples/<profile>/`, tests in `tests/<piece>.test.mjs` (every sample builds every treatment with no problems; print pieces have no blurred effects), the review sheet and approvals, goldens, and a commit `feat(engine): <piece> templates for both profiles`.

### Task 16: The `ieee-graphics` skill

**Files:**
- Create: `skills/ieee-graphics.md`
- Test: `tests/skills.test.mjs`

**Interfaces:**
- Consumes: the brief schema (Task 3), `chooseProfile` rules (Task 4), the template table (Tasks 8, 12 to 15).
- Produces: a tool-neutral skill with front matter `name`, `description`, `whenToUse`, `tools`, matching the ieee.lk handbook skill format, covering spec 7.6 steps 1 to 5, the copy rules, the profile rules, the link format, the "never posts" rule, and the Claude Code local-render path.

- [ ] **Step 1: Failing test:** the skill parses; every template named in it exists in `engine/pieces`; every field it tells the assistant to fill exists in the schema; it contains no dashes; its example link decodes with `briefFromFragment` to a brief that passes `validateBriefShape`.
- [ ] **Step 2 to 4:** write, run. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skills): ieee-graphics`.

### Task 16a: The website around the studio

**Files:**
- Create: `site/` content pages as Markdown (`home.md`, `guides/*.md`, `brand/ieee-master.md`, `brand/ieee-sri-lanka-section.md`, `get-the-kit.md`), `site/build.mjs` (pre-renders each page to static HTML in `dist/` with title, description, canonical, Open Graph and Twitter tags and a 1200x630 share image rendered by the kit itself), `site/layout.html` (IEEE global header, site header with the Section lockup, compliance footer), `public/sitemap.xml` generated by `site/build.mjs`
- Create: `site/gallery.mjs` (renders every approved sample to a thumbnail and links each to the studio with its brief in the fragment)
- Test: `tests/browser/site.spec.js`

**Interfaces:**
- Consumes: `getProfile().brandNote` (Task 4), samples (Tasks 8, 12 to 15), `briefToFragment` (Task 3), `renderBrief` (Task 10).
- Produces: routes `/` , `/studio/`, `/guides/<slug>/`, `/gallery/`, `/brand/<profile>/`, `/get-the-kit/`.
- Guides in v1 of this task: flyer, poster, certificate, LinkedIn card, slide cover, cut-out photo, logos for dark grounds, use with Claude.ai, use with ChatGPT, use with Claude Code. Plans 2 and 3 add the document and deck guides.

- [ ] **Step 1: Failing tests:** every route returns 200 with exactly one `h1`, a unique title, a canonical link, `og:image` of 1200x630; the IEEE meta-navigation and the compliance footer with all nine links and the copyright and charity line (copied verbatim from the pinned ieee-benefits source) are present on every page; every gallery item's link opens the studio with a brief that passes `validateBriefShape`; no horizontal scroll at 375, 650, 1440 in both themes; no dashes in any built page.
- [ ] **Step 2 to 4:** run, implement, run. Expected: PASS.
- [ ] **Step 5: Hand-off:** full-resolution screenshots of home, one guide, gallery and a brand page in both themes at 375 and 1440 to Sachintha for approval; record in `docs/approvals.md`.
- [ ] **Step 6: Commit** `feat(site): design.ieee.lk website around the studio`.

### Task 17: Deploy `design.ieee.lk`

**Files:**
- Create: `wrangler.json` (`name: "ieee-design"`, `assets.directory: "./dist"`, `assets.not_found_handling: "single-page-application"`, no `main` Worker script unless headers need one), `public/_headers` (one `Content-Security-Policy` allowing only `'self'`, `blob:` and `data:` for images and fonts, `frame-ancestors 'self'`; `Referrer-Policy: no-referrer`), `public/robots.txt`, `public/sitemap.xml`
- Test: `tests/browser/deployed.spec.js` (runs against `DEPLOY_URL`)

- [ ] **Step 1: Failing test:** against `DEPLOY_URL`, the studio loads, exactly one CSP header is present, no meta CSP, the sample link opens, and a download works in Chromium.
- [ ] **Step 2: Hand-off (Sachintha):** connect the repository to Cloudflare Workers Builds for the `ieee-design` Worker (build `npm ci && npm run build`, deploy `npx wrangler deploy`, branch `main`).
- [ ] **Step 3: Dashboard (Claude, with Sachintha signed in):** add the custom domain `design.ieee.lk` to the `ieee-design` Worker in the `ieee.lk` zone.
- [ ] **Step 4: Run** `DEPLOY_URL=https://design.ieee.lk npx playwright test deployed`. Expected: PASS.
- [ ] **Step 5: Commit** `chore: deploy design.ieee.lk`.
