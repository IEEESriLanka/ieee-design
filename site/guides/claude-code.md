---
title: Use the kit with Claude Code
description: Add the ieee-graphics skill to Claude Code, and render IEEE flyers, posters, certificates, LinkedIn cards and slide covers on your own computer with the kit's local renderer.
heading: Use the kit with Claude Code
label: Claude Code
kicker: Guide
lead: Install all four IEEE Design Kit skills in two commands via the built-in plugin marketplace, render graphics, PDFs and PowerPoint decks locally, and audit IEEE websites with npm run check:web.
group: assistants
order: 10
share-kicker: Guide
share-title: Use the kit in Claude Code
share-description: Write the brief and render the files on your own computer.
share-cta: Read the guide
---

## Install via the Claude Code plugin marketplace (recommended)

The `IEEESriLanka/ieee-design` repository ships its own `.claude-plugin/marketplace.json` bundling all four skills (`ieee-graphics`, `ieee-documents`, `ieee-slides`, `ieee-web`), schemas and web reference components. In Claude Code, run:

```
/plugin marketplace add IEEESriLanka/ieee-design
/plugin install ieee-design
```

### Or install individual skill ZIPs manually

Download any ZIP from [Get the kit](/get-the-kit/) (`/kit/ieee-graphics.zip`, `/kit/ieee-documents.zip`, `/kit/ieee-slides.zip`, `/kit/ieee-web.zip`) and extract it into `.claude/skills/` in your project (or `~/.claude/skills/` in your home folder).

Cursor, GitHub Copilot, OpenAI Codex and Gemini CLI users can also clone the repository directly: the root `AGENTS.md` routes all four skills automatically.

## Render and audit on your computer

With the repository cloned locally, Claude Code can render PNGs, selectable-text vector PDFs and editable `.pptx` slide decks directly, and run the automated IEEE web compliance checker. You need Node.js 22+ and Git.

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/IEEESriLanka/ieee-design.git
   cd ieee-design
   npm install
   npx playwright install chromium
   ```

2. Ask Claude Code for a flyer, PDF document, slide deck or website audit from inside that folder.
3. Or run the local CLI tools yourself:

   ```bash
   npm run render -- path/to/brief.json --both
   npm run render -- path/to/document.md
   npm run render -- path/to/deck.md
   npm run check:web -- --url https://example.ieee.lk --profile ieee-master
   ```

   Rendered files land in `output/`, using the exact same studio engine as `design.ieee.lk`, along with an `options.png` contact sheet. Add `--vector-pdf` on posters and certificates for selectable-text print PDFs.

## Good to know

- All four skills ask Claude Code to inspect every rendered PNG, PDF page or slide at full size before showing it to you.
- The skills never post, publish, deploy or ask for passwords or API tokens.
