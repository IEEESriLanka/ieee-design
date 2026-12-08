# OU themes, flyer concept library and flyer checker: design

**Date:** 2026-12-08
**Status:** approved by Sachintha, 2026-12-08
**Repository:** `IEEESriLanka/ieee-design` (design.ieee.lk), worktree branch `ou-themes-flyer-concepts`
**Builds on:** `docs/design.md` (the kit spec), `docs/decisions.md`, Plans 1 to 5

## 1. Intent

Operating units (OUs) of the IEEE Sri Lanka Section, such as Young Professionals, Women in
Engineering, SIGHT, Life Members, Student Branches and Chapters, should be able to make their
own flyers on design.ieee.lk that look as good as the flyers made by hand for the Section over
the past weeks, in their own group's colours, without breaking IEEE brand rules.

Today the kit draws four flyer templates (event, person, award, recap) with three fixed
treatments each per profile, and six colour palettes that only recolour those same layouts.
The result is correct but basic, and every OU's flyer looks like every other OU's flyer.

Sachintha also wants a checker: someone drops in a flyer, the kit tells them what is wrong
(wrong or outdated logos first), how it could be better, and gives them a corrected flyer
built with the right logos.

Success: OUs reach for design.ieee.lk instead of Canva; two OUs announcing similar events get
visibly different flyers; every flyer still passes the kit's logo, contrast, clear-space and
print rules; and a volunteer can find out in a minute whether a flyer they made elsewhere is
on brand.

## 2. Goals, non-goals, anti-goals

**Goals**

1. Official themes for YP, WIE, SIGHT and Life Members, taken from their IEEE identity guides,
   alongside the six existing Chapter/AG palettes, across every graphic piece.
2. A library of hand-built flyer concepts, each with one strong idea and built-in variation,
   so the studio offers real choice and the same concept looks different for two OUs.
3. The AI skills choose a concept that fits the event's meaning, and can also write a one-off
   flyer that the kit then checks against the same rules.
4. A flyer checker, first as an AI skill, then as a free in-browser page on design.ieee.lk.

**Non-goals (this round)**

- A server-side AI checker on the website (Claude API through a Worker). It comes later, once
  Sachintha sets a budget; see section 9.
- Importing arbitrary AI-written HTML into the studio. One-off flyers live in the assistant
  and the local renderer, not in the studio (security and support cost).
- New piece types (story-only formats, carousels, video).
- Changing the Section profile's existing look.

**Anti-goals (failure even if it works)**

- A library that reads as templates: the same skeleton with swapped colours.
- Over-designed pieces: several competing effects. One strong idea, calm type everywhere else
  (the Hall of Fame "don't overdo it" lesson).
- A checker that is confidently wrong about logos. A missed issue is better than a false
  "your logo is wrong" on a correct official file.
- Any flyer that shows grey squares on an iPhone PDF, or that redraws or recolours a logo.

## 3. Constraints (inherited, unchanged)

- **Trademarks** (`docs/design.md` 6, unchanged): the repository bundles no IEEE master brand
  or affinity group logo files; only the Section's identifier pack ships. Units supply their
  own logos and the studio links to the IEEE Brand Experience portal. The checker uses
  fingerprints derived from the official files, never the files themselves (5.3).
- **Privacy:** everything on design.ieee.lk runs in the visitor's browser; images are read
  with the File API and never uploaded; the brief travels in the URL fragment.
- **Profiles:** `ieee-sri-lanka-section` is for the Section's own work only. Every OU,
  including "IEEE SL WIE" style names, uses `ieee-master`.
- **Print and PDF safety:** no blurred shadows, `rgba()`, `opacity`, `blur`, `filter`,
  `backdrop-filter`, `mask` or `mix-blend-mode` in anything that can become a PDF. Glows are
  radial gradients between opaque colours ending exactly on the ground colour.
- **Fonts:** only OFL fonts ship. Master graphics use Open Sans (the guides' alternate for
  Formata); the Section uses its own faces.
- **Copy:** zero em or en dashes anywhere; no prizes on award pieces.
- **Logos:** never redraw, stretch or recolour; clear space and minimum size per the unit's
  guide; partner logos on a white band, smaller than the IEEE identifier, at most six.
- **Process:** branch and PR per part, CI `check` and `browser` green, never merge, no AI
  co-author trailers or "Generated with" lines; inspect every render at full resolution.

