// The "Your images" panel: one upload control per image slot the brief names (an
// "upload: label" placeholder becomes "Upload label"), plus the template's other slots, the
// logo ground question, the cut-out refusal, the recap focal points and a certificate's
// scanned signatures. The slots and what
// the engine gets from them live in studio/slots-model.js; files never leave the browser.

import { isCutout, MAX_PARTNERS } from '../../engine/rules.js';
import { MIN_PHOTOS, MAX_PHOTOS, MAX_LOGOS, usable as ok } from '../slots-model.js';
import { NO_PARTNER_PIECES } from '../template-facts.js';
import { esc, capitalise } from './html.js';
import { UNIT_THEME_IDS, MASTER_ACCENTS } from '../../engine/profiles/ieee-master/accents.js';

const UPLOAD_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 16V5M7 9.5l5-5 5 5M5 19.5h14"/></svg>';
const LOCK_ICON = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/></svg>';

const fileInput = (key, multiple = false) => `<input type="file" accept="image/*" hidden data-input="${esc(key)}"${multiple ? ' multiple' : ''}>`;
const pickButton = (key, label, { text, multiple = false } = {}) => `<button type="button" class="btn btn-secondary" data-pick="${esc(key)}" data-key="pick-${esc(key)}">${UPLOAD_ICON}<span>${esc(text ?? `Upload ${label}`)}</span></button>${fileInput(key, multiple)}`;
const dropZone = (key, button, plural = false) => `<div class="drop" data-drop="${esc(key)}">${button}${button ? `<span class="drop-hint">or drop ${plural ? 'files' : 'a file'} here</span>` : ''}</div>`;
const hint = (html) => (html ? `<p class="slot-hint">${html}</p>` : '');
const refuse = (text) => (text ? `<p class="msg msg-refuse" role="alert">${esc(text)}</p>` : '');
const warn = (text) => (text ? `<p class="msg msg-warn">${esc(text)}</p>` : '');
const optional = '<span class="optional">optional</span>';

function facts(e) {
  const parts = [e.vector ? `SVG, ${e.width} x ${e.height}` : `${e.width} x ${e.height} px`];
  if (e.info?.hasAlpha && isCutout(e.info)) parts.push('transparent background');
  if (e.downscaled) parts.push(`resized from ${e.original.width} x ${e.original.height} to fit the slot`);
  return parts.map(esc).join(' &#183; ');
}

function actions(key, label) {
  return `<div class="file-actions">
      <button type="button" class="btn btn-quiet btn-small" data-pick="${esc(key)}" data-key="pick-${esc(key)}" aria-label="Replace ${esc(label)}">Replace</button>
      ${fileInput(key)}
      <button type="button" class="btn btn-quiet btn-small" data-remove="${esc(key)}" aria-label="Remove ${esc(label)}">Remove</button>
    </div>`;
}

const fileRow = (key, e, label, { checker = false } = {}) => `<div class="file-row">
    <div class="thumb${checker ? ' thumb-checker' : ''}"><img src="${esc(e.url)}" alt=""></div>
    <div class="file-meta"><p class="file-name">${esc(e.name)}</p><p class="file-facts">${facts(e)}</p></div>
    ${actions(key, label)}
  </div>`;

function photoSlot(v) {
  const p = v.photo;
  const person = v.template === 'person';
  // A slide cover's speaker: optional, drawn by the speaker-led treatment.
  const speaker = v.brief.piece === 'slide';
  const kind = v.master
    ? 'A cut-out is best. An ordinary photo works too; it is cropped to a circle or a rounded frame.'
    : 'A cut-out: a PNG with a transparent background. It goes on the ExCom blue gradient.';
  const lead = person ? kind
    : speaker ? `Optional: the speaker-led treatment draws it, for a slide with one speaker. ${kind}`
      : 'Optional: a photo of the recipient.';
  let body = '';
  if (ok(p)) {
    body = fileRow('photo', p, v.photoLabel, { checker: true }) + refuse(v.errors.get('photo'));
    if (v.photoRefused) {
      body += `<div class="msg msg-refuse" role="alert">
        <p><span class="rule-tag">Cut-out rule</span> Section person pieces need a cut-out, a PNG with a transparent background. This photo has its own background, so it is not used.</p>
        <p><a href="/guides/cut-out-photo/" target="_blank" rel="noopener">Remove the background with a free tool</a>, then upload the PNG. If this is an ExCom headshot that already sits on the blue gradient, tick the box below.</p>
      </div>`;
    }
  } else {
    body = refuse(v.errors.get('photo')) + dropZone('photo', pickButton('photo', v.photoLabel));
  }
  const gradient = !v.master && (person || speaker || v.template === 'award')
    ? `<label class="check"><input type="checkbox" data-on-gradient data-key="on-gradient"${v.brief.photoOnGradient === true ? ' checked' : ''}> This headshot already sits on the ExCom blue gradient</label>`
    : '';
  return `<section class="slot" aria-labelledby="slot-photo">
    <h3 class="slot-title" id="slot-photo">${esc(capitalise(v.photoLabel))}${person ? '' : ` ${optional}`}</h3>
    ${hint(esc(lead))}${v.namedPhoto && !ok(p) ? hint(`The brief names <code>${esc(v.namedPhoto)}</code>.`) : ''}
    ${body}
    ${gradient}
  </section>`;
}

