# Plan 3: Slides (`ieee-slides`) Implementation Plan

**Spec:** `docs/design.md` sections 7.9, 8, 9, and 10.
**Roadmap:** `docs/plans/roadmap.md` (Plan 3 of 5).
**Branch:** `plan-3-slides` (branched from `main` `93d98c1`).

## Goal

Build the full 16:9 presentation deck subsystem across both IEEE brand profiles (`ieee-master` and `ieee-sri-lanka-section`):
1. One deterministic box-model scene graph (`SlideScene`) powering two outputs:
   - Live 16:9 HTML preview and selectable-text vector PDF (1 slide per page via `@page { size: 338.67mm 190.5mm; margin: 0; }`, reusing Plan 2's print path).
   - Native editable PowerPoint (`.pptx`) generated directly in the browser with zero new dependencies (`fflate` OOXML writer): 13 named slide layouts in `slideMaster1.xml`, real Calibri text boxes, embedded images, opaque vector shapes, and real speaker notes (`notesSlideN.xml`).
2. All 13 Spec 7.9 layouts: `title`, `agenda`, `section`, `bullets`, `two-column`, `image-text`, `full-image`, `stats`, `quote`, `people`, `timeline`, `partners`, `closing`.
3. Two-font fit check (Open Sans for HTML/PDF + Calibri for `.pptx`) so every text box fits cleanly in both preview/PDF and PowerPoint/Google Slides.
4. PPTX reader tests + LibreOffice headless smoke render in CI.
5. Studio Decks mode, local `npm run render` deck support, slide-by-slide PDF goldens, `ieee-slides` downloadable skill, and `design.ieee.lk` website integration (`/guides/slide-deck/`, `/gallery/#deck`, glass folder, mega-menu, `/get-the-kit/`).

## Standing constraints

- Zero em dashes or en dashes anywhere (files, copy, skills, commits, PRs).
- Zero `rgba()`, `opacity`, `blur`, `filter`, `backdrop-filter`, `mask`, `mix-blend-mode`, `box-shadow`, or `text-shadow` in any slide HTML/CSS or exported PDF/PPTX (100% opaque colours, Apple Preview safe).
- Zero `'unsafe-eval'` or inline scripts outside hashed constants in `public/_headers`.
- Identifier on the title slide; every content slide carries the consistent footer/corner mark (Section "Usage across materials").
- Zero changes to any existing graphic (92) or document (86) goldens.
- Never commit reference `.pptx` files or personal data.
- Pause at Approval Stops (full-resolution inspection first) before committing new goldens or opening the PR.

## Geometry and colour treatments

- **Canvas:** 16:9 widescreen `1920 x 1080` virtual units (`144 units/inch` = exact OOXML `13.3333 in x 7.5 in`, `12,192,000 x 6,858,000 EMU`, `pt = units * 0.5`). Safe margin: `80` units all around; footer band height: `64` units on slides 2..N.
- **Two treatments per profile:**
  - `ieee-master`:
    - `clean`: pale grey `#F2F5F9` / white `#FFFFFF` content slides with IEEE Blue `#00629B` headings and Dark Blue `#002855` cover/section slides.
    - `dark`: full-deck Dark Blue `#002855` presentation theme for dim auditoriums with white typography, Cyan `#00B5E2` accents, and white partner card.
  - `ieee-sri-lanka-section`:
    - `editorial`: Finance Portal look: pale Section wash `#F2F5F9` content slides with opaque glows and white hairline cards; deep Navy `#000A27` cover/section slides with Gold `#D4A84B` accent rule.
    - `navy`: full-deck Section Navy `#000A27` for auditoriums with opaque blue blooms, Gold `#D4A84B` accent lines, white typography, and ExCom gradient `#0F6092` to `#011F32` speaker cards.

---

## Tasks

### Task 1: Deck schema, Markdown outline parser, and `#deck=` / `#deckz=` fragments
- Create: `engine/deck.schema.json`, `engine/deck.js`, `tests/deck.test.mjs`
- Modify: `public/theme-init.js` (forward `/#deck=` and `/#deckz=` to `/studio/`), `scripts/brief.mjs` (support deck `.md` files)
- Format: YAML front matter (`v: 1`, `profile`, `deck: true`, `title`, `subtitle?`, `event?`, `date?`, `venue?`, `unit?`, `treatment?`, `logo?`, `logos?`, `partners?`, `images?`, `speakers?`) + Markdown slides separated by `## Slide title` (or `---` before `##`), optional `layout: <id>` line, optional `notes:` / `:::notes ... :::` speaker notes, and `upload:` slot discovery (`deckPlaceholderSlots`).
- Fragment encoding: `#deck=` (base64url) and `#deckz=` (raw-deflate via `fflate` above 4000 chars).
- Verify: `npm run check && npm test`.

### Task 2: Slide registry, two-font fit checker, brand rules, HTML/PDF renderer, and profile treatments
- Create:
  - `engine/slides/registry.js` (13 layout IDs, canvas `1920 x 1080`, `144 px/in`, `@page` `338.67mm x 190.5mm`)
  - `engine/slides/metrics.js` (deterministic line-wrap and height measurement for both Open Sans and Calibri, reporting overflow in either font with exact box name and overflow count)
  - `engine/slides/rules.js` (deck-level brand rules: dash check, award prize rule, profile/logo checks, partner limit 6, people limit 6, Section speaker cut-out/protocol check, layout validity)
  - `engine/slides/html.js` (pure `SlideScene[]` to self-contained HTML + print CSS renderer with zero opaque-rule violations and zero inline scripts)
  - `engine/slides/index.js` (`buildDeck`, `availableDeckTreatments`)
  - `engine/profiles/ieee-master/slides.js`, `engine/profiles/ieee-sri-lanka-section/slides.js` (and export `slides` from both profile `index.js`)
  - `studio/deck-facts.js`
  - `tests/deck-rules.test.mjs`, `tests/deck-metrics.test.mjs`
- Verify: `npm run check && npm test`.

### Task 3: Core 7 slide layouts (`title`, `agenda`, `section`, `bullets`, `two-column`, `image-text`, `closing`)
- Create: `engine/slides/layouts/shared.js`, `engine/slides/layouts/core.js`, `tests/deck-layouts-core.test.mjs`, `tests/browser/deck-core.spec.js`
- Every layout emits positioned `SlideScene` primitives (`rect`, `line`, `text`, `bullets`, `image`) with exact coordinates inside the 80-unit safe area, title slide full identifier, content slide footer mark + slide number, and two-font fit verification on every text box.
- Verify: unit tests + Chromium/Firefox/WebKit browser rendering check.

### Task 4: Remaining 6 slide layouts (`full-image`, `stats`, `quote`, `people`, `timeline`, `partners`) and 13-layout showcase samples
- Create: `engine/slides/layouts/extended.js`, `samples/ieee-master/deck-showcase.md`, `samples/ieee-sri-lanka-section/deck-showcase.md`, `tests/deck-layouts-all.test.mjs`, `tests/browser/deck-all.spec.js`
- Full-bleed image layout uses opaque navy/blue caption bands (never translucent overlays). People layout places Section portraits on the ExCom gradient (`#0F6092` to `#011F32`) and Master portraits in circular frames. Partners layout keeps all partner logos inside a white card strictly smaller than the IEEE/Section identifier.
- Verify: all 13 layouts in both profiles and both treatments pass unit, opaque-CSS, contrast, two-font fit, and browser layout checks.

### Task 5: Pure-JS browser `.pptx` writer, PPTX reader verifier, and LibreOffice CI smoke render
- Create:
  - `engine/slides/pptx.js` (ECMA-376 OOXML writer using `fflate.zipSync`: 16:9 presentation, theme XML with profile colours and Calibri font, `slideMaster1.xml`, 13 named `slideLayout1..13.xml`, real editable `<p:sp>` text boxes in Calibri, real `<p:pic>` embedded PNG/JPEG media with SVG-to-PNG fallback helper for browser/Node, vector shapes, and `notesSlideN.xml` speaker notes)
  - `engine/slides/pptx-reader.js` (reads `.pptx` via `fflate.unzipSync` and returns structured slides, layouts, text boxes, fonts, EMU bounds, images, and speaker notes)
  - `tests/deck-pptx.test.mjs` (writes `.pptx` for all 13 layouts in both profiles, reads back with `pptx-reader.js`, asserts every text box, Calibri typeface, EMU position, embedded image, slide layout name, and speaker note matches `SlideScene`)
  - `scripts/pptx-smoke.mjs` (converts generated `.pptx` via LibreOffice `soffice --headless --convert-to pdf` when `soffice` is available; skips cleanly with message if absent locally, runs strictly in CI)
- Modify: `.github/workflows/ci.yml` (add `libreoffice-impress` smoke step to verify generated `.pptx` opens and converts cleanly in LibreOffice on Linux CI).
- Verify: `npm run check && npm test`.

### Task 6: Studio Decks mode
- Create: `studio/decks-model.js`, `studio/ui/deck-form.js`, `studio/ui/deck-previews.js`, `tests/browser/studio-decks.spec.js`
- Modify: `studio/main.js`, `studio/starters.js`, `studio/ui/brief-form.js`, `studio/index.html`, `studio/studio.css`, `tests/browser/helpers/deployment.js`
- Features:
  - Opener tab / panel for **Decks** (start blank, open sample deck, paste Markdown outline or `#deck=`/`#deckz=` link).
  - Structured metadata + Markdown outline editor with live 16:9 slide previews, slide count, speaker notes view, and two-font fit/brand checks.
  - Instant in-browser **Download PPTX** (downloads `.pptx` via `buildPptx` with SVG identifiers rasterised on canvas cleanly into PNG media) and **Save as PDF** (reuses `printDocumentInBrowser` for 1-slide-per-page vector PDF).
  - Zero CSP violations under `public/_headers`.
- Verify: `npm run check && npm test && npx playwright test studio-decks csp --project=chromium`.

### Task 7: Local deck renderer, slide goldens pipeline, and Approval Stop 1
- Modify: `render/render.mjs`, `render/cli.mjs`, `scripts/catalog.mjs`, `scripts/render-entries.mjs`, `scripts/review-sheet.mjs`, `scripts/goldens-update.mjs`
- Create: `tests/render/deck-render.test.mjs`, `tests/browser/deck-goldens.spec.js`
- Local renderer detects deck Markdown (`deck: true`) and outputs `<name>.pptx`, `<name>.pdf` (vector, selectable text on every slide), and `options.png` contact sheet.
- **Approval Stop 1:** Generate full-resolution review sheets for all 4 showcase decks (13 layouts x 2 profiles x 2 treatments = 52 slides), inspect every slide at full size, fix any polish issues, and present to Sachintha for approval. Record approval in `docs/approvals.md` and write slide goldens under `tests/goldens/deck/`.

### Task 8: `ieee-slides` skill and downloadable kit bundle
- Create: `skills/ieee-slides.md`
- Modify: `site/kit.mjs` (emit `dist/kit/ieee-slides.md` and `dist/kit/ieee-slides.zip` with `SKILL.md`, `references/deck.schema.json`, `LICENSE`), `tests/skills.test.mjs`
- Verify: `npm run check && npm test && npm run build`.

### Task 9: Website updates, Approval Stop 2, full verification gate, and PR
- Create: `site/guides/slide-deck.md` (`/guides/slide-deck/`, `group: make`, `order: 7`), `docs/plans/plan-3-handover.md`
- Modify:
  - `site/guides/index.md` (all piece guides now live)
  - `site/gallery.mjs`, `site/gallery.md`, `site/asset-manifest.mjs` (add **Slide decks** `#deck` section with cover thumbnails opening `/studio/#deck=...` with `upload:` placeholders)
  - `site/folders.mjs` (add **Slide decks** glass folder)
  - `site/build.mjs` (`BENTO_THUMBS` for `guides/slide-deck`)
  - `studio/ui/header.js` (`SITE_MENU` updated for `/guides/slide-deck/`, `/gallery/#deck`, deck starter, and `ieee-slides` kit links)
  - `site/get-the-kit.md` (promote `ieee-slides` to **Live now** with `.zip`/`.md` downloads and deck prompt; `ieee-web` becomes `Next: Plan 4`)
  - `docs/plans/roadmap.md`, `tests/browser/site.spec.js`, `tests/site.test.mjs`, `tests/catalog.test.mjs`
- **Approval Stop 2:** Capture and inspect 1440 px & 375 px light/dark screenshots of `/guides/slide-deck/`, `/gallery/#deck`, and `/get-the-kit/`, get Sachintha's approval, record in `docs/approvals.md`.
- **Full verification gate:** `npm run check`, `npm test`, `npm run build && npm run check:build`, `npm run test:browser:quick` (all 3 engines), `npx playwright test goldens document-goldens deck-goldens --project=chromium`, `npm run test:render`, `document-render.test.mjs`, `deck-render.test.mjs`, commit audit, push `plan-3-slides`, and open PR to `main` (unmerged).
