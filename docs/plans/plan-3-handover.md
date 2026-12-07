# Plan 3 Handover: Slides (`ieee-slides`) and Chapter/AG Palettes

**Branch:** `plan-3-slides`
**Plan:** `docs/plans/plan-3-slides.md`
**Spec:** `docs/design.md` sections 7.9, 8, 9, and 10

## What Plan 3 delivered

1. **Deck schema, parser and fragments (`engine/deck.schema.json`, `engine/deck.js`, `public/theme-init.js`, `scripts/brief.mjs`):**
   - YAML front matter (`v: 1`, `deck: true`, `profile`, `title`, optional `palette`, `treatment`, `event`, `date`, `venue`, `unit`, `logo`/`logos`, `partners`, `qr`, `images`, `speakers`) plus Markdown slide outline (`## Slide title`, `layout: <id>`, `notes:` / `:::notes ... :::`).
   - Shareable `#deck=` (base64url) and `#deckz=` (raw-deflate via `fflate` over 4,000 chars) fragment links, forwarded from `/` to `/studio/`.
2. **Chapter and Affinity Group colour system (`engine/profiles/ieee-master/accents.js`, `tests/master-accents.test.mjs`):**
   - Six WCAG AA-verified official IEEE Expanded Palette families (`blue`, `teal`, `purple`, `green`, `orange`, `red`) available across **Graphics**, **Documents**, **Slide Decks** (HTML, 16:9 vector PDF, and OOXML `.pptx` `a:clrScheme`), and all three Studio toolbars (`Chapter / AG colour` dropdown, `ieee-master` only).
   - Default `blue` is a byte-identical no-op, preserving all 92 graphic goldens and 86 document goldens untouched.
3. **13 official IEEE Corporate slide layouts (`engine/slides/`):**
   - Modeled directly on the official `brand-experience.ieee.org` Corporate PowerPoint templates (`slide1.png` and `slide1teal.png`): frame-in-frame bookends (`title`, `section`, `closing`) with outer brand mat, rounded deep card, piercing vertical hairline rule, asymmetric 4-photo cover mosaic, and white QR showcase card; plus `agenda`, `bullets`, `two-column`, `image-text`, `full-image`, `stats`, `quote`, `people` (Section arched ExCom portraits vs Master double-ring circular portraits), `timeline`, and `partners`.
   - Two treatments per profile: `ieee-master` (`clean`, `dark`) and `ieee-sri-lanka-section` (`editorial`, `navy`).
   - Deterministic two-font text-fit checker (`engine/slides/metrics.js`) verifying both Open Sans and Calibri.
   - 100% opaque HTML + exact 16:9 `@page { size: 13.3333in 7.5in; margin: 0; }` vector PDF output (`engine/slides/html.js`).
4. **Native browser OOXML `.pptx` writer, reader and CI smoke (`engine/slides/pptx.js`, `engine/slides/pptx-reader.js`, `scripts/pptx-smoke.mjs`, `.github/workflows/ci.yml`):**
   - Zero-dependency `fflate` OOXML builder emitting 13 named slide layouts in `slideMaster1.xml`, Calibri editable text boxes, native ellipses and rounded corners, embedded PNG/JPEG media, dynamic Chapter/AG theme XML, and real `notesSlideN.xml` speaker notes.
   - Automated LibreOffice Impress headless conversion smoke test in CI.
5. **Studio Decks mode (`studio/decks-model.js`, `studio/ui/deck-form.js`, `studio/ui/deck-previews.js`, `studio/main.js`):**
   - Live 16:9 slide previews, speaker notes view, Chapter/AG palette selector, upload slots, instant **Download PPTX** and **Save as PDF**, verified under strict CSP with zero violations.
6. **Local deck renderer, review sheets and 52 committed slide goldens (`render/render.mjs`, `scripts/catalog.mjs`, `scripts/review-sheet.mjs`, `scripts/goldens-update.mjs`, `tests/goldens/deck/`):**
   - `npm run render -- path/to/deck.md` writes editable `.pptx`, selectable-text 16:9 vector `.pdf`, and `options.png`.
   - 52 approved slide goldens (13 layouts x 4 themes) locked in `tests/goldens/deck/` and verified by `tests/browser/deck-goldens.spec.js`.
7. **`ieee-slides` skill, kit bundle and `design.ieee.lk` updates (`skills/ieee-slides.md`, `site/kit.mjs`, `site/guides/slide-deck.md`, `site/gallery.mjs`, `site/folders.mjs`, `site/get-the-kit.md`, `studio/ui/header.js`):**
   - Downloadable `/kit/ieee-slides.zip` and `/kit/ieee-slides.md`.
   - New `/guides/slide-deck/` guide, `/gallery/#deck` section with 4 approved deck cover thumbnails, 7th glass folder on home, updated mega-menu, and promoted `ieee-slides` card on `/get-the-kit/`.

## Ready for Plan 4 (`ieee-web`)

- The official `brand-experience.ieee.org` Digital Style Guide findings (top black meta-nav bar, `#00629B` primary + Chapter/AG expanded palettes, Open Sans >= 15px / 1.5 line-height, pill CTA button hierarchy, accessibility and motion guards) align cleanly with `engine/profiles/ieee-master/accents.js` and `design.ieee.lk`.
- Plan 4 can now build `ieee-web`, reference web components, and the automated web compliance checker and run it directly against `design.ieee.lk`.
