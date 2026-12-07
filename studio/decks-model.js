// Image slot state and PPTX media rasteriser for Studio Decks mode.
// Holds uploaded files in browser memory only (blob: URLs), enforces logo ground confirmation
// and Section speaker cut-out rules, and converts SVG/image URLs to PNG Uint8Arrays on canvas
// when exporting editable .pptx files in the browser.

import { isCutout } from '../engine/rules.js';
import { MAX_SLIDE_PARTNERS, MAX_SLIDE_PEOPLE } from '../engine/slides/registry.js';
import { ingest, release } from './images.js';
import { LOGO_UNCONFIRMED, MAX_LOGOS, namedFile, usable as ok } from './slots-model.js';

const SLIDE_IMG_BOX = { width: 1920, height: 1080 };
const SPEAKER_BOX = { width: 480, height: 480 };
const srcOf = (v) => (typeof v === 'string' ? v : v?.src);
const placeholderLabel = (v) => {
  const s = srcOf(v);
  if (typeof s !== 'string' || !s.startsWith('upload:')) return null;
  return s.slice('upload:'.length).trim() || null;
};

export function createDeckSlots() {
  let deck = null;
  let profile = null;
  const singles = new Map();
  let partners = [];
  let extraLogos = [];
  const errors = new Map();
  let partnersNote = '';

  const isMaster = () => !profile?.identifiers?.length;

  const logoKeys = () => {
    const keys = [];
    if (deck?.logo !== undefined) keys.push('logo');
    if (Array.isArray(deck?.logos)) deck.logos.forEach((_, i) => keys.push(`logos[${i}]`));
    for (const k of extraLogos) if (!keys.includes(k)) keys.push(k);
    for (const k of singles.keys()) if (/^logos?(\[\d+\])?$/.test(k) && !keys.includes(k)) keys.push(k);
    if (!keys.length) keys.push('logo');
    return keys;
  };

  const deckLogoValue = (key) => {
    const m = /^logos\[(\d+)\]$/.exec(key);
    return m ? deck?.logos?.[Number(m[1])] : deck?.logo;
  };

  const logoLabel = (key, i) => {
    const v = deckLogoValue(key);
    const ph = placeholderLabel(v);
    if (ph) return ph;
    if (v && typeof v === 'object' && v.ground === 'dark') return 'reversed logo';
    return i === 0 ? 'unit logo' : 'another logo';
  };

  const imageSlots = () => {
    if (!deck) return [];
    const out = [];
    const seen = new Set();
    if (deck.images && typeof deck.images === 'object') {
      for (const [k, v] of Object.entries(deck.images)) {
        const key = `images.${k}`;
        seen.add(key);
        out.push({
          key,
          label: placeholderLabel(v) || (typeof v === 'object' && (v.caption || v.alt)) || k,
          named: namedFile(v),
          entry: singles.get(key) ?? null,
        });
      }
    }
    (deck.slides ?? []).forEach((s, si) => {
      const raw = srcOf(s?.image);
      if (typeof raw === 'string') {
        if (raw.startsWith('upload:')) {
          const key = `slides[${si}].image`;
          if (!seen.has(key)) {
            seen.add(key);
            out.push({ key, label: raw.slice('upload:'.length).trim() || s.title || `slide ${si + 1} image`, named: null, entry: singles.get(key) ?? null });
          }
        } else if (raw.startsWith('slot:')) {
          const k = raw.slice('slot:'.length).trim();
          const key = `images.${k}`;
          if (k && !seen.has(key)) {
            seen.add(key);
            out.push({ key, label: s?.image?.alt || k, named: null, entry: singles.get(key) ?? null });
          }
        }
      }
    });
    return out;
  };

  const speakerSlots = () => {
    if (!deck) return [];
    const out = [];
    (deck.slides ?? []).forEach((s, si) => {
      if (s.layout === 'people' && Array.isArray(s.people)) {
        s.people.slice(0, MAX_SLIDE_PEOPLE).forEach((p, pi) => {
          const key = `slides[${si}].people[${pi}]`;
          out.push({ key, person: p, label: p.name || `Speaker ${pi + 1}`, entry: singles.get(key) ?? null });
        });
      }
    });
    if (!out.length && Array.isArray(deck.speakers)) {
      deck.speakers.slice(0, MAX_SLIDE_PEOPLE).forEach((p, pi) => {
        const key = `speakers[${pi}]`;
        out.push({ key, person: p, label: p.name || `Speaker ${pi + 1}`, entry: singles.get(key) ?? null });
      });
    }
    return out;
  };

  const hasQrSlot = () => Boolean(deck?.qr !== undefined || (deck?.slides ?? []).some((s) => s.layout === 'closing' || s.qr !== undefined));
  const hasPartnerSlot = () => Boolean((deck?.partners?.length ?? 0) > 0 || (deck?.slides ?? []).some((s) => s.layout === 'partners'));
  const portraitAllowed = (entry, p) => ok(entry) && (profile.rules.cutout !== 'required' || p?.photoOnGradient === true || isCutout(entry.info));

  async function setImage(slot, file) {
    if (!(file instanceof Blob)) throw new TypeError('setImage takes a File');
    const activeDeck = deck;
    let group = slot;
    let idx = null;
    const mArr = /^(logos|partners|speakers)\[(\d+)\]$/.exec(slot);
    const mSlideImg = /^slides\[(\d+)\]\.image$/.exec(slot);
    const mSlidePpl = /^slides\[(\d+)\]\.people\[(\d+)\]$/.exec(slot);
    const mImg = /^images\.([A-Za-z0-9_-]+)$/.exec(slot);
    if (mArr) {
      group = mArr[1];
      idx = Number(mArr[2]);
    } else if (mSlideImg) {
      group = 'slideImage';
    } else if (mSlidePpl) {
      group = 'speakers';
    } else if (mImg) {
      group = 'images';
    }
    if (!['logo', 'logos', 'qr', 'images', 'slideImage', 'speakers', 'partners'].includes(group)) {
      throw new Error(`unknown deck image slot "${slot}"`);
    }

    const box = group === 'speakers' ? SPEAKER_BOX : (group === 'images' || group === 'slideImage') ? SLIDE_IMG_BOX : null;
    const entry = await ingest(file, box);
    if (activeDeck !== deck) {
      release(entry);
      return { entry: { ...entry, error: 'The deck changed while the file was loading.' } };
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
      if (partners.length > MAX_SLIDE_PARTNERS) {
        partners.splice(MAX_SLIDE_PARTNERS).forEach(release);
        partnersNote = `Partners takes at most ${MAX_SLIDE_PARTNERS} logos; kept the first ${MAX_SLIDE_PARTNERS}.`;
      }
      return { entry };
    }

    if (group === 'logo' || group === 'logos') {
      const prev = singles.get(slot);
      if (prev) release(prev);
      const declared = deckLogoValue(slot);
      const declaredGround = typeof declared === 'object' ? declared?.ground : null;
      const ground = declaredGround ?? entry.info?.groundGuess ?? 'light';
      singles.set(slot, { ...entry, ground, confirmed: Boolean(declaredGround) });
      return { entry: singles.get(slot) };
    }

    const prev = singles.get(slot);
    if (prev) release(prev);
    singles.set(slot, entry);
    return { entry };
  }

  return {
    setDeck(d, p, { reset = false } = {}) {
      deck = d;
      profile = p;
      if (reset) {
        singles.forEach(release);
        singles.clear();
        partners.forEach(release);
        partners = [];
        extraLogos = [];
        errors.clear();
        partnersNote = '';
      }
    },
    setImage,
    remove(slot) {
      errors.delete(slot);
      if (slot.startsWith('partners[')) {
        const idx = Number(/^partners\[(\d+)\]$/.exec(slot)?.[1] ?? -1);
        if (idx >= 0 && idx < partners.length) {
          release(partners[idx]);
          partners.splice(idx, 1);
        }
        return;
      }
      const prev = singles.get(slot);
      if (prev) {
        release(prev);
        singles.delete(slot);
      }
    },
    setLogoGround(slot, ground) {
      const e = singles.get(slot);
      if (e) singles.set(slot, { ...e, ground, confirmed: true });
    },
    confirmLogo(slot) {
      const e = singles.get(slot);
      if (e) singles.set(slot, { ...e, confirmed: true });
    },
    addLogoSlot() {
      const existing = logoKeys();
      if (existing.length >= MAX_LOGOS) return;
      extraLogos.push(`logos[${existing.length}]`);
    },
    view() {
      return {
        isMaster: isMaster(),
        logos: isMaster() ? logoKeys().map((k, i) => ({ key: k, label: logoLabel(k, i), entry: singles.get(k) ?? null, error: errors.get(k) ?? null })) : [],
        canAddLogo: isMaster() && logoKeys().length < MAX_LOGOS,
        images: imageSlots().map((s) => ({ ...s, error: errors.get(s.key) ?? null })),
        speakers: speakerSlots().map((s) => ({ ...s, error: errors.get(s.key) ?? null })),
        hasQr: hasQrSlot(),
        qr: singles.get('qr') ?? null,
        qrError: errors.get('qr') ?? null,
        hasPartners: hasPartnerSlot(),
        partners,
        partnersNote,
        partnersError: errors.get('partners') ?? null,
      };
    },
    logos() {
      return logoKeys()
        .map((k) => singles.get(k))
        .filter((e) => ok(e))
        .map((e) => ({ src: e.url, ground: e.ground ?? 'light', confirmed: Boolean(e.confirmed) }));
    },
    assets() {
      const out = {};
      for (const [k, e] of singles) {
        if (!ok(e)) continue;
        out[k] = { src: e.url, width: e.info?.width, height: e.info?.height };
      }
      partners.forEach((p, idx) => {
        if (ok(p)) out[`partners[${idx}]`] = { src: p.url, width: p.info?.width, height: p.info?.height };
      });
      return out;
    },
    infos() {
      const out = {};
      for (const s of speakerSlots()) {
        if (ok(s.entry)) out[s.key] = s.entry.info;
      }
      return out;
    },
    blockers() {
      const out = [];
      if (isMaster()) {
        for (const k of logoKeys()) {
          const e = singles.get(k);
          if (ok(e) && !e.confirmed) out.push(LOGO_UNCONFIRMED);
        }
      }
      for (const s of speakerSlots()) {
        if (ok(s.entry) && !portraitAllowed(s.entry, s.person)) {
          out.push(`${s.label}: Section speaker portraits must be a transparent PNG cut-out on the ExCom gradient.`);
        }
      }
      return [...new Set(out)];
    },
    imageInfo: (slot) => singles.get(slot)?.info ?? null,
  };
}

