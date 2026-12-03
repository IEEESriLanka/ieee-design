// The master profile's treatments per piece and template, default first, with the ground
// each sets (which of the unit's logo files it takes) and a one-line note for the studio.
// New work in the IEEE palette; the drawing code is in engine/pieces/<piece>/. Every template
// has at least one light and one dark treatment. Plain ES module, no Node APIs.

/** @typedef {{id: string, ground: 'light'|'dark', note: string, needsDate?: boolean}} TreatmentMeta */

/** @type {Record<string, Record<string, TreatmentMeta[]>>} */
export const treatments = {
  flyer: {
    event: [
      { id: 'feature', ground: 'light', note: 'Pale grey ground with a soft blue glow, a strong title and a deep IEEE Blue card for the details.' },
      { id: 'block', ground: 'dark', note: 'An IEEE Blue top half carries the title; a white card on pale grey below holds the details.' },
      { id: 'calendar', ground: 'light', needsDate: true, note: 'Led by the date: a large calendar tile in IEEE Blue beside the title. Good when the date is the news.' },
    ],
    person: [
      { id: 'portrait', ground: 'light', note: 'Pale grey ground, the person large on a soft blue disc, the name strong in Dark Blue.' },
      { id: 'stage', ground: 'dark', note: 'Dark Blue ground lit by an IEEE Blue glow, the person on an IEEE Blue panel, the name in white.' },
      { id: 'card', ground: 'light', note: 'The person on a white card with a hairline border, the talk set in a deep IEEE Blue band.' },
    ],
    award: [
      { id: 'hero', ground: 'dark', note: 'Dark Blue ground with the award name as the hero in white, Dark Yellow rules and ring used sparingly.' },
      { id: 'feature', ground: 'light', note: 'Pale grey ground with the award name on a deep IEEE Blue feature card.' },
      { id: 'roll', ground: 'light', note: 'White cards with hairline borders, one per award, under a two-tone title. Good for several awards.' },
    ],
    recap: [
      { id: 'wall', ground: 'dark', note: 'Full-bleed photo wall with a Dark Blue title tile top left.' },
      { id: 'caption', ground: 'light', note: 'A clean white heading with the title and thank-you line above a full-bleed photo wall.' },
      { id: 'band', ground: 'dark', note: 'Photo wall above an IEEE Blue band that carries the logo, the title and the date.' },
    ],
  },
  poster: {
    event: [
      { id: 'feature', ground: 'light', note: 'Pale grey ground with a soft blue glow, the agenda on a white hairline card and the details on a deep IEEE Blue card.' },
      { id: 'block', ground: 'dark', note: 'An IEEE Blue top carries the title; the agenda and the details sit side by side on white cards on pale grey below.' },
      { id: 'calendar', ground: 'light', needsDate: true, note: 'Led by the date: a large calendar tile in IEEE Blue beside the title, the agenda on hairline rules below.' },
    ],
  },
  certificate: {},
  linkedin: {},
  slide: {},
};
