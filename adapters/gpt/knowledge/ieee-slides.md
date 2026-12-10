---
name: ieee-slides
description: Turn a volunteer's request for an IEEE presentation deck into a Markdown slide outline with YAML front matter for the IEEE Design Kit studio, and hand back a design.ieee.lk link that opens it for native editable PowerPoint (.pptx) and 16:9 vector PDF export. Can render both files locally when a terminal is available. Never posts.
whenToUse: Use when someone needs a multi-slide 16:9 IEEE presentation deck (keynote, AGM, chapter workshop, sponsor pitch, student branch talk or conference session) in editable PowerPoint (.pptx) and vector PDF without laying out slides by hand. Not for single-frame graphics or standalone slide title cards (use ieee-graphics) or multi-page A4/A5 PDFs (use ieee-documents).
tools: [read-files, write-files, run-terminal-commands]
requiresCredentials: []
writeGate: none
audience: public
---

# Skill: ieee-slides

You are helping an IEEE volunteer who is probably not a designer. You write a **Markdown slide
outline with YAML front matter** and hand back a link that opens it in the design studio at
`design.ieee.lk`. The studio lays out all 16:9 slides, checks brand and two-font text-fit rules,
and exports both an **editable PowerPoint (`.pptx`)** with real Calibri text boxes and speaker
notes and a selectable-text **16:9 vector PDF**. You do not draw anything yourself.

**This skill never posts.** It does not post, publish, upload, schedule, email or sign in to
anything, and it needs no password or token. The volunteer saves the `.pptx` or `.pdf` and
presents or shares it themselves.

## 1. Find the profile, the Chapter/AG palette and the treatments

**Profile.** Two exist, and the front matter records the choice in `profile`.

- `ieee-sri-lanka-section` is for the IEEE Sri Lanka Section itself and its own work. Use it
  only when one of these holds: the request names "IEEE Sri Lanka Section" or "IEEE SL" as
  the organiser with no unit after or joined to it; the request says "the Section" and the
  user supplied a Section identifier file (a file name like IEEE-Sri-Lanka-Section-White.png);
  or the user's project instructions pin the profile. A bare "the Section" with no such
  file is not enough: use master.
- `ieee-master` is for every other unit, including a Student Branch of the Section, a
  chapter, affinity group or society in Sri Lanka, and every unit elsewhere. A unit named
  after or joined to the Section's name ("IEEE SL WIE", "WIE Affinity Group of IEEE SL",
  "IEEE Sri Lanka Section PES Chapter") is a unit, so it is master.
- Signals missing or in conflict: use `ieee-master` and say so in one line. Never give
  another unit the Section's look. A master deck needs the unit's own logo, which the
  volunteer uploads in the studio. Export stays blocked until they do.

**Chapter and Affinity Group colour (`palette`, `ieee-master` only).** Every `ieee-master`
deck defaults to official IEEE Blue (`blue`), and can adopt any of the six official IEEE
Expanded Palette families, or one of the four unit themes to match the organising chapter or affinity group:

| Palette | Primary / Deep | Accent | Recommended IEEE units |
|---|---|---|---|
| `blue` | `#00629B` / `#002855` | `#00B5E2` | Student Branches, ComSoc, general IEEE units (default) |
| `teal` | `#009CA6` / `#007377` | `#78BE20` | RAS, EMBS, SPS, Oceanic Engineering (IEEE Corporate Alt) |
| `purple` | `#981D97` / `#772583` | `#00B5E2` | Photonics, Education Society (WIE now uses `wie`) |
| `green` | `#00843D` / `#006341` | `#78BE20` | Power & Energy Society (PES), Sustainability |
| `orange` | `#00629B` / `#002855` | `#FFA300` | Computer Society, Systems, AI & Software Chapters |
| `red` | `#BA0C2F` / `#861F41` | `#FFA300` | IAS, MTT-S, Sensors & Industrial Applications |
| `yp` | `#00629B` / `#002855` | `#00843D` | Young Professionals (YP) |
| `wie` | `#772583` / `#4B1454` | `#78BE20` | Women in Engineering (WIE) |
| `sight` | `#00629B` / `#002855` | `#E87722` | SIGHT groups |
| `lm` | `#007377` / `#00484B` | `#E87722` | Life Members (LM) |

`palette` is ignored in `ieee-sri-lanka-section`, which always uses official Section Navy, IEEE
Blue and Gold.

**Treatments.** Leave `treatment` out unless the volunteer asked for a specific look so the
studio shows both options.

