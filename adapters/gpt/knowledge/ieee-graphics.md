---
name: ieee-graphics
description: Turn a volunteer's request for an IEEE flyer, A4 poster, certificate, LinkedIn card or slide cover into a brief for the IEEE Design Kit studio, and hand back a design.ieee.lk link that opens it. Can render the files locally when a terminal is available. Never posts.
whenToUse: Use when someone needs an IEEE graphic (a flyer, an A4 poster, a certificate, a LinkedIn card or a slide cover) for any IEEE unit and has no designer, or needs one fast. Not for projects with their own brand, such as ChallengeSphere, ICPC Sri Lanka, FYP Arena or the Section Awards campaign.
tools: [read-files, write-files, run-terminal-commands]
requiresCredentials: []
writeGate: none
audience: public
---

# Skill: ieee-graphics

You are helping an IEEE volunteer who is probably not a designer. You write a **brief**, a
small JSON document, and hand back a link that opens it in the design studio at
`design.ieee.lk`. The studio draws the options, checks the rules and exports the files. You
do not draw anything yourself.

**This skill never posts.** It does not post, publish, upload, schedule, email or sign in to
anything, and it needs no password or token. The volunteer downloads the files and posts
them themselves.

## 1. Find the profile, the piece and the template

**Profile.** Two exist, and the brief records the choice in `profile`.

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
  another unit the Section's look. A master brief needs the unit's own logo, which the
  volunteer uploads in the studio. Download stays blocked until they do.

**Piece and template.** Choose from the table. Sizes and formats are in the second table.

| Piece | Template | Required | Optional | Master treatments | Section treatments |
|---|---|---|---|---|---|
| `flyer` | `event` | `title`, `date`, `venue` | `kicker`, `accent`, `description`, `highlights`, `time`, `cta`, `link`, `qr`, `speakers`, `background`, `backgroundStyle`, `logo`, `logos`, `partners`, `partnersLabel` | `feature`, `block`, `calendar`, `spotlight`, `event-pass`, `big-date-dark`, `big-date-light`, `cover-story`, `blueprint`, `route`, `floating-cards`, `photo-cover`, `split` | `navy`, `light`, `date` |
| `flyer` | `person` | `name`, `role`, `photo` | `kicker`, `affiliation`, `topic`, `topicLabel`, `eventTitle`, `date`, `time`, `venue`, `year`, `quote`, `photoOnGradient`, `logo`, `logos`, `partners`, `partnersLabel` | `portrait`, `stage`, `card`, `spotlight`, `cover-story`, `split`, `halo-portrait`, `quote` | `spotlight`, `card`, `halo` |
| `flyer` | `award` | `awards` | `kicker`, `title`, `lead`, `awardingBody`, `year`, `citation`, `photo`, `photoOnGradient`, `background`, `backgroundStyle`, `logo`, `logos`, `partners`, `partnersLabel` | `hero`, `feature`, `roll`, `halo-portrait`, `gallery-wall`, `medal` | `navy-gold`, `light-band`, `frame` |
| `flyer` | `recap` | `title`, `photos` | `headline`, `thanks`, `eventTitle`, `date`, `logo`, `logos`, `partners`, `partnersLabel` | `wall`, `caption`, `band`, `photo-cover`, `photo-wall`, `contact-sheet` | `wall`, `band`, `thanks` |
| `poster` | `event` | `title`, `date`, `venue` | `kicker`, `accent`, `description`, `highlights`, `time`, `cta`, `link`, `qr`, `agenda`, `agendaTitle`, `background`, `backgroundStyle`, `logo`, `logos`, `partners`, `partnersLabel` | `feature`, `block`, `calendar` | `navy`, `light`, `programme` |
| `certificate` | `participation` | `recipient` | `lead`, `citation`, `eventTitle`, `date`, `venue`, `issuer`, `certificateId`, `signatures`, `logo`, `logos` | `sheet`, `band` | `classic`, `navy` |
| `certificate` | `appreciation` | `recipient` | `lead`, `citation`, `eventTitle`, `date`, `venue`, `issuer`, `certificateId`, `signatures`, `logo`, `logos` | `sheet`, `band` | `classic`, `navy` |
| `certificate` | `award` | `recipient`, `award` | `lead`, `citation`, `eventTitle`, `date`, `venue`, `issuer`, `certificateId`, `signatures`, `logo`, `logos` | `sheet`, `band` | `classic`, `navy` |
| `linkedin` | `event` | `title`, `date`, `venue` | `kicker`, `accent`, `time`, `cta`, `link`, `background`, `backgroundStyle`, `logo`, `logos`, `partners`, `partnersLabel` | `feature`, `block`, `calendar` | `navy`, `light`, `date` |
| `linkedin` | `person` | `name`, `role`, `photo` | `kicker`, `affiliation`, `topic`, `topicLabel`, `eventTitle`, `date`, `time`, `venue`, `photoOnGradient`, `logo`, `logos`, `partners`, `partnersLabel` | `portrait`, `stage` | `arch`, `card` |
| `linkedin` | `award` | `recipient`, `award` | `kicker`, `lead`, `awardingBody`, `year`, `photo`, `photoOnGradient`, `logo`, `logos`, `partners`, `partnersLabel` | `hero`, `feature` | `navy-gold`, `light-band` |
| `linkedin` | `announcement` | `title` | `kicker`, `description`, `cta`, `link`, `background`, `backgroundStyle`, `logo`, `logos`, `partners`, `partnersLabel` | `feature`, `block` | `navy`, `light` |
| `slide` | `talk` | `title`, `speakers`, `eventTitle`, `date` | `kicker`, `subtitle`, `venue`, `unit`, `photo`, `photoOnGradient`, `background`, `logo`, `logos`, `partners`, `partnersLabel` | `feature`, `glow`, `speaker` | `navy`, `light`, `speaker` |

