# Claude.ai Skill ZIPs (IEEE Design Kit v1.0.0)

Attach these four ZIP files to each GitHub release of `IEEESriLanka/ieee-design`, or upload them directly into a Claude.ai Project (or extract into `.claude/skills/` / `.agents/skills/`):

- `ieee-graphics.zip` (flyers, A4 posters, certificates, LinkedIn cards, slide covers + `brief.schema.json`)
- `ieee-documents.zip` (official letters, quick guides, reports, A4/A5 programmes, sponsorship proposals + `document.schema.json`)
- `ieee-slides.zip` (13 IEEE Corporate 16:9 layouts, 6 Chapter/AG palettes, editable `.pptx` + PDF + `deck.schema.json`)
- `ieee-web.zip` (IEEE global bars, 6 WCAG AA Chapter/AG web palettes, reference components, SEO, single-CSP security and web checker)

All four files are generated deterministically from `skills/*.md`, `engine/*.schema.json` and `web/` by `npm run build:adapters`. Do not edit them by hand.
