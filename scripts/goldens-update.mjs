// npm run goldens:update -- <piece>
// Renders the piece's catalog entries through the local renderer and writes a golden ONLY for
// an entry whose (piece, profile, template, treatment) has a row in docs/approvals.md. Prints
// what it wrote and what it skipped as not approved. It never writes an unapproved golden.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadCatalog, pieces } from './catalog.mjs';
import { isApproved, readApprovals } from './approvals.mjs';
import { renderEntries } from './render-entries.mjs';

const USAGE = 'Usage: npm run goldens:update -- <piece>';
const rel = (p) => relative(ROOT, p).split('\\').join('/');

/** @returns {Promise<{written: string[], skipped: string[]}>} entry keys */
export async function updateGoldens(piece, log = () => {}) {
  const approvals = readApprovals();
  const entries = loadCatalog({ piece });
  if (!entries.length) throw new Error(`no catalog entries for ${piece}`);
  const approved = entries.filter((e) => isApproved(approvals, e));
  const skipped = entries.filter((e) => !isApproved(approvals, e)).map((e) => e.key);
  const written = [];
  if (approved.length) {
    const png = await renderEntries(approved, { log });
    for (const e of approved) {
      const data = png.get(e.key);
      if (!data) {
        log(`Approved but the studio would not write it: ${e.key}`);
        continue;
      }
      mkdirSync(dirname(e.golden), { recursive: true });
      writeFileSync(e.golden, data);
      written.push(e.key);
      log(`Wrote ${rel(e.golden)}`);
    }
  }
  return { written, skipped };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 1 || args[0].startsWith('--')) throw new Error('give exactly one piece');
    if (!pieces().includes(args[0])) throw new Error(`unknown piece "${args[0]}"; pieces: ${pieces().join(', ')}`);
    const { written, skipped } = await updateGoldens(args[0], (m) => console.log(m));
    console.log(`\n${written.length} goldens written.`);
    console.log(`${skipped.length} entries skipped, not approved in docs/approvals.md:`);
    for (const k of skipped) console.log(`  ${k}`);
  } catch (e) {
    console.error(`goldens:update: ${e instanceof Error ? e.message : e}`);
    console.error(USAGE);
    process.exitCode = 1;
  }
}
