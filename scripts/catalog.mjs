// The catalog of golden entries: every treatment a sample brief can use, at every size its
// piece has. The review sheets, the goldens updater and the goldens spec all read it, so they
// cannot disagree about what a golden is. A new piece extends it by its entry in
// engine/pieces/registry.js (its sizes) and its samples, nothing else.
//
// Entry key: <piece>/<profile>/<template>-<treatment>-<size>, with -<sample> appended only
// when a template has more than one sample brief.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { availableTreatments } from '../engine/pieces/index.js';
import { getProfile } from '../engine/profiles/index.js';
import { isCutout } from '../engine/rules.js';
import { analysePixels } from '../studio/image-probe.js';
import { PIECE_IDS, sizeIds } from '../engine/pieces/registry.js';
import { parseDocument } from '../engine/document.js';
import { parseDeck } from '../engine/deck.js';
import { availableDocumentTreatments, hasDocumentBuilder } from '../engine/documents/index.js';
import { availableDeckTreatments } from '../engine/slides/index.js';
import { DOCUMENTS, paperIds } from '../engine/documents/registry.js';
import { treatmentTitle } from '../studio/ui/previews.js';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const GOLDENS = join(ROOT, 'tests/goldens');
const SAMPLES = join(ROOT, 'samples');

/**
 * Whether a sample's photo is a cut-out (a transparent background), read from its pixels as the
 * studio reads an upload, so a cut-out-led treatment (the halo portrait) is listed for a sample
 * whose photo is one. False for a file it cannot read.
 * @param {string} briefFile
 * @param {string|{src: string}} slot
 */
export function cutoutOf(briefFile, slot) {
  const file = resolve(dirname(briefFile), String(slot.src ?? slot));
  // A sample whose photo is missing or renamed must stop the catalog, not quietly drop the
  // cut-out-led treatments from the goldens and the gallery.
  if (!existsSync(file)) throw new Error(`catalog: ${briefFile} names the photo ${file}, which does not exist`);
  const data = readFileSync(file);
  try {
    const png = PNG.sync.read(data);
    const { edgeAlpha, hasAlpha } = analysePixels(png.data, png.width, png.height);
    return isCutout({ hasAlpha, edgeAlpha });
  } catch {
    return false; // not a PNG the decoder reads: not a cut-out
  }
}

/**
 * Samples that list only some of their concept treatments, by sample name: the concept ids
 * each lists. The scene sample (an event with a background image) exists for the image-led
 * looks; the other event concepts are listed from the plain event sample, and draw the scene
 * sample's image (Cover story's cover) only once Sachintha approves those tiles at full
 * resolution. Add an id here in the same change as its approval rows and goldens, so the
 * catalog never lists an entry nobody approved (tests/catalog.test.mjs holds that).
 */
