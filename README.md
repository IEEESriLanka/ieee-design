# IEEE Design Kit

**v1.0.0** · Hosted studio and guides: **https://design.ieee.lk**

A browser-based design studio plus four AI skills that help IEEE volunteers produce finished, on-brand **graphics**, **multi-page vector PDF documents**, **16:9 editable PowerPoint slide decks** and **compliant IEEE websites** without needing a designer.

Every design runs deterministic layout, brand-rule and text-fit checks in the browser. Uploaded logos and photos never leave the user's device, and shareable briefs travel solely in the URL fragment (`#brief=`, `#doc=`, `#deck=`), which browsers never send to a server.

The architecture is in `docs/design.md`, recorded design decisions in `docs/decisions.md`, pinned brand sources in `docs/sources.md`, and plan handovers in `docs/plans/`.

## What v1.0.0 delivers

| Area | What it makes | Brand profiles & palettes |
|---|---|---|
| **Graphics (`ieee-graphics`)** | Event flyers (including up to 6-speaker panels and scene backgrounds), person spotlights, award announcements, photo recaps (4:5 post & 9:16 story PNG), A4 posters (PNG + PDF), A4 certificates (PNG + PDF), LinkedIn cards (1200 x 627 PNG) and 16:9 slide covers (PNG). | `ieee-master` (default, with 6 official IEEE Expanded Palette Chapter/AG colours: `blue`, `teal`, `purple`, `green`, `orange`, `red`) and `ieee-sri-lanka-section` (Section work only). |
| **Documents (`ieee-documents`)** | Official letters on letterhead, quick guides, multi-page reports, A4/A5 event programmes and partnership proposals exported as selectable-text vector PDFs. | Both profiles + 6 Chapter/AG palettes in `ieee-master`. |
| **Slide decks (`ieee-slides`)** | Full 16:9 presentation decks across 13 layouts modeled on official IEEE Corporate PowerPoint templates, exported directly in the browser as editable `.pptx` (Calibri + speaker notes + named layouts) and 16:9 vector PDF (Open Sans). | Both profiles + 6 Chapter/AG palettes written into both PDF and `.pptx` theme XML. |
| **Websites (`ieee-web`)** | Verbatim IEEE global meta-navigation bar (7 links) and compliance footer (9 links + live copyright year), 6 WCAG AA Chapter/AG web palettes, modern Section-inspired reference components (`web/components/`), SEO/OG tags, single-CSP headers, reduced motion, opaque print styles and the automated Playwright compliance checker (`npm run check:web`). | Both profiles + 6 WCAG AA Chapter/AG web palettes in light and dark modes. |

## Use the kit with your AI assistant

All four tool packages are generated from the single source of truth in `skills/*.md`, `engine/*.schema.json` and `web/` by `npm run build:adapters`:

- **Claude Code (plugin marketplace):**
  ```
  /plugin marketplace add IEEESriLanka/ieee-design
  /plugin install ieee-design
  ```
  Installs all four skills (`ieee-graphics`, `ieee-documents`, `ieee-slides`, `ieee-web`) from `.claude-plugin/marketplace.json` and `adapters/claude-code/`.
