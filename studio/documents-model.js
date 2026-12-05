// Image slot state for Studio Documents mode. Mirrors studio/slots-model.js without touching
// graphic slots: holds uploaded files in memory only, reads accepted slot families from
// studio/document-facts.js (schema-driven), preserves full screenshot resolution (so sharp
// figures pass the 150 dpi check), tones optional cover visuals via engine/tone.js, and enforces
// logo ground confirmation and Section speaker cut-out rules.

import { isCutout, MAX_PARTNERS, MAX_SIGNATURES } from '../engine/rules.js';
import { documentPlaceholderSlots, markdownImageRefs } from '../engine/document.js';
import { ingest, release } from './images.js';
import { documentTakesSlot } from './document-facts.js';
import { LOGO_UNCONFIRMED, MAX_LOGOS, namedFile, usable as ok } from './slots-model.js';

const COVER_BOX = { width: 1600, height: 2200 };
const SPEAKER_BOX = { width: 420, height: 420 };
const srcOf = (v) => (typeof v === 'string' ? v : v?.src);
const placeholderLabel = (v) => {
  const s = srcOf(v);
  if (typeof s !== 'string' || !s.startsWith('upload:')) return null;
  return s.slice('upload:'.length).trim() || null;
};

export function createDocumentSlots() {
  let doc = null;
  let profile = null;
  /** @type {Map<string, import('./images.js').Entry>} */
  const singles = new Map();
  /** @type {import('./images.js').Entry[]} */
  let partners = [];
  let extraLogos = [];
  const errors = new Map();
  let partnersNote = '';

  const isMaster = () => !profile.identifiers.length;
  const takes = (kind) => documentTakesSlot(doc?.document, kind);

  const logoKeys = () => {
    const keys = [];
    if (doc.logo !== undefined) keys.push('logo');
    if (Array.isArray(doc.logos)) doc.logos.forEach((_, i) => keys.push(`logos[${i}]`));
    for (const k of extraLogos) if (!keys.includes(k)) keys.push(k);
    for (const k of singles.keys()) if (/^logos?(\[\d+\])?$/.test(k) && !keys.includes(k)) keys.push(k);
    if (!keys.length) keys.push('logo');
    return keys;
  };

  const docLogoValue = (key) => {
    const m = /^logos\[(\d+)\]$/.exec(key);
    return m ? doc.logos?.[Number(m[1])] : doc.logo;
  };

  const logoLabel = (key, i) => {
    const v = docLogoValue(key);
    const ph = placeholderLabel(v);
    if (ph) return ph;
    if (v && typeof v === 'object' && v.ground === 'dark') return 'reversed logo';
    return i === 0 ? 'unit logo' : 'another logo';
  };

  /** Discovers all named (`images.<k>`) and inline (`figures[i]`) figure slots in the open document. */
  const figureSlots = () => {
    if (!takes('images') && !takes('figures')) return [];
    const out = [];
    const seen = new Set();
    if (doc.images && typeof doc.images === 'object') {
      for (const [k, v] of Object.entries(doc.images)) {
        const key = `images.${k}`;
        seen.add(key);
        out.push({
          key,
          id: k,
          kind: 'named',
          label: placeholderLabel(v) || (typeof v === 'object' && v.caption) || k,
          named: namedFile(v),
          entry: singles.get(key) ?? null,
        });
      }
    }
    for (const ref of markdownImageRefs(doc.body)) {
      if (ref.isUpload) {
        const key = `figures[${ref.index}]`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({
            key,
            id: ref.index,
            kind: 'inline',
            label: ref.target.slice('upload:'.length).trim() || ref.alt || `figure ${ref.index + 1}`,
            named: null,
            entry: singles.get(key) ?? null,
          });
        }
      } else if (ref.slotKey && !seen.has(`images.${ref.slotKey}`)) {
        const key = `images.${ref.slotKey}`;
        seen.add(key);
        out.push({
          key,
          id: ref.slotKey,
          kind: 'named',
          label: ref.alt || ref.slotKey,
          named: null,
          entry: singles.get(key) ?? null,
        });
      }
    }
    return out;
  };

  const signers = () => (takes('signatures') && Array.isArray(doc.signatures) ? doc.signatures.slice(0, MAX_SIGNATURES) : []);
  const speakers = () => (takes('speakers') && Array.isArray(doc.speakers) ? doc.speakers : []);
  const portraitAllowed = (entry, sp) => ok(entry) && (profile.rules.cutout !== 'required' || sp?.photoOnGradient === true || isCutout(entry.info));

  async function setImage(slot, file) {
    if (!(file instanceof Blob)) throw new TypeError('setImage takes a File');
    const activeDoc = doc;
    let group = slot;
    let idx = null;
    const mArr = /^(logos|partners|signatures|speakers|figures)\[(\d+)\]$/.exec(slot);
    const mImg = /^images\.([A-Za-z0-9_-]+)$/.exec(slot);
    if (mArr) {
      group = mArr[1];
      idx = Number(mArr[2]);
    } else if (mImg) {
      group = 'images';
    }
    if (!['logo', 'logos', 'coverImage', 'images', 'figures', 'signatures', 'speakers', 'partners'].includes(group)) {
      throw new Error(`unknown document image slot "${slot}"`);
    }

    let box = null;
    if (group === 'coverImage') box = COVER_BOX;
    else if (group === 'speakers') box = SPEAKER_BOX;
    // Never downscale logos, signatures, or document figures (screenshots must preserve print DPI).
    const entry = await ingest(file, box, { toneBackground: group === 'coverImage' });
    if (activeDoc !== doc) {
      release(entry);
      return { entry: { ...entry, error: 'The document changed while the file was loading.' } };
    }
    const errKey = group === 'partners' ? 'partners' : slot;
    if (entry.error) {
      errors.set(errKey, `${entry.name}: ${entry.error}`);
      return { entry };
    }
    errors.delete(errKey);

    if (group === 'partners') {
      const i = idx ?? partners.length;
      if (i < partners.length) {
        release(partners[i]);
        partners[i] = entry;
      } else {
        partners.push(entry);
      }
      if (partners.length > MAX_PARTNERS) {
        partners.splice(MAX_PARTNERS).forEach(release);
        partnersNote = `The partner band takes at most ${MAX_PARTNERS} logos; the studio kept the first ${MAX_PARTNERS}.`;
      }
      return { entry };
    }

    if (group === 'logo' || group === 'logos') {
      const v = docLogoValue(slot);
      const named = v && typeof v === 'object' && (v.ground === 'light' || v.ground === 'dark') ? v.ground : null;
      entry.ground = named ?? entry.guess;
      entry.confirmed = Boolean(named);
    }

    release(singles.get(slot));
    singles.set(slot, entry);
    return { entry };
  }

  function remove(key) {
    const m = /^partners\[(\d+)\]$/.exec(key);
    if (m) {
      release(partners[Number(m[1])]);
      partners.splice(Number(m[1]), 1);
      partnersNote = '';
      return;
    }
    release(singles.get(key));
    singles.delete(key);
    errors.delete(key);
    extraLogos = extraLogos.filter((k) => k !== key);
  }

  function setGround(key, ground) {
    const e = singles.get(key);
    if (e && (ground === 'light' || ground === 'dark')) {
      e.ground = ground;
      e.confirmed = true;
    }
  }
  function confirmGround(key) {
    const e = singles.get(key);
    if (e) e.confirmed = true;
  }
  function addLogoSlot() {
    const keys = logoKeys();
    let n = Array.isArray(doc.logos) ? doc.logos.length : 0;
    while (keys.includes(`logos[${n}]`)) n++;
    extraLogos.push(`logos[${n}]`);
    return `logos[${n}]`;
  }
  function removeSignature(i) {
    release(singles.get(`signatures[${i}]`));
    for (let j = i; j < MAX_SIGNATURES; j++) {
      const next = singles.get(`signatures[${j + 1}]`);
      if (next) singles.set(`signatures[${j}]`, next);
      else singles.delete(`signatures[${j}]`);
      errors.delete(`signatures[${j}]`);
    }
  }

  function assets() {
    const out = {};
    const logos = logoKeys().map((k) => singles.get(k)).filter(ok);
    if (logos.length) out.logo = logos.map((e) => ({ src: e.url, ground: e.ground, confirmed: e.confirmed, width: e.width, height: e.height }));
    const cover = singles.get('coverImage');
    if (takes('coverImage') && ok(cover)) {
      out.coverImage = { src: cover.url, width: cover.width, height: cover.height, ...(cover.tones ? { tones: cover.tones } : {}) };
    }
    const figs = figureSlots();
    const namedMap = {};
    const inlineArr = [];
    for (const f of figs) {
      if (!ok(f.entry)) continue;
      const item = { src: f.entry.url, width: f.entry.width, height: f.entry.height };
      if (f.kind === 'named') namedMap[f.id] = item;
      else inlineArr[f.id] = item;
    }
    if (Object.keys(namedMap).length) out.images = namedMap;
    if (inlineArr.some(Boolean)) out.figures = inlineArr;

    const scans = signers().map((_, i) => singles.get(`signatures[${i}]`));
    if (scans.some(ok)) out.signatures = scans.map((e) => (ok(e) ? { src: e.url, width: e.width, height: e.height } : null));

    const spList = speakers();
    const portraits = spList.map((_, i) => singles.get(`speakers[${i}]`));
    if (portraits.some(ok)) {
      out.speakers = portraits.map((e, i) => (portraitAllowed(e, spList[i]) ? { src: e.url, width: e.width, height: e.height, cutout: isCutout(e.info) } : null));
    }

    if (takes('partners') && partners.some(ok)) {
      out.partners = partners.filter(ok).map((e) => ({ src: e.url, width: e.width, height: e.height }));
    }
    return out;
  }

  function infos() {
    const out = {};
    speakers().forEach((_, i) => {
      const e = singles.get(`speakers[${i}]`);
      if (ok(e)) out[`speakers[${i}]`] = e.info;
    });
    return out;
  }

  function blockers() {
    const list = [];
    if (isMaster()) {
      for (const k of logoKeys()) {
        const e = singles.get(k);
        if (ok(e) && !e.confirmed) list.push(`logo: ${LOGO_UNCONFIRMED} (${e.name})`);
      }
      if (!logoKeys().some((k) => ok(singles.get(k)))) {
        list.push('logo: upload your unit logo under Your images before exporting a master brand document');
      }
    }
    return list;
  }

  function imageInfo(slot) {
    const m = /^partners\[(\d+)\]$/.exec(slot);
    const e = m ? partners[Number(m[1])] : singles.get(slot);
    if (!e) return null;
    const { url, info, ...rest } = e;
    return { ...rest, cutout: info ? isCutout(info) : undefined, hasAlpha: info?.hasAlpha };
  }

  return {
    setDoc(d, p, { reset = false } = {}) {
      doc = d;
      profile = p;
      if (!reset) return;
      singles.forEach(release);
      singles.clear();
      partners.forEach(release);
      partners = [];
      extraLogos = [];
      errors.clear();
      partnersNote = '';
    },
    setImage,
    remove,
    setGround,
    confirmGround,
    addLogoSlot,
    removeSignature,
    assets,
    infos,
    blockers,
    imageInfo,
    view: () => ({
      doc,
      profile,
      master: isMaster(),
      takesCover: takes('coverImage'),
      takesPartners: takes('partners'),
      logos: logoKeys().map((key, i) => ({
        key,
        label: logoLabel(key, i),
        entry: singles.get(key) ?? null,
        named: namedFile(docLogoValue(key)),
        extra: extraLogos.includes(key),
      })),
      canAddLogo: logoKeys().length < MAX_LOGOS,
      cover: singles.get('coverImage') ?? null,
      coverLabel: placeholderLabel(doc.coverImage) || 'cover visual',
      namedCover: namedFile(doc.coverImage),
      figures: figureSlots(),
      signatures: signers().map((s, i) => ({
        key: `signatures[${i}]`,
        label: placeholderLabel(s?.image) || `signature ${i + 1}`,
        signer: s?.name ?? '',
        entry: singles.get(`signatures[${i}]`) ?? null,
        named: namedFile(s?.image),
      })),
      speakers: speakers().map((s, i) => ({
        key: `speakers[${i}]`,
        index: i,
        name: s?.name ?? '',
        role: s?.role ?? '',
        photoOnGradient: s?.photoOnGradient === true,
        entry: singles.get(`speakers[${i}]`) ?? null,
        named: namedFile(s?.photo),
      })),
      partners,
      partnersNote,
      placeholders: documentPlaceholderSlots(doc),
      errors,
    }),
  };
}
