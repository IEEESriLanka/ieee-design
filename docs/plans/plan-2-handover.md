# Plan 2 hand-over: where Documents stand, and how Plan 3 starts

Written at the end of Plan 2 (2026-12-05) so Plan 3 (Slides) and any follow-up on `design.ieee.lk` can start from the repository alone. Read it with `README.md`, `docs/design.md` (the spec), `docs/plans/roadmap.md`, `docs/plans/plan-1-handover.md`, `docs/decisions.md` and `docs/approvals.md`.

## Where things stand

- **Plan 2 is built, visually approved across all three stops, and open as a pull request from `plan-2-documents` to `main`.**
  - Document input format (`engine/document.schema.json`, `engine/document.js`): YAML front matter plus Markdown body, `#doc=` (base64url) and `#docz=` (raw-deflate via `fflate` over 4000 chars) fragment encoding, upload placeholder discovery across front matter and inline body figures, and `/#doc=` / `/#docz=` redirect to `/studio/` in `public/theme-init.js`.
  - Deterministic paged-media engine (`engine/documents/`): zero runtime dependencies, fixed `.doc-page` sheets (`210mm x 297mm` A4 and `148mm x 210mm` A5) paired with `@page { size: <w>mm <h>mm; margin: 0; }`, repeating `<thead>` continuation tables, automatic TOC page resolution, keep-together guards for headings + intro + figures, and strict 100% opaque colours (zero `rgba()`, `opacity`, blur, filter, mask, blend modes, box-shadow or text-shadow).
  - Five document types in both profiles (`ieee-master` and `ieee-sri-lanka-section`), 20 treatments across 24 paper variants:
    - `letter` (A4): Master `clean`, `band`; Section `classic`, `stripe`.
    - `guide` (A4): Master `editorial`, `blue`; Section `editorial`, `navy`.
    - `report` (A4): Master `dark`, `light`; Section `navy`, `light`.
    - `programme` (A4 and A5 booklet): Master `blue`, `clean`; Section `navy`, `light`.
    - `proposal` (A4): Master `blue`, `clean`; Section `navy`, `light`.
  - Pagination and print-quality checks (`engine/documents/checks.js`): overflow against page footer/safe bottom, lone headings at page bottom, split figures/callouts/cards, 150 dpi effective print resolution check for uploaded screenshots/figures, empty trailing page detection, and image decode verification.
  - Studio Documents mode (`studio/documents-model.js`, `studio/ui/document-form.js`, `studio/ui/document-previews.js`, `studio/ui/print.js`, `studio/main.js`): opener tabs for graphics and documents, starter documents, structured front matter + Markdown editor, full-resolution figure uploads (never downscaled), live multi-page preview, and browser vector PDF export (**Save as PDF**).
  - Local vector PDF renderer and page-by-page goldens (`render/render.mjs`, `render/cli.mjs`, `scripts/pdf-to-png.mjs`, `scripts/catalog.mjs`, `scripts/render-entries.mjs`, `scripts/review-sheet.mjs`, `scripts/goldens-update.mjs`): renders `.md` files with `--paper a4|a5` to selectable-text vector PDFs, rasterises PDF pages at 150 dpi inside Playwright Chromium via pinned `pdfjs-dist@6.5.438` (zero native binaries), and commits 86 approved page goldens under `tests/goldens/document/` without altering any of the 92 approved graphic goldens.
  - Skill and kit download (`skills/ieee-documents.md`, `site/kit.mjs`): ships `dist/kit/ieee-documents.md` and `dist/kit/ieee-documents.zip` (`SKILL.md`, `references/document.schema.json`, `LICENSE`), verified by `tests/skills.test.mjs`.
  - Website updates (`site/guides/document.md`, `site/guides/index.md`, `site/pages.mjs`, `site/gallery.mjs`, `site/gallery.md`, `site/asset-manifest.mjs`, `site/get-the-kit.md`): `/guides/document/` guide, `#document` Documents section on `/gallery/` with 24 approved cover WebP thumbnails opening `/studio/#doc=...` (all local paths replaced by `upload:` placeholders), and `ieee-documents` promoted to **Live now** on `/get-the-kit/`.

