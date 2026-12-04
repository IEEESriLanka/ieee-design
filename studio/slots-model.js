// The image slots of the open brief, and what the engine gets from them. Holds every file
// the volunteer added (in memory only), knows each slot's label from the brief's
// placeholders, writes photos and their focal points back to the brief, and answers the
// engine-facing questions: the assets for buildPiece, the ImageInfo for checkBrief, the brief
// as the rules should judge it, and what still blocks a download. No DOM here; ui/uploads.js
// draws the panel.

import { isCutout, MAX_PARTNERS, MAX_SIGNATURES, MAX_FLYER_SPEAKERS, isSpeakerFlyer, PERSON_TEMPLATE } from '../engine/rules.js';
import { placeholderSlots } from '../engine/brief.js';
import { ingest, release, PHOTO_BOX } from './images.js';
import { PHOTO_SLOT, QR_SLOT, BACKGROUND_SLOT } from './template-facts.js';

export const MIN_PHOTOS = 3;
export const MAX_PHOTOS = 30;
export const MAX_LOGOS = 4;
export const LOGO_UNCONFIRMED = 'confirm whether this logo is for light or dark grounds';

const round2 = (n) => Math.round(Math.min(1, Math.max(0, n)) * 100) / 100;
const srcOf = (v) => (typeof v === 'string' ? v : v?.src);
/** The label of an "upload: label" placeholder, or null (an empty label counts as none). */
const placeholderLabel = (v) => {
  const s = srcOf(v);
  if (typeof s !== 'string' || !s.startsWith('upload:')) return null;
  return s.slice('upload:'.length).trim() || null;
};
const isPlaceholder = (v) => typeof srcOf(v) === 'string' && srcOf(v).startsWith('upload:');
/** A file name the brief points at (a local renderer brief), shown as a hint. */
export const namedFile = (v) => {
  const s = srcOf(v);
  return typeof s === 'string' && s && !isPlaceholder(v) ? s.split(/[\\/]/).pop() : null;
};
const ok = (e) => Boolean(e && !e.error && e.url);
const SLOT = /^(photos|partners|logos|signatures|speakers)\[(\d+)\]$/;

