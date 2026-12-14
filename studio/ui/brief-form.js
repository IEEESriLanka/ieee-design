// The brief as a form: the opener (paste a brief, or start a blank one per piece and
// template), the toolbar (profile, size, typeface) and the template's fields, so small
// changes need no chatbot. Edits change the studio's brief in place and call back.

import schema from '../../engine/brief.schema.json' with { type: 'json' };
import { briefFromFragment, TEMPLATES, PIECES as BRIEF_PIECES } from '../../engine/brief.js';
import { deckFromFragment, isDeckMarkdown, parseDeck } from '../../engine/deck.js';
import { documentFromFragment, parseDocument } from '../../engine/document.js';
import { DOCUMENTS } from '../../engine/documents/registry.js';
import { hasDocumentBuilder } from '../../engine/documents/index.js';
import { FONTS } from '../../engine/fonts.js';
import { ACCENT_IDS, UNIT_THEME_IDS, MASTER_ACCENTS } from '../../engine/profiles/ieee-master/accents.js';
import { PIECES, sizeIds } from '../../engine/pieces/registry.js';
import { MAX_AGENDA, MAX_AWARDS, MAX_HIGHLIGHTS, MAX_SIGNATURES, QUOTE_MAX, isSpeakerFlyer, speakerLimit, speakerOrderRank, speakersOutOfProtocol } from '../../engine/rules.js';
import { esc } from './html.js';


export const SECTION = 'ieee-sri-lanka-section';
const PROFILE_OPTIONS = [
  ['ieee-master', 'IEEE master: any IEEE unit, with its own logo', 'IEEE master (any unit)'],
  [SECTION, 'IEEE Sri Lanka Section: the Section\'s own work only', 'IEEE Sri Lanka Section'],
];
/** The profile as the page names it. */
export const profileName = (id) => (id === SECTION ? 'IEEE Sri Lanka Section profile' : 'IEEE master profile');
/**
 * Every piece of the brief format. The studio draws those in engine/pieces/registry.js and
 * names them from it; a piece of the format with no entry there yet would be listed as coming
 * later under its id.
 */
const isReady = (piece) => Object.hasOwn(PIECES, piece);
const PIECE_NAMES = Object.fromEntries(BRIEF_PIECES.map((id) => [id, isReady(id) ? PIECES[id].name : id]));

/** Image fields have their own controls (uploads.js); photoOnGradient and backgroundStyle sit with their images. */
const NOT_FIELDS = new Set(['logo', 'logos', 'partners', 'photo', 'photos', 'qr', 'background', 'backgroundStyle', 'photoOnGradient']);

