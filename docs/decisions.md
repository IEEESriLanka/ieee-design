# Decisions

A running log of design and process decisions. Later tasks append entries here.

## Task 1: secret guard phone-check exemptions

The phone check is skipped for three kinds of file, and only the phone check. Token and credential checks and the dash guard still scan them.

- `package-lock.json`: integrity hashes and sizes contain long digit runs.
- `.svg` files: runs of path coordinates look like a phone number.
- `docs/plans/plan-1-graphics.md`: the approved plan quotes the guard's own fake phone test fixture, and the approved plan must not be edited.

## Task 2: export spike and the single export path

**Chosen: `modern-screenshot` 4.7.0** (MIT), an SVG `foreignObject` capture, behind `studio/export.js`. It is the only candidate that met the 0.005 tolerance in all three engines, so `exportPng` has no unsupported-browser branch and no `UnsupportedBrowserError` exists.

How it was measured: `tests/fixtures/export-sample.html` renders a 1080x1350 frame in an iframe (the way the studio renders a treatment) with Open Sans at 24, 48, 64 and 96 px, a radial glow from `#0F6092` ending on the ground `#011F32`, a PNG with soft and half alpha, and a 1 px border. Playwright screenshots the iframe element at device scale 1, the page exports the same frame at scale 1, and pixelmatch (threshold 0.1) counts differing pixels. Engines are Playwright 1.65.2 builds: Chromium 159, Firefox 159, WebKit 27.2 (Windows).

| Engine | modern-screenshot | html-to-image 1.11.13 | html-to-image with font CSS supplied by hand |
|---|---|---|---|
| Chromium | 0.00051 (81 ms) | 0.04692 (72 ms) | 0.00442 (87 ms) |
| Firefox | 0.00000 (407 ms) | 0.04601 (98 ms) | 0.00142 (228 ms) |
| WebKit | 0.00011 (379 ms) | 0.04618 (189 ms) | 0.00162 (234 ms) |

Numbers are the share of pixels that differ; the limit is 0.005. The remaining differences for modern-screenshot are text anti-aliasing at glyph edges.

Why html-to-image lost: it does not handle a node from another document. Its font embedding checks `instanceof HTMLElement` against the parent window and reads computed styles of the detached clone, so it finds no used fonts in the iframe and draws every line in the fallback face (about 4.6% of pixels differ, line breaks change). Handing it the `@font-face` CSS with the fonts inlined fixes the face, but it still lands at 0.0014 to 0.0044, close to the limit in Chromium, and needs our own font inlining code. modern-screenshot handles the iframe document as is. html-to-image is uninstalled.

Other choices made in this task:

- `whenReady(doc)` forces layout, awaits `document.fonts.ready`, then `decode()` on every `img` with a `src`. A failed decode rejects the export instead of shipping a picture with a hole. modern-screenshot also fetches and embeds fonts itself, so the brief's "export waits for fonts" test passes even without `whenReady`; two extra tests (slow fonts, slow images) hold `whenReady` to its own contract.
- "Which face drew the export" is decided from the exported pixels: the ink width of a 64 px bold probe line in the bitmap is compared with the canvas text ink width for Open Sans (about 755 px) and for the fallback (about 718 px). With font embedding switched off the probe reads 716 px and the test fails, so the check tells the faces apart.
- `exportPdfA4` captures the frame at the scale that makes it 2480 px wide (portrait) or 3508 px wide (landscape) at 300 dpi, on an opaque white ground, resamples onto the exact A4 raster if rounding left it a pixel off, and places it full page with jspdf 4.2.1 as one RGB image with no alpha mask. The frame's viewport must have A4 proportions: scaled to the raster width, its height must land within one pixel of the raster height, or the export throws rather than stretch the artwork.
- Fonts: Open Sans 400 and 700 latin woff2 from `@fontsource/open-sans` 5.3.0, copied to `engine/fonts/open-sans/` with the package's licence as `OFL.txt`. The package stays a devDependency so the lockfile pins where the files came from; Task 4 adds the other families the same way. Every shipped face and its version is now listed in `docs/sources.md`.
- `playwright.config.js` runs Vite dev at the repository root on 127.0.0.1:5179 (`--strictPort`), projects chromium, firefox and webkit. No `vite.config.js` yet.
- Not yet checked: real Safari on macOS and iOS. Playwright's WebKit on Windows is not Safari, and Safari has a history of drawing `foreignObject` images late. If the studio's own tests on a Mac or iPhone show a miss, add the unsupported-browser message then.

