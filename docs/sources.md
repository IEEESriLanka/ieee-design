# Sources

Where the kit's brand data and shipped files came from, pinned so a later change can be
traced. Copies of the source documents are not committed.

## Master profile (`ieee-master`)

| What | Where | Pin |
|---|---|---|
| IEEE palette, fonts, contrast rule, logo integrity | `DESIGN.md` in github.com/ieee-students/ieee-benefits | commit `3d5f3a44e0b6ecf40d4c6cee67cadc17ca4b1f4e`, 2026-11-03 |
| Clear space, minimum width, lock-up divider | IEEE Geographic Communities Identity Guidelines, page 30 ("Examples in Use"), the PDF linked from brand-experience.ieee.org/guidelines/sub-brand-resources/ieee-sections-raise-your-flags/ at brand-experience.ieee.org/download/ieee-geographic-communities-identity-guidelines/?wpdmdl=8834 | edition July 2022 (file 22-ExD-3-035), 9,342,642 bytes, SHA-256 `a2d48b1e340392c7a5805ad71153462628be49bab8ad62d4897ba1fd2290c779`, read 2026-12-03 |
| Where users get the master brand files (linked, nothing copied) | IEEE Brand Experience portal, brand-experience.ieee.org | not pinned |

Used in `engine/profiles/ieee-master/profile.js` (tokens, `logo`) and `brand-note.js`.

What the public pages say, as read on 2026-12-03 without signing in:
brand-experience.ieee.org/guidelines/brand-identity/ and
brand-experience.ieee.org/guidelines/master-brand-and-logos/ state no clear space or
minimum size rule. The Brand Identity Guidelines PDF linked from the first page (12 MB,
2025) could not be fetched by the tool used, so it was not read. The rules come from the
Geographic Communities guidelines above: clear space at least the height of the identifier
text on all sides, half that height allowed on screen, and a print minimum width of
1.25 in (31.75 mm). They state no screen minimum. The guide is the one IEEE publishes for
section, chapter, student branch and affinity group identifiers, which is what a master
profile user supplies.

## Section profile (`ieee-sri-lanka-section`)

All from github.com/IEEESriLanka/ieee.lk at commit `2b275ea4c7d48a0f10570736968688338b96179d`
(2026-12-03), read only.

| What | File |
|---|---|
| `TOKENS`, copied verbatim; `TREATMENTS` ids and `TREATMENT_NOTES`; the four flyer templates and the fit script, ported | `handbook/flyer/templates.mjs` |
| The flyer look, ported into `engine/pieces/flyer/flyer.css` | `handbook/flyer/flyer.css` |
| `wallLayout`, ported into `engine/wall.js` | `handbook/flyer/images.mjs` |
| Text and ground pairs, weights used (300 to 800) | `handbook/flyer/flyer.css` |
| `FONTS`, `DEFAULT_FONT` | `handbook/flyer/rules.mjs` |
| Grounds, palette roles, type, layout, award and person rules | `handbook/brand/flyer-look.md` |
| The 11 sections of www.ieee.lk/brand-guidelines, including size and clear space (`logo`) | `pages/BrandGuidelines.tsx` |

Identifier files: the Section's official identifier pack (seven SVGs: horizontal and vertical
logos in Original, White and Black, and the "SL Section Flag" banner), added 2026-12-03. They
ship byte for byte in `engine/profiles/ieee-sri-lanka-section/identifiers/`, each listed with
its SHA-256 in `identifiers/manifest.json`. The pack comes from the identifier folder linked
under Brand assets on www.ieee.lk/brand-guidelines.

## Fonts

Every face is the @fontsource build of the Google Fonts release, licensed under the SIL
Open Font License 1.1. The woff2 files are copied unchanged into `engine/fonts/<family>/`
with the package's `LICENSE` as `OFL.txt` by `scripts/copy-fonts.mjs`; the packages stay
devDependencies so `package-lock.json` pins the exact tarballs.

| Package | Version | Weights | Subsets | Role |
|---|---|---|---|---|
| `@fontsource/open-sans` | 5.3.0 | 300, 400, 500, 600, 700, 800 | latin, latin-ext | default face, body and graphics headings |
| `@fontsource/lora` | 5.3.0 | 400, 700 | latin, latin-ext | master web headings only |
| `@fontsource/outfit` | 5.3.0 | 300, 400, 500, 600, 700, 800 | latin, latin-ext | Section only, to match an earlier piece |
| `@fontsource/poppins` | 5.3.0 | 300, 400, 500, 600, 700, 800 | latin, latin-ext | Section only, to match an earlier piece |
| `@fontsource/noto-sans-sinhala` | 5.3.0 | 300, 400, 500, 600, 700, 800 | sinhala | fallback for Sinhala text |
| `@fontsource/noto-sans-tamil` | 5.3.0 | 300, 400, 500, 600, 700, 800 | tamil | fallback for Tamil text |