## Approvals recorded (`docs/approvals.md`)

1. **Stop 1 (2026-12-05):** Letter and Quick guide (8 treatments across both profiles, 18 page goldens).
2. **Stop 2 (2026-12-05):** Report, Programme (A4 and A5), and Proposal (12 treatments across 16 paper variants in both profiles, 68 additional page goldens; 86 total document page goldens).
3. **Stop 3 (2026-12-05):** Website updates (`/guides/document/`, `/gallery/#document`, `/get-the-kit/`, and share cards at 1440 px and 375 px in light and dark themes).

## Verification results (final branch run, 2026-12-05)

- `npm run check`: PASS (dash guard + secret guard).
- `npm test`: 325/325 passed (unit, schema, rules, catalog, skills, site build, deploy CSP).
- `npm run build && npm run check:build`: PASS (19 static pages, 102 approved gallery treatments, `sitemap.xml`, both `ieee-graphics` and `ieee-documents` kit bundles).
- `npm run test:browser:quick` (Chromium, Firefox, WebKit): 537/537 passed (535/537 in the 5-worker batch + 2/2 transient Firefox page-setup timeouts verified cleanly in targeted re-run).
- `npx playwright test goldens document-goldens --project=chromium`: 97/97 passed (all 92 approved graphic goldens untouched + all 86 approved document page goldens across 24 variants).
- `npm run test:render` + `tests/render/document-render.test.mjs`: 12/12 passed (10 graphic + 2 multi-page vector PDF document render tests).

## Key technical decisions (Plan 2 rulings)

