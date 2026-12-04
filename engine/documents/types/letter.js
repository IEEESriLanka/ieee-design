// Official IEEE letter document type (1 or 2 A4 pages) in both profiles.
// Treatments:
//   ieee-sri-lanka-section: classic (light double-rule letterhead), stripe (Navy top masthead)
//   ieee-master:            clean (light IEEE Blue rule letterhead), band (IEEE Blue top masthead)

import { compileDocumentMarkdown } from '../markdown.js';
import {
  docLogo, esc, runningFooterTemplate, runningHeaderTemplate, signoffBlock, wholeDate,
} from '../parts.js';

function letterheadHtml(ctx) {
  const { doc, profile, ground } = ctx;
  const isDark = ground === 'dark';
  const idSlot = docLogo(ctx, { width: 276, height: 50, cls: 'doc-logo letter-logo' });
  const unit = doc.senderUnit || (profile.id === 'ieee-sri-lanka-section' ? 'IEEE Sri Lanka Section' : 'IEEE Unit');
  const address = doc.senderAddress || (profile.id === 'ieee-sri-lanka-section' ? 'Trace Expert City, Colombo 10, Sri Lanka' : '');
  const contact = doc.senderContact || (profile.id === 'ieee-sri-lanka-section' ? 'info@ieee.lk  ·  www.ieee.lk' : '');

  const inner = `<div class="letterhead">
    ${idSlot.html}
    <div class="letterhead-contact">
      <b>${esc(unit)}</b>
      ${address ? `${esc(address)}<br>` : ''}
      ${contact ? esc(contact) : ''}
    </div>
  </div>`;

  if (isDark) {
    return `<div class="letter-masthead-dark">${inner}</div>`;
  }
  return `${inner}<div class="letter-rule-main"></div><div class="letter-rule-soft"></div>`;
}

export function buildLetter(ctx) {
  const { doc, profile, assets } = ctx;
  const { html: bodyHtml } = compileDocumentMarkdown(doc.body || '', { doc, assets });

  const footerParts = [
    doc.footerAddress || doc.senderAddress || (profile.id === 'ieee-sri-lanka-section' ? 'IEEE Sri Lanka Section, Colombo 10, Sri Lanka' : ''),
    doc.footerWeb || (profile.id === 'ieee-sri-lanka-section' ? 'www.ieee.lk' : ''),
  ].filter(Boolean);
  const footerLeft = footerParts.join('  ·  ') || profile.name;

  const metaRow = `<div class="letter-meta-row">
    <span class="letter-date">${doc.date ? esc(wholeDate(doc.date)) : ''}</span>
    ${doc.ref ? `<span class="letter-ref">Ref: ${esc(doc.ref)}</span>` : ''}
  </div>`;

  const addressee = doc.recipient ? `<div class="letter-addressee">${esc(doc.recipient)}</div>` : '';
  const salutation = doc.salutation ? `<p class="letter-salutation">${esc(doc.salutation)}</p>` : '';
  const subject = doc.subject ? `<p class="letter-subject">${esc(doc.subject)}</p>` : '';
  const signoff = signoffBlock(doc, assets);

  return `<div class="doc-flow doc-flow-letter" data-first-header="custom">
  <template data-slot="first-header">${letterheadHtml(ctx)}</template>
  ${runningHeaderTemplate(doc.subject || doc.title || 'Official Letter', doc.ref ? `Ref: ${doc.ref}` : (doc.date || ''))}
  ${runningFooterTemplate(footerLeft, { showPageNumbers: true })}
  ${metaRow}
  ${addressee}
  ${salutation}
  ${subject}
  ${bodyHtml}
  ${signoff}
</div>`;
}
