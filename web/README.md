# IEEE Design Kit: Web Standards, Reference Components & Checker (`web/`)

Framework-agnostic CSS design tokens, copy-pasteable IEEE global chrome components, and an automated Playwright compliance checker built for IEEE Student Branches, Chapters, Affinity Groups (`ieee-master`, with all six official IEEE Expanded Palette colour families) and IEEE Sri Lanka Section websites (`ieee-sri-lanka-section`).

## Files

- `web/standards.js`: Single source of truth for verbatim IEEE Global Meta-Navigation links (7 links), Compliance Footer links (9 links), live copyright/charity line, WCAG AA light/dark web palettes, profile font rules, SEO metadata requirements, and `@media print` safety rules.
- `web/tokens.css`: Drop-in CSS custom properties supporting `data-palette="blue|teal|purple|green|orange|red"`, `data-profile="ieee-sri-lanka-section"`, `data-theme="dark"`, `prefers-reduced-motion: reduce`, and opaque `@media print`.
- `web/components/`: Copy-pasteable HTML, CSS, and vanilla JS reference modules (`ieee-meta-nav.html`, `ieee-footer.html`, `ieee-cta-and-cards.html`, `ieee-seo-head.html`, `ieee-chrome.css`, `ieee-chrome.js`, and a full live `starter-page.html`).
- `web/checker/`: Automated Playwright compliance checker (`npm run check:web`).

## Run the web compliance checker

Check a running URL (local dev server or live website):

```bash
npm run check:web -- https://design.ieee.lk --profile ieee-sri-lanka-section
```

Check a built static directory (`dist/`):

```bash
npm run check:web -- --dist dist --profile ieee-sri-lanka-section
```

Pass `--json` for machine-readable output or `--routes /,/guides/website/,/get-the-kit/` to check specific paths.
