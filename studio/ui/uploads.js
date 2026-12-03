// Images, which never leave the browser: one upload control per image slot the brief names
// (an "upload: label" placeholder becomes "Upload label"), plus the template's other slots.
// Files are read with the File API and kept as blob: URLs in memory; nothing is uploaded or
// stored. Each file is probed (studio/image-probe.js); a photo larger than its slot's export
// size is redrawn smaller first. Logos never are: the kit places a logo file as it is.

import { probeImage } from '../image-probe.js';
import { isCutout, MAX_PARTNERS } from '../../engine/rules.js';
import { placeholderSlots } from '../../engine/brief.js';

/**
 * The largest box a photo is drawn in, by piece, in export pixels: the slot box at native size
 * times the export scale. A flyer exports at scale 1 and no photo slot is larger than the
 * page, the story page (1080 x 1920) being the largest.
 */
export const PHOTO_BOX = { flyer: { width: 1080, height: 1920 } };
export const MIN_PHOTOS = 3;
export const MAX_PHOTOS = 30;

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const round2 = (n) => Math.round(Math.min(1, Math.max(0, n)) * 100) / 100;
const srcOf = (v) => (typeof v === 'string' ? v : v?.src);
const placeholderLabel = (v) => {
  const s = srcOf(v);
  return typeof s === 'string' && s.startsWith('upload:') ? s.slice('upload:'.length).trim() : null;
};
/** A file name the brief points at (a local renderer brief), shown as a hint. */
const namedFile = (v) => {
  const s = srcOf(v);
  return typeof s === 'string' && s && !s.startsWith('upload:') ? s.split(/[\\/]/).pop() : null;
};

/**
 * @typedef {object} Entry
 * @property {string} name the file's name
 * @property {string} [url] blob: URL of the file, or of the smaller copy
 * @property {number} [width] pixel size of what is drawn
 * @property {number} [height]
 * @property {{width: number, height: number}} [original]
 * @property {boolean} [downscaled]
 * @property {{width: number, height: number, hasAlpha: boolean, edgeAlpha: number}} [info]
 * @property {string[]} [warnings]
 * @property {'light'|'dark'} [ground] logos: the ground the file sits on
 * @property {boolean} [confirmed] logos: the user confirmed the ground
 * @property {'light'|'dark'} [guess] logos: the studio's guess
 * @property {{x: number, y: number}} [focal] photos
 * @property {string} [src] photos: the value written back to the brief
 * @property {string} [error] why the file could not be used
 */

/** Redraws a raster at w x h, keeping transparency in a PNG and writing other files as JPEG. */
async function resample(file, fallback, w, h, hasAlpha) {
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
  } catch {
    bitmap = null; // older engines: draw the full-size bitmap scaled instead
  }
  const type = hasAlpha ? 'image/png' : 'image/jpeg';
  const source = bitmap ?? fallback;
  let blob;
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(w, h);
    canvas.getContext('2d').drawImage(source, 0, 0, w, h);
    blob = await canvas.convertToBlob({ type, quality: 0.92 });
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(source, 0, 0, w, h);
    blob = await new Promise((r) => canvas.toBlob(r, type, 0.92));
  }
  bitmap?.close();
  if (!blob) throw new Error('this file could not be resized: convert to JPEG or PNG and try again');
  return blob;
}

/**
 * Reads one file: probe it, and for a photo slot redraw it to fit `box` when it is larger.
 * @param {File} file
 * @param {{width: number, height: number}|null} box
 * @returns {Promise<Entry>}
 */