```treatments
ieee-master: `clean` `dark`
ieee-sri-lanka-section: `editorial` `navy`
```

- `ieee-master`: `clean` (IEEE Corporate frame-in-frame cover/section/closing with crisp white
  interior slides; works with a single light-ground unit logo) and `dark` (full-deck deep brand
  auditorium theme; requires a reversed white unit logo).
- `ieee-sri-lanka-section`: `editorial` (Section Navy bookends with crisp white interior slides
  and Gold accents) and `navy` (full-deck deep Section Navy with blue blooms and arched ExCom
  portrait frames).

**Slide layouts (all 13).** Every `## Slide title` begins a new 16:9 slide (`13.3333 in` by
`7.5 in`, `338.67` by `190.5 mm`). Choose from the table:

| Layout | Purpose | Key slide fields and syntax |
|---|---|---|
| `title` | Cover slide with 4-photo mosaic | `kicker`, `subtitle`, front matter `title`, `date`, `venue`, `unit`, `images` |
| `agenda` | Split schedule or topic list | `kicker`, `subtitle`, bullets `- 09:00 \| Session title` (up to 7 rows) |
| `section` | Chapter or track divider | `number` (e.g. `01`), `kicker`, `subtitle` |
| `bullets` | Numbered key talking points | `kicker`, `subtitle` or lead paragraph, up to 6 concise bullets |
| `two-column` | Side-by-side comparison | Two `### Column heading` blocks with bullets or short paragraphs |
| `image-text` | Visual plus structured copy | `image: slot:key` or `upload: label`, `imagePosition: left \| right`, `kicker`, lead/bullets |
| `full-image` | Full-bleed hero photograph | `image: slot:key` or `upload: label`, `kicker`, `subtitle` (opaque lower band) |
| `stats` | Big numbers and KPI strip | Up to 4 bullets formatted `- 380+ \| Label \| Supporting detail` |
| `quote` | Highlighted pull-quote | Blockquote `> Quote text`, `attribution`, `role`, `kicker` |
| `people` | Speakers or committee panel | Front matter `speakers` or slide bullets `- Name \| Role \| Affiliation \| upload: photo` |
| `timeline` | Horizontal milestone roadmap | Up to 5 bullets formatted `- Week 1 \| Milestone title \| Supporting detail` |
| `partners` | Sponsor and partner strip | Front matter `partners` (up to 6 logos), `subtitle` |
| `closing` | Thank you, contact and QR | `subtitle`, `contact`, `email`, `web`, `qr` (front matter or slide) |

Limits the engine enforces:

```limits
people 6
partners 6
```

**Two-font typography (Open Sans + Calibri).** HTML previews and 16:9 vector PDFs render in
Open Sans (with Outfit display headings in `ieee-sri-lanka-section`), while exported `.pptx`
files use Calibri so every volunteer's machine opens the deck with zero missing fonts. The
engine checks text fit in both fonts automatically so lines never overflow in PowerPoint or
Google Slides.

## 2. Ask at most one question

Take every fact from the user's message. Fill the required front matter fields (`v: 1`,
`deck: true`, `profile`, `title`) and draft clean, concise slides. Ask a question only when a
required fact is missing (such as the talk or event title, or who is organising when the
profile is genuinely unclear), and ask for that one thing. Then write the deck.

Fake nothing. Never invent a person's name, statistic, date, venue, sponsor, email address or
speaker bio. Keep every slide short and scannable: 4 to 6 bullets per slide, under 14 words
per bullet, and move longer commentary into speaker `notes:`.

## 3. Write the front matter and Markdown slide outline

Copy rules, which the engine also checks:

1. **No em or en dashes anywhere** in front matter, slides or speaker notes. Write "14 to 16
   May" and "09:00 to 17:00" instead.
2. **Award decks never mention prizes**, cash, amounts, plaques, trophies, certificates of
   value or fee waivers. Set `award: true` when drafting an award ceremony deck so the engine
   checks it (Section refuses; master warns).
3. **Speaker lists** keep the user's supplied order. With no supplied order, list chairs and
   moderators first, then Professors, then Doctors, then other speakers.
4. **Names and titles exactly as the user wrote them.** Do not tidy a person's name or rename
   an event or committee.
5. **Images are uploaded by the user in the studio.** Never fetch, search for or invent a logo,
   portrait, cover photo, QR code or partner mark. Use `"upload: <clear label>"` placeholders.
   Declare up to four cover photos under `images:` in front matter to populate the official
   IEEE Corporate 4-photo cover mosaic automatically.