function photosSlot(v) {
  const n = v.photos.filter(ok).length;
  const count = n < MIN_PHOTOS
    ? `${n ? `${n} added. ` : ''}Add ${n ? `at least ${MIN_PHOTOS - n} more` : `${MIN_PHOTOS} to ${MAX_PHOTOS} photos`}.`
    : `${n} added. Drag the dot on a photo to the part that must stay in view.`;
  const tiles = v.photos.map((e, i) => {
    if (!ok(e)) return '';
    const f = e.focal ?? { x: 0.5, y: 0.5 };
    const x = Math.round(f.x * 100);
    const y = Math.round(f.y * 100);
    return `<div class="photo-tile" role="group" aria-label="Photo ${i + 1}">
      <div class="focal-frame" data-focal="${i}"><img src="${esc(e.url)}" alt="" draggable="false">
        <span class="focal-dot" role="slider" tabindex="0" data-focal-dot="${i}" data-key="focal-${i}" aria-label="Focal point of photo ${i + 1}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${x}" aria-valuetext="${x} per cent across, ${y} per cent down" style="left:${x}%;top:${y}%"></span>
      </div>
      <button type="button" class="btn btn-quiet btn-small" data-remove="photos[${i}]" aria-label="Remove photo ${i + 1}">Remove</button>
    </div>`;
  }).join('');
  const more = n >= MAX_PHOTOS ? '' : pickButton('photos', v.photosLabel, { multiple: true, text: n ? 'Add more photos' : undefined });
  return `<section class="slot" aria-labelledby="slot-photos">
    <h3 class="slot-title" id="slot-photos">${esc(capitalise(v.photosLabel))}</h3>
    ${hint(`${MIN_PHOTOS} to ${MAX_PHOTOS} photos for the photo wall.${v.expectedPhotos ? ` This brief expects ${v.expectedPhotos}.` : ''}`)}
    ${refuse(v.errors.get('photos'))}${warn(v.notes.photos)}
    ${n ? `<div class="photo-grid">${tiles}</div>` : ''}
    <p class="slot-count">${count}</p>
    ${dropZone('photos', more, true)}
  </section>`;
}

function logoEntry(v, { key, label, entry: e, named, extra }, i) {
  const error = refuse(v.errors.get(key));
  if (!ok(e)) {
    return `<div class="logo-slot">${error}${named ? hint(`The brief names <code>${esc(named)}</code>.`) : ''}${dropZone(key, pickButton(key, label))}${i > 0 && extra ? `<button type="button" class="link-btn" data-remove="${esc(key)}">Cancel</button>` : ''}</div>`;
  }
  const radio = (g, text) => `<label class="radio"><input type="radio" name="ground-${esc(key)}" value="${g}" data-ground="${esc(key)}" data-key="ground-${esc(key)}-${g}"${e.ground === g ? ' checked' : ''}> ${text}</label>`;
  const white = e.warnings?.length
    ? warn('This file has a white background, so it only suits light grounds. A PNG or SVG with a transparent background works on every ground it is made for.')
    : '';
  const confirm = e.confirmed
    ? `<p class="slot-hint confirmed">Set for ${e.ground} grounds.</p>`
    : `<p class="slot-hint">The studio guessed ${e.ground} grounds from the file's colours. Check, then confirm before you download. <button type="button" class="btn btn-secondary btn-small" data-confirm="${esc(key)}" data-key="confirm-${esc(key)}">Confirm</button></p>`;
  return `<div class="logo-slot filled">
    <div class="swatches" aria-hidden="true"><span class="swatch swatch-light"><img src="${esc(e.url)}" alt=""></span><span class="swatch swatch-dark"><img src="${esc(e.url)}" alt=""></span></div>
    <div class="file-meta"><p class="file-name">${esc(e.name)}</p><p class="file-facts">${facts(e)}</p></div>
    ${error}${white}
    <fieldset class="ground-choice"><legend>Which grounds is this file for?</legend>${radio('light', 'For light grounds')}${radio('dark', 'For dark grounds')}</fieldset>
    ${confirm}
    ${actions(key, label)}
  </div>`;
}