const SAMPLE_CONCEPTS = {
  scene: ['photo-cover', 'spotlight', 'event-pass', 'big-date-dark', 'big-date-light', 'cover-story', 'blueprint', 'route', 'floating-cards', 'split'],
};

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
      for (const s of samples) {
        const logos = (Array.isArray(s.brief.logos) ? s.brief.logos : []).map((l) => ({ src: l.src ?? l, ground: l.ground, confirmed: true }));
        // A photo the sample names is one the renderer loads (a photo-led treatment needs it, and a
        // cut-out-led one a cut-out); on an event flyer the photo is the background image (photo cover needs it).
        const src = (v) => ({ src: String(v.src ?? v) });
        const photo = {
          ...(s.brief.photo ? { photo: { ...src(s.brief.photo), cutout: cutoutOf(s.briefFile, s.brief.photo) } } : {}),
          ...(s.brief.background ? { background: src(s.brief.background) } : {}),
          // A recap's photos are what its photo-led concepts need (at least a given number).
          ...(Array.isArray(s.brief.photos) ? { photos: s.brief.photos.map(src) } : {}),
        };
        // Convention: a sample file named <piece>-<template>-concepts.json (flyer-award-concepts.json)
        // exists for the concept treatments (the award's photo and cut-out would change every classic
        // award golden): only they are listed for it. Every other sample lists all its treatments.
        const conceptIds = new Set((getProfile(prof).treatments[p]?.[s.brief.template] ?? []).filter((t) => t.concept).map((t) => t.id));
        const some = SAMPLE_CONCEPTS[s.sample];
        const treatments = availableTreatments({ ...s.brief, piece: p }, prof, logos, photo)
          .filter((t) => t.ok && (!s.sample.endsWith('-concepts') || conceptIds.has(t.id)))
          .filter((t) => !some || !conceptIds.has(t.id) || some.includes(t.id));
        const variant = s.sample !== s.brief.template ? `-${s.sample}` : '';
        for (const t of treatments) {
          for (const size of sizes) {
            const stem = `${s.brief.template}-${t.id}-${size}${variant}`;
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

/**
 * Document catalog: every built document sample across profiles, available treatments, and
 * supported paper sizes. Separate from loadCatalog() so graphic goldens stay untouched.
 * Entry key: document/<profile>/<type>-<treatment>-<paper>
 * Page goldens: tests/goldens/document/<profile>/<type>-<treatment>-<paper>-pNN.png
 * @param {{document?: string, profile?: string}} [filter]
 */
export function loadDocumentCatalog({ document: docType, profile } = {}) {
  const entries = [];
  for (const prof of sampleProfiles().filter((x) => !profile || x === profile)) {
    const dir = join(SAMPLES, prof);
    const files = readdirSync(dir)
      .filter((n) => n.startsWith('document-') && n.endsWith('.md'))
      .sort();
    for (const file of files) {
      const docFile = join(dir, file);
      const parsed = parseDocument(readFileSync(docFile, 'utf8'));
      if (!parsed.ok) throw new Error(`catalog: invalid document sample ${docFile}: ${parsed.errors.join('; ')}`);
      const doc = parsed.doc;
      if (docType && doc.document !== docType) continue;
      if (!hasDocumentBuilder(doc.document)) continue;
      const spec = DOCUMENTS[doc.document];
      if (!spec) throw new Error(`catalog: unknown document type "${doc.document}" in ${docFile}`);
      const logos = (Array.isArray(doc.logos) ? doc.logos : doc.logo ? [doc.logo] : [])
        .map((l) => ({ src: l?.src ?? l, ground: l?.ground, confirmed: true }));
      const treatments = availableDocumentTreatments(doc, prof, logos).filter((t) => t.ok);
      for (const t of treatments) {
        for (const paper of paperIds(doc.document)) {
          const stem = `${doc.document}-${t.id}-${paper}`;
          const goldenDir = join(GOLDENS, 'document', prof);
          entries.push({
            key: `document/${prof}/${stem}`,
            piece: 'document',
            profile: prof,
            template: doc.document,
            document: doc.document,
            treatment: t.id,
            title: t.title || treatmentTitle(t.id),
            note: t.note,
            size: paper,
            paper,
            sample: doc.document,
            docFile,
            goldenDir,
            goldenStem: stem,
            golden: join(goldenDir, `${stem}-p01.png`),
            goldenForPage: (pageNumber) => join(goldenDir, `${stem}-p${String(pageNumber).padStart(2, '0')}.png`),
          });
        }
      }
    }
  }
  return entries;
}

/** Sorted existing page golden files for a document catalog entry. */
export function documentGoldens(entry) {
  if (!existsSync(entry.goldenDir)) return [];
  const prefix = `${entry.goldenStem}-p`;
  return readdirSync(entry.goldenDir)
    .filter((n) => n.startsWith(prefix) && /^p\d{2}\.png$/.test(n.slice(entry.goldenStem.length + 1)))
    .sort()
    .map((n) => join(entry.goldenDir, n));
}

/**
 * Slide deck catalog: every deck-*.md sample across profiles and available deck themes.
 * Entry key: deck/<profile>/<sample>-<treatment>
 * Slide goldens: tests/goldens/deck/<profile>/<sample>-<treatment>-sNN.png
 * @param {{profile?: string}} [filter]
 */
export function loadDeckCatalog({ profile } = {}) {
  const entries = [];
  for (const prof of sampleProfiles().filter((x) => !profile || x === profile)) {
    const dir = join(SAMPLES, prof);
    const files = readdirSync(dir)
      .filter((n) => n.startsWith('deck-') && n.endsWith('.md'))
      .sort();
    for (const file of files) {
      const deckFile = join(dir, file);
      const parsed = parseDeck(readFileSync(deckFile, 'utf8'));
      if (!parsed.ok) throw new Error(`catalog: invalid deck sample ${deckFile}: ${parsed.errors.join('; ')}`);
      const deck = parsed.deck;
      const sample = file.slice('deck-'.length, -'.md'.length);
      const logos = (Array.isArray(deck.logos) ? deck.logos : deck.logo ? [deck.logo] : [])
        .map((l) => ({ src: l?.src ?? l, ground: l?.ground, confirmed: true }));
      const treatments = availableDeckTreatments(deck, prof, logos).filter((t) => t.ok);
      for (const t of treatments) {
        const stem = `${sample}-${t.id}`;
        const goldenDir = join(GOLDENS, 'deck', prof);
        entries.push({
          key: `deck/${prof}/${stem}`,
          piece: 'deck',
          profile: prof,
          template: sample,
          treatment: t.id,
          title: t.title || treatmentTitle(t.id),
          note: t.note,
          size: '16x9',
          sample,
          deckFile,
          slideCount: deck.slides.length,
          goldenDir,
          goldenStem: stem,
          golden: join(goldenDir, `${stem}-s01.png`),
          goldenForSlide: (slideNumber) => join(goldenDir, `${stem}-s${String(slideNumber).padStart(2, '0')}.png`),
        });
      }
    }
  }
  return entries;
}

/** Sorted existing slide golden files for a deck catalog entry. */
export function deckGoldens(entry) {
  if (!existsSync(entry.goldenDir)) return [];
  const prefix = `${entry.goldenStem}-s`;
  return readdirSync(entry.goldenDir)
    .filter((n) => n.startsWith(prefix) && /^s\d{2}\.png$/.test(n.slice(entry.goldenStem.length + 1)))
    .sort()
    .map((n) => join(entry.goldenDir, n));
}
