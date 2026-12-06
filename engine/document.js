// Multi-page IEEE documents: Markdown with YAML front matter, schema validation, fragment
// encoding (#doc= for short documents, #docz= raw-deflate for longer ones) and upload slot
// discovery. Plain ES module, no Node APIs, so it runs unchanged in the browser and Node 22+.
// engine/document.schema.json documents the same shape; tests keep the two in step.

import { deflateSync, inflateSync } from 'fflate';
import { PROFILES } from './brief.js';
import { ACCENT_IDS } from './profiles/ieee-master/accents.js';

export const DOCUMENT_TYPES = ['letter', 'guide', 'report', 'programme', 'proposal'];
export const PAPER_SIZES = ['a4', 'a5'];
export const FIGURE_FRAMES = ['none', 'card', 'laptop', 'phone'];
export const FIGURE_WIDTHS = ['full', 'wide', 'half'];

const RAW_PREFIX = '#doc=';
const ZIP_PREFIX = '#docz=';
const COMPRESS_OVER = 4000;
const READ_ERROR = 'The document link could not be read. Ask the chatbot for a fresh link or paste the Markdown below.';

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const unit = (n) => typeof n === 'number' && n >= 0 && n <= 1;

// ------------------------------------------------------------------ YAML front matter parser

/** Parses a single YAML scalar or simple inline collection (string, boolean, number, [...], {...}). */
function parseScalar(raw, lineNo) {
  const s = raw.trim();
  if (!s) return '';
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null' || s === '~') return null;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(s)) return Number(s);
  if (s.startsWith('"')) {
    if (!s.endsWith('"') || s.length < 2) throw new Error(`front matter line ${lineNo}: unterminated double-quoted string`);
    try {
      return JSON.parse(s);
    } catch {
      throw new Error(`front matter line ${lineNo}: invalid double-quoted string`);
    }
  }
  if (s.startsWith("'")) {
    if (!s.endsWith("'") || s.length < 2) throw new Error(`front matter line ${lineNo}: unterminated single-quoted string`);
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return splitFlow(inner, lineNo).map((item) => parseScalar(item, lineNo));
  }
  if (s.startsWith('{') && s.endsWith('}')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return {};
    const out = {};
    for (const part of splitFlow(inner, lineNo)) {
      const idx = findColon(part);
      if (idx < 1) throw new Error(`front matter line ${lineNo}: expected "key: value" inside {...}`);
      const key = part.slice(0, idx).trim();
      out[key] = parseScalar(part.slice(idx + 1), lineNo);
    }
    return out;
  }
  // Strip trailing inline comment only when preceded by whitespace.
  const comment = s.search(/\s+#/);
  return (comment >= 0 ? s.slice(0, comment).trimEnd() : s);
}

/** Splits comma-separated items in [...] or {...}, respecting quotes and nested brackets. */
function splitFlow(text, lineNo) {
  const items = [];
  let start = 0;
  let depth = 0;
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (quote === '"' && c === '\\') {
        i++;
        continue;
      }
      if (quote === "'" && c === "'" && text[i + 1] === "'") {
        i++;
        continue;
      }
      if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') depth--;
    else if (c === ',' && depth === 0) {
      items.push(text.slice(start, i));
      start = i + 1;
    }
  }
  if (quote || depth !== 0) throw new Error(`front matter line ${lineNo}: unclosed quote or bracket`);
  items.push(text.slice(start));
  return items.filter((x) => x.trim().length > 0);
}

/** Finds the YAML key separator ":" outside quotes (followed by whitespace or end of string). */
function findColon(text) {
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (quote === '"' && c === '\\') {
        i++;
        continue;
      }
      if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === ':' && (i === text.length - 1 || text[i + 1] === ' ' || text[i + 1] === '\t')) return i;
  }
  return -1;
}

/** Tokenises YAML front matter lines with indentation and original 1-based line numbers. */
function yamlLines(block) {
  const raw = block.split(/\r?\n/);
  const lines = [];
  for (let i = 0; i < raw.length; i++) {
    const text = raw[i];
    const trimmed = text.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const indent = text.length - text.trimStart().length;
    if (text.slice(0, indent).includes('\t')) throw new Error(`front matter line ${i + 2}: use spaces, not tabs, for indentation`);
    lines.push({ indent, text: text.slice(indent), lineNo: i + 2 });
  }
  return lines;
}

