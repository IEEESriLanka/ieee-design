// Multi-page Report document type (A4 portrait) in both profiles.
// Modeled on published IEEE Sri Lanka Section reports and the Editor's Handbook:
// - Full-bleed cover (dark navy/blue with opaque blooms and geometric rings, or pale light cover)
// - Auto-generated Table of Contents sheet with page numbers resolved after pagination
// - Numbered chapters (each h2 starts on a new page) with repeating-thead tables, figures & pull quotes
// - Dedicated back cover sheet with colophon, contact info and optional white partner band

import { compileDocumentMarkdown } from '../markdown.js';
import {
  coverVisual, docLogo, docPartnerBand, esc, headline,
  runningFooterTemplate, runningHeaderTemplate, wholeDate,
} from '../parts.js';

function coverSheet(ctx) {
  const { doc, profile, ground } = ctx;
  const isDark = ground === 'dark';
  const toneKey = isDark ? (profile.id === 'ieee-sri-lanka-section' ? 'navy' : 'darkBlue') : 'light';
  const idSlot = docLogo(ctx, { width: 290, height: 54, cls: 'doc-logo cover-logo' });
  const stampText = doc.edition || doc.date || 'Annual Report';
  const unit = doc.unit || profile.name;
  const authors = Array.isArray(doc.authors) && doc.authors.length
    ? `<div class="report-cover-meta"><div><span class="cover-fact-label">Prepared by</span><span class="cover-fact-val">${esc(authorsList(doc.authors))}</span></div>${doc.date ? `<div><span class="cover-fact-label">Published</span><span class="cover-fact-val">${esc(wholeDate(doc.date))}</span></div>` : ''}</div>`
    : '';
  const summaryCard = doc.summary
    ? `<div class="cover-feature report-cover-card"><p class="cover-feature-title">Executive overview</p><p class="report-cover-summary">${esc(doc.summary)}</p>${authors}</div>`
    : (authors ? `<div class="cover-feature report-cover-card">${authors}</div>` : '');

  const rings = isDark
    ? '<div class="cover-rings" aria-hidden="true"><span class="ring-a"></span><span class="ring-b"></span></div>'
    : '<div class="cover-top-bar" aria-hidden="true"></div>';

  return `<section class="doc-sheet doc-cover doc-report-cover ${isDark ? 'doc-cover-dark' : 'doc-cover-light'}" data-sheet="fixed">
  ${coverVisual(ctx, toneKey)}
  ${rings}
  <div class="cover-top">${idSlot.html}<span class="cover-stamp">${esc(stampText)}</span></div>
  <div class="cover-hero">
    <p class="cover-kicker">${esc(doc.kicker || 'Official Report')}</p>
    <h1 class="cover-title">${headline(doc.title)}</h1>
    <div class="cover-rule"></div>
    ${doc.subtitle ? `<p class="cover-subtitle">${esc(doc.subtitle)}</p>` : ''}
    ${summaryCard}
  </div>
  <div class="cover-foot"><span>${esc(unit)}</span><span>${esc(doc.edition || wholeDate(doc.date || ''))}</span></div>
</section>`;
}

const authorsList = (arr) => arr.filter(Boolean).join(', ');

function tocSheet(ctx, headings) {
  if (!headings.length) return '';
  const { doc, profile } = ctx;
  const unit = doc.unit || profile.name;
  const rows = headings.map((h) => `<li class="toc-item">
    <span class="toc-item-left"><span class="toc-num">${String(h.index).padStart(2, '0')}</span><span class="toc-name">${esc(h.text)}</span></span>
    <span class="toc-leader" aria-hidden="true"></span>
    <span class="toc-page" data-toc-target="${esc(h.id)}">1</span>
  </li>`).join('\n');

  const metaNote = Array.isArray(doc.authors) && doc.authors.length
    ? `<div class="toc-credits"><p class="toc-credits-label">Editorial and Reporting Credits</p><p class="toc-credits-text">${esc(authorsList(doc.authors))}</p></div>`
    : '';

  return `<section class="doc-sheet doc-toc" data-sheet="fixed">
  <header class="page-header"><span class="rh-left">${esc(unit)}</span><span class="rh-right">${esc(doc.title)}</span></header>
  <div class="toc-body">
    <p class="toc-kicker">Navigation</p>
    <h2 class="toc-title">Contents</h2>
    <ol class="toc-list">${rows}</ol>
    ${metaNote}
  </div>
  <footer class="page-footer"><span class="rf-left">${esc([unit, doc.edition].filter(Boolean).join('  ·  '))}</span><span class="rf-page">Page <span class="page-num">2</span> of <span class="page-total">2</span></span></footer>
</section>`;
}

function backCoverSheet(ctx) {
  const { doc, profile, ground } = ctx;
  const isDark = ground === 'dark';
  const unit = doc.unit || profile.name;
  const idSlot = docLogo(ctx, { width: 250, height: 48, cls: 'doc-logo back-logo' });
  const partners = docPartnerBand(ctx, idSlot.box);

  return `<section class="doc-sheet doc-back ${isDark ? 'doc-back-dark' : 'doc-back-light'}" data-sheet="fixed">
  <div class="back-top">${idSlot.html}${doc.edition ? `<span class="cover-stamp">${esc(doc.edition)}</span>` : ''}</div>
  <div class="doc-back-card">
    <p class="toc-kicker">Publication note</p>
    <h2 class="doc-back-title">${esc(doc.title)}</h2>
    ${doc.colophon ? `<p class="back-colophon">${esc(doc.colophon)}</p>` : ''}
    ${doc.contact ? `<p class="back-contact">${esc(doc.contact)}</p>` : ''}
  </div>
  <div class="back-bottom">
    ${partners}
    <div class="cover-foot"><span>${esc(unit)}</span><span>${esc(doc.date ? wholeDate(doc.date) : '')}</span></div>
  </div>
</section>`;
}

export function buildReport(ctx) {
  const { doc, profile, assets } = ctx;
  const { html: bodyHtml, headings } = compileDocumentMarkdown(doc.body || '', { doc, assets, chapterBreak: true });
  const unit = doc.unit || profile.name;
  const footLeft = [unit, doc.edition].filter(Boolean).join('  ·  ');

  return `${coverSheet(ctx)}
${tocSheet(ctx, headings)}
<div class="doc-flow doc-flow-report" data-first-header="running">
  ${runningHeaderTemplate(unit, doc.title)}
  ${runningFooterTemplate(footLeft, { showPageNumbers: true })}
  ${bodyHtml}
</div>
${backCoverSheet(ctx)}`;
}