Open Sans 400 and 700 latin arrived in Task 2 (see `docs/decisions.md`); Task 4 added the
other weights, latin-ext, and the other five families. Weights 300 to 800 are the range the
Section flyer templates set. `unicode-range` values are copied from each package's
`unicode.json`.

## Unit themes (`ieee-master` palettes)

The `yp`, `wie`, `sight` and `lm` palettes in `engine/profiles/ieee-master/accents.js`. Every
`primary`, `second` and `third` hex, and the `deep` hex for `yp` and `sight`, is an official colour
published by the unit's own brand guide. `tests/theme-sources.test.mjs` checks each row below
against the code. Page numbers are PDF page numbers, which match the printed number on each
page.

| Theme | Role | Hex | Official name | Source | Page |
|---|---|---|---|---|---|
| yp | primary | #00629B | IEEE Blue, PMS 3015 C | YP guide | 6 (Color Specifications) |
| yp | second | #00843D | IEEE Green, PMS 348 C | YP guide | 6 (Color Specifications) |
| yp | third | #E87722 | YP Orange, PMS 158 C | YP guide | 6 (Color Specifications) |
| yp | deep | #002855 | IEEE Dark Blue, PMS 295 C | HT guide | 7 (IEEE SIGHT colour page) |
| wie | primary | #772583 | WIE Purple, PMS 2612 C | WIE guide | 10 |
| wie | second | #78BE20 | WIE Green, PMS 368 C | WIE guide | 10 |
| wie | third | #00629B | IEEE Blue, PMS 3015 C | WIE guide | 10 |
| sight | primary | #00629B | IEEE Blue, PMS 3015 C | HT guide | 7 (IEEE SIGHT colour page) |
| sight | second | #E87722 | IEEE Orange, PMS 158 C | HT guide | 7 (IEEE SIGHT colour page) |
| sight | third | #BA0C2F | Red, SIGHT page of the HT guide | HT guide | 7 (IEEE SIGHT colour page) |
| sight | deep | #002855 | IEEE Dark Blue, PMS 295 C | HT guide | 7 (IEEE SIGHT colour page) |
| lm | primary | #007377 | Life Members teal, PMS 322 | LM wordmark pack | wordmark files (PMS 322, 1585) |
| lm | second | #E87722 | Life Members orange, PMS 1585 | LM wordmark pack | wordmark files (PMS 322, 1585) |

WIE's and LM's `deep` shades (`#4B1454`, `#00484B`) are derived darker steps of the primary,
not official colours, so they have no row. The same goes for every `onLight`, `onDark`,
`tint`, `surfaceDark`, `borderDark`, `footerDark` and glow value: they are tints or shades
of the primary, chosen to pass WCAG AA (LM's `tint20` is at 15 per cent for that reason).
The YP guide does not list a dark blue, so `yp` takes IEEE Dark Blue from the IEEE SIGHT
colour page, which names it as the master brand colour (PMS 295 C). The LM wordmark pack
carries no colour page. Its two hexes were read from the pixels of
`Life_Members_Wordmark_Color_RGB.png` in the pack (`#007377` and `#E87722` are the only two
opaque colours in it). The pack names PMS 322 and PMS 1585 for the same two colours.

| Guide | Where | File, size, SHA-256 | Read |
|---|---|---|---|
| YP guide | IEEE Young Professionals Identity Guidelines, brand-experience.ieee.org/download/ieee-young-professionals-identity-guidelines?wpdmdl=2867 | `yp-guidelines.pdf`, 4,181,618 bytes, SHA-256 `961bf1f3f26eeadd22fb11e2b30bc827d56bf3048d96ccb63e20bf265af69bd7` | 2026-12-08 |
| WIE guide | IEEE Women in Engineering guidelines, linked from brand-experience.ieee.org/guidelines/sub-brand-resources/wie | `wie-guidelines.pdf`, 3,111,139 bytes, SHA-256 `e388468272e3ef1c0e2e8dd6cbd116a0a3a7c30f13d4314d212d2c0aff95c689` | 2026-12-08 |
| HT guide | IEEE Humanitarian Technologies Sub-Brand Identity Guidelines (covers SIGHT), brand-experience.ieee.org/wp-content/uploads/2025/05/25-CA-0-045-Humanitarian-Tech-sub-brand-guideline-update-FP-interactive.pdf | `ht-guidelines.pdf`, 6,049,277 bytes, SHA-256 `23b2fe6090a00a328e1faa6030b009228ad326ac0466208f8318819a520a546d` | 2026-12-08 |
| LM wordmark pack | Life Members Wordmark Versions, life.ieee.org/wp-content/uploads/20-LM_013_Life_Members_Wordmark_Versions.zip, linked from life.ieee.org/about/ieee-life-members-brand/ | `lm-wordmark.zip`, 22,990,360 bytes, SHA-256 `0cff437d33e507dbd179cbe8a449c88c9696d9229065a0aed903295f713449e5` | 2026-12-08 |

Each theme's `logoPage` in the code names where the unit's official logo files are published.
No logo file from any of these guides or packs is copied into the repository.
