// Writes engine/pieces/flyer/styles.js from engine/pieces/flyer/flyer.css:
//   node scripts/build-styles.mjs
// buildPiece embeds the CSS in each flyer document and must stay pure (no file reads), so
// the authored stylesheet is turned into a plain module. flyer.css is split at its
// "@profile <name>" marker comments, so a piece carries only its own profile's look (the
// master never ships the Section's ExCom gradient). Comments are dropped: the documents are
// scanned for forbidden words such as blur. tests/flyer.test.mjs keeps the two files in step.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const CSS_PATH = fileURLToPath(new URL('../engine/pieces/flyer/flyer.css', import.meta.url));
export const MODULE_PATH = fileURLToPath(new URL('../engine/pieces/flyer/styles.js', import.meta.url));

const MARKER = /\/\*\s*@profile\s+([\w-]+)\s*\*\//g;

/**
 * @param {string} css the text of flyer.css
 * @returns {string} the source of styles.js
 */
export function stylesModule(css) {
  const parts = {};
  const marks = [...css.matchAll(MARKER)];
  if (!marks.length) throw new Error('flyer.css has no "@profile" markers');
  marks.forEach((m, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].index : css.length;
    const body = css.slice(m.index + m[0].length, end)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n').map((l) => l.trimEnd()).filter((l) => l.trim()).join('\n');
    if (Object.hasOwn(parts, m[1])) throw new Error(`flyer.css repeats the "@profile ${m[1]}" marker`);
    parts[m[1]] = `${body}\n`;
  });
  return `// Generated from flyer.css by scripts/build-styles.mjs. Do not edit; edit flyer.css and run
// node scripts/build-styles.mjs.

/** @type {Record<string, string>} CSS by profile id, plus "shared" for every flyer. */
export const STYLES = ${JSON.stringify(parts, null, 2)};
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(MODULE_PATH, stylesModule(readFileSync(CSS_PATH, 'utf8')));
  console.log('wrote engine/pieces/flyer/styles.js');
}
