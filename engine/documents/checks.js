// In-page pagination and print quality checks for multi-page IEEE documents (spec 7.8).
// Plain ES module, no Node APIs. Runs inside the Studio preview frame and browser tests,
// reporting the same five defect classes before any PDF can be exported:
//   1. A figure, table or callout clipped or split across page bounds
//   2. A heading left alone at the bottom of a page (orphan heading)
//   3. Body content colliding with the running footer or overflowing horizontally
//   4. An empty trailing (or interior) flow page
//   5. Any raster image below 150 dpi at its printed size

const PX_PER_INCH = 96;
const HEADING_SEL = 'h1, h2, h3, h4, .doc-chapter-head, [data-keep-with-next]';
const ATOMIC_SEL = '.doc-figure, .doc-callout, .doc-quote, .doc-signoff, .doc-tier-card, .doc-speaker-card, [data-keep]';

const isVectorSrc = (src) => {
  const s = String(src ?? '').trim().toLowerCase();
  return s.endsWith('.svg') || s.includes('.svg?') || s.startsWith('data:image/svg+xml');
};

const shortLabel = (el) => String(el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 48);

const blockKind = (el) => {
  if (el.matches('.doc-figure')) return 'figure';
  if (el.matches('.doc-callout')) return 'callout';
  if (el.matches('.doc-quote')) return 'quote';
  if (el.matches('.doc-signoff')) return 'sign-off block';
  if (el.matches('table')) return 'table';
  return 'block';
};

/**
 * Inspects a paginated document DOM after document.body.dataset.ready === '1'.
 * @param {Document} doc
 * @param {{minDpi?: number, footerClearPx?: number, allowPlaceholders?: boolean}} [opts]
 * @returns {{problems: string[], warnings: string[], pageCount: number}}
 */
export function inspectDocument(doc, { minDpi = 150, footerClearPx = 8, allowPlaceholders = false } = {}) {
  const problems = [];
  const warnings = [];
  const pages = Array.from(doc.querySelectorAll('.doc-page'));
  if (!pages.length) {
    problems.push('document rendered no pages');
    return { problems, warnings, pageCount: 0 };
  }

  if (doc.body?.dataset?.paginateError) {
    problems.push(`pagination failed: ${doc.body.dataset.paginateError}`);
  }

  pages.forEach((page, index) => {
    const pageNum = index + 1;
    const pageRect = page.getBoundingClientRect();
    const isFlow = page.classList.contains('doc-page-flow');
    const bodyEl = isFlow ? page.querySelector('.page-body') : null;
    const footerEl = isFlow ? page.querySelector('.page-footer') : null;

    if (isFlow && bodyEl) {
      const bodyRect = bodyEl.getBoundingClientRect();
      const children = Array.from(bodyEl.children).filter((c) => {
        const r = c.getBoundingClientRect();
        return r.width > 0 || r.height > 0;
      });

      // 4. Empty page check.
      const hasInk = children.some((c) => {
        const text = String(c.textContent ?? '').trim();
        return text.length > 0 || Boolean(c.querySelector('img, svg, .doc-figure-placeholder'));
      });
      if (!hasInk) {
        problems.push(`page ${pageNum}: page is empty (no content outside the header and footer)`);
      }

      // 2. Orphan heading at bottom of page.
      if (children.length > 0) {
        const last = children[children.length - 1];
        if (last.matches(HEADING_SEL)) {
          problems.push(`page ${pageNum}: heading "${shortLabel(last)}" sits alone at the bottom of the page`);
        }
      }

      // 1 & 3. Split/clipped figure, table or callout + footer collision.
      const footerTop = footerEl ? footerEl.getBoundingClientRect().top : pageRect.bottom;
      const maxBottom = footerEl ? footerTop - footerClearPx : bodyRect.bottom;
      let reportedBodyOverflow = false;

      for (const atomic of bodyEl.querySelectorAll(`${ATOMIC_SEL}, table`)) {
        const r = atomic.getBoundingClientRect();
        if (r.height === 0) continue;
        if (r.bottom > bodyRect.bottom + 2 || r.bottom > maxBottom + 1) {
          problems.push(`page ${pageNum}: ${blockKind(atomic)} overflows the page bottom and would split or clip`);
          reportedBodyOverflow = true;
        }
      }

      // Check every direct child against the running footer and horizontal bounds.
      for (const child of children) {
        const r = child.getBoundingClientRect();
        if (footerEl && r.bottom > footerTop - footerClearPx + 0.5 && !reportedBodyOverflow) {
          problems.push(`page ${pageNum}: content collides with the running footer`);
          reportedBodyOverflow = true;
        }
        if (r.right > pageRect.right - 2) {
          problems.push(`page ${pageNum}: ${blockKind(child)} overflows the right page margin`);
        }
      }

      if (bodyEl.scrollHeight > bodyEl.clientHeight + 2 && !reportedBodyOverflow) {
        problems.push(`page ${pageNum}: body copy overflows the printable area into the footer`);
      }

      // Continuation tables must carry a thead header.
      for (const table of bodyEl.querySelectorAll('table')) {
        if (table.tBodies?.[0]?.rows.length > 1 && (!table.tHead || table.tHead.rows.length === 0)) {
          warnings.push(`page ${pageNum}: table has no header row (<thead>) to repeat across page breaks`);
        }
      }
    }

    // Check missing upload placeholders inside figures.
    if (!allowPlaceholders) {
      for (const ph of page.querySelectorAll('[data-missing-slot]')) {
        problems.push(`page ${pageNum}: missing image for ${ph.dataset.missingSlot}; upload it under Your images`);
      }
    }

    // 5. Raster image resolution check (< 150 dpi at printed size).
    for (const img of page.querySelectorAll('img')) {
      const src = img.getAttribute('src') || '';
      if (isVectorSrc(src)) continue;
      // Cover backdrop visuals intentionally use cover-fit pre-toned 1080px assets; check content figures, photos & signatures.
      if (img.closest('.doc-cover-visual')) continue;
      const r = img.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      const slot = img.dataset.slot || img.alt || 'image';
      if (!img.naturalWidth || !img.naturalHeight) {
        problems.push(`page ${pageNum}: image in ${slot} could not be decoded`);
        continue;
      }
      const wIn = r.width / PX_PER_INCH;
      const hIn = r.height / PX_PER_INCH;
      const dpi = Math.round(Math.min(img.naturalWidth / wIn, img.naturalHeight / hIn));
      if (dpi < minDpi) {
        problems.push(`page ${pageNum}: image in ${slot} prints at ${dpi} dpi (minimum ${minDpi} dpi); upload a sharper image or narrow its frame`);
      }
    }
  });

  return { problems, warnings, pageCount: pages.length };
}