## 4. Approaches

### 4.1 How the kit makes each flyer unique

| | Approach | Trade-off |
|---|---|---|
| A | **Concept library:** 12 to 16 hand-built concepts, each with variation axes picked by a seed | Reliable quality, passes every check, works in the studio with no AI. Variety is bounded by the library size. |
| B | **Generative layouts:** the engine composes flyers from rules | Endless variety, but drifts to messy or generic results and is hard to check. |
| C | **AI-written one-offs:** the skill writes a bespoke flyer, the kit checks it | Most creative, but only inside an assistant, and quality varies. |

**Picked: A plus C** (Sachintha, 2026-12-08). B is dropped: it works against the quality
bar. C sits on top of A: the assistant can always fall back to a concept.

### 4.2 Where the checker's AI runs

| | Approach | Trade-off |
|---|---|---|
| a | Website calls the Claude API through a Cloudflare Worker | Smoothest for volunteers; needs an API key, a spending cap, abuse protection, and breaks the "images never leave the browser" promise. Costs per check. |
| b | Inside the AI skills (Claude, ChatGPT) | Free to the Section; needs an assistant. |
| c | **Both, skill first** | The skill ships first; the website runs free in-browser checks; the API mode waits for a budget. |

**Picked: c** (Sachintha, 2026-12-08).

## 5. Part 1: OU themes

### 5.1 Official colours

From the identity guides downloaded from brand-experience.ieee.org on 2026-12-08 (kept
outside the repository in `Downloads/IEEE/2026/Branding/AG-official/`; record their URLs and
pages in `docs/sources.md`):

| Theme id | Unit | Official colours (HEX) | Source |
|---|---|---|---|
| `yp` | Young Professionals | IEEE Blue `#00629B` (PMS 3015), Green `#00843D` (PMS 348), Orange `#E87722` (PMS 158); neutrals Black, Cool Grey 9 `#75787B`, White | YP identity guidelines, colour page |
| `wie` | Women in Engineering | IEEE Blue `#00629B`, WIE Purple `#772583` (PMS 2612), Bright Green `#78BE20` (PMS 368); Cool Gray 9, Black, White | WIE identity guide (26-MGA-0-008), page 10 |
| `sight` | SIGHT (an IEEE Humanitarian Technologies programme) | IEEE Blue `#00629B`, Dark Blue `#002855`, Orange `#E87722`, Red `#BA0C2F`, with the guide's 80/60/40/20 per cent tints | HT sub-brand guidelines (25-CA-0-045), SIGHT identifiers page |
| `lm` | Life Members | Dark Teal `#007377` (PMS 322), Orange `#E87722` | No guide PDF is published; colours read from the official 2020 LM wordmark files |

Notes:

- The existing `purple` palette uses `#981D97` as its primary and is labelled for WIE. The WIE
  guide names `#772583`. WIE moves to the new `wie` theme; `purple` stays for Photonics and
  the Education Society. The skill's mapping changes to match.
- All four themes use only colours from the IEEE master palette, so the master brand note's
  tint rule (a palette colour mixed with white, at least 10 per cent) still governs tints.

### 5.2 What a theme is

A theme is an accent family in `engine/profiles/ieee-master/accents.js`, with the same roles as
the existing six (`primary`, `deep`, `hairline`, `onLight`, `onDark`, tints, dark surfaces,
glow stops), plus one new role, `second`: the theme's second brand colour (YP green, WIE
bright green, SIGHT orange, LM orange). Concepts use `second` for at most one accent element
per flyer. Every text pair a theme sets passes WCAG AA, checked by
`tests/master-accents.test.mjs`.

`applyMasterPaletteCss` today swaps a fixed set of IEEE Blue hexes. The concept CSS instead
reads CSS custom properties (`--t-primary`, `--t-deep`, `--t-second` and so on) that the engine
writes from the theme, so a concept can place the second colour deliberately rather than by
hex substitution. The existing treatments keep the hex swap, so every existing golden stays
byte-identical.

**Roles per theme (my call):**

| Theme | `primary` | `deep` | `hairline` = `second` |
|---|---|---|---|
| `yp` | `#00629B` | `#002855` | Green `#00843D` |
| `wie` | `#772583` | `#4B1454` (the shade the existing `purple` family already uses for its dark footer) | Bright Green `#78BE20` |
| `sight` | `#00629B` | `#002855` | Orange `#E87722` |
| `lm` | `#007377` | `#00484B` (the shade the existing `teal` family already uses) | Orange `#E87722` |

