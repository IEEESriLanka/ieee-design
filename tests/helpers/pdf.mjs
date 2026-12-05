// A small PDF reader for the tests: the pages and their MediaBox, the images and their pixel
// size, and the text a reader would select (decoded through each font's ToUnicode map, as a
// PDF viewer does). Enough for the files the kit writes (jsPDF in the studio, Chromium's
// page.pdf in the local renderer); not a general PDF parser. Node only.
import { inflateSync } from 'node:zlib';

/**
 * @param {Buffer} buf
 * @returns {Map<number, {dict: string, stream: Buffer|null}>}
 */
function objects(buf) {
  const s = buf.toString('latin1');
  const out = new Map();
  const head = /(\d+) 0 obj\b/g;
  let m;
  while ((m = head.exec(s))) {
    const start = m.index + m[0].length;
    const end = s.indexOf('endobj', start);
    const streamAt = s.slice(start, end).search(/\bstream\r?\n/);
    if (streamAt < 0) {
      out.set(Number(m[1]), { dict: s.slice(start, end), stream: null });
      continue;
    }
    const dict = s.slice(start, start + streamAt);
    const dataStart = start + streamAt + s.slice(start + streamAt).match(/^stream\r?\n/)[0].length;
    const length = Number(dict.match(/\/Length (\d+)(?! \d+ R)/)?.[1] ?? NaN);
    const dataEnd = Number.isFinite(length) ? dataStart + length : s.indexOf('endstream', dataStart);
    let stream = buf.subarray(dataStart, dataEnd);
    if (/\/FlateDecode/.test(dict)) {
      try {
        stream = inflateSync(stream);
      } catch {
        // left as stored
      }
    }
    out.set(Number(m[1]), { dict, stream });
    head.lastIndex = s.indexOf('endobj', dataEnd) + 'endobj'.length;
  }
  return out;
}

/** The value of /key in a dictionary's text: an object number, or the inline <<...>> text. */
function entry(dict, key) {
  const at = dict.search(new RegExp(`/${key}\\b`));
  if (at < 0) return null;
  const rest = dict.slice(at + key.length + 1).trimStart();
  const ref = rest.match(/^(\d+) 0 R/);
  if (ref) return Number(ref[1]);
  if (!rest.startsWith('<<')) return rest.match(/^[^/>\]]*/)[0].trim();
  let depth = 0;
  for (let i = 0; i < rest.length; i++) {
    if (rest.startsWith('<<', i)) {
      depth++;
      i++;
    } else if (rest.startsWith('>>', i)) {
      depth--;
      i++;
      if (!depth) return rest.slice(0, i + 1);
    }
  }
  return null;
}

const resolve = (objs, v) => (typeof v === 'number' ? objs.get(v)?.dict ?? '' : v ?? '');
const refs = (dictText) => Object.fromEntries([...String(dictText ?? '').matchAll(/\/([\w.+-]+)\s+(\d+) 0 R/g)].map((m) => [m[1], Number(m[2])]));

/** A ToUnicode CMap as a Map from the code's hex to its text. */
function cmap(text) {
  const map = new Map();
  const utf16 = (hex) => String.fromCharCode(...(hex.match(/.{4}/g) ?? []).map((h) => parseInt(h, 16)));
  for (const [, body] of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const [, src, dst] of body.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) map.set(src.toUpperCase(), utf16(dst));
  }
  for (const [, body] of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const [, lo, hi, dst, list] of body.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g)) {
      const width = lo.length;
      const a = parseInt(lo, 16);
      const b = parseInt(hi, 16);
      const items = list ? [...list.matchAll(/<([0-9A-Fa-f]+)>/g)].map((x) => x[1]) : null;
      for (let c = a; c <= b; c++) {
        const key = c.toString(16).toUpperCase().padStart(width, '0');
        if (items) map.set(key, utf16(items[c - a] ?? ''));
        else {
          const base = parseInt(dst.slice(-4), 16) + (c - a);
          map.set(key, utf16(dst.slice(0, -4) + base.toString(16).padStart(4, '0')));
        }
      }
    }
  }
  return map;
}

