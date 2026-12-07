# Release Notes & Checklist: IEEE Design Kit v1.0.0

**Repository:** `IEEESriLanka/ieee-design`
**Live site:** `https://design.ieee.lk`
**Owner:** Sachintha Wickramasinghe, Section Editor 2026, IEEE Sri Lanka Section

## Highlights in v1.0.0

1. **Browser Design Studio (`design.ieee.lk/studio/`):**
   - **Graphics mode:** Event flyers (including up to 6-speaker panels with protocol sorting and brand-toned scene backgrounds), person spotlights, award announcements, photo recaps (4:5 post & 9:16 story), A4 posters, A4 certificates, LinkedIn cards (1200 x 627) and 16:9 slide covers.
   - **Documents mode:** Official letters on letterhead, quick guides, multi-page reports, A4/A5 event programmes and sponsorship proposals exported as selectable-text vector PDFs.
   - **Slide decks mode:** 13 official IEEE Corporate 16:9 presentation layouts with speaker notes, exported directly in the browser as editable PowerPoint (`.pptx`) and 16:9 vector PDF.
   - **Chapter and Affinity Group colour system:** 6 WCAG AA-verified official IEEE Expanded Palette families (`blue`, `teal`, `purple`, `green`, `orange`, `red`) across graphics, documents, slide decks and websites in `ieee-master`.
   - **100% local & private:** Uploaded logos and photos never leave the user's browser; shareable briefs travel solely in the URL fragment (`#brief=`, `#doc=`, `#deck=`).
2. **Four packaged AI skills (`ieee-graphics`, `ieee-documents`, `ieee-slides`, `ieee-web`):**
   - **Claude Code plugin marketplace:** `/plugin marketplace add IEEESriLanka/ieee-design` then `/plugin install ieee-design`.
   - **Claude.ai skill ZIPs:** `adapters/claude-ai/{ieee-graphics,ieee-documents,ieee-slides,ieee-web}.zip` (attach to GitHub Release v1.0.0).
   - **ChatGPT Custom GPT pack:** `adapters/gpt/` (`instructions.md`, 9 `knowledge/` files, `conversation-starters.json`, `REPUBLISH.md`).
   - **Universal `AGENTS.md`** at the repository root for Cursor, GitHub Copilot, Codex and Gemini CLI.
3. **IEEE Web Standards & Automated Checker (`web/`, `npm run check:web`):**
   - Verbatim IEEE global meta-navigation bar (7 links) and compliance footer (9 links + live copyright year), 6 WCAG AA web palettes in light and dark modes, modern Section-inspired reference components modeled on `ieee.lk`, `aid.ieee.lk`, `ieeeday.ieee.lk` and `triplehelix.ieee.lk`, and automated Playwright compliance checking across 375, 650 and 1440 px.
4. **Six-piece Launch Guide Flyer Series (`samples/launch-series/`):**
   - Made with the kit itself (`ieee-sri-lanka-section` profile) in both 4:5 flyer and LinkedIn card formats with scannable QR codes linking directly to `design.ieee.lk` guide pages.
5. **Verified quality:**
   - 230 approved visual golden images (92 graphic + 86 document + 52 slide)
   - Automated dash guard, secret guard, strict single-CSP verification, LibreOffice `.pptx` smoke test, and `npm run check:web` passing on `design.ieee.lk` with 0 errors and 0 warnings.

## Sachintha's v1.0.0 Release Clicks (after Plan 5 Approval)

1. **Merge open PRs into `main` in order:**
   - PR #11 (`plan-3-slides` -> `main`)
   - PR #12 (`plan-4-web` -> `main`)
   - Plan 5 PR (`plan-5-release` -> `main`)
2. **Switch Cloudflare Workers Builds production branch:**
   - In Cloudflare Dashboard (account `ieeeslwebmaster`, Worker `ieee-design`) -> **Settings -> Builds & Deployments**, switch production branch from `plan-1` to `main`.
   - Confirm `https://design.ieee.lk` deploys cleanly and run `DEPLOY_URL=https://design.ieee.lk npx playwright test deployed`.
3. **Create GitHub Release `v1.0.0`:**
   - Tag `v1.0.0` on `main` and attach all four files from `adapters/claude-ai/`:
     - `ieee-graphics.zip`
     - `ieee-documents.zip`
     - `ieee-slides.zip`
     - `ieee-web.zip`
4. **Publish the "IEEE Design" Custom GPT:**
   - Follow `adapters/gpt/REPUBLISH.md` in ChatGPT (with Image Generation / DALL-E turned **OFF**).
5. **Merge the follow-up `ieee.lk` handbook PR** pointing the Editor's Handbook and `sites.json` at `design.ieee.lk` and `IEEESriLanka/ieee-design`.
