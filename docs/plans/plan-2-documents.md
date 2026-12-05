# IEEE Design Kit, Plan 2: documents. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend `design.ieee.lk`, the design engine, and the local renderer to produce multi-page, print-ready IEEE vector PDFs across five document types (letter, quick guide, report, programme in A4 and A5, and proposal) in both brand profiles (`ieee-master` and `ieee-sri-lanka-section`), authored as Markdown with YAML front matter, checked page-by-page for pagination and image resolution before export, paired with the `ieee-documents` AI skill and a `/guides/document/` website guide.

**Architecture:** Document parsing, schema validation, brand rules, Markdown rendering, shared print parts, and pagination live as plain ES modules under `engine/documents/` with zero Node APIs so they run identically in the browser and Node 22+. They reuse Plan 1's shared `engine/parts.js`, `engine/tone.js`, `engine/slots.js`, `engine/rules.js`, `engine/fonts.js`, and `engine/profiles/`. The Studio (`studio/`) gains a Documents mode alongside Graphics, rendering exact paginated sheets inside its preview frame, running pagination and resolution checks in-page, and printing vector PDFs via browser print (`@page` fixes paper size and margins, never raster). The local renderer (`render/`) detects `.md` inputs, drives the built Studio through `window.__studio`, and prints selectable-text vector PDFs through Playwright `page.pdf({ preferCSSPageSize: true })`.

**Tech Stack:** Node 22+, ES modules with JSDoc types, `marked` 18.2.1 (already installed, Markdown compilation), `fflate` 0.8.3 (already installed, optional deflate compression for long `#docz=` links), Vite 8 (studio build), `@playwright/test` (Chromium, Firefox, WebKit), `node:test`, `pixelmatch` + `pngjs`, `pdfjs-dist` (devDependency only, for rendering vector PDF pages to PNGs in review sheets and page-by-page golden tests). The pagination strategy (`pagedjs` vs. deterministic DOM sheet fragmentation) is settled by the Task 2 spike before any document template is built.

**Spec:** `docs/design.md` (Plan 2 implements Section 7.8 Documents, plus the document guide in 7.5a and verification rules in Section 9). Roadmap: `docs/plans/roadmap.md`. Plan 1 hand-over: `docs/plans/plan-1-handover.md`.

