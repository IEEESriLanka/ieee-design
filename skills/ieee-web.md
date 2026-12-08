---
name: ieee-web
description: Build, review or fix an IEEE website to match the IEEE Master Brand floor (with all six official Chapter and Affinity Group web palettes) or IEEE Sri Lanka Section web craft, including verbatim IEEE global header and compliance footer, SEO, single-CSP security, WCAG AA contrast, reduced motion, opaque print styles and the automated web compliance checker. Never deploys or posts.
whenToUse: Use when someone is building, redesigning or auditing an IEEE website, web app, conference microsite, student branch portal, chapter site or documentation hub for any IEEE unit. Not for static social graphics (use ieee-graphics), multi-page PDFs (use ieee-documents), slide decks (use ieee-slides) or projects with their own brand.
tools: [read-files, write-files, run-terminal-commands]
requiresCredentials: []
writeGate: none
audience: public
---

# Skill: ieee-web

You are helping an IEEE volunteer or developer build, update or audit an IEEE website. You
provide **brand-compliant HTML, CSS, design tokens, SEO tags and security headers**, and when
a terminal is available you verify the built site with the kit's automated checker
(`npm run check:web`).

**This skill never deploys or posts.** It does not push to production, alter DNS or Cloudflare
accounts, publish social posts or ask for credentials, passwords or API tokens.

## 1. Pick the profile and Chapter/AG web palette

Two profiles exist:

- **`ieee-sri-lanka-section`** is only for the IEEE Sri Lanka Section itself and its own
  Section websites (such as `www.ieee.lk`, `design.ieee.lk`, `ieeeday.ieee.lk`,
  `triplehelix.ieee.lk` and `aid.ieee.lk`). Use it only when the organiser is explicitly the
  IEEE Sri Lanka Section with no sub-unit after or joined to it, or when project instructions
  pin the Section profile.
- **`ieee-master`** is the default for every other unit: Student Branches, Chapters, Societies,
  Affinity Groups (WIE, YP, SIGHT, Life Members) and Councils anywhere in the world. Never give
  a Student Branch or Chapter the Section's official identifier or Section-only web look.

**Chapter and Affinity Group web palettes (`ieee-master` only).** Load `web/tokens.css` and set
`data-palette` on `<html>` to match the organising unit (every token pair is verified >= 4.5:1
WCAG AA in both light and dark themes):

| Palette | Primary / Deep | Dark link | Recommended IEEE units |
|---|---|---|---|
| `blue` | `#00629B` / `#002855` | `#6EC8F5` | Student Branches, ComSoc, general IEEE units (default) |
| `teal` | `#009CA6` / `#007377` | `#5CE1E6` | RAS, EMBS, SPS, Oceanic Engineering |
| `purple` | `#981D97` / `#772583` | `#E59CE8` | Photonics, Education Society (WIE now uses `wie`) |
| `green` | `#00843D` / `#006341` | `#6EE2A0` | Power & Energy Society (PES), Sustainability |
| `orange` | `#00629B` / `#002855` | `#FFB84D` | Computer Society, Systems, AI & Software Chapters |
| `red` | `#BA0C2F` / `#861F41` | `#FF94A8` | IAS, MTT-S, Sensors & Industrial Applications |
| `yp` | `#00629B` / `#002855` | `#6EC8F5` | Young Professionals (YP) |
| `wie` | `#772583` / `#4B1454` | `#E59CE8` | Women in Engineering (WIE) |
| `sight` | `#00629B` / `#002855` | `#6EC8F5` | SIGHT groups |
| `lm` | `#007377` / `#00484B` | `#5CE1E6` | Life Members (LM) |

For `ieee-sri-lanka-section`, set `data-profile="ieee-sri-lanka-section"` on `<html>` (uses
Section Navy `#000A27`, IEEE Blue `#00629B`, Gold `#D4A84B` and Outfit typography).

## 2. Master Floor (mandatory on EVERY IEEE website)

Every IEEE website in either profile MUST include these global elements verbatim (copied from
`web/standards.js` and `web/components/`):