/** Tokens of a content stream: hex and literal strings, arrays, names, numbers, operators. */
function* tokens(src) {
  const re = /\s*(<[0-9A-Fa-f\s]*>|\((?:\\.|[^\\)])*\)|\[|\]|\/[^\s/<>[\]()]+|-?\d*\.?\d+|[A-Za-z'"*]+|<<|>>)/gy;
  let m;
  while ((m = re.exec(src))) yield m[1];
}

function decode(str, map) {
  if (str.startsWith('<')) {
    const hex = str.slice(1, -1).replace(/\s+/g, '').toUpperCase();
    let out = '';
    for (let i = 0; i < hex.length; i += 4) out += map?.get(hex.slice(i, i + 4)) ?? '';
    return out;
  }
  return str.slice(1, -1).replace(/\\(.)/g, '$1');
}

/** The text of a content stream and the forms it draws, with its resources. */
function textOf(objs, content, resources, depth = 0) {
  const res = resolve(objs, resources);
  const fonts = refs(resolve(objs, entry(res, 'Font')));
  const forms = refs(resolve(objs, entry(res, 'XObject')));
  const maps = {};
  const mapFor = (name) => {
    if (!(name in maps)) {
      const font = objs.get(fonts[name]);
      const tu = font ? entry(font.dict, 'ToUnicode') : null;
      maps[name] = typeof tu === 'number' && objs.get(tu)?.stream ? cmap(objs.get(tu).stream.toString('latin1')) : null;
    }
    return maps[name];
  };
  let out = '';
  let font = null;
  const stack = [];
  let array = null;
  for (const t of tokens(content)) {
    if (t === '[') array = [];
    else if (t === ']') {
      stack.push(array);
      array = null;
    } else if (array) array.push(t);
    else if (t === 'Tf') font = stack[stack.length - 2]?.slice(1);
    else if (t === 'Tj' || t === "'" || t === '"') out += decode(stack[stack.length - 1] ?? '()', mapFor(font));
    else if (t === 'TJ') out += (stack[stack.length - 1] ?? []).filter((x) => /^[<(]/.test(x)).map((x) => decode(x, mapFor(font))).join('');
    else if (t === 'BT' || t === 'ET' || t === 'Td' || t === 'TD' || t === 'T*' || t === 'Tm') out += '\n';
    else if (t === 'Do' && depth < 8) {
      const form = objs.get(forms[stack[stack.length - 1]?.slice(1)]);
      if (form?.stream && /\/Subtype\s*\/Form/.test(form.dict)) out += textOf(objs, form.stream.toString('latin1'), entry(form.dict, 'Resources') ?? resources, depth + 1);
    }
    if (/^[A-Za-z'"*]+$/.test(t)) stack.length = 0;
    else if (!array && t !== ']') stack.push(t);
  }
  return out;
}

/**
 * @param {Buffer} buf
 * @returns {{pages: {mediaBox: number[], text: string}[], images: {width: number, height: number}[], fonts: number, text: string}}
 */
export function readPdf(buf) {
  const objs = objects(buf);
  const pages = [];
  let text = '';
  for (const { dict } of objs.values()) {
    if (!/\/Type\s*\/Page\b(?!s)/.test(dict)) continue;
    const contents = entry(dict, 'Contents');
    const list = typeof contents === 'number' ? [contents] : [...String(contents ?? '').matchAll(/(\d+) 0 R/g)].map((m) => Number(m[1]));
    const resources = entry(dict, 'Resources');
    let pageText = '';
    for (const n of list) pageText += textOf(objs, objs.get(n)?.stream?.toString('latin1') ?? '', resources);
    pages.push({ mediaBox: dict.match(/\/MediaBox\s*\[([^\]]+)\]/)[1].trim().split(/\s+/).map(Number), text: pageText });
    text += pageText;
  }
  const images = [...objs.values()]
    .filter((o) => /\/Subtype\s*\/Image/.test(o.dict))
    .map((o) => ({ width: Number(o.dict.match(/\/Width (\d+)/)[1]), height: Number(o.dict.match(/\/Height (\d+)/)[1]) }));
  const fonts = [...objs.values()].filter((o) => /\/Type\s*\/Font\b/.test(o.dict)).length;
  return { pages, images, fonts, text };
}
