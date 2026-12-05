// Partnership / Sponsorship Proposal document type (A4 portrait) in both profiles.
// Modeled on IEEE Sri Lanka Section sponsorship proposals:
// - Cover sheet (dark navy/blue or light editorial/corporate) with snapshot card
// - Reach & impact metrics strip (opaque metric cards)
// - Case narrative & comparison matrix from Markdown
// - Balanced sponsorship tier cards (featured tier in deep IEEE Blue + white hairline cards)
// - Organiser contacts directory and optional white partner band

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
  const unit = doc.unit || profile.name;

  const facts = [
    doc.eventTitle ? { label: 'Initiative', value: doc.eventTitle } : null,
    doc.date ? { label: 'Schedule', value: wholeDate(doc.date) } : null,
    doc.venue ? { label: 'Venue', value: doc.venue } : null,
    doc.preparedFor ? { label: 'Prepared for', value: doc.preparedFor } : null,
  ].filter(Boolean);

  const snapshot = facts.length
    ? `<div class="cover-feature"><p class="cover-feature-title">Proposal overview</p><div class="cover-facts">${facts.map((f) => `<div><span class="cover-fact-label">${esc(f.label)}</span><span class="cover-fact-val">${esc(f.value)}</span></div>`).join('')}</div></div>`
    : '';

  const rings = isDark
    ? '<div class="cover-rings" aria-hidden="true"><span class="ring-a"></span><span class="ring-b"></span></div>'
    : '<div class="cover-top-bar" aria-hidden="true"></div>';

  return `<section class="doc-sheet doc-cover doc-proposal-cover ${isDark ? 'doc-cover-dark' : 'doc-cover-light'}" data-sheet="fixed">
  ${coverVisual(ctx, toneKey)}
  ${rings}
  <div class="cover-top">${idSlot.html}<span class="cover-stamp">${esc(doc.kicker || 'Partnership Proposal')}</span></div>
  <div class="cover-hero">
    <p class="cover-kicker">${esc(doc.eventTitle || doc.kicker || 'Partnership Proposal')}</p>
    <h1 class="cover-title">${headline(doc.title)}</h1>
    <div class="cover-rule"></div>
    ${doc.subtitle ? `<p class="cover-subtitle">${esc(doc.subtitle)}</p>` : ''}
    ${snapshot}
  </div>
  <div class="cover-foot"><span>${esc(unit)}</span><span>${esc(doc.date ? wholeDate(doc.date) : '')}</span></div>
</section>`;
}

function metricsStrip(doc) {
  const metrics = Array.isArray(doc.metrics) ? doc.metrics.slice(0, 4) : [];
  if (!metrics.length) return '';
  const cols = metrics.length <= 2 ? ' cols-2' : metrics.length === 3 ? ' cols-3' : '';
  const cards = metrics.map((m) => `<div class="doc-metric-card">
    <span class="doc-metric-val">${esc(m.value)}</span>
    <span class="doc-metric-label">${esc(m.label)}</span>
  </div>`).join('\n');
  return `<div class="doc-metrics${cols}" data-keep>${cards}</div>`;
}

function tiersSection(doc, sectionNum) {
  const tiers = Array.isArray(doc.tiers) ? doc.tiers : [];
  if (!tiers.length) return { html: '', used: false };

  // Group tiers into rows of 3 (or 2 when 2 or 4 tiers) so each row stays atomic on a page.
  const perRow = tiers.length === 2 || tiers.length === 4 ? 2 : 3;
  const rows = [];
  for (let i = 0; i < tiers.length; i += perRow) {
    const chunk = tiers.slice(i, i + perRow);
    const colsCls = chunk.length === 2 ? ' cols-2' : '';
    const cards = chunk.map((t) => {
      const featured = t.featured === true;
      const list = Array.isArray(t.benefits) && t.benefits.length
        ? `<ul class="tier-list">${t.benefits.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
        : '';
      return `<article class="doc-tier-card${featured ? ' is-featured' : ''}">
        ${featured ? '<span class="tier-badge">Featured tier</span>' : ''}
        <h3 class="tier-name">${esc(t.name)}</h3>
        ${t.amount ? `<p class="tier-amount">${esc(t.amount)}</p>` : ''}
        ${t.slots ? `<p class="tier-slots">${esc(t.slots)}</p>` : ''}
        ${list}
      </article>`;
    }).join('\n');
    rows.push(`<div class="doc-tier-grid${colsCls}" data-keep>${cards}</div>`);
  }

  return {
    used: true,
    html: `<div class="doc-chapter-head" id="partnership-packages" data-keep-with-next><span class="doc-chapter-num">${String(sectionNum).padStart(2, '0')}</span><h2>Partnership Packages</h2></div>\n${rows.join('\n')}`,
  };
}

function contactsSection(doc, sectionNum) {
  const contacts = Array.isArray(doc.contacts) ? doc.contacts : [];
  if (!contacts.length) return { html: '', used: false };

  const cards = contacts.map((c) => `<div class="doc-contact-card">
    <p class="contact-name">${esc(c.name)}</p>
    ${c.role ? `<p class="contact-role">${esc(c.role)}</p>` : ''}
    ${c.email ? `<p class="contact-line">${esc(c.email)}</p>` : ''}
    ${c.web ? `<p class="contact-line">${esc(c.web)}</p>` : ''}
  </div>`).join('\n');

  return {
    used: true,
    html: `<div class="doc-chapter-head" id="contacts-and-next-steps" data-keep-with-next><span class="doc-chapter-num">${String(sectionNum).padStart(2, '0')}</span><h2>Contacts and Next Steps</h2></div>
<div class="doc-contact-grid" data-keep>${cards}</div>`,
  };
}

export function buildProposal(ctx) {
  const { doc, profile, assets } = ctx;
  const unit = doc.unit || profile.name;
  const idBox = docLogo(ctx, { width: 290, height: 54 }).box;

  const { html: bodyHtml, headings } = compileDocumentMarkdown(doc.body || '', { doc, assets });
  let nextNum = headings.length + 1;

  const tiers = tiersSection(doc, nextNum);
  if (tiers.used) nextNum++;
  const contacts = contactsSection(doc, nextNum);
  const partners = docPartnerBand(ctx, idBox);

  const footLeft = [unit, doc.eventTitle || doc.title].filter(Boolean).join('  ·  ');

  return `${coverSheet(ctx)}
<div class="doc-flow doc-flow-proposal" data-first-header="running">
  ${runningHeaderTemplate(unit, doc.title)}
  ${runningFooterTemplate(footLeft, { showPageNumbers: true })}
  ${metricsStrip(doc)}
  ${bodyHtml}
  ${tiers.html}
  ${contacts.html}
  ${partners}
</div>`;
}