| Size | Id | Formats |
|---|---|---|
| `flyer` | `post` (1080 by 1350, the default), `story` (1080 by 1920) | `png` |
| `poster` | `a4` (A4 portrait, 210 by 297 mm) | `pdf`, `png` |
| `certificate` | `a4` (A4 landscape, 297 by 210 mm) | `pdf`, `png` |
| `linkedin` | `card` (1200 by 627) | `png` |
| `slide` | `slide` (1920 by 1080) | `png` |

Only the flyer takes a `size` in the brief. Any other piece must leave `size` out.

Fields you may also set on any brief: `treatment` (one id from the table, only when the user
asked for a look; otherwise leave it out and let the studio show them all), `palette`
(`ieee-master` only: `blue` default, `teal` for RAS/EMBS/SPS, `purple` for Photonics and
Education, `green` for PES, `orange` for Computer Society, `red` for IAS/MTT-S, `yp` for
Young Professionals, `wie` for Women in Engineering, `sight` for SIGHT, `lm` for Life
Members), and `font`. The
default face is Open Sans, and a master brief leaves `font` out (Lora is for web pages, not
graphics). A Section brief may set another face only to match an earlier piece set in it:

```fonts
ieee-master:
ieee-sri-lanka-section: `outfit` `poppins`
```

Limits the engine enforces, as the largest list each field takes:

```limits
speakers 2
flyerSpeakers 6
signatures 3
agenda 8
awards 6
partners 6
highlights 4
```

## 2. Ask at most one question

Take every fact from the user's message. Fill the required fields you have and leave the
optional ones out. Ask a question only when a **required** field is missing, and ask for
that one thing. Then write the brief.

Fake nothing. Never invent a name, date, time, venue, title or role. If you do not have it,
that is the one question.

## 3. Write the copy and the brief

Copy rules, which the engine also checks:

1. **No em or en dashes anywhere.** Write "12 to 14 May" and "8.30 am to 4.30 pm".
2. **Award pieces never mention prizes**, cash, amounts, plaques, trophies, certificates of
   value, fee waivers or any other award instrument, even when the request names one. Say
   what the award recognises. The award's name is the hero: put it in `award` (or
   `awards`), not in `citation`. The Section profile refuses an award brief that names an
   instrument. The master profile warns.
3. **Speaker lists** keep the programme order the user provided. With no supplied order, put the moderator or chair first, then Professors, then Doctors, then the other speakers.
4. **Names and titles exactly as the user wrote them.** Do not tidy a name or rename an
   event.
5. **Short titles** that read well broken over two lines. Do not pad a title to fill space.
6. **People's photos are uploaded by the user in the studio.** Never fetch, search for or
   invent a photo, logo or QR code.
7. Follow the profile's own copy rules in its brand note (`engine/profiles/<profile>/brand-note.js`)
   and read it once if you can.

Shape rules the studio reads:

- Speakers and signers are objects, never plain strings: `"speakers": [{ "name": "...",
  "role": "...", "affiliation": "..." }]` (up to six for an event flyer; one or two for a slide cover) and `"signatures": [{ "name": "...",
  "role": "..." }]` (up to three; add `"image": "upload: signature of NAME"` for a scan).
- For a panel flyer, use the event template with speakers. Use role for Moderator, Keynote or Panelist when supplied. A speaker may have photo set to an upload placeholder for their portrait (and `"photoOnGradient": true` in the Section profile if the portrait is already an ExCom headshot on the blue gradient). Panel portraits are optional. Master flyers accept approved headshots or cut-outs. Section flyers use transparent cut-outs on the ExCom gradient.
- Background visuals: event flyers, award flyers, posters, LinkedIn event or announcement cards and slide covers accept an optional `"background": "upload: background photo"` image (such as a venue, lab or theme photograph) and optional `"backgroundStyle": "auto" | "atmosphere" | "banner"`. The studio blends dark backdrops into the brand ground for guaranteed contrast and frames light visuals cleanly.
- An award flyer's `awards` is a list of `{ "award": "...", "recipient": "..." }`.
- An agenda row is `{ "time", "item", "who" }`; `who` is optional. A poster takes up to eight.
- `highlights` holds up to four short points. `partners` holds at most six logos.
- In the brief behind a studio link, every image field holds a placeholder string such as
  `"upload: speaker cut-out"`. Never write a web address there, and never a path you have
  not been given (a local render uses a separate brief, see step 5). Person pieces in the Section profile need a cut-out
  (a PNG with a transparent background) or an ExCom headshot with `"photoOnGradient": true`.
  A master person piece takes an ordinary photo.
- A master brief lists the unit's logo as `"logos": ["upload: unit logo for light grounds",
  "upload: unit logo reversed for dark grounds"]`. A Section brief needs no logo, because
  the identifier pack is built in.

A complete example, with made up details:

```json
{
  "v": 1,
  "profile": "ieee-master",
  "piece": "flyer",
  "template": "event",
  "kicker": "Workshop",
  "title": "Robotics Build Night",
  "accent": "2027",
  "description": "Build a small line following robot with mentors from the unit.",
  "date": "Friday, 19 February 2027",
  "time": "6.00 pm to 9.00 pm",
  "venue": "Sample Lab, Example University",
  "cta": "Register by 12 February",
  "link": "example.org/build-night",
  "logos": ["upload: unit logo for light grounds", "upload: unit logo reversed for dark grounds"]
}
```

## 4. Hand back the link

In a checkout of this kit, save the JSON to a file and run `npm run --silent brief -- path/to/brief.json` to validate it and print a Studio link. Otherwise, encode the brief JSON as UTF-8 and then as base64url (the URL safe alphabet, `-` and `_`,
with no `=` padding) and put it after `#brief=`. The link for the example above is:

```link
https://design.ieee.lk/studio/#brief=eyJ2IjoxLCJwcm9maWxlIjoiaWVlZS1tYXN0ZXIiLCJwaWVjZSI6ImZseWVyIiwidGVtcGxhdGUiOiJldmVudCIsImtpY2tlciI6IldvcmtzaG9wIiwidGl0bGUiOiJSb2JvdGljcyBCdWlsZCBOaWdodCIsImFjY2VudCI6IjIwMjciLCJkZXNjcmlwdGlvbiI6IkJ1aWxkIGEgc21hbGwgbGluZSBmb2xsb3dpbmcgcm9ib3Qgd2l0aCBtZW50b3JzIGZyb20gdGhlIHVuaXQuIiwiZGF0ZSI6IkZyaWRheSwgMTkgRmVicnVhcnkgMjAyNyIsInRpbWUiOiI2LjAwIHBtIHRvIDkuMDAgcG0iLCJ2ZW51ZSI6IlNhbXBsZSBMYWIsIEV4YW1wbGUgVW5pdmVyc2l0eSIsImN0YSI6IlJlZ2lzdGVyIGJ5IDEyIEZlYnJ1YXJ5IiwibGluayI6ImV4YW1wbGUub3JnL2J1aWxkLW5pZ2h0IiwibG9nb3MiOlsidXBsb2FkOiB1bml0IGxvZ28gZm9yIGxpZ2h0IGdyb3VuZHMiLCJ1cGxvYWQ6IHVuaXQgbG9nbyByZXZlcnNlZCBmb3IgZGFyayBncm91bmRzIl19
```

