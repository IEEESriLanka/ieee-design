// Presentation decks (16:9): Markdown outline with YAML front matter, 13 fixed slide layouts,
// schema validation, fragment encoding (#deck= / #deckz= raw-deflate), and upload slot discovery.
// Plain ES module, zero Node APIs, so it runs unchanged in the browser and Node 22+.
// engine/deck.schema.json documents the same shape; tests keep the two in step.

import { deflateSync, inflateSync } from 'fflate';
import { PROFILES } from './brief.js';
import { ACCENT_IDS } from './profiles/ieee-master/accents.js';
import { parseDocument, serializeDocument, stripCodeFences } from './document.js';

export const SLIDE_LAYOUTS = [
  'title',
  'agenda',
  'section',
  'bullets',
  'two-column',
  'image-text',
  'full-image',
  'stats',
  'quote',
  'people',
  'timeline',
  'partners',
  'closing',
];

const RAW_PREFIX = '#deck=';
const ZIP_PREFIX = '#deckz=';
const COMPRESS_OVER = 4000;
const READ_ERROR = 'The deck link could not be read. Ask the chatbot for a fresh link or paste the Markdown outline below.';

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const unit = (n) => typeof n === 'number' && n >= 0 && n <= 1;
const slotSrc = (v) => (typeof v === 'string' ? v : isObject(v) && typeof v.src === 'string' ? v.src : null);

/** Quick detector for Markdown deck files (front matter includes `deck: true`). */
export function isDeckMarkdown(markdown) {
  if (typeof markdown !== 'string') return false;
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown);
  if (!m) return false;
  return /^\s*deck\s*:\s*true\s*(?:#.*)?$/m.test(m[1]);
}

// ------------------------------------------------------------------ slide outline parser

const SLIDE_DIRECTIVES = new Set([
  'layout', 'kicker', 'subtitle', 'number', 'attribution', 'role',
  'image', 'imagePosition', 'qr', 'email', 'web', 'contact', 'award', 'partnersLabel',
]);

function splitSlidesRaw(body) {
  const lines = String(body ?? '').split(/\r?\n/);
  const chunks = [];
  let current = null;
  let inFence = false;
  let fenceChar = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (!inFence) {
        inFence = true;
        fenceChar = fence[1][0];
      } else if (line.trim().startsWith(fenceChar.repeat(3))) {
        inFence = false;
      }
    }
    if (!inFence && /^##\s+(.+?)\s*$/.test(line)) {
      if (current) chunks.push(current);
      current = { heading: line.replace(/^##\s+/, '').trim(), lines: [] };
      continue;
    }
    if (current) current.lines.push(line);
  }
  if (current) chunks.push(current);
  // Strip trailing slide separator `---` lines from each slide chunk.
  for (const c of chunks) {
    while (c.lines.length && /^\s*(?:---+\s*)?$/.test(c.lines[c.lines.length - 1])) {
      c.lines.pop();
    }
  }
  return chunks;
}

function extractNotes(lines) {
  const out = [];
  const notes = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*:::notes\s*$/i.test(line)) {
      i++;
      while (i < lines.length && !/^\s*:::\s*$/.test(lines[i])) {
        notes.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      continue;
    }
    const inlineNote = /^\s*notes\s*:\s*(.*)$/i.exec(line);
    if (inlineNote) {
      if (inlineNote[1].trim()) notes.push(inlineNote[1].trim());
      i++;
      while (i < lines.length) {
        notes.push(lines[i]);
        i++;
      }
      break;
    }
    out.push(line);
    i++;
  }
  return { contentLines: out, notes: notes.join('\n').trim() };
}

function parseBulletItems(lines) {
  const items = [];
  for (const raw of lines) {
    const m = /^\s*(?:[-*+]|\d+\.)\s+(.+)$/.exec(raw);
    if (m) items.push(m[1].trim());
  }
  return items;
}

function parsePipedRows(items) {
  return items.map((line) => line.split('|').map((s) => s.trim()));
}

