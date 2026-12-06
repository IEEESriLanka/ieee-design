// Document build entry point: takes a parsed DocumentInput, treatment id, paper size, profile
// and assets, and emits a self-contained HTML document ready for preview iframe rendering,
// browser print-to-PDF, or Playwright page.pdf(). Plain ES module, no Node APIs.

import { getProfile } from '../profiles/index.js';
import { applyMasterPaletteCss } from '../profiles/ieee-master/accents.js';
import { FALLBACK_FONTS, fontsCss, fontStack } from '../fonts.js';
import { treatmentAvailable } from '../slots.js';
import { esc } from '../parts.js';
import { documentPaper, documentSpec } from './registry.js';
import { paginateScript } from './paginate.js';
import { STYLES } from './styles.js';
import { buildLetter } from './types/letter.js';
import { buildGuide } from './types/guide.js';
import { buildReport } from './types/report.js';
import { buildProgramme } from './types/programme.js';
import { buildProposal } from './types/proposal.js';

/** Registered builders by document type (`letter`, `guide`, `report`, `programme`, `proposal`). */
const BUILDERS = new Map([
  ['letter', buildLetter],
  ['guide', buildGuide],
  ['report', buildReport],
  ['programme', buildProgramme],
  ['proposal', buildProposal],
]);

export function registerDocumentBuilder(type, builder) {
  BUILDERS.set(type, builder);
}

export function hasDocumentBuilder(type) {
  return BUILDERS.has(type);
}

/**
 * Treatments available for a document in the given profile, applying the same dark-ground
 * unit logo gate as graphic pieces (`add a reversed logo to use this one`).
 * @param {Record<string, any>} doc
 * @param {string|import('../profiles/index.js').Profile} profileOrId
 * @param {import('../slots.js').LogoFile[]} [logoFiles]
 */
export function availableDocumentTreatments(doc, profileOrId, logoFiles = []) {
  const profile = typeof profileOrId === 'string' ? getProfile(profileOrId) : profileOrId;
  const list = profile.documents?.[doc.document] ?? [];
  const hasPack = profile.identifiers.length > 0;
  return list.map((meta) => {
    const check = hasPack ? { ok: true } : treatmentAvailable(meta, logoFiles);
    return {
      id: meta.id,
      title: meta.title,
      note: meta.note,
      ground: meta.ground,
      ok: check.ok,
      ...(check.reason ? { reason: check.reason } : {}),
    };
  });
}

/**
 * Builds a complete, self-contained HTML document for the given document type and treatment.
 * @param {{
 *   doc: Record<string, any>,
 *   treatment?: string,
 *   paper?: 'a4'|'a5',
 *   profile: string|import('../profiles/index.js').Profile,
 *   assets?: Record<string, any>,
 *   base?: string,
 * }} opts
 */
export function buildDocument({ doc, treatment, paper, profile: profileOrId, assets = {}, base = '/' }) {
  const profile = typeof profileOrId === 'string' ? getProfile(profileOrId) : profileOrId;
  const spec = documentSpec(doc.document);
  const paperSpec = documentPaper(doc.document, paper ?? doc.paper);
  const list = profile.documents?.[doc.document] ?? [];
  if (!list.length) throw new Error(`no treatments registered for ${doc.document} in ${profile.id}`);
  const meta = treatment ? list.find((t) => t.id === treatment) : list[0];
  if (!meta) {
    throw new Error(`unknown treatment "${treatment}" for ${profile.id} ${doc.document}; use ${list.map((t) => t.id).join(', ')}`);
  }

  const builder = BUILDERS.get(doc.document);
  if (!builder) throw new Error(`no builder registered yet for document type "${doc.document}"`);

  const root = base.endsWith('/') ? base : `${base}/`;
  const warnings = [];
  const ctx = {
    doc,
    profile,
    treatment: meta.id,
    ground: meta.ground,
    paper: paperSpec,
    assets,
    base: root,
    warnings,
  };

  const innerHtml = builder(ctx);
  const [wMm, hMm] = paperSpec.mm;
  const bodyFace = doc.font && profile.fonts.allowed.includes(doc.font) ? doc.font : profile.fonts.body;
  const headingFace = doc.font && profile.fonts.allowed.includes(doc.font) ? doc.font : profile.fonts.heading;
  const profileCss = profile.id === 'ieee-master'
    ? applyMasterPaletteCss(STYLES[profile.id] ?? '', doc.palette)
    : (STYLES[profile.id] ?? '');
  const css = [
    fontsCss(`${root}engine/fonts/`, [...profile.fonts.allowed, ...FALLBACK_FONTS]),
    `@page { size: ${wMm}mm ${hMm}mm; margin: 0; }`,
    `:root { --paper-w: ${wMm}mm; --paper-h: ${hMm}mm; --doc-font: ${fontStack(bodyFace)}; --doc-display: ${fontStack(headingFace)}; }`,
    STYLES.shared,
    profileCss,
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(doc.title || spec.name)}</title>
<style>${css}</style>
</head>
<body class="doc-type-${esc(doc.document)} doc-t-${esc(meta.id)} doc-p-${esc(profile.id)}" data-paper="${esc(paperSpec.id)}" data-document="${esc(doc.document)}" data-treatment="${esc(meta.id)}">
<div class="doc-root">
${innerHtml}
</div>
<script>${paginateScript()}</script>
</body>
</html>`;

  return {
    html,
    width: paperSpec.width,
    height: paperSpec.height,
    paper: paperSpec.id,
    ground: meta.ground,
    warnings,
  };
}
