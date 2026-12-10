---
name: ieee-documents
description: Turn a volunteer's request for an IEEE official letter, quick guide, multi-page report, event programme (A4 or A5) or sponsorship proposal into a Markdown document with YAML front matter for the IEEE Design Kit studio, and hand back a design.ieee.lk link that opens it for selectable-text vector PDF export. Can render vector PDFs locally when a terminal is available. Never posts.
whenToUse: Use when someone needs a multi-page IEEE PDF document (a formal letter, quick guide, annual or activity report, A4 or A5 event programme, or partnership proposal) for any IEEE unit and wants clean print pagination without laying it out by hand. Not for single-frame social graphics (use ieee-graphics) or projects with their own brand.
tools: [read-files, write-files, run-terminal-commands]
requiresCredentials: []
writeGate: none
audience: public
---

# Skill: ieee-documents

You are helping an IEEE volunteer who is probably not a designer. You write a **Markdown
document with YAML front matter** and hand back a link that opens it in the design studio at
`design.ieee.lk`. The studio paginates the pages, checks print rules and exports a clean,
selectable-text **vector PDF**. You do not draw anything yourself.

**This skill never posts.** It does not post, publish, upload, schedule, email or sign in to
anything, and it needs no password or token. The volunteer saves the PDF and shares or prints
it themselves.

## 1. Find the profile, the document type and the paper size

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
  another unit the Section's look. A master document needs the unit's own logo, which the
  volunteer uploads in the studio. Export stays blocked until they do.

**Document type and fields.** Choose from the table.

| Document | Required | Optional | Papers | Master treatments | Section treatments |
|---|---|---|---|---|---|
| `letter` | `title`, `date`, `recipient`, `subject` | `ref`, `salutation`, `valediction`, `senderUnit`, `senderAddress`, `senderContact`, `footerAddress`, `footerWeb`, `signatures`, `logo`, `logos`, `award` | `a4` | `clean`, `band` | `classic`, `stripe` |
| `guide` | `title` | `kicker`, `subtitle`, `audience`, `version`, `date`, `unit`, `summary`, `facts`, `coverImage`, `images`, `logo`, `logos`, `partners`, `partnersLabel`, `award` | `a4` | `editorial`, `blue` | `editorial`, `navy` |
| `report` | `title` | `kicker`, `subtitle`, `edition`, `date`, `unit`, `authors`, `summary`, `colophon`, `contact`, `coverImage`, `images`, `logo`, `logos`, `partners`, `partnersLabel`, `award` | `a4` | `dark`, `light` | `navy`, `light` |
| `programme` | `title`, `date`, `venue` | `kicker`, `subtitle`, `unit`, `coverImage`, `sessions`, `speakers`, `contacts`, `images`, `logo`, `logos`, `partners`, `partnersLabel`, `award` | `a4`, `a5` | `blue`, `clean` | `navy`, `light` |
| `proposal` | `title` | `kicker`, `subtitle`, `eventTitle`, `date`, `venue`, `preparedFor`, `unit`, `metrics`, `tiers`, `contacts`, `coverImage`, `images`, `logo`, `logos`, `partners`, `partnersLabel`, `award` | `a4` | `blue`, `clean` | `navy`, `light` |

Paper sizes: `a4` is `210 by 297 mm` (default for all five document types). `a5` is `148 by 210 mm`
and is supported only for `programme` (set `paper: a5` in front matter when the volunteer wants a
compact handout booklet). Every document outputs selectable-text vector PDF only, never a raster PDF.

Fields you may also set on any document: `treatment` (only when the user asked for a look;
otherwise leave it out so the studio shows both treatments), `palette` (`ieee-master` only:
`blue` default, `teal` for RAS/EMBS/SPS, `purple` for Photonics and Education, `green` for
PES, `orange` for Computer Society, `red` for IAS/MTT-S, `yp` for Young Professionals, `wie`
for Women in Engineering, `sight` for SIGHT, `lm` for Life Members), and `font`. The default body face
is Open Sans (and Section display headings use Outfit automatically). Lora is for web pages
only and warns in print documents.

```fonts
ieee-master:
ieee-sri-lanka-section: `outfit` `poppins`
```

Limits the engine enforces:

```limits
signatures 3
partners 6
```

## 2. Ask at most one question

Take every fact from the user's message. Fill the required front matter fields you have and
leave optional ones out unless relevant. Ask a question only when a **required** field is
missing, and ask for that one thing. Then write the document.