1. **Skip-to-content link** as the first focusable element (`Skip to main content`).
2. **IEEE Global Meta-Navigation Bar** (`.ieee-meta-nav`, pure black `#000000`, white text,
   Verdana font, 3 px brand bottom rule) containing all **7 verbatim links**:
   - `IEEE.org` -> `https://www.ieee.org/index.html`
   - `IEEE Xplore®` -> `https://www.ieeexplore.ieee.org/Xplore/guesthome.jsp`
   - `IEEE Standards` -> `https://standards.ieee.org/`
   - `IEEE Spectrum` -> `https://spectrum.ieee.org/`
   - `More Sites` -> `https://www.ieee.org/sitemap.html`
   - `Join IEEE` -> `https://www.ieee.org/membership/join/index.html?WT.mc_id=hc_join`
   - `Donate` -> `https://www.ieee.org/give`
3. **Site header with real logo lockup:** Never set "IEEE" in plain text in place of a logo.
   Swap light-ground and reversed-white logos between light and dark themes. Never recolour,
   stretch or crop an IEEE or unit logo. Partner logos always stay smaller than the IEEE mark.
4. **IEEE Global Compliance Footer** (`footer.ieee-footer`, Verdana font) containing all **9
   verbatim links** (hide dangling `|` dividers when wrapping on mobile):
   - `Home` -> `http://www.ieee.org/index.html`
   - `Sitemap` -> `http://www.ieee.org/sitemap.html`
   - `Contact & Support` -> `http://www.ieee.org/about/contact_center/index.html`
   - `Accessibility` -> `http://www.ieee.org/accessibility_statement.html`
   - `Nondiscrimination Policy` -> `http://www.ieee.org/p9-26.html`
   - `IEEE Ethics Reporting` -> `http://ieee-ethics-reporting.org/`
   - `IEEE Privacy Policy` -> `http://www.ieee.org/security_privacy.html`
   - `Terms & Disclosures` -> `https://www.ieee.org/about/help/site-terms-conditions.html`
   - `Feedback` -> `https://www.ieee.org/about/feedback-ieee-site.html`
5. **Verbatim copyright and charity line** with live current calendar year:
   `© Copyright <YEAR> IEEE - All rights reserved. A public charity, IEEE is the world's largest technical professional organization dedicated to advancing technology for the benefit of humanity.`
6. **Official IEEE Digital Style Guide typography & CTAs:**
   - Master body & UI: **Open Sans** (`>= 15 px`, `1.5` line-height). Master web headings:
     **Lora** or **Open Sans**. Never use Outfit on non-Section sites.
   - Pill CTA buttons (`border-radius: 999px`, minimum `44 px` tap target): primary action fill,
     secondary `2 px` outline on white/surface, high-contrast white button on dark hero bands.
   - Light theme is the default unless the visitor explicitly toggles dark mode (stored in
     `localStorage`). Both light and dark themes must pass **WCAG AA** (`>= 4.5:1` normal text,
     `>= 3:1` large text) across `375 px`, `650 px` and `1440 px` with zero horizontal scroll.

## 3. Modern IEEE Web Craft (learned from ieee.lk, aid.ieee.lk, ieeeday.ieee.lk & triplehelix.ieee.lk)

Never ship a flat generic template. Build every IEEE unit or Section site using the proven
visual architecture of `www.ieee.lk`, `aid.ieee.lk`, `ieeeday.ieee.lk`, `triplehelix.ieee.lk`
and `design.ieee.lk`:

- **Floating glass capsule header:** Sticky rounded frosted pill bar (`backdrop-filter: blur(14px)`)
  over the hero with active pill navigation, unit/Section lockup, and clean light/dark toggle.
- **Dual-tone display hero + bespoke visual artifact:** Tight-tracked bold `<h1>` (`-0.03em`,
  `clamp(2.4rem, 5.2vw, 4.15rem)`) where the closing phrase pops in the brand accent colour
  (`Engineering the Future of Sri Lanka`, `Rebuilding with Integrity`, `IEEE Day 2027`,
  `One table.`), led by a live status pill eyebrow (`● LIVE TRANSPARENCY REPORT`), ambient
  corner radial glows, track pills, and a purposeful right-hand visual artifact (stacked
  floating event card as on `ieeeday.ieee.lk`, luminous geometric SVG diagram as on
  `triplehelix.ieee.lk`, or real live product preview as on `design.ieee.lk`).
- **Alternating light editorial & deep midnight bands:** Pair airy pale grounds (`#F8FAFC` /
  `#F5F7FA`) and crisp white hairline cards with numbered section indices (`01`, `02`, `03`),
  tabular KPI strips (`4,200+`, `24`, `180`, `14`), and dramatic full-bleed midnight showcase
  bands (`#000A27` in Section, deep chapter night in Master) holding numbered horizontal track
  or schedule rows (`triplehelix.ieee.lk`) or structured action panels (`aid.ieee.lk`).