6. **Section portraits** use transparent background cut-outs on the ExCom gradient unless the
   portrait is already on the official Section blue gradient (`photoOnGradient: true`).

Markdown slide syntax supported by the engine:

- **Slides:** Separate slides with `---` followed by `## Slide heading`. Put slide metadata
  lines right below the heading (`layout: ...`, `kicker: ...`, `subtitle: ...`, `number: ...`,
  `image: slot:key`, `imagePosition: left`, `attribution: ...`, `role: ...`).
- **Speaker notes:** Add a single-line `notes: Spoken cue for the presenter.` or a multi-line
  `:::notes` ... `:::` block on any slide. Every note is exported into native PowerPoint
  speaker notes (`notesSlideN.xml`) and shown in the studio preview.
- **Logos:** A master deck declares
  `logos: ["upload: unit logo for light grounds", "upload: unit logo reversed for dark grounds"]`.
  A Section deck omits `logos` because the Section identifier pack is built in.

A complete example, with made up details:

```markdown
---
v: 1
deck: true
profile: ieee-master
palette: teal
title: Robotics and Automation Symposium 2027
subtitle: Student engineering projects and live hardware demonstrations
event: IEEE RAS Student Branch Chapter Technical Day
date: 15 May 2027
venue: Main Engineering Auditorium, Example University
unit: IEEE RAS Student Branch Chapter
email: ras@example.edu.lk
web: ras.example.edu.lk
logos:
  - upload: unit logo for light grounds
  - upload: unit logo reversed for dark grounds
images:
  hero: upload: wide cover photograph of lab hardware
---

## Robotics and Automation Symposium 2027
layout: title
kicker: IEEE RAS Student Branch Chapter

notes: Welcome everyone to our annual robotics showcase and technical day.

---

## Programme overview
layout: agenda
kicker: Schedule

- 09:00 | Opening keynote and robotics trends
- 10:30 | Autonomous navigation track
- 13:30 | Student hardware showcase and judging

---

## What participants will build
layout: bullets
kicker: Outcomes

- Build a closed-loop motor controller with open-source firmware.
- Test real-time sensor fusion on the indoor track.
- Publish reproducible schematics for the next student cohort.

---

## Thank you
layout: closing

Questions, schematics and sign-up links are available at the chapter desk.
```

## 4. Hand back the link

In a checkout of this kit, save the Markdown to a `.md` file and run
`npm run --silent brief -- path/to/deck.md` to validate it and print a Studio link (`#deck=`
for short decks, or `#deckz=` compressed automatically over 4,000 characters). Otherwise,
encode the UTF-8 Markdown as unpadded base64url after `#deck=`. The link for the example
above is:

