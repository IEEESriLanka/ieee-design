// Brief paths, in the rules' own syntax (engine/rules.js copyFields): title, kicker,
// speakers[1].name, highlights[0], partners[2]. The templates tag what they draw with these
// (data-edit), and the editor reads and writes the brief by them.

/** "speakers[1].name" as ['speakers', 1, 'name']. */
export function parsePath(path) {
  const out = [];
  for (const part of String(path).split('.')) {
    const m = /^([^[\]]+)((?:\[\d+\])*)$/.exec(part);
    if (!m) throw new Error(`not a brief path: ${path}`);
    out.push(m[1]);
    for (const [, n] of m[2].matchAll(/\[(\d+)\]/g)) out.push(Number(n));
  }
  return out;
}

/** The value at a path, or undefined. */
export function getPath(brief, path) {
  let v = brief;
  for (const key of parsePath(path)) {
    if (v == null) return undefined;
    v = v[key];
  }
  return v;
}

const isEmpty = (v) => v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && v.length === 0);

/**
 * A new brief with the value at a path replaced. An empty value leaves the brief: an empty
 * field is deleted, an empty list item is removed from its list, and a list left empty is
 * deleted too, as the brief form does.
 * @returns {object} a new brief; the one passed in is left alone
 */
export function setPath(brief, path, value) {
  const next = structuredClone(brief);
  const keys = parsePath(path);
  const parents = [next];
  let node = next;
  for (const key of keys.slice(0, -1)) {
    if (node[key] == null) node[key] = typeof keys[keys.indexOf(key) + 1] === 'number' ? [] : {};
    node = node[key];
    parents.push(node);
  }
  const last = keys.at(-1);
  if (isEmpty(value)) {
    if (Array.isArray(node) && typeof last === 'number') node.splice(last, 1);
    else delete node[last];
    // An emptied list or object goes too, up the path.
    for (let i = parents.length - 1; i > 0; i--) {
      if (!isEmpty(parents[i]) && !(typeof parents[i] === 'object' && !Array.isArray(parents[i]) && Object.keys(parents[i]).length === 0)) break;
      const parent = parents[i - 1];
      const key = keys[i - 1];
      if (Array.isArray(parent) && typeof key === 'number') parent.splice(key, 1);
      else delete parent[key];
    }
  } else {
    node[last] = value;
  }
  return next;
}

const IMAGE = /(^|\.)(photo|logo|background|qr)$|^(partners|photos)\[\d+\]$/;

/** What kind of thing a path names on the design: text, an image, or an item of a plain list. */
export function slotOf(path) {
  if (IMAGE.test(path)) return 'image';
  if (/^(highlights)\[\d+\]$/.test(path)) return 'list-item';
  return 'text';
}

/** The list a path belongs to and its index: speakers[2].name gives ['speakers', 2]. */
export function listOf(path) {
  const m = /^(speakers|highlights|awards|partners|photos)\[(\d+)\]/.exec(path);
  return m ? [m[1], Number(m[2])] : null;
}
