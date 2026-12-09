# Flyer concept decisions

Sachintha reviewed the comp sheet (all 15 concepts in `yp`, `wie`, `sight` and `lm`) on
2026-12-09 and kept every concept. The kept list is the input to Part 2 (concepts in the
engine).

| concept | decision | detail | date |
|---|---|---|---|
| spotlight | keep | | 2026-12-09 |
| event-pass | keep | | 2026-12-09 |
| big-date | keep | | 2026-12-09 |
| cover-story | keep | | 2026-12-09 |
| blueprint | keep | | 2026-12-09 |
| route | keep | | 2026-12-09 |
| floating-cards | keep | | 2026-12-09 |
| photo-cover | keep | | 2026-12-09 |
| split | keep | | 2026-12-09 |
| halo-portrait | keep | | 2026-12-09 |
| quote | keep | | 2026-12-09 |
| gallery-wall | keep | | 2026-12-09 |
| medal | keep | | 2026-12-09 |
| photo-wall | keep | | 2026-12-09 |
| contact-sheet | keep | | 2026-12-09 |

## Polish pass (done 2026-12-09)

- Teal 3.95:1: fixed in spotlight, big-date (dark) and blueprint. Every glow, beam and face stop under type that fails white (teal's glow-dark-0, border-dark, primary) is held to the dark glow's core (`whiteStops`); echo and grid lines behind type use the surface shade. Teal's on-dark type fails AA on its glow, so it turns white there (`softInk`). New test covers all five themes.
- spotlight: the tapering green beam rim is gone and the second colour now draws the stage floor line; the logo is 72 px high; the big sparkle takes the third, else the second, whichever shows on the beam (WIE green, SIGHT orange).
- route: the sparkle that clipped the VENUE label moved up to (1008, 556).
- split: the edge band is 30 px (was 18) and its echo 10 px (was 6).
- blueprint: a vertical dimension label steps down in size and then keeps its first part ("2.00 PM"), so the line never runs through it.
- medal: in the left-aligned variants "Also honoured" stands on its own line and the honours wrap under it.
- photo-wall: contour rings leave out the box the date and title stand in.
- quote: the YP left layout's event label sits 18 px lower, clear of the portrait ring.
- Teal and WIE accents: WIE sparkles in halo, medal and photo-wall now take the green second (6.0:1 on the deep) instead of white. Left as is: teal has no third colour of its own, and no teal colour holds 3:1 on its deep, so its sparkles stay white; teal's two-tone titles on a lit glow stay one tone (on-dark falls to 3.8:1, white is the only ink that holds).
- Teal contrast on the remaining glows (second round): cover-story, event-pass, floating-cards, photo-wall, route and big-date (light) now hold AA on every glow, ring and contour behind type (`whiteStops`, `softInk`, `lineBehind`, deep masthead and title tone in teal); contact-sheet needed nothing (the scan hit was the film's own colour).
