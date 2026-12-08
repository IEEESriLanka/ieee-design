// npm run sheet -- <piece> [--profile id]
// The sheets Sachintha reviews before any golden is committed. For each profile (both, unless
// --profile) and size: output/review/<piece>-<profile>-<size>.png, every treatment of every
// template at native pixels (1:1, never scaled), one row per template and one column per
// treatment, each tile lettered with its template, treatment title and note. Each tile is also
// written alone to output/review/<piece>-<profile>/<letter>-<template>-<treatment>-<size>.png
// so it can be opened at 100 percent. Each tile is laid out at its own PNG's pixel size (a print
// piece's PNG is twice its CSS size). The pieces come from the studio's own export
// (render-entries.mjs); the sheet itself is an HTML page of those PNGs, screenshotted at
// device scale 1.
import { chromium } from '@playwright/test';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { getProfile } from '../engine/profiles/index.js';
import { ACCENT_IDS, MASTER_ACCENTS } from '../engine/profiles/ieee-master/accents.js';
import { parseDeck } from '../engine/deck.js';
import { buildDeck } from '../engine/slides/index.js';
import { PIECES, pieceSize } from '../engine/pieces/registry.js';
import { DOCUMENTS, DOCUMENT_IDS, documentPaper } from '../engine/documents/registry.js';
import { PIECE_SIZES, ROOT, loadCatalog, loadDeckCatalog, loadDocumentCatalog, pieces, sampleProfiles } from './catalog.mjs';
import { renderDeckEntries, renderDocumentEntries, renderEntries } from './render-entries.mjs';

const REVIEW = join(ROOT, 'output/review');
const GAP = 90;
const MARGIN = 100;

const USAGE = 'Usage: npm run sheet -- <piece | document | deck> [--type <document-type>] [--profile <id>]';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** A, B, ... Z, AA, AB ... */
const letter = (i) => (i >= 26 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));

/** A PNG's pixel size, from its IHDR chunk. */
const pngSize = (data) => ({ width: data.readUInt32BE(16), height: data.readUInt32BE(20) });

