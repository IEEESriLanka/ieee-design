// The catalog of golden entries: every treatment a sample brief can use, at every size its
// piece has. The review sheets, the goldens updater and the goldens spec all read it, so they
// cannot disagree about what a golden is. A new piece extends it by its entry in
// engine/pieces/registry.js (its sizes) and its samples, nothing else.
//
// Entry key: <piece>/<profile>/<template>-<treatment>-<size>, with -<sample> appended only
// when a template has more than one sample brief.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { availableTreatments } from '../engine/pieces/index.js';
import { PIECE_IDS, sizeIds } from '../engine/pieces/registry.js';
import { treatmentTitle } from '../studio/ui/previews.js';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const GOLDENS = join(ROOT, 'tests/goldens');
const SAMPLES = join(ROOT, 'samples');

/** The sizes each piece is exported at, from engine/pieces/registry.js. */
export const PIECE_SIZES = Object.fromEntries(PIECE_IDS.map((id) => [id, sizeIds(id)]));

/** Pieces that have an engine folder, in name order. */
export function pieces() {
  return readdirSync(join(ROOT, 'engine/pieces'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

/** Profiles that have samples, in name order. */
export function sampleProfiles() {
  return readdirSync(SAMPLES, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'assets')
    .map((d) => d.name)
    .sort();
}

/**
 * @typedef {object} Entry
 * @property {string} key  piece/profile/template-treatment-size (plus -sample when needed)
 * @property {string} piece
 * @property {string} profile
 * @property {string} template
 * @property {string} treatment
 * @property {string} title  the treatment's title as the studio shows it
 * @property {string} note   the treatment's one-line note
 * @property {string} size
 * @property {string} sample  the sample brief's name without the piece prefix and extension
 * @property {string} briefFile  absolute path of the sample brief
 * @property {string} golden  absolute path of the golden PNG (may not exist)
 */

/**
 * @param {{piece?: string, profile?: string}} [filter]
 * @returns {Entry[]}
 */
export function loadCatalog({ piece, profile } = {}) {
  const entries = [];
  for (const p of pieces().filter((x) => !piece || x === piece)) {
    const sizes = PIECE_SIZES[p];
    if (!sizes) throw new Error(`catalog: the ${p} piece has no entry in engine/pieces/registry.js; add its sizes there`);
    for (const prof of sampleProfiles().filter((x) => !profile || x === profile)) {
      const dir = join(SAMPLES, prof);
      const samples = readdirSync(dir)
        .filter((n) => n.startsWith(`${p}-`) && n.endsWith('.json'))
        .sort()
        .map((n) => {
          const briefFile = join(dir, n);
          return { briefFile, sample: n.slice(p.length + 1, -'.json'.length), brief: JSON.parse(readFileSync(briefFile, 'utf8')) };
        });
      const perTemplate = new Map();
      for (const s of samples) perTemplate.set(s.brief.template, (perTemplate.get(s.brief.template) ?? 0) + 1);
      for (const s of samples) {
        const logos = (Array.isArray(s.brief.logos) ? s.brief.logos : []).map((l) => ({ src: l.src ?? l, ground: l.ground, confirmed: true }));
        // A photo the sample names is one the renderer loads (a photo-led treatment needs it).
        const photo = s.brief.photo ? { photo: { src: String(s.brief.photo.src ?? s.brief.photo) } } : {};
        const treatments = availableTreatments({ ...s.brief, piece: p }, prof, logos, photo).filter((t) => t.ok);
        for (const t of treatments) {
          for (const size of sizes) {
            const stem = `${s.brief.template}-${t.id}-${size}${perTemplate.get(s.brief.template) > 1 ? `-${s.sample}` : ''}`;
            entries.push({
              key: `${p}/${prof}/${stem}`,
              piece: p,
              profile: prof,
              template: s.brief.template,
              treatment: t.id,
              title: treatmentTitle(t.id),
              note: t.note,
              size,
              sample: s.sample,
              briefFile: s.briefFile,
              golden: join(GOLDENS, p, prof, `${stem}.png`),
            });
          }
        }
      }
    }
  }
  return entries;
}

export const hasGolden = (entry) => existsSync(entry.golden);
