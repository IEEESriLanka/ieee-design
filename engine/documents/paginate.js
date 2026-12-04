// Deterministic paged-media sheet paginator for multi-page IEEE documents.
// Plain ES module, no Node APIs. Runs identically inside preview iframes, browser print-to-PDF,
// and Playwright page.pdf(). All configuration is read from data-* attributes in the DOM so the
// inline script emitted by paginateScript() is a single constant string with one CSP SHA-256 hash.

/** Paper sizes in mm (width x height) and exact 96-dpi CSS px equivalents. */
export const PAPER_MM = {
  a4: { width: 210, height: 297 },
  a5: { width: 148, height: 210 },
};

/**
 * Paginates an authored document DOM containing fixed sheets (.doc-sheet[data-sheet]) and flow
 * containers (.doc-flow) into explicit .doc-page sheets matching @page paper dimensions.
 * Safe to call directly in any browser Document or serialized via paginateScript().
 * @param {Document} doc
 * @returns {{pages: HTMLElement[], pageCount: number}}
 */
export function paginateDocument(doc) {
  const body = doc.body;
  const root = doc.querySelector('.doc-root') || body;
  const sourceNodes = Array.from(root.children).filter(
    (el) => el.matches('.doc-sheet, .doc-flow'),
  );
  if (!sourceNodes.length) {
    body.dataset.pageCount = '0';
    body.dataset.ready = '1';
    return { pages: [], pageCount: 0 };
  }

  const stage = doc.createElement('div');
  stage.className = 'doc-pages';
  root.appendChild(stage);

  const pages = [];

  const createFlowPage = (flow, isFirst) => {
    const page = doc.createElement('section');
    page.className = 'doc-page doc-page-flow';
    if (flow.dataset.pageClass) page.classList.add(flow.dataset.pageClass);
    if (isFirst) page.classList.add('is-first-flow');
    const firstHeader = flow.dataset.firstHeader || 'running';
    const headerTpl = flow.querySelector('template[data-slot="running-header"]');
    const firstHeaderTpl = flow.querySelector('template[data-slot="first-header"]');
    const footerTpl = flow.querySelector('template[data-slot="running-footer"]');

    if (isFirst && firstHeader === 'custom' && firstHeaderTpl) {
      const hdr = doc.createElement('header');
      hdr.className = 'page-first-header';
      hdr.appendChild(firstHeaderTpl.content.cloneNode(true));
      page.appendChild(hdr);
    } else if ((!isFirst || firstHeader === 'running') && headerTpl) {
      const hdr = doc.createElement('header');
      hdr.className = 'page-header';
      hdr.appendChild(headerTpl.content.cloneNode(true));
      page.appendChild(hdr);
    }

    const content = doc.createElement('div');
    content.className = 'page-body';
    page.appendChild(content);

    if (footerTpl) {
      const ftr = doc.createElement('footer');
      ftr.className = 'page-footer';
      ftr.appendChild(footerTpl.content.cloneNode(true));
      page.appendChild(ftr);
    }

    stage.appendChild(page);
    pages.push(page);
    return { page, content };
  };

  /** True when the page's content box overflows its allotted flex height (or clips below footer). */
  const overflows = (slot) => {
    const { page, content } = slot;
    if (content.scrollHeight > content.clientHeight + 0.5) return true;
    const footer = page.querySelector('.page-footer');
    if (footer) {
      const fTop = footer.getBoundingClientRect().top;
      const last = content.lastElementChild;
      if (last && last.getBoundingClientRect().bottom > fTop - 10) return true;
    }
    return false;
  };

  const isHeading = (el) => Boolean(el && (el.matches('h1, h2, h3, h4, .doc-chapter-head, [data-keep-with-next]')));
  const isSplittableTable = (el) => {
    if (!el) return false;
    const table = el.matches('table') ? el : (el.matches('.doc-table-wrap') ? el.querySelector('table') : null);
    return Boolean(table && table.tBodies.length && table.tBodies[0].rows.length > 2);
  };
  const isSplittableList = (el) => Boolean(el && el.matches('ul, ol') && !el.hasAttribute('data-keep') && el.children.length > 2);

  const splitTable = (el, slot, flow) => {
    const wrapped = el.matches('.doc-table-wrap');
    const table = wrapped ? el.querySelector('table') : el;
    const thead = table.tHead;
    const colgroup = table.querySelector('colgroup');
    const allRows = Array.from(table.tBodies[0].rows);
    const makeTablePart = (rows) => {
      const t = table.cloneNode(false);
      if (colgroup) t.appendChild(colgroup.cloneNode(true));
      if (thead) t.appendChild(thead.cloneNode(true));
      const tb = doc.createElement('tbody');
      rows.forEach((r) => tb.appendChild(r));
      t.appendChild(tb);
      if (!wrapped) return t;
      const w = el.cloneNode(false);
      w.appendChild(t);
      return w;
    };

    let current = slot;
    let remaining = allRows;
    while (remaining.length) {
      const part = makeTablePart([]);
      const tb = (wrapped ? part.querySelector('table') : part).tBodies[0];
      current.content.appendChild(part);
      let taken = 0;
      for (let i = 0; i < remaining.length; i++) {
        tb.appendChild(remaining[i]);
        if (overflows(current)) {
          tb.removeChild(remaining[i]);
          break;
        }
        taken++;
      }
      // Require at least 2 rows on a non-empty page (or at least 1 row on an empty page).
      if (taken < 2 && current.content.children.length > 1) {
        current.content.removeChild(part);
        current = createFlowPage(flow, false);
        continue;
      }
      if (taken === 0) {
        // Single giant row taller than an empty page: place it so checks can report honestly.
        tb.appendChild(remaining[0]);
        taken = 1;
      }
      remaining = remaining.slice(taken);
      if (remaining.length) current = createFlowPage(flow, false);
    }
    return current;
  };

  const splitList = (list, slot, flow) => {
    const items = Array.from(list.children);
    let current = slot;
    let remaining = items;
    let startNumber = list.tagName === 'OL' ? (Number(list.getAttribute('start')) || 1) : 1;
    while (remaining.length) {
      const part = list.cloneNode(false);
      if (list.tagName === 'OL' && startNumber > 1) part.setAttribute('start', String(startNumber));
      current.content.appendChild(part);
      let taken = 0;
      for (let i = 0; i < remaining.length; i++) {
        part.appendChild(remaining[i]);
        if (overflows(current)) {
          part.removeChild(remaining[i]);
          break;
        }
        taken++;
      }
      if (taken < 2 && current.content.children.length > 1) {
        current.content.removeChild(part);
        current = createFlowPage(flow, false);
        continue;
      }
      if (taken === 0) {
        part.appendChild(remaining[0]);
        taken = 1;
      }
      startNumber += taken;
      remaining = remaining.slice(taken);
      if (remaining.length) current = createFlowPage(flow, false);
    }
    return current;
  };

  for (const node of sourceNodes) {
    if (node.matches('.doc-sheet')) {
      node.classList.add('doc-page');
      stage.appendChild(node);
      pages.push(node);
      continue;
    }

    // Flow section: gather non-template children and paginate them into .doc-page sheets.
    const children = Array.from(node.children).filter((el) => el.tagName !== 'TEMPLATE');
    if (!children.length) {
      node.remove();
      continue;
    }

    let slot = createFlowPage(node, true);
    let idx = 0;
    while (idx < children.length) {
      const el = children[idx];

      // Explicit page break before chapters or sections.
      if (el.hasAttribute('data-break-before') && slot.content.children.length > 0) {
        slot = createFlowPage(node, false);
      }

      // Keep heading paired with its immediately following block so no heading sits alone at page bottom.
      if (isHeading(el) && idx + 1 < children.length && !children[idx + 1].hasAttribute('data-break-before')) {
        const next = children[idx + 1];
        slot.content.appendChild(el);
        if (overflows(slot) && slot.content.children.length > 1) {
          slot.content.removeChild(el);
          slot = createFlowPage(node, false);
          slot.content.appendChild(el);
          idx++;
          continue;
        }
        // Probe whether at least the following block (or first 2 rows/items of a splittable table/list) fits.
        let fitsWithNext = true;
        if (isSplittableTable(next)) {
          const table = next.matches('table') ? next : next.querySelector('table');
          const probe = doc.createElement('div');
          const minH = (table.tHead ? table.tHead.getBoundingClientRect().height || 32 : 0) + 64;
          probe.style.height = `${minH}px`;
          slot.content.appendChild(probe);
          fitsWithNext = !overflows(slot);
          slot.content.removeChild(probe);
        } else if (isSplittableList(next)) {
          const probe = doc.createElement('div');
          probe.style.height = '56px';
          slot.content.appendChild(probe);
          fitsWithNext = !overflows(slot);
          slot.content.removeChild(probe);
        } else {
          slot.content.appendChild(next);
          fitsWithNext = !overflows(slot);
          slot.content.removeChild(next);
        }
        if (!fitsWithNext && slot.content.children.length > 1) {
          slot.content.removeChild(el);
          slot = createFlowPage(node, false);
          slot.content.appendChild(el);
        }
        idx++;
        continue;
      }

      // Splittable long tables and lists.
      if (isSplittableTable(el)) {
        slot.content.appendChild(el);
        if (overflows(slot)) {
          slot.content.removeChild(el);
          slot = splitTable(el, slot, node);
        }
        idx++;
        continue;
      }
      if (isSplittableList(el)) {
        slot.content.appendChild(el);
        if (overflows(slot)) {
          slot.content.removeChild(el);
          slot = splitList(el, slot, node);
        }
        idx++;
        continue;
      }

      // Atomic block (paragraph, figure, callout, signoff, card grid, short table/list).
      slot.content.appendChild(el);
      if (overflows(slot) && slot.content.children.length > 1) {
        slot.content.removeChild(el);
        slot = createFlowPage(node, false);
        slot.content.appendChild(el);
      }
      idx++;
    }
    node.remove();
  }

  // Drop any trailing empty flow page (never leave an empty last page).
  while (pages.length > 1) {
    const last = pages[pages.length - 1];
    if (!last.classList.contains('doc-page-flow')) break;
    const bodyEl = last.querySelector('.page-body');
    if (bodyEl && bodyEl.children.length === 0) {
      last.remove();
      pages.pop();
    } else {
      break;
    }
  }

  // Stamp page numbers and resolve table-of-contents links.
  const total = pages.length;
  const pageById = new Map();
  pages.forEach((p, i) => {
    const num = i + 1;
    p.dataset.page = String(num);
    for (const n of p.querySelectorAll('.page-num')) n.textContent = String(num);
    for (const t of p.querySelectorAll('.page-total')) t.textContent = String(total);
    for (const labeled of p.querySelectorAll('[id]')) {
      if (!pageById.has(labeled.id)) pageById.set(labeled.id, num);
    }
  });
  for (const tocRef of stage.querySelectorAll('[data-toc-target]')) {
    const num = pageById.get(tocRef.dataset.tocTarget);
    if (num !== undefined) tocRef.textContent = String(num);
  }

  body.dataset.pageCount = String(total);
  body.dataset.ready = '1';
  return { pages, pageCount: total };
}

/**
 * Constant inline bootstrap script embedded in built document HTML. Because it interpolates
 * zero per-document values, all document types and paper sizes share ONE CSP SHA-256 hash.
 */
const PAGINATE_SCRIPT = `(() => {
  const paginateDocument = ${paginateDocument.toString()};
  const waitImages = () => Promise.all(Array.from(document.images).map((img) => {
    if (img.complete) return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
    return new Promise((done) => {
      img.addEventListener('load', () => (img.decode ? img.decode().catch(() => {}).then(done) : done()), { once: true });
      img.addEventListener('error', done, { once: true });
    });
  }));
  const run = async () => {
    try {
      await document.fonts.ready;
      await waitImages();
      paginateDocument(document);
    } catch (e) {
      document.body.dataset.paginateError = String(e && e.message ? e.message : e);
      document.body.dataset.ready = '1';
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true });
  else run();
})();`;

export function paginateScript() {
  return PAGINATE_SCRIPT;
}