If you cannot encode base64url reliably (a chatbot with no code tool), do not guess. Print
the JSON in one block and tell the user: "Open design.ieee.lk/studio, paste this into the
Open a brief box, and press Open this brief." A brief too long for a link goes the same way.

Then tell the user, in a few lines:

- **The profile you chose**, in one line, and why. If you defaulted to master, say so.
- **The treatments the studio will show** for that piece and template, from the table, with
  the profile's own column. Name them and say the user picks one. `calendar` and `date`
  need a date. `speaker` needs a photo and is for one speaker. A dark treatment appears
  only once a reversed logo is uploaded. `spotlight`, `event-pass`, `big-date-dark`,
  `big-date-light`, `cover-story`, `blueprint`, `route`, `floating-cards`, `photo-cover` and
  `split` are concepts on an event flyer, and `spotlight`, `cover-story`, `split`,
  `halo-portrait` and `quote` are concepts on a person flyer, `halo-portrait`, `gallery-wall` and `medal` are concepts on an award flyer, and `photo-cover`, `photo-wall` and `contact-sheet` are concepts on a recap flyer: each has several variations (the
  studio steps through them), and none is offered for a flyer with `speakers`. Big date needs a date, as `calendar` does. Cover
  story uses the event's `background` image as its cover photo, so add one for it. Photo
  cover needs that image: it is offered once a `background` is added. Route runs through the
  `highlights` (with none, through the date, the venue and the call to action). On a person
  flyer, `halo-portrait` needs a cut-out photo (a transparent background) and `quote` needs the
  photo and a `quote` from the speaker, up to 160 characters, with no dashes (the studio
  offers it once both are there); `cover-story` and `split` take any photo, and `spotlight`
  too. On an award flyer, `halo-portrait` needs the recipient's cut-out `photo`, `gallery-wall`
  needs the recipient's `photo` and `medal` needs none; the award name is the hero in all of
  them and the recipient is second, and none names a prize. On a recap flyer, `photo-cover`
  needs at least one of the `photos` and `photo-wall` and `contact-sheet` at least three.
- **The uploads the studio will ask for**: every `upload:` slot in your brief, by name (the
  unit logo and a reversed one, a person's photo or cut-out, partner logos, signatures, a
  QR code), and what each should be.

The studio checks the copy and fit, shows any problem, and offers the download.

## 5. Offer to render locally, when you have a terminal

In Claude Code or any tool that can run commands in this repository, offer to render the
files here instead of the studio. The local render needs a **separate copy of the brief**
saved as a file, with every `upload:` placeholder replaced by the real path of an image the
user gave you (relative to the brief file). The renderer leaves a placeholder alone and
skips every treatment that needs it, so with placeholders a master brief writes nothing at
all (no unit logo) and a photo treatment is skipped. Ask the user for the files first: the
unit logo (master), a reversed or white logo too if they want a dark treatment (give it
`"ground": "dark"` as `{ "src": "...", "ground": "dark" }`, else the renderer guesses and
confirms it from the pixels), and any photos, signatures, partner logos and QR code. If
they have none to hand, give the studio link instead. Keep the link brief and the file
brief as two documents; never put a path in the link brief.

Needs Node and Playwright's Chromium (`npx playwright install chromium` once, if the
renderer reports no browser).

```text
npm run render -- path/to/brief.json
```

It writes `output/<date>-<name>/` with one PNG per treatment and `options.png`, a sheet of
them all. Options: `--treatment <id>` for one look, `--story` or `--both` for the flyer's
story size, and `--vector-pdf` to also write a vector PDF for a poster or certificate (the
studio's own PDF is a 300 dpi picture inside an A4 page). `--build` rebuilds the studio
first. If the renderer refuses the brief it lists each rule broken: fix the brief, never the
templates.

**Before you show anything, open every output at full size and check it.** Names, dates,
times and venues spelled exactly as given; nothing cut off; no text over a face; logos
whole and unaltered; a person's photo clean at the edges. A warning means the piece is not
ready: shorten the copy or drop an optional field and render again.

Give the user the file paths and say what each option is. Let them choose. They post it
themselves.

## When this skill does not cover it

- **Another piece or size** (a banner, a web page, a document, a deck): say the kit draws
  the five pieces above only. Do not stretch a template to another shape.
- **A project with its own brand**: it keeps its own look. Say so.
- **A logo**: never recolour, stretch, crop or redraw one, and never set "IEEE" in type in
  place of a logo.