function parseBlock(lines, start, minIndent) {
  if (start >= lines.length || lines[start].indent < minIndent) return { value: {}, next: start };
  const base = lines[start].indent;
  if (lines[start].text.startsWith('- ') || lines[start].text === '-') return parseSeq(lines, start, base);
  return parseMap(lines, start, base);
}

function parseSeq(lines, start, indent) {
  const out = [];
  let i = start;
  while (i < lines.length && lines[i].indent === indent && (lines[i].text.startsWith('- ') || lines[i].text === '-')) {
    const line = lines[i];
    const rest = line.text === '-' ? '' : line.text.slice(2);
    const itemIndent = indent + 2;
    i++;
    if (!rest.trim()) {
      if (i < lines.length && lines[i].indent >= itemIndent) {
        const child = parseBlock(lines, i, itemIndent);
        out.push(child.value);
        i = child.next;
      } else {
        out.push(null);
      }
      continue;
    }
    // Check whether this list item starts an inline key: value map entry (`- name: Foo`).
    // Plain strings like `- upload: partner 1` or `- Step 1: Open app` stay strings.
    const colon = rest.startsWith('"') || rest.startsWith("'") || rest.startsWith('{') || rest.startsWith('[') ? -1 : findColon(rest);
    const maybeKey = colon > 0 ? rest.slice(0, colon).trim() : '';
    const isMapKey = colon > 0 && /^[A-Za-z_][A-Za-z0-9_-]*$/.test(maybeKey) && maybeKey !== 'upload';
    if (isMapKey) {
      const obj = {};
      const key = maybeKey;
      const valText = rest.slice(colon + 1).trim();
      if (valText) {
        obj[key] = parseScalar(valText, line.lineNo);
      } else if (i < lines.length && lines[i].indent > itemIndent) {
        const child = parseBlock(lines, i, lines[i].indent);
        obj[key] = child.value;
        i = child.next;
      } else {
        obj[key] = '';
      }
      if (i < lines.length && lines[i].indent === itemIndent && !lines[i].text.startsWith('- ')) {
        const extra = parseMap(lines, i, itemIndent);
        Object.assign(obj, extra.value);
        i = extra.next;
      }
      out.push(obj);
    } else {
      out.push(parseScalar(rest, line.lineNo));
    }
  }
  return { value: out, next: i };
}

function parseMap(lines, start, indent) {
  const out = {};
  let i = start;
  while (i < lines.length && lines[i].indent === indent) {
    const line = lines[i];
    if (line.text.startsWith('- ') || line.text === '-') {
      throw new Error(`front matter line ${line.lineNo}: unexpected list item inside map`);
    }
    const colon = findColon(line.text);
    if (colon < 1) throw new Error(`front matter line ${line.lineNo}: expected "key: value"`);
    const key = line.text.slice(0, colon).trim();
    const valText = line.text.slice(colon + 1).trim();
    i++;
    if (valText === '|' || valText === '>') {
      // Simple literal/folded block scalar support for multiline addresses/summaries.
      const folded = valText === '>';
      const chunk = [];
      let blockIndent = null;
      while (i < lines.length && lines[i].indent > indent) {
        if (blockIndent === null) blockIndent = lines[i].indent;
        chunk.push(lines[i].text);
        i++;
      }
      out[key] = chunk.join(folded ? ' ' : '\n');
    } else if (valText) {
      out[key] = parseScalar(valText, line.lineNo);
    } else if (i < lines.length && lines[i].indent > indent) {
      const child = parseBlock(lines, i, lines[i].indent);
      out[key] = child.value;
      i = child.next;
    } else {
      out[key] = '';
    }
  }
  return { value: out, next: i };
}

/**
 * Parses a Markdown document with YAML front matter into a structured DocumentInput.
 * Never throws; returns `{ ok: false, doc: null, errors }` on malformed input.
 * @param {string} markdown
 * @returns {{ok: boolean, doc: Record<string, any>|null, errors: string[]}}
 */
