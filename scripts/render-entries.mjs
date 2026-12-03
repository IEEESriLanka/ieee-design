// Renders catalog entries through the local renderer (render/render.mjs, the single export
// path), one renderBrief call per sample brief, all against one preview of the built studio.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { renderBrief } from '../render/render.mjs';
import { ensureBuilt, startPreview } from '../render/server.mjs';
import { fileName } from '../studio/ui/downloads.js';
import { aPiece, sizeIds } from '../engine/pieces/registry.js';

/**
 * @param {import('./catalog.mjs').Entry[]} entries
 * @param {{log?: (message: string) => void}} [opts]
 * @returns {Promise<Map<string, Buffer>>} the PNG by entry key; an entry the studio would not
 *   write (it is blocked or has problems) is absent, and the reason is passed to log
 */
export async function renderEntries(entries, { log = () => {} } = {}) {
  // Every entry's size must be one its piece is made at, before anything is started.
  for (const e of entries) {
    if (!sizeIds(e.piece).includes(e.size)) throw new Error(`renderEntries: ${e.key}: ${aPiece(e.piece)} has no "${e.size}" size; use ${sizeIds(e.piece).join(' or ')}`);
  }
  const bySample = new Map();
  for (const e of entries) bySample.set(e.briefFile, [...(bySample.get(e.briefFile) ?? []), e]);

  await ensureBuilt({ log });
  const preview = await startPreview();
  const out = new Map();
  try {
    for (const [briefFile, group] of bySample) {
      const sizes = [...new Set(group.map((e) => e.size))];
      const dir = mkdtempSync(join(tmpdir(), 'ieee-catalog-'));
      try {
        const files = await renderBrief(briefFile, { origin: preview.origin, outDir: dir, log, sizes, pngOnly: true });
        const brief = JSON.parse(readFileSync(briefFile, 'utf8'));
        const byName = new Map(files.map((f) => [basename(f), f]));
        for (const e of group) {
          const file = byName.get(fileName(brief, e.treatment, e.size));
          if (file) out.set(e.key, readFileSync(file));
          else log(`Not written by the studio: ${e.key}`);
        }
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  } finally {
    await preview.close();
  }
  return out;
}
