// Markdown-to-HTML compiler for IEEE documents.
// Pure ES module, no Node APIs. Compiles GFM Markdown into print-ready semantic HTML:
// - Headings get stable slug IDs (h2 recorded for automatic Table of Contents).
// - Raw HTML inside Markdown is escaped (never executed).
// - Callouts: > [!TIP], > [!IMPORTANT], > [!WARNING], > [!EXAMPLE], > [!WHO]
// - Pull quotes: > [!QUOTE]
// - Numbered step lists: :::steps ... ::: (or <ol class="doc-steps">)
// - Figures: standalone ![alt](slot:key | upload: label | path) resolved against assets + doc.images
//   with optional opaque device frames (card, laptop, phone) and width classes (full, wide, half).

import { Marked } from 'marked';
import { esc } from '../parts.js';

const CALLOUTS = {
  TIP: { cls: 'tip', title: 'Tip' },
  IMPORTANT: { cls: 'important', title: 'Important' },
  WARNING: { cls: 'warning', title: 'Warning' },
  EXAMPLE: { cls: 'example', title: 'Example' },
  WHO: { cls: 'who', title: 'Who this is for' },
};

const slugify = (text) => String(text ?? '')
  .toLowerCase()
  .replace(/<[^>]+>/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '') || 'section';

/**
 * Converts fenced `:::steps ... :::` blocks into a clean marker wrapped around an ordered list
 * so the renderer styles them as numbered editorial step cards.
 */
function preprocessDirectives(markdown) {
  return String(markdown ?? '').replace(
    /(^|\r?\n):::steps[ \t]*\r?\n([\s\S]*?)\r?\n:::[ \t]*(?=\r?\n|$)/g,
    (_, lead, inner) => `${lead}<div class="doc-steps-marker">\n\n${inner.trim()}\n\n</div>`,
  );
}

/**
 * Resolves a Markdown image reference against doc.images and uploaded/local assets.
 * @param {{href: string, text: string, title?: string|null}} img
 * @param {object} ctx
 */
function resolveFigure(img, ctx) {
  const href = String(img.href ?? '').trim();
  const altText = String(img.text ?? '').trim();
  const titleText = String(img.title ?? '').trim();

  let slot = '';
  let label = altText || 'Figure';
  let frame = 'card';
  let width = 'full';
  let caption = titleText || altText;
  let asset = null;

  if (href.startsWith('slot:')) {
    const key = href.slice('slot:'.length).trim();
    slot = `images.${key}`;
    const meta = ctx.doc?.images?.[key];
    if (meta && typeof meta === 'object') {
      if (meta.caption !== undefined) caption = meta.caption;
      if (meta.alt !== undefined) label = meta.alt;
      if (meta.frame) frame = meta.frame;
      if (meta.width) width = meta.width;
    }
    asset = ctx.assets?.images?.[key] ?? null;
  } else if (href.startsWith('upload:')) {
    const idx = ctx.figureCounter++;
    slot = `figures[${idx}]`;
    label = href.slice('upload:'.length).trim() || altText || `Figure ${idx + 1}`;
    asset = ctx.assets?.figures?.[idx] ?? null;
  } else {
    const idx = ctx.inlinePathCounter++;
    slot = `inline[${idx}]`;
    asset = ctx.assets?.inline?.[href] ?? { src: href };
  }

  // Optional inline frame hint in title like "frame=laptop | Login screen"
  const hint = /^frame=(none|card|laptop|phone)(?:\s+width=(full|wide|half))?\s*\|\s*(.*)$/i.exec(caption);
  if (hint) {
    frame = hint[1].toLowerCase();
    if (hint[2]) width = hint[2].toLowerCase();
    caption = hint[3].trim();
  }

  const figNum = ++ctx.renderedFigures;
  const mediaHtml = asset?.src
    ? `<img src="${esc(asset.src)}" alt="${esc(label)}" data-slot="${esc(slot)}"${asset.focal ? ` style="object-position:${Math.round(asset.focal.x * 100)}% ${Math.round(asset.focal.y * 100)}%"` : ''}>`
    : `<div class="doc-figure-placeholder" data-missing-slot="${esc(slot)}"><span>Add image in Your images: ${esc(label)}</span></div>`;

  const framed = frame === 'laptop'
    ? `<div class="frame-laptop"><div class="frame-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div><div class="frame-screen">${mediaHtml}</div></div>`
    : frame === 'phone'
      ? `<div class="frame-phone"><div class="frame-notch"></div><div class="frame-screen">${mediaHtml}</div></div>`
      : frame === 'card'
        ? `<div class="frame-card">${mediaHtml}</div>`
        : `<div class="frame-plain">${mediaHtml}</div>`;

  const capHtml = caption
    ? `<figcaption><strong>Figure ${figNum}.</strong> ${esc(caption)}</figcaption>`
    : '';

  return `<figure class="doc-figure fig-w-${esc(width)} fig-f-${esc(frame)}" data-keep data-slot="${esc(slot)}">${framed}${capHtml}</figure>\n`;
}

