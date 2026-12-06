# Plan 5: Packaging, Launch Flyer Series and v1.0.0 Release

**Branch:** `plan-5-release` (off `plan-4-web`)
**Spec:** `docs/design.md` sections 7.5b, 7.11, 9, 10 and 12
**Depends on:** Plans 1 to 4 (all complete and approved)

## Goal

Package the four verified IEEE Design Kit skills (`ieee-graphics`, `ieee-documents`, `ieee-slides`, `ieee-web`) from one source for every common AI tool, upgrade the repository README and assistant guides for v1.0.0, produce the six-piece launch guide flyer series with the kit itself for Sachintha's approval, verify all release gates, and prepare the follow-up `ieee.lk` Editor's Handbook PR pointing at `design.ieee.lk`.

## Tasks

### Task 1: Universal adapter generator (`scripts/build-adapters.mjs`)
- Single command `npm run build:adapters` generates all four platform packages deterministically from `skills/*.md`, `engine/*.schema.json`, `web/` and `LICENSE`:
  1. **Claude Code plugin marketplace:** `.claude-plugin/marketplace.json` + `adapters/claude-code/.claude-plugin/plugin.json` + `adapters/claude-code/skills/{ieee-graphics,ieee-documents,ieee-slides,ieee-web}/` so `/plugin marketplace add IEEESriLanka/ieee-design` then `/plugin install ieee-design` installs all four skills.
  2. **Claude.ai skill ZIPs:** `adapters/claude-ai/{ieee-graphics,ieee-documents,ieee-slides,ieee-web}.zip` (deterministic timestamps, ready for GitHub release attachments) + `adapters/claude-ai/README.md`.
  3. **ChatGPT Custom GPT pack:** `adapters/gpt/instructions.md` (<= 8,000 characters), `adapters/gpt/conversation-starters.json`, `adapters/gpt/knowledge/` (all 4 skills, 3 schemas, `web-tokens.css` and bundled `web-reference-components.md`), and `adapters/gpt/REPUBLISH.md` naming Sachintha Wickramasinghe as current publisher with step-by-step handover instructions.
  4. **Universal `AGENTS.md`** at the repository root for Cursor, GitHub Copilot, Codex, Gemini CLI and other coding agents.
- Add `tests/adapters.test.mjs` verifying zero drift against a fresh generator run, valid marketplace/plugin JSON, valid unzippable Claude.ai ZIPs, GPT instructions <= 8,000 chars, zero em/en dashes and zero secrets.

### Task 2: v1.0.0 README, assistant guides, `package.json` and release notes
- Bump `package.json` to `1.0.0`, add `build:adapters` script.
- Update root `README.md` to cover all four skills, all pieces/documents/decks/web standards, all six Chapter/AG palettes, all four tool packages (naming Sachintha Wickramasinghe as the current publisher of the "IEEE Design" Custom GPT), `LICENSE` + `NOTICE`, and Cloudflare production branch cutover to `main`.
- Update `site/guides/claude-ai.md`, `site/guides/chatgpt.md`, `site/guides/claude-code.md` and `site/get-the-kit.md` so every guide covers all four skills and the packaged install paths (Claude Code marketplace, Claude.ai ZIPs, Custom GPT pack and `AGENTS.md`).
- Write `docs/release-v1.0.0.md` with release notes and Sachintha's release clicks checklist (merge PRs, switch Cloudflare production branch to `main`, create GitHub `v1.0.0` release attaching `adapters/claude-ai/*.zip`, publish the "IEEE Design" Custom GPT).

### Task 3: Six-piece Launch Guide Flyer Series (Spec 7.5b)
- Create 6 launch concepts in `samples/launch-series/` in both **4:5 flyer** (1080 x 1350) and **LinkedIn card** (1200 x 627) formats using the `ieee-sri-lanka-section` profile and real scannable QR codes pointing to each guide page on `design.ieee.lk`:
  1. Meet `design.ieee.lk`: on-brand designs without a designer (`design.ieee.lk`)
  2. Make a flyer in three steps: brief, upload, pick (`design.ieee.lk/guides/flyer/`)
  3. Ask your AI assistant: the skill writes the brief, you add the photos (`design.ieee.lk/get-the-kit/`)
  4. Get your logos right: light ground, dark ground, partners smaller than IEEE (`design.ieee.lk/guides/logos-for-dark-grounds/`)
  5. Beyond flyers: posters, certificates, documents and decks (`design.ieee.lk/guides/`)
  6. Your photos stay on your device: nothing is uploaded (`design.ieee.lk/studio/`)
- Render all 12 pieces through the kit's own local renderer (`npm run render`), visually inspect every full-resolution output with `read_file`, and serve the Plan 5 Approval Stop 1 board at `http://localhost:4174/release-stop-1.html`.

### Task 4: Approval, final verification, Plan 5 PR and `ieee.lk` handbook follow-up PR
- Record Sachintha's Plan 5 Stop 1 approval in `docs/approvals.md` and update `docs/plans/roadmap.md` + `docs/plans/plan-5-handover.md`.
- Run full verification gate (`npm run check`, `npm test`, `npm run build`, `npm run check:build`, `npm run check:web`, Playwright `site csp web-checker`, commit audit).
- Push `plan-5-release` and open the Plan 5 PR (never merge).
- Prepare the follow-up branch and PR in `IEEESriLanka/ieee.lk` pointing the Editor's Handbook and `handbook/facts/sites.json` at `design.ieee.lk` and `IEEESriLanka/ieee-design`.
