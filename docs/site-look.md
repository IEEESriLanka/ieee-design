# The website's look and motion (December 2026 revamp)

This is the design language of the design.ieee.lk website around the studio: the header, the
menu, page changes, the home page and the motion rules. It does not touch the graphic pieces in
`engine/`: everything here is page chrome, which never becomes a PDF or an image, so it may use
translucency, blur and motion. The pieces keep every iPhone-safe rule in `AGENTS.md`.

Read this before you add a page, a section or a component to the site, so it joins the same world.

## The idea

Calm, physical and on brand. The IEEE palette, Outfit and the Section's craft stay exactly as
they were (`docs/design.md` section 8). What changed is how the site behaves: chrome is a light
glass material that floats over the page, things that move follow springs (after Apple's
"Designing Fluid Interfaces", WWDC 2018), a page change is one continuous motion instead of a
reload, and the home page proves the kit by showing real approved designs instead of describing
them.

## Tokens (`studio/ui/chrome.css`)

- **Springs**: `--spring-snappy`, `--spring-smooth`, `--spring-sheet`, `--spring-bouncy`, each a
  `linear()` step response with its settle time beside it (`--spring-*-ms`). Use them as a pair:
  `transition: transform var(--spring-smooth-ms) var(--spring-smooth)`. Critically damped
  (`snappy`, `smooth`) by default; `sheet` and `bouncy` overshoot a little and are only for
  things that were dropped or thrown (a sheet opening, the active pill landing).
- **Material**: `--material`, `--material-edge`, `--material-line`, `--material-shadow` for glass
  chrome (header capsule, menu sheet). `--lens` is the soft hover pill. `--scrim` dims the page
  behind a sheet. All have dark theme values, and `prefers-reduced-transparency` turns the glass
  solid.
- `--ease-out` stays for colour changes and small chrome moves.

## Header and menu (`studio/ui/header.js`, one source for the site and the studio)

- `siteNav(route, { omit })` writes both menus. `SITE_NAV` is the one list of sections. A new
  top-level section goes there, and in `ORDER` in `public/theme-init.js` (page change direction).
- At the top of a page the header sits flush on the ground. Once the page scrolls under it, it
  lifts into a floating glass capsule (`scroll-state` container query, `is-stuck` fallback).
- Inline menu: quiet links, the current section on a solid IEEE Blue pill (`.nav-active`), a lens
  (`.nav-lens`) that glides under the pointer and the keyboard focus.
- Section panels (an Apple-style menu): every section opens a glass panel of its pages under the
  capsule, on a short hover (120 ms, so passing over opens nothing; moving to another section
  swaps the panel in place while the glass resizes), on its chevron (a small tab under the
  section, shown on hover and focus), or from the keyboard (ArrowDown opens and enters, the arrow
  keys move, Escape closes and returns focus). The panels' pages are `SITE_MENU` in
  `studio/ui/header.js`; `tests/menu.test.mjs` checks them against the pages the build makes, so
  a new guide, piece or profile must be added there too.
- Launch Studio stays in the bar at every desktop width: ieee.lk leaves it at 1240 px and below
  (it is in the Brand rules panel, the phone sheet and the footer), the "Design Kit" words at
  1080 px and below.
- Narrow screens: a `<details>` (works without script) that drops a glass sheet with the five
  sections, then every page as grouped chips (the current section's first), then Launch Studio
  and ieee.lk; it scrolls inside itself and dims the page behind it.
- The theme toggle is an icon button (its name stays for screen readers and as a tooltip). The
  new theme spreads out from the button in a circle (a view transition).

## Page changes

- Cross-document view transitions (`@view-transition { navigation: auto; }`).
- `public/theme-init.js` (a classic script in the head, the only place early enough) works out
  which way the visitor moved through the sections, in menu order: on to a later section or
  deeper slides in from the right, back from the left, anything else rises in.
- Nothing is a named view transition. The old page fades out over the new one in 160 ms; on
  arrival `public/theme-init.js` slides the new page's content in (live, on `.site-main`) and
  slides the menu's pill over from the section the visitor came from (live, so its label stays on
  top). Named header parts were tried and dropped: the pill flew as a blank blob over its own
  label, the IEEE bar vanished for half the change, and the floating capsule and the flush bar
  ghosted over each other. A named element is also a backdrop root, which stops glass blurring.
- The Outfit faces are preloaded on every built page, so a page change never flashes the
  fallback face.
- Speculation rules (`public/speculation-rules.json`, sent as a `Speculation-Rules` header from
  `public/_headers`, since the CSP allows no inline script) prerender a site page when the
  pointer rests on its link, so in Chrome and Edge the next page is already there when it is
  followed. The studio is only prefetched: it is heavy and reads its brief from the fragment.

## Home page components

- **Warp carousel** (`site/warp-carousel.js`, styles in `site/hero.css`): approved flyers on a
  ring seen through a wide lens. The server writes a still fan of the same flyers (the no-script
  view). On a real GPU the module puts the WebGL 2 lens over it; with no WebGL 2, a software
  renderer (SwiftShader, llvmpipe, a blocklisted GPU, headless test browsers) or a median frame
  over 45 ms, it turns the fan's own figures on the same ring as CSS 3D transforms instead
  (`data-mode="gl"` or `"dom"` on `.warp`). The lens shader ran at 1.5 frames a second in
  software, so never remove that step down. Cards are 4:5,
  so only flyers (or other 4:5 art) belong on it. `HERO_CARDS` in `site/build.mjs` lists them
  with the colour each casts on the stage; each must be an approved gallery treatment. Autoplay
  pauses off screen, on hover and focus and from its pause button, and never runs under reduced
  motion. Ported from "Warp Carousel" by Louis Studios (21st.dev).
