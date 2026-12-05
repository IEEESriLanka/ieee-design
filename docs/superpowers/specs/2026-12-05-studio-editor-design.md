# Studio editor: click the design to edit it

Date: 2026-12-05
Branch: `studio-editor` (from `site-revamp`, PR #5)
Status: draft for Sachintha's approval

## Intent

Today the studio is a form beside a grid of every treatment. A volunteer types into fields far
from the design, then hunts for the result among side-by-side previews. Sachintha's words: it
"looks super basic" and "doesn't really help making a nice flyer". He wants the Canva feel: the
design big in the middle, click on it and edit it there.

What stays true: the kit's promise is that every download is on brand, laid out by the engine,
checked by the rules, and that the treatments Sachintha approved stay valid. So the editor
changes how you edit, never who decides the layout.

## Decided by Sachintha (2026-12-05)

- **Editing model: brand-locked, with nudges.** Click anything on the design to edit it in
  place; the engine still lays it out. On top, a few small adjustments the rules allow.
- **How the studio knows what was clicked: the templates tag what they draw.** Each piece
  template marks every field it renders, so a click maps to exactly one brief field.

## Goals

1. One large canvas: the chosen treatment fills the middle of the screen, fitted to it, at true
   proportions (the same iframe and true pixel size as today, scaled by a wrapper).
2. Click to edit, on the canvas, for every field a template draws:
   - text (title, accent line, kicker, description, date, time, venue, call to action, link,
     highlights, speaker names, roles and affiliations, award name, recipient): edit in place;
   - images (photo, speaker portraits, background, logo, partners, QR): a toolbar to replace,
     remove, and position them;
   - lists (speakers, highlights, partners): move earlier or later, remove, add.
3. Nudges, each checked by the rules like everything else:
   - **text size**: one step smaller or larger (about 10 percent) for the headline and the
     title-like fields the template declares, still inside the template's fit box;
   - **accent colour**: a choice among the profile's approved accents, only on treatments that
     have an accent;
   - **image position**: top, centre or bottom presets, plus dragging the focus point (the
     uploads' existing focal points, now done on the canvas).
4. Looks as a filmstrip: the other treatments of the same template as live thumbnails beside or
   under the canvas; one click makes a look the canvas. The edit carries over, since the brief is
   shared.
5. A contextual toolbar that appears above the selected element, with only what applies to it.
6. Undo and redo for every change (Ctrl+Z, Ctrl+Shift+Z, and buttons).
7. Brand status always visible: "On brand" or the problems, each pointing at the element on the
   canvas it concerns (the fit and rule checks the studio already runs).
8. Phones: tap to select, the toolbar becomes a bottom sheet, the filmstrip scrolls sideways.

## Non-goals

- Free positioning, resizing or rotating of anything; adding shapes, stickers or free text boxes.
- Arbitrary colours or fonts; layers; grouping; collaboration; accounts or saved projects.
- Changing the brief format's version: nudges are one new optional field, so v1 briefs and
  links keep working.

## Anti-goals (a failure even if it works)

- A download that breaks a brand rule, or a nudge that lets one through.
- Any approved golden changing. With no nudges set, every piece must draw pixel for pixel as
  today; the goldens prove it.
- The canvas showing something the export cannot reproduce: the canvas is the export's own frame.
- Uploaded images leaving the browser.
- A volunteer who cannot use a mouse losing anything: every edit stays reachable by keyboard and
  through the brief form.

## Constraints

- `engine/` stays plain ES modules that run in Node and the browser; one export path
  (`studio/export.js`); fit checks and `inspectPage` keep running on every build.
- Antigravity is building Plan 2 (documents) in `engine/documents` and will touch the studio for
  its own pieces. This work stays in `engine/pieces`, `engine/rules.js`, `engine/brief*.js` and
  `studio/`, and the handoff note in `docs/site-look.md` gets a studio section.
- Repo rules: no em or en dashes, the secret guard, the CSP (no inline scripts in pages), WCAG
  AA, reduced motion, both themes, 375, 650 and 1440 px.

## Approaches considered

1. **Tag the templates (picked).** A small helper in each piece's parts marks rendered fields with
   `data-edit="title"`, `data-edit="speakers.2.photo"` and so on; attributes only, no geometry.
   Nudges become fields the templates read. Exact and robust; touches every template once.
2. **Studio guesses** by matching text on the design to brief values. No engine change, but it
   breaks when two fields hold the same words and cannot support nudges.
3. **Separate editor layer** drawn from a per-template layout map. Flexible later, but the map
   duplicates the engine's geometry and can drift from what exports.

## The design

### Engine

- `edit(path, html)` in each piece's parts wraps a rendered field (or adds the attribute to its
  existing element) with `data-edit="<brief path>"`. Paths follow the brief:
  `title`, `accent`, `kicker`, `description`, `date`, `venue`, `cta`, `link`, `highlights.1`,
  `speakers.0.name`, `speakers.0.photo`, `photo`, `background`, `logo`, `partners.2`, `qr`,
  `award`, `recipient`, and so on per template.
- Each template declares its nudges in the registry (`nudges: { size: ['title'], accent: true,
  position: ['photo', 'background'] }`). The brief gains an optional `nudges` object:
  `{ size: { title: -1 | 0 | 1 }, accent: '<accent id>', position: { photo: 'top' | 'center' |
  'bottom' } }`. `rules.js` refuses a nudge a template does not declare, an accent outside the
  profile's palette, and anything the fit checks reject.
- Tests: every sample of every template tags every field it draws, and only those; with no
  nudges, the built HTML differs from today's only by `data-edit` attributes (and the goldens
  still pass); each declared nudge builds and passes the rules at both ends of its range.

