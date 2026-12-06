# Plan 4 Handover: Website (`ieee-web`)

**Branch:** `plan-4-web`
**Plan:** `docs/plans/plan-4-web.md`
**Spec:** `docs/design.md` sections 7.7, 8, 9, and 10

## What Plan 4 delivered

1. **Web standards & WCAG AA design tokens (`web/standards.js`, `web/tokens.css`, `web/README.md`, `tests/web-standards.test.mjs`):**
   - Single source of truth for verbatim IEEE global meta-navigation links (7 links), compliance footer links (9 links), live copyright/charity line, profile typography rules, SEO requirements, and forbidden `@media print` patterns.
   - CSS custom properties supporting all 6 official IEEE Expanded Palette Chapter/AG web themes (`data-palette="blue|teal|purple|green|orange|red"`), Section craft (`data-profile="ieee-sri-lanka-section"`), light & dark modes (`data-theme="dark"`), `prefers-reduced-motion: reduce`, and opaque print safety. Every light/dark pair verified >= 4.5:1 WCAG AA.
2. **Copy-pasteable reference components (`web/components/`, `tests/web-components.test.mjs`):**
   - Zero-dependency `ieee-chrome.css`, `ieee-chrome.js`, `ieee-meta-nav.html`, `ieee-footer.html`, `ieee-cta-and-cards.html`, `ieee-seo-head.html`, and live `starter-page.html` modeled on the modern visual craft of `ieee.lk`, `aid.ieee.lk`, `ieeeday.ieee.lk` and `triplehelix.ieee.lk` (floating glass capsule header, asymmetric dual-tone display hero with ambient corner glows and floating tilted spotlight card, tabular KPI strip, full-bleed dark track band, crisp hairline programme cards, 3-column brand footer and interactive palette/theme switcher).
3. **Automated IEEE Web Compliance Checker (`web/checker/check-site.mjs`, `web/checker/cli.mjs`, `npm run check:web`, `tests/browser/web-checker.spec.js`):**
   - Loads any live URL or local static `dist/` directory (with Cloudflare `_headers` applied) in headless Chromium at `375`, `650`, and `1440 px` in both light and dark themes.
   - Verifies verbatim IEEE global elements, SEO/OG/Twitter tags, `robots.txt`/`sitemap.xml`, single HTTP CSP header (no duplicate `<meta>` CSP, no `'unsafe-eval'`, no inline scripts/handlers), WCAG AA contrast, zero horizontal scroll, `prefers-reduced-motion: reduce`, opaque `@media print`, and zero em/en dashes.
   - Verified directly against `design.ieee.lk` (`dist/`) with **0 errors, 0 warnings** and against `web/components/starter-page.html` with **0 errors**.
4. **`ieee-web` skill & downloadable kit bundle (`skills/ieee-web.md`, `site/kit.mjs`, `tests/skills.test.mjs`):**
   - Emits `/kit/ieee-web.md` and `/kit/ieee-web.zip` (`SKILL.md`, `references/tokens.css`, `ieee-chrome.{css,js}`, HTML snippets, `LICENSE`).
5. **`design.ieee.lk` updates (`site/guides/website.md`, `site/guides/index.md`, `site/build.mjs`, `site/pages.css`, `studio/ui/header.js`, `site/get-the-kit.md`):**
   - New `/guides/website/` guide, balanced `.bento-8` Guides index (2 + 3 + 3 grid), updated mega-menu, and all four skills (`ieee-graphics`, `ieee-documents`, `ieee-slides`, `ieee-web`) promoted to **Live now** on `/get-the-kit/`.

## Ready for Plan 5 (Packaging & v1.0.0 Release)

- All four skills (`skills/ieee-graphics.md`, `skills/ieee-documents.md`, `skills/ieee-slides.md`, `skills/ieee-web.md`) and `web/` reference components are complete, verified, and tested.
- Plan 5 can now generate all four platform adapters (`scripts/build-adapters.mjs`: Claude Code `.claude-plugin/marketplace.json`, Claude.ai ZIPs, ChatGPT Custom GPT pack in `adapters/gpt/`, root `AGENTS.md` + `README.md`), produce the 6-piece launch guide flyer series (Spec 7.5b), tag `v1.0.0`, and open the follow-up `ieee.lk` handbook PR.