- **Glass folders** (`site/folders.mjs` writes them at build time, `site/glass-folder.js` wires
  them, `site/glass-folder.css`): one folder per piece holding real approved designs, each a link
  that opens that design in the studio; the key opens the piece's guide; the back panel is a
  generated artwork in the IEEE palette (`ART` in `glass-folder.js`). `FOLDERS` in
  `site/folders.mjs` lists them. When Plan 2 ships documents or decks, a folder for each is the
  natural way to show them on the home page. Ported from "Glass Folder Cards" (21st.dev).

## Subpages (`site/pages.css`, `site/page-motion.js`)

- **Page heads** on every page but home: the kicker is the same chip with a cyan dot as the
  home hero, the h1 is large and tight (`clamp(2.4rem, ..., 4.6rem)`, `-0.04em`), crumbs are
  quiet with chevrons.
- **Guides page**: a bento grid after 21st.dev's Bento Grid (Manu Arora). Each guide card leads
  with a picture of what it is about (`bentoArt` in `site/build.mjs`): a real approved design
  for the piece guides, the Section identifiers on white and navy, the ExCom gradient, a sample
  prompt or a terminal line. The first of the five piece guides spans two columns.
- **Guide pages**: the sections are numbered steps on a rail that fills in IEEE Blue as the reader
  goes (after 21st.dev's How It Works by chamaac; `animation-timeline: view()` where supported),
  and the side panel ends with "On this page", which marks the section in view and stays in view
  on a wide screen. Section headings get ids at build time (`withSectionIds`).
- **Gallery**: the pieces are sticky glass slide tabs under the header (after 21st.dev's Slide
  Tabs by Le Thanh): a pill follows the piece in view, a lens follows the pointer, and on a phone
  the rail scrolls sideways to keep the current piece in sight.
- **Cursor spotlight** on link cards, gallery tiles, brand cards, engine cards and swatches: a
  soft light follows the pointer (fine pointers, motion welcome only), drawn between the card's
  ground and its content so text keeps its own ground.

## Layout and type

- Home page sections sit in a 1200 px column; the hero runs edge to edge.
- Section headings are the statement: large (`clamp(2rem, ..., 3.4rem)`), tight tracking
  (`-0.035em`), balanced. No eyebrow label over every section (it reads as a template); use one
  only where it names something the heading does not.
- Steps and lists that are not cards are not boxed: hairlines and large quiet numerals.
- Tracking tightens as type grows (`-0.04em` on the hero, `-0.035em` on section heads, `0` for
  body).

## The studio editor

The studio is a canvas editor (design and plan: `docs/superpowers/specs/2026-12-05-studio-editor-design.md`,
`docs/superpowers/plans/2026-12-05-studio-editor.md`). Brand-locked: the engine still lays out every
piece; the editor changes the brief, never the layout.

- **Tags.** Every piece template marks the element that holds a brief field with
  `data-edit="<path>"`, in the rules' path syntax (`title`, `speakers[0].name`, `highlights[1]`),
  through `editAttr(path)` and the `edit` argument of `fit()` in `engine/parts.js`.
  `tests/edit-tags.test.mjs` fails when a drawn field is untagged. A new template, or a new field in
  one (Plan 2's documents included, if they get the canvas), tags what it draws.
- **Nudges.** `brief.nudges`: a size step (-1 or 1) per path the piece declares in the registry
  (`nudges.size`), and an accent id from `ACCENTS` in `engine/rules.js` (each 3:1 or better on its
  ground). Accents reach the CSS through `--accent-ink`, with each treatment's own colour as the
  fallback; write a new accent rule as `color: var(--accent-ink, #XXXXXX)`. Photo position is the
  uploads' focal point, not a nudge.
- **Studio.** `studio/editor/`: `canvas.js` (the outlines, drawn in the studio page over the frame;
  only an edit in progress touches the frame, with a contenteditable that the rebuild discards),
  `inspector.js` (the panel and the floating toolbar, after Expandable Tabs by Victor Welander,
  21st.dev), `editor.js` (the looks, the dock after Dock by ibelick, 21st.dev, undo and redo),
  `history.js`, `paths.js`, `editor.css`. Every change goes through `applyBrief` in
  `studio/main.js`, so the form, the link, the rebuild and the checks follow. Tests:
  `tests/browser/editor.spec.js`.
- Exports carry no editor mark; the editor spec checks it.

## Rules the tests and guards enforce (learned the hard way)

- No element inside `<main>` may rest at `opacity` below 1 (the reduced motion and no-script
  tests). Put see-through in the colour (`rgba(...)`), not in `opacity`.
- Write colours with commas (`rgba(255, 255, 255, 0.5)`) and SVG path data with commas: the
  secret guard reads nine or more space-separated digits as a phone number.
- No inline scripts; inline `style` attributes are fine (the CSP allows them).
- Every new text and ground pair must pass the AA check, which only sees an element's own
  background or an ancestor's. A white label over a sibling's blue pill fails; give the element
  its own ground.
- Everything that moves waits on `prefers-reduced-motion: no-preference`; with reduced motion a
  change is instant or a short cross-fade, and nothing plays on its own.
- Anything that moves on its own for more than five seconds has a pause control (WCAG 2.2.2).