**Where this runs:** A new branch created from `main` in `IEEESriLanka/ieee-design` after Plan 1 and the approved panel/scene flyer goldens have landed. Local visual references (Finance Portal Quick Guide, Triple Helix 2026 report, Editor's Handbook print styles, Section service letter) are studied read-only for layout craft and never committed or copied with personal data.

## Global Constraints

Every standing rule from `AGENTS.md` and Plan 1 remains binding, plus these document-specific invariants:

- **Profiles:** `ieee-master` (default) and `ieee-sri-lanka-section`. Section tokens, ExCom blue gradient (`#0F6092` to `#011F32`), and Section identifier files never appear in master documents.
- **Vector PDF only:** Documents never export as raster PDFs (no `jspdf` bitmap wrapping). In the Studio, export uses browser print-to-PDF with `@page` fixing paper size and margins; in `render/`, export uses Playwright `page.pdf({ preferCSSPageSize: true, printBackground: true })` with embedded OFL fonts and selectable Unicode text.
- **iPhone-safe PDF CSS throughout:** Zero `rgba()`, `opacity`, `filter`, `backdrop-filter`, `mask`, `mix-blend-mode`, `text-shadow`, or blurred `box-shadow` anywhere in `engine/documents/`. Glows on covers are opaque radial gradients ending on the exact ground token; card frames and screenshot frames use opaque hairline borders or crisp zero-blur offset borders; tinted cover photos use opaque pixel toning via `engine/tone.js`.
- **No em or en dashes (U+2013, U+2014):** Refused in document front matter AND Markdown body prose, and banned from repository code, docs, skills, commit messages, and PR text. `npm run check` enforces it.
- **Award rule:** Any document declaring `award: true` (or using an award recognition context) follows the profile's prize rule (`refuse` in Section, `warn` in master).
- **Logos and identifiers:** Horizontal Section identifier first (`sectionLayout()` in `engine/parts.js`), stacked only where horizontal cannot fit at its print minimum width (22.225 mm). Master documents require the user's unit logo (`Your unit logo` placeholder blocks print/export until uploaded and ground-confirmed; dark-cover treatments require a confirmed dark-ground logo). Logos are never recoloured, stretched, or cropped.
- **Signatures and partners:** Up to 3 signers (`MAX_SIGNATURES`), always placed on solid white so scanned signatures never show a box and are never recoloured or filtered. Up to 6 partner logos (`MAX_PARTNERS`) on a white band, each strictly smaller than the IEEE identifier.
- **Speaker portraits (Programmes):** Section speaker portraits follow the cut-out / `photoOnGradient` rule on the ExCom gradient and flag Section protocol order (chairs and moderators first, then Professors, then Doctors). Master accepts ordinary portraits in circular or rounded frames.
- **Fonts:** Open Sans (default body and heading), plus Outfit and Poppins allowed only in the Section profile. Noto Sans Sinhala and Noto Sans Tamil remain in the fallback stack and embed into every PDF that uses them.
- **Privacy and strict CSP:** Uploaded images never leave the browser. Document text travels only in the URL `#doc=` or `#docz=` fragment (never sent to a server). `public/_headers` keeps one CSP with zero `'unsafe-eval'`, zero `'unsafe-inline'` in `script-src`, and exact SHA-256 hashes verified by `tests/deploy.test.mjs`.
- **Existing graphics untouched:** All 92 existing graphic golden tests, `engine/brief.js`, `engine/pieces/`, and `loadCatalog()` keep working with zero regressions and zero modifications to approved graphic goldens.
- **Approvals before goldens:** Every document type and treatment (all pages at full resolution) is inspected by the implementer and approved by Sachintha Wickramasinghe before its page goldens are committed. Rows are recorded verbatim in `docs/approvals.md`.
- **Git hygiene:** No `Co-Authored-By` or "Generated with" lines in commits or PRs; no credentials, phone numbers, sheet links, or personal data in any file; never bypass hooks (`--no-verify`); work on a branch from `main` and do not merge the PR.

## How Plan 2 Closes the Plan 1 Hand-Over Gaps

| Hand-over gap (`docs/plans/plan-1-handover.md`) | Resolution in Plan 2 | Task |
|---|---|---|
| 1. Brief requires one of the 5 graphic pieces; studio refuses other pieces as "later version" | Add `engine/document.js` and `engine/document.schema.json` for Markdown + YAML front matter alongside `engine/brief.js`, add `#doc=` / `#docz=` links (forwarded from `/` in `public/theme-init.js`), accept Markdown in the Studio paste box and Documents opener, and remove the "later version" refusal for documents. | Tasks 1, 8 |
| 2. Every folder in `engine/pieces/` is a graphic piece to `catalog.mjs`; shared parts need to live outside `flyer/` | `engine/parts.js` and `engine/tone.js` are already extracted on `main`. Place all document modules under `engine/documents/` (never `engine/pieces/`) and import shared helpers directly from `engine/parts.js` and `engine/tone.js`. | Task 4 |
| 3. Existing checks measure one fixed page; pagination checks are new code | Build `engine/documents/checks.js` to measure split figures/tables/callouts, lone headings at page bottom, body text colliding with footer, empty trailing pages, and raster images below 150 dpi at printed size. | Tasks 2, 5 |
| 4. Approvals and goldens are keyed for single-PNG graphics | Keep the 6-column `docs/approvals.md` header unchanged (`piece = document`, `template = letter|guide|report|programme|proposal`). Add `loadDocumentCatalog()` in `scripts/catalog.mjs`, render actual PDF pages to PNGs via `scripts/pdf-to-png.mjs` (`pdfjs-dist`), and store page goldens under `tests/goldens/document/<profile>/<type>-<treatment>-<paper>-pNN.png` without loosening any graphic test. | Task 9 |
| 5. Preserve `window.__studio` contract, reuse `printDocument` vector PDF path, hash any new inline script in `public/_headers` | Keep `loadBrief`, `setImage`, `treatments`, `download`, and `printDocument` backward-compatible; extend `printDocument` for multi-page documents; extend `tests/deploy.test.mjs` to collect inline script hashes from `buildDocument()` too. | Tasks 8, 9 |
| 6. Schema-driven image slot discovery (no duplicate hardcoded lists in Studio) | Declare `x-documents` in `engine/document.schema.json` and read document slot metadata through `studio/document-facts.js` (mirroring `studio/template-facts.js`), pinned by `tests/studio-facts.test.mjs`. | Task 3 |

## Review Focus

Five high-risk failure modes that must have dedicated automated tests before release:

1. **Sinhala and Tamil text in a multi-page vector PDF:** A Section letter or report containing Sinhala and Tamil paragraphs renders in Noto Sans Sinhala / Noto Sans Tamil with zero tofu boxes on screen, embeds the font cleanly in `page.pdf`, and returns selectable Unicode text through `tests/helpers/pdf.mjs`. Tested in Tasks 2 and 6.
2. **Long table spanning multiple pages:** A 25-row report or proposal table breaks cleanly between rows (never slicing a row in half), repeats its `<thead>` header row on the continuation page, and never collides with the running footer. Tested in Tasks 2, 5, and 10.
3. **Low-DPI screenshot or figure:** A small 400 x 300 px PNG placed full-width on an A4 Quick Guide page prints at ~60 dpi (below the 150 dpi floor) and is flagged with its exact printed DPI and figure slot name, blocking export until replaced or narrowed. Tested in Tasks 5 and 7.
4. **iPhone-safe PDF CSS guard:** Every built document HTML and CSS across all 5 document types and both profiles is scanned for `rgba(`, `opacity`, `blur`, `filter`, `mask`, `mix-blend-mode`, `text-shadow`, and blurred `box-shadow`, and fails immediately on any match. Tested in Tasks 4, 6, 7, 10, 11, and 12.
5. **Broken link, missing master logo, and print/preview parity:** A truncated `#doc=` / `#docz=` link opens the paste box with a plain error and never throws; a master document with no uploaded logo shows `Your unit logo` and disables Save as PDF; and the local renderer's `page.pdf` page count and page breaks match the Studio preview frame 1-to-1. Tested in Tasks 1, 8, and 9.

---

### Task 1: Document schema, Markdown + YAML front matter parser, and `#doc=` link

**Files:**
- Create: `engine/document.schema.json`, `engine/document.js`
- Modify: `public/theme-init.js` (forward `#doc=` and `#docz=` from `/` to `/studio/` alongside `#brief=`)
- Modify: `scripts/brief.mjs` (accept `.md` document files and print their `/studio/#doc=` link)
- Test: `tests/document.test.mjs`, `tests/browser/site.spec.js` (redirect check for `/#doc=`)

**Interfaces:**
- Produces in `engine/document.js`:
  - `DOCUMENT_TYPES = ['letter', 'guide', 'report', 'programme', 'proposal']`
  - `PAPER_SIZES = ['a4', 'a5']`
  - `parseDocument(markdown: string): { ok: boolean, doc: DocumentInput|null, errors: string[] }` where `DocumentInput = { v: 1, profile, document, title, treatment?, paper?, font?, ...frontmatterFields, body: string }`
  - `serializeDocument(doc: DocumentInput): string` (deterministic YAML front matter + Markdown body round-trip)
  - `validateDocumentShape(doc: unknown): { ok: boolean, errors: string[] }` (schema shape only; brand rules live in Task 3)
  - `documentToFragment(markdownOrDoc: string|DocumentInput): string` (returns `#doc=<base64url UTF-8>` when encoded length <= 4000 chars, else `#docz=<base64url raw-deflate>` using `fflate`)
  - `documentFromFragment(hash: string): { markdown: string|null, doc: DocumentInput|null, error: string|null }` (never throws; handles percent-encoded padding and truncated links softly)
  - `documentPlaceholderSlots(doc: DocumentInput): { slot: string, kind: string, label: string }[]` (scans front matter image slots `logo`, `logos[]`, `coverImage`, `signatures[i].image`, `speakers[i].photo`, `partners[]`, `images.<id>`, PLUS inline Markdown `![alt](upload: label)` and `![alt](slot:id)` references)
- `engine/document.schema.json` declares `x-documents` mapping each of the 5 document types to `{ required, optional, papers, slots }` so `rules.js`, `studio/document-facts.js`, and `skills/ieee-documents.md` share one source of truth.

- [ ] **Step 1: Write the failing tests**

```js
test('parseDocument reads YAML front matter, nested lists and Sinhala body', () => {
  const md = [
    '---',
    'profile: ieee-sri-lanka-section',
    'document: letter',
    'title: Letter of Service',
    'date: 12 March 2027',
    'recipient: The Dean, Example University',
    'signatures:',
    '  - name: Alex Sample',
    '    role: Chair',
    '    image: upload: chair signature',
    '---',
    '',
    'සම්මන්ත්‍රණය සඳහා ස්තූතියි.',
  ].join('\n');
  const r = parseDocument(md);
  assert.equal(r.ok, true);
  assert.equal(r.doc.document, 'letter');
  assert.equal(r.doc.signatures[0].image, 'upload: chair signature');
  assert.match(r.doc.body, /සම්මන්ත්‍රණය/);
});

test('fragment round-trip works for short (#doc=) and long (#docz=) documents and fails softly on truncation', () => {
  const shortMd = '---\nprofile: ieee-master\ndocument: letter\ntitle: Hello\n---\n\nBody text.';
  const f1 = documentToFragment(shortMd);
  assert.match(f1, /^#doc=/);
  assert.equal(documentFromFragment(f1).markdown, shortMd);

  const longMd = shortMd + '\n\n' + 'Paragraph line for report pagination. '.repeat(200);
  const f2 = documentToFragment(longMd);
  assert.match(f2, /^#docz=/);
  assert.equal(documentFromFragment(f2).markdown, longMd);

  const bad = documentFromFragment(f2.slice(0, f2.length - 9));
  assert.equal(bad.doc, null);
  assert.match(bad.error, /could not be read/);
});

test('paper size a5 is valid only for programme', () => {
  assert.equal(validateDocumentShape({ v: 1, profile: 'ieee-master', document: 'programme', title: 'P', paper: 'a5', body: '' }).ok, true);
  assert.equal(validateDocumentShape({ v: 1, profile: 'ieee-master', document: 'letter', title: 'L', paper: 'a5', body: '' }).ok, false);
});

test('documentPlaceholderSlots discovers front matter and inline Markdown upload slots', () => {
  const r = parseDocument('---\nprofile: ieee-master\ndocument: guide\ntitle: Setup\nlogo: upload: unit logo\ncoverImage: upload: hero visual\n---\n\n![Login screen](upload: login screenshot)\n');
  assert.deepEqual(
    documentPlaceholderSlots(r.doc).map((s) => s.slot),
    ['logo', 'coverImage', 'figures[0]'],
  );
});
```

- [ ] **Step 2: Run** `npm test` and confirm failure.
- [ ] **Step 3: Implement** `engine/document.schema.json`, `engine/document.js`, the `#doc=` / `#docz=` redirect in `public/theme-init.js`, and `.md` support in `scripts/brief.mjs`.
- [ ] **Step 4: Run** `npm run check && npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): document schema, markdown front matter parser and #doc fragment`.

---

### Task 2: Paged-media preview and vector PDF parity spike

The main architectural risk of Plan 2. Settle it with measured proof before building any document template, just as Plan 1 settled PNG export in Task 2.

**Files:**
- Create: `tests/fixtures/document-spike.html`, `tests/browser/document-spike.spec.js`
- Create (chosen engine prototype): `engine/documents/paginate.js`
- Modify: `docs/decisions.md` (record candidates measured, CSP behaviour, cross-engine parity, Sinhala/Tamil shaping, multi-page table `<thead>` repeat, and exact PDF page count + MediaBox measurements)

**Interfaces:**
- Fixture renders a 3-page A4 test document containing: a full-bleed opaque-glow cover page, an interior page with running header/footer and `Page X of Y`, Sinhala and Tamil prose lines, a framed figure with `break-inside: avoid`, a callout box, and a 25-row table spanning pages 2 and 3 with repeating `<thead>`.
- Produces `paginateDocument(doc: Document, opts: { paper: 'a4'|'a5', marginsMm: [number, number, number, number] }): { pages: HTMLElement[], pageCount: number }` (exact signature finalized by the spike winner).

- [ ] **Step 1: Write the failing browser spike test** (Chromium, Firefox, WebKit for preview; Chromium `page.pdf` + `tests/helpers/pdf.mjs` for vector PDF)

```js
test('preview page count matches Playwright vector PDF page count and MediaBox', async ({ page, browserName }) => {
  await page.goto('/tests/fixtures/document-spike.html');
  await page.waitForFunction(() => document.body.dataset.ready === '1');
  const previewPages = await page.evaluate(() => Number(document.body.dataset.pageCount));
  expect(previewPages).toBe(3);

  // Zero CSP violations, zero eval, non-zero Sinhala/Tamil glyph width
  const glyphsOk = await page.evaluate(() => window.__spikeGlyphsOk());
  expect(glyphsOk).toBe(true);

  if (browserName === 'chromium') {
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    const parsed = readPdf(pdf);
    expect(parsed.pages.length).toBe(previewPages);
    expect(parsed.text).toContain('සම්මන්ත්‍රණය');
    expect(parsed.text).toContain('மாநாடு');
    // A4 MediaBox within ISO 216 tolerance (595.28 x 841.89 pt)
    expect(Math.abs(parsed.pages[0].mediaBox[2] - 595.28)).toBeLessThan(1.5);
    expect(Math.abs(parsed.pages[0].mediaBox[3] - 841.89)).toBeLessThan(1.5);
  }
});
```

- [ ] **Step 2: Spike two candidates** against `tests/fixtures/document-spike.html`:
  - **Candidate A:** `pagedjs` (MIT) running inside the preview frame. Measure CSP compatibility (does it require `'unsafe-eval'` or inline styles blocked by `public/_headers`?), multi-page table `<thead>` repeat, Sinhala/Tamil shaping, preview-to-`page.pdf()` page count parity, and Firefox/WebKit stability.
  - **Candidate B:** Deterministic DOM sheet paginator (`engine/documents/paginate.js`, zero third-party runtime dependencies) that measures authored blocks in an A4/A5 flow container after `document.fonts.ready` and `img.decode()`, packs them into explicit `.doc-page` sheets (`210mm x 297mm` or `148mm x 210mm`, `break-after: page`), splits long tables cleanly at `<tr>` boundaries with a cloned `<thead>` on continuation pages, keeps headings attached to at least two lines (or the following block), renders real DOM running headers/footers with resolved `Page N of M` and TOC page numbers, and pairs with `@page { size: 210mm 297mm; margin: 0; }` so browser print and `page.pdf` emit those exact sheets 1-to-1.
- [ ] **Step 3: Pick the winner** that passes 100% under strict CSP, produces zero page-count drift between Studio preview and `page.pdf()`, repeats `<thead>`, preserves selectable Sinhala/Tamil text, and works cleanly in Chromium, Firefox, and WebKit. Uninstall the unused candidate if any dependency was tried. Record measured results in `docs/decisions.md`.
- [ ] **Step 4: Run** `npx playwright test document-spike`. Expected: PASS across all three engines.
- [ ] **Step 5: Commit** `feat(engine): paged-media preview and vector PDF parity spike`.

---

### Task 3: Document brand rules and schema-driven slot facts

**Files:**
- Create: `engine/documents/rules.js`, `studio/document-facts.js`
- Test: `tests/document-rules.test.mjs`, `tests/studio-facts.test.mjs` (extend existing schema-sync test)

**Interfaces:**
- Consumes: `validateDocumentShape` (Task 1), `engine/rules.js` (`hasDash`, `mentionsPrize`, `isCutout`, `MAX_PARTNERS`, `MAX_SIGNATURES`, `speakersOutOfProtocol`), `getProfile`.
- Produces:
  - `checkDocument(doc: DocumentInput, profile: Profile, images?: Record<string, ImageInfo>): { refusals: string[], warnings: string[] }`
  - Rules enforced:
    - Schema shape errors become refusals.
    - Required fields per document type from `engine/document.schema.json` `x-documents`.
    - No em or en dashes in any front matter copy field OR anywhere in the Markdown body (skipping URLs, file paths, and fenced code blocks if explicitly marked `code`, while still checking prose, headings, tables, and captions).
    - Font allowlist: master refuses `outfit` and `poppins` (and warns on `lora` in print documents).
    - Prize wording: if `doc.award === true`, Section refuses and master warns (reusing `mentionsPrize`).
    - Signer limit (`MAX_SIGNATURES = 3`), partner limit (`MAX_PARTNERS = 6`).
    - Programme speaker portraits: Section requires cut-outs unless `photoOnGradient: true`, and warns with protocol guidance when `speakersOutOfProtocol(doc.speakers)` is true.
  - `studio/document-facts.js`: reads `x-documents` from `engine/document.schema.json` to expose `DOCUMENT_SLOTS`, `DOCUMENT_PAPERS`, `DOCUMENT_FIELDS` so Studio never duplicates hardcoded slot tables (closing Gap #6).

- [ ] **Step 1: Write the failing tests** covering dashes in Markdown body, required fields per document type, font restrictions, signer/partner limits, programme speaker cut-out and protocol rules, and schema-to-studio parity in `tests/studio-facts.test.mjs`.
- [ ] **Step 2: Run** `npm test` and confirm failure.
- [ ] **Step 3: Implement** `engine/documents/rules.js` and `studio/document-facts.js`.
- [ ] **Step 4: Run** `npm run check && npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): document brand rules and schema-driven slot facts`.

---

### Task 4: Document registry, Markdown compiler, shared print parts, and profile CSS pipeline

**Files:**
- Create: `engine/documents/registry.js`, `engine/documents/markdown.js`, `engine/documents/parts.js`, `engine/documents/documents.css`, `engine/documents/styles.js`, `engine/documents/index.js`
- Create: `engine/profiles/ieee-master/documents.js`, `engine/profiles/ieee-sri-lanka-section/documents.js`
- Modify: `engine/profiles/ieee-master/profile.js`, `engine/profiles/ieee-sri-lanka-section/profile.js` (expose `profile.documents` alongside `profile.treatments` without altering `profile.pieces`)
- Modify: `scripts/build-styles.mjs` (also generate `engine/documents/styles.js` from `engine/documents/documents.css` split by `@profile shared`, `@profile ieee-master`, `@profile ieee-sri-lanka-section`)
- Test: `tests/document-engine.test.mjs`, `tests/profiles.test.mjs` (verify every new document text-on-ground token pair meets WCAG AA >= 4.5:1)

**Interfaces:**
- Consumes: `engine/parts.js` (`esc`, `headline`, `bindHeadline`, `logo`, `sectionIdentifier`, `sectionLayout`, `partnerBand`, `icon`, `wholeDate`), `engine/tone.js`, `engine/slots.js` (`pickLogo`, `clearSpace`, `treatmentAvailable`), `engine/fonts.js` (`fontsCss`, `fontStack`), `engine/documents/paginate.js` (Task 2).
- Produces:
  - `DOCUMENTS` registry table in `engine/documents/registry.js`:
    - `letter` (A4 portrait, 210 x 297 mm, treatments: Section `classic`, `stripe`; Master `clean`, `band`)
    - `guide` (A4 portrait, 210 x 297 mm, treatments: Section `editorial`, `navy`; Master `editorial`, `blue`)
    - `report` (A4 portrait, 210 x 297 mm, treatments: Section `navy`, `light`; Master `dark`, `light`)
    - `programme` (A4 `210 x 297 mm` and A5 `148 x 210 mm`, treatments: Section `navy`, `light`; Master `blue`, `clean`)
    - `proposal` (A4 portrait, 210 x 297 mm, treatments: Section `navy`, `light`; Master `blue`, `clean`)
  - `compileDocumentMarkdown(body, ctx)` in `engine/documents/markdown.js`: compiles GFM headings, lists, tables (`<thead>` preserved), callouts (`> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!EXAMPLE]`, `> [!WHO]`), pull quotes (`> [!QUOTE]`), numbered step blocks (`:::steps` or numbered step lists), and figure blocks with optional `frame: laptop | phone | card` (opaque hairline/offset borders only) and slot resolution; strips/escapes any raw HTML `<script>` or unsafe attributes.
  - `buildDocument({ doc, treatment, paper, profile, assets, base }): { html, width, height, paper, ground, warnings }`
  - `availableDocumentTreatments(doc, profile, logoFiles): { id, title, note, ground, ok, reason? }[]` (gates dark-cover treatments on a confirmed dark-ground logo in `ieee-master`, identical to graphics).

- [ ] **Step 1: Write the failing tests**
  - `documents.css` builds cleanly into `styles.js` and stays in step (`npm run styles`).
  - Zero `rgba(`, `opacity`, `blur`, `filter`, `backdrop-filter`, `mask`, `mix-blend-mode`, `text-shadow`, or blurred `box-shadow` in `STYLES.shared`, `STYLES['ieee-master']`, or `STYLES['ieee-sri-lanka-section']`.
  - `STYLES['ieee-master']` contains zero ExCom tokens (`#0F6092`, `#0A4A75`, `#011F32`) and zero Section identifiers.
  - Markdown compiler renders callouts, framed figures, tables with `<thead>`, and escapes raw `<script>alert(1)</script>`.
  - `availableDocumentTreatments` blocks dark-cover master treatments when only a light-ground logo is uploaded.
- [ ] **Step 2: Run** `npm test` and confirm failure.
- [ ] **Step 3: Implement** the registry, Markdown compiler, shared print parts, `documents.css`, profile treatment metadata, `scripts/build-styles.mjs` extension, and `engine/documents/index.js`.
- [ ] **Step 4: Run** `npm run styles && npm run check && npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): document registry, markdown compiler, print parts and profile styles`.

---

### Task 5: Pagination and print quality checks

**Files:**
- Create: `engine/documents/checks.js`
- Create fixtures: `tests/fixtures/doc-host.html`, `tests/fixtures/doc-split-figure.html`, `tests/fixtures/doc-orphan-heading.html`, `tests/fixtures/doc-footer-collide.html`, `tests/fixtures/doc-empty-last.html`, `tests/fixtures/doc-low-dpi.html`
- Test: `tests/browser/document-checks.spec.js`

**Interfaces:**
- Produces `inspectDocument(doc: Document, opts?: { minDpi?: 150, footerClearPx?: 22 }): { problems: string[], warnings: string[], pageCount: number }`:
  1. **Split figure, table or callout:** flags any `.doc-figure`, `.doc-callout`, or non-splittable `.doc-card` whose content overflows its `.doc-page` body box or splits across two pages (splittable multi-page tables are checked per `<tr>` row and must carry a visible `<thead>` on every continuation page).
  2. **Lone heading at the bottom of a page:** flags any `h2`, `h3`, or `h4` whose bottom sits at the end of a page with no following paragraph, list item, figure, or table on that same page.
  3. **Text colliding with the footer:** flags any body element whose bounding rect bottom enters within `footerClearPx` of `.page-footer` (or overlaps it), or overflows the horizontal printable margin.
  4. **Empty trailing page:** flags any `.doc-page` (especially the final page) that contains no visible text or media outside its running header/footer.
  5. **Image below 150 dpi at printed size:** for every raster `<img>` (skipping `.svg` vector identifiers/logos), computes `dpiX = naturalWidth / (rect.width / 96)` and `dpiY = naturalHeight / (rect.height / 96)` at the actual CSS-to-print scale (`96 px = 1 inch`); flags any image with `Math.min(dpiX, dpiY) < minDpi` naming its slot/alt and exact printed DPI (e.g. `figure 1 prints at 88 dpi (minimum 150 dpi); upload a sharper image or narrow the figure frame`).

- [ ] **Step 1: Write the failing browser tests** asserting each of the 5 defect fixtures returns its exact problem message, and a clean multi-page fixture returns `{ problems: [], warnings: [], pageCount: 2 }`.
- [ ] **Step 2: Run** `npx playwright test document-checks` and confirm failure.
- [ ] **Step 3: Implement** `engine/documents/checks.js` and `tests/fixtures/doc-host.html`.
- [ ] **Step 4: Run** `npx playwright test document-checks` (Chromium, Firefox, WebKit). Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): pagination, footer clearance and 150 dpi document checks`.

---

### Task 6: Letter document type in both profiles

**Files:**
- Create: `engine/documents/types/letter.js`
- Create samples: `samples/ieee-master/document-letter.md`, `samples/ieee-sri-lanka-section/document-letter.md` (fictional names and `SAMPLE UNIT` logos only; zero personal data)
- Test: `tests/document-letter.test.mjs`, `tests/browser/document-letter.spec.js`

**Interfaces:**
- Consumes: `engine/documents/parts.js`, `engine/documents/markdown.js`, `engine/documents/paginate.js`, `engine/documents/checks.js`.
- Structure (spec 7.8, informed by the Section's official letterhead structure):
  - Letterhead: horizontal identifier left (76 mm wide in Section; unit logo box in master), sender unit block right (committee/unit name, postal address, web/email). Double hairline rule (`classic` / `clean`) or full-width dark header band with reversed horizontal identifier (`stripe` / `band`).
  - Metadata block: date, optional reference number (`ref`), addressee block (`recipient`), salutation, left-ruled subject line (`subject`).
  - Body: flowing Markdown paragraphs, bullet lists, and concise tables across 1 or 2 pages; page 2 carries a quiet continuation running header (`Subject` + `Page 2 of 2`) and the unit's footer.
  - Sign-off (`break-inside: avoid`): valediction, up to 3 signers (`signatures[]`) on white with un-recoloured scanned signature or hand-signing line, name, role, and unit.
  - Footer: hairline top rule, unit address and web address.

- [ ] **Step 1: Write the failing unit and browser tests**
  - Both 1-page and 2-page letters build all 4 treatments (2 per profile) with zero `inspectDocument` problems, zero forbidden CSS properties, horizontal Section identifier at >= 22.225 mm, and Sinhala/Tamil body text rendering cleanly.
  - Master letter without a logo renders `Your unit logo` placeholder and reports blocked download.
- [ ] **Step 2: Run** tests and confirm failure.
- [ ] **Step 3: Implement** `engine/documents/types/letter.js`, letter rules in `documents.css` (rebuild `styles.js`), and the two fictional sample files.
- [ ] **Step 4: Run** `npm run styles && npm run check && npm test && npx playwright test document-letter`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): letter document templates for both profiles`.

---

### Task 7: Quick guide document type in both profiles

**Files:**
- Create: `engine/documents/types/guide.js`
- Create samples: `samples/ieee-master/document-guide.md`, `samples/ieee-sri-lanka-section/document-guide.md` (with deterministic high-DPI sample screenshot fixtures generated by `scripts/make-fixtures.mjs` so every sample figure prints >= 150 dpi)
- Modify: `scripts/make-fixtures.mjs` (generate fictional clean UI screenshot fixtures in `samples/assets/sample-screen-laptop.png` and `sample-screen-phone.png` at 300 dpi equivalent sizes)
- Test: `tests/document-guide.test.mjs`, `tests/browser/document-guide.spec.js`

**Interfaces:**
- Structure (spec 7.8, modeled on the Section's Finance Portal Quick Guide quality bar with 100% opaque PDF-safe CSS):
  - Cover page (`@page cover` / no running header): `editorial` (pale grey ground `#F2F5F9` / `#F1F2F2`, opaque radial blue glows ending on the ground, horizontal identifier, bold title + subtitle, audience/summary chips, deep IEEE Blue quick-facts feature card) and `navy` / `blue` (full-bleed dark cover with opaque glows, reversed horizontal identifier, gold or cyan rule).
  - Interior pages: running header (guide title + section eyebrow) and running footer (unit name + `Page N of M`), numbered step cards with opaque circular step badges, tip / important / warning / example callout cards with left colour bar and opaque tint fill, framed screenshots (`frame: laptop | phone | card`, crisp 1 px hairline + optional 3 px solid offset border, zero blurred shadows or `rgba()`).
  - Low-DPI screenshot test: a 320 x 200 px fixture placed full-width triggers the `< 150 dpi` check in `document-guide.spec.js`.

- [ ] **Step 1: Write the failing unit and browser tests** (all 4 treatments fit with zero pagination/DPI problems; low-DPI screenshot fails `inspectDocument`; zero forbidden CSS properties).
- [ ] **Step 2: Run** tests and confirm failure.
- [ ] **Step 3: Implement** `engine/documents/types/guide.js`, guide styles in `documents.css`, fixture generator additions, and sample `.md` files.
- [ ] **Step 4: Run** `npm run styles && npm run check && npm test && npx playwright test document-guide`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): quick guide document templates for both profiles`.

---

### Task 8: Studio Documents mode, browser print-to-PDF, and CSP hashes

**Files:**
- Create: `studio/documents-model.js`, `studio/ui/document-form.js`, `studio/ui/document-previews.js`, `studio/ui/print.js`
- Modify: `studio/main.js`, `studio/ui/brief-form.js`, `studio/ui/uploads.js`, `studio/starters.js`, `studio/studio.css`, `studio/index.html`
- Modify: `public/_headers` (add SHA-256 hash of any document inline script, keeping zero `'unsafe-inline'` in `script-src` and zero `'unsafe-eval'`)
- Modify: `tests/deploy.test.mjs` (verify document inline script hashes alongside piece script hashes)
- Test: `tests/browser/studio-documents.spec.js`, `tests/browser/csp.spec.js`

**Interfaces:**
- Opener accepts:
  - Graphics blank starters (unchanged) + Documents blank starters (`Letter`, `Quick guide`, `Report`, `Programme`, `Proposal`) and sample starters (`?starter=letter-sample`, `?starter=guide-sample`).
  - Paste box auto-detects JSON graphic brief (`{...}`) OR Markdown document (`---...`).
  - URL hash auto-opens `#brief=...`, `#doc=...`, or `#docz=...`.
  - Removes the "arrive in a later version" message for documents.
- Workspace in Documents mode:
  - Toolbar: Profile switch (with Section warning), Paper selector (`A4` / `A5` for `programme`), Font selector, Copy document link (`#doc=` / `#docz=`), New design.
  - Left column: structured front-matter fields + Markdown body editor with quick-insert toolbar (Heading, Step list, Tip/Warning callout, Table, Figure slot) + schema-driven `Your images` panel (logos, cover visual, Markdown figures, signatures, partners) reading `studio/document-facts.js`.
  - Right column: Treatment selector + live multi-page sheet stack at true paper proportions, page count badge, pagination/resolution problems under "Problems" / "Worth a look", and **Save as PDF** button (disabled whenever any refusal, missing master logo, or pagination/DPI problem exists).
- **Browser print-to-PDF (`studio/ui/print.js`):**
  - Renders the approved treatment's paginated sheets into a dedicated print host/iframe with `@page { size: <w>mm <h>mm; margin: 0; }`, awaits `document.fonts.ready` and all `img.decode()`, invokes `frame.contentWindow.print()`, and displays a concise inline note ("Choose Save as PDF with Background graphics enabled; paper size and margins are already set"). Never uses raster `jspdf`.
- **`window.__studio` contract:**
  - Keeps `loadBrief`, `setImage`, `treatments`, `download`, `cloneOf`, `ready`, `printDocument`, `brief`, `state`, `imageInfo` 100% compatible with Plan 1.
  - Adds `loadDocument(markdownOrObj)` (and allows `loadBrief` to stay graphic-only or dispatch cleanly); `printDocument(id)` works identically for documents, returning `{ html, width, height, paper, pageCount, layout }` with all `blob:` images inlined as `data:` URLs so `render/` prints the exact sheets the Studio previewed.

- [ ] **Step 1: Write the failing browser tests** in `tests/browser/studio-documents.spec.js`:
  - Opening `/studio/#doc=...` loads a Section letter and renders paginated sheets with zero problems.
  - Opening `/#doc=...` redirects cleanly to `/studio/#doc=...` with zero ViewTransition errors.
  - Truncated `#docz=` link shows the paste box with "could not be read" and never throws.
  - Master letter without a logo shows `Your unit logo` and disables **Save as PDF**.
  - Uploading a low-DPI image into a Quick Guide figure slot shows the `< 150 dpi` problem and disables **Save as PDF**; replacing it with a sharp image clears the problem and enables **Save as PDF**.
  - Zero network requests carry image bytes (> 1 KB) during upload or print preparation.
  - Layouts at 375, 650, and 1440 px in both light and dark themes have zero horizontal scroll (`scrollWidth <= innerWidth`).
  - `csp.spec.js` passes with zero CSP violations in Documents mode.
- [ ] **Step 2: Run** tests and confirm failure.
- [ ] **Step 3: Implement** Studio Documents mode, browser print path, and `public/_headers` hash update.
- [ ] **Step 4: Run** `npm run check && npm test && npm run build && npx playwright test studio-documents csp studio`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(studio): documents mode, multi-page preview and print-to-PDF export`.

---

### Task 9: Local renderer vector PDF path, PDF-to-PNG page renderer, review sheets, and page goldens

**Files:**
- Create: `scripts/pdf-to-png.mjs` (renders every page of a vector PDF to PNG at 150 dpi using `pdfjs-dist` inside Playwright Chromium, zero native binaries)
- Modify: `package.json` (add pinned `pdfjs-dist` to `devDependencies`)
- Modify: `render/render.mjs`, `render/cli.mjs` (accept `.md` document files, `--paper a4|a5`, `--treatment t`; drive built Studio through `window.__studio.loadDocument` + `printDocument`; write `<profile>-<type>-<treatment>-<paper>.pdf` via Playwright `page.pdf` + multi-page `options.png`; never write raster PDF for documents)
- Modify: `scripts/catalog.mjs` (add `loadDocumentCatalog({ document, profile })` alongside untouched `loadCatalog()`)
- Modify: `scripts/review-sheet.mjs` (support `npm run sheet -- document [--type <type>] [--profile <id>]`, outputting `output/review/document-<type>-<profile>-<paper>.png` showing every page of each treatment at full resolution, individual page PNGs, and the vector PDFs)
- Modify: `scripts/goldens-update.mjs` (support `npm run goldens:update -- document`, writing `tests/goldens/document/<profile>/<type>-<treatment>-<paper>-pNN.png` ONLY for rows approved in `docs/approvals.md`)
- Modify: `tests/helpers/pdf.mjs` (also return `pages[i].text` and embedded font count so tests verify per-page text and non-empty last page)
- Create: `tests/render/document-render.test.mjs`, `tests/browser/document-goldens.spec.js`

**Interfaces:**
- `npm run render -- path/to/letter.md [--treatment classic] [--paper a4]` writes `output/<YYYY-MM-DD>-<slug>/` containing one selectable-text vector PDF per treatment plus `options.png`.
- `renderPdfPages(pdfBuffer, opts?: { dpi?: 150 }): Promise<Buffer[]>` in `scripts/pdf-to-png.mjs`.
- `docs/approvals.md` keeps the exact 6-column table: `| document | <profile> | <type> | <treatment> | <YYYY-MM-DD> | Sachintha Wickramasinghe |`.

- [ ] **Step 1: Write the failing tests**
  - `tests/render/document-render.test.mjs`: rendering `samples/ieee-sri-lanka-section/document-letter.md` writes 2 vector PDFs and `options.png`, each PDF has selectable Unicode text, embedded fonts, exact A4 MediaBox, and page count equal to the Studio preview.
  - `tests/browser/document-goldens.spec.js` (`@goldens`): compares every page of every approved document PDF (via `renderPdfPages`) against its committed page PNG golden within `0.002` at pixelmatch `0.1`, verifies exact page count, and fails on unapproved entries or orphan goldens.
- [ ] **Step 2: Run** tests and confirm failure.
- [ ] **Step 3: Implement** `scripts/pdf-to-png.mjs`, renderer `.md` path, `loadDocumentCatalog`, document review sheets, `goldens:update -- document`, and `tests/helpers/pdf.mjs` per-page text helper.
- [ ] **Step 4: Run** `npm run check && npm test && npm run test:render && node --test tests/render/document-render.test.mjs`. Expected: PASS.
- [ ] **Step 5: Approval Stop 1 (Batched: Letter and Quick guide).**
  - Run `npm run sheet -- document --type letter` and `npm run sheet -- document --type guide`.
  - Inspect EVERY generated page PNG at full resolution yourself and fix any spacing, contrast, overflow, or visual flaw before sharing.
  - Present the full-resolution review sheets (8 treatments across Letter and Quick guide in both profiles) and sample vector PDFs to Sachintha.
  - Wait for Sachintha's approval. Record verbatim in `docs/approvals.md`, then run `npm run goldens:update -- document` and verify `npx playwright test document-goldens --project=chromium` passes for Letter and Quick guide.
- [ ] **Step 6: Commit** `feat(render): vector PDF document renderer, PDF page goldens and approved letter and guide goldens`.

---

### Task 10: Report document type in both profiles

**Files:**
- Create: `engine/documents/types/report.js`
- Create samples: `samples/ieee-master/document-report.md`, `samples/ieee-sri-lanka-section/document-report.md` (multi-chapter sample including a 25-row table spanning pages, figures, callouts, and pull quotes)
- Test: `tests/document-report.test.mjs`, `tests/browser/document-report.spec.js`

**Interfaces:**
- Structure (spec 7.8, modeled on the Triple Helix 2026 report and the Editor's Handbook):
  - Full-bleed cover page: `navy` / `dark` (dark cover with opaque blooms/geometric rings, reversed horizontal identifier, report title, subtitle, edition/year badge, issuing unit) and `light` (pale wash/grey cover with crisp top rule, full-colour horizontal identifier, cover visual slot).
  - Contents page: automatically built from parsed `h2` chapters with resolved page numbers updated after pagination settles.
  - Numbered chapters: clean chapter eyebrow (`Chapter 01`), strong heading, flowing prose, figures with captions, multi-page tables repeating `<thead>` cleanly across page breaks, pull quotes (`> [!QUOTE]`) with thick IEEE Blue / Gold left bar.
  - Running header (chapter or report title) and running footer (unit name + `Page N of M`) on all interior pages, suppressed on cover and back cover.
  - Back cover page: unit identifier, summary/colophon, contact details, optional white partner band.

- [ ] **Step 1: Write the failing unit and browser tests** (cover, TOC with real page numbers, 25-row table spanning pages with repeated `<thead>`, back cover, zero `inspectDocument` problems, zero forbidden CSS, selectable text in every PDF page).
- [ ] **Step 2: Run** tests and confirm failure.
- [ ] **Step 3: Implement** `engine/documents/types/report.js`, report styles in `documents.css`, and samples.
- [ ] **Step 4: Run** `npm run styles && npm run check && npm test && npx playwright test document-report`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): report document templates for both profiles`.

---

### Task 11: Programme or agenda document type (A4 and A5) in both profiles

**Files:**
- Create: `engine/documents/types/programme.js`
- Create samples: `samples/ieee-master/document-programme.md`, `samples/ieee-sri-lanka-section/document-programme.md`
- Test: `tests/document-programme.test.mjs`, `tests/browser/document-programme.spec.js`

**Interfaces:**
- Paper sizes: supports both `a4` (`210 x 297 mm`, default) and `a5` (`148 x 210 mm`, compact booklet/handout scale with adjusted typography and margins so every line remains readable at arm's length).
- Structure (spec 7.8):
  - Cover page: event title, date, venue, optional cover visual, identifier (`navy` / `blue` dark cover; `light` / `clean` light cover).
  - Session timetable: structured day/track groups with time, session title, speaker/chair, and hall/room; breaks cleanly between rows without splitting a session entry.
  - Speaker directory: speaker cards with optional portraits (Section: cut-out or `photoOnGradient` on ExCom gradient, warning when out of protocol order; Master: circular/rounded framed portrait), bio snippet, role, and affiliation.
  - Venue, Wi-Fi/logistics notes, emergency/organiser contacts, and optional white partner band.

- [ ] **Step 1: Write the failing unit and browser tests** (both A4 and A5 build all 4 treatments cleanly with zero pagination problems; A5 PDF MediaBox measures 419.53 x 595.28 pt within ISO 216 tolerance; Section speaker portraits enforce cut-out rule and warn on out-of-protocol order).
- [ ] **Step 2: Run** tests and confirm failure.
- [ ] **Step 3: Implement** `engine/documents/types/programme.js`, A4 and A5 programme styles in `documents.css`, and samples.
- [ ] **Step 4: Run** `npm run styles && npm run check && npm test && npx playwright test document-programme`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(engine): programme document templates in A4 and A5 for both profiles`.

---

### Task 12: Proposal document type in both profiles, plus batched approval of Report, Programme, and Proposal

**Files:**
- Create: `engine/documents/types/proposal.js`
- Create samples: `samples/ieee-master/document-proposal.md`, `samples/ieee-sri-lanka-section/document-proposal.md`
- Test: `tests/document-proposal.test.mjs`, `tests/browser/document-proposal.spec.js`

**Interfaces:**
- Structure (spec 7.8, modeled on IEEE Sri Lanka sponsorship proposals):
  - Cover page: proposal title, event/initiative name, date/year, prepared-for optional line, identifier (`navy` / `blue` dark cover; `light` / `clean` light cover).
  - Executive summary & key reach metrics strip (opaque metric cards: attendees, reach, universities, duration).
  - The case: structured Markdown sections, past highlights, audience breakdown.
  - Packages or tiers (`tiers[]` in front matter or comparison table in body): renders either as balanced tier cards (with the featured/title tier in deep IEEE Blue + white text, others in crisp white hairline cards, `break-inside: avoid`) AND/OR a structured tier comparison matrix table.
  - Contacts & next steps page: contact table (using fictional placeholders in samples), bank/process note slot, optional partner band.

- [ ] **Step 1: Write the failing unit and browser tests** (all 4 treatments build cleanly with tier cards + comparison table, zero `inspectDocument` problems, zero forbidden CSS).
- [ ] **Step 2: Run** tests and confirm failure.
- [ ] **Step 3: Implement** `engine/documents/types/proposal.js`, proposal styles in `documents.css`, and samples.
- [ ] **Step 4: Run** `npm run styles && npm run check && npm test && npx playwright test document-proposal`. Expected: PASS.
- [ ] **Step 5: Approval Stop 2 (Batched: Report, Programme A4 & A5, Proposal).**
  - Run `npm run sheet -- document --type report`, `--type programme`, and `--type proposal`.
  - Inspect EVERY generated page PNG at full resolution yourself and fix any flaw before sending.
  - Send full-resolution review sheets (12 treatments / 16 paper variants) and sample vector PDFs to Sachintha.
  - Wait for Sachintha's approval. Record verbatim in `docs/approvals.md`, then run `npm run goldens:update -- document` and verify `npx playwright test document-goldens --project=chromium` passes 100% across all 5 document types.
- [ ] **Step 6: Commit** `feat(engine): proposal templates and approved report, programme and proposal goldens`.

---

### Task 13: The `ieee-documents` skill

**Files:**
- Create: `skills/ieee-documents.md`
- Modify: `site/kit.mjs` (also package `dist/kit/ieee-documents.md` and `dist/kit/ieee-documents.zip` containing `SKILL.md`, `references/document.schema.json`, and `LICENSE`)
- Modify: `tests/skills.test.mjs` (add full validation suite for `skills/ieee-documents.md`)

**Interfaces:**
- Front matter matches handbook skill format: `name: ieee-documents`, `description`, `whenToUse`, `tools`, `requiresCredentials: []`, `writeGate: none`, `audience: public`.
- Covers:
  - Profile selection rules (`ieee-master` vs `ieee-sri-lanka-section`, identical criteria to `ieee-graphics`).
  - Document table listing all 5 types (`letter`, `guide`, `report`, `programme`, `proposal`), required & optional front matter fields, paper sizes (`a4`, plus `a5` for `programme`), and treatments per profile.
  - Markdown authoring syntax: callouts (`> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!EXAMPLE]`, `> [!WHO]`), pull quotes (`> [!QUOTE]`), numbered step lists, framed figures (`upload:` placeholders), tables, and limits (`signatures 3`, `partners 6`).
  - Copy rules: zero em/en dashes, award prize rule, exact names, speaker protocol order (chairs, Professors, Doctors), never fetch/invent photos or logos, never post/email/sign in.
  - Output hand-off: `#doc=` / `#docz=` studio link (or raw Markdown to paste when very long), plus local `npm run render -- <file.md>` command when a terminal is available.

- [ ] **Step 1: Write the failing tests** in `tests/skills.test.mjs`:
  - Front matter parses with all required keys.
  - Every document type, field, paper size, and treatment in the skill table matches `engine/document.schema.json` and `engine/documents/registry.js`.
  - Limits block matches `MAX_SIGNATURES` and `MAX_PARTNERS`.
  - Example `#doc=` link decodes via `documentFromFragment` to Markdown matching the example fenced block and passes `validateDocumentShape` + `checkDocument`.
  - Zero em/en dashes; explicitly states "never posts" and speaker protocol order.
- [ ] **Step 2: Run** `npm test` and confirm failure.
- [ ] **Step 3: Write** `skills/ieee-documents.md` and extend `site/kit.mjs`.
- [ ] **Step 4: Run** `npm run check && npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skills): ieee-documents skill and downloadable kit bundle`.

---

### Task 14: Website guide, Documents gallery section, Get the kit update, and final verification

**Files:**
- Create: `site/guides/document.md` (`/guides/document/`, group `make`, order `6`)
- Modify: `site/gallery.mjs`, `site/asset-manifest.mjs`, `site/assets.mjs` (render approved document cover + page thumbnails into `site/assets/gallery/document/` and display a **Documents** section on `/gallery/` linking to `/studio/#doc=...` with `upload:` placeholders; render share image for `/guides/document/`)
- Modify: `site/get-the-kit.md` (update `ieee-documents` card from `Next: Plan 2` to `Live now` with `/kit/ieee-documents.zip` and `/kit/ieee-documents.md` download links and a document prompt example)
- Modify: `docs/plans/roadmap.md` (update Plan 2 status once ready)
- Create: `docs/plans/plan-2-handover.md` (same hand-over format as Plan 1, documenting every decision made, test counts, and any gaps Plan 3 Slides will meet)
- Modify: `tests/browser/site.spec.js` (assert `/guides/document/` loads cleanly, `/get-the-kit/` offers both `ieee-graphics` and `ieee-documents` ZIP/Markdown downloads, and `/gallery/` renders every approved document tile with valid `#doc=` Studio links)

- [ ] **Step 1: Write the failing tests** in `tests/browser/site.spec.js` and `tests/catalog.test.mjs`.
- [ ] **Step 2: Run** tests and confirm failure.
- [ ] **Step 3: Implement** `site/guides/document.md`, gallery & asset-manifest document support, and `site/get-the-kit.md` updates. Run `npm run site:assets` and `npm run build`.
- [ ] **Step 4: Approval Stop 3 (Website updates).**
  - Capture full-resolution screenshots of `/guides/document/`, `/gallery/#document`, and `/get-the-kit/` at 1440 px and 375 px in light and dark themes, inspect every screenshot, and send to Sachintha for approval.
  - Record approval in `docs/approvals.md`.
- [ ] **Step 5: Full verification gate and whole-branch review:**
  - Run `npm run check` (dash guard + secret guard)
  - Run `npm test` (all unit + schema + skill + deploy CSP tests)
  - Run `npm run build && npm run check:build`
  - Run `npm run test:browser:quick` (Chromium, Firefox, WebKit)
  - Run `npx playwright test goldens document-goldens --project=chromium` (all 92 graphic goldens + all approved document page goldens)
  - Run `npm run test:render && node --test tests/render/document-render.test.mjs`
  - Spot-check one generated vector PDF (with opaque glows and a framed figure) on iOS / macOS Preview to confirm zero grey squares in real Apple PDF rendering.
  - Inspect `git log --format=%B origin/main..HEAD` to verify zero `Co-Authored-By`, zero `Generated with`, and zero em/en dashes.
- [ ] **Step 6: Commit** `feat(site): document guide, documents gallery section and ieee-documents kit download` and open a pull request to `main` summarising what was built, every test result, and every approval recorded. Do not merge it.