/**
 * Resolves every image `src` referenced across `scenes` in the browser into crisp PNG bytes
 * (rasterising SVGs such as Section identifiers on canvas cleanly at 2x so PowerPoint and
 * Google Slides render them crisply without SVG compatibility gaps).
 */
export async function resolveDeckMediaForPptx(scenes) {
  const media = new Map();
  const urls = new Set();
  for (const scene of scenes) {
    for (const box of scene.boxes ?? []) {
      if (box.kind === 'image' && box.src && !box.isPlaceholder) urls.add(box.src);
    }
  }
  for (const url of urls) {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = url;
      await img.decode();
      const natW = img.naturalWidth || 800;
      const natH = img.naturalHeight || 200;
      // Rasterise SVGs at crisp high resolution (at least 960 px wide for logos).
      const isSvg = /\.svg($|\?)/i.test(url) || url.startsWith('data:image/svg');
      const scale = isSvg && natW < 960 ? 960 / natW : 1;
      const w = Math.max(1, Math.round(natW * scale));
      const h = Math.max(1, Math.round(natH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob) {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        media.set(url, { bytes, ext: 'png', width: w, height: h });
      }
    } catch {
      // Unresolvable URLs cleanly fall back to placeholder boxes in PPTX.
    }
  }
  return media;
}
