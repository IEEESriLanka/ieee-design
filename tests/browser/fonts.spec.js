import { test, expect } from '@playwright/test';

// A Sinhala or Tamil line set in the Open Sans display stack must be drawn by the shipped
// Noto face, not by whatever the system has and not as .notdef boxes. Each grapheme is
// measured three ways: in the stack, in a probe face loaded straight from the shipped Noto
// file (no unicode-range), and as a codepoint no font draws. Stack equal to probe proves
// Noto drew it; different from the tofu proves it is a real glyph. The probe stack keeps
// Open Sans first, so spaces and joiners come from the same face in both.
const SCRIPTS = [
  { lang: 'si', family: 'Noto Sans Sinhala', dir: 'noto-sans-sinhala', subset: 'sinhala', text: 'ශ්‍රී ලංකා අංශය සම්මන්ත්‍රණය' },
  { lang: 'ta', family: 'Noto Sans Tamil', dir: 'noto-sans-tamil', subset: 'tamil', text: 'இலங்கை பிரிவு மாநாடு' },
];

for (const script of SCRIPTS) {
  test(`a 72 px ${script.family.replace('Noto Sans ', '')} line in the Open Sans stack is drawn by ${script.family}`, async ({ page }) => {
    await page.goto('/tests/fixtures/fonts.html');
    const r = await page.evaluate(async ({ lang, family, dir, subset, text }) => {
      const { fontStack } = await import('/engine/fonts.js');
      const stack = fontStack('open-sans');
      const probe = new FontFace('Probe', `url(/engine/fonts/${dir}/${dir}-${subset}-700-normal.woff2)`, { weight: '700' });
      await probe.load();
      document.fonts.add(probe);
      // Open Sans still sets the spaces and joiners, as it does in the real stack.
      const withProbe = '"Open Sans", Probe';

      const line = document.getElementById('line');
      line.style.fontFamily = stack;
      line.textContent = text;
      await document.fonts.load(`700 72px ${stack}`, text);
      await document.fonts.ready;

      const cells = document.getElementById('cells');
      const width = (s, fontFamily) => {
        const el = document.createElement('span');
        el.className = 'cell';
        el.style.fontFamily = fontFamily;
        el.textContent = s;
        cells.append(el);
        const w = el.getBoundingClientRect().width;
        el.remove();
        return w;
      };
      // U+0DF5 (Sinhala block) and U+0B80 (Tamil block) are unassigned, so no font on any
      // system has a glyph for them: both are drawn as .notdef. They are compared by the
      // pixels drawn, not by width: on Linux a .notdef box and a Noto glyph can both be
      // exactly 1 em wide.
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 120;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const ink = (s) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = `700 72px ${stack}`;
        ctx.fillStyle = '#000000';
        ctx.fillText(s, 20, 90);
        const a = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let out = '';
        for (let i = 3; i < a.length; i += 4) out += a[i] > 127 ? '1' : '0';
        return out;
      };
      const tofu = ['\u0DF5', '\u0B80'].map(ink);
      const graphemes = [...new Intl.Segmenter(lang, { granularity: 'grapheme' }).segment(text)]
        .map((s) => s.segment)
        .filter((s) => s.trim());
      return {
        stack,
        loaded: [...document.fonts].filter((f) => f.family.replace(/["']/g, '') === family && f.status === 'loaded').map((f) => f.weight),
        line: { stack: width(text, stack), probe: width(text, withProbe) },
        // WebKit draws nothing for .notdef, Chromium on Linux a box: either way a real glyph
        // draws ink and differs from both probes.
        cells: graphemes.map((g) => {
          const drawn = ink(g);
          return { g, stack: width(g, stack), probe: width(g, withProbe), inked: drawn.includes('1'), notdef: tofu.some((t) => t === drawn) };
        }),
      };
    }, script);

    expect(r.stack.startsWith('"Open Sans"')).toBe(true);
    expect(r.loaded).toContain('700');
    expect(r.line.stack).toBeGreaterThan(0);
    expect(Math.abs(r.line.stack - r.line.probe)).toBeLessThan(0.5);
    expect(r.cells.length).toBeGreaterThan(8);
    for (const c of r.cells) {
      expect(c.stack, c.g).toBeGreaterThan(0);
      expect(Math.abs(c.stack - c.probe), `${c.g} drawn by ${script.family}`).toBeLessThan(0.5);
      expect(c.inked, `${c.g} draws ink`).toBe(true);
      expect(c.notdef, `${c.g} is not drawn as .notdef`).toBe(false);
    }
  });
}

test('Latin text in the stack stays in Open Sans and fetches no script fallback', async ({ page }) => {
  await page.goto('/tests/fixtures/fonts.html');
  const r = await page.evaluate(async () => {
    const { fontStack } = await import('/engine/fonts.js');
    const line = document.getElementById('line');
    line.style.fontFamily = fontStack('open-sans');
    line.textContent = 'IEEE Sri Lanka Section';
    line.getBoundingClientRect(); // lay out, so the browser starts the loads it needs
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status !== 'unloaded').map((f) => f.family.replace(/["']/g, ''));
  });
  expect(r).toContain('Open Sans');
  expect(r).not.toContain('Noto Sans Sinhala');
  expect(r).not.toContain('Noto Sans Tamil');
});
