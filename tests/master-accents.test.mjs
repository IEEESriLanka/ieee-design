// Verifies every IEEE Master Brand Chapter/AG palette family uses valid opaque hex colours,
// passes WCAG AA (>= 4.5:1) for all text/ground combinations, and remaps Master CSS cleanly
// while leaving default 'blue' byte-identical.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCENT_IDS,
  MASTER_ACCENTS,
  applyMasterPaletteCss,
  resolveMasterAccent,
} from '../engine/profiles/ieee-master/accents.js';

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const chan = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

function contrast(a, b) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('every IEEE Master Brand palette family meets WCAG AA contrast across light and dark grounds', () => {
  assert.deepEqual(Object.keys(MASTER_ACCENTS), ACCENT_IDS);
  for (const id of ACCENT_IDS) {
    const a = MASTER_ACCENTS[id];
    assert.ok(contrast('#FFFFFF', a.deep) >= 4.5, `${id}: white on deep (${a.deep}) >= 4.5`);
    assert.ok(contrast(a.onDark, a.deep) >= 4.5, `${id}: onDark (${a.onDark}) on deep (${a.deep}) >= 4.5`);
    assert.ok(contrast(a.onLight, '#FFFFFF') >= 4.5, `${id}: onLight (${a.onLight}) on white >= 4.5`);
    assert.ok(contrast(a.onLight, a.tint10) >= 4.5, `${id}: onLight (${a.onLight}) on tint10 (${a.tint10}) >= 4.5`);
    assert.ok(contrast('#FFFFFF', a.surfaceDark) >= 4.5, `${id}: white on surfaceDark (${a.surfaceDark}) >= 4.5`);
  }
  assert.equal(resolveMasterAccent('unknown').id, 'blue');
  assert.equal(resolveMasterAccent('purple').id, 'purple');
});

test('applyMasterPaletteCss leaves default blue byte-identical and remaps WIE purple and PES green cleanly', () => {
  const sample = '.hero { background: #002855; color: #FFFFFF; border-color: #00629B; } .glow { background: #E6EFF5; }';
  assert.equal(applyMasterPaletteCss(sample, undefined), sample);
  assert.equal(applyMasterPaletteCss(sample, 'blue'), sample);

  const wie = applyMasterPaletteCss(sample, 'purple');
  assert.ok(wie.includes('#772583') && wie.includes('#981D97') && wie.includes('#F5EBF6'));
  assert.ok(!wie.includes('#00629B') && !wie.includes('#002855'));

  const pes = applyMasterPaletteCss(sample, 'green');
  assert.ok(pes.includes('#006341') && pes.includes('#00843D') && pes.includes('#E6F3EC'));
});
