// Shared print parts for all five IEEE document types: horizontal-first print identifier slot,
// running header/footer templates, sign-off signature blocks on solid white, opaque cover visuals,
// partner bands, and speaker portraits. Imports shared primitives directly from engine/parts.js.
// Plain ES module, no Node APIs.

import {
  esc, headline, icon, initials, isCutoutPhoto, logo, masterPhotoImg,
  partnerBand, sectionPhotoImg, splitName, wholeDate,
} from '../parts.js';
import { MAX_SIGNATURES } from '../rules.js';

export { esc, headline, icon, initials, wholeDate };

/**
 * Print-medium logo slot (horizontal Section identifier first; master unit logo with
 * print minimum width warning when narrower than 31.75 mm).
 */
export function docLogo(ctx, { width = 260, height = 56, cls = 'doc-logo', align = 'start' } = {}) {
  return logo({ ...ctx, medium: 'print' }, { width, height, cls, align });
}

/** Running header template slot for paginated interior pages. */
export function runningHeaderTemplate(left, right) {
  return `<template data-slot="running-header"><span class="rh-left">${esc(left)}</span><span class="rh-right">${esc(right)}</span></template>`;
}

/** Running footer template slot with automatic Page N of M counters. */
export function runningFooterTemplate(left, { showPageNumbers = true } = {}) {
  const right = showPageNumbers
    ? '<span class="rf-page">Page <span class="page-num">1</span> of <span class="page-total">1</span></span>'
    : '';
  return `<template data-slot="running-footer"><span class="rf-left">${esc(left)}</span>${right}</template>`;
}

/**
 * Letter / proposal sign-off block: up to three signers on solid white, each with an optional
 * scanned signature placed as it is (never recoloured or filtered) or a clean line to sign by hand.
 */
export function signoffBlock(doc, assets) {
  const signers = Array.isArray(doc.signatures) ? doc.signatures.slice(0, MAX_SIGNATURES) : [];
  if (!signers.length && !doc.valediction) return '';
  const val = doc.valediction ? `<p class="doc-valediction">${esc(doc.valediction)}</p>` : '';
  const cols = signers.map((s, i) => {
    const scan = assets?.signatures?.[i];
    const sigMedia = scan?.src
      ? `<div class="sig-scan"><img src="${esc(scan.src)}" alt="Signature of ${esc(s.name)}" data-slot="signatures[${i}]"></div>`
      : '<div class="sig-blank"></div>';
    return `<div class="sig-col">
      ${sigMedia}
      <div class="sig-rule"></div>
      <p class="sig-name">${esc(s.name)}</p>
      <p class="sig-role">${esc(s.role)}${s.unit ? `<span>${esc(s.unit)}</span>` : ''}</p>
    </div>`;
  }).join('');
  return `<div class="doc-signoff" data-keep>${val}${cols ? `<div class="sig-row cols-${signers.length}">${cols}</div>` : ''}</div>`;
}

/**
 * Optional white partner logo strip for cover/back-cover/programme/proposal.
 * Each partner logo is scaled to equal visual weight and kept strictly smaller than the IEEE identifier.
 */
export function docPartnerBand(ctx, identifierBox, label) {
  const band = partnerBand(
    { ...ctx, brief: { ...ctx.doc, partnersLabel: label ?? ctx.doc?.partnersLabel } },
    identifierBox,
    { width: 640, height: 50, labelled: 42, gap: 40 },
  );
  if (!band) return '';
  return `<div class="doc-partners" data-keep>${band}</div>`;
}

/**
 * Optional cover background layer using pre-toned opaque pixels (from engine/tone.js) so
 * PDF prints never emit rgba/opacity grey boxes on iPhone.
 */
export function coverVisual(ctx, toneKey, { cls = 'doc-cover-visual' } = {}) {
  const bg = ctx.assets?.coverImage;
  if (!bg?.src) return '';
  const src = bg.tones?.[toneKey] ?? bg.src;
  const pos = bg.focal ? ` style="object-position:${Math.round(bg.focal.x * 100)}% ${Math.round(bg.focal.y * 100)}%"` : '';
  return `<div class="${cls}"><img src="${esc(src)}" alt="" data-slot="coverImage"${pos}></div>`;
}

/**
 * Programme speaker card: Section profile sets portraits on the ExCom blue gradient
 * (#0F6092 to #011F32) with two-tone surname; Master uses circular/rounded frames.
 */
export function speakerDirectoryCard(speaker, idx, ctx) {
  const isSection = ctx.profile.id === 'ieee-sri-lanka-section';
  const photo = ctx.assets?.speakers?.[idx] ?? null;
  let portraitHtml = '';
  if (photo?.src) {
    const spCtx = { brief: { photoOnGradient: speaker.photoOnGradient === true }, assets: { photo } };
    if (isSection) {
      portraitHtml = `<div class="sp-avatar sp-excom">${sectionPhotoImg(spCtx)}</div>`;
    } else {
      const cutout = isCutoutPhoto(spCtx);
      portraitHtml = `<div class="sp-avatar sp-master${cutout ? ' is-cutout' : ''}">${masterPhotoImg(spCtx)}</div>`;
    }
  } else {
    portraitHtml = `<div class="sp-avatar ${isSection ? 'sp-excom' : 'sp-master'} sp-monogram"><span>${esc(initials(speaker.name))}</span></div>`;
  }

  let nameHtml;
  if (isSection) {
    const { first, last } = splitName(speaker.name);
    nameHtml = first ? `${esc(first)} <span class="sp-surname">${esc(last)}</span>` : esc(speaker.name);
  } else {
    nameHtml = esc(speaker.name);
  }

  return `<article class="doc-speaker-card" data-keep>
    ${portraitHtml}
    <div class="sp-meta">
      <h4 class="sp-name">${nameHtml}</h4>
      ${speaker.role ? `<p class="sp-role">${esc(speaker.role)}</p>` : ''}
      ${speaker.affiliation ? `<p class="sp-aff">${esc(speaker.affiliation)}</p>` : ''}
      ${speaker.topic ? `<p class="sp-topic"><strong>Talk:</strong> ${esc(speaker.topic)}</p>` : ''}
      ${speaker.bio ? `<p class="sp-bio">${esc(speaker.bio)}</p>` : ''}
    </div>
  </article>`;
}