## Task 4: profiles, fonts and profile choice

- **Choosing a profile.** `chooseProfile` takes a valid `pinned` profile first. Otherwise the Section is chosen only when the text names it ("IEEE Sri Lanka Section", "IEEE SL Section", "IEEE SL") and no unit follows straight after the name, or when the text says "the Section" and a logo file name reads as a Section identifier. Everything else is master, with a one-line reason. A Section identifier with no mention of the Section is not enough on its own.
- **Units after the Section's name.** Student Branch, SB, WIE, Women in Engineering, YP, Young Professionals, Life Members, SIGHT, chapter, affinity, AG, the society abbreviations (CS, PES, IAS, RAS, EMBS, ComSoc, SPS, IES, PELS, GRSS, EDS, APS, MTT and others) and any society named in full ("Power and Energy Society") mean a unit of the Section, so master. After the name, only the words straight after it count: "IEEE SL workshop for student branches" is still the Section.
- **Units named before the Section's name.** A unit named earlier in the same sentence and joined to the name by "of", "under", a comma, a bar, a slash or a dash also means master ("IEEE Student Branch of University of Moratuwa, IEEE Sri Lanka Section", "WIE Affinity Group of IEEE SL", "IEEE SB UoM | IEEE Sri Lanka Section"), and the same holds for "the Section". Before the name, abbreviations count only in capitals so ordinary words never trip it. Other joins ("and", "with", a colon, "from") are left alone: "Student branches welcome: IEEE SL workshop" and a joint "IEEE SB X and IEEE SL" piece stay the Section, which the user can override by pinning. Fix round 1 of the Task 4 review.
- **"IEEE Sri Lanka Section Student Branch Congress".** Treated as a unit's piece, so master, and the reason says to pin `ieee-sri-lanka-section` if it is the Section's own work. The spec sends conflicting signals to master, and a wrong master piece is easier to fix than a branch piece wearing the Section look.
- **Fonts.** Open Sans, Outfit, Poppins, Noto Sans Sinhala and Noto Sans Tamil ship at 300 to 800, the weights the Section flyer CSS sets; Lora at 400 and 700 for web headings. Latin and latin-ext for the display faces, only the Sinhala or Tamil subset for the Noto faces. `engine/fonts.js` holds the list and builds the CSS (`fontsCss(base)`), `scripts/copy-fonts.mjs` copies the files and writes `engine/fonts.css`, and a test keeps the CSS file equal to `fontsCss()`. Display stacks are `"<face>", "Noto Sans Sinhala", "Noto Sans Tamil", <generic>` (`fontStack(id)`); `font-display: block` so nothing is measured in a fallback face.
- **Identifiers.** `identifiers/manifest.json` lists each pack file with its SHA-256, `variation` (full-colour, reversed-white, monochrome), `ground` (light, dark) and an optional `layout` (horizontal, stacked, web; the pack has both lock-ups in each colour). `scripts/identifier-manifest.mjs` checks the folder, or with `--write` rehashes it while keeping hand-set fields. The manifest is imported with `with { type: 'json' }`, which Node 20.10+, current browsers and Vite all accept. `engines` is `>=20.10` and CI runs Node 22, where JSON modules are stable and print no ExperimentalWarning.
- **Logo clear space and minimum width.** Each profile carries `logo: {clearSpace: {print, screen}, minWidth: {print: {mm}, screen: {px}}}`, clear space as `{unit: 'height', factor}` for Task 6's `clearSpace()`. Master: factor 1 in print, 0.5 on screen, 31.75 mm print minimum, no screen minimum (`px: null`), from the IEEE Geographic Communities Identity Guidelines (see `docs/sources.md`). Section: factor 1 in both, 22.225 mm and 100 px, from the Section's guide. The guides measure from the identifier text or the IEEE letters; the kit multiplies the whole logo height instead, which is never smaller, so it errs towards more space.
- **Text pairs.** Section pairs are the token pairs the flyer CSS sets; a gradient ground is checked at the stop the text sits on, and light-ground text is also checked on `wash2`, where the light glows peak. Two colours the flyer CSS uses are not tokens, so they cannot be pairs yet: `#C9D8E8` (sub lines on navy, passes at 11.1 or more) and `#9ED2F6` (kicker and topic label on the ExCom spotlight, 4.18 on `#0F6092`, which fails AA). Task 8 decides them when it ports the CSS.