export function createSlots() {
  let brief = null;
  let profile = null;
  let portraitRevision = 0;
  /** @type {Map<string, import('./images.js').Entry>} logo keys ('logo', 'logos[i]'), 'photo', 'qr' and the signers' 'signatures[i]'; usable entries only */
  const singles = new Map();
  /** @type {import('./images.js').Entry[]} */
  let photos = [];
  /** @type {import('./images.js').Entry[]} */
  let partners = [];
  /** The brief's photos as it arrived, so photos[i] keeps its focal point however many are added. */
  let briefPhotos = [];
  /** Logo slots added with "Add another logo", beyond those the brief names. */
  let extraLogos = [];
  /** The last file that could not be used, by slot key or group ('photos', 'partners'). */
  const errors = new Map();
  /** Files left out for a limit, by group. */
  const notes = { photos: '', partners: '' };

  const isMaster = () => !profile.identifiers.length;
  const template = () => brief.template;
  const hasPhotoSlot = () => Boolean(PHOTO_SLOT[brief.piece]?.includes(template()));
  const hasQrSlot = () => Boolean(QR_SLOT[brief.piece]?.includes(template()));
  const hasBackgroundSlot = () => Boolean(BACKGROUND_SLOT[brief.piece]?.includes(template()));
  /** A certificate's signers, at most MAX_SIGNATURES: each has a slot for a scanned signature. */
  const signers = () => (brief.piece === 'certificate' && Array.isArray(brief.signatures) ? brief.signatures.slice(0, MAX_SIGNATURES) : []);
  const lineUp = () => isSpeakerFlyer(brief) && Array.isArray(brief.speakers) ? brief.speakers.slice(0, MAX_FLYER_SPEAKERS) : [];
  /** The photo is a person's (a person piece, a slide cover's speaker), held to the cut-out rule. */
  const isPerson = () => PERSON_TEMPLATE[brief.piece] === template();
  const needsCutout = () => profile.rules.cutout === 'required' && isPerson() && brief.photoOnGradient !== true;

  // ---------------------------------------------------------------- slots and labels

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
  /** One label for a group of placeholders (photos, partners), or the fallback. */
  function groupLabel(field, fallback) {
    const labels = [...new Set(placeholderSlots(brief).filter((s) => s.slot.startsWith(`${field}[`)).map((s) => s.label).filter(Boolean))];
    return labels.length === 1 ? labels[0] : fallback;
  }
  function photoLabel() {
    if (placeholderLabel(brief.photo)) return placeholderLabel(brief.photo);
    if (brief.piece === 'slide') return isMaster() ? "speaker's photo" : "speaker's cut-out";
    return isPerson() && !isMaster() ? 'cut-out photo' : 'photo';
  }
  const qrLabel = () => placeholderLabel(brief.qr) || 'QR code';
  const backgroundLabel = () => placeholderLabel(brief.background) || 'background visual';
  const portraitAllowed = (entry, speaker) => ok(entry) && (profile.rules.cutout !== 'required' || speaker?.photoOnGradient === true || isCutout(entry.info));
  const signatureLabel = (s, i) => placeholderLabel(s?.image) || `signature ${i + 1}`;

  const photoRefused = () => {
    const p = singles.get('photo');
    return ok(p) && needsCutout() && !isCutout(p.info);
  };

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

  // ---------------------------------------------------------------- changing slots

  /**
   * Reads a file into a slot. A file that cannot be used never replaces a working one: the
   * slot keeps its file and shows the error beside it.
   * @param {string} slot 'photo', 'qr', 'logo', 'logos[i]', 'photos', 'photos[i]', 'partners', 'partners[i]',
   *   or a certificate signer's 'signatures[i]'
   * @param {File} file
   * @returns {Promise<{entry: import('./images.js').Entry, briefChanged: boolean}>}
   */
  async function setImage(slot, file) {
    if (!(file instanceof Blob)) throw new TypeError('setImage takes a File');
    const indexed = SLOT.exec(slot);
    const group = indexed ? indexed[1] : slot;
    if (!['photo', 'qr', 'background', 'logo', 'logos', 'photos', 'partners', 'signatures', 'speakers'].includes(group) || ['logos', 'signatures', 'speakers'].includes(slot)) {
      throw new Error(`unknown image slot "${slot}"; use photo, qr, background, logo, logos[i], photos, photos[i], partners, partners[i], signatures[i] or speakers[i]`);
    }
    if (group === 'signatures' && Number(indexed[2]) >= signers().length) {
      throw new Error(`no signer for "${slot}"; this brief has ${signers().length} (add the signer's name and role first)`);
    }
    if (group === 'speakers' && !lineUp()[Number(indexed[2])]) throw new Error('Add the speaker before uploading their portrait.');
    const revision = portraitRevision;
    const activeBrief = brief;
    let box = null;
    if (group === 'speakers') box = { width: 420, height: 420 };
    else if (group === 'photo' || group === 'photos' || group === 'background') box = PHOTO_BOX[brief.piece]?.[group] ?? null;
    const entry = await ingest(file, box, { toneBackground: group === 'background' });
    if (activeBrief !== brief || (group === 'speakers' && revision !== portraitRevision)) {
      release(entry);
      return { entry: { ...entry, error: 'The brief changed while the file was loading.' }, briefChanged: false };
    }
    const key = group === 'photos' || group === 'partners' ? group : slot;
    if (entry.error) {
      errors.set(key, `${entry.name}: ${entry.error}`);
      return { entry, briefChanged: false };
    }
    errors.delete(key);

    if (group === 'photos' || group === 'partners') {
      const list = group === 'photos' ? photos : partners;
      const i = indexed ? Number(indexed[2]) : list.length;
      if (group === 'photos') {
        const from = briefPhotos[i];
        entry.src = typeof srcOf(from) === 'string' ? srcOf(from) : undefined;
        if (from && typeof from === 'object' && from.focal) entry.focal = { ...from.focal };
      }
      if (i < list.length) {
        release(list[i]);
        list[i] = entry;
      } else {
        list.push(entry);
      }
      const max = group === 'photos' ? MAX_PHOTOS : MAX_PARTNERS;
      if (list.length > max) {
        list.splice(max).forEach(release);
        notes[group] = group === 'photos'
          ? `A recap takes at most ${MAX_PHOTOS} photos; the studio kept the first ${MAX_PHOTOS}.`
          : `The partner band takes at most ${MAX_PARTNERS} logos; the studio kept the first ${MAX_PARTNERS}.`;
      }
      if (group === 'photos') writePhotos();
      return { entry, briefChanged: group === 'photos' };
    }

    if (group === 'logo' || group === 'logos') {
      const v = briefValue(slot);
      const named = v && typeof v === 'object' && (v.ground === 'light' || v.ground === 'dark') ? v.ground : null;
      entry.ground = named ?? entry.guess;
      entry.confirmed = Boolean(named);
    }
    if (group === 'background') {
      const prev = brief.background;
      if (prev && typeof prev === 'object' && prev.focal) entry.focal = { ...prev.focal };
    }
    if (group === 'speakers') {
      const sp = lineUp()[Number(indexed[2])];
      if (sp?.photo && typeof sp.photo === 'object' && sp.photo.focal) entry.focal = { ...sp.photo.focal };
    }
    release(singles.get(slot));
    singles.set(slot, entry);
    return { entry, briefChanged: false };
  }

  /** @returns {boolean} whether the brief changed */
  function remove(key) {
    const m = /^(photos|partners)\[(\d+)\]$/.exec(key);
    if (m) {
      const list = m[1] === 'photos' ? photos : partners;
      release(list[Number(m[2])]);
      list.splice(Number(m[2]), 1);
      notes[m[1]] = '';
      if (m[1] === 'photos') writePhotos();
      return m[1] === 'photos';
    }
    release(singles.get(key));
    singles.delete(key);
    errors.delete(key);
    extraLogos = extraLogos.filter((k) => k !== key);
    return false;
  }

  /** The user's answer to "which grounds is this file for?". */
  function setGround(key, ground) {
    const e = singles.get(key);
    if (e && (ground === 'light' || ground === 'dark')) {
      e.ground = ground;
      e.confirmed = true;
    }
  }
  const confirmGround = (key) => {
    const e = singles.get(key);
    if (e) e.confirmed = true;
  };

  /**
   * A signer was taken out of the brief at index i: its scanned signature goes, and the later
   * signers' scans move up with them.
   */
  function removeSignature(i) {
    release(singles.get(`signatures[${i}]`));
    for (let j = i; j < MAX_SIGNATURES; j++) {
      const next = singles.get(`signatures[${j + 1}]`);
      if (next) singles.set(`signatures[${j}]`, next);
      else singles.delete(`signatures[${j}]`);
      errors.delete(`signatures[${j}]`);
    }
  }

  function removeSpeaker(i) {
    portraitRevision++;
    release(singles.get('speakers[' + i + ']'));
    for (let j = i; j < MAX_FLYER_SPEAKERS; j++) {
      const key = 'speakers[' + j + ']';
      const next = 'speakers[' + (j + 1) + ']';
      if (singles.has(next)) singles.set(key, singles.get(next));
      else singles.delete(key);
      if (errors.has(next)) errors.set(key, errors.get(next));
      else errors.delete(key);
    }
  }

  /** Reorders stored speaker portraits to match a permutation of original indices. */
  function reorderSpeakers(order) {
    portraitRevision++;
    const saved = order.map((oldIdx) => ({
      entry: singles.get(`speakers[${oldIdx}]`),
      err: errors.get(`speakers[${oldIdx}]`),
    }));
    for (let i = 0; i < MAX_FLYER_SPEAKERS; i++) {
      const key = `speakers[${i}]`;
      const item = saved[i];
      if (item?.entry) singles.set(key, item.entry);
      else singles.delete(key);
      if (item?.err) errors.set(key, item.err);
      else errors.delete(key);
    }
  }

  function setSpeakerOnGradient(i, on) {
    const s = brief?.speakers?.[i];
    if (!s) return;
    if (on) s.photoOnGradient = true;
    else delete s.photoOnGradient;
  }

  function setBackgroundStyle(style) {
    if (!brief) return;
    if (!style || style === 'auto') delete brief.backgroundStyle;
    else brief.backgroundStyle = style;
  }

  /** A new logo slot; returns its key. */
  function addLogoSlot() {
    const keys = logoKeys();
    let n = Array.isArray(brief.logos) ? brief.logos.length : 0;
    while (keys.includes(`logos[${n}]`)) n++;
    extraLogos.push(`logos[${n}]`);
    return `logos[${n}]`;
  }

  /** Moves a photo's focal point (recap index, 'background', or 'speakers[i]'); call commitFocal() when done. */
  function setFocal(target, x, y) {
    const e = typeof target === 'number' ? photos[target] : singles.get(target);
    if (!e) return null;
    e.focal = { x: round2(x), y: round2(y) };
    return e.focal;
  }
  function commitFocal(target) {
    if (typeof target === 'number' || target === undefined) {
      writePhotos();
      return;
    }
    if (target === 'background') {
      const e = singles.get('background');
      if (e?.focal) {
        const src = srcOf(brief.background) || `upload: ${backgroundLabel()}`;
        brief.background = { src, focal: e.focal };
      }
      return;
    }
    const m = /^speakers\[(\d+)\]$/.exec(String(target));
    if (m) {
      const idx = Number(m[1]);
      const e = singles.get(target);
      const sp = brief?.speakers?.[idx];
      if (e?.focal && sp) {
        const src = srcOf(sp.photo) || `upload: portrait of ${sp.name || `speaker ${idx + 1}`}`;
        sp.photo = { src, focal: e.focal };
      }
    }
  }

  function setOnGradient(on) {
    if (on) brief.photoOnGradient = true;
    else delete brief.photoOnGradient;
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
    if (hasQrSlot() && ok(qr)) out.qr = { src: qr.url, width: qr.width, height: qr.height };
    const bg = singles.get('background');
    if (hasBackgroundSlot() && ok(bg)) {
      out.background = {
        src: bg.url,
        width: bg.width,
        height: bg.height,
        ...(bg.tones ? { tones: bg.tones } : {}),
        ...(bg.focal ? { focal: bg.focal } : {}),
      };
    }
    if (partners.some(ok)) out.partners = partners.filter(ok).map((e) => ({ src: e.url, width: e.width, height: e.height }));
    // By signer, so each scan stays with its name; a signer without one signs by hand.
    const scans = signers().map((_, i) => singles.get(`signatures[${i}]`));
    if (scans.some(ok)) out.signatures = scans.map((e) => (ok(e) ? { src: e.url, width: e.width, height: e.height } : null));
    const list = lineUp();
    const portraits = list.map((_, i) => singles.get('speakers[' + i + ']'));
    if (portraits.some(ok)) {
      out.speakers = portraits.map((e, i) => (portraitAllowed(e, list[i])
        ? { src: e.url, width: e.width, height: e.height, cutout: isCutout(e.info), ...(e.focal ? { focal: e.focal } : {}) }
        : null));
    }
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
    delete out.background;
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

  /** What blocks every download beyond the brand rules: a logo whose ground is unconfirmed. */
  function blockers() {
    if (!isMaster()) return lineUp().flatMap((s, i) => {
      const portrait = singles.get('speakers[' + i + ']');
      return ok(portrait) && !portraitAllowed(portrait, s) ? ['speakers[' + i + '].photo: use a transparent cut-out portrait, tick Already on ExCom gradient, or remove the photo'] : [];
    });
    return logoKeys().map((k) => singles.get(k)).filter((e) => ok(e) && !e.confirmed)
      .map((e) => `logo: ${LOGO_UNCONFIRMED} (${e.name})`);
  }

  function imageInfo(slot) {
    const m = SLOT.exec(slot);
    const listed = m && (m[1] === 'photos' || m[1] === 'partners');
    const e = listed ? (m[1] === 'photos' ? photos : partners)[Number(m[2])] : singles.get(slot);
    if (!e) return null;
    const { url, info, ...rest } = e;
    return { ...rest, cutout: info ? isCutout(info) : undefined, hasAlpha: info?.hasAlpha };
  }

  return {
    /**
     * A new brief clears every image; the same brief edited (profile, fields) keeps them.
     * @param {object} b the studio's live brief (photos and photoOnGradient are written to it)
     * @param {object} p its profile
     * @param {{reset?: boolean}} [opts]
     */
    setBrief(b, p, { reset = false } = {}) {
      brief = b;
      profile = p;
      if (!reset) return;
      singles.forEach(release);
      singles.clear();
      photos.forEach(release);
      partners.forEach(release);
      photos = [];
      partners = [];
      extraLogos = [];
      briefPhotos = Array.isArray(b.photos) ? structuredClone(b.photos) : [];
      errors.clear();
      notes.photos = '';
      notes.partners = '';
    },
    setImage,
    remove,
    setGround,
    confirmGround,
    addLogoSlot,
    removeSignature,
    removeSpeaker,
    reorderSpeakers,
    setSpeakerOnGradient,
    setBackgroundStyle,
    setFocal,
    commitFocal,
    setOnGradient,
    clearNote: (group) => {
      notes[group] = '';
    },
    assets,
    infos,
    checkedBrief,
    blockers,
    imageInfo,
    // what the panel draws
    view: () => ({
      brief,
      profile,
      master: isMaster(),
      template: template(),
      hasPhotoSlot: hasPhotoSlot(),
      hasQrSlot: hasQrSlot(),
      hasBackgroundSlot: hasBackgroundSlot(),
      background: singles.get('background') ?? null,
      backgroundLabel: backgroundLabel(),
      namedBackground: namedFile(brief.background),
      photo: singles.get('photo') ?? null,
      photoLabel: photoLabel(),
      photoRefused: photoRefused(),
      photos,
      photosLabel: groupLabel('photos', 'photos'),
      expectedPhotos: Array.isArray(brief.photos) && !photos.some(ok) ? brief.photos.length : 0,
      logos: logoKeys().map((key, i) => ({ key, label: logoLabel(key, i), entry: singles.get(key) ?? null, named: namedFile(briefValue(key)), extra: extraLogos.includes(key) })),
      qr: singles.get('qr') ?? null,
      qrLabel: qrLabel(),
      partners,
      partnersLabel: groupLabel('partners', 'partner logos'),
      signatures: signers().map((s, i) => ({ key: `signatures[${i}]`, label: signatureLabel(s, i), signer: s?.name ?? '', entry: singles.get(`signatures[${i}]`) ?? null, named: namedFile(s?.image) })),
      speakers: lineUp().map((s, i) => {
        const key = 'speakers[' + i + ']';
        const entry = singles.get(key) ?? null;
        return {
          key,
          index: i,
          name: s.name,
          role: s.role ?? '',
          photoOnGradient: s.photoOnGradient === true,
          refused: ok(entry) && !portraitAllowed(entry, s),
          entry,
          named: namedFile(s.photo),
        };
      }),
      errors,
      notes,
      namedPhoto: namedFile(brief.photo),
    }),
  };
}

export { ok as usable };
