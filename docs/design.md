# IEEE Design Kit: design

Date: 2026-12-03
Repository: `IEEESriLanka/ieee-design` (public, created empty by Sachintha on 2026-12-03)
Hosted tool: `design.ieee.lk`
Owner: Sachintha Wickramasinghe, Section Editor 2026, IEEE Sri Lanka Section

## 1. Intent

Volunteers across the IEEE Sri Lanka Section, and anyone else in IEEE who wants it, need
designs that are finished and on brand without a designer: flyers and other graphics with
the logos and photos they supply, laid out with correct alignment and spacing every time,
and websites that follow IEEE's rules and look as good as the Section's own sites.

Today the Section has one flyer skill (`handbook/flyer/` in the ieee.lk repo, shipped in
PR #17). It draws four flyer templates in code with a Playwright renderer and a rules
check, which is why its spacing is exact. It only runs on a computer with Node and a
terminal, and it only knows the Section's look. Most volunteers work in Claude.ai or
ChatGPT in a browser, so most volunteers cannot use it.

The kit makes that engine universal: one design studio page at `design.ieee.lk` that
anyone can use in a browser, AI skills that brief it from any chatbot, and a website skill
that holds the IEEE web rules and the Section's web craft.

Success: a volunteer with only a browser and a chatbot gets a publishable Section flyer,
poster, certificate, LinkedIn card or slide cover from their own logos and photos, and a
volunteer from any other IEEE unit gets the same pieces in the IEEE master brand.

## 2. Users

- **Section volunteers** (most): use Claude.ai or ChatGPT in a browser. No terminal.
- **Section volunteers with a laptop setup**: use Claude Code (or another agentic tool)
  with the repository cloned.
- **Anyone in IEEE**: a student branch, a section elsewhere, a society, an affinity group.
  Uses the master brand profile with their own unit's logos.
- **People with no AI tool at all**: use `design.ieee.lk` directly with its form.

## 3. Goals

1. **Brand profiles.** Two profiles in v1:
   - `ieee-master` (the default): the IEEE master brand.
   - `ieee-sri-lanka-section`: the Section's own look, unique to the Section.
   The structure lets another unit add a profile later without touching either of these.
2. **Five graphic pieces in both profiles:**

   | Piece | Size | Output |
   |---|---|---|
   | Flyer | 4:5 post 1080x1350, 9:16 story 1080x1920 | PNG |
   | A4 poster | 210x297 mm portrait | PDF (print) and PNG |
   | Certificate | A4 landscape 297x210 mm | PDF (print) and PNG |
   | LinkedIn card | 1200x627 | PNG |
   | Slide cover | 16:9, 1920x1080 | PNG |

   The flyer keeps today's four content templates (event, person, award, recap). The other
   pieces get their own templates (section 7.3).
3. **Pixel-exact layout.** Every template is fixed-geometry HTML and CSS with fit checks:
   copy that does not fit and blocks that collide are reported, never silently overflowed.
   The same templates render identically on `design.ieee.lk` and in the local renderer.
4. **The studio page** at `design.ieee.lk`: paste or open a brief, add logos and photos,
   see every treatment side by side, pick one, download. Works with no AI tool too.
5. **Graphics skill** (`ieee-graphics`): from any chatbot, turns the volunteer's message
   into copy and a brief, picks the profile, and hands back a link that opens the studio
   with the brief loaded. In Claude Code it can also render locally.
6. **Documents skill** (`ieee-documents`): multi-page PDFs in the right profile: letters
   on letterhead, quick guides, reports, event programmes and agendas, and proposals
   (section 7.8).
7. **Slides skill** (`ieee-slides`): full decks from an outline, exported as an editable
   `.pptx` and as a PDF (section 7.9).
8. **Website skill** (`ieee-web`): builds and reviews IEEE websites. Master brand floor
   for everyone; the Section's web craft on top for Section sites; SEO and share cards;
   accessibility; motion and interaction principles. In Claude Code it adds a checker.
9. **Packaging for every common tool:** Claude Code plugin, Claude.ai skill zips, a
   published Custom GPT, and `AGENTS.md` for Cursor, Copilot and others.

## 4. Non-goals (v1)

- Banners, roll-ups, email headers, video, animated graphics.
- Editable Word (`.docx`) or Google Docs output for documents. Documents are PDF only.
- 4:3 decks. Decks are 16:9. (IEEE's own Section template is 4:3; section 7.9.)
- Native Google Slides files. The `.pptx` opens in Google Slides.
- Any profile other than the two above (the structure allows more later).
- Accounts, saved projects, or a design history on the studio.
- Generating images with AI. The kit lays out the user's own photos and logos.
- Replacing the ieee.lk handbook's `flyer` skill in v1. Once the kit ships, a follow-up PR
  in the ieee.lk repo points handbook chapter 9 and the handbook skill at the kit.

## 5. Anti-goals (a failure even if it works)

- A design that redraws, recolours, stretches, crops or re-types any IEEE or unit logo.
- Partner logos as prominent as, or more prominent than, the IEEE identifier.
- The Sri Lanka Section look appearing on any other unit's work.
- Uploaded photos or logos leaving the user's browser, or being stored anywhere.
- Award pieces that name a prize, cash, plaque, certificate-as-reward, trophy, fee waiver
  or any other award instrument (the Section rule; it applies to the Section profile, and
  the master profile warns rather than refuses).
- Blurred shadows, `rgba()` fades, `opacity` or `filter: blur` in anything that may become
  a PDF. They render as grey squares in PDFs on iPhone. Glows are radial gradients between
  opaque colours that end exactly on the ground colour.
- Em or en dashes in generated copy.
- A layout that looks fine but reads as a template: the quality bar in section 8 applies.
- Claude listed as a co-author or contributor in the repository. No `Co-Authored-By:
  Claude` trailers and no "Generated with Claude Code" lines in commits or PRs.

## 6. Constraints

- **Trademarks.** IEEE marks are IEEE's. The repository bundles no IEEE master brand files
  (kite, wordmark, master logo). Users supply them, or the studio links to the IEEE Brand
  Experience portal to get them. The Section profile ships the Section's own identifier
  files from the official identifier pack (the Drive folder linked from
  `www.ieee.lk/brand-guidelines`), byte for byte, because the profile is unusable without
  them and ieee.lk already serves them publicly. *(My call; see section 12.)*
- **Fonts.** Only openly licensed fonts ship: Open Sans (OFL), Lora (OFL), Outfit (OFL),
  Poppins (OFL). Calibri, Formata, Adobe Caslon Pro and Cambria are licensed and do not
  ship; where the guide names them, the kit uses the open fallback the guide allows.
- **Privacy.** All rendering on `design.ieee.lk` happens in the visitor's browser. The
  brief travels in the URL fragment (`#brief=...`), which browsers never send to a server.
  Images are read with the File API and never uploaded. No analytics that capture brief
  content or images.
- **Hosting.** Cloudflare, account `ieeeslwebmaster`, zone `ieee.lk`. A new Worker
  `ieee-design` with static assets, deployed by Workers Builds on every push to `main`,
  custom domain `design.ieee.lk`. Separate from the `ieee-lk-web` Worker. The Workers
  Free plan budget applies, so the site is static-first and the Worker does almost nothing.
- **Public repository.** No credentials, phone numbers, sheet links or personal data in
  any file. A secret guard runs in CI and as a pre-push hook, as in the ieee.lk repo.
- **Copy rules.** No em or en dashes anywhere in the repository's prose, skills and
  generated copy (a CI check fails on one). Names and titles exactly as the user gives them.
- **Reference files stay out of the repository.** The past PDFs and decks listed in
  section 7.10 live on the author's computer and some carry personal details (a named
  volunteer's service letter, sponsorship figures). The builder studies them and writes
  down their look; it never commits them, copies their text, or uses their real names and
  figures in samples or tests.
- **Third-party skills.** The UI/UX, Apple design and animation skills installed on the
  author's machine are other people's work. The website skill writes its own guidance,
  informed by their principles, and credits them by name and link. It copies no text.

## 7. The design

### 7.1 Repository layout

```
ieee-design/
  engine/            templates, tokens, rules, fit checks: plain ES modules, no Node APIs,
                     so the same files run in a browser and in Node
    pieces/          flyer, poster, certificate, linkedin, slide
    documents/       letter, guide, report, programme, proposal (paged media)
    decks/           slide layouts as a box model, drawn to HTML and to .pptx
    profiles/
      ieee-master/           tokens, rules, treatments, brand notes
      ieee-sri-lanka-section/ tokens, rules, treatments, brand notes, identifier files
    fonts/           the four OFL families, woff2
    brief.schema.json        the one brief format every tool writes
  studio/            the design.ieee.lk page (static), imports engine/
  render/            Node + Playwright renderer for local use and for tests
  skills/            the source of truth for each skill, tool-neutral Markdown
    ieee-graphics.md
    ieee-documents.md
    ieee-slides.md
    ieee-web.md
  web/               the website skill's reference material
    master-floor.md          IEEE global page elements and brand rules for the web
    sri-lanka-craft.md       what the Section's sites do, written down
    seo.md, accessibility.md, motion-and-interaction.md
    reference/       reference components (meta-nav, header lockup, footer, head tags)
    check/           the checker script for Claude Code users
  adapters/          generated: Claude Code plugin, Claude.ai zips, GPT pack, AGENTS.md
  scripts/           build-adapters, release, secret guard, dash guard
  tests/
  docs/              this design, the plan, decisions
```

### 7.2 Profiles and how one is chosen

A profile is a folder of data, not code: colour tokens, font stack, logo slots and their
rules, the treatments it offers per piece, its copy rules, and a written brand note the
skills read.

- **`ieee-master`** is built from the IEEE Brand Experience guidelines
  (`brand-experience.ieee.org`, public pages) and the ieee-benefits `DESIGN.md`
  (`github.com/ieee-students/ieee-benefits`, public; the builder pins the commit it used
  and records it in `docs/sources.md`). The meta-navigation links, footer links and the
  copyright and charity line are copied from those sources verbatim, never written from
  memory: IEEE Blue `#00629B` primary; the official secondary and
  neutral palette with WCAG AA checked on every text and ground pair; Open Sans for body
  and UI, Lora for web headings, Open Sans for graphics headings; the master brand or the
  unit's own identifier; IEEE clear-space and minimum-size rules; co-branding rules
  (partners never outweigh IEEE).
- **`ieee-sri-lanka-section`** is built from `www.ieee.lk/brand-guidelines` (its 11
  sections: identifiers, approved variations, size and clear space, usage across
  materials, colour palette, typography, background control, incorrect usage, co-branding,
  tone of voice, brand assets) and `handbook/brand/flyer-look.md` from the ieee.lk repo
  (the look of the Section's 84 past flyers). It carries the current flyer templates'
  treatments, tokens and rules, including:
  - navy and IEEE Blue grounds with opaque glows; the ExCom blue gradient
    (`#0F6092` to `#011F32`) behind every person
  - the award name as the hero; no prizes on award pieces
  - a cut-out is required for person pieces
  - Open Sans by default; Outfit or Poppins only to match an earlier piece in that face
  - placement by material from the guide: certificates carry the identifier top centre
    or top left; posters and flyers in the header or footer; slides on the title slide
- **Who gets which.** The Section profile is for the IEEE Sri Lanka Section itself and
  its own projects. Student branches, affinity groups, chapters and other units in Sri
  Lanka get the master profile with their own logos, like any other unit. Projects with
  their own brand (ChallengeSphere, ICPC Sri Lanka, FYP Arena, the Section Awards
  campaign) are out of scope for both profiles.
- **Choosing.** The skill reads the profile from context: the unit named in the request
  ("IEEE Sri Lanka Section", "IEEE SL", "the Section"), a profile pinned in the user's
  project instructions, or the logos supplied. When signals conflict or are missing it
  uses `ieee-master` and says so in one line. The brief records the choice in `profile`.
  The studio shows the profile and lets the user switch it, with a warning when someone
  switches a non-Section brief to the Section profile.

### 7.3 Pieces and templates

Each piece has content templates; each template has two or three treatments per profile.

| Piece | Templates |
|---|---|
| Flyer | event, person, award, recap (as today) |
| A4 poster | event (the flyer's event content with room for an agenda and a QR code) |
| Certificate | participation, appreciation, award (recipient name is the hero) |
| LinkedIn card | event, person, award, announcement |
| Slide cover | event or talk title, with speaker line and unit lockup |

Every template declares its required and optional fields in `brief.schema.json`, its fit
boxes (`data-fit`), and a safe area. The fit and collision checks from
`handbook/flyer/render.mjs` move into `engine/` and run in the page, so the studio and the
local renderer report the same problems.

Logos and photos are slots, not free placement: each slot has a size box, clear space in
units of the logo's own height, a minimum size, and an allowed list of variations
(full colour, reversed white, monochrome) by ground. The engine picks the variation for
the ground; it never recolours a file. *(This replaces today's `whiteLogo`, which paints
every pixel white.)*

- **Section profile:** the identifier pack holds every variation, so the choice is
  automatic.
- **Uploaded logos (master profile, and any unit logo):** each upload is labelled by the
  user as "for light grounds" or "for dark grounds" (the studio guesses from the file's
  pixels and the user confirms). A treatment on a dark ground appears only when a dark-
  ground file exists; otherwise it is listed with the reason, "add a reversed logo to use
  this one". *(My call.)*
- **No logo uploaded (master profile):** the preview shows a clearly marked "Your unit
  logo" box, and download stays blocked until a logo is added. The kit never sets "IEEE"
  as text in place of a logo. Tests use an obviously fake fixture logo ("SAMPLE UNIT").
  *(My call.)*
- **Partner band:** always on a white band, so partners' ordinary full-colour files work
  on every treatment. Up to six partner logos, as today, scaled to a common visual
  weight, always smaller than the IEEE identifier.

Person photos:
- **Section profile:** a cut-out on the ExCom gradient, as today, including the
  `photoOnGradient` escape for ExCom headshots that already sit on the gradient.
- **Master profile:** a cut-out is preferred, but an ordinary photo is allowed, cropped to
  a circle or a rounded frame. The ExCom gradient is a Section mark and is not used.
  *(My call.)*

The Section flyers do not have to stay pixel-identical to today's handbook output. Real
pack files replace the whitened logo, and the goldens are approved afresh (section 9).

### 7.4 The brief

One JSON format, `engine/brief.schema.json`, versioned (`"v": 1`). Fields: `profile`,
`piece`, `template`, optional `treatment`, `size`, `font`, the content fields of the
template, and image slots by name (`logo`, `partners[]`, `photo`, `photos[]`). Image slots
in a brief from a chatbot hold placeholders such as `"upload: speaker cut-out"`, which the
studio turns into upload buttons. A brief written by the local renderer holds file paths.

The chatbot hands over a link: `https://design.ieee.lk/#brief=<base64url of the JSON>`.
For a brief too long for a link, the skill prints the JSON for the user to paste.

### 7.5 The studio (`design.ieee.lk`)

- **Open:** from a link with a brief, from a pasted brief, or from a blank form per piece.
- **Add images:** upload buttons for each slot the brief names. A person slot checks for
  a transparent background and refuses a photo with its own background, with a link to a
  free background-removal path. Recaps take 3 to 30 photos with a focal point per photo.
- **See:** every treatment of the template, side by side, at true proportions, with each
  treatment's one-line note and the problems the checks found. A treatment with problems
  is marked and cannot be downloaded until they are fixed (shorten copy, drop a field).
- **Edit:** the brief's fields are a form next to the preview, so small changes do not
  need the chatbot.
- **Download:** PNG at the piece's native pixel size (2x for print pieces' PNG), and PDF
  for the poster and certificate. There is one export path: the studio's own export
  function. The local renderer (`render/`) does not build its own HTML; it opens the
  studio page in Playwright with the brief and the files, and calls the same export. So
  the two cannot drift. *(My call.)*
- **PDF:** the studio's PDF is the page raster at 300 dpi inside an A4 PDF, which print
  shops accept and needs no print dialog. The local renderer additionally offers a vector
  PDF (Playwright `page.pdf`, fonts embedded, text selectable) for anyone who needs one.
  *(My call.)*
- **Rules shown, not hidden:** the profile's brand rules are one click away, and the
  refusals (prizes, missing cut-out, dashes) say which rule and why.
- **No AI in the page.** The studio is deterministic. The intelligence lives in the skills.
- Light and dark themes; works at 375, 650 and 1440 px wide.
- The page itself is a Section site, so it carries the IEEE global header and compliance
  footer and follows `ieee-web`.

### 7.5a The `design.ieee.lk` website around the studio

`design.ieee.lk` is a full website, not only the studio. It is a Section site, so it
follows `ieee-web` (7.7) including the IEEE global header and compliance footer, SEO and
share cards, both themes, and 375, 650 and 1440 px layouts.

- **Home:** what the kit does, for whom, and three ways in: "Make a design" (the studio),
  "Use it with your AI assistant" (the skills), "Learn the brand" (the rules).
- **Guides:** one page per job, written for a volunteer who is not a designer: make a
  flyer, a poster, a certificate, a LinkedIn card, a slide cover, a document, a deck;
  get a cut-out photo; pick a logo for a dark ground; install the skill in Claude.ai,
  ChatGPT or Claude Code.
- **Gallery:** every template and treatment in both profiles, rendered from the samples,
  each with "open this in the studio".
- **Brand rules:** each profile's brand note as readable pages, with the master brand and
  the Section rules side by side and links to `www.ieee.lk/brand-guidelines` and the IEEE
  Brand Experience portal.
- **Get the kit:** the install steps per tool and a link to the repository.
- Content pages are static and pre-rendered for crawlers; only the studio is interactive.

### 7.5b The guide flyer series

A launch series that teaches volunteers to use the kit, made with the kit itself (the
`ieee-sri-lanka-section` profile, LinkedIn cards and 4:5 flyers, posted by the Section).
Six pieces, one idea each:

1. Meet `design.ieee.lk`: on-brand designs without a designer.
2. Make a flyer in three steps: brief, upload, pick.
3. Ask your AI assistant: the skill writes the brief, you add the photos.
4. Get your logos right: light ground, dark ground, partners smaller than IEEE.
5. Beyond flyers: posters, certificates, documents and decks.
6. Your photos stay on your device: nothing is uploaded.

Each piece links to its guide page (7.5a). Sachintha approves the series like any other
design; it is made last, once every piece it shows exists.

### 7.6 The graphics skill (`ieee-graphics`)

Tool-neutral Markdown, like the ieee.lk handbook skills. It tells the assistant to:
1. Identify the profile (7.2) and the piece and template from the user's message.
2. Ask at most one question, only when a required field is missing.
3. Write the copy to the profile's copy rules, and the brief.
4. Hand back the studio link (or the JSON), name the treatments the studio will show, and
   list the image uploads the studio will ask for.
5. In a tool with a terminal (Claude Code), offer to render locally with `render/` instead,
   and check every output at full size before showing it.
It never posts, publishes or signs in to anything.

### 7.7 The website skill (`ieee-web`)

Guidance plus reference code, usable in any chatbot, plus a checker in Claude Code.

- **Master floor (everyone):** the IEEE global meta-navigation bar, the site header with
  the master brand or unit lockup, and the global compliance footer with its required
  links and copyright and charity line, exactly as the ieee-benefits `DESIGN.md`
  specifies; favicons and brand metadata in IEEE Blue; WCAG AA contrast; the master
  palette and fonts.
- **Section craft (Section sites):** written from what `www.ieee.lk`, `ieeeday.ieee.lk`,
  `triplehelix.ieee.lk` and `aid.ieee.lk` do well, studied in their repositories under
  `IEEESriLanka`: Outfit (the Section's web face, allowed on Section sites only), opaque
  glows on pale grounds, white cards with hairline borders, IEEE Blue feature blocks,
  floating cards, hero art that shows what the thing does, both themes.
- **SEO (everyone):** per-page title and description, canonical URL, Open Graph and
  Twitter cards with a 1200x630 share image, `sitemap.xml` and `robots.txt`, structured
  data where it fits (Organization, Event), crawler-visible content on single-page apps
  (server-rendered meta, as ieee.lk does in its Worker), one Content-Security-Policy as a
  header, performance budgets.
- **Interaction and motion (everyone):** the kit's own guidance, informed by the UI/UX,
  Apple design and animation skills on the author's machine, credited by name.
- **Checker (Claude Code):** a script that loads a running site at 375, 650 and 1440 px in
  both themes and reports missing global elements, missing or wrong meta tags, contrast
  failures, a second CSP, and blurred shadows in print styles.

### 7.8 The documents skill (`ieee-documents`)

Multi-page PDFs, laid out so they read as designed, not typed.

| Document | Shape |
|---|---|
| Letter | A4 on letterhead: identifier, sender block, date, reference, recipient, subject, body, sign-off with name, role and optional signature image, footer with the unit's address and web address. One or two pages. |
| Quick guide | A4, cover plus a few pages of steps with numbered callouts, screenshots in frames, tip and warning boxes. The Finance Portal Quick Guide is the model. |
| Report | A4, full-bleed cover, contents, numbered chapters, running header and footer with page numbers, figures, tables, pull quotes, back cover. The Triple Helix 2026 report and the Editor's Handbook are the models. |
| Programme or agenda | A4 or A5, cover, session timetable, speaker list, venue and contacts. |
| Proposal | A4, cover, summary, the case, packages or tiers as cards or a comparison table, contacts. The sponsorship proposals are the models. |

- **Input:** Markdown with a small front matter (`profile`, `document`, `title`, and
  the document's own fields), written by the user or drafted by a chatbot. Images are
  slots, as in 7.3.
- **Engine:** the same `engine/` HTML and CSS approach as the graphics, paginated with
  CSS paged media (`@page` sizes, margins, running headers and footers, page numbers,
  `break-inside: avoid` on figures, tables and callouts, no widows or orphans). The
  studio previews the pages exactly as they will print.
- **Output:** a vector PDF with embedded fonts and selectable text. In the studio this is
  the browser's own print to PDF of the paginated page, with the page size and margins
  fixed by `@page` so the user only presses Save. The local renderer uses Playwright
  `page.pdf`. Raster is never used for documents, so a long report stays small. *(My call.)*
- **Checks:** a figure, table or callout split across pages, a heading left alone at the
  bottom of a page, text over the footer, an empty last page, an image below 150 dpi at
  its printed size. Reported like the graphics fit checks.
- iPhone-safe throughout: no blurred shadows, `rgba()`, `opacity` or blur filters.

### 7.9 The slides skill (`ieee-slides`)

Full decks from an outline, in 16:9.

- **Layouts:** title, agenda, section divider, title and bullets, two columns, image and
  text, full-bleed image, big number or statistics, quote, speaker or people grid,
  timeline, partners, thank you and contact. Each layout has a fixed geometry and fit
  boxes, like the graphics templates.
- **Placement:** the identifier on the title slide; every other slide carries the same
  footer or corner mark, as the Section guide's "Usage across materials" requires.
- **Input:** an outline in Markdown (one `##` per slide, an optional `layout:` line,
  speaker notes under `notes:`), written by the user or drafted by a chatbot, plus images
  as slots.
- **One layout model, two outputs.** Each slide is described once as positioned boxes
  (text, image, shape) in slide units. The studio draws that model as HTML for the preview
  and the PDF, and writes the same boxes into an editable `.pptx` in the browser
  (PptxGenJS or an equivalent): real text boxes, real images, speaker notes, slide
  masters named after the layouts so the user can add slides in PowerPoint or Google
  Slides that match.
- **Fonts in the `.pptx`.** The Section guide allows Calibri or Open Sans for
  presentations. A `.pptx` cannot carry its fonts, and Open Sans is missing from many
  Office installs, so the `.pptx` sets text in Calibri, which Office and Google Slides
  both have. The HTML preview and PDF use Open Sans. Every fit box is checked against both
  fonts' metrics, so text fits in either. *(My call.)*
- **PDF:** vector, one page per slide, via the same print path as documents.
- **Exactness:** the PDF is exact. The `.pptx` is as exact as PowerPoint's own text
  layout allows; the fit check in both fonts is what keeps it inside its boxes.
- IEEE's own Section template (`ieee-section-brand-templates.pptx`, 4:3, Calibri) is a
  reference for what IEEE expects on a title slide, not a format the kit outputs.

### 7.10 Reference files to study

On the author's computer, under `Downloads/IEEE/`. Studied, never committed (section 6).

- `2026/Finance App/Guide/build/IEEE SL Finance Portal - Quick Guide.pdf` and its
  `guide.html`: the quality bar for guides (ink `#0F172A`, IEEE Blue, pale grey ground).
- `2026/IEEE-Web/triplehelix.ieee.lk/report/triple-helix-sri-lanka-2026-final-report.pdf`
- The Editor's Handbook PDF, built by `npm run handbook:pdf` in the ieee.lk repo.
- `2026/IEEE-Web/ieee.lk---revamp/outputs/service-letters/` (the Section letter, HTML
  and PDF; see the Section letter conventions: logo-primary, Outfit, classic letter
  structure).
- `2026/TENSYMP/IEEE R10 TENSYMP 2027 - Sponsorship Proposal.pdf` and
  `2025/IEEE SL Helix/IEEE SL IAGR Sponsorship Proposal V1.3 (Draft).pdf`
- `2026/CQM Workshop Flyer/Agenda - CQM Workshop 2026.pdf`
- `2026/Branding/Rebranding - Resources/ieee-section-brand-templates.pptx`,
  `2025/IEEE and Professional Development.pptx`, `2025/Intro YPSL.pptx`
- `IEEE Sri Lanka Section - Brand Identity Guidelines v1.0.pdf` (served on ieee.lk)
- The Chase the Miles 2026 guide is named in the quality bar but was not found on this
  computer; Sachintha supplies it if it should be studied.

### 7.11 Packaging

`scripts/build-adapters` generates every tool's copy from `skills/*.md` and `web/`, so
there is one source to edit:

- **Claude Code plugin:** the repository is its own marketplace
  (`.claude-plugin/marketplace.json`); `/plugin marketplace add IEEESriLanka/ieee-design`
  then `/plugin install ieee-design`.
- **Claude.ai:** one skill zip per skill, attached to each GitHub release.
- **ChatGPT:** a Custom GPT, "IEEE Design", published from Sachintha's account (section
  10): instructions and knowledge files generated from the skills, with the studio link
  format.
- **Cursor, Copilot and others:** `AGENTS.md` at the repository root.

## 8. Quality bar

"Top quality" for the Section means the look of the Section's Finance Portal quick guide
and the Chase the Miles 2026 guide: strong headings, soft opaque glows on pale grey, white
cards with hairline borders, a deep IEEE Blue feature card. For award pieces the award
name is the hero. The master profile meets the same bar of craft in IEEE's own palette.
Every template is reviewed at full resolution, in both studio themes, before it ships.

## 9. Verification

- Unit tests for the engine: rules, fit and collision checks, slot rules, profile choice.
- Golden renders: every template and treatment, both profiles, exported through the
  studio's export in headless Chrome, each matching its committed golden image within a
  small tolerance. A second check compares the export with a plain Playwright screenshot
  of the same page, so the export path itself is proven against what Chrome draws.
- New goldens, including the Section look carried over from the handbook, are approved
  at full resolution by Sachintha before they are committed (section 10).
- Contrast check on every text and ground pair each profile allows.
- Documents: golden PDFs per document type and profile, compared page by page as images;
  the pagination checks in 7.8 run on every sample.
- Decks: every layout exported to `.pptx`, reopened with a PPTX reader in tests to check
  each text box, image and note is present and positioned to the layout model, and
  rendered once through LibreOffice in CI as a visual smoke test.
- Dash guard, secret guard and a "no blurred effects in print CSS" guard in CI.
- The website checker runs against `design.ieee.lk` itself.

## 10. Decided by Sachintha

- Repository `IEEESriLanka/ieee-design`, public; plugin name `ieee-design`.
- The Sri Lanka Section look is unique to the Section; everyone else uses the master brand.
- The skill identifies the profile itself.
- v1 pieces: flyer, A4 poster, certificate, LinkedIn card, slide cover.
- Section pieces follow `www.ieee.lk/brand-guidelines`, including the correct logos.
- The website skill learns from ieee.lk, ieeeday.ieee.lk, triplehelix.ieee.lk and
  aid.ieee.lk, for SEO and for look and feel.
- Approach 1: a studio page at `design.ieee.lk` holds everything; chatbots write the brief.
- v1 ships all five pieces together, in both profiles, with the studio, the skills and
  all four packages. No piece ships alone before the rest.
- A documents skill and a slides skill join the kit. Decks export as an editable `.pptx`
  and as a PDF. Both skills learn from the PDFs and decks the Section made before
  (section 7.10).
- `design.ieee.lk` is a full website around the studio (7.5a), and a six-piece guide
  flyer series made with the kit teaches volunteers to use it (7.5b).
- Execution is subagent-driven: a fresh agent per task and a reviewer after each.
- Sachintha approves every template and treatment, in both profiles, at full resolution
  before its golden image is committed. The plan batches these reviews by piece so each
  review is one sheet of options, not sixty separate asks.
- The "IEEE Design" GPT is published from Sachintha's own ChatGPT account. It leaves with
  that account, so everything needed to publish it again (instructions, knowledge files,
  conversation starters, the studio link format) is generated into `adapters/gpt/` with
  step-by-step republishing notes, and the README says who publishes it today. Publishing
  and updating it are Sachintha's clicks.

## 11. Left to the builder

- How the studio's export turns the in-page render into pixels (an SVG `foreignObject`
  capture, a canvas path, or another), as long as the output matches what Chrome draws on
  screen for the same page within a small tolerance, in Chrome, Edge, Safari and Firefox
  current versions. Spike this first: it is the main risk. If one browser cannot meet it,
  the studio says so in that browser and points to another.
- Framework for the studio UI (or none). Static output, small bundle.
- The exact treatments for the new pieces, within the profile's look and section 8.
- How golden images are stored and updated.

## 12. Calls I made (please check)

- The Section profile ships the Section's identifier files from the official pack;
  master IEEE marks are never bundled.
- Student branches and other units in Sri Lanka use the master profile.
- The no-prize rule refuses in the Section profile and warns in the master profile.
- Hosting on a new Cloudflare Worker `ieee-design` in the existing account, with the
  custom domain `design.ieee.lk`.
- The handbook's own `flyer` skill stays until the kit ships, then a follow-up PR in the
  ieee.lk repo points to the kit.
- This design becomes the first commit in `IEEESriLanka/ieee-design`, at
  `docs/design.md`.
- Licence: MIT for the code and the written guidance. A `NOTICE` file says the IEEE and
  Section identifier files and any IEEE marks are not covered by it and remain IEEE's.
- Account steps: Claude does the Cloudflare side (the `ieee-design` Worker, the
  `design.ieee.lk` custom domain) in the dashboard while Sachintha is signed in, since
  the Cloudflare connector cannot reach zone settings. Connecting Workers Builds to
  GitHub, GitHub repository settings, and publishing releases are Sachintha's clicks.
- The studio's PDF is a 300 dpi raster; the local renderer also makes a vector PDF.
- Uploaded logos are labelled light-ground or dark-ground by the user; dark treatments
  need a dark-ground file. A master piece cannot be downloaded without a logo.
- Master person pieces allow an ordinary photo in a frame; Section person pieces keep the
  cut-out rule and the ExCom headshot escape.
- Documents and decks are part of v1, shipping with the five graphic pieces.
- Documents are vector PDF only, through the browser's print to PDF; no Word output.
- Decks are 16:9. The `.pptx` uses Calibri and the PDF uses Open Sans, with every fit box
  checked against both.
- The past reference files are studied, never committed.
