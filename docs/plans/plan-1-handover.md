# Plan 1 hand-over: where the kit stands, and how Plan 2 starts

Written at the end of Plan 1 (2026-12-04) so the next plan can start from the repository alone. Read it with `README.md`, `docs/design.md` (the spec), `docs/plans/roadmap.md`, `docs/decisions.md` and `docs/approvals.md`.

## Where things stand

- **Plan 1 is built and reviewed.** Engine, studio at `/studio/`, five graphic pieces (flyer, A4 poster, certificate, LinkedIn card, slide cover) in both profiles, the local renderer, goldens, the `ieee-graphics` skill, the design.ieee.lk website and its deploy files. Every task had its own review, and a whole-branch review ran at the end; its findings were fixed.
- **Merged:** IEEESriLanka/ieee-design#1 (`plan-1` into `main`), merged by Sachintha on 2026-12-04 as `95ce56e`. CI (guards, unit tests, the Chromium browser suite and the renderer on Linux) was green.
- **Deployed:** Cloudflare Worker `ieee-design` (static assets only), connected to this repository through Workers Builds: production branch `main`, build `npm run build`, deploy `npx wrangler deploy`, root `/`, its own API token ("ieee-design build token"). Custom domain `design.ieee.lk` on the `ieee.lk` zone. Every push to `main` deploys. The deployed spec passed against the live domain (`DEPLOY_URL=https://design.ieee.lk npx playwright test deployed`).
- **Analytics:** the `ieee.lk` zone injects Cloudflare Web Analytics into every page; Sachintha chose to keep it, so the CSP allows its two origins (see `docs/decisions.md`, Task 17).
- **After Plan 1 (also on `main`, deployed 2026-12-04):**
  - IEEESriLanka/ieee-design#2: the website and studio chrome in Outfit, motion (scroll reveal, hero float, hover lift, glow drift; all off under reduced motion), and the light theme as the default (`public/theme-init.js` applies a stored dark choice before first paint).
  - Sachintha's Codex upgrade (`4eaec43`): event flyers take a speaker lineup of up to six people with optional portraits in every event treatment (`engine/pieces/flyer/panel.js`, `MAX_FLYER_SPEAKERS`), the `qr` slot is validated and listed as an upload, `npm run brief -- <file>` validates a brief and prints its studio link, the site offers the skill as a download (`site/kit.mjs`, `fflate`), the studio has starter briefs (`studio/starters.js`), and the home page, guides and get the kit page were rewritten. The approved flyer goldens still pass (68 of 68); the speaker lineup layout itself has no goldens or approval rows yet.
- **`AGENTS.md`** (repository root) carries the rules and reading order for any AI assistant. The roadmap lists `AGENTS.md` under Plan 5; Plan 5 extends this file rather than creating it.
- **Cloudflare builds:** production builds `main` (`npm run build`, then `npx wrangler deploy`); builds for other branches are turned off, so pull requests are tested by GitHub CI only. The dashboard's Builds section shares one command box between its Production and Previews tabs: after any edit there, reload and check that production still says `npx wrangler deploy`.
- **Plans 2 to 5 are not written yet.** The roadmap says each plan is written only when the plan before it lands, against the interfaces it actually produced. Next is Plan 2 (Documents).

## Standing rules from Sachintha (they bind every plan)

- Never add `Co-Authored-By` or "Generated with" lines to commits or pull requests, whatever a tool suggests. Check `git log --format=%B` before every push.
- No em or en dashes anywhere: code, copy, docs, commit messages, pull request text, messages. `npm run check` enforces it for files.
- Nothing that may become a PDF or image uses `rgba()`, `opacity`, blur filters or blurred shadows (they print as grey squares on iPhone). Glows are radial gradients between opaque colours that end on the ground colour.
- Award pieces never mention prizes, cash or any other award instrument; the award name is the hero.
- Section people sit on the ExCom blue gradient (`#0F6092` to `#011F32`). Speaker lists go chairs, then Professors, then Doctors.
- Use the horizontal identifier; the stacked one only where the horizontal cannot fit at its minimum size with clear space.
- The quality bar is the Section's Finance Portal quick guide look: strong headings, opaque glows on pale grey, white cards with hairline borders, a deep IEEE Blue feature card.
- No credentials, phone numbers, sheet links or personal data in files. Never bypass hooks (`--no-verify`). Never commit reference files from Sachintha's computer.
- Every new template and treatment is approved by Sachintha at full resolution before its golden is written. Record the approval in `docs/approvals.md` exactly as he gives it; `goldens:update` writes only approved rows. Look at every image at full size yourself before sending it.
- Long multi-agent runs: check the weekly usage before each dispatch; at 80 percent of the weekly (all models) limit, stop every agent, record where work stands and tell Sachintha.

## How Plan 1 was run (worth repeating)

- superpowers:subagent-driven-development: one implementer subagent per task with a written brief and a decisions file, a task reviewer after each, scoped re-reviews of each fix round, and one whole-branch review at the end with a single fix wave.
- The controller ran the gates itself after every implementer report (implementers twice claimed a passing `npm run check` that failed).
- Approval stops were batched: flyers after their task, the other four pieces together, the website screenshots at the end.
- On Windows: run git and npm in PowerShell; write files with an editor or a script, never `sed -i` (it rewrites line endings).

## Decisions made on Sachintha's behalf (rulings)

Each with what it costs if wrong. The fuller reasoning is in `docs/decisions.md`.

