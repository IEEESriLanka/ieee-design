---
title: Build an IEEE website
description: Build and audit IEEE unit and Sri Lanka Section websites with verbatim global header and compliance footer, six Chapter/AG palettes, SEO, single-CSP security and the automated web checker.
heading: Build an IEEE website
label: Website
kicker: Guide
lead: Verbatim IEEE global bars, WCAG AA Chapter and Affinity Group web palettes, copy-paste reference components and an automated compliance checker.
group: make
order: 8
share-kicker: Guide
share-title: Build a compliant IEEE website
share-description: Global bars, Chapter/AG palettes, SEO, single-CSP security and the web checker.
share-cta: Read the guide
share-treatment: light
---

## Two profiles, one global floor

Every IEEE website carries the same mandatory global frame, then applies either the **IEEE master brand** or **IEEE Sri Lanka Section** craft:

- **IEEE master brand (`ieee-master`, default):** For every Student Branch, Chapter, Society, Affinity Group and Council. Uses **Open Sans** (`15 px` or larger, `1.5` line-height) for body and UI, **Lora** or **Open Sans** for headings, and your unit's official horizontal logo (light and reversed white).
- **IEEE Sri Lanka Section (`ieee-sri-lanka-section`):** Only for the Section itself and its own web properties (`www.ieee.lk`, `design.ieee.lk`, `ieeeday.ieee.lk`, `triplehelix.ieee.lk`, `aid.ieee.lk`). Uses self-hosted **Outfit**, Section Navy `#000A27`, IEEE Blue `#00629B`, pale wash `#F2F5F9` and Gold `#D4A84B`.

## Mandatory IEEE global elements

Drop in the verbatim components from `web/components/` (or download the `ieee-web` skill ZIP from [Get the kit](/get-the-kit/)):

1. **Skip-to-content link** as the first focusable control (`Skip to main content`).
2. **IEEE Global Meta-Navigation Bar** (`.ieee-meta-nav`, black ground, Verdana `12 px`, 3 px brand rule) carrying all seven verbatim links (`IEEE.org`, `IEEE Xplore®`, `IEEE Standards`, `IEEE Spectrum`, `More Sites`, `Join IEEE`, `Donate`).
3. **Site header with real logo lockup:** Never set "IEEE" in plain text in place of a logo. Swap light-ground and reversed-white logos between light and dark themes.
4. **IEEE Global Compliance Footer** (`footer.ieee-footer`, Verdana `12 px`) carrying all nine verbatim policy links (`Home` through `Feedback`, hiding dangling `|` dividers on narrow screens) plus the exact copyright and public charity line updated to the live current calendar year.

## Signature visual craft (`ieee.lk`, `aid.ieee.lk`, `ieeeday.ieee.lk`, `triplehelix.ieee.lk`)

The reference components in `web/components/` implement the modern IEEE visual system directly, rather than a generic boxed template:

- **Floating glass capsule header:** Rounded frosted pill navigation bar (`backdrop-filter: blur(14px)`) with active pill state, unit lockup and light/dark toggle.
- **Asymmetric dual-tone hero:** Live status pill eyebrow, tight-tracked display headline with accent-coloured closing phrase, ambient corner radial glows, track pills and a floating tilted spotlight artifact card on the right.
- **Alternating light editorial and midnight showcase bands:** Numbered section indices (`01`, `02`, `03`), tabular impact KPI cards, crisp hairline programme cards and full-bleed deep midnight feature bands with numbered track rows.
- **3-column brand footer + verbatim compliance bar:** Unit identity, quick links, contact + Back-to-top above the nine verbatim IEEE policy links and live copyright year.

## Chapter and Affinity Group web palettes

Load `web/tokens.css` and set `data-palette` on `<html>` in `ieee-master` to match your organising unit. Every light and dark surface, ink, muted text, link and button pair is verified to **WCAG AA (>= 4.5:1)**:

- **`data-palette="blue"`** (default): Student Branches, ComSoc and general units (`#00629B` / `#002855`).
- **`data-palette="teal"`**: RAS, EMBS, SPS and Systems (`#009CA6` / `#007377`).
- **`data-palette="purple"`**: Photonics and Education Society (`#981D97` / `#772583`; WIE now uses `wie`).
- **`data-palette="green"`**: PES and Sustainability (`#00843D` / `#006341`).
- **`data-palette="orange"`**: Computer Society, Circuits and Hardware (`#00629B` / `#FFA300`).
- **`data-palette="red"`**: IAS, MTT-S and Industrial Applications (`#BA0C2F` / `#861F41`).
- **`data-palette="yp"`**: Young Professionals (`#00629B` / `#002855`).
- **`data-palette="wie"`**: Women in Engineering (`#772583` / `#4B1454`).
- **`data-palette="sight"`**: SIGHT groups (`#00629B` / `#002855`).
- **`data-palette="lm"`**: Life Members (`#007377` / `#00484B`).

For Section sites, set `data-profile="ieee-sri-lanka-section"` instead. Toggle dark mode with `data-theme="dark"` (light is always the default until the visitor chooses dark).

## SEO, single-CSP security, motion and print

- **SEO on every route:** HTTP `200`, `<html lang="en">`, one `<h1>`, unique `<title>`, `<meta name="description">` (50+ characters), `<link rel="canonical">`, full Open Graph + Twitter `summary_large_image` cards with a `1200 x 630` share image, favicons, `<meta name="theme-color" content="#00629B">`, `robots.txt` and `sitemap.xml`. On single-page apps, inject per-route meta tags at the edge (as `www.ieee.lk` does in its Cloudflare Worker).
- **One CSP header:** Set one strict `Content-Security-Policy` HTTP header (e.g. in Cloudflare Pages `public/_headers`), never a duplicate `<meta http-equiv="Content-Security-Policy">` tag. Never use `'unsafe-eval'`, inline scripts (other than JSON-LD) or inline `on*` handlers.
- **Reduced motion and opaque print:** Animate only compositor properties (`transform`, `opacity`), turn off animations under `@media (prefers-reduced-motion: reduce)`, and forbid blurred `box-shadow`, `text-shadow`, `backdrop-filter`, `rgba()` and fractional `opacity` inside `@media print`.

## Run the automated compliance checker

Verify any running website or built `dist/` folder across `375 px`, `650 px` and `1440 px` in both light and dark themes:

```bash
npm run check:web -- --dist dist --profile ieee-sri-lanka-section --routes /,/guides/website/,/get-the-kit/
```

Or check a live URL directly:

```bash
npm run check:web -- https://your-unit.ieee.org --profile ieee-master
```

Add `--json` for CI pipelines. Fix every reported error before publishing.