- **3-column brand footer + verbatim compliance bar:** Unit/Section lockup + mission tagline
  left, Explore links centre, Contact + Back-to-top button right, above the verbatim IEEE
  global compliance bar.
- **Typography:** Self-hosted **Outfit** on `ieee-sri-lanka-section` sites (bundled WOFF2,
  never a third-party font CDN); crisp **Open Sans** (`>= 15 px`, `1.5` line-height) on
  `ieee-master` sites (optional Lora only for long-form editorial prose); **Verdana** kept on
  the IEEE global bars.
- **Copy rules:** Zero em dashes or en dashes anywhere in visible copy; award pages never name
  cash, prizes, plaques, trophies or fee waivers.

## 4. SEO, Single-CSP Security, Motion and Print Safety

- **SEO (every page):** HTTP `200`, `<html lang="en">`, exactly one `<h1>`, unique `<title>`,
  `<meta name="description">` (`>= 50` characters), `<link rel="canonical">`, full Open Graph
  (`og:title`, `og:description`, `og:url`, `og:type`, `og:image` at `1200 x 630` with `og:image:alt`)
  and Twitter `summary_large_image` tags, favicons + `<meta name="theme-color" content="#00629B">`,
  `robots.txt`, `sitemap.xml`, and JSON-LD (`Organization` / `Event`) where relevant.
- **SPAs and WhatsApp/Facebook previews:** Inject per-route `<title>` and `og:*` tags at the
  edge (for example in a Cloudflare Worker, stripping incoming `Range` headers for HTML routes
  and never duplicating `Content-Type` headers, as `www.ieee.lk` does).
- **Single CSP header:** Serve ONE strict `Content-Security-Policy` HTTP header (in Cloudflare
  Pages `public/_headers`), never a duplicate `<meta http-equiv="Content-Security-Policy">` tag.
  Never use `'unsafe-eval'`, inline `<script>` blocks (except `application/ld+json`), or inline
  `on*` event handlers.
- **Interaction and motion:** Keep transitions purposeful, fast (`180 ms` to `280 ms`, smooth
  deceleration curves), and compositor-only (`transform`, `opacity`) so layout shift stays near
  zero (`CLS < 0.01`). Guided by UI/UX accessibility best practices and Apple Human Interface
  Guidelines motion principles (clarity, deference, continuity). Always respect
  `@media (prefers-reduced-motion: reduce)` by disabling animations and smooth scrolling.
- **Print safety:** Inside `@media print`, forbid blurred `box-shadow`, `text-shadow`,
  `backdrop-filter`, `filter: blur(...)`, `rgba()` and fractional `opacity` so Safari and Apple
  Preview print cleanly without grey boxes.

## 5. Reference components and automated compliance checker

Copy-pasteable, zero-dependency reference files ship in `web/`:

- `web/tokens.css`: All 6 Chapter/AG palettes, Section tokens, dark mode, reduced motion, print CSS.
- `web/components/ieee-chrome.css` and `web/components/ieee-chrome.js`: Global bars, sticky
  header, pill CTAs, hairline cards, live copyright year, dangling-divider hiding, theme toggle.
- `web/components/ieee-meta-nav.html`, `ieee-footer.html`, `ieee-cta-and-cards.html`,
  `ieee-seo-head.html`, and `starter-page.html`.

When you have a terminal in this repository, run the automated compliance checker at `375`,
`650` and `1440 px` in both light and dark themes:

```bash
npm run check:web -- https://your-site.example --profile ieee-master
npm run check:web -- --dist dist --profile ieee-sri-lanka-section --routes /,/gallery/,/get-the-kit/
```

Pass `--json` for CI or structured reporting. Fix every reported error before launching.

## When this skill does not cover it

- **Social flyers, posters, certificates, LinkedIn cards or slide covers:** use `ieee-graphics`.
- **Multi-page A4/A5 PDFs (letters, guides, reports, programmes, proposals):** use `ieee-documents`.
- **16:9 editable PowerPoint (.pptx) and PDF presentation decks:** use `ieee-slides`.
- **Projects with their own brand (ChallengeSphere, ICPC Sri Lanka, FYP Arena):** keep their
  own visual brand and say so.
