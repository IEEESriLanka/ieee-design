// WCAG AA for the page around the pieces (the studio and the site): every visible text
// against its ground. A gradient ground is judged against each of its stops.

/**
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<string[]>} one line per failing text and ground pair
 */
export async function contrastFailures(page) {
  return page.evaluate(() => {
    const parse = (c) => {
      const m = /rgba?\(([^)]+)\)/.exec(c);
      if (!m) return null;
      const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      return { r, g, b, a };
    };
    const lum = ({ r, g, b }) => [r, g, b].map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (x, y) => {
      const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p);
      return (a + 0.05) / (b + 0.05);
    };
    /** The grounds behind an element: its first opaque background, or every stop of a gradient. */
    const grounds = (el) => {
      for (let n = el; n; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.backgroundImage.includes('gradient')) return [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map((m) => parse(m[0]));
        const bg = parse(cs.backgroundColor);
        if (bg && bg.a > 0) return [bg];
      }
      return [parse(getComputedStyle(document.body).backgroundColor)];
    };
    const out = [];
    const seen = new Set();
    const check = (el, color, label) => {
      const fg = parse(color);
      const cs = getComputedStyle(el);
      const size = parseFloat(cs.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
      const need = large ? 3 : 4.5;
      if (fg.a < 1) out.push(`${label}: see-through text colour ${color}`);
      for (const bg of grounds(el)) {
        const r = ratio(fg, bg);
        const key = `${label}|${color}|${JSON.stringify(bg)}`;
        if (r < need && !seen.has(key)) {
          seen.add(key);
          out.push(`${label}: ${r.toFixed(2)} (needs ${need}) for ${color} on rgb(${bg.r}, ${bg.g}, ${bg.b})`);
        }
      }
    };
    const visible = (el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const el = t.parentElement;
      if (!t.textContent.trim() || !el || !visible(el) || el.closest('[aria-hidden="true"], script, style, iframe, :disabled, .skip-link')) continue;
      const label = `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${t.textContent.trim().slice(0, 24)}"`;
      check(el, getComputedStyle(el).color, label);
    }
    for (const el of document.querySelectorAll('input[placeholder], textarea[placeholder]')) {
      if (visible(el)) check(el, getComputedStyle(el, '::placeholder').color, `placeholder of #${el.id}`);
    }
    return out;
  });
}