- **Claude.ai (skill ZIPs or Projects):**
  Download the four skill ZIPs from the [GitHub v1.0.0 release](https://github.com/IEEESriLanka/ieee-design/releases) or directly from [design.ieee.lk/get-the-kit/](https://design.ieee.lk/get-the-kit/) (`adapters/claude-ai/*.zip`) and upload them to a Claude.ai Project.
- **ChatGPT (Custom GPT "IEEE Design" or Projects):**
  The public **"IEEE Design"** Custom GPT is currently published from **Sachintha Wickramasinghe's** ChatGPT account (Section Editor 2026, IEEE Sri Lanka Section). Because a Custom GPT is tied to the publisher's account, everything required to update or republish it at handover (`instructions.md`, 9 `knowledge/` files, `conversation-starters.json` and step-by-step `REPUBLISH.md`) is generated into `adapters/gpt/`. You can also add the Markdown files from `/kit/` to a ChatGPT Project.
- **Cursor, GitHub Copilot, Codex, Gemini CLI and other agents:**
  Clone the repository; root `AGENTS.md` routes requests to all four skills and documents every local command and standing rule.

## Repository layout

| Path | What it holds |
|---|---|
| `engine/` | Pure ES modules (browser + Node): brief/document/deck schemas and parsers, brand rules, fit and pagination checks, OFL fonts, both brand profiles (`ieee-master` + 6 Chapter/AG palettes, `ieee-sri-lanka-section` + official SVG identifiers), 5 graphic pieces, 5 paged-media document builders and 13 slide deck layouts + browser `.pptx` writer. |
| `studio/` | The interactive browser studio at `design.ieee.lk/studio/`: Graphics, Documents and Slide Decks modes, direct canvas editing, live fit checks, PNG/PDF/PPTX export (`export.js`). |
| `web/` | IEEE web standards (`standards.js`), WCAG AA 6-palette tokens (`tokens.css`), copy-pasteable reference components (`components/`), and the automated Playwright compliance checker (`checker/`). |
| `site/` | Static pre-rendered `design.ieee.lk` website: home, 13 guides, gallery (106 approved treatments), brand rule pages, Get the kit, downloadable `/kit/*.{zip,md}`, `404.html` and `sitemap.xml`. |
| `render/` | Local Playwright renderer (`npm run render`) driving the built studio so local outputs match browser exports identically. |
| `skills/` | Single-source, tool-neutral Markdown skills: `ieee-graphics.md`, `ieee-documents.md`, `ieee-slides.md`, `ieee-web.md`. |
| `.claude-plugin/` & `adapters/` | Generated packages for Claude Code, Claude.ai (`adapters/claude-ai/*.zip`), ChatGPT Custom GPT (`adapters/gpt/`) and root `AGENTS.md`. |
| `samples/` | Sample briefs, documents, decks and the six-piece launch guide flyer series (`samples/launch-series/`). |
| `scripts/` | Guards (`dash-guard`, `secret-guard`), `build-adapters`, catalog, review sheets, golden updaters, `pptx-smoke`, `check:build`. |
| `tests/` | Unit tests (`tests/*.test.mjs`), Playwright browser specs (`tests/browser/`), renderer tests, and 230 approved golden images (`tests/goldens/`). |
| `public/` | Static headers (`_headers` carrying the single strict CSP), `robots.txt` and `speculation-rules.json`. |

## Setup

```bash
git config core.hooksPath .githooks
npm ci
npx playwright install
```

Requires **Node.js 22 or newer**. The pre-push hook runs `npm run check`.

## Local commands

### Validate a brief and print a Studio link

```bash
npm run --silent brief -- path/to/brief.json
npm run --silent brief -- path/to/document.md
npm run --silent brief -- path/to/deck.md
```

### Render locally (graphics, vector PDF documents, slide decks)

```bash
npm run render -- path/to/brief.json [--treatment <id>] [--story | --both] [--vector-pdf]
npm run render -- path/to/document.md [--treatment <id>]
npm run render -- path/to/deck.md [--treatment <id>]
```

Outputs land in `output/<date>-<name>/`: PNGs + 300 dpi/vector PDFs for graphics, selectable-text vector PDFs for documents, and editable `.pptx` + 16:9 vector PDFs for slide decks, plus an `options.png` contact sheet.

### Audit an IEEE website

```bash
npm run check:web -- --dist dist --profile ieee-sri-lanka-section
npm run check:web -- --url https://example.ieee.lk --profile ieee-master
```

### Rebuild AI-tool packages

```bash
npm run build:adapters
npm run check:adapters
```

## Verification gates

| Command | What it covers | Needs a browser |
|---|---|---|
| `npm run check` | Dash guard (zero em or en dashes across tracked/untracked files) and secret guard. | No |
| `npm run check:adapters` | Verifies `.claude-plugin/`, `adapters/` and `AGENTS.md` match `skills/*.md` with zero drift. | No |
| `npm test` | All Node unit tests (engine, rules, documents, slides, PPTX reader, web standards, adapters, site build, CSP hashes). | No |
| `npm run build` | Builds Vite bundles and pre-renders all 21 pages, gallery, kit bundles and `sitemap.xml` into `dist/`. | No |
| `npm run check:build` | Drives the built studio and every built page in Chromium with zero errors. | Yes |
| `npm run check:web -- --dist dist --profile ieee-sri-lanka-section` | Runs the IEEE web compliance checker against `design.ieee.lk` across 375, 650 and 1440 px in light and dark themes. | Yes |
| `npm run test:browser:quick` | All Playwright specs except `@goldens` across Chromium, Firefox and WebKit. | Yes |
| `npx playwright test goldens document-goldens deck-goldens --project=chromium` | Compares all 230 approved goldens (92 graphic + 86 document + 52 slide) against fresh renders. | Yes |
| `npm run test:render` | End-to-end local renderer test against the built studio. | Yes |

## Deploy (`design.ieee.lk`)

`design.ieee.lk` is deployed on Cloudflare Workers Static Assets (`wrangler.json`, worker `ieee-design`, account `ieeeslwebmaster`, zone `ieee.lk`).

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Production branch: `main` (switch from temporary `plan-1` once all v1.0.0 PRs are merged; see `docs/release-v1.0.0.md`).

Verify a live deployment under its real CSP headers:

```bash
DEPLOY_URL=https://design.ieee.lk npx playwright test deployed
```

## Licence and trademarks

- **Code and written guidance:** MIT licence (`LICENSE`).
- **IEEE marks and Sri Lanka Section identifiers:** Excluded from the MIT licence (`NOTICE`). Everything under `engine/profiles/*/identifiers/` and any IEEE trademarks remain the property of IEEE and may be used only as IEEE's brand rules allow. No master IEEE logo files are bundled in this repository.
