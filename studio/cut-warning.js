// What a full piece left out, in the volunteer's words. A piece may mark lines it can do without
// (data-cut, data-cut-field); when its copy does not fit, the page script (engine/pieces/index.js)
// leaves them out before shrinking anything and records their fields on the body (data-cut).
// The studio never drops a volunteer's text silently: this turns that record into a warning for
// the treatment, worth a look but never a refusal.

/** An award row with a name or a recipient (blank rows draw nothing). */
const hasAward = (a) => Boolean(a && (String(a.award ?? '').trim() || String(a.recipient ?? '').trim()));

/** Each field a piece may leave out, as the volunteer knows it, with what they typed. */
const FIELDS = {
  link: (b) => ['the link', b.link],
  kicker: (b) => ['the kicker', b.kicker ?? (b.template === 'award' ? 'Congratulations' : '')],
  // Joined as the card joins them, with a middle dot.
  awardingBody: (b) => ['the awarding body and year', [b.awardingBody, b.year].filter(Boolean).join(' \u00B7 ')],
  eventTitle: (b) => ['the event title', b.eventTitle],
  event: (b) => ['the date, time and venue', [b.date, b.time, b.venue].filter(Boolean).join(', ')],
  // The other honours on an award flyer, each as the card sets it: "award, recipient". The hero is
  // the first award with a name or a recipient (concepts/awards.js awardOf), so blank rows go first.
  awards: (b) => ['the other awards', (Array.isArray(b.awards) ? b.awards : []).filter(hasAward).slice(1).map((a) => [a.award, a.recipient].filter(Boolean).join(', ')).join('; ')],
  // The title under the award name on an award concept (the brief's title, when it is not the hero itself).
  title: (b) => ['the title line', b.title],
  lead: (b) => ['the words before the award', b.lead ?? 'on receiving the'],
};

/** "a", "a and b", "a, b and c". */
const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

/** The fields a concept look may leave out by design (its row's omits), as the volunteer knows them. */
const OMITTED = { affiliation: 'the affiliation', highlights: 'the highlights', topicLabel: 'the topic label' };

/** Whether the brief sets a field: text with something in it, or a list with a filled line. */
const isSet = (v) => (Array.isArray(v) ? v.some((x) => String(x ?? '').trim()) : Boolean(String(v ?? '').trim()));

/**
 * The line a concept card adds when its look leaves out fields the volunteer filled in, or ''
 * when it leaves out none of theirs. Said up front, so no text is dropped silently.
 * @param {string[]|undefined} omits the treatment row's omits (engine/profiles/ieee-master/treatments.js)
 * @param {object} brief
 * @returns {string}
 */
export function omitsNote(omits, brief) {
  const named = (Array.isArray(omits) ? omits : []).filter((f) => isSet(brief?.[f])).map((f) => OMITTED[f] ?? `the ${f}`);
  return named.length ? `This look leaves out: ${list(named)}.` : '';
}

/**
 * The warning for the lines a treatment left out, or '' when it left out none.
 * @param {string} recorded the frame's body[data-cut]: field ids, space separated, in the order cut
 *   (a line that shows two fields records both, "eventTitle event")
 * @param {object} brief the brief the treatment was built from
 * @param {string} noun the piece as it reads in a sentence (registry.js noun, "LinkedIn card")
 * @returns {string}
 */
export function cutWarning(recorded, brief, noun) {
  const ids = String(recorded ?? '').split(/\s+/).filter(Boolean);
  if (!ids.length) return '';
  const named = [...new Set(ids)].map((id) => {
    const [label, value] = FIELDS[id]?.(brief) ?? [`the ${id} line`, ''];
    return value ? `${label} (${value})` : label;
  });
  return `To fit, the ${noun} left out: ${list(named)}. Shorten the copy to keep ${named.length === 1 ? 'it' : 'them'}.`;
}
