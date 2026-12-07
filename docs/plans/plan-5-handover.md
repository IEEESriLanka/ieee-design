# Plan 5 Handover: Packaging, Launch Flyer Series and v1.0.0 Release

**Branch:** `plan-5-release`
**Plan:** `docs/plans/plan-5-release.md`
**Spec:** `docs/design.md` sections 7.5b, 7.11, 9, 10 and 12

## What Plan 5 delivered

1. **Universal adapter generator (`scripts/build-adapters.mjs`, `npm run build:adapters`, `npm run check:adapters`, `tests/adapters.test.mjs`):**
   - Generates all four platform packages deterministically from `skills/*.md`, `engine/*.schema.json`, `web/` and `LICENSE` (verified in CI with zero drift):
     - **Claude Code plugin marketplace:** `.claude-plugin/marketplace.json` + `adapters/claude-code/` bundling all four skills (`ieee-graphics`, `ieee-documents`, `ieee-slides`, `ieee-web`), schemas and web components.
     - **Claude.ai skill ZIPs:** `adapters/claude-ai/{ieee-graphics,ieee-documents,ieee-slides,ieee-web}.zip` (deterministic timestamps, ready for GitHub Release v1.0.0 attachments) + `adapters/claude-ai/README.md`.
     - **ChatGPT Custom GPT pack:** `adapters/gpt/{instructions.md,conversation-starters.json,REPUBLISH.md,knowledge/}` (instructions under OpenAI's 8,000-character limit, 9 knowledge files, republishing notes naming Sachintha Wickramasinghe as current publisher with Image Generation / DALL-E turned OFF).
     - **Universal root `AGENTS.md`** for Cursor, GitHub Copilot, Codex, Gemini CLI and other coding agents.
2. **v1.0.0 README, assistant guides and release checklist:**
   - Bumped `package.json` to `1.0.0`, rewrote root `README.md` for all four skills and all four packages, updated `site/guides/{claude-ai,chatgpt,claude-code}.md` and `site/get-the-kit.md`, and wrote `docs/release-v1.0.0.md`.
3. **Six-piece Launch Guide Flyer Series (Spec Section 7.5b):**
   - Created 12 validated briefs in `samples/launch-series/` (6 x 4:5 flyers at 1080 x 1350 with real scannable QR PNGs + 6 x 1200 x 627 LinkedIn announcement cards in `ieee-sri-lanka-section`), rendered through `scripts/render-launch-series.mjs`, visually inspected at full resolution and approved by Sachintha Wickramasinghe on 2026-12-07.
4. **Follow-up `ieee.lk` Editor's Handbook PR:**
   - Points `handbook/facts/sites.json`, `handbook/chapters/26-set-up-your-assistant.md`, `handbook/chapters/27-what-to-ask-it.md` and `handbook/skills/editor-handbook.md` in `IEEESriLanka/ieee.lk` at `design.ieee.lk` and `IEEESriLanka/ieee-design`.

## Remaining manual clicks for Sachintha (see `docs/release-v1.0.0.md`)

1. Merge PR #11 (`plan-3-slides`), PR #12 (`plan-4-web`) and the Plan 5 PR (`plan-5-release`) into `main`.
2. Switch Cloudflare Workers Builds production branch for Worker `ieee-design` from `plan-1` to `main`.
3. Create GitHub Release `v1.0.0` on `main` attaching `adapters/claude-ai/*.zip`.
4. Publish the "IEEE Design" Custom GPT following `adapters/gpt/REPUBLISH.md`.
5. Merge the follow-up `ieee.lk` handbook PR.
