// npm run goldens:update -- <piece>
// Renders the piece's catalog entries through the local renderer and writes a golden ONLY for
// an entry whose (piece, profile, template, treatment) has a row in docs/approvals.md. Prints
// what it wrote and what it skipped as not approved. It never writes an unapproved golden.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, documentGoldens, loadCatalog, loadDocumentCatalog, pieces } from './catalog.mjs';
import { isApproved, readApprovals } from './approvals.mjs';
import { renderEntries, renderDocumentEntries } from './render-entries.mjs';

const USAGE = 'Usage: npm run goldens:update -- <piece | document>';
const rel = (p) => relative(ROOT, p).split('\\').join('/');

/**
 * `approvals` and `render` are injectable for tests; the defaults are docs/approvals.md and
 * the local renderer.
 * @returns {Promise<{written: string[], skipped: string[], failed: string[]}>} entry keys;
 *   failed are approved entries the studio would not write
 */
export async function updateGoldens(piece, log = () => {}, { approvals = readApprovals(), render = renderEntries } = {}) {
  const entries = loadCatalog({ piece });
  if (!entries.length) throw new Error(`no catalog entries for ${piece}`);
  const approved = entries.filter((e) => isApproved(approvals, e));
  const skipped = entries.filter((e) => !isApproved(approvals, e)).map((e) => e.key);
  const written = [];
  const failed = [];
  if (approved.length) {
    const png = await render(approved, { log });
    for (const e of approved) {
      const data = png.get(e.key);
      if (!data) {
        log(`Approved but the studio would not write it: ${e.key}`);
        failed.push(e.key);
        continue;
      }
      mkdirSync(dirname(e.golden), { recursive: true });
      writeFileSync(e.golden, data);
      written.push(e.key);
      log(`Wrote ${rel(e.golden)}`);
    }
  }
  return { written, skipped, failed };
}

export async function updateDocumentGoldens(log = () => {}, { approvals = readApprovals(), render = renderDocumentEntries } = {}) {
  const entries = loadDocumentCatalog();
  if (!entries.length) throw new Error('no document catalog entries');
  const approved = entries.filter((e) => isApproved(approvals, e));
  const skipped = entries.filter((e) => !isApproved(approvals, e)).map((e) => e.key);
  const written = [];
  const failed = [];
  if (approved.length) {
    const rendered = await render(approved, { log });
    for (const e of approved) {
      const data = rendered.get(e.key);
      if (!data || !data.pages?.length) {
        log(`Approved but the studio would not write it: ${e.key}`);
        failed.push(e.key);
        continue;
      }
      mkdirSync(e.goldenDir, { recursive: true });
      for (const stale of documentGoldens(e)) rmSync(stale, { force: true });
      data.pages.forEach((buf, idx) => {
        const target = e.goldenForPage(idx + 1);
        writeFileSync(target, buf);
        log(`Wrote ${rel(target)}`);
      });
      written.push(e.key);
    }
  }
  return { written, skipped, failed };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 1 || args[0].startsWith('--')) throw new Error('give exactly one piece (or "document")');
    const target = args[0];
    if (target !== 'document' && !pieces().includes(target)) {
      throw new Error(`unknown piece "${target}"; pieces: ${pieces().join(', ')}, document`);
    }
    const { written, skipped, failed } = target === 'document'
      ? await updateDocumentGoldens((m) => console.log(m))
      : await updateGoldens(target, (m) => console.log(m));
    console.log(`\n${written.length} goldens written.`);
    console.log(`${skipped.length} entries skipped, not approved in docs/approvals.md:`);
    for (const k of skipped) console.log(`  ${k}`);
    if (failed.length) {
      console.error(`\n${failed.length} approved entries FAILED, the studio would not write them:`);
      for (const k of failed) console.error(`  ${k}`);
      process.exitCode = 1;
    }
  } catch (e) {
    console.error(`goldens:update: ${e instanceof Error ? e.message : e}`);
    console.error(USAGE);
    process.exitCode = 1;
  }
}
