# IEEE Design Kit

A browser design studio plus AI skills that help IEEE volunteers make on-brand graphics. A volunteer (or a chatbot following `skills/ieee-graphics.md`) writes a short brief; the studio draws every approved treatment of the piece in the browser, checks it against the brand rules, and downloads a PNG or PDF. Plan 1 covers five graphic pieces (flyer, A4 poster, certificate, LinkedIn card, slide cover) for two profiles: `ieee-master` (any IEEE unit) and `ieee-sri-lanka-section` (the Section's own work only). Uploaded images never leave the browser, and the brief travels in the URL fragment (`#brief=`). The website at https://design.ieee.lk is built from this repository.

The design is in `docs/design.md`, the decisions and their reasons in `docs/decisions.md`, and the plans in `docs/plans/`.

## Layout

| Path | What it holds |
|---|---|
| `engine/` | The brief format and schema (`brief.js`, `brief.schema.json`), the brand rules (`rules.js`), the checks, fonts, the profiles (tokens, treatments, identifiers) and the piece templates (`pieces/<piece>/`, listed in `pieces/registry.js`). |
| `studio/` | The studio page: brief form, uploads, previews, problems, and the one export path (`export.js`). |
| `site/` | The website: Markdown pages, the build (`build.mjs`), the gallery, derived images in `site/assets/`. |
| `render/` | The local renderer: opens the built studio and calls the studio's own export. |
| `samples/` | Sample briefs per profile and the sample images. |
| `skills/` | The AI skill (`ieee-graphics.md`). |
| `scripts/` | Guards, the catalog, review sheets, goldens update, `check:build`. |
| `tests/` | Node unit tests (`tests/*.test.mjs`), browser specs (`tests/browser/`), the renderer test (`tests/render/`), the approved goldens (`tests/goldens/`). |
| `public/` | Files copied as they are into the site: `_headers` (the CSP) and `robots.txt`. |
| `wrangler.json` | The Cloudflare Worker config for the deployed site. |

## Setup

```
git config core.hooksPath .githooks
npm ci
npx playwright install
```

Use Node 22 or newer (what CI and Cloudflare run): `npm test` passes a quoted glob that older Node does not expand. `npx playwright install` downloads Chromium, Firefox and WebKit, which the browser suites need. The pre-push hook runs `npm run check`.

## The studio editor

The studio shows the chosen look large, as a canvas. Click any part of it to select it; double-click or press Enter to type over it in place. The inspector beside it offers what that part allows: a size step for a headline, an approved accent colour, replacing or positioning an image, moving a speaker. Undo and redo (Ctrl+Z, Ctrl+Shift+Z) and the download sit in the dock under the canvas. The layout stays the engine's, so every download is still on brand. How it is built: `docs/site-look.md`.

## Develop

```
npm run dev
```

Starts Vite at the repository root (http://localhost:5173). The studio is at `/studio/`; a brief link is `/studio/#brief=<base64url JSON>`. `npm run preview` serves the built `dist/`. The website pages (home, guides, gallery, brand rules) exist only after `npm run build`, so under `npm run dev` a link from the studio to a guide shows a 404; use `npm run build` then `npm run preview` to see the whole site.

## The gates

Run these before a change is called done. The guards scan every git-tracked file and every untracked file that is not ignored.

| Command | What it covers | Needs a browser |
|---|---|---|
| `npm run check` | The dash guard (no em or en dash in any tracked or untracked, not ignored file) and the secret guard. | No |
| `npm test` | Node unit tests: brief, rules, profiles, every piece's templates, skills, site build, deploy config (including the CSP hashes). | No |
| `npm run test:browser:quick` | Every Playwright spec not tagged `@goldens`, in Chromium, Firefox and WebKit: studio behaviour, the site, the CSP under real headers. Add `-- --project=chromium` for one engine. | Yes |
| `npx playwright test goldens --project=chromium` | Everything tagged `@goldens`: every catalog entry exported through the studio and compared with its approved PNG, and the export check that every entry's PNG breaks its lines where Chrome does. Chromium only. | Yes |
| `npm run test:render` | The local renderer end to end against the built studio. | Yes |
| `npm run build` | The site build (see below). Fails when a derived image is stale. | No |
| `npm run check:build` | Builds, serves `dist/` and drives the built studio and every site page in Chromium: no failed request, no page error, derived images current. | Yes |

CI (`.github/workflows/ci.yml`) runs `check` and `test`, and a browser job that runs `npm run test:browser:quick -- --project=chromium` and `npm run test:render` in Chromium on Linux. Everything tagged `@goldens` is left out of CI: the goldens were made with Windows Chromium, so they run locally only, and the per-entry export check shares their spec and tag, so it is local too (run the goldens command before a change to the export or a template). Firefox and WebKit run locally too. `npm run check:build` is also local.

`npm run test:browser` runs everything, goldens included. Until every catalog entry is approved the goldens spec fails by design, naming each entry "not yet approved".

## Create with an AI assistant

The site builds a downloadable Markdown skill and a native skill ZIP at
/kit/ieee-graphics.md and /kit/ieee-graphics.zip. The ZIP contains SKILL.md and the brief schema.
The [Get the Kit guide](https://design.ieee.lk/get-the-kit/) explains the setup.

Event flyers can take up to six speakers. Their names, roles and affiliations travel in the
brief. Speaker portraits are optional and stay in the Studio until export.

Validate a link-safe brief and print its Studio URL:

```
npm run --silent brief -- <brief.json>
```

Use upload: placeholders in a shared brief. Use real paths only in the separate local render brief.

## Render locally

```
npm run render -- <brief.json> [--treatment <id>] [--story | --both] [--vector-pdf] [--build]
```

Renders the brief with the built studio into `output/<date>-<name>/`: one PNG per treatment, the studio's 300 dpi PDF for an A4 poster or certificate, and `options.png`, a sheet of all of them. Image paths in the brief resolve relative to the brief file.

- `--treatment <id>`: one treatment only.
- `--story`: flyer in story size (1080 x 1920) instead of post (1080 x 1350); `--both` makes both.
- `--vector-pdf`: also writes `<name>-vector.pdf` with selectable text (print pieces only: poster and certificate; ignored for the others). The renderer prints the studio's own page and refuses to write it if the print page's zoom or fitted sizes differ from the studio's.
- `--build`: rebuild the studio first (otherwise only when `dist/` is missing or stale).

`npm run render -- --help` prints the same usage.

## Approvals and goldens

Every template and treatment is approved by Sachintha (the Section Editor) at full resolution before its golden is committed.

1. `npm run sheet -- <piece> [--profile <id>]` writes review sheets to `output/review/`: every treatment of every template at native pixels, each tile also alone so it opens at 100 percent.
2. After the approval, add a row to `docs/approvals.md` by hand, exactly as it was given (`piece | profile | template | treatment | approved on | by`). A row approves one treatment at both of its sizes.
3. `npm run goldens:update -- <piece>` renders the piece's entries and writes a golden only for an entry with an approval row, and lists the rest as skipped. It never writes an unapproved golden.
4. `npx playwright test goldens --project=chromium` must pass.
5. `npm run site:assets` remakes the site's derived images (gallery thumbnails from the approved goldens, the share images, favicon PNGs) and records them in `site/assets/manifest.json`; only what is missing or stale is remade, `-- --all` remakes everything. Commit the result. `npm run build` refuses stale derived images.

## The website

`npm run build` is `node site/build.mjs`: the Vite build of the studio and of the one site script, then the pre-render of every page in `site/` into `dist/` (home, guides, brand pages, gallery with 66 treatments, studio, `404.html`, `sitemap.xml`). It needs no browser. No `sitemap.xml` is committed; the build writes it. Page copy is Markdown with front matter in `site/` (`site/guides/` for guides).

## Deploy

The site is a Cloudflare Worker named `ieee-design` that serves `dist/` as static assets (`wrangler.json`), at the custom domain `design.ieee.lk`. `public/_headers` carries the Content-Security-Policy and the other headers for every path.

Workers Builds (Cloudflare dashboard, the Worker's Build settings) runs:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`

The production branch is temporarily `plan-1`. Once the Plan 1 pull request is merged, switch it to `main` in the Worker's Build settings.

Check a live deployment with the same specs that check `dist/` locally:

```
DEPLOY_URL=https://design.ieee.lk npx playwright test deployed
```

Skipped when `DEPLOY_URL` is not set. It checks that every response, the 404 page included, carries the CSP of `public/_headers` exactly, and that the studio, every piece's download and every site page load with no policy violation.

**After any change to a piece's fit script** (the inline script in `engine/pieces/index.js`, or anything it imports that changes the script's text), the CSP hashes in `public/_headers` change. `npm test` fails in `tests/deploy.test.mjs` and prints the exact `script-src` line; paste it into `public/_headers`.

## Licence

MIT for code and guidance; see `LICENSE` and `NOTICE` (the Section's identifier files and IEEE marks are excluded).
