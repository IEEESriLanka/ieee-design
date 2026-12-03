import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickLogo, clearSpace, fitPartners, treatmentAvailable } from '../engine/slots.js';

const light = { src: 'a.png', ground: 'light', confirmed: true };
const dark = { src: 'b.png', ground: 'dark', confirmed: true };

test('dark treatments need a dark-ground logo', () => {
  const files = [light];
  assert.equal(pickLogo(files, 'dark'), null);
  assert.deepEqual(treatmentAvailable({ ground: 'dark' }, files), { ok: false, reason: 'add a reversed logo to use this one' });
  assert.deepEqual(treatmentAvailable({ ground: 'dark' }, [light, dark]), { ok: true });
});

test('light treatments name the missing light-ground file', () => {
  const r = treatmentAvailable({ ground: 'light' }, [dark]);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'add a full-colour logo for light grounds to use this one');
  assert.deepEqual(treatmentAvailable({ ground: 'light' }, [light]), { ok: true });
});

test('pickLogo prefers a confirmed file, accepts an unconfirmed guess', () => {
  const guess = { src: 'g.png', ground: 'dark', confirmed: false };
  assert.equal(pickLogo([guess, dark], 'dark'), dark);
  assert.equal(pickLogo([guess], 'dark'), guess);
  assert.equal(pickLogo([], 'light'), null);
  assert.deepEqual(treatmentAvailable({ ground: 'dark' }, [guess]), { ok: true });
});

test('clear space is the logo height times the rule factor', () => {
  assert.equal(clearSpace(80, { unit: 'height', factor: 0.5 }), 40);
  assert.equal(clearSpace(80, { unit: 'height', factor: 1 }), 80);
  assert.throws(() => clearSpace(80, { unit: 'mm', factor: 1 }));
});

const area = (b) => b.width * b.height;
const identifier = { width: 400, height: 120 };

test('partners stay smaller than the identifier and share one area', () => {
  const partners = [
    { width: 300, height: 100 },
    { width: 100, height: 100 },
    { width: 500, height: 80 },
    { width: 60, height: 120 },
    { width: 200, height: 200 },
    { width: 150, height: 50 },
  ];
  const band = { width: 1000, height: 160, gap: 24 };
  const boxes = fitPartners(partners, band, identifier);
  assert.equal(boxes.length, 6);
  const idArea = area(identifier);
  for (const b of boxes) assert.ok(area(b) < idArea, `area ${area(b)} must be below ${idArea}`);
  for (const b of boxes) assert.ok(Math.abs(area(b) - area(boxes[0])) < 1e-6, 'equal visual weight by area');
  boxes.forEach((b, i) => {
    assert.ok(Math.abs(b.width / b.height - partners[i].width / partners[i].height) < 1e-9, 'aspect kept');
    assert.ok(b.y >= 0 && b.y + b.height <= band.height + 1e-9, 'inside band height');
  });
  const left = boxes[0].x;
  const right = boxes[5].x + boxes[5].width;
  assert.ok(left >= -1e-9 && right <= band.width + 1e-9, 'inside band width');
  assert.ok(Math.abs(left - (band.width - right)) < 1e-6, 'row is centred');
  for (let i = 1; i < boxes.length; i++) {
    assert.ok(Math.abs(boxes[i].x - (boxes[i - 1].x + boxes[i - 1].width) - band.gap) < 1e-6, 'gap respected');
  }
});

test('a single partner in a roomy band still stays under the identifier', () => {
  const [b] = fitPartners([{ width: 100, height: 100 }], { width: 2000, height: 1000, gap: 20 }, identifier);
  assert.ok(area(b) < area(identifier));
  assert.ok(Math.abs(b.x - (2000 - b.width) / 2) < 1e-6);
});

test('no partners gives no boxes, more than six is refused', () => {
  assert.deepEqual(fitPartners([], { width: 100, height: 50, gap: 4 }, identifier), []);
  const seven = Array.from({ length: 7 }, () => ({ width: 10, height: 10 }));
  assert.throws(() => fitPartners(seven, { width: 100, height: 50, gap: 4 }, identifier), RangeError);
});