async function ingest(file, box) {
  let probe;
  try {
    probe = await probeImage(file);
  } catch (e) {
    return { name: file.name, error: e instanceof Error ? e.message : String(e) };
  }
  const { info, guessGround, warnings, bitmap } = probe;
  let blob = file;
  let width = info.width;
  let height = info.height;
  let downscaled = false;
  try {
    if (box && (width > box.width || height > box.height)) {
      const s = Math.min(box.width / width, box.height / height);
      width = Math.max(1, Math.floor(width * s));
      height = Math.max(1, Math.floor(height * s));
      blob = await resample(file, bitmap, width, height, info.hasAlpha);
      downscaled = true;
    }
  } catch (e) {
    return { name: file.name, error: e instanceof Error ? e.message : String(e) };
  } finally {
    bitmap.close();
  }
  return {
    name: file.name,
    url: URL.createObjectURL(blob),
    width,
    height,
    original: { width: info.width, height: info.height },
    downscaled,
    info,
    warnings,
    guess: guessGround,
  };
}

const revoke = (e) => {
  if (e?.url) URL.revokeObjectURL(e.url);
};

/**
 * @param {HTMLElement} root
 * @param {{onChange: () => void, onBriefChange: (opts?: {debounce?: boolean}) => void, track: (p: Promise<any>) => Promise<any>}} hooks
 *   onChange: images changed, re-render; onBriefChange: the brief was edited here (photos,
 *   focal points, photoOnGradient); track: lets the studio know work is in flight.
 */