### Studio

Layout at 1440 px (text sketch):

```
+------------------------------------------------------------------------------------+
| IEEE bar + site header                                                              |
+------------------------------------------------------------------------------------+
| Flyer > Event   [Undo] [Redo]            On brand                [Download v]      |
+-----------+------------------------------------------------------+-----------------+
| Looks     |                                                      | Selected:       |
| [thumb]   |            +---------------------------+             |  Title          |
| [thumb]*  |            |   the design, large,      |             |  [A-] [A+]      |
| [thumb]   |            |   hover outlines on what  |             |  Accent o o o   |
|           |            |   you can edit            |             |                 |
| Brief     |            +---------------------------+             |  (or the brief  |
| Images    |                   [ - 100% + ]                       |   form, when    |
|           |                                                      |   nothing is    |
|           |                                                      |   selected)     |
+-----------+------------------------------------------------------+-----------------+
```

- **Left rail**: Looks (treatment thumbnails, live), Brief (today's form, kept whole: the
  keyboard and power-user path), Images (today's uploads).
- **Canvas**: the selected treatment's iframe at fit-to-screen zoom, with zoom steps. Hover
  outlines every `[data-edit]` region (drawn by an overlay in the studio page, positioned from
  the iframe's element boxes, so nothing is injected into the piece's own styles).
- **Selecting**: click, or Tab through regions in reading order. The inspector on the right shows
  the element's controls; a small floating toolbar near the element repeats the main ones.
- **Text editing**: double-click or Enter edits in place (`contenteditable` on that element in
  the frame, plain text only); Enter or leaving the field commits it to the brief; the piece
  rebuilds (the existing 250 ms debounce) and the fit check runs. If it no longer fits, the
  region outlines in red with the check's own message and the change stays (the volunteer
  shortens it), exactly as the form behaves today.
- **Images**: Replace (the existing upload slot), Remove, position presets, drag the focus point
  on the canvas (the uploads' focal point, written to the brief as today).
- **Lists**: move earlier, move later, remove, add (speakers keep the protocol sort button).
- **Undo and redo**: a history of briefs (structured clones), coalescing typing into one step.
- **Download**: one menu, the formats the piece allows, through the existing export, refused with
  the reasons when the piece has problems.
- **Phones**: canvas full width; the Looks become a sideways strip; the inspector is a bottom
  sheet that opens on select.

## My calls (please check)

- Phase 1 is the flyer (event, panel, scene, person, award, recap) and the LinkedIn card; posters,
  certificates and slide covers get tags and the canvas in Phase 2, in the same branch, before the
  PR leaves draft. The flyer is the piece volunteers make most.
- One text-size step each way, about 10 percent, and only on headline fields; body copy stays
  fixed, because the templates' rhythm depends on it.
- The brief form stays complete and in the left rail; nothing is only editable on the canvas.
- The canvas outline and toolbar live in the studio page, never inside the piece's HTML, so an
  export cannot carry editor marks.

## Left to the builder

- Visual details within `docs/site-look.md` (glass toolbar, spring motion, both themes).
- The exact accent palettes per profile, taken from the profiles' existing tokens.
- How the overlay tracks element boxes (ResizeObserver plus the rebuild hook).