`onLight`, `onDark`, tints, dark surfaces and glow stops are derived the same way the existing
six families derive theirs, and every text pair is tested for AA. Dark shades follow the
precedent the existing families set for dark surfaces; no new hue is invented.

**The existing treatments show the theme too:** for the four new themes only, the hex swap
maps the IEEE Cyan hairline and accent rules to the theme's `second` colour, so a YP or SIGHT
flyer is visibly YP or SIGHT even before the concepts land. The six existing palettes are
untouched, so their goldens stay byte-identical; the new themes get goldens of their own.

**Selecting a theme:** the four ids join the existing `palette` enum (`ACCENT_IDS`), so
graphics, documents and decks all accept them; the builder confirms each renders and adds them
to the studio pickers and schemas. Existing briefs with `palette: "purple"` keep rendering as
they do; only new WIE work maps to `wie`.

Themes apply to every graphic piece (flyer, poster, certificate, LinkedIn card, slide cover),
and to documents and decks through the shared accent table. Concepts (Part 2) are flyers only
in this round.

### 5.3 Logos for these units, and logo fingerprints

The kit still bundles no IEEE or AG logo files. The studio's logo help text names the right
official download page per theme (YP, WIE, SIGHT, LM) on brand-experience.ieee.org, and the
dark treatments keep asking for the reversed (white) file.

For the checker, the kit ships **fingerprints** in `engine/references/logo-fingerprints.json`:

- Made by a script (`scripts/logo-fingerprints.mjs`) that the builder runs on this machine
  against the official files outside the repo (`Downloads/IEEE/2026/Branding/AG-official/`
  and `Downloads/IEEE/2026/Branding/`). Only its JSON output is committed, with each source
  file's name, SHA-256, unit, variation, ground, layout, status (`current` or `retired`) and
  source URL.
- **A fingerprint must not reproduce the logo.** It holds measurements, not a picture:
  aspect ratio, the official colours and their area shares, coarse edge-orientation and
  shape descriptors, and keypoint descriptors. Nothing in it can be rendered back into a
  recognisable mark (the builder checks this by trying).
- **Covered:** the IEEE master brand logo, the Section identifiers, YP, WIE (with and without
  tagline), SIGHT and Life Members, every variation; plus retired versions (the previous YP
  logo, earlier IEEE logos and others the builder can source from public IEEE pages), each
  with its source URL, so the checker can flag them.

## 6. Part 2: The concept library

### 6.1 What a concept is

A concept is a named composition with **one strong idea** tied to what the piece is about,
built as a master-profile treatment. Each concept declares:

- the templates it serves (event, person, award, recap), its ground (light or dark), and what
  it needs (a date it can parse, a photo, a cut-out);
- its **variation axes**, for example mirrored layout, motif variant, which corner the accent
  sits in, and dense or airy spacing;
- the idea in one line, and when to use it (read by the studio and the skills).

A **seed** picks the variation: by default a hash of the brief's title, template and palette,
so the same brief always renders the same flyer, and a new optional brief field `variant`
(integer) overrides it. The studio adds a "Try another variation" control that steps
`variant`. `variant` applies to concepts only, never to the existing treatments.

**In the engine (my call):** each concept is one or more new treatment ids in
`engine/profiles/ieee-master/treatments.js`, beside the existing three. A concept offered on
both grounds is two ids (for example `big-date-dark` and `big-date-light`). The seed never
changes the ground, so logo availability (`availableTreatments`) does not depend on it.

### 6.2 The starting set

Drawn from the hand-made pieces Sachintha approved. Their sources live outside this repo, in
`Downloads/IEEE/2026/IEEE-Web/ieee.lk---revamp/output/`: `r10-leadership-2027` (appointment
poster), `ypsl-hall-of-fame-2026` (gallery wall), `education-collage-2026` (photo wall),
`cqm-workshop-2026` and `r10-recognition-2026`; the Finance Portal guide at
`Downloads/IEEE/2026/Finance App/Guide/build/template/guide.css`; Chase the Miles at
`Downloads/IGT1/Chase the Miles/Chase-the-Miles-2026/build/out/pages/`. Working list; the comp
sheet (6.4) decides the final set:

| # | Concept | Templates | Ground | The one idea |
|---|---|---|---|---|
| 1 | Spotlight | event, person | dark | Light beams from above onto the title or the speaker |
| 2 | Event pass | event | light | The flyer is a ticket; the perforated stub carries the date and the QR |
| 3 | Big date | event | dark or light | Giant date numerals are the hero; the title sits in their counter space |
| 4 | Cover story | event, person | light | A magazine cover: masthead, one cover photo, cover lines |
| 5 | Blueprint | event | dark | Drafting grid and dimension lines; for technical workshops and build nights |
| 6 | Route | event | light | A dashed route through the agenda stops, ending in a ring |
| 7 | Floating cards | event | light | The Finance Portal look: soft glows, floating white cards, a deep feature card |
| 8 | Photo cover | event, recap | dark | One full-bleed photo with a crisp opaque title band |
| 9 | Split | event, person | dark | A strong diagonal split between the theme's two colours |
| 10 | Halo portrait | person, award | dark | Centred cut-out on a halo with a single ring arc (the R10 poster) |
| 11 | Quote | person | light | A large pull quote from the speaker is the hero |
| 12 | Gallery wall | award | light | The honour as a framed piece on a wall with a nameplate (Hall of Fame) |
| 13 | Medal | award | dark | Centred navy poster, award name as hero, one ribbon or medal detail |
| 14 | Photo wall | recap | dark | Justified photo rows with a title tile (the education wall) |
| 15 | Contact sheet | recap | light | Photos as a film contact sheet with frame numbers |

Every concept keeps the house rules: award name is the hero on award pieces; no eyebrow or
kicker label above the title by default; one accent element in `second`; calm type elsewhere.

### 6.3 What does not change

- The existing three treatments per template stay, so saved briefs and goldens keep working.
- The logo slot, clear space, fit and zoom rules, `inspectPage`, the partner band and the
  AA text pairs apply to every concept, and each concept gets goldens and review-sheet rows
  in both sizes (post 1080 x 1350, story 1080 x 1920).
- The Section profile keeps its own treatments. Concepts that suit the Section can be offered
  there later with Section tokens, only after Sachintha picks them.

### 6.4 Approval gate: the comp sheet

Before any concept goes into the engine, the builder renders a comp sheet: every candidate
concept at post size in three themes (for example YP, WIE, and a Chapter palette), with real
looking sample copy. Sachintha marks each one keep, change or drop. Only kept concepts are
built in. Changes are made one detail at a time.

## 7. Part 3: AI skills choose concepts and write one-offs

`skills/ieee-graphics.md` gains:

1. **The concept catalogue:** id, the idea, when to use it, what it needs. The skill picks
   the concept whose idea matches the event's meaning (a build night gets Blueprint, a
   recognition gets Gallery wall or Medal) and says why in one line. It never picks the same
   concept for two consecutive pieces of a series unless asked.
2. **Theme choice:** the unit decides the theme (YP to `yp`, WIE to `wie`, SIGHT to `sight`,
   Life Members to `lm`, societies to the existing six).
3. **The one-off path:** when the user asks for something the library does not cover, the
   assistant writes one self-contained HTML flyer from a kit starter file (theme custom
   properties, the logo slot, the safe area, the print-safe rules) and then:
   - with a terminal (Claude Code, Codex and similar): runs a new
     `npm run check:flyer -- <file.html>` that renders it and runs the kit's checks (logo
     clear space and size, safe area, contrast of every text pair, print-safety properties,
     dashes, prizes), and fixes what fails;
   - without a terminal (Claude.ai, ChatGPT): self-checks against the same list, written out
     in the skill, and also offers the closest concept as a design.ieee.lk link.

Run `npm run build:adapters` so the Claude Code plugin, Claude.ai zips, GPT pack and
`AGENTS.md` carry the new skill text.

## 8. Part 4: The flyer checker

### 8.1 First: the `ieee-flyer-check` skill

A fifth tool-neutral skill, `skills/ieee-flyer-check.md`, shipped through the same adapters.

Input: a flyer image pasted into the assistant, with any context the user gives.

The assistant:

