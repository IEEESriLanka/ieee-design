// The Section's treatments per piece and template, default first, with the ground each sets
// (which identifier file it takes) and a one-line note for the studio. The flyer ids and
// notes are ieee.lk TREATMENTS and TREATMENT_NOTES (handbook/flyer/templates.mjs); the
// poster, certificate, LinkedIn card and slide cover treatments are new in the same look. The drawing code is in engine/pieces/<piece>/.
// Plain ES module, no Node APIs.

/**
 * needsPhoto: the treatment draws the person's photo, so it is offered once one is added;
 * oneSpeaker: it is led by one speaker, so it is not offered for a slide that names two.
 * @typedef {{id: string, ground: 'light'|'dark', note: string, needsDate?: boolean, needsPhoto?: boolean, oneSpeaker?: boolean}} TreatmentMeta
 */

/** @type {Record<string, Record<string, TreatmentMeta[]>>} */
export const treatments = {
  flyer: {
    event: [
      { id: 'navy', ground: 'dark', note: 'Navy ground with one blue bloom, like Call for Volunteers 2027.' },
      { id: 'light', ground: 'light', note: 'Pale Section wash with a details card and the blue footer strip, like the AGM and Taj flyers.' },
      { id: 'date', ground: 'dark', needsDate: true, note: 'Led by the date: the day is the biggest thing on the page. Good when the date is the news.' },
    ],
    person: [
      { id: 'spotlight', ground: 'dark', note: 'The whole flyer is the ExCom blue gradient, with the cut-out large and the name in two tones.' },
      { id: 'card', ground: 'light', note: 'Light ground with the person on an ExCom gradient card, like the Executive Committee line-up.' },
      { id: 'halo', ground: 'dark', note: 'Navy poster with a blue halo and a gold ring, like the R10 2027 appointment posters.' },
    ],
    award: [
      { id: 'navy-gold', ground: 'dark', note: 'Navy and gold, with the award name as the hero, like the R10 appointment posters.' },
      { id: 'light-band', ground: 'light', note: 'Light ground with the award name across a dark band edged in gold.' },
      { id: 'frame', ground: 'light', note: 'Pale ground with a white card, like Achievement Series 03.' },
    ],
    recap: [
      { id: 'wall', ground: 'dark', note: 'Full-bleed photo wall with the title tile top left and the Section logo only.' },
      { id: 'band', ground: 'dark', note: 'Photo wall above a navy band that carries the title and the thank-you line.' },
      { id: 'thanks', ground: 'light', note: 'A big thank-you over a full-bleed photo wall on the light ground.' },
    ],
  },
  poster: {
    event: [
      { id: 'navy', ground: 'dark', note: 'Navy ground with one blue bloom, the agenda on hairline rules and the details in a navy panel, like Call for Volunteers 2027.' },
      { id: 'light', ground: 'light', note: 'Pale Section wash with the agenda on a white card, the details on a deep IEEE Blue card and the blue footer strip.' },
      { id: 'programme', ground: 'dark', note: 'A navy masthead carries the title; the agenda leads on the pale ground below, beside the date and the QR code.' },
    ],
  },
  // Certificates: the horizontal identifier top centre (the guide's placement for certificates),
  // and the signatures always on white, so a scanned signature is never on a coloured ground.
  certificate: {
    participation: [
      { id: 'classic', ground: 'light', note: 'White paper inside a fine double rule in navy and IEEE Blue, the identifier top centre and the name as the hero.' },
      { id: 'navy', ground: 'dark', note: 'A navy panel lit by one blue bloom carries the identifier and the name; the signatures sit on white under a gold rule.' },
    ],
    appreciation: [
      { id: 'classic', ground: 'light', note: 'White paper inside a fine double rule in navy and IEEE Blue, the identifier top centre and the name as the hero.' },
      { id: 'navy', ground: 'dark', note: 'A navy panel lit by one blue bloom carries the identifier and the name; the signatures sit on white under a gold rule.' },
    ],
    award: [
      { id: 'classic', ground: 'light', note: 'White paper inside a fine double rule, the award name as the title in IEEE Blue above the recipient, who is the hero.' },
      { id: 'navy', ground: 'dark', note: 'Navy and gold: the award name in gold above the recipient in white, the signatures on white under a gold rule.' },
    ],
  },
  // LinkedIn cards: the horizontal identifier top left, the words on the left and any photo
  // on the right, everything 60 px inside the edges.
  linkedin: {
    event: [
      { id: 'navy', ground: 'dark', note: 'Navy ground with one blue bloom, the title on the left and the details in a navy panel beside it.' },
      { id: 'light', ground: 'light', note: 'Pale Section wash with a strong uppercase title, the details on a white card and the blue footer strip.' },
      { id: 'date', ground: 'dark', needsDate: true, note: 'Led by the date: the day large in blue beside the title. Good when the date is the news.' },
    ],
    person: [
      { id: 'arch', ground: 'dark', note: 'The cut-out in an ExCom gradient arch on the right, the name in two tones on the dark ground beside it.' },
      { id: 'card', ground: 'light', note: 'Light ground with the person on an ExCom gradient card, like the Executive Committee line-up, the name in two tones.' },
    ],
    award: [
      { id: 'navy-gold', ground: 'dark', note: 'Navy and gold, with the award name as the hero in gold and the photo in a gold ring.' },
      { id: 'light-band', ground: 'light', note: 'Light ground with the award name across a dark band edged in gold, the recipient above it.' },
    ],
    announcement: [
      { id: 'navy', ground: 'dark', note: 'Navy ground with one blue bloom: a short headline, one line of body and the call to action in gold.' },
      { id: 'light', ground: 'light', note: 'Pale Section wash with the headline in deep blue, one line of body, a blue button and the footer strip.' },
    ],
  },
  // Slide covers: the horizontal identifier top left, everything 80 px inside the edges; a
  // dark cover for a dim room and a light one for a bright screen.
  slide: {
    talk: [
      { id: 'navy', ground: 'dark', note: 'Navy ground with two soft blue blooms, the title large in white and the speaker under a gold rule. Holds up in a dim room.' },
      { id: 'light', ground: 'light', note: 'Pale Section wash with the title in deep blue and the speaker on a navy feature band across the foot. Clear on a bright screen.' },
      { id: 'speaker', ground: 'dark', needsPhoto: true, oneSpeaker: true, note: 'Led by the speaker: their cut-out on the ExCom gradient on the right, the name in two tones beside the title.' },
    ],
  },
};