const MASTER_LOGO_HINT = 'The kit bundles no IEEE marks. Add your unit\'s logo for light grounds, and a reversed (white) one to use the dark treatments. PNG or SVG. Official files are on the IEEE Brand Experience portal, brand-experience.ieee.org.';

/** The master logo hint as HTML; a unit theme adds a link to that group's own download page. */
export function logoHintText(paletteId) {
  if (!UNIT_THEME_IDS.includes(paletteId)) return MASTER_LOGO_HINT;
  const a = MASTER_ACCENTS[paletteId];
  return `${MASTER_LOGO_HINT} Official ${esc(a.name)} logo files: <a href="${esc(a.logoPage)}" target="_blank" rel="noopener">the download page</a>.`;
}

function logoSlot(v) {
  if (!v.master) {
    return `<section class="slot" aria-labelledby="slot-logo">
      <h3 class="slot-title" id="slot-logo">Logo</h3>
      ${hint('The Section identifier comes from the official pack: the Original file on light grounds, the White one on dark. Nothing to upload.')}
    </section>`;
  }
  const filled = v.logos.filter((l) => ok(l.entry));
  const canAdd = v.logos.length < MAX_LOGOS && filled.length === v.logos.length;
  const missingDark = filled.length && !filled.some((l) => l.entry.ground === 'dark');
  return `<section class="slot" aria-labelledby="slot-logo">
    <h3 class="slot-title" id="slot-logo">Your unit's logo</h3>
    ${hint(logoHintText(v.brief?.palette))}
    ${v.logos.map((l, i) => logoEntry(v, l, i)).join('')}
    ${canAdd ? `<button type="button" class="link-btn" data-add-logo data-key="add-logo">${missingDark ? 'Add a reversed logo for dark grounds' : 'Add another logo'}</button>` : ''}
  </section>`;
}

function qrSlot(v) {
  const q = v.qr;
  const body = ok(q)
    ? fileRow('qr', q, v.qrLabel) + refuse(v.errors.get('qr'))
    : refuse(v.errors.get('qr')) + dropZone('qr', pickButton('qr', v.qrLabel));
  return `<section class="slot" aria-labelledby="slot-qr">
    <h3 class="slot-title" id="slot-qr">${esc(capitalise(v.qrLabel))} ${optional}</h3>
    ${body}
  </section>`;
}

/**
 * A certificate's signers, one upload each for a scanned signature. The scan is placed as it
 * is, so a PNG with a transparent background is best; without one the line is signed by hand.
 */
function signaturesSlot(v) {
  const rows = v.signatures.map(({ key, label, signer, entry: e, named }) => {
    const title = signer ? `${capitalise(label)}: ${signer}` : capitalise(label);
    // A scan with its own paper (no transparent background) is placed as it is, paper and all.
    const paper = ok(e) && !isCutout(e.info) ? warn('This scan\'s paper prints as a box unless it is pure white; a transparent PNG works best.') : '';
    const body = ok(e)
      ? fileRow(key, e, label, { checker: true }) + paper + refuse(v.errors.get(key))
      : refuse(v.errors.get(key)) + (named ? hint(`The brief names <code>${esc(named)}</code>.`) : '') + dropZone(key, pickButton(key, label));
    return `<div class="signature-slot" role="group" aria-label="${esc(title)}"><p class="file-name">${esc(title)}</p>${body}</div>`;
  }).join('');
  return `<section class="slot" aria-labelledby="slot-signatures">
    <h3 class="slot-title" id="slot-signatures">Signatures ${optional}</h3>
    ${hint(v.signatures.length
    ? 'A scanned signature for each signer, ideally a PNG with a transparent background. It is placed as it is, never recoloured. Leave one out to sign that line by hand after printing.'
    : 'Add the signers under The words (up to three, each a name and role), then upload their scanned signatures here.')}
    ${rows}
  </section>`;
}

