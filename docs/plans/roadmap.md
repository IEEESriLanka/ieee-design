# IEEE Design Kit: roadmap

**Spec:** `docs/superpowers/specs/2026-12-03-ieee-design-kit-design.md` (approved 2026-12-03).
In the kit repository it lives at `docs/design.md`.

The spec has five subsystems. Each gets its own plan, each plan ends in working, tested
software, and v1 is released only when all five are done (spec section 10).

| Plan | Delivers | Depends on | Status |
|---|---|---|---|
| 1. Engine, studio and graphics | repo scaffold and guards; the in-browser export (spiked first); profiles and profile choice; the brief and its link; rules, fit checks and logo slots; all five graphic pieces in both profiles; the studio at `design.ieee.lk`; the local renderer; goldens and review sheets; the `ieee-graphics` skill | nothing | done (merged 2026-12-04, hand-over in `docs/plans/plan-1-handover.md`) |
| 2. Documents | paged-media engine; letter, guide, report, programme, proposal in both profiles; pagination checks; vector PDF through print; the `ieee-documents` skill; studio documents mode | Plan 1 engine, studio, renderer | done (merged 2026-12-05, hand-over in `docs/plans/plan-2-handover.md`) |
| 3. Slides | box-model layouts (13) modeled on IEEE Corporate templates; Chapter/AG 6-palette colour system across graphics, documents and decks; HTML preview and 16:9 vector PDF; `.pptx` writer in the browser; two-font fit check; PPTX reader tests and LibreOffice smoke render; the `ieee-slides` skill; studio decks mode | Plan 1 engine, studio; Plan 2 print path | done (built and approved 2026-12-06, PR open on `plan-3-slides`, hand-over in `docs/plans/plan-3-handover.md`) |
| 4. Website | master floor, Chapter/AG 6-palette web tokens, Section craft, SEO, accessibility and motion guidance; reference components; automated Playwright checker (`npm run check:web`) run against `design.ieee.lk`; the `ieee-web` skill and `/guides/website/` | Plan 1 studio deployed | done (built and approved 2026-12-07, PR open on `plan-4-web`, hand-over in `docs/plans/plan-4-handover.md`) |
| 5. Packaging and release | adapter generator; Claude Code marketplace; Claude.ai zips; GPT pack with republishing notes; `AGENTS.md`; README; the six-piece guide flyer series made with the kit (spec 7.5b), approved by Sachintha; v1.0.0 release; ieee.lk follow-up PR pointing the handbook at the kit | Plans 1 to 4 | done (built and approved 2026-12-07, PR open on `plan-5-release`, hand-over in `docs/plans/plan-5-handover.md`) |

Plan 1 also builds the `design.ieee.lk` website around the studio (spec 7.5a, Task 16a); Plans 2 and 3 add their guide pages to it.

Plans 2 to 5 are written when the plan before them lands, against the interfaces it
actually produced.
