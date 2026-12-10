---
title: Make a slide deck
description: Make 16:9 IEEE presentation decks in Markdown with 13 layouts, Chapter and Affinity Group colours, speaker notes, editable PowerPoint (.pptx) and 16:9 vector PDF export.
heading: Make a slide deck
label: Slide deck
kicker: Guide
lead: Thirteen 16:9 layouts modeled on the official IEEE Corporate presentation templates, written in Markdown and exported as editable PowerPoint (.pptx) and vector PDF.
group: make
order: 7
share-kicker: Guide
share-title: Make an IEEE slide deck
share-description: Editable PowerPoint (.pptx) and 16:9 vector PDF decks in both brand profiles.
share-cta: Read the guide
share-treatment: light
---

## Before you start

Have these ready:

- **Your outline in Markdown** or rough notes for your AI assistant to draft. Decks begin with a short YAML front matter block (`v: 1`, `deck: true`, `profile`, `title` and optional `palette`, `event`, `date`, `venue`, `unit` and `images`), followed by one `## Slide heading` per slide.
- **Your unit's logo**: the light-ground file works on its own for **IEEE Corporate (`clean`)** decks, and adding the reversed white logo unlocks the full-deck **Dark auditorium (`dark`)** theme. See [logos for dark grounds](/guides/logos-for-dark-grounds/). The **IEEE Sri Lanka Section** profile carries the Section's official identifiers already and asks for no logo.
- **Photos, speaker portraits and QR code**: upload up to four cover photos to fill the official IEEE Corporate asymmetric 4-photo cover mosaic. For Section speaker slides, use a [cut-out PNG](/guides/cut-out-photo/) or tick **Already on the ExCom blue gradient**.

Most units use the **IEEE master brand** with their own logo and Chapter or Affinity Group colour. The **IEEE Sri Lanka Section** profile is only for the Section's own work. [Which one is mine?](/brand/ieee-master/)

## Chapter and Affinity Group colours

In the **IEEE master brand** profile, pick your unit's official IEEE Expanded Palette family from the **Chapter / AG colour** menu (or set `palette` in front matter). Every colour pair is checked to WCAG AA contrast and written directly into both the 16:9 PDF and the `.pptx` theme XML:

- **IEEE Blue (`blue`, default)**: Student Branches, ComSoc and general IEEE units.
- **IEEE Teal (`teal`)**: Robotics & Automation (RAS), EMBS, SPS and IEEE Corporate Alternate decks.
- **IEEE Purple (`purple`)**: Photonics and Education Society chapters (WIE now uses `wie`).
- **IEEE Green (`green`)**: Power & Energy Society (PES) and Sustainability initiatives.
- **Computer Society Orange (`orange`)**: IEEE Computer Society, Systems and AI chapters.
- **IEEE Crimson (`red`)**: IAS, MTT-S and Industrial Applications chapters.
- **IEEE Young Professionals (`yp`)**: Young Professionals affinity groups.
- **IEEE Women in Engineering (`wie`)**: Women in Engineering affinity groups.
- **IEEE SIGHT (`sight`)**: SIGHT groups.
- **IEEE Life Members (`lm`)**: Life Members affinity groups.

The **IEEE Sri Lanka Section** profile always uses official Section Navy, IEEE Blue and Gold.

## All thirteen slide layouts

Browse every approved deck theme in the [Slide decks gallery](/gallery/#deck), or open the [sample presentation deck](/studio/?starter=deck-sample) straight into the studio:

- **Bookend slides**: `title` (frame-in-frame cover with 4-photo mosaic), `section` (numbered track divider with piercing vertical accent rule) and `closing` (thank you, contact details and white QR showcase card).
- **Content and structure**: `agenda` (split dark rail with numbered schedule), `bullets` (numbered key points), `two-column` (side-by-side comparison) and `timeline` (horizontal milestone roadmap).
- **Visuals and proof**: `image-text` (rounded hero visual plus structured copy), `full-image` (full-bleed photo with opaque lower caption band), `stats` (four-card executive KPI strip) and `quote` (editorial pull-quote).
- **People and partners**: `people` (arched ExCom portrait frames in Section; double-ring circular portraits in Master; up to 6 speakers) and `partners` (proportioned white sponsor card; up to 6 logos).

## Make it in the studio

1. **Open a deck.** Ask your AI assistant with the `ieee-slides` skill (see [Get the kit](/get-the-kit/)) and open the `#deck=` link it hands back. Or open the [studio](/studio/), switch to **Slide deck**, and start blank or open the [sample deck](/studio/?starter=deck-sample).
2. **Choose your profile, palette and outline.** Edit the front matter and Markdown slides on the left. Add `notes: ...` or a `:::notes` block on any slide for presenter speaker notes.
3. **Upload your images.** Add your unit logo, cover photos, slide visuals, speaker portraits, partner logos and QR code under **Your images**. Everything stays on your device.
4. **Check live previews and two-font fit.** The studio previews every 16:9 slide live and checks every text box in both **Open Sans** (HTML/PDF) and **Calibri** (PowerPoint) so text never overflows when opened on another computer.
5. **Download PPTX or Save as PDF.** Click **Download PPTX** for a native editable PowerPoint file with 13 named slide layouts, Calibri text boxes and real speaker notes, or click **Save as PDF** for a selectable-text 16:9 vector PDF (1 slide per page).

## Render locally from a terminal

If you work in Claude Code or a terminal checkout of the repository, render both `.pptx` and 16:9 vector `.pdf` files directly:

```bash
npm run render -- path/to/deck.md
```

Pass `--treatment clean` (or `dark`, `editorial`, `navy`) to build one theme. See [Use the kit with Claude Code](/guides/claude-code/) for local setup.