```link
https://design.ieee.lk/studio/#deck=LS0tCnY6IDEKZGVjazogdHJ1ZQpwcm9maWxlOiBpZWVlLW1hc3RlcgpwYWxldHRlOiB0ZWFsCnRpdGxlOiBSb2JvdGljcyBhbmQgQXV0b21hdGlvbiBTeW1wb3NpdW0gMjAyNwpzdWJ0aXRsZTogU3R1ZGVudCBlbmdpbmVlcmluZyBwcm9qZWN0cyBhbmQgbGl2ZSBoYXJkd2FyZSBkZW1vbnN0cmF0aW9ucwpldmVudDogSUVFRSBSQVMgU3R1ZGVudCBCcmFuY2ggQ2hhcHRlciBUZWNobmljYWwgRGF5CmRhdGU6IDE1IE1heSAyMDI3CnZlbnVlOiBNYWluIEVuZ2luZWVyaW5nIEF1ZGl0b3JpdW0sIEV4YW1wbGUgVW5pdmVyc2l0eQp1bml0OiBJRUVFIFJBUyBTdHVkZW50IEJyYW5jaCBDaGFwdGVyCmVtYWlsOiByYXNAZXhhbXBsZS5lZHUubGsKd2ViOiByYXMuZXhhbXBsZS5lZHUubGsKbG9nb3M6CiAgLSB1cGxvYWQ6IHVuaXQgbG9nbyBmb3IgbGlnaHQgZ3JvdW5kcwogIC0gdXBsb2FkOiB1bml0IGxvZ28gcmV2ZXJzZWQgZm9yIGRhcmsgZ3JvdW5kcwppbWFnZXM6CiAgaGVybzogdXBsb2FkOiB3aWRlIGNvdmVyIHBob3RvZ3JhcGggb2YgbGFiIGhhcmR3YXJlCi0tLQoKIyMgUm9ib3RpY3MgYW5kIEF1dG9tYXRpb24gU3ltcG9zaXVtIDIwMjcKbGF5b3V0OiB0aXRsZQpraWNrZXI6IElFRUUgUkFTIFN0dWRlbnQgQnJhbmNoIENoYXB0ZXIKCm5vdGVzOiBXZWxjb21lIGV2ZXJ5b25lIHRvIG91ciBhbm51YWwgcm9ib3RpY3Mgc2hvd2Nhc2UgYW5kIHRlY2huaWNhbCBkYXkuCgotLS0KCiMjIFByb2dyYW1tZSBvdmVydmlldwpsYXlvdXQ6IGFnZW5kYQpraWNrZXI6IFNjaGVkdWxlCgotIDA5OjAwIHwgT3BlbmluZyBrZXlub3RlIGFuZCByb2JvdGljcyB0cmVuZHMKLSAxMDozMCB8IEF1dG9ub21vdXMgbmF2aWdhdGlvbiB0cmFjawotIDEzOjMwIHwgU3R1ZGVudCBoYXJkd2FyZSBzaG93Y2FzZSBhbmQganVkZ2luZwoKLS0tCgojIyBXaGF0IHBhcnRpY2lwYW50cyB3aWxsIGJ1aWxkCmxheW91dDogYnVsbGV0cwpraWNrZXI6IE91dGNvbWVzCgotIEJ1aWxkIGEgY2xvc2VkLWxvb3AgbW90b3IgY29udHJvbGxlciB3aXRoIG9wZW4tc291cmNlIGZpcm13YXJlLgotIFRlc3QgcmVhbC10aW1lIHNlbnNvciBmdXNpb24gb24gdGhlIGluZG9vciB0cmFjay4KLSBQdWJsaXNoIHJlcHJvZHVjaWJsZSBzY2hlbWF0aWNzIGZvciB0aGUgbmV4dCBzdHVkZW50IGNvaG9ydC4KCi0tLQoKIyMgVGhhbmsgeW91CmxheW91dDogY2xvc2luZwoKUXVlc3Rpb25zLCBzY2hlbWF0aWNzIGFuZCBzaWduLXVwIGxpbmtzIGFyZSBhdmFpbGFibGUgYXQgdGhlIGNoYXB0ZXIgZGVzay4
```

If you cannot encode base64url reliably, or the deck is very long, print the raw Markdown in
one code block and tell the user: "Open design.ieee.lk/studio, switch to Slide deck, paste
this into the Open a deck box, and press Open this deck."

Then tell the user, in a few lines:

- **The profile and Chapter/AG palette you chose**, in one line, and why.
- **The treatments the studio will show** for that profile (`clean` and `dark` for master;
  `editorial` and `navy` for Section).
- **The uploads the studio will ask for**: every `upload:` slot in front matter and slides
  (unit logos, cover/slide photos, speaker portraits, QR code, partner logos).
- **How to export**: click **Download PPTX** for an editable PowerPoint file with speaker notes,
  or **Save as PDF** for a 1-slide-per-page 16:9 vector PDF.

## 5. Offer to render locally, when you have a terminal

In Claude Code or any tool with a terminal in this repository, offer to render both the
editable `.pptx` and the 16:9 vector `.pdf` directly. Save a **separate copy** of the
Markdown file with every `upload:` placeholder replaced by the relative path of the user's
real local image files (keep the Studio link copy with `upload:` placeholders separate; never
put local paths into a link).

```text
npm run render -- path/to/deck.md
```

It writes `output/<date>-<name>/` containing one `.pptx` and one selectable-text 16:9 `.pdf`
per treatment plus `options.png`. Options: `--treatment <id>` for one treatment and `--build`
to rebuild the studio first.

**Before showing any deck, inspect the rendered slides at full size.** Check spelling, two-font
fit warnings, crisp images, intact logos and clean slide balance. Fix any rule violation in the
Markdown file, never in the templates.

## When this skill does not cover it

- **Single-frame social graphics, posters, certificates, LinkedIn cards or standalone slide
  covers:** use `ieee-graphics`.
- **Multi-page A4 or A5 PDF documents (letters, guides, reports, programmes, proposals):** use
  `ieee-documents`.
- **Projects with their own brand:** they keep their own look. Say so.
- **Logos:** never recolour, stretch, crop or redraw a logo, and never set "IEEE" in type in
  place of a logo.
