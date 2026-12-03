# Sources

Where the kit's brand data and shipped files came from, pinned so a later change can be
traced. Copies of the source documents are not committed.

## Master profile (`ieee-master`)

| What | Where | Pin |
|---|---|---|
| IEEE palette, fonts, contrast rule, logo integrity | `DESIGN.md` in github.com/ieee-students/ieee-benefits | commit `3d5f3a44e0b6ecf40d4c6cee67cadc17ca4b1f4e`, 2026-11-03 |
| Where users get the master brand files (linked, nothing copied) | IEEE Brand Experience portal, brand-experience.ieee.org | not pinned |

Used in `engine/profiles/ieee-master/profile.js` (tokens) and `brand-note.js`.

## Section profile (`ieee-sri-lanka-section`)

All from github.com/IEEESriLanka/ieee.lk at commit `2b275ea4c7d48a0f10570736968688338b96179d`
(2026-12-03), read only.

| What | File |
|---|---|
| `TOKENS`, copied verbatim; `TREATMENTS` ids | `handbook/flyer/templates.mjs` |
| Text and ground pairs, weights used (300 to 800) | `handbook/flyer/flyer.css` |
| `FONTS`, `DEFAULT_FONT` | `handbook/flyer/rules.mjs` |
| Grounds, palette roles, type, layout, award and person rules | `handbook/brand/flyer-look.md` |
| The 11 sections of www.ieee.lk/brand-guidelines | `pages/BrandGuidelines.tsx` |

Identifier files: the official pack from the identifier folder linked under Brand assets on
www.ieee.lk/brand-guidelines, placed in `engine/profiles/ieee-sri-lanka-section/identifiers/`
byte for byte, each listed with its SHA-256 in `identifiers/manifest.json`.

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
