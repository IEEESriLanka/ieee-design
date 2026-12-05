// Writes engine/pieces/<piece>/styles.js from engine/pieces/<piece>/<piece>.css, for every
// piece in engine/pieces/registry.js:
//   node scripts/build-styles.mjs
// buildPiece embeds the CSS in each document and must stay pure (no file reads), so the
// authored stylesheet is turned into a plain module. Each stylesheet is split at its
// "@profile <name>" marker comments ("shared", then one per profile id), so a piece carries
// only its own profile's look (the master never ships the Section's ExCom gradient). Comments
// are dropped: the documents are scanned for forbidden words such as blur. tests/flyer.test.mjs
// and tests/poster.test.mjs keep the files in step.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PIECE_IDS } from '../engine/pieces/registry.js';

/** The authored stylesheet of a piece. */
export const cssPath = (piece) => fileURLToPath(new URL(`../engine/pieces/${piece}/${piece}.css`, import.meta.url));
/** The generated module of a piece. */
export const modulePath = (piece) => fileURLToPath(new URL(`../engine/pieces/${piece}/styles.js`, import.meta.url));

export const CSS_PATH = cssPath('flyer');
export const MODULE_PATH = modulePath('flyer');
export const DOCUMENT_CSS_PATH = fileURLToPath(new URL('../engine/documents/documents.css', import.meta.url));
export const DOCUMENT_MODULE_PATH = fileURLToPath(new URL('../engine/documents/styles.js', import.meta.url));

const MARKER = /\/\*\s*@profile\s+([\w-]+)\s*\*\//g;

/**
 * @param {string} css the text of the piece's stylesheet
 * @param {string} [piece] default flyer
 * @returns {string} the source of styles.js
 */
export function stylesModule(css, piece = 'flyer') {
  const parts = {};
  const marks = [...css.matchAll(MARKER)];
  if (!marks.length) throw new Error(`${piece}.css has no "@profile" markers`);
  marks.forEach((m, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].index : css.length;
    const body = css.slice(m.index + m[0].length, end)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n').map((l) => l.trimEnd()).filter((l) => l.trim()).join('\n');
    if (Object.hasOwn(parts, m[1])) throw new Error(`${piece}.css repeats the "@profile ${m[1]}" marker`);
    parts[m[1]] = `${body}\n`;
  });
  return `// Generated from ${piece}.css by scripts/build-styles.mjs. Do not edit; edit ${piece}.css and run
// node scripts/build-styles.mjs.

/** @type {Record<string, string>} CSS by profile id, plus "shared" for every ${piece}. */
export const STYLES = ${JSON.stringify(parts, null, 2)};
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const piece of PIECE_IDS) {
    writeFileSync(modulePath(piece), stylesModule(readFileSync(cssPath(piece), 'utf8'), piece));
    console.log(`wrote engine/pieces/${piece}/styles.js`);
  }
  writeFileSync(DOCUMENT_MODULE_PATH, stylesModule(readFileSync(DOCUMENT_CSS_PATH, 'utf8'), 'documents'));
  console.log('wrote engine/documents/styles.js');
}
