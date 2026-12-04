---
title: Use the kit with Claude Code
description: Add the ieee-graphics skill to Claude Code, and render IEEE flyers, posters, certificates, LinkedIn cards and slide covers on your own computer with the kit's local renderer.
heading: Use the kit with Claude Code
label: Claude Code
kicker: Guide
lead: In Claude Code the skill does everything it does in a chat, and can also render the finished files on your computer with the kit's local renderer.
group: assistants
order: 10
share-kicker: Guide
share-title: Use the kit in Claude Code
share-description: Write the brief and render the files on your own computer.
share-cta: Read the guide
---

## Add the skill

Claude Code reads skills from a skills folder, one folder per skill with a SKILL.md file in
it, as its [skills documentation](https://code.claude.com/docs/en/skills) describes.

1. Download [skills/ieee-graphics.md](https://github.com/IEEESriLanka/ieee-design/blob/main/skills/ieee-graphics.md).
2. Save it as `.claude/skills/ieee-graphics/SKILL.md` inside your project, or as
   `~/.claude/skills/ieee-graphics/SKILL.md` in your home folder to use it in every project.
3. Start Claude Code in that project and ask for a design. Claude Code finds the skill from
   its description.

## Render on your computer

With the kit's repository on your computer, Claude Code can render the files itself instead
of handing you a link. You need Node.js and Git.

1. Clone the repository and install it:

   ```
   git clone https://github.com/IEEESriLanka/ieee-design.git
   cd ieee-design
   npm install
   npx playwright install chromium
   ```

2. Ask Claude Code for a design from inside that folder. It writes the brief to a file,
   with your logo and photo paths in it, and offers to render it.
3. Or render a brief yourself:

   ```
   npm run render -- path/to/brief.json
   ```

   The files land in `output/`, one PNG per look (and a PDF for an A4 poster or a
   certificate), with `options.png`, a sheet of every look side by side.

The renderer opens the same studio in a browser it controls and calls the same download, so
its files match the studio's exactly. Add `--vector-pdf` for a print PDF with selectable
text, and `--both` for a flyer's post and story sizes.

## Good to know

- The skill asks Claude Code to check each rendered file at full size before it shows it
  to you.
- The skill never posts, uploads or signs in to anything.