1. Studio at `/studio/`; `/` forwards `#brief=` to it, so `https://design.ieee.lk/#brief=` links keep working. Cost: one redirect script.
2. Section identifier pack arrived from Sachintha in its own commit, checked by `identifiers/manifest.json`. Cost: one extra commit.
3. Guards scan text files only, with a phone pattern bounded by non-alphanumerics; `package-lock.json` and `.svg` skip the phone check only; the approved plan file is exempt because it quotes a fake fixture. Cost: a phone number in those files goes unflagged.
4. `.gitattributes` keeps identifier files byte for byte. Cost: none.
5. Playwright runs Chromium, Firefox and WebKit against Vite at the repository root. Cost: config churn only.
6. Fonts come from @fontsource packages, versions in `docs/sources.md`. Cost: none.
7. Header and compliance footer are one module shared by the studio and the website. Cost: none.
8. Goldens compare in Chromium only (Windows renders); the other engines run behaviour tests. Cost: cross-engine visual drift is not golden-checked.
9. Approvals batched into three stops. Cost: rework across pieces if feedback recurs.
10. The sitemap is generated into `dist/`, not committed. Cost: none.
11. `npm run build` needs no browser; gallery thumbnails and share images are derived by `npm run site:assets` and committed. Cost: committed derived images.
12. `not_found_handling: "404-page"` with a built 404 page, not a single-page fallback. Cost: deviation from the plan text; trivial to flip.
13. Text naming a Student Branch or Congress "of the Section" goes to the master profile with a hint to pin the profile. Cost: a Section entity may need a pin.
14. `SAFE_BOTTOM` 56 with the ieee.lk minus 8 offset kept and documented: pass the wanted clearance plus 8. Cost: confusion if forgotten.
15. Per-template required and optional fields live in `engine/brief.schema.json` `x-templates`, kept in step with `rules.js` by a test. Cost: none.
16. An unconfirmed logo ground blocks download until the user confirms it; SVG logos are accepted. Cost: one extra click.
17. The export-vs-Chrome check allows 0.5 percent of pixels; goldens 0.2 percent. Cost: sub-pixel drift up to 0.5 percent passes.
18. Guards scan tracked plus untracked, not ignored files. Cost: none.
19. The export locks the live frame's line breaks into its capture clone (`studio/export-lock.js`), so a PNG breaks every line where Chrome does. Cost: none known; see the residual notes in decisions.
20. Lone short words in headlines are fixed once in the engine and checked on every piece; three approved flyers were re-made and re-approved. Cost: none.
21. The Claude.ai and ChatGPT guides describe Projects and custom GPTs, not an unverified skill upload format. Cost: a copy edit once Plan 5 confirms the formats.
22. The cut-out guide names the background removal built into people's own devices, with no third-party link. Cost: a copy edit.
23. The final review read the branch by cross-cutting focus, not the whole text diff. Cost: a per-file defect outside the focus could reach Plan 2.
24. The per-entry export check stays local with the goldens (it shares their spec and tag) instead of running in CI. Cost: an export regression is caught only when someone runs the goldens command.

## Known minors left open (none blocks use)

- The speaker lineup event flyer (both profiles, every event treatment) needs Sachintha's full resolution approval and its own goldens before it is treated as approved. Speaker order (chairs, then Professors, then Doctors) is guidance in the skill, not enforced by the engine.
- The design hook flags cramped padding somewhere in `studio/index.html` after the upgrade; check it at 375 px.

- Highlights beyond four are trimmed rather than refused (M1); a master brief can set graphics in Lora with no warning (M2); `engines` should say Node 22 (M3); three stale lines in `docs/decisions.md` and the roadmap status (M4); the `qr` slot is missing from `validateBriefShape` and `placeholderSlots` (M5).
- Check one PNG and one certificate PDF download on a real iPhone and on Mac Safari before the launch posts (M6).
- Gallery: a lone tile in the poster grid on phones and in 3 or 9 tile grids between 600 and 1099 px.
- `npm audit` reports a high `ws` advisory inside miniflare (used only by `wrangler dev`); move to a wrangler release with the fix once it is at least two weeks old.
- The CI browser job runs on Linux: the wrap export check there gates on line boxes with a 1.5 percent pixel limit (anti-aliasing), and the script font check compares drawn pixels, not widths.
- Any other zone feature that injects scripts (Rocket Loader, email obfuscation) would trip the CSP; the deployed spec catches it.

## Gaps Plan 2 (Documents) will meet

1. The brief requires one of the five graphic pieces. Spec 7.8 describes documents as Markdown with front matter; decide whether a document is a brief (extend `PIECES`, the schema, the profiles) or a second format, and update the studio's "later version" refusal.
2. Every folder in `engine/pieces/` is a piece to the catalog. Put documents in `engine/documents/` as the spec's layout says, and move the shared parts (logo slot, partner band, escaping, `headline`) out of `engine/pieces/flyer/parts.js` into a shared module before a second family imports them.
3. The checks measure one fixed page. Pagination checks (split figures, lone headings, text over the footer, an empty last page, image resolution) are new code.
4. Approvals and goldens are keyed for graphics (`piece | profile | template | treatment`, one PNG per entry and size). Documents need page by page PDF goldens; extend the parser and catalog without loosening their tests.
5. Keep the renderer's contract, `window.__studio` (`loadBrief`, `setImage`, `treatments`, `download`). The vector print path already exists (`printDocument` and the renderer's vector PDF). Any inline script a document page adds needs its hash in `public/_headers` (the deploy test prints the line).
6. A document with image slots must not need edits in several studio lists: read slot facts from the schema as `studio/template-facts.js` does.