export function parseDocument(markdown) {
  if (typeof markdown !== 'string') return { ok: false, doc: null, errors: ['document must be a Markdown string'] };
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown);
  if (!m) return { ok: false, doc: null, errors: ['document must begin with a YAML front matter block fenced by ---'] };
  try {
    const lines = yamlLines(m[1]);
    const parsed = lines.length ? parseMap(lines, 0, lines[0].indent) : { value: {}, next: 0 };
    if (parsed.next < lines.length) {
      throw new Error(`front matter line ${lines[parsed.next].lineNo}: unexpected indentation`);
    }
    const body = markdown.slice(m[0].length).replace(/^\r?\n/, '');
    const doc = { v: 1, ...parsed.value, body };
    return { ok: true, doc, errors: [] };
  } catch (e) {
    return { ok: false, doc: null, errors: [e instanceof Error ? e.message : String(e)] };
  }
}

// ------------------------------------------------------------------ YAML serialiser

function formatScalar(val) {
  if (typeof val === 'boolean' || typeof val === 'number') return String(val);
  if (val === null || val === undefined) return '""';
  const s = String(val);
  if (
    !s
    || /^\s|\s$/.test(s)
    || /[:#\[\]{}&*!|>'"%@`\n\r]/.test(s)
    || /^(?:true|false|null|~|-?(?:0|[1-9]\d*)(?:\.\d+)?)$/.test(s)
  ) {
    return JSON.stringify(s);
  }
  return s;
}

function serializeYamlValue(key, value, pad) {
  if (value === undefined) return [];
  if (Array.isArray(value)) {
    if (!value.length) return [`${pad}${key}: []`];
    const lines = [`${pad}${key}:`];
    for (const item of value) {
      if (isObject(item)) {
        const entries = Object.entries(item).filter(([, v]) => v !== undefined);
        if (!entries.length) {
          lines.push(`${pad}  - {}`);
          continue;
        }
        entries.forEach(([k, v], idx) => {
          const prefix = idx === 0 ? `${pad}  - ` : `${pad}    `;
          if (Array.isArray(v) || isObject(v)) {
            const sub = serializeYamlValue(k, v, `${pad}    `);
            sub[0] = idx === 0 ? `${pad}  - ${sub[0].trimStart()}` : sub[0];
            lines.push(...sub);
          } else {
            lines.push(`${prefix}${k}: ${formatScalar(v)}`);
          }
        });
      } else {
        lines.push(`${pad}  - ${formatScalar(item)}`);
      }
    }
    return lines;
  }
  if (isObject(value)) {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    if (!entries.length) return [`${pad}${key}: {}`];
    const lines = [`${pad}${key}:`];
    for (const [k, v] of entries) lines.push(...serializeYamlValue(k, v, `${pad}  `));
    return lines;
  }
  return [`${pad}${key}: ${formatScalar(value)}`];
}

/**
 * Serialises a DocumentInput back to canonical Markdown with YAML front matter.
 * @param {Record<string, any>} doc
 * @returns {string}
 */
export function serializeDocument(doc) {
  const { body = '', ...meta } = doc ?? {};
  const lines = ['---'];
  for (const [key, value] of Object.entries(meta)) {
    lines.push(...serializeYamlValue(key, value, ''));
  }
  lines.push('---');
  const trimmedBody = String(body ?? '');
  return trimmedBody ? `${lines.join('\n')}\n\n${trimmedBody}` : `${lines.join('\n')}\n`;
}

// ------------------------------------------------------------------ shape validation

function checkSlot(v, name, errors, { allowFigureProps = false } = {}) {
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
  if (allowFigureProps) {
    if (v.caption !== undefined && typeof v.caption !== 'string') errors.push(`${name}.caption must be text`);
    if (v.alt !== undefined && typeof v.alt !== 'string') errors.push(`${name}.alt must be text`);
    if (v.frame !== undefined && !FIGURE_FRAMES.includes(v.frame)) errors.push(`${name}.frame must be one of ${FIGURE_FRAMES.join(', ')}`);
    if (v.width !== undefined && !FIGURE_WIDTHS.includes(v.width)) errors.push(`${name}.width must be one of ${FIGURE_WIDTHS.join(', ')}`);
  }
}

/**
 * Schema validation only; brand rules live in engine/documents/rules.js.
 * @param {unknown} doc
 * @returns {{ok: boolean, errors: string[]}}
 */
export function validateDocumentShape(doc) {
  const errors = [];
  if (!isObject(doc)) return { ok: false, errors: ['document must be an object'] };
  const d = /** @type {Record<string, any>} */ (doc);

  if (d.v !== 1) errors.push('v must be 1');
  if (!PROFILES.includes(d.profile)) errors.push(`profile must be one of ${PROFILES.join(', ')}`);
  if (!DOCUMENT_TYPES.includes(d.document)) errors.push(`document must be one of ${DOCUMENT_TYPES.join(', ')}`);
  if (typeof d.title !== 'string') errors.push('title is required and must be text');
  if (d.body !== undefined && typeof d.body !== 'string') errors.push('body must be text');
  if (d.treatment !== undefined && typeof d.treatment !== 'string') errors.push('treatment must be text');
  if (d.font !== undefined && typeof d.font !== 'string') errors.push('font must be text');
  if (d.award !== undefined && typeof d.award !== 'boolean') errors.push('award must be true or false');
  if (d.palette !== undefined && !ACCENT_IDS.includes(d.palette)) {
    errors.push(`palette must be one of ${ACCENT_IDS.join(', ')}`);
  }

  if (d.paper !== undefined) {
    if (!PAPER_SIZES.includes(d.paper)) errors.push(`paper must be one of ${PAPER_SIZES.join(', ')}`);
    else if (d.paper === 'a5' && d.document !== 'programme') errors.push('paper "a5" is only valid when document is programme');
  }

  for (const key of [
    'kicker', 'subtitle', 'date', 'ref', 'recipient', 'salutation', 'subject', 'valediction',
    'senderUnit', 'senderAddress', 'senderContact', 'footerAddress', 'footerWeb',
    'unit', 'audience', 'version', 'edition', 'summary', 'colophon', 'contact',
    'venue', 'eventTitle', 'preparedFor', 'partnersLabel',
  ]) {
    if (d[key] !== undefined && typeof d[key] !== 'string') errors.push(`${key} must be text`);
  }

  for (const key of ['logo', 'coverImage']) {
    if (d[key] !== undefined) checkSlot(d[key], key, errors);
  }
  for (const key of ['logos', 'partners']) {
    if (d[key] === undefined) continue;
    if (!Array.isArray(d[key])) errors.push(`${key} must be an array`);
    else d[key].forEach((s, i) => checkSlot(s, `${key}[${i}]`, errors));
  }
  if (d.images !== undefined) {
    if (!isObject(d.images)) errors.push('images must be a map of named figure slots');
    else {
      for (const [k, v] of Object.entries(d.images)) checkSlot(v, `images.${k}`, errors, { allowFigureProps: true });
    }
  }
  if (d.signatures !== undefined) {
    if (!Array.isArray(d.signatures)) errors.push('signatures must be a list of signers');
    else {
      d.signatures.forEach((s, i) => {
        if (!isObject(s)) errors.push(`signatures[${i}] must be an object with name and role`);
        else {
          for (const f of ['name', 'role', 'unit']) if (s[f] !== undefined && typeof s[f] !== 'string') errors.push(`signatures[${i}].${f} must be text`);
          if (s.image !== undefined) checkSlot(s.image, `signatures[${i}].image`, errors);
        }
      });
    }
  }
  if (d.speakers !== undefined) {
    if (!Array.isArray(d.speakers)) errors.push('speakers must be a list of speakers');
    else {
      d.speakers.forEach((s, i) => {
        if (!isObject(s)) errors.push(`speakers[${i}] must be an object with name`);
        else {
          for (const f of ['name', 'role', 'affiliation', 'topic', 'bio']) if (s[f] !== undefined && typeof s[f] !== 'string') errors.push(`speakers[${i}].${f} must be text`);
          if (s.photo !== undefined) checkSlot(s.photo, `speakers[${i}].photo`, errors);
          if (s.photoOnGradient !== undefined && typeof s.photoOnGradient !== 'boolean') errors.push(`speakers[${i}].photoOnGradient must be true or false`);
        }
      });
    }
  }
  if (d.sessions !== undefined) {
    if (!Array.isArray(d.sessions)) errors.push('sessions must be a list');
    else {
      d.sessions.forEach((s, i) => {
        if (!isObject(s)) errors.push(`sessions[${i}] must be an object`);
        else {
          for (const f of ['day', 'time', 'title', 'speaker', 'hall', 'track']) {
            if (s[f] !== undefined && typeof s[f] !== 'string') errors.push(`sessions[${i}].${f} must be text`);
          }
        }
      });
    }
  }
  if (d.tiers !== undefined) {
    if (!Array.isArray(d.tiers)) errors.push('tiers must be a list');
    else {
      d.tiers.forEach((t, i) => {
        if (!isObject(t)) errors.push(`tiers[${i}] must be an object`);
        else {
          for (const f of ['name', 'amount', 'slots']) if (t[f] !== undefined && typeof t[f] !== 'string') errors.push(`tiers[${i}].${f} must be text`);
          if (t.featured !== undefined && typeof t.featured !== 'boolean') errors.push(`tiers[${i}].featured must be true or false`);
          if (t.benefits !== undefined && (!Array.isArray(t.benefits) || t.benefits.some((b) => typeof b !== 'string'))) {
            errors.push(`tiers[${i}].benefits must be a list of text items`);
          }
        }
      });
    }
  }
  if (d.metrics !== undefined) {
    if (!Array.isArray(d.metrics)) errors.push('metrics must be a list');
    else {
      d.metrics.forEach((m, i) => {
        if (!isObject(m) || typeof m.value !== 'string' || typeof m.label !== 'string') {
          errors.push(`metrics[${i}] must be {value, label} text`);
        }
      });
    }
  }
  if (d.facts !== undefined) {
    if (!Array.isArray(d.facts)) errors.push('facts must be a list');
    else {
      d.facts.forEach((f, i) => {
        if (!isObject(f) || typeof f.label !== 'string' || typeof f.value !== 'string') {
          errors.push(`facts[${i}] must be {label, value} text`);
        }
      });
    }
  }
  if (d.contacts !== undefined) {
    if (!Array.isArray(d.contacts)) errors.push('contacts must be a list');
    else {
      d.contacts.forEach((c, i) => {
        if (!isObject(c)) errors.push(`contacts[${i}] must be an object`);
        else {
          for (const f of ['name', 'role', 'email', 'web']) if (c[f] !== undefined && typeof c[f] !== 'string') errors.push(`contacts[${i}].${f} must be text`);
        }
      });
    }
  }
  if (d.authors !== undefined && (!Array.isArray(d.authors) || d.authors.some((a) => typeof a !== 'string'))) {
    errors.push('authors must be a list of names');
  }
  return { ok: errors.length === 0, errors };
}

// ------------------------------------------------------------------ fragment encoding (#doc= / #docz=)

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
 * Encodes a Markdown document (or DocumentInput object) into a Studio URL fragment.
 * Uses #doc= for compact documents and #docz= (raw deflate) when the raw base64url exceeds 4000 chars.
 * @param {string|Record<string, any>} markdownOrDoc
 * @returns {string}
 */
export function documentToFragment(markdownOrDoc) {
  const markdown = typeof markdownOrDoc === 'string' ? markdownOrDoc : serializeDocument(markdownOrDoc);
  const utf8 = new TextEncoder().encode(markdown);
  const raw = toBase64Url(utf8);
  if (raw.length <= COMPRESS_OVER) return RAW_PREFIX + raw;
  return ZIP_PREFIX + toBase64Url(deflateSync(utf8, { level: 6 }));
}

/**
 * Decodes a #doc= or #docz= URL fragment. Never throws.
 * @param {string} hash
 * @returns {{markdown: string|null, doc: Record<string, any>|null, error: string|null}}
 */
export function documentFromFragment(hash) {
  const params = String(hash ?? '').replace(/^#/, '').split('&');
  const entry = params.find((p) => p.startsWith('doc=') || p.startsWith('docz='));
  if (entry === undefined) return { markdown: null, doc: null, error: null };
  try {
    const compressed = entry.startsWith('docz=');
    const payload = decodeURIComponent(entry.slice(compressed ? 'docz='.length : 'doc='.length));
    if (!payload) throw new Error('empty payload');
    const rawBytes = fromBase64UrlBytes(payload);
    const bytes = compressed ? inflateSync(rawBytes) : rawBytes;
    const markdown = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const parsed = parseDocument(markdown);
    if (!parsed.ok) throw new Error(parsed.errors.join('; '));
    return { markdown, doc: parsed.doc, error: null };
  } catch {
    return { markdown: null, doc: null, error: READ_ERROR };
  }
}

// ------------------------------------------------------------------ inline image discovery

/**
 * Strips fenced code blocks (```...```) so example Markdown inside code fences is never parsed as live images.
 * @param {string} body
 */
export function stripCodeFences(body) {
  return String(body ?? '').replace(/(^|\r?\n)(`{3,}|~{3,})[^\r\n]*\r?\n[\s\S]*?(?:\r?\n\2[ \t]*(?=\r?\n|$)|$)/g, '$1');
}

/**
 * Lists every inline Markdown image (`![alt](target)`) in document order, skipping fenced code blocks.
 * @param {string} body
 * @returns {{index: number, alt: string, target: string, isUpload: boolean, slotKey: string|null}[]}
 */
export function markdownImageRefs(body) {
  const cleaned = stripCodeFences(body);
  const out = [];
  let figureIdx = 0;
  for (const m of cleaned.matchAll(/!\[([^\]]*)\]\(([^)\s]+(?:\s+[^)]*)?)\)/g)) {
    const alt = m[1].trim();
    const target = m[2].trim();
    const isUpload = target.startsWith('upload:');
    const slotKey = target.startsWith('slot:') ? target.slice('slot:'.length).trim() : null;
    const index = isUpload ? figureIdx++ : -1;
    out.push({ index, alt, target, isUpload, slotKey });
  }
  return out;
}

const slotSrc = (v) => (typeof v === 'string' ? v : isObject(v) && typeof v.src === 'string' ? v.src : null);

/**
 * Discovers every `upload:` placeholder across front matter and inline Markdown body.
 * @param {Record<string, any>} doc
 * @returns {{slot: string, kind: string, label: string}[]}
 */
export function documentPlaceholderSlots(doc) {
  const d = /** @type {Record<string, any>} */ (doc ?? {});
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
  visit('coverImage', 'coverImage', d.coverImage, 'cover image');
  if (isObject(d.images)) {
    for (const [k, v] of Object.entries(d.images)) visit(`images.${k}`, 'figure', v, k);
  }
  if (Array.isArray(d.signatures)) {
    d.signatures.forEach((s, i) => visit(`signatures[${i}]`, 'signature', s?.image, `signature ${i + 1}`));
  }
  if (Array.isArray(d.speakers)) {
    d.speakers.forEach((s, i) => visit(`speakers[${i}]`, 'speaker', s?.photo, `portrait of ${s?.name || `speaker ${i + 1}`}`));
  }
  if (Array.isArray(d.partners)) {
    d.partners.forEach((v, i) => visit(`partners[${i}]`, 'partner', v, `partner ${i + 1}`));
  }
  for (const ref of markdownImageRefs(d.body)) {
    if (ref.isUpload) {
      const slot = `figures[${ref.index}]`;
      if (!seen.has(slot)) {
        seen.add(slot);
        out.push({ slot, kind: 'figure', label: ref.target.slice('upload:'.length).trim() || ref.alt || `figure ${ref.index + 1}` });
      }
    } else if (ref.slotKey && !d.images?.[ref.slotKey]) {
      const slot = `images.${ref.slotKey}`;
      if (!seen.has(slot)) {
        seen.add(slot);
        out.push({ slot, kind: 'figure', label: ref.alt || ref.slotKey });
      }
    }
  }
  return out;
}
