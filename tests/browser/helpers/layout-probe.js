// Injected into a page (page.addInitScript({ path })): measures where a document's text sits,
// line by line, so a test can hold the export's clone (studio/export.js exportClone) to the
// frame it was taken from. A plain script, not a module, so it can run in any page.
//
// A line is a run of a text node's characters on one line: its text, where its first
// character starts (left, top) and where its last one ends (right). The clone may split a
// text node where a line starts, so a run never spans two text nodes either way.
(() => {
  const SVG = 'http://www.w3.org/2000/svg';

  /** @param {Document} doc */
  function lines(doc) {
    const out = [];
    const range = doc.createRange();
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const parent = n.parentElement;
      if (!/\S/.test(n.data) || parent.closest('script, style') || parent.namespaceURI === SVG) continue;
      let run = null;
      for (let i = 0; i < n.data.length; i++) {
        if (!/\S/.test(n.data[i])) { if (run) run.text += n.data[i]; continue; }
        range.setStart(n, i);
        range.setEnd(n, i + 1);
        const r = range.getClientRects()[0];
        if (!r) continue;
        const mid = r.top + r.height / 2;
        const below = run && mid - run.mid > Math.min(r.height, run.height) / 4 && r.left < run.right - 0.5;
        if (!run || below) {
          if (run) out.push(done(run));
          run = { text: '', left: r.left, top: r.top, mid, height: r.height };
        }
        run.text += n.data[i];
        run.right = r.right;
      }
      if (run) out.push(done(run));
    }
    return out;
  }
  const done = (run) => ({ text: run.text.trim().replace(/\s+/g, ' '), left: run.left, top: run.top, right: run.right });

  /** Every way the clone's lines differ from the frame's, as sentences (empty when they match). */
  function compare(frame, clone, tolerance = 0.5) {
    const problems = [];
    const n = Math.max(frame.length, clone.length);
    for (let i = 0; i < n; i++) {
      const a = frame[i];
      const b = clone[i];
      if (!a || !b || a.text !== b.text) {
        problems.push(`line ${i + 1}: the frame has "${a?.text ?? '(nothing)'}", the clone "${b?.text ?? '(nothing)'}"`);
        break; // the lines after a missing or moved break all differ; the first one is the news
      }
      const off = Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.right - b.right));
      if (off > tolerance) {
        problems.push(`"${a.text.slice(0, 40)}" moved ${off.toFixed(2)} px (frame ${[a.left, a.top, a.right].map((v) => v.toFixed(2))}, clone ${[b.left, b.top, b.right].map((v) => v.toFixed(2))})`);
      }
    }
    return problems;
  }

  /**
   * Lays the clone inside an export SVG out in an iframe of the SVG's size, with the SVG's own
   * styles (its fonts and pseudo-element rules), and resolves with that iframe's document.
   * @param {SVGSVGElement} svg
   */
  async function renderClone(svg, extraCss = '') {
    document.getElementById('__clone')?.remove();
    const width = Number(svg.getAttribute('width'));
    const height = Number(svg.getAttribute('height'));
    const frame = document.createElement('iframe');
    frame.id = '__clone';
    frame.style.cssText = `position:absolute;left:0;top:0;border:0;width:${width}px;height:${height}px`;
    const loaded = new Promise((r) => frame.addEventListener('load', r, { once: true }));
    frame.srcdoc = '<!doctype html><html><head></head><body></body></html>';
    document.body.append(frame);
    await loaded;
    const doc = frame.contentDocument;
    doc.replaceChild(doc.importNode(svg.querySelector('foreignObject > *'), true), doc.documentElement);
    const style = doc.createElement('style');
    style.textContent = [...svg.querySelectorAll(':scope > style')].map((s) => s.textContent).join('\n') + extraCss;
    doc.documentElement.firstElementChild.append(style);
    void doc.documentElement.offsetHeight;
    await doc.fonts.ready;
    await Promise.all([...doc.images].map((img) => img.decode().catch(() => {})));
    return doc;
  }

  /**
   * The export's clone against the frame: every line of text in the same order, broken in the
   * same places, at the same place. With extraCss (a stylesheet laid over the clone, to stand
   * in for an image that measures text differently) only the breaks are compared.
   * @param {Document} frameDoc @param {SVGSVGElement} svg @param {string} [extraCss]
   * @returns {Promise<{lines: number, problems: string[]}>}
   */
  async function checkClone(frameDoc, svg, extraCss = '') {
    const before = lines(frameDoc);
    const cloneDoc = await renderClone(svg, extraCss);
    const problems = compare(before, lines(cloneDoc), extraCss ? Infinity : 0.5);
    document.getElementById('__clone')?.remove();
    return { lines: before.length, problems };
  }

  window.__layoutProbe = { lines, compare, renderClone, checkClone };
})();