1. **Deterministic DOM sheet pagination over `pagedjs`:** `engine/documents/paginate.js` paginates explicit `.doc-page` sheets directly in the iframe with zero runtime dependencies. All configuration is read from `data-*` attributes and `<template>` slots so one constant inline script covers every document type and paper size.
2. **Minifier-proof CSP hash for `paginateScript()`:** `paginateScript()` returns a static string literal rather than `Function.prototype.toString()`. Otherwise Vite/Rolldown minifies the function body in `dist/`, changing its SHA-256 hash relative to Node tests and failing CSP in production. Pinned in `public/_headers`: `'sha256-J5CA50CcU3lQR1YavJnurE79qn6+hk0Af9Bg8Tjj0uY='`.
3. **Post-pagination image decode wait:** `paginate.js` awaits image decoding both before and after `paginateDocument(document)` so images cloned from `<template>` headers and footers finish decoding before `body.dataset.ready = '1'`.
4. **Pure-JS PDF rasterisation (`pdfjs-dist@6.5.438`):** PDF-to-PNG golden comparison runs inside Playwright Chromium using `pdfjs-dist` at 150 dpi (no `poppler`/`pdftoppm` binary dependency, works identically on Windows and Linux CI). Note: in `pdfjs-dist` v6, call `loadingTask.destroy()` rather than `pdf.destroy()`.
5. **Document webfonts path:** `engine/documents/index.js` passes `fontsCss(root + 'engine/fonts/', ...)` with both `--doc-font` (Open Sans) and `--doc-display` (Outfit in Section, Open Sans in Master), preventing Arial fallback inside iframe `srcdoc` previews and printed PDFs.
6. **Configurable Playwright port:** `playwright.config.js` supports `PLAYWRIGHT_PORT` (default `5179`) so parallel checkouts on the same machine do not collide on Vite dev ports.
7. **Group-first guide sorting:** `guides()` in `site/pages.mjs` sorts by `GUIDE_GROUPS` index first and `meta.order` second, so adding new `make` guides (such as `document` at order 6, or Plan 3's slide deck guide at order 7) never interleaves them into `images` or `assistants` in the sidebar.
8. **Gallery document thumbnails:** All 24 approved document variants (including A4 and A5 programmes) render cover thumbnails at 800 px WebP (`site/assets/gallery/document/<profile>/<type>-<treatment>-<paper>.webp`), producing full 4-column desktop / 3-column tablet / 2-column mobile rows (12 per profile, zero orphan tiles).

## Alignment note for `site-revamp` (PR #5)

Branch `plan-2-documents` deliberately avoided touching `site/build.mjs`, `site/site.css`, `studio/ui/chrome.css`, `studio/ui/header.js`, and the gallery jump bar so merging PR #5 (`site-revamp`) and Plan 2 stays clean. Once both branches are merged into `main`, add two small follow-up entries on `main`:

1. **`site/folders.mjs`:** Add a Documents glass folder to `FOLDERS`:
   ```js
   {
     piece: 'document', label: 'Documents', meta: 'Multi-page A4 & A5 PDFs', guide: '/guides/document/', guideName: 'document', art: 'poster', seed: 13,
     picks: [
       'document/ieee-master/letter-clean-a4.webp',
       'document/ieee-sri-lanka-section/guide-editorial-a4.webp',
       'document/ieee-sri-lanka-section/report-navy-a4.webp',
       'document/ieee-sri-lanka-section/proposal-navy-a4.webp',
     ],
   }
   ```
2. **`site/build.mjs` (`bentoArt`):** Map `guides/document` to an approved document cover thumbnail such as `document/ieee-sri-lanka-section/guide-editorial-a4.webp` so the `/guides/` bento grid displays a real document preview card.

## Known minors left open (none blocks use)

- **Real Apple Preview / iOS PDF spot-check:** Automated tests verify zero `rgba()`, `opacity`, blur, filter, mask, blend mode, box-shadow, or text-shadow in all document CSS and SVG output plus vector MediaBox and selectable text in Chromium PDFs. Before public launch posts, open one exported vector PDF (e.g. Section `guide-navy-a4.pdf`) on an iPhone or Mac Preview to visually confirm zero grey squares in Apple's PDF renderer.
- **Speaker lineup flyer goldens:** Still tracked from Plan 1 handover; Plan 2 did not alter any graphic goldens (all 92 remain intact and passing).
- **Vite bundle size notice:** `dist/assets/studio-*.js` is ~559 kB (includes `jspdf` and `html2canvas` from Plan 1 graphics). Code-splitting heavy export modules on demand can be done in Plan 3 or Plan 5 if desired.

## Gaps Plan 3 (Slides) will meet

1. **Deck input format and fragment prefix:** Follow the `engine/document.js` pattern (`#deck=` / `#deckz=` via `fflate`, plus redirect in `public/theme-init.js` and paste detection in `studio/ui/brief-form.js` `readPasted`).
2. **Vector PDF print path is ready to reuse:** `studio/ui/print.js` (`printDocumentInBrowser`) and `render/render.mjs` (`page.pdf({ preferCSSPageSize: true, printBackground: true })`) already support arbitrary page dimensions; a 16:9 widescreen `@page { size: 338.67mm 190.5mm; margin: 0; }` sheet prints 1-to-1 with zero new print plumbing.
3. **Browser `.pptx` generation and CSP:** Keep any `.pptx` writer pure-JS (no `'unsafe-eval'`, no CDN fonts) and pin its exact version in `package.json`. If slides add a new inline preview script, keep it a static string literal like `paginateScript()` and add its SHA-256 hash to `public/_headers` (verified by `tests/deploy.test.mjs`).
4. **Two-font fit check and LibreOffice smoke render:** Plan 3 introduces native `.pptx` export alongside HTML/PDF preview; verify slide layout parity both in Chromium and via LibreOffice headless smoke rendering in local verification.
5. **Website integration:** Adding `site/guides/slide-deck.md` with `group: make, order: 7` will automatically place it right after `Document` in the sidebar thanks to the group-first sort in `site/pages.mjs`.