/**
 * Compiles Markdown body prose into safe print-ready HTML and returns extracted h2 headings for TOC.
 * @param {string} body
 * @param {{doc?: Record<string, any>, assets?: Record<string, any>, chapterBreak?: boolean}} [opts]
 * @returns {{html: string, headings: {id: string, text: string, index: number}[]}}
 */
export function compileDocumentMarkdown(body, { doc = {}, assets = {}, chapterBreak = false } = {}) {
  const headings = [];
  const usedIds = new Set();
  const state = { doc, assets, figureCounter: 0, inlinePathCounter: 0, renderedFigures: 0 };

  const uniqueId = (rawText) => {
    const base = slugify(rawText);
    let id = base;
    let n = 2;
    while (usedIds.has(id)) id = `${base}-${n++}`;
    usedIds.add(id);
    return id;
  };

  const marked = new Marked({ gfm: true, breaks: false });
  const renderer = {
    html(token) {
      const raw = token.raw ?? token.text ?? '';
      // Allow only our own internal step-list wrapper markers.
      if (raw.trim() === '<div class="doc-steps-marker">' || raw.trim() === '</div>') return raw;
      return `<p>${esc(raw.trim())}</p>\n`;
    },
    heading(token) {
      const level = Math.min(4, Math.max(2, token.depth));
      const inner = this.parser.parseInline(token.tokens);
      const plain = token.text.trim();
      const id = uniqueId(plain);
      if (level === 2) {
        const index = headings.length + 1;
        headings.push({ id, text: plain, index });
        const brk = chapterBreak && index > 1 ? ' data-break-before="page"' : '';
        return `<div class="doc-chapter-head" id="${esc(id)}"${brk} data-keep-with-next><span class="doc-chapter-num">${String(index).padStart(2, '0')}</span><h2>${inner}</h2></div>\n`;
      }
      return `<h${level} id="${esc(id)}" data-keep-with-next>${inner}</h${level}>\n`;
    },
    paragraph(token) {
      // Standalone image paragraph becomes a framed figure block rather than <p><img></p>.
      if (token.tokens?.length === 1 && token.tokens[0].type === 'image') {
        return resolveFigure(token.tokens[0], state);
      }
      return `<p>${this.parser.parseInline(token.tokens)}</p>\n`;
    },
    image(token) {
      return resolveFigure(token, state);
    },
    blockquote(token) {
      const inner = this.parser.parse(token.tokens);
      const alert = /^<p>\[!(TIP|IMPORTANT|WARNING|EXAMPLE|WHO|QUOTE)\]\s*(?:<br\s*\/?>|\r?\n)?([\s\S]*?)<\/p>([\s\S]*)$/i.exec(inner.trim());
      if (alert) {
        const kind = alert[1].toUpperCase();
        const rest = `${alert[2].trim() ? `<p>${alert[2].trim()}</p>` : ''}${alert[3] ?? ''}`;
        if (kind === 'QUOTE') {
          return `<blockquote class="doc-quote" data-keep>${rest}</blockquote>\n`;
        }
        const meta = CALLOUTS[kind];
        return `<aside class="doc-callout callout-${meta.cls}" data-keep><p class="callout-label">${esc(meta.title)}</p><div class="callout-body">${rest}</div></aside>\n`;
      }
      return `<blockquote class="doc-quote" data-keep>${inner}</blockquote>\n`;
    },
    table(token) {
      const headCells = token.header.map((cell) => {
        const align = cell.align ? ` style="text-align:${cell.align}"` : '';
        return `<th${align}>${this.parser.parseInline(cell.tokens)}</th>`;
      }).join('');
      const bodyRows = token.rows.map((row) => `<tr>${row.map((cell) => {
        const align = cell.align ? ` style="text-align:${cell.align}"` : '';
        return `<td${align}>${this.parser.parseInline(cell.tokens)}</td>`;
      }).join('')}</tr>`).join('\n');
      return `<table class="doc-table"><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table>\n`;
    },
    link(token) {
      const href = String(token.href ?? '').trim();
      const safe = /^(https?:|mailto:|#)/i.test(href) ? href : '#';
      return `<a href="${esc(safe)}">${this.parser.parseInline(token.tokens)}</a>`;
    },
  };

  marked.use({ renderer });
  let html = marked.parse(preprocessDirectives(body));
  // Promote <div class="doc-steps-marker"><ol>...</ol></div> into <ol class="doc-steps">.
  html = html.replace(/<div class="doc-steps-marker">\s*<ol>/g, '<ol class="doc-steps">')
    .replace(/<\/ol>\s*<\/div>/g, '</ol>');
  return { html, headings };
}
