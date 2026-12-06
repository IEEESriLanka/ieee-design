---
title: Use the kit with ChatGPT
description: Add the IEEE Design Kit's ieee-graphics skill file to ChatGPT, then ask for an IEEE flyer, poster, certificate, LinkedIn card or slide cover in your own words.
heading: Use the kit with ChatGPT
label: ChatGPT
kicker: Guide
lead: Use the IEEE Design Custom GPT or add the kit's four Markdown skill files to a ChatGPT Project, then ask for graphics, PDFs, slide decks or compliant IEEE websites in plain words.
group: assistants
order: 9
share-kicker: Guide
share-title: Use the kit with ChatGPT
share-description: ChatGPT writes the brief, you add the photos in the studio.
share-cta: Read the guide
---

## Two ways to use the kit in ChatGPT

### 1. In a ChatGPT Project (any plan with Projects)

Download the Markdown skill files you need from [Get the kit](/get-the-kit/):

- [ieee-graphics.md](/kit/ieee-graphics.md) (flyers, posters, certificates, LinkedIn cards, slide covers)
- [ieee-documents.md](/kit/ieee-documents.md) (letters, guides, reports, programmes, proposals)
- [ieee-slides.md](/kit/ieee-slides.md) (16:9 editable PowerPoint decks and PDFs)
- [ieee-web.md](/kit/ieee-web.md) (IEEE global bars, Chapter/AG web palettes, SEO and CSP)

Create a Project for your unit, upload the files to the Project's knowledge, and add one line to the Project instructions naming your IEEE unit (for example "We are the IEEE PES Chapter of Example University; use the green palette").

### 2. In a Custom GPT ("IEEE Design")

The kit generates a complete Custom GPT pack in `adapters/gpt/` inside the [GitHub repository](https://github.com/IEEESriLanka/ieee-design/tree/main/adapters/gpt), containing:

- `instructions.md` (fits under ChatGPT's 8,000-character instruction limit)
- `conversation-starters.json` (four starter prompts)
- `knowledge/` (all four skills, all three JSON schemas, `web-tokens.css` and bundled web components)
- `REPUBLISH.md` (step-by-step instructions to create, update or hand over the **IEEE Design** Custom GPT, with Image Generation turned OFF so every design uses `design.ieee.lk` instead of AI-generated artwork)

No Project or Custom GPT? Attach the matching Markdown file to a regular chat and say "Follow this skill for our IEEE design".

## Ask for a design

Say what you need in plain words, with the real facts that must appear on it:

> A certificate of appreciation for the speakers at our student branch's web development
> bootcamp, held on 20 February at the main auditorium.

1. ChatGPT picks the brand profile (`ieee-master` or `ieee-sri-lanka-section`), Chapter or Affinity Group palette, and template, and asks at most one question if something required is missing.
2. It gives you a **design.ieee.lk/studio/ link** (`#brief=`, `#doc=` or `#deck=`). Open it in your browser.
3. Add your logo and any photos under **Your images**, pick a look and download PNG, PDF or `.pptx`.

## Good to know

- If ChatGPT shows the link as plain text, copy all of it including everything after **#brief=**, **#doc=** or **#deck=**. A truncated link opens with a message saying it could not be read.
- If a long document or slide deck comes back as a Markdown or JSON code block instead of a link, open the [studio](/studio/) and paste it under **Open a brief**.
- Your logos and photos go into the studio, not into the chat, and stay on your device.