function backgroundSlot(v) {
  const b = v.background;
  const style = v.brief.backgroundStyle || 'auto';
  const lowRes = ok(b) && (b.original?.width < 600 || b.original?.height < 400)
    ? warn('This image is under 600 px wide and may look soft at export size. A photo at least 1200 px wide looks sharper.')
    : '';
  let body = '';
  if (ok(b)) {
    const f = b.focal ?? { x: 0.5, y: 0.4 };
    const x = Math.round(f.x * 100);
    const y = Math.round(f.y * 100);
    const showStyle = !(v.brief.piece === 'linkedin' || v.brief.piece === 'slide');
    const styleControl = showStyle
      ? `<div class="bg-style-field">
          <label class="field-label" for="bg-style-select">Visual style</label>
          <select id="bg-style-select" class="input" data-bg-style data-key="bg-style">
            <option value="auto"${style === 'auto' ? ' selected' : ''}>Auto (matched to each treatment)</option>
            <option value="atmosphere"${style === 'atmosphere' ? ' selected' : ''}>Full-bleed brand-toned backdrop</option>
            <option value="banner"${style === 'banner' ? ' selected' : ''}>Framed full-colour editorial visual</option>
          </select>
        </div>`
      : '';
    body = `${fileRow('background', b, v.backgroundLabel)}
      <div class="focal-single">
        <p class="slot-hint">Drag the dot to keep the best part of the image in view.</p>
        <div class="focal-frame" data-focal="background"><img src="${esc(b.url)}" alt="" draggable="false">
          <span class="focal-dot" role="slider" tabindex="0" data-focal-dot="background" data-key="focal-background" aria-label="Focal point of background visual" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${x}" aria-valuetext="${x} per cent across, ${y} per cent down" style="left:${x}%;top:${y}%"></span>
        </div>
      </div>
      ${styleControl}${lowRes}${refuse(v.errors.get('background'))}`;
  } else {
    body = refuse(v.errors.get('background'))
      + (v.namedBackground ? hint(`The brief names <code>${esc(v.namedBackground)}</code>.`) : '')
      + dropZone('background', pickButton('background', v.backgroundLabel));
  }
  return `<section class="slot" aria-labelledby="slot-background">
    <h3 class="slot-title" id="slot-background">${esc(capitalise(v.backgroundLabel))} ${optional}</h3>
    ${hint('Add a venue photo, robotics lab, event scene or abstract artwork so your design stands out. Dark treatments blend it into the brand ground for guaranteed contrast; light treatments frame it cleanly.')}
    ${body}
  </section>`;
}

function speakerPhotos(v) {
  const rows = v.speakers.map(({ key, index, name, role, photoOnGradient, refused, entry, named }) => {
    const label = name?.trim() ? `portrait of ${name}` : `portrait for speaker ${index + 1}`;
    const heading = [name?.trim() || `Speaker ${index + 1}`, role].filter(Boolean).join(' · ');
    let body = '';
    if (ok(entry)) {
      const f = entry.focal ?? { x: 0.5, y: 0.22 };
      const x = Math.round(f.x * 100);
      const y = Math.round(f.y * 100);
      const needsFocal = v.master || photoOnGradient;
      const focalUi = needsFocal && !isCutout(entry.info)
        ? `<div class="focal-single focal-compact">
            <div class="focal-frame" data-focal="${esc(key)}"><img src="${esc(entry.url)}" alt="" draggable="false">
              <span class="focal-dot" role="slider" tabindex="0" data-focal-dot="${esc(key)}" data-key="focal-${esc(key)}" aria-label="Focal point of ${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${x}" aria-valuetext="${x} per cent across, ${y} per cent down" style="left:${x}%;top:${y}%"></span>
            </div>
          </div>`
        : '';
      const cutMsg = refused
        ? `<div class="msg msg-refuse" role="alert">
            <p><span class="rule-tag">Cut-out rule</span> Section speaker portraits need a transparent PNG cut-out on the ExCom blue gradient. <a href="/guides/cut-out-photo/" target="_blank" rel="noopener">Remove the background</a>, or tick the box below if this is already an ExCom headshot.</p>
          </div>`
        : '';
      body = fileRow(key, entry, label, { checker: true }) + focalUi + cutMsg + refuse(v.errors.get(key));
    } else {
      body = refuse(v.errors.get(key))
        + (named ? hint(`The brief names <code>${esc(named)}</code>.`) : '')
        + dropZone(key, pickButton(key, label));
    }
    const grad = !v.master
      ? `<label class="check check-compact"><input type="checkbox" data-speaker-gradient="${index}" data-key="sp-grad-${index}"${photoOnGradient ? ' checked' : ''}> Already on the ExCom blue gradient</label>`
      : '';
    return `<div class="signature-slot" role="group" aria-label="${esc(heading)}"><p class="file-name">${esc(heading)}</p>${body}${grad}</div>`;
  }).join('');
  return `<section class="slot" aria-labelledby="slot-speakers">
    <h3 class="slot-title" id="slot-speakers">Speaker portraits ${optional}</h3>
    ${hint(v.master ? 'Add approved headshots or transparent cut-outs. Portraits are framed cleanly around the face.' : 'Use transparent PNG cut-outs; the ExCom blue gradient is added automatically. ExCom headshots already on the gradient work too.')}
    ${rows}
  </section>`;
}