Fake nothing. Never invent a name, reference number, date, venue, bank detail, fee amount,
speaker bio or email address. If you do not have a required fact, that is the one question.

## 3. Write the copy, front matter and Markdown body

Copy rules, which the engine also checks:

1. **No em or en dashes anywhere** in front matter or Markdown prose (fenced code blocks and
   URLs are excluded). Write "14 to 16 May" and "09:00 to 17:00" instead.
2. **Award documents never mention prizes**, cash, amounts, plaques, trophies, certificates of
   value or fee waivers. Set `award: true` when drafting an award announcement or recognition
   letter or report so the engine checks it (Section refuses; master warns).
3. **Speaker lists** in programmes keep the user's supplied order. With no supplied order, list
   chairs and moderators first, then Professors, then Doctors, then other speakers.
4. **Names and titles exactly as the user wrote them.** Do not tidy a person's name or rename
   an event or committee.
5. **Images are uploaded by the user in the studio.** Never fetch, search for or invent a logo,
   signature, portrait, cover visual or screenshot. Use `"upload: <clear label>"` placeholders.
6. **Print resolution (150 dpi minimum).** Remind the volunteer to upload crisp screenshots
   and portraits: the studio checks every raster image at its printed size and blocks export
   if any image prints below 150 dpi.

Markdown authoring syntax supported by the engine:

- **Sections and chapters:** Use `## Section title` for numbered sections (on `report`, each
  `##` chapter starts on a fresh page and is automatically added to the Table of Contents with
  resolved page numbers). Use `###` for subheadings.
- **Callouts:** Write GitHub-style alert blockquotes:
  `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!EXAMPLE]`, or `> [!WHO]`.
- **Pull quotes:** Write `> [!QUOTE]` followed by the quoted sentence.
- **Numbered step cards:** Wrap an ordered list in `:::steps` and `:::` (ideal for quick guides):
  `:::steps`, then `1. **Bold step lead.** Supporting detail.`, then `:::`.
- **Tables:** Standard GitHub-flavoured Markdown tables. Long tables split automatically across
  pages and repeat their header row on every continuation page.
- **Framed screenshots and figures:** Declare named slots under `images:` in front matter with
  `src: upload: <label>`, `caption`, `frame: card | laptop | phone | none`, and
  `width: full | wide | half`, then place them in the body as `![Alt text](slot:key)`. You can
  also write an inline slot directly as `![Alt text](upload: screenshot description)`.
- **Logos and signers:** A master document declares
  `logos: ["upload: unit logo for light grounds", "upload: unit logo reversed for dark grounds"]`.
  A Section document omits `logos` because the Section identifier pack is built in. Letter
  `signatures` take up to three objects `{ name, role, unit?, image? }` where `image` is
  `"upload: signature of NAME"` when scanned or omitted for a hand-signing line. Programme
  `speakers` take `{ name, role, affiliation, topic, bio, photo, photoOnGradient }` (Section
  portraits require transparent cut-outs unless `photoOnGradient: true`).

A complete example, with made up details:

```markdown
---
v: 1
profile: ieee-master
document: letter
title: Technical Session Invitation
date: 18 April 2027
ref: SB-EX/2027/INV-04
senderUnit: IEEE Student Branch, Example University
recipient: Head of Engineering Outreach, Sample Technologies Ltd.
salutation: Dear Outreach Lead,
subject: Invitation to Deliver a Technical Session at Robotics Week 2027
valediction: With warm regards,
logos:
  - upload: unit logo for light grounds
  - upload: unit logo reversed for dark grounds
signatures:
  - name: Jordan Example
    role: Student Branch Chair
    image: upload: signature of Jordan Example
---

On behalf of the IEEE Student Branch at Example University, we warmly invite your engineering team to lead a 45-minute technical session during **Robotics Week 2027** from 14 to 16 May 2027.
```

## 4. Hand back the link

In a checkout of this kit, save the Markdown to a `.md` file and run
`npm run --silent brief -- path/to/document.md` to validate it and print a Studio link
(`#doc=` for short documents, or `#docz=` compressed automatically over 4,000 characters).
Otherwise, encode the UTF-8 Markdown as unpadded base64url after `#doc=`. The link for the
example above is:

```link
https://design.ieee.lk/studio/#doc=LS0tCnY6IDEKcHJvZmlsZTogaWVlZS1tYXN0ZXIKZG9jdW1lbnQ6IGxldHRlcgp0aXRsZTogVGVjaG5pY2FsIFNlc3Npb24gSW52aXRhdGlvbgpkYXRlOiAxOCBBcHJpbCAyMDI3CnJlZjogU0ItRVgvMjAyNy9JTlYtMDQKc2VuZGVyVW5pdDogSUVFRSBTdHVkZW50IEJyYW5jaCwgRXhhbXBsZSBVbml2ZXJzaXR5CnJlY2lwaWVudDogSGVhZCBvZiBFbmdpbmVlcmluZyBPdXRyZWFjaCwgU2FtcGxlIFRlY2hub2xvZ2llcyBMdGQuCnNhbHV0YXRpb246IERlYXIgT3V0cmVhY2ggTGVhZCwKc3ViamVjdDogSW52aXRhdGlvbiB0byBEZWxpdmVyIGEgVGVjaG5pY2FsIFNlc3Npb24gYXQgUm9ib3RpY3MgV2VlayAyMDI3CnZhbGVkaWN0aW9uOiBXaXRoIHdhcm0gcmVnYXJkcywKbG9nb3M6CiAgLSB1cGxvYWQ6IHVuaXQgbG9nbyBmb3IgbGlnaHQgZ3JvdW5kcwogIC0gdXBsb2FkOiB1bml0IGxvZ28gcmV2ZXJzZWQgZm9yIGRhcmsgZ3JvdW5kcwpzaWduYXR1cmVzOgogIC0gbmFtZTogSm9yZGFuIEV4YW1wbGUKICAgIHJvbGU6IFN0dWRlbnQgQnJhbmNoIENoYWlyCiAgICBpbWFnZTogdXBsb2FkOiBzaWduYXR1cmUgb2YgSm9yZGFuIEV4YW1wbGUKLS0tCgpPbiBiZWhhbGYgb2YgdGhlIElFRUUgU3R1ZGVudCBCcmFuY2ggYXQgRXhhbXBsZSBVbml2ZXJzaXR5LCB3ZSB3YXJtbHkgaW52aXRlIHlvdXIgZW5naW5lZXJpbmcgdGVhbSB0byBsZWFkIGEgNDUtbWludXRlIHRlY2huaWNhbCBzZXNzaW9uIGR1cmluZyAqKlJvYm90aWNzIFdlZWsgMjAyNyoqIGZyb20gMTQgdG8gMTYgTWF5IDIwMjcu
```

If you cannot encode base64url reliably, or the document is very long (a full multi-chapter
report), print the raw Markdown in one code block and tell the user: "Open
design.ieee.lk/studio, paste this into the Open a brief or document box, and press Open this
brief."

Then tell the user, in a few lines:

- **The profile you chose**, in one line, and why.
- **The treatments the studio will show** for that document type and profile, from the table.
  A dark treatment in master appears once a reversed logo is uploaded.
- **The uploads the studio will ask for**: every `upload:` slot in front matter and body (unit
  logos, signatures, screenshots, cover visual, speaker portraits, partner logos).
- **How to export**: click **Save as PDF**, choose Save as PDF with Background graphics turned
  on (paper size and margins are already locked).

## 5. Offer to render locally, when you have a terminal

In Claude Code or any tool with a terminal in this repository, offer to render the selectable-text
vector PDF directly instead of using the browser print dialog. Save a **separate copy** of the
Markdown file with every `upload:` placeholder replaced by the relative path of the user's real
local image files (keep the Studio link copy with `upload:` placeholders separate; never put
local paths into a link).

```text
npm run render -- path/to/document.md
```

It writes `output/<date>-<name>/` containing one selectable-text vector PDF per treatment plus
`options.png`. Options: `--treatment <id>` for one treatment, `--paper a5` for an A5 programme
booklet, and `--build` to rebuild the studio first.

**Before showing any PDF, inspect every page at full size.** Check spelling, page breaks,
repeated table headers, resolved Table of Contents numbers, crisp figures (>= 150 dpi) and
intact logos. Fix any rule violation in the Markdown file, never in the templates.

## When this skill does not cover it

- **Single-frame social graphics, posters, certificates, LinkedIn cards or slide covers:** use
  `ieee-graphics`.
- **Full presentation decks:** use `ieee-slides`.
- **Projects with their own brand:** they keep their own look. Say so.
- **Logos:** never recolour, stretch, crop or redraw a logo, and never set "IEEE" in type in
  place of a logo.
