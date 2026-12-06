# Plan 4: Website (`ieee-web`) Implementation Plan

**Spec:** `docs/design.md` sections 7.7, 8, 9, and 10.
**Roadmap:** `docs/plans/roadmap.md` (Plan 4 of 5).
**Branch:** `plan-4-web` (branched from `plan-3-slides` `f108dd8`).

## Goal

Deliver the full IEEE web design subsystem (`ieee-web`) covering both brand profiles (`ieee-master` with all 6 official IEEE Expanded Palette Chapter/AG web themes, and `ieee-sri-lanka-section`), copy-pasteable reference components, an automated Playwright web compliance checker tested against `design.ieee.lk` itself, the downloadable `ieee-web` skill bundle, and the `/guides/website/` and `/get-the-kit/` updates on `design.ieee.lk`.

## Standing constraints

- Zero em dashes or en dashes anywhere (files, CSS, HTML, copy, skills, commits, PRs).
- Verbatim IEEE Global Meta-Navigation links (7 links), Compliance Footer links (9 links), and copyright + charity line copied from pinned sources (`docs/sources.md`), never paraphrased.
- Single `Content-Security-Policy` HTTP header (never a duplicate `<meta http-equiv="Content-Security-Policy">`), zero `'unsafe-eval'`, zero inline event handlers.
- WCAG AA contrast (>= 4.5:1 normal text, >= 3:1 large text) in both light and dark themes across all 6 Chapter/AG palettes and Section profile.
- `prefers-reduced-motion: reduce` turns off animations and transitions cleanly.
- `@media print` uses zero blurred `box-shadow`, `text-shadow`, `backdrop-filter`, `filter: blur`, `opacity < 1`, or `rgba()`.
- Zero changes to any existing graphic (92), document (86), or slide deck (52) goldens.

## Tasks

### Task 1: Web standards module and CSS design tokens
- Create: `web/standards.js`, `web/tokens.css`, `web/README.md`, `tests/web-standards.test.mjs`
- Single source of truth for verbatim IEEE global nav links, compliance footer links, copyright/charity line regex, profile font stacks, 6 WCAG AA Chapter/AG web palettes (`[data-palette="blue|teal|purple|green|orange|red"]`), Section craft tokens (`[data-profile="ieee-sri-lanka-section"]`), official IEEE Brand Experience pill CTA hierarchy, SEO metadata requirements, and print/motion rules.
- Verify: `npm run check && npm test`.

### Task 2: Copy-pasteable reference web components
- Create:
  - `web/components/ieee-chrome.css`
  - `web/components/ieee-chrome.js`
  - `web/components/ieee-meta-nav.html`
  - `web/components/ieee-footer.html`
  - `web/components/ieee-cta-and-cards.html`
  - `web/components/ieee-seo-head.html`
  - `web/components/starter-page.html`
  - `tests/web-components.test.mjs`
- Framework-agnostic, zero-dependency HTML/CSS/JS drop-ins supporting light/dark themes, all 6 Chapter/AG palettes, verbatim IEEE global chrome, accessible skip-link and keyboard navigation, reduced-motion safety, and clean `@media print`.
- Verify: `npm run check && npm test`.

### Task 3: Automated IEEE Web Compliance Checker (`npm run check:web`)
- Create: `web/checker/check-site.mjs`, `web/checker/cli.mjs`, `tests/browser/web-checker.spec.js`
- Modify: `package.json` (add `"check:web": "node web/checker/cli.mjs"`)
- Loads a live URL or local `dist/` directory in headless Chromium at 375, 650, and 1440 px in both light and dark themes and verifies:
  1. Verbatim IEEE global meta-nav, compliance footer links, live copyright/charity line, header brand lockup.
  2. SEO metadata (200 status, `lang="en"`, single `<h1>`, unique `<title>`, description, canonical, OG + Twitter `1200 x 630` card, favicon, `#00629B` `theme-color`, `robots.txt`, `sitemap.xml`).
  3. Single CSP HTTP header (no duplicate `<meta>` CSP, no `'unsafe-eval'`, no inline scripts/handlers).
  4. WCAG AA contrast, zero horizontal overflow, valid image `alt` and `naturalWidth > 0`.
  5. Typography (Verdana on IEEE bars, profile fonts elsewhere), `prefers-reduced-motion: reduce`, print CSS safety (no blurred shadows/opacity in `@media print`), and zero em/en dashes.
- Runs directly against `design.ieee.lk` (`dist/`) and `web/components/starter-page.html` in tests!

### Task 4: `ieee-web` skill and downloadable kit bundle
- Create: `skills/ieee-web.md`
- Modify: `site/kit.mjs` (emit `dist/kit/ieee-web.md` and `dist/kit/ieee-web.zip` with `SKILL.md`, reference tokens/components, `LICENSE`), `tests/skills.test.mjs`
- Verify: `npm run check && npm test && npm run build`.

### Task 5: `design.ieee.lk` Website updates and Approval Stop 1
- Create: `site/guides/website.md`, `docs/plans/plan-4-handover.md`
- Modify: `site/guides/index.md`, `site/build.mjs`, `site/pages.css` (`.bento-8`), `studio/ui/header.js` (`SITE_MENU`), `site/get-the-kit.md` (all 4 skills **Live now**), `docs/plans/roadmap.md`, `tests/site.test.mjs`, `tests/browser/site.spec.js`
- Run `npm run site:assets && npm run build && npm run check:build && npm run check:web -- --dist dist`.
- **Approval Stop 1:** Capture and inspect 1440 px & 375 px light/dark screenshots of `/guides/website/`, `/guides/`, `/get-the-kit/`, and `starter-page.html` (Master + Chapter/AG palettes + Section), serve at `http://localhost:4174/web-stop-1.html`, and pause for Sachintha's sign-off.

### Task 6: Final verification gate and Plan 4 PR
- After Stop 1 approval: record in `docs/approvals.md`, run full verification (`npm run check`, `npm test`, `npm run build && npm run check:build`, `npm run check:web -- --dist dist`, Playwright `site`, `csp`, `web-checker`), audit commits, push `plan-4-web`, and open PR to `main` (unmerged).
