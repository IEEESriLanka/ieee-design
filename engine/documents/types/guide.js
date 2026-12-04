// Quick Guide document type (A4 portrait) in both profiles.
// Modeled on the Section's Finance Portal Quick Guide quality bar with 100% opaque PDF-safe CSS:
// cover sheet (opaque radial glows on pale wash or full-bleed dark cover, quick-facts feature card)
// followed by numbered step pages with callouts and framed screenshots.

import { compileDocumentMarkdown } from '../markdown.js';
import {
  coverVisual, docLogo, docPartnerBand, esc, headline,
  runningFooterTemplate, runningHeaderTemplate, wholeDate,
} from '../parts.js';

function coverHtml(ctx, headings) {
  const { doc, profile, ground } = ctx;
  const isDark = ground === 'dark';
  const toneKey = isDark ? (profile.id === 'ieee-sri-lanka-section' ? 'navy' : 'darkBlue') : 'light';
  const idSlot = docLogo(ctx, { width: 290, height: 54, cls: 'doc-logo cover-logo' });

  const stampParts = [doc.version, doc.audience].filter(Boolean);
  const stamp = stampParts.length
    ? `<span class="cover-stamp">${esc(stampParts.join(' · '))}</span>`
    : '<span class="cover-stamp">Quick guide</span>';

  let featureBlock = '';
  if (Array.isArray(doc.facts) && doc.facts.length) {
    const items = doc.facts.map((f) => `<div><span class="cover-fact-label">${esc(f.label)}</span><span class="cover-fact-val">${esc(f.value)}</span></div>`).join('');
    featureBlock = `<div class="cover-feature"><p class="cover-feature-title">At a glance</p><div class="cover-facts">${items}</div></div>`;
  } else if (headings.length) {
    const items = headings.slice(0, 6).map((h) => `<div><span class="cover-fact-label">Section ${String(h.index).padStart(2, '0')}</span><span class="cover-fact-val">${esc(h.text)}</span></div>`).join('');
    featureBlock = `<div class="cover-feature"><p class="cover-feature-title">Inside this guide</p><div class="cover-facts">${items}</div></div>`;
  }

  const partners = docPartnerBand(ctx, idSlot.box);
  const footLeft = doc.unit || profile.name;
  const footRight = doc.date ? wholeDate(doc.date) : (doc.version || '');

  return `<section class="doc-sheet doc-cover ${isDark ? 'doc-cover-dark' : 'doc-cover-light'}" data-sheet="fixed">
  ${coverVisual(ctx, toneKey)}
  <div class="cover-top">${idSlot.html}${stamp}</div>
  <div class="cover-hero">
    <p class="cover-kicker">${esc(doc.kicker || 'Quick guide')}</p>
    <h1 class="cover-title">${headline(doc.title)}</h1>
    <div class="cover-rule"></div>
    ${doc.subtitle ? `<p class="cover-subtitle">${esc(doc.subtitle)}</p>` : ''}
    ${doc.summary ? `<p class="cover-summary">${esc(doc.summary)}</p>` : ''}
    ${featureBlock}
  </div>
  <div>
    ${partners}
    <div class="cover-foot"><span>${esc(footLeft)}</span><span>${esc(footRight)}</span></div>
  </div>
</section>`;
}

export function buildGuide(ctx) {
  const { doc, profile, assets } = ctx;
  const { html: bodyHtml, headings } = compileDocumentMarkdown(doc.body || '', { doc, assets });
  const unit = doc.unit || profile.name;
  const footLeft = [unit, doc.version].filter(Boolean).join('  ·  ');

  return `${coverHtml(ctx, headings)}
<div class="doc-flow doc-flow-guide" data-first-header="running">
  ${runningHeaderTemplate(unit, doc.title)}
  ${runningFooterTemplate(footLeft, { showPageNumbers: true })}
  ${bodyHtml}
</div>`;
}