function partnersSlot(v) {
  const rows = v.partners.map((e, i) => (ok(e) ? fileRow(`partners[${i}]`, e, `partner logo ${i + 1}`) : '')).join('');
  const n = v.partners.filter(ok).length;
  const more = n >= MAX_PARTNERS ? '' : pickButton('partners', v.partnersLabel, { multiple: true, text: n ? 'Add more partner logos' : undefined });
  return `<section class="slot" aria-labelledby="slot-partners">
    <h3 class="slot-title" id="slot-partners">${esc(capitalise(v.partnersLabel))} ${optional}</h3>
    ${hint(`Up to ${MAX_PARTNERS}. They sit on a white band, smaller than the IEEE identifier, so ordinary full-colour files work.`)}
    ${refuse(v.errors.get('partners'))}${warn(v.notes.partners)}
    ${rows}
    ${dropZone('partners', more, true)}
  </section>`;
}

/**
 * @param {HTMLElement} root
 * @param {ReturnType<import('../slots-model.js').createSlots>} slots
 * @param {{onChange: () => void, onBriefChange: (opts?: {debounce?: boolean}) => void, track: (p: Promise<any>) => Promise<any>}} hooks
 *   onChange: images changed, re-render; onBriefChange: the brief was edited here (photos,
 *   focal points, photoOnGradient); track: tells the studio work is in flight.
 */
