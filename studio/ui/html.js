// Small HTML helpers the studio's modules share.

/** Escapes text for HTML content and double-quoted attributes. */
export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "speaker cut-out" reads as "Speaker cut-out"; safe on an empty string. */
export const capitalise = (s) => {
  const t = String(s ?? '');
  return t ? t[0].toUpperCase() + t.slice(1) : t;
};
