---
title: Make a document
description: Make multi-page IEEE letters, quick guides, reports, A4 and A5 programmes and partnership proposals, exported as selectable-text vector PDFs.
heading: Make a document
label: Document
kicker: Guide
lead: Official letters, quick guides, reports, event programmes and partnership proposals, written in Markdown and saved as selectable-text vector PDFs.
group: make
order: 6
share-kicker: Guide
share-title: Make a vector PDF document
share-description: Letters, guides, reports, programmes and proposals, laid out to brand.
share-cta: Read the guide
share-treatment: light
---

## Before you start

Have these ready:

- **Your words in Markdown** or rough notes for your AI assistant to draft. Documents start with a short YAML front matter block (profile, document type, title and metadata) followed by standard Markdown headings, lists, tables and callouts.
- **Your unit's logo**: the light-ground file, plus the reversed white file for dark covers and headers if you have one. See [logos for dark grounds](/guides/logos-for-dark-grounds/). The **IEEE Sri Lanka Section** profile carries the Section's official identifiers already and asks for no logo.
- **Screenshots, portraits or signatures**: keep screenshots and figures at **150 dpi or sharper** at printed width (at least 1000 px wide for a full-width A4 figure) so they pass the print resolution check. For Section programme speaker portraits, use a [cut-out PNG](/guides/cut-out-photo/) or tick **Already on the ExCom blue gradient**.

Most units use the **IEEE master brand** with their own logo. The **IEEE Sri Lanka Section** profile is only for the Section's own work. [Which one is mine?](/brand/ieee-master/)

## The five document types

Browse every approved look in the [Documents gallery](/gallery/#document), or open a sample straight into the studio:

- **Official letter (`letter`, A4)**: letterhead, reference and date block, recipient address, subject bar, flowing Markdown body and up to three signatures. Master: `clean`, `band`. Section: `classic`, `stripe`.
- **Quick guide (`guide`, A4)**: cover page with edition pill, table of contents, callout boxes, numbered step lists and framed screenshots (`card`, `laptop`, `phone`). Master: `editorial`, `blue`. Section: `editorial`, `navy`.
- **Report (`report`, A4)**: cover page, auto-numbered table of contents, chapter breaks, repeating-header tables, pull quotes, colophon and partner back cover. Master: `dark`, `light`. Section: `navy`, `light`.
- **Event programme (`programme`, A4 or A5)**: cover, day-grouped session timetable, speaker directory cards (ExCom gradient in Section, circular portraits in Master), venue notes, contacts and partner band. Master: `blue`, `clean`. Section: `navy`, `light`.
- **Partnership proposal (`proposal`, A4)**: cover with event snapshot card, four-card reach metrics strip, case and comparison tables, three-column sponsorship tiers with a featured card, contacts and partner band. Master: `blue`, `clean`. Section: `navy`, `light`.

## Make it in the studio

1. **Open a document.** Ask your AI assistant with the `ieee-documents` skill (see [Get the kit](/get-the-kit/)) and follow the `#doc=` link it gives you. Or open the [studio](/studio/), pick a document type under **Start a blank document** (or try the [letter sample](/studio/?starter=letter-sample) or [quick guide sample](/studio/?starter=guide-sample)).
2. **Edit the front matter and body.** Update the document fields and Markdown body on the left. For an event programme, switch between **A4** and **A5 booklet** in the toolbar.
3. **Upload your images.** Under **Your images**, add your unit logo (and **Confirm** its ground), any named figures, scanned signatures, speaker portraits or partner logos (at most six). All files stay in your browser and never leave your device.
4. **Review every page and check.** Each treatment previews every paginated A4 or A5 sheet live. The studio checks brand rules, contrast, print resolution (150 dpi), split figures, orphan headings, footer overlap and empty trailing pages before allowing export.
5. **Save as PDF.** Select **Save as PDF** under the treatment you want. Your browser's print dialog opens with the exact page size and margins pre-configured.

## Markdown authoring syntax

Every document body supports standard headings (`##`, `###`), bold, italic, links, bullet lists, numbered lists and pipe tables (table headers repeat automatically when a long table spans pages), plus these kit blocks:

- **Callouts**: start a blockquote with `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!EXAMPLE]` or `> [!WHO]` on the first line.
- **Pull quotes**: start a blockquote with `> [!QUOTE]` for an accented statement callout.
- **Numbered step blocks**: wrap an ordered list between `:::steps` and `:::` to render circular step badges.
- **Framed figures**: define a named image in front matter under `images:` with `frame: card`, `laptop`, `phone` or `none` (and optional `width: full`, `wide` or `half` plus `caption`), then place it anywhere in the body with `![Alt text](slot:your-key)`.

## Saving a selectable-text PDF

- In the browser print dialog, choose **Save as PDF**, turn **Background graphics** on, and keep **Margins** set to **Default** or **None** (the page CSS sets `@page` size and margins to zero).
- Every glow, card and gradient is 100 per cent opaque, so exported PDFs never print grey boxes in Apple Preview or iOS Files, and all text stays crisp and selectable.
- If you work in a terminal, you can render any `.md` document directly to a vector PDF without opening the browser UI:

```bash
npm run render -- path/to/document.md --paper a4
```

For an A5 booklet programme, pass `--paper a5`. See [Use the kit with Claude Code](/guides/claude-code/) for local setup.