export function createUploads(root, { onChange, onBriefChange, track }) {
  let brief = null;
  let profile = null;
  /** @type {Map<string, Entry>} logo keys ('logo', 'logos[i]'), 'photo' and 'qr' */
  const singles = new Map();
  /** @type {Entry[]} */
  let photos = [];
  /** @type {Entry[]} */
  let partners = [];
  /** The brief's photos as it arrived, so photos[i] keeps its focal point however many are added. */
  let briefPhotos = [];
  /** Logo slots added with "Add another logo", beyond those the brief names. */
  let extraLogos = [];
  /** Messages about files that were not used, by slot group. */
  const notes = { photos: '', partners: '' };
  /** A photo error (an undecodable file) shown on the slot until the next upload there. */
  const errors = new Map();

  const isMaster = () => !profile.identifiers.length;
  const template = () => brief.template;
  const ok = (e) => Boolean(e && !e.error && e.url);
  const needsCutout = () => profile.rules.cutout === 'required' && template() === 'person' && brief.photoOnGradient !== true;
  const photoRefused = () => {
    const p = singles.get('photo');
    return ok(p) && needsCutout() && !isCutout(p.info);
  };

  // ---------------------------------------------------------------- slots

  function logoKeys() {
    const keys = [];
    if (brief.logo !== undefined) keys.push('logo');
    if (Array.isArray(brief.logos)) brief.logos.forEach((_, i) => keys.push(`logos[${i}]`));
    for (const k of extraLogos) if (!keys.includes(k)) keys.push(k);
    for (const k of singles.keys()) if (/^logos?(\[\d+\])?$/.test(k) && !keys.includes(k)) keys.push(k);
    if (!keys.length) keys.push('logo');
    return keys;
  }
  const briefValue = (key) => {
    const m = /^(\w+)\[(\d+)\]$/.exec(key);
    return m ? brief[m[1]]?.[Number(m[2])] : brief[key];
  };
  function logoLabel(key, i) {
    const v = briefValue(key);
    const placeholder = placeholderLabel(v);
    if (placeholder) return placeholder;
    if (v && typeof v === 'object' && v.ground === 'dark') return 'reversed logo';
    return i === 0 ? 'unit logo' : 'another logo';
  }
  /** One label for a group of placeholders (photos, partners), or the default. */
  function groupLabel(field, fallback) {
    const labels = [...new Set(placeholderSlots(brief).filter((s) => s.slot.startsWith(`${field}[`)).map((s) => s.label))];
    return labels.length === 1 ? labels[0] : fallback;
  }
  function photoLabel() {
    const placeholder = placeholderLabel(brief.photo);
    if (placeholder) return placeholder;
    return template() === 'person' && !isMaster() ? 'cut-out photo' : 'photo';
  }
  const qrLabel = () => placeholderLabel(brief.qr) ?? 'QR code';
  const hasPhotoSlot = () => template() === 'person' || template() === 'award';

  // ---------------------------------------------------------------- brief write-back

  /** Writes the photos back to the brief as {src, focal}, so the link keeps the focal points. */
  function writePhotos() {
    const label = groupLabel('photos', 'photos');
    const list = photos.filter(ok).map((e) => {
      const src = e.src ?? `upload: ${label}`;
      return e.focal ? { src, focal: e.focal } : src;
    });
    if (list.length) brief.photos = list;
    else delete brief.photos;
  }

  // ---------------------------------------------------------------- setting images

  /**
   * @param {string} slot 'photo', 'qr', 'logo', 'logos[i]', 'photos', 'photos[i]', 'partners', 'partners[i]'
   * @param {File} file
   */
  async function setImage(slot, file) {
    if (!(file instanceof Blob)) throw new TypeError('setImage takes a File');
    const indexed = /^(photos|partners|logos)\[(\d+)\]$/.exec(slot);
    const group = indexed ? indexed[1] : slot;
    if (!['photo', 'qr', 'logo', 'logos', 'photos', 'partners'].includes(group) || slot === 'logos') {
      throw new Error(`unknown image slot "${slot}"; use photo, qr, logo, logos[i], photos, photos[i], partners or partners[i]`);
    }
    const box = group === 'photo' || group === 'photos' ? PHOTO_BOX[brief.piece] ?? null : null;
    const entry = await ingest(file, box);

    if (group === 'photos' || group === 'partners') {
      const list = group === 'photos' ? photos : partners;
      if (entry.error) {
        errors.set(group, `${entry.name}: ${entry.error}`);
      } else {
        errors.delete(group);
        const i = indexed ? Number(indexed[2]) : list.length;
        const from = group === 'photos' ? briefPhotos[i] : undefined;
        if (group === 'photos') {
          entry.src = typeof srcOf(from) === 'string' ? srcOf(from) : undefined;
          if (from && typeof from === 'object' && from.focal) entry.focal = { ...from.focal };
        }
        if (i < list.length) {
          revoke(list[i]);
          list[i] = entry;
        } else {
          list.push(entry);
        }
      }
      if (group === 'photos') {
        if (photos.length > MAX_PHOTOS) {
          photos.splice(MAX_PHOTOS).forEach(revoke);
          notes.photos = `A recap takes at most ${MAX_PHOTOS} photos; the studio kept the first ${MAX_PHOTOS}.`;
        }
        writePhotos();
        onBriefChange();
      } else if (partners.length > MAX_PARTNERS) {
        partners.splice(MAX_PARTNERS).forEach(revoke);
        notes.partners = `A flyer takes at most ${MAX_PARTNERS} partner logos; the studio kept the first ${MAX_PARTNERS}.`;
      }
    } else {
      revoke(singles.get(slot));
      if (group === 'logo' || group === 'logos') {
        const v = briefValue(slot);
        const named = v && typeof v === 'object' && (v.ground === 'light' || v.ground === 'dark') ? v.ground : null;
        entry.ground = named ?? entry.guess;
        entry.confirmed = Boolean(named);
      }
      singles.set(slot, entry);
    }
    render();
    onChange();
    return entry;
  }

  /** Every file the user picked for one control, in order. */
  function addFiles(slot, files) {
    const list = [...files];
    if (!list.length) return Promise.resolve();
    if (slot === 'photos' || slot === 'partners') {
      notes[slot] = '';
      return track((async () => {
        for (const f of list) await setImage(slot, f);
      })());
    }
    return track(setImage(slot, list[0]));
  }

  function remove(key) {
    const m = /^(photos|partners)\[(\d+)\]$/.exec(key);
    if (m) {
      const list = m[1] === 'photos' ? photos : partners;
      revoke(list[Number(m[2])]);
      list.splice(Number(m[2]), 1);
      notes[m[1]] = '';
      if (m[1] === 'photos') {
        writePhotos();
        onBriefChange();
      }
    } else {
      revoke(singles.get(key));
      singles.delete(key);
      errors.delete(key);
      extraLogos = extraLogos.filter((k) => k !== key);
    }
    render();
    onChange();
  }

  // ---------------------------------------------------------------- what the engine gets

  function assets() {
    const out = {};
    const logos = logoKeys().map((k) => singles.get(k)).filter(ok);
    if (logos.length) out.logo = logos.map((e) => ({ src: e.url, ground: e.ground, confirmed: e.confirmed, width: e.width, height: e.height }));
    const p = singles.get('photo');
    if (hasPhotoSlot() && ok(p) && !photoRefused()) out.photo = { src: p.url, width: p.width, height: p.height, cutout: isCutout(p.info) };
    if (template() === 'recap' && photos.some(ok)) {
      out.photos = photos.filter(ok).map((e) => ({ src: e.url, width: e.width, height: e.height, ...(e.focal ? { focal: e.focal } : {}) }));
    }
    const qr = singles.get('qr');
    if (template() === 'event' && ok(qr)) out.qr = { src: qr.url, width: qr.width, height: qr.height };
    if (partners.some(ok)) out.partners = partners.filter(ok).map((e) => ({ src: e.url, width: e.width, height: e.height }));
    return out;
  }

  /** ImageInfo by brief field, for checkBrief's cut-out rule. */
  function infos() {
    const p = singles.get('photo');
    return hasPhotoSlot() && ok(p) ? { photo: p.info } : {};
  }

  /**
   * The brief as the rules should judge it: image fields hold what was actually added (a
   * placeholder or a path the studio cannot open counts as missing), logos and the QR code
   * are left out (they are not required fields), and copy stays as it is.
   */
  function checkedBrief(b) {
    const out = { ...b };
    delete out.logo;
    delete out.logos;
    delete out.qr;
    const p = singles.get('photo');
    if (hasPhotoSlot() && ok(p)) out.photo = p.name || 'photo';
    else delete out.photo;
    if (template() === 'recap') out.photos = photos.filter(ok).map((e) => e.name || 'photo');
    else delete out.photos;
    const parts = partners.filter(ok);
    if (parts.length) out.partners = parts.map((e) => e.name || 'partner');
    else delete out.partners;
    return out;
  }

  /** Notes that do not block a download. */
  function warnings() {
    if (!isMaster()) return [];
    return logoKeys().map((k) => singles.get(k)).filter((e) => ok(e) && !e.confirmed)
      .map((e) => `logo: confirm which grounds ${e.name} is for (the studio guessed ${e.ground} grounds)`);
  }

  function imageInfo(slot) {
    const m = /^(photos|partners)\[(\d+)\]$/.exec(slot);
    const e = m ? (m[1] === 'photos' ? photos : partners)[Number(m[2])] : singles.get(slot);
    if (!e) return null;
    const { url, info, ...rest } = e;
    return { ...rest, cutout: info ? isCutout(info) : undefined, hasAlpha: info?.hasAlpha };
  }

  // ---------------------------------------------------------------- drawing the panel

  const pickButton = (key, label, { cls = 'btn btn-secondary', text, multiple = false } = {}) => `<button type="button" class="${cls}" data-pick="${esc(key)}" data-key="pick-${esc(key)}">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 16V5M7 9.5l5-5 5 5M5 19.5h14"/></svg><span>${esc(text ?? `Upload ${label}`)}</span>
    </button>
    <input type="file" accept="image/*" hidden data-input="${esc(key)}"${multiple ? ' multiple' : ''}>`;

  const facts = (e) => {
    const parts = [`${e.width} x ${e.height} px`];
    if (e.info?.hasAlpha && isCutout(e.info)) parts.push('transparent background');
    if (e.downscaled) parts.push(`resized from ${e.original.width} x ${e.original.height} to fit the slot`);
    return parts.join(' &#183; ');
  };

  function fileRow(key, e, label, { checker = false } = {}) {
    return `<div class="file-row">
      <div class="thumb${checker ? ' thumb-checker' : ''}"><img src="${esc(e.url)}" alt=""></div>
      <div class="file-meta"><p class="file-name">${esc(e.name)}</p><p class="file-facts">${facts(e)}</p></div>
      <div class="file-actions">
        <button type="button" class="btn btn-quiet btn-small" data-pick="${esc(key)}" data-key="pick-${esc(key)}" aria-label="Replace ${esc(label)}">Replace</button>
        <input type="file" accept="image/*" hidden data-input="${esc(key)}">
        <button type="button" class="btn btn-quiet btn-small" data-remove="${esc(key)}" aria-label="Remove ${esc(label)}">Remove</button>
      </div>
    </div>`;
  }

  const errorLine = (key) => (errors.has(key) ? `<p class="msg msg-refuse" role="alert">${esc(errors.get(key))}</p>` : '');
  const hint = (text) => (text ? `<p class="slot-hint">${text}</p>` : '');

  function photoSlot() {
    const label = photoLabel();
    const p = singles.get('photo');
    const section = !isMaster();
    const person = template() === 'person';
    const lead = person
      ? (section
        ? 'A cut-out: a PNG with a transparent background. It goes on the ExCom blue gradient.'
        : 'A cut-out is best. An ordinary photo works too; it is cropped to a circle or a rounded frame.')
      : 'Optional: a photo of the recipient.';
    const named = namedFile(brief.photo);
    let body;
    if (ok(p)) {
      body = fileRow('photo', p, label, { checker: true });
      if (photoRefused()) {
        body += `<div class="msg msg-refuse" role="alert">
        <p><span class="rule-tag">Cut-out rule</span> Section person pieces need a cut-out, a PNG with a transparent background. This photo has its own background, so it is not used.</p>
        <p>Remove the background with a free tool, then upload the PNG. If this is an ExCom headshot that already sits on the blue gradient, tick the box below.</p>
      </div>`;
      }
    } else {
      const err = p?.error ? `<p class="msg msg-refuse" role="alert">${esc(p.name)}: ${esc(p.error)}</p>` : '';
      body = `${err}<div class="drop" data-drop="photo">${pickButton('photo', label)}<span class="drop-hint">or drop a file here</span></div>`;
    }
    const gradient = section && (person || template() === 'award')
      ? `<label class="check"><input type="checkbox" data-on-gradient data-key="on-gradient"${brief.photoOnGradient === true ? ' checked' : ''}> This headshot already sits on the ExCom blue gradient</label>`
      : '';
    return `<section class="slot" aria-labelledby="slot-photo">
      <h3 class="slot-title" id="slot-photo">${esc(label[0].toUpperCase() + label.slice(1))}${person ? '' : ' <span class="optional">optional</span>'}</h3>
      ${hint(esc(lead))}${named && !ok(p) ? hint(`The brief names <code>${esc(named)}</code>.`) : ''}
      ${body}
      ${gradient}
    </section>`;
  }

  function photosSlot() {
    const label = groupLabel('photos', 'photos');
    const list = photos.filter(ok);
    const n = list.length;
    const expected = Array.isArray(brief.photos) && !n ? brief.photos.length : 0;
    const count = n < MIN_PHOTOS
      ? `${n ? `${n} added. ` : ''}Add ${n ? `at least ${MIN_PHOTOS - n} more` : `${MIN_PHOTOS} to ${MAX_PHOTOS} photos`}.`
      : `${n} added. Drag the dot on a photo to the part that must stay in view.`;
    const tiles = photos.map((e, i) => {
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
    const more = n >= MAX_PHOTOS ? '' : pickButton('photos', label, { multiple: true, text: n ? 'Add more photos' : undefined });
    return `<section class="slot" aria-labelledby="slot-photos">
      <h3 class="slot-title" id="slot-photos">${esc(label[0].toUpperCase() + label.slice(1))}</h3>
      ${hint(`${MIN_PHOTOS} to ${MAX_PHOTOS} photos for the photo wall.${expected ? ` This brief expects ${expected}.` : ''}`)}
      ${errorLine('photos')}${notes.photos ? `<p class="msg msg-warn">${esc(notes.photos)}</p>` : ''}
      ${n ? `<div class="photo-grid">${tiles}</div>` : ''}
      <p class="slot-count">${count}</p>
      <div class="drop" data-drop="photos">${more}${more ? '<span class="drop-hint">or drop files here</span>' : ''}</div>
    </section>`;
  }

  function logoEntry(key, i) {
    const label = logoLabel(key, i);
    const e = singles.get(key);
    if (!ok(e)) {
      const err = e?.error ? `<p class="msg msg-refuse" role="alert">${esc(e.name)}: ${esc(e.error)}</p>` : '';
      const named = namedFile(briefValue(key));
      return `<div class="logo-slot">${err}${named ? hint(`The brief names <code>${esc(named)}</code>.`) : ''}<div class="drop" data-drop="${esc(key)}">${pickButton(key, label)}<span class="drop-hint">or drop a file here</span></div>${i > 0 && extraLogos.includes(key) ? `<button type="button" class="link-btn" data-remove="${esc(key)}">Cancel</button>` : ''}</div>`;
    }
    const name = `ground-${key}`;
    const radio = (g, text) => `<label class="radio"><input type="radio" name="${esc(name)}" value="${g}" data-ground="${esc(key)}" data-key="ground-${esc(key)}-${g}"${e.ground === g ? ' checked' : ''}> ${text}</label>`;
    const white = e.warnings?.length
      ? '<p class="msg msg-warn">This file has a white background, so it only suits light grounds. A PNG with a transparent background works on every ground it is made for.</p>'
      : '';
    const confirm = e.confirmed
      ? `<p class="slot-hint confirmed">Set for ${e.ground} grounds.</p>`
      : `<p class="slot-hint">The studio guessed ${e.ground} grounds from the file's colours. Check, then confirm. <button type="button" class="btn btn-secondary btn-small" data-confirm="${esc(key)}" data-key="confirm-${esc(key)}">Confirm</button></p>`;
    return `<div class="logo-slot filled">
      <div class="swatches" aria-hidden="true"><span class="swatch swatch-light"><img src="${esc(e.url)}" alt=""></span><span class="swatch swatch-dark"><img src="${esc(e.url)}" alt=""></span></div>
      <div class="file-meta"><p class="file-name">${esc(e.name)}</p><p class="file-facts">${facts(e)}</p></div>
      ${white}
      <fieldset class="ground-choice"><legend>Which grounds is this file for?</legend>${radio('light', 'For light grounds')}${radio('dark', 'For dark grounds')}</fieldset>
      ${confirm}
      <div class="file-actions">
        <button type="button" class="btn btn-quiet btn-small" data-pick="${esc(key)}" data-key="pick-${esc(key)}" aria-label="Replace ${esc(label)}">Replace</button>
        <input type="file" accept="image/*" hidden data-input="${esc(key)}">
        <button type="button" class="btn btn-quiet btn-small" data-remove="${esc(key)}" aria-label="Remove ${esc(label)}">Remove</button>
      </div>
    </div>`;
  }

  function logoSlot() {
    if (!isMaster()) {
      return `<section class="slot" aria-labelledby="slot-logo">
        <h3 class="slot-title" id="slot-logo">Logo</h3>
        ${hint('The Section identifier comes from the official pack: the Original file on light grounds, the White one on dark. Nothing to upload.')}
      </section>`;
    }
    const keys = logoKeys();
    const filled = keys.filter((k) => ok(singles.get(k)));
    const canAdd = keys.length < 4 && keys.every((k) => ok(singles.get(k)));
    const missingDark = filled.length && !filled.some((k) => singles.get(k).ground === 'dark');
    return `<section class="slot" aria-labelledby="slot-logo">
      <h3 class="slot-title" id="slot-logo">Your unit's logo</h3>
      ${hint('The kit bundles no IEEE marks. Add your unit\'s logo for light grounds, and a reversed (white) one to use the dark treatments. Official files are on the IEEE Brand Experience portal, brand-experience.ieee.org.')}
      ${keys.map(logoEntry).join('')}
      ${canAdd ? `<button type="button" class="link-btn" data-add-logo data-key="add-logo">${missingDark ? 'Add a reversed logo for dark grounds' : 'Add another logo'}</button>` : ''}
    </section>`;
  }

  function qrSlot() {
    const label = qrLabel();
    const q = singles.get('qr');
    const body = ok(q)
      ? fileRow('qr', q, label)
      : `${q?.error ? `<p class="msg msg-refuse" role="alert">${esc(q.name)}: ${esc(q.error)}</p>` : ''}<div class="drop" data-drop="qr">${pickButton('qr', label)}<span class="drop-hint">or drop a file here</span></div>`;
    return `<section class="slot" aria-labelledby="slot-qr">
      <h3 class="slot-title" id="slot-qr">${esc(label[0].toUpperCase() + label.slice(1))} <span class="optional">optional</span></h3>
      ${body}
    </section>`;
  }

  function partnersSlot() {
    const label = groupLabel('partners', 'partner logos');
    const rows = partners.map((e, i) => (ok(e) ? fileRow(`partners[${i}]`, e, `partner logo ${i + 1}`) : '')).join('');
    const n = partners.filter(ok).length;
    const more = n >= MAX_PARTNERS ? '' : pickButton('partners', label, { multiple: true, text: n ? 'Add more partner logos' : undefined });
    return `<section class="slot" aria-labelledby="slot-partners">
      <h3 class="slot-title" id="slot-partners">${esc(label[0].toUpperCase() + label.slice(1))} <span class="optional">optional</span></h3>
      ${hint(`Up to ${MAX_PARTNERS}. They sit on a white band, smaller than the IEEE identifier, so ordinary full-colour files work.`)}
      ${errorLine('partners')}${notes.partners ? `<p class="msg msg-warn">${esc(notes.partners)}</p>` : ''}
      ${rows}
      <div class="drop" data-drop="partners">${more}${more ? '<span class="drop-hint">or drop files here</span>' : ''}</div>
    </section>`;
  }

  function render() {
    if (!brief) return;
    const focusKey = document.activeElement?.closest?.('[data-key]')?.dataset.key;
    const parts = [];
    if (hasPhotoSlot()) parts.push(photoSlot());
    if (template() === 'recap') parts.push(photosSlot());
    parts.push(logoSlot());
    if (template() === 'event') parts.push(qrSlot());
    parts.push(partnersSlot());
    root.innerHTML = `<div class="card-head">
      <h2 class="card-title" id="uploads-title">Your images</h2>
      <p class="card-lead"><svg class="lock" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/></svg>They stay on this device. The studio reads them in this browser and never uploads them.</p>
    </div>
    ${parts.join('')}`;
    if (focusKey) root.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus();
  }

  // ---------------------------------------------------------------- events

  root.addEventListener('click', (ev) => {
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.dataset.pick) {
      root.querySelector(`input[data-input="${CSS.escape(t.dataset.pick)}"]`)?.click();
    } else if (t.dataset.remove) {
      remove(t.dataset.remove);
    } else if (t.dataset.confirm) {
      const e = singles.get(t.dataset.confirm);
      if (e) e.confirmed = true;
      render();
      onChange();
    } else if (t.hasAttribute('data-add-logo')) {
      const keys = logoKeys();
      let n = Array.isArray(brief.logos) ? brief.logos.length : 0;
      while (keys.includes(`logos[${n}]`)) n++;
      extraLogos.push(`logos[${n}]`);
      render();
      root.querySelector(`[data-pick="logos[${n}]"]`)?.focus();
    }
  });

  root.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.matches('input[type=file][data-input]')) {
      const files = [...t.files];
      t.value = '';
      addFiles(t.dataset.input, files);
    } else if (t.matches('input[data-ground]')) {
      const e = singles.get(t.dataset.ground);
      if (e) {
        e.ground = t.value;
        e.confirmed = true;
      }
      render();
      onChange();
    } else if (t.matches('input[data-on-gradient]')) {
      if (t.checked) brief.photoOnGradient = true;
      else delete brief.photoOnGradient;
      render();
      onBriefChange();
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

  // Focal points: drag on the photo, or use the arrow keys on the dot.
  const setFocal = (i, x, y) => {
    const e = photos[i];
    if (!e) return;
    e.focal = { x: round2(x), y: round2(y) };
    const dot = root.querySelector(`[data-focal-dot="${i}"]`);
    if (dot) {
      const px = Math.round(e.focal.x * 100);
      const py = Math.round(e.focal.y * 100);
      dot.style.left = `${px}%`;
      dot.style.top = `${py}%`;
      dot.setAttribute('aria-valuenow', String(px));
      dot.setAttribute('aria-valuetext', `${px} per cent across, ${py} per cent down`);
    }
  };
  const commitFocal = () => {
    writePhotos();
    onBriefChange({ debounce: true });
  };
  let dragging = null;
  root.addEventListener('pointerdown', (ev) => {
    const frame = ev.target.closest('[data-focal]');
    if (!frame || ev.button !== 0) return;
    ev.preventDefault();
    const i = Number(frame.dataset.focal);
    const img = frame.querySelector('img');
    dragging = { i, img, frame, id: ev.pointerId };
    frame.setPointerCapture(ev.pointerId);
    const r = img.getBoundingClientRect();
    setFocal(i, (ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
    frame.querySelector('[data-focal-dot]')?.focus();
  });
  root.addEventListener('pointermove', (ev) => {
    if (!dragging || ev.pointerId !== dragging.id) return;
    const r = dragging.img.getBoundingClientRect();
    setFocal(dragging.i, (ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
  });
  const endDrag = (ev) => {
    if (!dragging || ev.pointerId !== dragging.id) return;
    dragging = null;
    commitFocal();
  };
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);
  root.addEventListener('keydown', (ev) => {
    const dot = ev.target.closest('[data-focal-dot]');
    if (!dot) return;
    const step = ev.shiftKey ? 0.1 : 0.02;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = moves[ev.key];
    if (!m) return;
    ev.preventDefault();
    const i = Number(dot.dataset.focalDot);
    const f = photos[i]?.focal ?? { x: 0.5, y: 0.5 };
    setFocal(i, f.x + m[0], f.y + m[1]);
    commitFocal();
  });

  return {
    /**
     * A new brief clears every image; the same brief edited (profile, fields) keeps them.
     * @param {object} b the studio's live brief (edited in place for photos and photoOnGradient)
     * @param {object} p its profile
     * @param {{reset?: boolean}} [opts]
     */
    setBrief(b, p, { reset = false } = {}) {
      brief = b;
      profile = p;
      if (reset) {
        singles.forEach(revoke);
        singles.clear();
        photos.forEach(revoke);
        partners.forEach(revoke);
        photos = [];
        partners = [];
        extraLogos = [];
        briefPhotos = Array.isArray(b.photos) ? structuredClone(b.photos) : [];
        errors.clear();
        notes.photos = '';
        notes.partners = '';
      }
      render();
    },
    setImage: (slot, file) => track(setImage(slot, file)),
    assets,
    infos,
    checkedBrief,
    warnings,
    imageInfo,
  };
}