1. Identifies the unit from the logos and words, and so the profile and theme.
2. Checks, in this order of importance:
   - **Logos:** the current official version (not a retired one), the right variation for its
     ground (white on dark, full colour on light), not stretched, recoloured, cropped or
     redrawn, clear space and minimum size kept, the IEEE master brand present where the unit
     guide requires it, the Section identifier used only on the Section's own work, partner
     logos smaller than the IEEE identifier, on a white band, at most six.
   - **Colour:** only official palette colours; text contrast.
   - **Type and hierarchy:** one hero, readable sizes for a phone feed, no more than two faces.
   - **Content:** date, time, venue, call to action and link or QR present and consistent;
     no em dashes; no prizes on award pieces.
   - **Layout:** safe margins, clutter, one strong idea.
3. Reports findings as "Must fix", "Should fix" and "Nice to have", each with where it is on
   the flyer and what to do. It says plainly when it is unsure, especially about logos.
4. Extracts the content into a kit brief, picks a theme and a concept, validates it against
   `engine/brief.schema.json` (from the bundled schema when there is no terminal), and hands
   back a `design.ieee.lk/studio/#brief=...` link. The user adds their official logo files in
   the studio, since images never travel in the link.

The skill carries a **logo reference** in words: for each unit, a description of the current
official logo and its variations, what the retired versions look like and how to tell them
apart, and the official download page. No logo images ship with it.

### 8.2 Then: the in-browser checker on design.ieee.lk

A new page, `/check/`, in the site's look (`docs/site-look.md`).

- **Input:** drag and drop, paste from the clipboard, or a file picker. PNG, JPEG, WebP, and
  the first page of a PDF. The image never leaves the browser.
- **Checks that run locally:**
  - size and aspect against the kit's sizes (post, story, A4), and resolution;
  - colour: the flyer's dominant colours compared with the official palette and the nearest
    theme, flagging off-palette colours that cover a large area;
  - logos: matching against the current and retired logo fingerprints (5.3), reporting which logo was found, a white-on-light or
    colour-on-dark mismatch, a squashed or stretched aspect, and busy pixels inside the
    clear-space ring; when no logo is found the page asks the user to draw a box around it;
  - text: optional in-browser OCR (Tesseract.js, WASM, runs locally) to read the words for
    the dash, prize and missing-details checks and to pre-fill the rebuild.
- **Output:** a report card in the same three levels as the skill, and "Rebuild in the
  studio", which opens the studio with the extracted content, the nearest theme and a
  suggested concept.
- Each check is labelled as automatic and may be wrong; logo findings carry a confidence.
  A logo is only called wrong above a high match threshold; below it the page says it could
  not confirm the logo. Acceptance: zero "wrong logo" findings on a test set of flyers that
  use correct official files, and the retired-logo test flyers flagged.
- **Dependencies (my call):** pdf.js and Tesseract.js (with its WASM and English language
  data) are vendored and served from design.ieee.lk itself, loaded lazily only when a PDF is
  dropped or text reading is turned on. No CDN, so the privacy promise and the single CSP
  hold.

### 8.3 Accuracy: measured, not assumed

Sachintha's requirement (2026-12-08): the checker must be accurate. Nothing about logos ships
as a verdict until it is measured against a test set and meets the targets below.

**Test set (`tests/checker-corpus/`):**

- **Synthetic, committed:** flyers rendered by the kit with known logos placed at known
  positions, sizes and grounds, then re-encoded the way flyers travel (JPEG at several
  qualities, WhatsApp-style downscale to 1080 px and below, phone screenshots with status
  bars, PDF page renders). Each has a label file stating the truth. Seeded faults: logo
  stretched or squashed by 3, 5, 10 and 20 per cent; recoloured; wrong variation for the
  ground (colour on dark, white on light); retired logo; clear space broken; below minimum
  size; Section identifier on a unit's flyer; partner logo larger than the IEEE identifier.
  The logo pixels in the synthetic set are generated at test time from the local official
  files and are not committed, so the trademark rule holds; only labels and layouts are.
- **Real, kept local:** past IEEE Sri Lanka and OU flyers, labelled by hand, used for the
  same measurement before each release and reported in the PR. Not committed.

**Targets (logo checks, on both sets):**

| Measure | Target |
|---|---|
| A correct official logo called "wrong" (false alarm) | 0 in the whole set |
| Logos at or above the unit's minimum digital size found | at least 95 per cent |
| Found logos named as the right unit and variation | at least 98 per cent |
| Retired logos flagged | at least 95 per cent |
| Wrong variation for the ground flagged | at least 98 per cent |
| Stretch or squash of 5 per cent or more flagged | at least 95 per cent |
| Clear-space breaks flagged | at least 90 per cent |