export function createUploads(root, slots, { onChange, onBriefChange, track }) {
  function render() {
    const v = slots.view();
    if (!v.brief) return;
    const focusKey = document.activeElement?.closest?.('[data-key]')?.dataset.key;
    const parts = [];
    if (v.hasPhotoSlot) parts.push(photoSlot(v));
    if (v.template === 'recap') parts.push(photosSlot(v));
    parts.push(logoSlot(v));
    if (v.hasBackgroundSlot) parts.push(backgroundSlot(v));
    if (v.speakers.length) parts.push(speakerPhotos(v));
    if (v.hasQrSlot) parts.push(qrSlot(v));
    if (v.brief.piece === 'certificate') parts.push(signaturesSlot(v));
    if (!NO_PARTNER_PIECES.has(v.brief.piece)) parts.push(partnersSlot(v));
    root.innerHTML = `<div class="card-head">
      <h2 class="card-title" id="uploads-title">Your images</h2>
      <p class="card-lead">${LOCK_ICON}They stay on this device. The studio reads them in this browser and never uploads them.</p>
    </div>
    ${parts.join('')}`;
    if (focusKey) root.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus();
  }

  /** Reads one file into a slot, then redraws. Resolves with the entry (error set if unusable). */
  async function setImage(slot, file) {
    const { entry, briefChanged } = await slots.setImage(slot, file);
    render();
    if (briefChanged) onBriefChange();
    else onChange();
    return entry;
  }

  function addFiles(slot, files) {
    const list = [...files];
    if (!list.length) return Promise.resolve();
    if (slot === 'photos' || slot === 'partners') {
      slots.clearNote(slot);
      return track((async () => {
        for (const f of list) await setImage(slot, f);
      })());
    }
    return track(setImage(slot, list[0]));
  }

  const changed = (briefChanged) => {
    render();
    if (briefChanged) onBriefChange();
    else onChange();
  };

  root.addEventListener('click', (ev) => {
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.dataset.pick) {
      root.querySelector(`input[data-input="${CSS.escape(t.dataset.pick)}"]`)?.click();
    } else if (t.dataset.remove) {
      changed(slots.remove(t.dataset.remove));
    } else if (t.dataset.confirm) {
      slots.confirmGround(t.dataset.confirm);
      changed(false);
    } else if (t.hasAttribute('data-add-logo')) {
      const key = slots.addLogoSlot();
      render();
      root.querySelector(`[data-pick="${CSS.escape(key)}"]`)?.focus();
    }
  });

  root.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.matches('input[type=file][data-input]')) {
      const files = [...t.files];
      t.value = '';
      addFiles(t.dataset.input, files);
    } else if (t.matches('input[data-ground]')) {
      slots.setGround(t.dataset.ground, t.value);
      changed(false);
    } else if (t.matches('input[data-on-gradient]')) {
      slots.setOnGradient(t.checked);
      changed(true);
    } else if (t.matches('input[data-speaker-gradient]')) {
      slots.setSpeakerOnGradient(Number(t.dataset.speakerGradient), t.checked);
      changed(true);
    } else if (t.matches('select[data-bg-style]')) {
      slots.setBackgroundStyle(t.value);
      changed(true);
    }
  });

  root.addEventListener('dragover', (ev) => {
    const zone = ev.target.closest('[data-drop]');
    if (!zone) return;
    ev.preventDefault();
    zone.classList.add('dragging');
  });
  root.addEventListener('dragleave', (ev) => ev.target.closest('[data-drop]')?.classList.remove('dragging'));
  root.addEventListener('drop', (ev) => {
    const zone = ev.target.closest('[data-drop]');
    if (!zone) return;
    ev.preventDefault();
    zone.classList.remove('dragging');
    addFiles(zone.dataset.drop, ev.dataTransfer?.files ?? []);
  });

  // Focal points: drag on the photo (recap index, background, or speaker portrait), or use arrow keys.
  const parseTarget = (raw) => (/^\d+$/.test(String(raw)) ? Number(raw) : String(raw));
  const moveFocal = (rawTarget, x, y) => {
    const target = parseTarget(rawTarget);
    const f = slots.setFocal(target, x, y);
    const dot = root.querySelector(`[data-focal-dot="${CSS.escape(String(rawTarget))}"]`);
    if (!f || !dot) return;
    const px = Math.round(f.x * 100);
    const py = Math.round(f.y * 100);
    dot.style.left = `${px}%`;
    dot.style.top = `${py}%`;
    dot.setAttribute('aria-valuenow', String(px));
    dot.setAttribute('aria-valuetext', `${px} per cent across, ${py} per cent down`);
  };
  const commitFocal = (rawTarget) => {
    slots.commitFocal(parseTarget(rawTarget));
    onBriefChange({ debounce: true });
  };
  let dragging = null;
  const at = (ev) => {
    const r = dragging.img.getBoundingClientRect();
    moveFocal(dragging.target, (ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
  };
  root.addEventListener('pointerdown', (ev) => {
    const frame = ev.target.closest('[data-focal]');
    if (!frame || ev.button !== 0) return;
    ev.preventDefault();
    dragging = { target: frame.dataset.focal, img: frame.querySelector('img'), id: ev.pointerId };
    frame.setPointerCapture(ev.pointerId);
    at(ev);
    frame.querySelector('[data-focal-dot]')?.focus();
  });
  root.addEventListener('pointermove', (ev) => {
    if (dragging && ev.pointerId === dragging.id) at(ev);
  });
  const endDrag = (ev) => {
    if (!dragging || ev.pointerId !== dragging.id) return;
    const target = dragging.target;
    dragging = null;
    commitFocal(target);
  };
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);
  root.addEventListener('keydown', (ev) => {
    const dot = ev.target.closest('[data-focal-dot]');
    if (!dot) return;
    const step = ev.shiftKey ? 0.1 : 0.02;
    const m = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
    if (!m) return;
    ev.preventDefault();
    const raw = dot.dataset.focalDot;
    const v = slots.view();
    let cur = { x: 0.5, y: 0.5 };
    if (/^\d+$/.test(raw)) cur = v.photos[Number(raw)]?.focal ?? cur;
    else if (raw === 'background') cur = v.background?.focal ?? { x: 0.5, y: 0.4 };
    else {
      const sp = v.speakers.find((s) => s.key === raw);
      cur = sp?.entry?.focal ?? { x: 0.5, y: 0.22 };
    }
    moveFocal(raw, cur.x + m[0], cur.y + m[1]);
    commitFocal(raw);
  });

  return {
    render,
    /** For the hooks: reads a file into a slot, tracked so ready() waits for it. */
    setImage: (slot, file) => track(setImage(slot, file)),
  };
}