/** Label, hint and control per field. kind: text (default), long, lines, awards; max: a long field's most characters. */
const FIELDS = {
  kicker: { label: 'Kicker', hint: 'The small label above the title, such as Workshop.' },
  title: { label: 'Title' },
  accent: { label: 'Accent', hint: 'A second part of the title in the accent colour, such as the year.' },
  description: { label: 'Description', hint: 'One or two lines under the title.', kind: 'long' },
  highlights: { label: 'Highlights', hint: 'Up to four short points, one per line.', kind: 'lines' },
  date: { label: 'Date', hint: 'Such as Saturday, 13 March 2027.' },
  time: { label: 'Time', hint: 'Such as 9.30 am to 1.00 pm.' },
  venue: { label: 'Venue' },
  cta: { label: 'Call to action', hint: 'Such as Register by 6 March.' },
  link: { label: 'Link', hint: 'A short web address, shown as text.' },
  name: { label: 'Name', hint: 'Exactly as the person writes it.' },
  role: { label: 'Role' },
  affiliation: { label: 'Affiliation', hint: 'The line under the role.' },
  topic: { label: 'Topic', hint: 'The talk title.', kind: 'long' },
  topicLabel: { label: 'Topic label', hint: 'Shown above the topic. Leave empty for Speaking on.' },
  eventTitle: { label: 'Event', hint: 'The event the person speaks at.' },
  year: { label: 'Year' },
  quote: { label: 'Quote', hint: `A short line from the speaker, up to ${QUOTE_MAX} characters. The Quote look sets it large.`, kind: 'long', max: QUOTE_MAX },
  awards: { label: 'Awards', kind: 'awards' },
  lead: { label: 'Lead line', hint: 'Between the recipient and the award name. Leave empty for on receiving the.' },
  awardingBody: { label: 'Awarding body', hint: 'Who gives the award.' },
  citation: { label: 'Citation', hint: 'What the award recognises.', kind: 'long' },
  headline: { label: 'Headline', hint: 'The thank-you word. Leave empty for Thank you.' },
  thanks: { label: 'Thank-you line', kind: 'long' },
  partnersLabel: { label: 'Partner band label', hint: 'Shown above the partner logos, such as With thanks to.' },
  agenda: { label: 'Agenda', kind: 'agenda' },
  agendaTitle: { label: 'Agenda label', hint: 'Shown above the agenda. Leave empty for Programme.' },
  recipient: { label: 'Recipient', hint: 'Exactly as the person or team writes it. The biggest words on the page.' },
  award: { label: 'Award name', hint: 'The award, which titles the certificate. Name what it recognises, never a prize.' },
  issuer: { label: 'Issued by', hint: 'The issuing unit, in the foot of the page.' },
  certificateId: { label: 'Certificate ID', hint: 'Printed small in the foot, such as SLS-2027-0142.' },
  signatures: { label: 'Signatures', kind: 'signatures' },
  subtitle: { label: 'Subtitle', hint: 'One line under the title.', kind: 'long' },
  speakers: { label: 'Speakers', kind: 'speakers' },
  unit: { label: 'Unit', hint: 'The unit giving the talk, such as IEEE Student Branch, Example University.' },
};
/** Where a piece reads a field differently, its own label and hint. */
const PIECE_FIELDS = {
  certificate: {
    lead: { label: 'Lead line', hint: 'Above the recipient\'s name. Leave empty for Presented to.' },
    citation: { label: 'Reason', hint: 'One or two lines on what the certificate is for.', kind: 'long' },
    eventTitle: { label: 'Event or programme', hint: 'Where it was earned.' },
  },
  // A card in a feed is read at half size: few words.
  linkedin: {
    title: { label: 'Title', hint: 'A few words. On an announcement, the headline, such as Nominations are open.' },
    description: { label: 'Body line', hint: 'One line under the headline.', kind: 'long' },
    recipient: { label: 'Recipient', hint: 'Exactly as the person or team writes it, set above the award name.' },
    award: { label: 'Award name', hint: 'The hero of the card. Name what it recognises, never a prize.' },
  },
  // Read from the back of a room: few words.
  slide: {
    title: { label: 'Talk title', hint: 'The hero of the slide. Three lines at most beside a photo.' },
    eventTitle: { label: 'Event', hint: 'The event the talk is part of.' },
    unit: { label: 'Unit', hint: 'The unit giving the talk. On a master slide it is set beside your logo after a dividing line; on a Section slide, over the event.' },
  },
};
const fieldSpec = (brief, field) => PIECE_FIELDS[brief.piece]?.[field] ?? FIELDS[field] ?? { label: titleCase(field) };

const titleCase = (s) => s[0].toUpperCase() + s.slice(1);
export const pieceTitle = (brief) => `${titleCase(brief.template)} ${PIECES[brief.piece]?.noun ?? brief.piece}`;

// ------------------------------------------------------------------ opener

/**
 * Reads what a volunteer pasted: the brief's JSON, a design.ieee.lk link, or the code after
 * #brief=. Never throws.
 * @returns {{brief: object|null, error: string|null}}
 */
