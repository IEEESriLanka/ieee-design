// The master profile's treatments per piece and template, default first, with the ground
// each sets (which of the unit's logo files it takes) and a one-line note for the studio.
// New work in the IEEE palette; the drawing code is in engine/pieces/<piece>/. Every template
// has at least one light and one dark treatment. Plain ES module, no Node APIs.

/**
 * needsPhoto: the treatment draws the person's photo (on an event flyer, the event's photo: its
 * background image), so it is offered once one is added;
 * oneSpeaker: it is led by one speaker, so it is not offered for a slide that names two.
 * Concept treatments (concept: true) also carry variants (how many variations), idea (one line),
 * and needs: needsCutout (a transparent-background photo), needsPhotos (the least number of
 * recap photos), needsQuote (the brief's quote).
 * @typedef {{id: string, ground: 'light'|'dark', note: string, needsDate?: boolean, needsPhoto?: boolean, oneSpeaker?: boolean, concept?: true, variants?: number, idea?: string, needsCutout?: boolean, needsPhotos?: number, needsQuote?: boolean}} TreatmentMeta
 */

/** @type {Record<string, Record<string, TreatmentMeta[]>>} */
export const treatments = {
  flyer: {
    event: [
      { id: 'feature', ground: 'light', note: 'Pale grey ground with a soft blue glow, a strong title and a deep IEEE Blue card for the details.' },
      { id: 'block', ground: 'dark', note: 'An IEEE Blue top half carries the title; a white card on pale grey below holds the details.' },
      { id: 'calendar', ground: 'light', needsDate: true, note: 'Led by the date: a large calendar tile in IEEE Blue beside the title. Good when the date is the news.' },
      // Concepts (engine/pieces/flyer/concepts/), after the classic three; the note says what this template's render does.
      { id: 'spotlight', ground: 'dark', concept: true, variants: 4, idea: 'Light beams from above onto the title, on a dark ground lit by the theme\'s glow.', note: 'Light beams from above onto the title, on a dark ground lit by the theme\'s glow.' },
      { id: 'event-pass', ground: 'light', concept: true, variants: 4, idea: 'The flyer is a ticket: the title on a deep die-cut pass, the date and the QR on its perforated stub.', note: 'The flyer is a ticket: the title on a deep die-cut pass, the date and the QR on its perforated stub.' },
      { id: 'big-date-dark', ground: 'dark', needsDate: true, concept: true, variants: 4, idea: 'Giant date numerals are the hero on a dark ground lit by the theme\'s glow; the month and the title stand at their foot.', note: 'Giant date numerals are the hero on a dark ground lit by the theme\'s glow; the month and the title stand at their foot.' },
      { id: 'big-date-light', ground: 'light', needsDate: true, concept: true, variants: 4, idea: 'Giant date numerals are the hero on a white ground; the month and the title stand at their foot.', note: 'Giant date numerals are the hero on a white ground; the month and the title stand at their foot.' },
      { id: 'cover-story', ground: 'light', concept: true, variants: 4, idea: 'A magazine cover: the unit (or the kicker) as the masthead, the event\'s background image as the cover, the title as the cover lines and the date on a burst sticker.', note: 'A magazine cover: the unit (or the kicker) as the masthead, the event\'s background image as the cover, the title as the cover lines and the date on a burst sticker.' },
      { id: 'blueprint', ground: 'dark', concept: true, variants: 4, idea: 'A drawing sheet on a drafting grid: a construction drawing, the title measured by a dimension line and the facts in the title block. For technical workshops and build nights.', note: 'A drawing sheet on a drafting grid: a construction drawing, the title measured by a dimension line and the facts in the title block. For technical workshops and build nights.' },
      { id: 'route', ground: 'light', concept: true, variants: 4, idea: 'A trail map: a dashed route runs through the event\'s highlights (or its date, venue and call to action) to a ring that holds the date.', note: 'A trail map: a dashed route runs through the event\'s highlights (or its date, venue and call to action) to a ring that holds the date.' },
      { id: 'floating-cards', ground: 'light', concept: true, variants: 4, idea: 'Floating white cards on a softly lit tint: what to expect and how to register beside a deep feature card that carries the date.', note: 'Floating white cards on a softly lit tint: what to expect and how to register beside a deep feature card that carries the date.' },
      { id: 'photo-cover', ground: 'dark', needsPhoto: true, concept: true, variants: 4, idea: 'The event\'s photo (its background image) full bleed under a crisp deep title band, so no text sits on the photo. Add a background image to use it.', note: 'The event\'s photo (its background image) full bleed under a crisp deep title band, so no text sits on the photo. Add a background image to use it.' },
      { id: 'split', ground: 'dark', concept: true, variants: 4, idea: 'A strong diagonal split between the theme\'s two colours: the title above the edge, the date and the details below it.', note: 'A strong diagonal split between the theme\'s two colours: the title above the edge, the date and the details below it.' },
    ],
    person: [
      { id: 'portrait', ground: 'light', note: 'Pale grey ground, the person large on a soft blue disc, the name strong in Dark Blue.' },
      { id: 'stage', ground: 'dark', note: 'Dark Blue ground lit by an IEEE Blue glow, the person on an IEEE Blue panel, the name in white.' },
      { id: 'card', ground: 'light', note: 'The person on a white card with a hairline border, the talk set in a deep IEEE Blue band.' },
      // Concepts (engine/pieces/flyer/concepts/), after the classic three; the note says what this template's render does.
      { id: 'spotlight', ground: 'dark', concept: true, variants: 4, idea: 'Light beams from above onto the speaker, who stands in a halo on a lit stage.', note: 'Light beams from above onto the speaker, who stands in a halo on a lit stage.' },
      { id: 'cover-story', ground: 'light', concept: true, variants: 4, idea: 'A magazine cover: the speaker is the cover story, their photo the cover and their name the cover line, with the date on a burst sticker.', note: 'A magazine cover: the speaker is the cover story, their photo the cover and their name the cover line, with the date on a burst sticker.' },
      { id: 'split', ground: 'dark', concept: true, variants: 4, idea: 'A strong diagonal split between the theme\'s two colours: the speaker rises out of the edge, their name beside them, the talk and the date below.', note: 'A strong diagonal split between the theme\'s two colours: the speaker rises out of the edge, their name beside them, the talk and the date below.' },
      { id: 'halo-portrait', ground: 'dark', needsCutout: true, concept: true, variants: 4, idea: 'The speaker rises in a lit halo, wrapped by one ring arc, the year a giant outline behind. Needs a cut-out photo.', note: 'The speaker rises in a lit halo, wrapped by one ring arc, the year a giant outline behind. Needs a cut-out photo.' },
      { id: 'quote', ground: 'light', needsPhoto: true, needsQuote: true, concept: true, variants: 4, idea: 'The speaker\'s own words are the poster: a bold quote mark, the quote set large, the portrait beside it. Needs a photo and a short quote.', note: 'The speaker\'s own words are the poster: a bold quote mark, the quote set large, the portrait beside it. Needs a photo and a short quote.' },
    ],
    award: [
      { id: 'hero', ground: 'dark', note: 'Dark Blue ground with the award name as the hero in white, Dark Yellow rules and ring used sparingly.' },
      { id: 'feature', ground: 'light', note: 'Pale grey ground with the award name on a deep IEEE Blue feature card.' },
      { id: 'roll', ground: 'light', note: 'White cards with hairline borders, one per award, under a two-tone title. Good for several awards.' },
      // Concepts (engine/pieces/flyer/concepts/), after the classic three; the note says what this template's render does.
      { id: 'halo-portrait', ground: 'dark', needsCutout: true, concept: true, variants: 4, idea: 'The recipient rises in a lit halo, wrapped by one ring arc, the year a giant outline behind; the award name is the hero under it. Needs a cut-out photo.', note: 'The recipient rises in a lit halo, wrapped by one ring arc, the year a giant outline behind; the award name is the hero under it. Needs a cut-out photo.' },
      { id: 'gallery-wall', ground: 'light', needsPhoto: true, concept: true, variants: 4, idea: 'The recipient hangs in a frame on a gallery wall, named on a plate; the award name below is the hero. Needs the recipient\'s photo.', note: 'The recipient hangs in a frame on a gallery wall, named on a plate; the award name below is the hero. Needs the recipient\'s photo.' },
      { id: 'medal', ground: 'dark', concept: true, variants: 4, idea: 'The honour itself, drawn: a medal on its ribbon or a rosette in a burst of light; the award name is the hero.', note: 'The honour itself, drawn: a medal on its ribbon or a rosette in a burst of light; the award name is the hero.' },
    ],
    recap: [
      { id: 'wall', ground: 'dark', note: 'Full-bleed photo wall with a Dark Blue title tile top left.' },
      { id: 'caption', ground: 'light', note: 'A clean white heading with the title and thank-you line above a full-bleed photo wall.' },
      { id: 'band', ground: 'dark', note: 'Photo wall above an IEEE Blue band that carries the logo, the title and the date.' },
      // Concepts (engine/pieces/flyer/concepts/), after the classic three; the note says what this template's render does.
      { id: 'photo-cover', ground: 'dark', needsPhotos: 1, concept: true, variants: 4, idea: 'The first photo full bleed under a crisp deep title band, so no text sits on the photo. Needs at least one photo.', note: 'The first photo full bleed under a crisp deep title band, so no text sits on the photo. Needs at least one photo.' },
      { id: 'photo-wall', ground: 'dark', needsPhotos: 3, concept: true, variants: 4, idea: 'The photos fill the flyer in justified rows, with the title as one tile of the wall. Needs at least three photos.', note: 'The photos fill the flyer in justified rows, with the title as one tile of the wall. Needs at least three photos.' },
      { id: 'contact-sheet', ground: 'light', needsPhotos: 3, concept: true, variants: 4, idea: 'A photographer\'s contact sheet: the event on two film strips, the pick ringed in grease pencil. Needs at least three photos.', note: 'A photographer\'s contact sheet: the event on two film strips, the pick ringed in grease pencil. Needs at least three photos.' },
    ],
  },
  poster: {
    event: [
      { id: 'feature', ground: 'light', note: 'Pale grey ground with a soft blue glow, the agenda on a white hairline card and the details on a deep IEEE Blue card.' },
      { id: 'block', ground: 'dark', note: 'An IEEE Blue top carries the title; the agenda and the details sit side by side on white cards on pale grey below.' },
      { id: 'calendar', ground: 'light', needsDate: true, note: 'Led by the date: a large calendar tile in IEEE Blue beside the title, the agenda on hairline rules below.' },
    ],
  },
  // Certificates: the unit logo top centre or top left, and the signatures always on white,
  // so a scanned signature is never on a coloured ground.
  certificate: {
    participation: [
      { id: 'sheet', ground: 'light', note: 'Pale grey inside a hairline frame with soft blue glows, the name strong in Dark Blue, the signatures on a white card.' },
      { id: 'band', ground: 'dark', note: 'A deep IEEE Blue band down the left carries the reversed logo; the words and signatures sit centred on white.' },
    ],
    appreciation: [
      { id: 'sheet', ground: 'light', note: 'Pale grey inside a hairline frame with soft blue glows, the name strong in Dark Blue, the signatures on a white card.' },
      { id: 'band', ground: 'dark', note: 'A deep IEEE Blue band down the left carries the reversed logo; the words and signatures sit centred on white.' },
    ],
    award: [
      { id: 'sheet', ground: 'light', note: 'Pale grey inside a hairline frame, the award name as the title in IEEE Blue above the recipient, who is the hero.' },
      { id: 'band', ground: 'dark', note: 'A deep IEEE Blue band down the left carries the reversed logo; the award name and the recipient sit centred on white.' },
    ],
  },
  // LinkedIn cards: the unit logo top left, the words on the left and any photo on the right,
  // everything 60 px inside the edges.
  linkedin: {
    event: [
      { id: 'feature', ground: 'light', note: 'Pale grey ground with a soft blue glow, a strong title on the left and a deep IEEE Blue card for the details.' },
      { id: 'block', ground: 'dark', note: 'An IEEE Blue top carries the title; a pale grey sheet below holds the details and the button.' },
      { id: 'calendar', ground: 'light', needsDate: true, note: 'Led by the date: a calendar tile in IEEE Blue beside the title. Good when the date is the news.' },
    ],
    person: [
      { id: 'portrait', ground: 'light', note: 'Pale grey ground, the person in a circle or on a soft blue disc on the right, the name strong in Dark Blue.' },
      { id: 'stage', ground: 'dark', note: 'Dark Blue ground lit by an IEEE Blue glow, the person on an IEEE Blue panel, the name in white.' },
    ],
    award: [
      { id: 'hero', ground: 'dark', note: 'Dark Blue ground with the award name as the hero in white and Dark Yellow rules used sparingly.' },
      { id: 'feature', ground: 'light', note: 'Pale grey ground, the recipient on the left and the award name on a deep IEEE Blue feature card.' },
    ],
    announcement: [
      { id: 'feature', ground: 'light', note: 'Pale grey ground with the headline strong in Dark Blue and the body and button on a deep IEEE Blue card.' },
      { id: 'block', ground: 'dark', note: 'An IEEE Blue ground with two rings: the headline in white, one line of body and a white button.' },
    ],
  },
  // Slide covers: the unit logo and its lockup line top left, everything 80 px inside the
  // edges; a light cover for a bright screen and a dark one for a dim room.
  slide: {
    talk: [
      { id: 'feature', ground: 'light', note: 'Pale grey ground with a soft blue glow, the title strong in Dark Blue and the speaker on a deep IEEE Blue card. Clear on a bright screen.' },
      { id: 'glow', ground: 'dark', note: 'Dark Blue ground lit by an IEEE Blue glow, a Cyan and a pale blue ring at the right edge, the title in white over the speaker line. Holds up in a dim room.' },
      { id: 'speaker', ground: 'light', needsPhoto: true, oneSpeaker: true, note: 'Led by the speaker: their photo in a circle or on a soft blue disc on the right, the name strong in Dark Blue beside the title.' },
    ],
  },
};
