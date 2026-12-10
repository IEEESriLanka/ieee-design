// Which variation of a concept treatment a brief gets. Plain ES module, no Node APIs.

/**
 * FNV-1a, 32-bit, over the UTF-8 bytes of `text`.
 * @param {string} text
 * @returns {number} an unsigned 32-bit integer
 */
export function fnv1a32(text) {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/**
 * The variation a brief gets when it sets no `variant`: the same brief always lands on the
 * same one.
 * @param {{title?: string, template?: string, palette?: string}} brief
 * @param {number} variants how many variations the concept has
 * @returns {number} an integer in [0, variants)
 */
export function seedVariant({ title = '', template = '', palette = '' }, variants) {
  return fnv1a32(`${title}|${template}|${palette}`) % variants;
}

/**
 * The variation a treatment draws for a brief, or null when the treatment is not a concept.
 * A set `variant` wraps round the concept's variations; otherwise the brief seeds one.
 * @param {object} brief
 * @param {{concept?: boolean, variants?: number}} meta
 * @returns {number|null}
 */
export function variantFor(brief, meta) {
  if (!meta || meta.concept !== true) return null;
  const variants = Number.isInteger(meta.variants) && meta.variants > 0 ? meta.variants : 1;
  if (Number.isInteger(brief?.variant) && brief.variant >= 0) return brief.variant % variants;
  return seedVariant({ title: brief?.title ?? brief?.name, template: brief?.template, palette: brief?.palette }, variants);
}