export function readPasted(text) {
  const t = String(text ?? '').trim();
  if (!t) return { brief: null, doc: null, deck: null, error: 'Paste the brief, Markdown document or slide deck your AI assistant gave you, or its design.ieee.lk link.' };
  const deckAt = t.search(/#deckz?=/);
  if (deckAt >= 0) {
    const r = deckFromFragment(t.slice(deckAt));
    return r.deck ? { brief: null, doc: null, deck: r.deck, markdown: r.markdown, error: null } : { brief: null, doc: null, deck: null, error: r.error };
  }
  const docAt = t.search(/#docz?=/);
  if (docAt >= 0) {
    const r = documentFromFragment(t.slice(docAt));
    return r.doc ? { brief: null, doc: r.doc, deck: null, markdown: r.markdown, error: null } : { brief: null, doc: null, deck: null, error: r.error };
  }
  if (t.startsWith('---')) {
    if (isDeckMarkdown(t)) {
      const r = parseDeck(t);
      return r.ok ? { brief: null, doc: null, deck: r.deck, markdown: t, error: null } : { brief: null, doc: null, deck: null, error: r.errors.join('; ') };
    }
    const r = parseDocument(t);
    return r.ok ? { brief: null, doc: r.doc, deck: null, markdown: t, error: null } : { brief: null, doc: null, deck: null, error: r.errors.join('; ') };
  }
  const at = t.indexOf('#brief=');
  if (at >= 0) return { ...briefFromFragment(t.slice(at)), doc: null, deck: null };
  if (t.startsWith('{')) {
    try {
      return { brief: JSON.parse(t), doc: null, deck: null, error: null };
    } catch {
      return { brief: null, doc: null, deck: null, error: 'That is not a complete brief. Copy all of it, from the first { to the last }, and paste it again.' };
    }
  }
  const r = briefFromFragment(`#brief=${t}`);
  return r.brief ? { ...r, doc: null, deck: null } : { brief: null, doc: null, deck: null, error: 'That does not look like a brief, document or slide deck. Paste the JSON, the Markdown with --- front matter, or the whole link.' };
}

/**
 * @param {HTMLElement} root
 * @param {{error?: string|null, details?: string[], canCancel?: boolean}} state
 * @param {{onOpen: (brief: object) => void, onOpenDocument?: (doc: object) => void, onBlank: (brief: object) => void, onBlankDocument?: (doc: object) => void, onCancel: () => void}} hooks
 */
export function renderOpener(root, { error = null, details = [], canCancel = false }, { onOpen, onOpenDocument, onOpenDeck, onBlank, onBlankDocument, onBlankDeck, onCancel }) {
  const pieceOptions = Object.entries(PIECE_NAMES)
    .map(([id, name]) => `<option value="${id}"${isReady(id) ? '' : ' disabled'}>${esc(name)}${isReady(id) ? '' : ' (coming later)'}</option>`).join('');
  const docOptions = Object.values(DOCUMENTS)
    .map((d) => {
      const ready = hasDocumentBuilder(d.id);
      return `<option value="${d.id}"${ready ? '' : ' disabled'}>${esc(d.name)}${ready ? '' : ' (coming next)'}</option>`;
    }).join('');
  const templateOptions = (piece) => TEMPLATES[piece].map((t) => `<option value="${t}">${esc(titleCase(t))}</option>`).join('');
  const profileOptions = PROFILE_OPTIONS.map(([id, name]) => `<option value="${id}">${esc(name)}</option>`).join('');
  root.innerHTML = `${error ? `<div class="panel panel-refuse opener-error" role="alert">
      <h2 class="panel-title">This design did not open</h2>
      <p>${esc(error)}</p>
      ${details.length ? `<ul class="issues">${details.map((d) => `<li class="issue refuse"><span class="issue-text">${esc(d)}</span></li>`).join('')}</ul>` : ''}
    </div>` : ''}
    <div class="opener-grid">
      <section class="card open-paste" aria-labelledby="paste-title">
        <h2 class="card-title" id="paste-title">Open a brief or document</h2>
        <p class="card-lead">Your AI assistant gives you a design.ieee.lk link that opens here. When the brief or Markdown document is too long for a link, paste it below.</p>
        <label class="field-label" for="paste">Paste a brief</label>
        <textarea id="paste" class="input paste-box" rows="7" spellcheck="false" aria-describedby="paste-hint paste-error" placeholder='{"v": 1, ...} or ---\nprofile: ieee-master\ndocument: letter\n---'></textarea>
        <p class="field-hint" id="paste-hint">A graphic brief's JSON, a Markdown document with --- front matter, or the whole link.</p>
        <p class="field-error" id="paste-error" role="status"></p>
        <div class="row-actions">
          <button type="button" class="btn btn-primary" data-open-pasted>Open this brief</button>
          ${canCancel ? '<button type="button" class="btn btn-quiet" data-cancel>Back to the current design</button>' : ''}
        </div>
      </section>
      <section class="card open-blank" aria-labelledby="blank-title">
        <h2 class="card-title" id="blank-title">Start from a blank brief</h2>
        <p class="card-lead">Pick a graphic piece or a multi-page vector PDF document, then fill in the words and add your images.</p>
        <div class="field"><label class="field-label" for="blank-piece">Graphic piece</label><select id="blank-piece" class="input">${pieceOptions}</select></div>
        <div class="field"><label class="field-label" for="blank-template">Template</label><select id="blank-template" class="input">${templateOptions('flyer')}</select></div>
        <div class="field"><label class="field-label" for="blank-profile">Brand profile</label><select id="blank-profile" class="input" aria-describedby="blank-profile-hint">${profileOptions}</select>
          <p class="field-hint" id="blank-profile-hint">Student branches, chapters and affinity groups use the IEEE master profile with their own logo.</p></div>
        <div class="row-actions"><button type="button" class="btn btn-secondary" data-start-blank>Start a blank brief</button></div>
        <div class="opener-doc-starter">
          <h3 class="slot-title">Or start a multi-page PDF document or 16:9 slide deck</h3>
          <div class="field"><label class="field-label" for="blank-doc-type">Document type</label><select id="blank-doc-type" class="input">${docOptions}</select></div>
          <div class="row-actions">
            <button type="button" class="btn btn-secondary" data-start-blank-doc>Start a blank document</button>
            <button type="button" class="btn btn-secondary" data-start-blank-deck>Start a blank slide deck</button>
          </div>
        </div>
      </section>
    </div>`;
  root.querySelector('[data-open-pasted]').addEventListener('click', () => {
    const r = readPasted(root.querySelector('#paste').value);
    if (r.deck && onOpenDeck) onOpenDeck(r.deck);
    else if (r.doc && onOpenDocument) onOpenDocument(r.doc);
    else if (r.brief) onOpen(r.brief);
    else root.querySelector('#paste-error').textContent = r.error;
  });
  // Each piece has its own templates.
  root.querySelector('#blank-piece').addEventListener('change', (e) => {
    root.querySelector('#blank-template').innerHTML = templateOptions(e.target.value);
  });
  root.querySelector('[data-start-blank]').addEventListener('click', () => {
    const piece = root.querySelector('#blank-piece').value;
    onBlank({
      v: 1,
      profile: root.querySelector('#blank-profile').value,
      piece,
      template: root.querySelector('#blank-template').value,
      // Only a piece with several sizes names one in the brief.
      ...(sizeIds(piece).length > 1 ? { size: sizeIds(piece)[0] } : {}),
    });
  });
  root.querySelector('[data-start-blank-doc]')?.addEventListener('click', () => {
    const documentType = root.querySelector('#blank-doc-type').value;
    const profile = root.querySelector('#blank-profile').value;
    onBlankDocument?.({
      v: 1,
      profile,
      document: documentType,
      title: documentType === 'letter' ? 'Official Letter' : `Untitled ${DOCUMENTS[documentType]?.name ?? documentType}`,
      ...(documentType === 'letter' ? { date: '', recipient: '', subject: '', salutation: 'Dear Sir/Madam,', valediction: 'Yours sincerely,' } : {}),
      body: '',
    });
  });
  root.querySelector('[data-start-blank-deck]')?.addEventListener('click', () => {
    const profile = root.querySelector('#blank-profile').value;
    onBlankDeck?.(`---\nv: 1\ndeck: true\nprofile: ${profile}\ntitle: Presentation Title\nsubtitle: Event or talk subtitle\n---\n\n## Agenda\nlayout: agenda\n\n- 01 | Introduction\n- 02 | Technical topic\n- 03 | Next steps\n\n## Key points\nlayout: bullets\n\n- First clear point.\n- Second clear point.\n\n## Thank you\nlayout: closing\nsubtitle: Questions and discussion.\n`);
  });
  root.querySelector('[data-cancel]')?.addEventListener('click', onCancel);
}

// ------------------------------------------------------------------ toolbar

/**
 * @param {HTMLElement} root
 * @param {object} brief
 * @param {object} profile
 * @param {{onProfile: (id: string) => void, onSize: (size: string) => void, onFont: (font: string|null) => void, onNew: () => void}} hooks
 *   The Brand rules button carries data-open-rules; main.js opens the panel for any such control.
 */
/**
 * The size control: a choice for a piece with several sizes (the flyer), else the one size
 * it is made at, shown so the volunteer knows what the download is.
 */
function sizeField(brief) {
  const sizes = Object.entries(PIECES[brief.piece].sizes);
  if (sizes.length === 1) {
    const [, one] = sizes[0];
    const what = one.mm ? `${one.mm[0]} x ${one.mm[1]} mm` : `${one.width} x ${one.height}`;
    return `<div class="tb-field seg">
      <span class="field-label" id="tb-size-label">Size</span>
      <p class="tb-size-one">${esc(one.label)} <small>${esc(what)}</small></p>
    </div>`;
  }
  const size = sizes.some(([id]) => id === brief.size) ? brief.size : sizes[0][0];
  return `<div class="tb-field seg">
      <span class="field-label" id="tb-size-label">Size</span>
      <div class="seg-options" role="radiogroup" aria-labelledby="tb-size-label">${sizes.map(([id, x]) => `<label class="seg-option"><input type="radio" name="tb-size" value="${id}"${id === size ? ' checked' : ''}><span>${esc(x.label)} <small>${x.width} x ${x.height}</small></span></label>`).join('')}</div>
    </div>`;
}

export function paletteSelectHtml(profileId, activePalette, id = 'tb-palette') {
  if (profileId !== 'ieee-master') return '';
  const current = ACCENT_IDS.includes(activePalette) ? activePalette : 'blue';
  const option = (key) => {
    const a = MASTER_ACCENTS[key];
    return `<option value="${key}"${key === current ? ' selected' : ''}>${esc(a.name)} (${esc(a.units)})</option>`;
  };
  const group = (label, ids) => `<optgroup label="${label}">${ids.map(option).join('')}</optgroup>`;
  const options = group('Chapters and societies', ACCENT_IDS.filter((k) => !UNIT_THEME_IDS.includes(k)))
    + group('Affinity groups and programmes', UNIT_THEME_IDS);
  return `<div class="tb-field">
      <label class="field-label" for="${id}">Unit colours</label>
      <select id="${id}" class="input">${options}</select>
    </div>`;
}

export function renderToolbar(root, brief, profile, hooks) {
  const font = profile.fonts.allowed.includes(brief.font) ? brief.font : profile.fonts.heading;
  const fontHint = 'Open Sans by default. Outfit or Poppins only to match an earlier piece in that face.';
  // Lora is for web page headings only, so a graphic never offers it.
  const faces = profile.fonts.allowed.filter((id) => id !== 'lora');
  const fontField = faces.length > 1 ? `<div class="tb-field">
      <label class="field-label" for="tb-font">Typeface</label>
      <select id="tb-font" class="input" aria-describedby="tb-font-hint">${faces.map((id) => `<option value="${id}"${id === font ? ' selected' : ''}>${esc(FONTS[id].family)}</option>`).join('')}</select>
      <p class="field-hint" id="tb-font-hint">${esc(fontHint)}</p>
    </div>` : '';
  const paletteField = paletteSelectHtml(profile.id, brief.palette, 'tb-palette');
  root.innerHTML = `<div class="tb-field">
      <label class="field-label" for="tb-profile">Profile</label>
      <select id="tb-profile" class="input">${PROFILE_OPTIONS.map(([id, , short]) => `<option value="${id}"${id === profile.id ? ' selected' : ''}>${esc(short)}</option>`).join('')}</select>
    </div>
    ${paletteField}
    ${sizeField(brief)}
    ${fontField}
    <div class="tb-actions">
      <button type="button" class="btn btn-secondary tb-rules" data-open-rules>Brand rules</button>
      <a class="btn btn-secondary editor-jump" href="#preview-area">See previews</a>
      <button type="button" class="btn btn-secondary" data-share-brief>Copy brief link</button>
      <button type="button" class="btn btn-secondary" data-new-brief>New brief</button>
    </div>
    <input id="brief-share" class="input" readonly hidden aria-label="Brief link">
    <p id="brief-share-status" class="field-hint" role="status"></p>`;
  root.querySelector('#tb-profile').addEventListener('change', (e) => hooks.onProfile(e.target.value));
  root.querySelector('#tb-palette')?.addEventListener('change', (e) => hooks.onPalette?.(e.target.value === 'blue' ? null : e.target.value));
  root.querySelectorAll('input[name="tb-size"]').forEach((r) => r.addEventListener('change', (e) => hooks.onSize(e.target.value)));
  root.querySelector('#tb-font')?.addEventListener('change', (e) => hooks.onFont(e.target.value === profile.fonts.heading ? null : e.target.value));
  root.querySelector('[data-new-brief]').addEventListener('click', hooks.onNew);
  root.querySelector('[data-share-brief]').addEventListener('click', hooks.onShare);
}

/**
 * The warning shown when a brief the assistant did not make for the Section is moved onto
 * the Section profile.
 * @param {string} arrivedWith the profile the brief arrived with
 * @param {string} current
 */
export function profileWarning(arrivedWith, current) {
  if (current !== SECTION || arrivedWith === SECTION) return '';
  return `<div class="panel panel-warn" role="status"><p><strong>Check this is the Section's own work.</strong> The Section look is only for the IEEE Sri Lanka Section itself and its own projects. Student branches, chapters, affinity groups and other units use the IEEE master profile with their own logo.</p></div>`;
}

// ------------------------------------------------------------------ fields

/** The template's fields, required first, from brief.schema.json's x-templates. */
function fieldsFor(brief) {
  const t = schema['x-templates']?.[brief.piece]?.[brief.template] ?? { required: [], optional: [] };
  const required = t.required.filter((f) => !NOT_FIELDS.has(f));
  const optional = t.optional.filter((f) => !NOT_FIELDS.has(f));
  return { required, optional };
}

/** A field's label, hint and input as HTML (exported for the tests). */
export function control(field, brief, required) {
  const spec = fieldSpec(brief, field);
  const id = `f-${field}`;
  const hintText = [required ? 'Required.' : '', spec.hint ?? ''].filter(Boolean).join(' ');
  const hint = hintText ? `<p class="field-hint" id="${id}-hint">${esc(hintText)}</p>` : '';
  const described = hintText ? ` aria-describedby="${id}-hint"` : '';
  const value = brief[field];
  if (spec.kind === 'awards') return awardsControl(brief);
  if (spec.kind === 'agenda') return agendaControl(brief);
  if (spec.kind === 'signatures') return signaturesControl(brief);
  if (spec.kind === 'speakers') return speakersControl(brief);
  let input;
  if (spec.kind === 'lines') {
    input = `<textarea id="${id}" class="input" rows="4" data-field="${field}" data-kind="lines"${described}>${esc(Array.isArray(value) ? value.join('\n') : value ?? '')}</textarea>`;
  } else if (spec.kind === 'long') {
    input = `<textarea id="${id}" class="input" rows="3" data-field="${field}"${spec.max ? ` maxlength="${spec.max}"` : ''}${described}>${esc(value ?? '')}</textarea>`;
  } else {
    input = `<input id="${id}" class="input" type="text" data-field="${field}" value="${esc(value ?? '')}"${described}${required ? ' aria-required="true"' : ''}>`;
  }
  return `<div class="field"><label class="field-label" for="${id}">${esc(spec.label)}${required ? '<span class="req" aria-hidden="true"> *</span>' : ''}</label>${hint}${input}</div>`;
}

function awardsControl(brief) {
  const awards = Array.isArray(brief.awards) && brief.awards.length ? brief.awards : [{}];
  const rows = awards.map((a, i) => `<div class="award-row" role="group" aria-label="Award ${i + 1}">
      <div class="field"><label class="field-label" for="f-award-${i}">Award name ${i + 1}</label><input id="f-award-${i}" class="input" type="text" data-award="${i}" data-part="award" value="${esc(a?.award ?? '')}"></div>
      <div class="field"><label class="field-label" for="f-recipient-${i}">Recipient ${i + 1}</label><input id="f-recipient-${i}" class="input" type="text" data-award="${i}" data-part="recipient" value="${esc(a?.recipient ?? '')}"></div>
      ${awards.length > 1 ? `<button type="button" class="btn btn-quiet btn-small" data-remove-award="${i}" aria-label="Remove award ${i + 1}">Remove</button>` : ''}
    </div>`).join('');
  return `<fieldset class="field awards-field"><legend class="field-label">Awards<span class="req" aria-hidden="true"> *</span></legend>
    <p class="field-hint">Required. The award's name is the hero. Name what it recognises, never a prize. Up to ${MAX_AWARDS} on one flyer.</p>
    ${rows}
    ${awards.length < MAX_AWARDS ? '<button type="button" class="btn btn-secondary btn-small" data-add-award>Add an award</button>' : ''}
  </fieldset>`;
}

/** The agenda: one row per entry, a time, what happens and who leads it, up to MAX_AGENDA. */
function agendaControl(brief) {
  // With no rows, one empty row to fill. Every row has Remove, the last one too, so a row typed
  // into is never stuck in the brief (typing does not redraw the form).
  const rows = Array.isArray(brief.agenda) && brief.agenda.length ? brief.agenda : [{}];
  const part = (i, key, label, cls = '') => `<div class="field${cls}"><label class="field-label" for="f-agenda-${key}-${i}">${label} ${i + 1}</label><input id="f-agenda-${key}-${i}" class="input" type="text" data-agenda="${i}" data-part="${key}" value="${esc(rows[i]?.[key] ?? '')}"></div>`;
  const list = rows.map((_, i) => `<div class="agenda-row" role="group" aria-label="Agenda row ${i + 1}">
      ${part(i, 'time', 'Time')}${part(i, 'item', 'What happens')}${part(i, 'who', 'Who (optional)')}
      <button type="button" class="btn btn-quiet btn-small" data-remove-agenda="${i}" aria-label="Remove agenda row ${i + 1}">Remove</button>
    </div>`).join('');
  return `<fieldset class="field agenda-field"><legend class="field-label">Agenda</legend>
    <p class="field-hint">Up to ${MAX_AGENDA} rows, each a time and what happens, such as 9.30 am, Registration.</p>
    ${list}
    ${rows.length < MAX_AGENDA ? '<button type="button" class="btn btn-secondary btn-small" data-add-agenda>Add a row</button>' : ''}
  </fieldset>`;
}

/**
 * A certificate's signers: one row per signer, a name and a role, up to MAX_SIGNATURES. Their
 * scanned signatures are uploaded in the images panel.
 */
function signaturesControl(brief) {
  // With no signers, one empty row to fill. Every row has Remove, the last one too.
  const rows = Array.isArray(brief.signatures) && brief.signatures.length ? brief.signatures : [{}];
  const part = (i, key, label) => `<div class="field"><label class="field-label" for="f-signature-${key}-${i}">${label} ${i + 1}</label><input id="f-signature-${key}-${i}" class="input" type="text" data-signature="${i}" data-part="${key}" value="${esc(rows[i]?.[key] ?? '')}"></div>`;
  const list = rows.map((_, i) => `<div class="signature-row" role="group" aria-label="Signer ${i + 1}">
      ${part(i, 'name', 'Signer\'s name')}${part(i, 'role', 'Signer\'s role')}
      <button type="button" class="btn btn-quiet btn-small" data-remove-signature="${i}" aria-label="Remove signer ${i + 1}">Remove</button>
    </div>`).join('');
  return `<fieldset class="field signatures-field"><legend class="field-label">Signatures</legend>
    <p class="field-hint">Up to ${MAX_SIGNATURES} signers, each a name and a role, such as Branch Chair. Add their scanned signatures under Your images.</p>
    ${list}
    ${rows.length < MAX_SIGNATURES ? '<button type="button" class="btn btn-secondary btn-small" data-add-signature>Add a signer</button>' : ''}
  </fieldset>`;
}

/** A slide cover's speakers: one row per speaker, a name, a role and an affiliation, up to MAX_SPEAKERS. */
function speakersControl(brief) {
  // With no speakers, one empty row to fill. Every row has Remove, the last one too.
  const flyer = isSpeakerFlyer(brief);
  const limit = speakerLimit(brief);
  const rows = brief.speakers?.length ? brief.speakers : flyer ? [] : [{}];
  const part = (i, key, label) => `<div class="field"><label class="field-label" for="f-speaker-${key}-${i}">${label} ${i + 1}</label><input id="f-speaker-${key}-${i}" class="input" type="text" data-speaker="${i}" data-part="${key}" value="${esc(rows[i]?.[key] ?? '')}"></div>`;
  const list = rows.map((_, i) => `<div class="speaker-row" role="group" aria-label="Speaker ${i + 1}">
      ${part(i, 'name', 'Speaker\'s name')}${part(i, 'role', 'Role')}${part(i, 'affiliation', 'Affiliation')}
      <button type="button" class="btn btn-quiet btn-small" data-remove-speaker="${i}" aria-label="Remove speaker ${i + 1}">Remove</button>
    </div>`).join('');
  const showSort = flyer && speakersOutOfProtocol(brief.speakers);
  return `<fieldset class="field speakers-field"><legend class="field-label">Speakers${flyer ? '' : '<span class="req" aria-hidden="true"> *</span>'}</legend>
    <p class="field-hint">${flyer ? 'Add up to six people. Use Role for Moderator, Keynote or Panelist. Add portraits under Your images.' : 'Required. Add one or two speakers with their exact names.'}</p>
    ${list}
    <div class="row-actions">
      ${rows.length < limit ? '<button type="button" class="btn btn-secondary btn-small" data-add-speaker>Add a speaker</button>' : ''}
      ${flyer ? `<button type="button" class="btn btn-quiet btn-small" data-sort-speakers${showSort ? '' : ' hidden'}>Order by IEEE protocol</button>` : ''}
    </div>
  </fieldset>`;
}

/**
 * @param {HTMLElement} root
 * @param {{onEdit: (opts?: {debounce?: boolean}) => void, onSigners?: (change: {removed?: number}) => void}} hooks
 *   onSigners: a certificate's signers changed (added, renamed, or one removed at an index),
 *   so the images panel can follow.
 */
export function createBriefForm(root, { onEdit, onSigners = () => {}, onSpeakers = () => {} }) {
  let brief = null;

  /**
   * Takes row i out of a list field (the agenda, the signers), drops the field when no row is
   * left, and redraws the form, keeping the focus on the same field when it is still there.
   */
  function dropRow(field, i, focusId) {
    brief[field].splice(i, 1);
    if (!brief[field].length) delete brief[field];
    render(brief);
    if (focusId) root.querySelector(`#${CSS.escape(focusId)}`)?.focus();
  }
  const blank = (v) => !String(v ?? '').trim();

  function render(b) {
    // Redrawing the same brief keeps "More fields" as the volunteer left it.
    const keepOpen = b === brief && Boolean(root.querySelector('details.more-fields')?.open);
    brief = b;
    const { required, optional } = fieldsFor(brief);
    const shown = optional.filter((f) => f === 'speakers' || (brief[f] !== undefined && brief[f] !== ''));
    const more = optional.filter((f) => !shown.includes(f));
    root.innerHTML = `<div class="card-head">
      <h2 class="card-title" id="form-title">The words</h2>
      <p class="card-lead">For small changes. The previews and the link update as you type.</p>
    </div>
    <form class="fields" novalidate>
      ${[...required.map((f) => control(f, brief, true)), ...shown.map((f) => control(f, brief, false))].join('')}
      ${more.length ? `<details class="more-fields"${keepOpen ? ' open' : ''}><summary>More fields (${more.length})</summary>${more.map((f) => control(f, brief, false)).join('')}</details>` : ''}
    </form>`;
  }

  root.addEventListener('submit', (e) => e.preventDefault());
  root.addEventListener('input', (e) => {
    const el = e.target;
    if (!brief) return;
    if (el.dataset.field) {
      const field = el.dataset.field;
      if (el.dataset.kind === 'lines') {
        const lines = el.value.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, MAX_HIGHLIGHTS);
        if (lines.length) brief[field] = lines;
        else delete brief[field];
      } else if (el.value.trim()) {
        brief[field] = el.value;
      } else {
        delete brief[field];
      }
    } else if (el.dataset.award !== undefined) {
      const i = Number(el.dataset.award);
      if (!Array.isArray(brief.awards)) brief.awards = [];
      brief.awards[i] = { ...(brief.awards[i] ?? {}), [el.dataset.part]: el.value };
    } else if (el.dataset.agenda !== undefined) {
      const i = Number(el.dataset.agenda);
      if (!Array.isArray(brief.agenda)) brief.agenda = [];
      const row = { ...(brief.agenda[i] ?? {}), [el.dataset.part]: el.value };
      if (!row.who) delete row.who;
      brief.agenda[i] = row;
      // A row cleared to nothing is no row: it would only be refused as missing its time.
      if (blank(row.time) && blank(row.item) && blank(row.who)) dropRow('agenda', i, el.id);
    } else if (el.dataset.speaker !== undefined) {
      const i = Number(el.dataset.speaker);
      if (!Array.isArray(brief.speakers)) brief.speakers = [];
      const s = { ...(brief.speakers[i] ?? {}), [el.dataset.part]: el.value };
      for (const key of ['role', 'affiliation']) if (blank(s[key])) delete s[key];
      brief.speakers[i] = s;
      if (isSpeakerFlyer(brief)) {
        const sortBtn = root.querySelector('[data-sort-speakers]');
        if (sortBtn) sortBtn.hidden = !speakersOutOfProtocol(brief.speakers);
        onSpeakers({});
      } else if (blank(s.name) && blank(s.role) && blank(s.affiliation)) dropRow('speakers', i, el.id);
    } else if (el.dataset.signature !== undefined) {
      const i = Number(el.dataset.signature);
      if (!Array.isArray(brief.signatures)) brief.signatures = [];
      // The signer keeps its scanned signature's image field, if the brief named one.
      const signer = { ...(brief.signatures[i] ?? {}), [el.dataset.part]: el.value };
      brief.signatures[i] = signer;
      // A signer cleared to nothing (no name, no role, no image named) is no signer.
      if (blank(signer.name) && blank(signer.role) && signer.image === undefined) {
        dropRow('signatures', i, el.id);
        onSigners({ removed: i });
      } else {
        onSigners({});
      }
    } else {
      return;
    }
    onEdit({ debounce: true });
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !brief) return;
    if (b.hasAttribute('data-add-award')) {
      brief.awards = [...(Array.isArray(brief.awards) && brief.awards.length ? brief.awards : [{ award: '', recipient: '' }]), { award: '', recipient: '' }];
      render(brief);
      root.querySelector(`#f-award-${brief.awards.length - 1}`)?.focus();
      onEdit();
    } else if (b.dataset.removeAward !== undefined) {
      brief.awards.splice(Number(b.dataset.removeAward), 1);
      render(brief);
      onEdit();
    } else if (b.hasAttribute('data-add-agenda')) {
      brief.agenda = [...(Array.isArray(brief.agenda) && brief.agenda.length ? brief.agenda : [{ time: '', item: '' }]), { time: '', item: '' }];
      render(brief);
      root.querySelector(`#f-agenda-time-${brief.agenda.length - 1}`)?.focus();
      onEdit();
    } else if (b.dataset.removeAgenda !== undefined) {
      // On the empty starting row there is nothing in the brief: Remove only clears the inputs.
      if (Array.isArray(brief.agenda)) dropRow('agenda', Number(b.dataset.removeAgenda));
      else render(brief);
      onEdit();
    } else if (b.hasAttribute('data-add-speaker')) {
      const initial = isSpeakerFlyer(brief) ? [] : [{ name: '' }];
      brief.speakers = [...(brief.speakers?.length ? brief.speakers : initial), { name: '' }];
      onSpeakers({});
      render(brief);
      root.querySelector(`#f-speaker-name-${brief.speakers.length - 1}`)?.focus();
      onEdit();
    } else if (b.hasAttribute('data-sort-speakers')) {
      if (Array.isArray(brief.speakers) && brief.speakers.length > 1) {
        const indexed = brief.speakers.map((speaker, index) => ({ speaker, index, rank: speakerOrderRank(speaker) }));
        indexed.sort((a, b2) => a.rank - b2.rank || a.index - b2.index);
        brief.speakers = indexed.map((x) => x.speaker);
        onSpeakers({ order: indexed.map((x) => x.index) });
        render(brief);
        onEdit();
      }
    } else if (b.dataset.removeSpeaker !== undefined) {
      if (Array.isArray(brief.speakers)) {
        const i = Number(b.dataset.removeSpeaker);
        dropRow('speakers', i);
        onSpeakers({ removed: i });
        (root.querySelector('#f-speaker-name-' + i) ?? root.querySelector('[data-add-speaker]'))?.focus();
      } else render(brief);
      onEdit();
    } else if (b.hasAttribute('data-add-signature')) {
      brief.signatures = [...(Array.isArray(brief.signatures) && brief.signatures.length ? brief.signatures : [{ name: '', role: '' }]), { name: '', role: '' }];
      render(brief);
      root.querySelector(`#f-signature-name-${brief.signatures.length - 1}`)?.focus();
      onSigners({});
      onEdit();
    } else if (b.dataset.removeSignature !== undefined) {
      if (!Array.isArray(brief.signatures)) {
        render(brief);
        return;
      }
      const i = Number(b.dataset.removeSignature);
      dropRow('signatures', i);
      onSigners({ removed: i });
      onEdit();
    }
  });

  return { render };
}