/** The sheet's HTML for one size: rows by template, tiles lettered across the whole sheet. */
function sheetHtml({ piece, profile, size, rows, dateText }) {
  const dims = rows[0].tiles[0];
  const spec = pieceSize(piece, size);
  const body = rows
    .map(
      (row) => `<section>
  <h2>${esc(cap(row.template))}</h2>
  <div class="row">${row.tiles
    .map(
      (t) => `<figure style="width:${t.width}px">
    <img src="${esc(pathToFileURL(t.file).href)}" width="${t.width}" height="${t.height}" alt="">
    <figcaption>
      <span class="letter">${t.letter}</span>
      <span class="what"><b>${esc(cap(row.template))}</b>, ${esc(t.title)}</span>
      <span class="note">${esc(t.note)}</span>
    </figcaption>
  </figure>`,
    )
    .join('\n  ')}</div>
</section>`,
    )
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; padding: ${MARGIN}px; background: #8a8d91; font-family: "Segoe UI", Arial, sans-serif; color: #fff; width: max-content; }
  h1 { font-size: 56px; margin: 0 0 8px; font-weight: 700; }
  .meta { font-size: 32px; margin: 0 0 ${GAP}px; color: #eef0f2; }
  section { margin: 0 0 ${GAP}px; }
  h2 { font-size: 44px; margin: 0 0 32px; font-weight: 700; letter-spacing: 0.02em; }
  .row { display: flex; gap: ${GAP}px; align-items: flex-start; }
  figure { margin: 0; }
  img { display: block; }
  figcaption { display: grid; grid-template-columns: 96px 1fr; column-gap: 24px; margin-top: 28px; align-items: start; }
  .letter { grid-row: span 2; background: #fff; color: #1c2733; font-size: 64px; font-weight: 800; text-align: center; line-height: 96px; height: 96px; }
  .what { font-size: 38px; line-height: 1.2; }
  .note { font-size: 28px; line-height: 1.35; color: #f3f4f6; }
</style></head><body>
<h1>${esc(PIECES[piece]?.name ?? cap(piece))} review sheet: ${esc(profile.name)} (${esc(profile.id)})</h1>
<p class="meta">${esc(spec.label)}${spec.mm ? ` (${spec.mm[0]} x ${spec.mm[1]} mm)` : ' size'}, PNG ${dims.width} x ${dims.height} px, shown at 100 percent. ${esc(dateText)}</p>
${body}
</body></html>`;
}

/**
 * @param {string} piece
 * @param {string[]} profiles
 * @returns {Promise<{sheets: {path: string, tiles: number}[], tilesDir: string[]}>}
 */
export async function makeSheets(piece, profiles, log = () => {}) {
  const sheets = [];
  const tileDirs = [];
  const entries = profiles.flatMap((profile) => loadCatalog({ piece, profile }));
  if (!entries.length) throw new Error(`no catalog entries for ${piece}; check the piece name and that samples/<profile>/${piece}-*.json exist`);
  const png = await renderEntries(entries, { log });

  mkdirSync(REVIEW, { recursive: true });
  const browser = await chromium.launch();
  const work = mkdtempSync(join(tmpdir(), 'ieee-sheet-'));
  try {
    for (const profileId of profiles) {
      const profile = getProfile(profileId);
      const mine = entries.filter((e) => e.profile === profileId);
      // Letters belong to a treatment, so a treatment keeps its letter at every size.
      const letters = new Map();
      for (const e of mine) {
        const id = `${e.template}/${e.treatment}/${e.sample}`;
        if (!letters.has(id)) letters.set(id, letter(letters.size));
      }
      const tilesDir = join(REVIEW, `${piece}-${profileId}`);
      rmSync(tilesDir, { recursive: true, force: true });
      mkdirSync(tilesDir, { recursive: true });
      tileDirs.push(tilesDir);

      for (const size of PIECE_SIZES[piece]) {
        const rows = [];
        for (const e of mine.filter((x) => x.size === size)) {
          const data = png.get(e.key);
          if (!data) {
            log(`Left off the sheet (the studio would not write it): ${e.key}`);
            continue;
          }
          const l = letters.get(`${e.template}/${e.treatment}/${e.sample}`);
          const file = join(tilesDir, `${l}-${e.template}-${e.treatment}-${size}.png`);
          writeFileSync(file, data);
          let row = rows.find((r) => r.template === e.template);
          if (!row) rows.push((row = { template: e.template, tiles: [] }));
          row.tiles.push({ letter: l, title: e.title, note: e.note, file, ...pngSize(data) });
        }
        if (!rows.length) continue;
        const date = new Date().toISOString().slice(0, 10);
        const html = join(work, `${piece}-${profileId}-${size}.html`);
        writeFileSync(html, sheetHtml({ piece, profile, size, rows, dateText: `Rendered ${date}.` }));
        // As wide as the widest row of tiles, each at its own width.
        const width = Math.max(...rows.map((r) => r.tiles.reduce((sum, t) => sum + t.width, 0) + (r.tiles.length - 1) * GAP)) + 2 * MARGIN;
        const page = await browser.newPage({ viewport: { width, height: 1000 }, deviceScaleFactor: 1 });
        try {
          await page.goto(pathToFileURL(html).href);
          await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
          const path = join(REVIEW, `${piece}-${profileId}-${size}.png`);
          await page.screenshot({ path, fullPage: true });
          sheets.push({ path, tiles: rows.reduce((n, r) => n + r.tiles.length, 0) });
        } finally {
          await page.close();
        }
      }
    }
  } finally {
    await browser.close();
    rmSync(work, { recursive: true, force: true });
  }
  return { sheets, tilesDir: tileDirs };
}

function documentSheetHtml({ docType, profile, paper, rows, dateText }) {
  const spec = documentPaper(docType, paper);
  const firstPage = rows[0].pages[0];
  const body = rows
    .map(
      (row) => `<section>
  <div class="treat-head">
    <span class="letter">${row.letter}</span>
    <div>
      <h2>${esc(DOCUMENTS[docType]?.name ?? cap(docType))}, ${esc(row.title)} (${row.pages.length} ${row.pages.length === 1 ? 'page' : 'pages'})</h2>
      <p class="note">${esc(row.note)}</p>
    </div>
  </div>
  <div class="row">${row.pages
    .map(
      (p) => `<figure style="width:${p.width}px">
    <img src="${esc(pathToFileURL(p.file).href)}" width="${p.width}" height="${p.height}" alt="">
    <figcaption class="pg-cap">Page ${p.pageNumber} of ${row.pages.length}</figcaption>
  </figure>`,
    )
    .join('\n  ')}</div>
</section>`,
    )
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; padding: ${MARGIN}px; background: #8a8d91; font-family: "Segoe UI", Arial, sans-serif; color: #fff; width: max-content; }
  h1 { font-size: 56px; margin: 0 0 8px; font-weight: 700; }
  .meta { font-size: 32px; margin: 0 0 ${GAP}px; color: #eef0f2; }
  section { margin: 0 0 ${GAP}px; }
  .treat-head { display: flex; gap: 28px; align-items: center; margin: 0 0 36px; }
  .letter { background: #fff; color: #1c2733; font-size: 64px; font-weight: 800; text-align: center; line-height: 96px; width: 96px; height: 96px; flex: 0 0 96px; }
  h2 { font-size: 42px; margin: 0 0 8px; font-weight: 700; }
  .note { font-size: 28px; margin: 0; color: #f3f4f6; }
  .row { display: flex; gap: ${GAP}px; align-items: flex-start; }
  figure { margin: 0; }
  img { display: block; border: 2px solid #55595e; }
  .pg-cap { font-size: 28px; margin-top: 20px; color: #eef0f2; font-weight: 600; }
</style></head><body>
<h1>Document review sheet (${esc(DOCUMENTS[docType]?.name ?? cap(docType))}): ${esc(profile.name)} (${esc(profile.id)})</h1>
<p class="meta">${esc(spec.label)} (${spec.mm[0]} x ${spec.mm[1]} mm), rendered from vector PDF at 150 dpi (${firstPage.width} x ${firstPage.height} px per page), shown at 100 percent. ${esc(dateText)}</p>
${body}
</body></html>`;
}

/**
 * Generates full-resolution multi-page document review sheets, individual page PNGs, and vector PDFs.
 * @param {{type?: string|null, profiles: string[]}} opts
 */
export async function makeDocumentSheets({ type = null, profiles }, log = () => {}) {
  const sheets = [];
  const tileDirs = [];
  const entries = profiles.flatMap((profile) => loadDocumentCatalog({ document: type ?? undefined, profile }));
  if (!entries.length) {
    throw new Error(`no document catalog entries${type ? ` for "${type}"` : ''}; check samples/<profile>/document-*.md`);
  }
  const rendered = await renderDocumentEntries(entries, { log });

  mkdirSync(REVIEW, { recursive: true });
  const browser = await chromium.launch();
  const work = mkdtempSync(join(tmpdir(), 'ieee-doc-sheet-'));
  try {
    const types = [...new Set(entries.map((e) => e.document))];
    for (const docType of types) {
      for (const profileId of profiles) {
        const profile = getProfile(profileId);
        const mine = entries.filter((e) => e.document === docType && e.profile === profileId);
        if (!mine.length) continue;
        const letters = new Map();
        for (const e of mine) {
          if (!letters.has(e.treatment)) letters.set(e.treatment, letter(letters.size));
        }
        const tilesDir = join(REVIEW, `document-${docType}-${profileId}`);
        rmSync(tilesDir, { recursive: true, force: true });
        mkdirSync(tilesDir, { recursive: true });
        tileDirs.push(tilesDir);

        const papers = [...new Set(mine.map((e) => e.paper))];
        for (const paper of papers) {
          const rows = [];
          for (const e of mine.filter((x) => x.paper === paper)) {
            const out = rendered.get(e.key);
            if (!out || !out.pages.length) {
              log(`Left off the sheet (the studio would not write it): ${e.key}`);
              continue;
            }
            const l = letters.get(e.treatment);
            const pdfFile = join(tilesDir, `${l}-${docType}-${e.treatment}-${paper}.pdf`);
            writeFileSync(pdfFile, out.pdf);
            const pages = out.pages.map((buf, idx) => {
              const pNum = idx + 1;
              const file = join(tilesDir, `${l}-${docType}-${e.treatment}-${paper}-p${String(pNum).padStart(2, '0')}.png`);
              writeFileSync(file, buf);
              return { pageNumber: pNum, file, ...pngSize(buf) };
            });
            rows.push({ letter: l, title: e.title, note: e.note, pages, pdfFile });
          }
          if (!rows.length) continue;
          const date = new Date().toISOString().slice(0, 10);
          const html = join(work, `document-${docType}-${profileId}-${paper}.html`);
          writeFileSync(html, documentSheetHtml({ docType, profile, paper, rows, dateText: `Rendered ${date}.` }));
          const width = Math.max(...rows.map((r) => r.pages.reduce((sum, p) => sum + p.width, 0) + (r.pages.length - 1) * GAP)) + 2 * MARGIN;
          const page = await browser.newPage({ viewport: { width: Math.max(width, 1600), height: 1000 }, deviceScaleFactor: 1 });
          try {
            await page.goto(pathToFileURL(html).href);
            await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
            const path = join(REVIEW, `document-${docType}-${profileId}-${paper}.png`);
            await page.screenshot({ path, fullPage: true });
            sheets.push({ path, tiles: rows.reduce((n, r) => n + r.pages.length, 0) });
          } finally {
            await page.close();
          }
        }
      }
    }
  } finally {
    await browser.close();
    rmSync(work, { recursive: true, force: true });
  }
  return { sheets, tilesDir: tileDirs };
}

function deckSheetHtml({ profile, rows, dateText }) {
  const firstSlide = rows[0].slides[0];
  const body = rows
    .map(
      (row) => `<section>
  <div class="treat-head">
    <span class="letter">${row.letter}</span>
    <div>
      <h2>Slide deck, ${esc(row.title)} (${row.slides.length} slides)</h2>
      <p class="note">${esc(row.note)}</p>
    </div>
  </div>
  <div class="grid">${row.slides
    .map(
      (s) => `<figure style="width:${s.width}px">
    <img src="${esc(pathToFileURL(s.file).href)}" width="${s.width}" height="${s.height}" alt="">
    <figcaption class="pg-cap">Slide ${s.slideNumber} of ${row.slides.length}</figcaption>
  </figure>`,
    )
    .join('\n  ')}</div>
</section>`,
    )
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; padding: ${MARGIN}px; background: #8a8d91; font-family: "Segoe UI", Arial, sans-serif; color: #fff; width: max-content; }
  h1 { font-size: 56px; margin: 0 0 8px; font-weight: 700; }
  .meta { font-size: 32px; margin: 0 0 ${GAP}px; color: #eef0f2; }
  section { margin: 0 0 ${GAP}px; }
  .treat-head { display: flex; gap: 28px; align-items: center; margin: 0 0 36px; }
  .letter { background: #fff; color: #1c2733; font-size: 64px; font-weight: 800; text-align: center; line-height: 96px; width: 96px; height: 96px; flex: 0 0 96px; }
  h2 { font-size: 42px; margin: 0 0 8px; font-weight: 700; }
  .note { font-size: 28px; margin: 0; color: #f3f4f6; }
  .grid { display: grid; grid-template-columns: repeat(4, auto); gap: 56px; align-items: start; }
  figure { margin: 0; }
  img { display: block; border: 2px solid #55595e; }
  .pg-cap { font-size: 28px; margin-top: 16px; color: #eef0f2; font-weight: 600; }
</style></head><body>
<h1>Slide deck review sheet: ${esc(profile.name)} (${esc(profile.id)})</h1>
<p class="meta">16:9 widescreen (338.67 x 190.5 mm), rendered from vector PDF at 96 dpi (${firstSlide.width} x ${firstSlide.height} px per slide), shown at 100 percent. ${esc(dateText)}</p>
${body}
</body></html>`;
}

function deckReviewBoardHtml(groups, paletteCards = []) {
  const paletteSection = paletteCards.length ? `<section class="prof-sec">
  <h2>IEEE Master Brand Chapter &amp; Affinity Group Palettes <span>(6 official IEEE Expanded Palette families: works across Slides, Flyers, Posters, Certificates, LinkedIn &amp; Documents)</span></h2>
  <article class="deck-group">
    <div class="slides-grid" style="grid-template-columns: repeat(auto-fill, minmax(420px, 1fr));">
      ${paletteCards.map((c) => `<figure>
        <a href="deck-palettes/${esc(c.rel)}" target="_blank"><img src="deck-palettes/${esc(c.rel)}" alt="${esc(c.name)}"></a>
        <figcaption><strong>${esc(c.name)}</strong> (${esc(c.units)})</figcaption>
      </figure>`).join('')}
    </div>
  </article>
</section>` : '';

  const sections = groups.map((g) => `<section class="prof-sec">
  <h2>${esc(g.profile.name)} <span>(${esc(g.profile.id)})</span></h2>
  ${g.rows.map((r) => `<article class="deck-group">
    <header class="deck-head">
      <div class="badge">${esc(r.letter)}</div>
      <div>
        <h3>${esc(r.title)} (${r.slides.length} slides)</h3>
        <p>${esc(r.note)}</p>
      </div>
      <div class="dl-links">
        <a href="deck-${esc(g.profile.id)}/${esc(r.pptxRel)}" download>Download PPTX</a>
        <a href="deck-${esc(g.profile.id)}/${esc(r.pdfRel)}" target="_blank">Open Vector PDF</a>
      </div>
    </header>
    <div class="slides-grid">
      ${r.slides.map((s) => `<figure>
        <a href="deck-${esc(g.profile.id)}/${esc(s.rel)}" target="_blank"><img src="deck-${esc(g.profile.id)}/${esc(s.rel)}" loading="lazy" alt="Slide ${s.slideNumber}"></a>
        <figcaption>Slide ${s.slideNumber}</figcaption>
      </figure>`).join('')}
    </div>
  </article>`).join('')}
</section>`).join('\n');

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Plan 3 Stop 1 Review Board: IEEE Slide Decks</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; font-family: "Segoe UI", system-ui, sans-serif; background: #eef2f6; color: #0b1220; }
  header.top { background: #002855; color: #fff; padding: 28px 36px; }
  header.top h1 { margin: 0 0 8px; font-size: 28px; }
  header.top p { margin: 0; color: #c8def0; font-size: 15px; }
  main { max-width: 1560px; margin: 0 auto; padding: 28px 36px 64px; }
  .prof-sec { margin-bottom: 44px; }
  .prof-sec > h2 { font-size: 24px; color: #002855; margin: 0 0 18px; }
  .prof-sec > h2 span { font-weight: 400; color: #46566b; font-size: 16px; }
  .deck-group { background: #fff; border: 1px solid #d2dde9; border-radius: 14px; padding: 22px; margin-bottom: 24px; }
  .deck-head { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; margin-bottom: 18px; }
  .badge { width: 44px; height: 44px; border-radius: 10px; background: #00629b; color: #fff; font-weight: 800; font-size: 22px; display: grid; place-items: center; }
  .deck-head h3 { margin: 0 0 4px; font-size: 20px; }
  .deck-head p { margin: 0; color: #46566b; font-size: 14px; }
  .dl-links { margin-left: auto; display: flex; gap: 10px; }
  .dl-links a { text-decoration: none; background: #00629b; color: #fff; padding: 9px 14px; border-radius: 8px; font-size: 13px; font-weight: 700; }
  .dl-links a:last-child { background: #002855; }
  .slides-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
  figure { margin: 0; }
  figure img { width: 100%; height: auto; display: block; border: 1px solid #cbd5e1; border-radius: 6px; }
  figcaption { margin-top: 6px; font-size: 13px; color: #46566b; font-weight: 600; }
</style></head><body>
<header class="top">
  <h1>Plan 3 Stop 1 Review Board: IEEE Slide Decks (13 layouts x 4 themes = 52 slides)</h1>
  <p>Click any slide to inspect at full 1280 x 720 resolution, or download the editable .pptx and 16:9 vector .pdf directly.</p>
</header>
<main>${paletteSection}${sections}</main></body></html>`;
}

/**
 * Generates slide deck review sheets, individual slide PNGs, vector PDFs, .pptx files,
 * and the interactive Stop 1 review board HTML.
 * @param {{profiles: string[]}} opts
 */
export async function makeDeckSheets({ profiles }, log = () => {}) {
  const sheets = [];
  const tileDirs = [];
  const entries = profiles.flatMap((profile) => loadDeckCatalog({ profile }));
  if (!entries.length) throw new Error('no deck catalog entries; check samples/<profile>/deck-*.md');
  const rendered = await renderDeckEntries(entries, { log });

  mkdirSync(REVIEW, { recursive: true });
  const browser = await chromium.launch();
  const work = mkdtempSync(join(tmpdir(), 'ieee-deck-sheet-'));
  const boardGroups = [];
  try {
    for (const profileId of profiles) {
      const profile = getProfile(profileId);
      const mine = entries.filter((e) => e.profile === profileId);
      if (!mine.length) continue;
      const letters = new Map();
      for (const e of mine) {
        if (!letters.has(e.treatment)) letters.set(e.treatment, letter(letters.size));
      }
      const tilesDir = join(REVIEW, `deck-${profileId}`);
      rmSync(tilesDir, { recursive: true, force: true });
      mkdirSync(tilesDir, { recursive: true });
      tileDirs.push(tilesDir);

      const rows = [];
      for (const e of mine) {
        const out = rendered.get(e.key);
        if (!out || !out.slides.length) {
          log(`Left off the sheet (the studio would not write it): ${e.key}`);
          continue;
        }
        const l = letters.get(e.treatment);
        const pdfRel = `${l}-${e.sample}-${e.treatment}.pdf`;
        const pptxRel = `${l}-${e.sample}-${e.treatment}.pptx`;
        writeFileSync(join(tilesDir, pdfRel), out.pdf);
        writeFileSync(join(tilesDir, pptxRel), out.pptx);
        const slides = out.slides.map((buf, idx) => {
          const sNum = idx + 1;
          const rel = `${l}-${e.sample}-${e.treatment}-s${String(sNum).padStart(2, '0')}.png`;
          const file = join(tilesDir, rel);
          writeFileSync(file, buf);
          return { slideNumber: sNum, rel, file, ...pngSize(buf) };
        });
        rows.push({ letter: l, title: e.title, note: e.note, slides, pdfRel, pptxRel });
      }
      if (!rows.length) continue;
      boardGroups.push({ profile, rows });

      const date = new Date().toISOString().slice(0, 10);
      const html = join(work, `deck-${profileId}.html`);
      writeFileSync(html, deckSheetHtml({ profile, rows, dateText: `Rendered ${date}.` }));
      const slideW = rows[0].slides[0].width;
      const width = slideW * 4 + 56 * 3 + 2 * MARGIN;
      const page = await browser.newPage({ viewport: { width, height: 1000 }, deviceScaleFactor: 1 });
      try {
        await page.goto(pathToFileURL(html).href);
        await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
        const path = join(REVIEW, `deck-${profileId}.png`);
        await page.screenshot({ path, fullPage: true });
        sheets.push({ path, tiles: rows.reduce((n, r) => n + r.slides.length, 0) });
      } finally {
        await page.close();
      }
    }
    if (boardGroups.length) {
      // Also render all 6 official IEEE Chapter/AG palette covers side by side for Stop 1 review
      const paletteDir = join(REVIEW, 'deck-palettes');
      rmSync(paletteDir, { recursive: true, force: true });
      mkdirSync(paletteDir, { recursive: true });
      const paletteCards = [];
      const masterEntry = entries.find((e) => e.profile === 'ieee-master');
      if (masterEntry) {
        const rawMd = await import('node:fs').then((fs) => fs.readFileSync(masterEntry.deckFile, 'utf8'));
        const parsed = parseDeck(rawMd);
        if (parsed.ok) {
          const sampleLogo = { src: pathToFileURL(join(ROOT, 'samples/assets/sample-unit-logo-reversed.png')).href, ground: 'dark', confirmed: true };
          const sampleLight = { src: pathToFileURL(join(ROOT, 'samples/assets/sample-unit-logo.png')).href, ground: 'light', confirmed: true };
          const sampleAssets = {
            'images.hero': { src: pathToFileURL(join(ROOT, 'samples/assets/sample-scene.png')).href },
            'images.lab': { src: pathToFileURL(join(ROOT, 'samples/assets/photo-1.png')).href },
            'images.workshop': { src: pathToFileURL(join(ROOT, 'samples/assets/photo-4.png')).href },
            'images.panel': { src: pathToFileURL(join(ROOT, 'samples/assets/photo-5.png')).href },
          };
          const unitTitles = {
            blue: ['IEEE Student Branch Annual Day 2027', 'IEEE Student Branch, Example University'],
            teal: ['Robotics & Automation Symposium 2027', 'IEEE RAS Student Branch Chapter'],
            purple: ['Women in Engineering Leadership Summit', 'IEEE WIE Affinity Group'],
            green: ['Clean Grid & Power Systems Forum 2027', 'IEEE PES Student Branch Chapter'],
            orange: ['Systems, Silicon & AI Engineering Day', 'IEEE Computer Society Chapter'],
            red: ['Microwave & Industrial Systems Workshop', 'IEEE IAS & MTT-S Joint Chapter'],
            yp: ['YP Career Clinic 2027', 'IEEE Young Professionals Affinity Group'],
            wie: ['WIE Leadership Summit 2027', 'IEEE WIE Affinity Group'],
            sight: ['Clean Water Build Day', 'IEEE SIGHT Group'],
            lm: ['Life Members Heritage Lecture', 'IEEE Life Members Affinity Group'],
          };
          for (const pid of ACCENT_IDS) {
            const a = MASTER_ACCENTS[pid];
            const [t, u] = unitTitles[pid];
            const dk = { ...parsed.deck, palette: pid, title: t, unit: u, slides: [{ ...parsed.deck.slides[0], title: t }, ...parsed.deck.slides.slice(1)] };
            const built = buildDeck(dk, { profileId: 'ieee-master', treatmentId: 'clean', logos: [sampleLight, sampleLogo], assets: sampleAssets, baseUrl: pathToFileURL(ROOT).href });
            const pHtml = join(work, `palette-${pid}.html`);
            writeFileSync(pHtml, built.html);
            const pPage = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
            try {
              await pPage.goto(pathToFileURL(pHtml).href);
              await pPage.evaluate(() => document.fonts.ready);
              const rel = `cover-${pid}.png`;
              const slideEl = pPage.locator('.slide-sheet').first();
              await slideEl.screenshot({ path: join(paletteDir, rel) });
              paletteCards.push({ id: pid, name: a.name, units: a.units, rel });
            } finally {
              await pPage.close();
            }
          }
        }
      }
      writeFileSync(join(REVIEW, 'decks-stop-1.html'), deckReviewBoardHtml(boardGroups, paletteCards));
    }
  } finally {
    await browser.close();
    rmSync(work, { recursive: true, force: true });
  }
  return { sheets, tilesDir: tileDirs };
}

function parse(argv) {
  const opts = { profiles: null, type: null };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--profile') {
      opts.profiles = [argv[++i]];
      if (!opts.profiles[0] || opts.profiles[0].startsWith('--')) throw new Error('--profile needs a profile id');
    } else if (argv[i] === '--type') {
      opts.type = argv[++i];
      if (!opts.type || opts.type.startsWith('--')) throw new Error('--type needs a document type id');
    } else if (argv[i].startsWith('--')) throw new Error(`unknown option ${argv[i]}`);
    else positional.push(argv[i]);
  }
  if (positional.length !== 1) throw new Error('give exactly one piece (or "document" or "deck")');
  const [piece] = positional;
  if (piece !== 'document' && piece !== 'deck' && !pieces().includes(piece)) {
    throw new Error(`unknown piece "${piece}"; pieces: ${pieces().join(', ')}, document, deck`);
  }
  if (opts.type && piece !== 'document') throw new Error('--type is only for "document" sheets');
  if (opts.type && !DOCUMENT_IDS.includes(opts.type)) {
    throw new Error(`unknown document type "${opts.type}"; types: ${DOCUMENT_IDS.join(', ')}`);
  }
  const known = sampleProfiles();
  opts.profiles ??= known;
  for (const p of opts.profiles) if (!known.includes(p)) throw new Error(`unknown profile "${p}"; profiles: ${known.join(', ')}`);
  return { piece, profiles: opts.profiles, type: opts.type };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { piece, profiles, type } = parse(process.argv.slice(2));
    const { sheets, tilesDir } = piece === 'document'
      ? await makeDocumentSheets({ type, profiles }, (m) => console.log(m))
      : piece === 'deck'
        ? await makeDeckSheets({ profiles }, (m) => console.log(m))
        : await makeSheets(piece, profiles, (m) => console.log(m));
    console.log(`\n${sheets.length} sheets:`);
    for (const s of sheets) console.log(`  ${s.path} (${s.tiles} ${piece === 'document' ? 'pages' : piece === 'deck' ? 'slides' : 'tiles'})`);
    console.log(piece === 'document' ? 'Individual page PNGs and vector PDFs:' : piece === 'deck' ? 'Individual slide PNGs, vector PDFs and editable PPTXs:' : 'Single tiles:');
    for (const d of tilesDir) console.log(`  ${d}`);
  } catch (e) {
    console.error(`sheet: ${e instanceof Error ? e.message : e}`);
    console.error(USAGE);
    process.exitCode = 1;
  }
}