function parseColumns(lines) {
  const cols = [];
  let current = null;
  for (const line of lines) {
    const h = /^###\s+(.+?)\s*$/.exec(line);
    if (h) {
      if (current) cols.push(current);
      current = { heading: h[1].trim(), bullets: [], paragraphs: [] };
      continue;
    }
    if (!current) {
      if (!line.trim()) continue;
      current = { heading: '', bullets: [], paragraphs: [] };
    }
    const b = /^\s*(?:[-*+]|\d+\.)\s+(.+)$/.exec(line);
    if (b) current.bullets.push(b[1].trim());
    else if (line.trim()) current.paragraphs.push(line.trim());
  }
  if (current) cols.push(current);
  return cols;
}

function extractInlineImage(lines) {
  const kept = [];
  let image = null;
  for (const line of lines) {
    const m = /^\s*!\[([^\]]*)\]\(([^)\s]+(?:\s+[^)]*)?)\)\s*$/.exec(line);
    if (m && !image) {
      image = { src: m[2].trim(), alt: m[1].trim() };
      continue;
    }
    kept.push(line);
  }
  return { image, lines: kept };
}

function inferLayout(heading, lines, meta, inlineImage) {
  if (meta.layout) return meta.layout;
  const h = heading.toLowerCase();
  if (/^(agenda|outline|contents|schedule)\b/.test(h)) return 'agenda';
  if (/^(thank\s*you|thanks|questions|contact|q&a)\b/.test(h)) return 'closing';
  if (/^(partners|sponsors|acknowledg|supported\s+by)\b/.test(h)) return 'partners';
  const nonEmpty = lines.filter((l) => l.trim());
  if (nonEmpty.length && nonEmpty.every((l) => /^\s*>/.test(l))) return 'quote';
  if (lines.filter((l) => /^###\s+/.test(l)).length >= 2) return 'two-column';
  if (meta.image || inlineImage) {
    const rest = nonEmpty.filter((l) => !/^\s*!\[/.test(l));
    return rest.length > 1 || parseBulletItems(rest).length > 0 ? 'image-text' : 'full-image';
  }
  return 'bullets';
}

function parseOneSlide(chunk, index) {
  const meta = {};
  let i = 0;
  while (i < chunk.lines.length) {
    const line = chunk.lines[i];
    if (!line.trim()) {
      i++;
      if (Object.keys(meta).length) break;
      continue;
    }
    const m = /^([A-Za-z][A-Za-z0-9]*)\s*:\s*(.*)$/.exec(line);
    if (m && SLIDE_DIRECTIVES.has(m[1])) {
      let val = m[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      meta[m[1]] = m[1] === 'award' ? val === 'true' : val;
      i++;
      continue;
    }
    break;
  }
  const { contentLines, notes } = extractNotes(chunk.lines.slice(i));
  const { image: inlineImage, lines } = extractInlineImage(contentLines);
  const layout = inferLayout(chunk.heading, lines, meta, inlineImage);
  const bullets = parseBulletItems(lines);
  const paragraphs = lines
    .filter((l) => l.trim() && !/^\s*(?:[-*+]|\d+\.)\s+/.test(l) && !/^###\s+/.test(l) && !/^\s*>/.test(l))
    .map((l) => l.trim());

  const slide = {
    index,
    layout,
    title: chunk.heading,
    ...meta,
    notes,
  };
  if (!slide.image && inlineImage) slide.image = inlineImage;
  else if (typeof slide.image === 'string' && inlineImage?.alt) slide.image = { src: slide.image, alt: inlineImage.alt };

  if (layout === 'agenda') {
    slide.items = parsePipedRows(bullets).map((parts) => (
      parts.length >= 2 ? { label: parts[0], text: parts[1], detail: parts[2] ?? '' } : { label: '', text: parts[0], detail: '' }
    ));
  } else if (layout === 'two-column') {
    slide.columns = parseColumns(lines);
  } else if (layout === 'stats') {
    slide.stats = parsePipedRows(bullets).map((parts) => ({
      value: parts[0] ?? '',
      label: parts[1] ?? '',
      detail: parts[2] ?? '',
    }));
  } else if (layout === 'timeline') {
    slide.milestones = parsePipedRows(bullets).map((parts) => ({
      date: parts[0] ?? '',
      title: parts[1] ?? '',
      detail: parts[2] ?? '',
    }));
  } else if (layout === 'people') {
    if (bullets.length) {
      slide.people = parsePipedRows(bullets).map((parts) => {
        const p = { name: parts[0] ?? '', role: parts[1] ?? '', affiliation: parts[2] ?? '' };
        if (parts[3]) {
          if (parts[3] === 'on-gradient') p.photoOnGradient = true;
          else p.photo = parts[3];
        }
        if (parts[4] === 'on-gradient') p.photoOnGradient = true;
        return p;
      });
    }
  } else if (layout === 'quote') {
    const quoteLines = lines
      .filter((l) => /^\s*>/.test(l))
      .map((l) => l.replace(/^\s*>\s?/, '').replace(/^\[!QUOTE\]\s*/i, '').trim())
      .filter(Boolean);
    slide.quote = quoteLines.join(' ') || paragraphs.join(' ');
  }

  slide.bullets = bullets;
  slide.paragraphs = paragraphs;
  return slide;
}

/**
 * Parses a Markdown deck (YAML front matter + `##` slides) into a structured DeckInput.
 * Never throws; returns `{ ok: false, deck: null, errors }` on malformed input.
 * @param {string} markdown
 * @returns {{ok: boolean, deck: Record<string, any>|null, errors: string[]}}
 */
export function parseDeck(markdown) {
  const base = parseDocument(markdown);
  if (!base.ok) return { ok: false, deck: null, errors: base.errors };
  const raw = base.doc;
  const chunks = splitSlidesRaw(raw.body);
  const parsedSlides = chunks.map((c, idx) => parseOneSlide(c, idx));

  // If the first slide is not explicitly a title slide, synthesise slide 1 from front matter.
  let slides;
  if (parsedSlides.length && parsedSlides[0].layout === 'title') {
    const first = {
      ...parsedSlides[0],
      title: parsedSlides[0].title || raw.title || '',
      subtitle: parsedSlides[0].subtitle ?? raw.subtitle ?? '',
    };
    slides = [first, ...parsedSlides.slice(1)];
  } else {
    const cover = {
      index: 0,
      layout: 'title',
      title: raw.title ?? '',
      subtitle: raw.subtitle ?? '',
      kicker: raw.kicker ?? '',
      notes: raw.titleNotes ?? '',
      bullets: [],
      paragraphs: [],
    };
    slides = [cover, ...parsedSlides];
  }
  slides.forEach((s, idx) => { s.index = idx; });

  const deck = {
    ...raw,
    v: raw.v ?? 1,
    deck: raw.deck ?? true,
    slides,
  };
  return { ok: true, deck, errors: [] };
}

/**
 * Serialises a DeckInput back to canonical Markdown with YAML front matter.
 * @param {Record<string, any>} deck
 * @returns {string}
 */
export function serializeDeck(deck) {
  const { slides: _slides, ...rest } = deck ?? {};
  return serializeDocument({ v: 1, deck: true, ...rest });
}

// ------------------------------------------------------------------ shape validation

function checkSlot(v, name, errors) {
  if (typeof v === 'string') return;
  if (!isObject(v) || typeof v.src !== 'string') {
    errors.push(`${name} must be a path string, an "upload: label" placeholder, or {src}`);
    return;
  }
  if (v.focal !== undefined && !(isObject(v.focal) && unit(v.focal.x) && unit(v.focal.y))) {
    errors.push(`${name}.focal must be {x, y} with both between 0 and 1`);
  }
  if (v.ground !== undefined && v.ground !== 'light' && v.ground !== 'dark') {
    errors.push(`${name}.ground must be "light" or "dark"`);
  }
  if (v.alt !== undefined && typeof v.alt !== 'string') errors.push(`${name}.alt must be text`);
  if (v.caption !== undefined && typeof v.caption !== 'string') errors.push(`${name}.caption must be text`);
}

/**
 * Schema validation only; brand rules live in engine/slides/rules.js.
 * @param {unknown} deck
 * @returns {{ok: boolean, errors: string[]}}
 */
export function validateDeckShape(deck) {
  const errors = [];
  if (!isObject(deck)) return { ok: false, errors: ['deck must be an object'] };
  const d = /** @type {Record<string, any>} */ (deck);

  if (d.v !== 1) errors.push('v must be 1');
  if (d.deck !== true) errors.push('deck must be true');
  if (!PROFILES.includes(d.profile)) errors.push(`profile must be one of ${PROFILES.join(', ')}`);
  if (typeof d.title !== 'string') errors.push('title is required and must be text');
  if (d.body !== undefined && typeof d.body !== 'string') errors.push('body must be text');
  if (d.award !== undefined && typeof d.award !== 'boolean') errors.push('award must be true or false');
  if (d.palette !== undefined && !ACCENT_IDS.includes(d.palette)) {
    errors.push(`palette must be one of ${ACCENT_IDS.join(', ')}`);
  }

  for (const key of ['subtitle', 'event', 'date', 'venue', 'unit', 'treatment', 'kicker', 'partnersLabel', 'contact', 'email', 'web', 'titleNotes']) {
    if (d[key] !== undefined && typeof d[key] !== 'string') errors.push(`${key} must be text`);
  }
  for (const key of ['logo', 'qr']) {
    if (d[key] !== undefined) checkSlot(d[key], key, errors);
  }
  for (const key of ['logos', 'partners']) {
    if (d[key] === undefined) continue;
    if (!Array.isArray(d[key])) errors.push(`${key} must be an array`);
    else d[key].forEach((s, i) => checkSlot(s, `${key}[${i}]`, errors));
  }
  if (d.images !== undefined) {
    if (!isObject(d.images)) errors.push('images must be a map of named image slots');
    else {
      for (const [k, v] of Object.entries(d.images)) checkSlot(v, `images.${k}`, errors);
    }
  }
  if (d.speakers !== undefined) {
    if (!Array.isArray(d.speakers)) errors.push('speakers must be a list of speakers');
    else {
      d.speakers.forEach((s, i) => {
        if (!isObject(s)) errors.push(`speakers[${i}] must be an object with name`);
        else {
          for (const f of ['name', 'role', 'affiliation']) if (s[f] !== undefined && typeof s[f] !== 'string') errors.push(`speakers[${i}].${f} must be text`);
          if (s.photo !== undefined) checkSlot(s.photo, `speakers[${i}].photo`, errors);
          if (s.photoOnGradient !== undefined && typeof s.photoOnGradient !== 'boolean') errors.push(`speakers[${i}].photoOnGradient must be true or false`);
        }
      });
    }
  }
  if (d.slides !== undefined) {
    if (!Array.isArray(d.slides)) errors.push('slides must be a list');
    else {
      d.slides.forEach((s, i) => {
        if (!isObject(s)) errors.push(`slides[${i}] must be an object`);
        else {
          if (!SLIDE_LAYOUTS.includes(s.layout)) errors.push(`slides[${i}].layout must be one of ${SLIDE_LAYOUTS.join(', ')}`);
          if (typeof s.title !== 'string') errors.push(`slides[${i}].title must be text`);
          if (s.image !== undefined) checkSlot(s.image, `slides[${i}].image`, errors);
          if (s.qr !== undefined) checkSlot(s.qr, `slides[${i}].qr`, errors);
          if (s.imagePosition !== undefined && s.imagePosition !== 'left' && s.imagePosition !== 'right') {
            errors.push(`slides[${i}].imagePosition must be "left" or "right"`);
          }
          if (s.award !== undefined && typeof s.award !== 'boolean') errors.push(`slides[${i}].award must be true or false`);
        }
      });
    }
  }
  return { ok: errors.length === 0, errors };
}

// ------------------------------------------------------------------ fragment encoding (#deck= / #deckz=)

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64UrlBytes(text) {
  const bin = atob(text.replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * Encodes a Markdown deck (or DeckInput) into a Studio URL fragment.
 * Uses #deck= up to 4000 base64url chars and #deckz= (raw deflate) above.
 * @param {string|Record<string, any>} markdownOrDeck
 */
export function deckToFragment(markdownOrDeck) {
  const markdown = typeof markdownOrDeck === 'string' ? markdownOrDeck : serializeDeck(markdownOrDeck);
  const utf8 = new TextEncoder().encode(markdown);
  const raw = toBase64Url(utf8);
  if (raw.length <= COMPRESS_OVER) return RAW_PREFIX + raw;
  return ZIP_PREFIX + toBase64Url(deflateSync(utf8, { level: 6 }));
}

/**
 * Decodes a #deck= or #deckz= URL fragment. Never throws.
 * @param {string} hash
 * @returns {{markdown: string|null, deck: Record<string, any>|null, error: string|null}}
 */
export function deckFromFragment(hash) {
  const params = String(hash ?? '').replace(/^#/, '').split('&');
  const entry = params.find((p) => p.startsWith('deck=') || p.startsWith('deckz='));
  if (entry === undefined) return { markdown: null, deck: null, error: null };
  try {
    const compressed = entry.startsWith('deckz=');
    const payload = decodeURIComponent(entry.slice(compressed ? 'deckz='.length : 'deck='.length));
    if (!payload) throw new Error('empty payload');
    const rawBytes = fromBase64UrlBytes(payload);
    const bytes = compressed ? inflateSync(rawBytes) : rawBytes;
    const markdown = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const parsed = parseDeck(markdown);
    if (!parsed.ok) throw new Error(parsed.errors.join('; '));
    return { markdown, deck: parsed.deck, error: null };
  } catch {
    return { markdown: null, deck: null, error: READ_ERROR };
  }
}

// ------------------------------------------------------------------ upload slot discovery

/**
 * Discovers every `upload:` placeholder across deck front matter and slides.
 * @param {Record<string, any>} deck
 * @returns {{slot: string, kind: string, label: string}[]}
 */
export function deckPlaceholderSlots(deck) {
  const d = /** @type {Record<string, any>} */ (deck ?? {});
  const out = [];
  const seen = new Set();
  const visit = (slot, kind, value, fallback = '') => {
    const src = slotSrc(value);
    if (typeof src === 'string' && src.startsWith('upload:') && !seen.has(slot)) {
      seen.add(slot);
      out.push({ slot, kind, label: src.slice('upload:'.length).trim() || fallback });
    }
  };
  visit('logo', 'logo', d.logo, 'unit logo');
  if (Array.isArray(d.logos)) d.logos.forEach((v, i) => visit(`logos[${i}]`, 'logo', v, `logo ${i + 1}`));
  visit('qr', 'qr', d.qr, 'QR code');
  if (isObject(d.images)) {
    for (const [k, v] of Object.entries(d.images)) visit(`images.${k}`, 'image', v, k);
  }
  if (Array.isArray(d.speakers)) {
    d.speakers.forEach((s, i) => visit(`speakers[${i}]`, 'speaker', s?.photo, `portrait of ${s?.name || `speaker ${i + 1}`}`));
  }
  if (Array.isArray(d.partners)) {
    d.partners.forEach((v, i) => visit(`partners[${i}]`, 'partner', v, `partner ${i + 1}`));
  }
  if (Array.isArray(d.slides)) {
    d.slides.forEach((s, si) => {
      const imgSrc = slotSrc(s?.image);
      if (typeof imgSrc === 'string') {
        if (imgSrc.startsWith('upload:')) visit(`slides[${si}].image`, 'image', imgSrc, s.title || `slide ${si + 1} image`);
        else if (imgSrc.startsWith('slot:')) {
          const k = imgSrc.slice('slot:'.length).trim();
          if (k && !d.images?.[k] && !seen.has(`images.${k}`)) {
            seen.add(`images.${k}`);
            out.push({ slot: `images.${k}`, kind: 'image', label: s?.image?.alt || k });
          }
        }
      }
      visit(`slides[${si}].qr`, 'qr', s?.qr, 'QR code');
      if (Array.isArray(s?.people)) {
        s.people.forEach((p, pi) => {
          const pSrc = slotSrc(p?.photo);
          if (typeof pSrc === 'string' && pSrc.startsWith('upload:')) {
            visit(`slides[${si}].people[${pi}]`, 'speaker', pSrc, `portrait of ${p.name || `person ${pi + 1}`}`);
          } else if (typeof pSrc === 'string' && pSrc.startsWith('slot:')) {
            const k = pSrc.slice('slot:'.length).trim();
            if (k && !d.images?.[k] && !seen.has(`images.${k}`)) {
              seen.add(`images.${k}`);
              out.push({ slot: `images.${k}`, kind: 'speaker', label: p.name || k });
            }
          }
        });
      }
    });
  }
  // Also catch any inline upload: images inside body outside code fences.
  const cleaned = stripCodeFences(d.body);
  let idx = 0;
  for (const m of cleaned.matchAll(/!\[([^\]]*)\]\((upload:[^)]*)\)/g)) {
    const slot = `inline[${idx++}]`;
    visit(slot, 'image', m[2].trim(), m[1].trim() || `slide image ${idx}`);
  }
  return out;
}