**Rules that follow from the targets:**

- Every logo finding has a confidence. Below the threshold set by the test set (the one that
  gives zero false alarms), the page and the skill say "could not confirm this logo, please
  check it against the official file" and link the download page; they never say "wrong".
- `npm run test:checker` prints the confusion matrix and fails CI if the synthetic set misses
  a target. The real-set numbers go in each checker PR.
- **The matching method is chosen by these numbers**, not in advance. If no fingerprint
  format meets the targets and also passes the "cannot be rendered back into the logo"
  test (5.3), the builder stops and brings the trade-off to Sachintha before any logo
  verdict ships. Until then the logo check runs in "assist" mode: it points at what it found
  and asks the user to confirm.
- **The skill is measured too:** the same set (rendered to images) is run through the
  `ieee-flyer-check` skill in Claude.ai and ChatGPT, and scored by hand. Target: every seeded
  "Must fix" fault caught in at least 90 per cent of flyers, and no correct official logo
  called wrong. The skill's instructions tell the assistant to say "could not confirm"
  rather than guess, and the results go in the skills PR.
- **Colour, size and text checks** are deterministic and get unit tests with exact expected
  results; OCR-based checks (dashes, prizes, missing details) report only what OCR read with
  high confidence, and say when the text could not be read.

**Themes:** a test asserts every theme colour against the value and page recorded in
`docs/sources.md`, so a typo in a hex fails CI.

### 8.4 Later: the API mode (not in this round)

A Worker endpoint that sends the flyer to a Claude vision model for the same review the skill
does. Before it is built, Sachintha decides: the monthly budget and cap, Turnstile and rate
limits, and the consent wording, since the image would leave the browser for the first time.

## 9. Delivery order and gates

Each part is its own branch and PR from `origin/main`, CI green, never merged by the builder.
The first implementation plan covers Part 1 and the comp sheet in detail; Parts 2 to 4 get
their own plans after their gates, against what the earlier parts actually produced.

1. **Themes.** Accent families, custom properties, studio theme picker labels, logo help
   text, tests, a sample brief per theme, review sheet. Gate: Sachintha looks at the existing
   treatments in the four new themes.
2. **Concepts.** Comp sheet first (gate, 6.4), then the kept concepts into the engine with
   goldens, browser specs and review sheets. May split into two PRs (event concepts, then
   person, award and recap).
3. **Skills.** Concept catalogue and one-off path in `ieee-graphics`, `check:flyer`, the new
   `ieee-flyer-check` skill, adapters rebuilt. Gate: the skill meets its accuracy target in 8.3
   on the test set, run in Claude.ai and ChatGPT, with the scores in the PR.
4. **Website checker.** The test corpus and `npm run test:checker` come first, then the
   `/check/` page, local checks and rebuild hand-off. Gate: the accuracy targets in 8.3 met
   on both sets, plus full-resolution checks at 375, 650 and 1440 px in light and dark.

Check plan usage at each gate and stop before the 5-hour or weekly window runs out.

## 10. Decided, left to the builder, open

**Decided by Sachintha:** themes for YP and the affinity groups; many more and better flyer
designs; approach A plus C; checker skill first, then the website, API later; download of
the official packs.

**My calls (correct any):** the four theme colour sets in 5.1 and their roles in 5.2; WIE
moving off `purple` for new work; the `second` colour role, custom properties and the hairline
swap on existing treatments for new themes; the seed and `variant` field; concepts as new
treatment ids, one per ground; the starting concept list; the comp-sheet gate; concepts for
flyers only this round; master graphics staying in Open Sans; the checker's three levels and
its logo threshold; vendored, lazily loaded pdf.js and Tesseract.js; the delivery order.

**Left to the builder:** exact variation axes per concept; signature format and matching
method for logos; how the studio shows concepts (likely grouped by template, light and dark
together); file layout under `engine/pieces/flyer/`.

**Decided (Q1, Sachintha, 2026-12-08):** the checker uses fingerprints derived from the
official files; no IEEE or AG logo files ship and the trademark rule stays as it is.
**My call within that:** the IEEE master brand logo and the Section identifiers are
fingerprinted too, since nearly every flyer carries them.

**Open:** nothing.
