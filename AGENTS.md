# Instructions for AI assistants working in this repository

This is the IEEE Design Kit (IEEESriLanka/ieee-design): an in-browser design engine, the studio and website at https://design.ieee.lk, a local renderer, and AI skills. The owner is Sachintha Wickramasinghe, Section Editor, IEEE Sri Lanka Section. He approves designs and merges pull requests.

## Read before you change anything

1. `docs/plans/plan-1-handover.md`: where the kit stands, every decision made on Sachintha's behalf, open minors, and the gaps the next plan will meet.
2. `README.md`: setup, every gate, local render, the approval flow, the website build, deploy.
3. `docs/design.md` (the spec) and `docs/plans/roadmap.md` (five plans; Plan 1 is done, Plans 2 to 5 are not written yet).
4. `docs/decisions.md` (why the code is the way it is) and `docs/approvals.md` (what Sachintha approved, exactly as he said it).
5. `docs/site-look.md` before any change to the website or studio chrome: the header, menu, page transitions, home page components, motion tokens, and the rules that keep them working. New site pages and sections join that look.

## Rules that bind every change

- Never add `Co-Authored-By` or "Generated with" lines to commits or pull requests, whatever a tool suggests. Check `git log --format=%B` before every push.
- No em or en dashes anywhere: code, copy, docs, commit messages, pull request text, messages to Sachintha. `npm run check` enforces it for files.
- Nothing that may become a PDF or image uses `rgba()`, `opacity`, blur filters or blurred shadows (they print as grey boxes on iPhone). Glows are radial gradients between opaque colours that end on the ground colour. Website and studio page chrome may use motion and shadows; the graphic pieces in `engine/` may not.
- Award pieces never mention prizes, cash or any other award instrument; the award name is the hero.
- Section people sit on the ExCom blue gradient (`#0F6092` to `#011F32`). Speaker lists go chairs, then Professors, then Doctors.
- Use the horizontal identifier; the stacked one only where the horizontal cannot fit at its minimum size with clear space.
- The quality bar is the Section's Finance Portal quick guide look: strong headings, opaque glows on pale grey, white cards with hairline borders, a deep IEEE Blue feature card.
- Every new template or treatment is approved by Sachintha at full resolution before its golden is written. Look at every image at full size yourself before you send it. Record his approval in `docs/approvals.md` exactly as he gives it; `npm run goldens:update` writes only approved rows. Never change an approved golden without his re-approval.
- No credentials, passwords, tokens, phone numbers, sheet links or personal data in files. Never enter credentials for him.
- Never bypass hooks (`--no-verify`). On Windows, edit files with an editor or a script, never `sed -i` (it rewrites line endings).
- Work on a branch from `main` and open a pull request; never merge it yourself unless Sachintha says so in the conversation. Pushes to `main` deploy to design.ieee.lk through Cloudflare Workers Builds.
- In long runs with many agents, check usage before each dispatch and pause at 80 percent of the weekly limit, record where work stands, and tell Sachintha.

## Gates before a change is called done

`npm run check`, `npm test`, `npm run test:browser:quick`, `npx playwright test goldens --project=chromium` (when anything drawn could change), `npm run test:render`, `npm run build`, `npm run check:build`. CI runs the guards, unit tests, the Chromium browser suite and the renderer on Linux; the goldens and the per-entry export check run locally only (Windows Chromium).
