import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { buildPiece } from '../../engine/pieces/index.js';
import { getProfile } from '../../engine/profiles/index.js';
import { STYLES } from '../../engine/pieces/certificate/styles.js';
import { briefToFragment } from '../../engine/brief.js';
import { sampleCases, fullCertificate } from '../helpers/samples.mjs';
import { readPdf } from '../helpers/pdf.mjs';
import { SAFE_BOTTOM } from '../../engine/checks.js';

// The certificate, A4 landscape. Every sample (and the fullest brief a certificate takes:
// three signers with long names and roles, every field at its longest likely length) is built
// in Node, drawn in an iframe at its true size and checked in the page: no inspectPage problems,
// nothing in the logo's clear space, the frame outside it too (the Section guide: no decoration
// around the identifier), every word inside the 12 mm safe area, the copy 12 px clear of the
// floor inspectPage checks, type that reads at arm's length, the recipient's name as the
// largest type (the award name next), and up to three signatures evenly spaced, on white. Then
// the studio: a 2x PNG and a landscape A4 PDF of a 300 dpi raster, signature uploads, and the
// signers in the form. The sweep runs in Chromium (R8), the fullest brief in Firefox and WebKit too.

const MM = 96 / 25.4;
/** inspectPage's floor is SAFE_BOTTOM - 8 above the band; the certificate's copy ends 12 px above it. */
const CHECKED_FLOOR = SAFE_BOTTOM - 8;
const FIT_MARGIN = 12;
const FULLEST = 'with every field';
const cases = sampleCases('/', 'certificate');
for (const c of cases.filter((x) => !x.name.includes('no logo'))) {
  cases.push({ ...c, name: `${c.name} ${FULLEST}`, brief: fullCertificate(c.brief) });
}

async function open(page) {
  await page.goto('/tests/fixtures/flyer-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
}

/** Draws the certificate and measures it for print, in the page. */
async function inspectCertificate(page, built) {
  return page.evaluate(async ({ b, mm, checkedFloor }) => {
    const r = await window.__inspectPiece(b);
    const doc = document.getElementById('piece').contentDocument;
    const view = doc.defaultView;
    const css = (el, pseudo) => view.getComputedStyle(el, pseudo);
    const zoomOf = (el) => {
      let z = 1;
      for (let e = el; e && e.nodeType === 1; e = e.parentElement) z *= parseFloat(css(e).zoom) || 1;
      return z;
    };
    const W = doc.documentElement.clientWidth;
    const H = doc.documentElement.clientHeight;
    const safe = 12 * mm;
    let smallest = Infinity;
    let smallestBody = Infinity;
    const sizes = [];
    const outside = [];
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!n.textContent.trim() || el.closest('script, style')) continue;
      const px = parseFloat(css(el).fontSize) * zoomOf(el);
      smallest = Math.min(smallest, px);
      if (el.closest('.citation, .when, .lead')) smallestBody = Math.min(smallestBody, px);
      sizes.push({ cls: el.closest('[class]')?.className ?? '', px });
      const range = doc.createRange();
      range.selectNodeContents(n);
      for (const q of range.getClientRects()) {
        if (q.left < safe - 0.5 || q.right > W - safe + 0.5 || q.top < safe - 0.5 || q.bottom > H - safe + 0.5) {
          outside.push(n.textContent.trim().slice(0, 30));
          break;
        }
      }
    }
    for (const img of doc.querySelectorAll('img')) {
      const q = img.getBoundingClientRect();
      if (q.left < safe - 0.5 || q.right > W - safe + 0.5 || q.top < safe - 0.5 || q.bottom > H - safe + 0.5) outside.push(`img.${img.className}`);
    }
    const sizeOf = (cls) => sizes.filter((s) => s.cls.split(' ').includes(cls)).map((s) => s.px);
    const max = (list) => (list.length ? Math.max(...list) : 0);
    const name = max(sizeOf('name'));
    const award = max(sizeOf('award-name'));
    const others = max(sizes.filter((s) => !/\b(name|award-name)\b/.test(s.cls)).map((s) => s.px));

    // The frame: its innermost rule must stay outside the logo's clear zone.
    const logo = doc.querySelector('.logo');
    const clear = Number(logo.dataset.clear);
    const L = logo.getBoundingClientRect();
    const zone = { left: L.left - clear, right: L.right + clear, top: L.top - clear, bottom: L.bottom + clear };
    const frame = doc.querySelector('.frame') ?? doc.querySelector('.field');
    const f = frame.getBoundingClientRect();
    const after = css(frame, '::after');
    const inner = (side) => parseFloat(css(frame)[`border${side}Width`]) + (after.content !== 'none' ? parseFloat(after[side.toLowerCase()]) + parseFloat(after[`border${side}Width`]) : 0);
    const frameInZone = zone.top < f.top + inner('Top') - 0.5 || zone.left < f.left + inner('Left') - 0.5 || zone.right > f.right - inner('Right') + 0.5;

    // How far the copy ends above the floor inspectPage checks.
    const main = doc.querySelector('.piece');
    const band = main.querySelector(':scope > .strip');
    const floor = band.getBoundingClientRect().top - checkedFloor;
    const body = main.querySelector(':scope > .body');
    const margin = floor - Math.max(...[...body.children].map((k) => k.getBoundingClientRect().bottom));

    // The signatures: centred in the band with equal room around each, each line on white.
    const sigs = [...doc.querySelectorAll('.sig')].map((s) => s.getBoundingClientRect());
    const rowEl = doc.querySelector('.sig-row');
    const row = rowEl && (() => {
      const q = rowEl.getBoundingClientRect();
      const s = css(rowEl);
      return { left: q.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), right: q.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight) };
    })();
    const gaps = sigs.length ? [sigs[0].left - row.left, ...sigs.slice(1).map((s, i) => s.left - sigs[i].right), row.right - sigs[sigs.length - 1].right] : [];
    const groundOf = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const bg = css(e).backgroundColor;
        if (bg !== 'rgba(0, 0, 0, 0)') return bg;
      }
      return 'none';
    };
    const sigGrounds = [...doc.querySelectorAll('.sig-ink')].map(groundOf);
    const scans = [...doc.querySelectorAll('.sig-img')].map((img) => {
      const box = img.getBoundingClientRect();
      const s = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
      return { fit: css(img).objectFit, drawn: [img.naturalWidth * s, img.naturalHeight * s], natural: [img.naturalWidth, img.naturalHeight] };
    });
    // Measured layout facts (polish before review): on the Section navy band every signature
    // stands at least 16 px under the gold rule; on the master band the words end close above
    // the signatures, so no dead space opens between the date and them.
    const imgs = [...doc.querySelectorAll('.sig-img')].map((img) => img.getBoundingClientRect());
    const ruleBottom = main.matches('.s-navy') && band ? band.getBoundingClientRect().top + parseFloat(css(band).borderTopWidth) : null;
    const underRule = ruleBottom !== null && imgs.length ? Math.min(...imgs.map((q) => q.top)) - ruleBottom : null;
    const lastWords = Math.max(...[...body.children].map((k) => k.getBoundingClientRect().bottom));
    const toSignatures = main.matches('.m-band') && imgs.length ? Math.min(...imgs.map((q) => q.top)) - lastWords : null;
    return { ...r, smallest, smallestBody, outside, name, award, others, frameInZone, margin, gaps, sigGrounds, scans, underRule, toSignatures };
  }, { b: built, mm: MM, checkedFloor: CHECKED_FLOOR });
}

for (const c of cases) {
  test(`certificate: ${c.name}: every treatment fits and keeps the print rules`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium' && !c.name.endsWith(FULLEST), 'the full sweep runs in Chromium (R8); the fullest brief runs everywhere');
    test.setTimeout(90_000);
    await open(page);
    for (const t of getProfile(c.profile).treatments.certificate[c.brief.template]) {
      const built = buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets });
      const r = await inspectCertificate(page, built);
      expect(r.problems, `${t.id}: inspectPage`).toEqual([]);
      expect(r.clear, `${t.id}: logo clear space`).toEqual([]);
      expect(r.frameInZone, `${t.id}: the frame stays out of the logo's clear space`).toBe(false);
      if (r.underRule !== null) expect(r.underRule, `${t.id}: signatures under the gold rule`).toBeGreaterThanOrEqual(16);
      // 60 px of the floor's clearance and the slot's own 6 px; before the polish it was about 160.
      if (r.toSignatures !== null) expect(r.toSignatures, `${t.id}: words to signatures`).toBeLessThanOrEqual(90);
      if (r.ink !== null) expect(Math.abs(r.ink), `${t.id}: logo mark on the column`).toBeLessThanOrEqual(1.5);
      expect(r.outside, `${t.id}: inside the 12 mm safe area`).toEqual([]);
      expect(r.margin, `${t.id}: copy ends at least ${FIT_MARGIN} px above the checked floor (zoom ${r.zoom})`).toBeGreaterThanOrEqual(FIT_MARGIN - 0.5);
      // 10 pt for the smallest labels, 11 pt for body copy, on the printed page.
      expect(r.smallest, `${t.id}: smallest type`).toBeGreaterThanOrEqual(13.2);
      expect(r.smallestBody, `${t.id}: body copy`).toBeGreaterThanOrEqual(14.6);
      // The hero: the recipient's name is the largest type; on the award certificate the award name is next.
      expect(r.name, `${t.id}: the name is the largest type`).toBeGreaterThan(Math.max(r.others, r.award));
      if (c.brief.template === 'award') expect(r.award, `${t.id}: the award name is the second hero`).toBeGreaterThan(r.others);
      const n = c.brief.signatures?.length ?? 0;
      expect(r.sigGrounds, `${t.id}: every signature line sits on white`).toEqual(Array(n).fill('rgb(255, 255, 255)'));
      if (n) {
        expect(Math.max(...r.gaps) - Math.min(...r.gaps), `${t.id}: signatures evenly spaced (${r.gaps.map(Math.round)})`).toBeLessThanOrEqual(1);
      }
      for (const s of r.scans) {
        expect(s.fit, `${t.id}: a scan keeps its aspect`).toBe('contain');
        expect(Math.abs(s.drawn[0] / s.drawn[1] - s.natural[0] / s.natural[1])).toBeLessThan(0.01);
      }
    }
  });
}

for (const profile of ['ieee-sri-lanka-section', 'ieee-master']) {
  test(`certificate: ${profile} smoke case in every engine`, async ({ page }) => {
    const c = cases.find((x) => x.profile === profile && x.name === `${profile} participation`);
    await open(page);
    const r = await page.evaluate((b) => window.__inspectPiece(b), buildPiece({ brief: c.brief, profile, assets: c.assets }));
    expect(r.problems).toEqual([]);
    expect(r.clear).toEqual([]);
  });
}

test('every declaration in the certificate CSS is one Chromium accepts', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'parsed once, in Chromium');
  await open(page);
  const decls = Object.entries(STYLES).flatMap(([part, css]) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .flatMap(([, selector, body]) => body.split(';').map((d) => d.trim()).filter(Boolean)
      .map((d) => ({ part, selector: selector.trim(), prop: d.slice(0, d.indexOf(':')).trim(), value: d.slice(d.indexOf(':') + 1).trim() }))));
  expect(decls.length).toBeGreaterThan(150);
  const rejected = await page.evaluate((list) => list.filter((d) => !d.prop.startsWith('--') && !CSS.supports(d.prop, d.value)), decls);
  expect(rejected).toEqual([]);
});

// ------------------------------------------------------------------ the studio

const certificateSample = (profile, template) => JSON.parse(readFileSync(new URL(`../../samples/${profile}/certificate-${template}.json`, import.meta.url), 'utf8'));
// A chatbot brief: each signer's scan is a placeholder the studio turns into an upload button.
const chatbotCertificate = (() => {
  const b = certificateSample('ieee-sri-lanka-section', 'participation');
  return { ...b, signatures: b.signatures.map((s, i) => ({ ...s, image: i === 0 ? 'upload: chair\'s signature' : 'upload:' })) };
})();

async function openStudio(page, brief) {
  await page.goto('about:blank');
  await page.goto('/studio/' + (brief ? briefToFragment(brief) : ''));
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
}
const blobBase64 = (page, id, format) => page.evaluate(async ([t, f]) => {
  const blob = await window.__studio.download(t, f);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { type: blob.type, base64: btoa(s) };
}, [id, format]);
/** Reads a sample asset into a slot through the studio's hook, as the local renderer does. */
const setAsset = (page, slot, name) => page.evaluate(async ([s, n]) => {
  const bytes = await (await fetch(`/samples/assets/${n}`)).arrayBuffer();
  await window.__studio.setImage(s, new File([bytes], n, { type: 'image/png' }));
}, [slot, name]);
const srcdoc = (page, id) => page.locator(`iframe[data-treatment="${id}"]`).evaluate((f) => f.srcdoc);

test('a Section certificate downloads as a 2246 x 1588 PNG and a one-page landscape A4 PDF of a 300 dpi raster', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  test.setTimeout(120_000);
  await openStudio(page, chatbotCertificate);
  expect(await page.evaluate(() => window.__studio.treatments())).toEqual(['classic', 'navy']);
  const state = await page.evaluate(() => window.__studio.state());
  for (const t of state.treatments) expect([t.id, t.problems, t.reasons, t.downloadable]).toEqual([t.id, [], [], true]);

  const png = await page.evaluate(async () => {
    const blob = await window.__studio.download('classic', 'png');
    const bitmap = await createImageBitmap(blob);
    return [blob.type, bitmap.width, bitmap.height];
  });
  expect(png).toEqual(['image/png', 2246, 1588]);

  const pdf = await blobBase64(page, 'classic', 'pdf');
  expect(pdf.type).toBe('application/pdf');
  const { pages, images } = readPdf(Buffer.from(pdf.base64, 'base64'));
  expect(pages).toHaveLength(1);
  [0, 0, 841.89, 595.28].forEach((v, i) => expect(pages[0].mediaBox[i]).toBeCloseTo(v, 2));
  expect(images).toEqual([{ width: 3508, height: 2480 }]);

  await expect(page.getByText('PDF: A4, 297 x 210 mm at 300 dpi. PNG: 2246 x 1588 px.').first()).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PDF of Classic', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('ieee-sri-lanka-section-participation-classic-a4.pdf');
  await expect(page.locator('#toolbar')).toContainText('A4 landscape');
  await expect(page.locator('#previews-lead')).toContainText('on A4 landscape paper, 297 x 210 mm');
});

test('each signer gets an upload for a scanned signature, placed by signer, and a missing one is signed by hand', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  test.setTimeout(120_000);
  await openStudio(page, chatbotCertificate);
  // The placeholder's label names the button; an empty one falls back to the signer's number.
  await expect(page.getByRole('button', { name: 'Upload chair\'s signature' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upload signature 2' })).toBeVisible();
  await expect(page.getByText('Chair\'s signature: Dr. Riley Sample')).toBeVisible();
  // A certificate draws no partner band, so it asks for no partner logos.
  await expect(page.getByRole('button', { name: /partner/i })).toHaveCount(0);
  expect(await srcdoc(page, 'classic')).not.toContain('class="sig-img"');

  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Upload signature 2' }).click()]);
  await chooser.setFiles(new URL('../../samples/assets/signature-2.png', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  await page.evaluate(() => window.__studio.ready());
  // The second signer's scan, drawn over the second line only.
  const html = await srcdoc(page, 'classic');
  expect([...html.matchAll(/<div class="sig"><div class="sig-ink">(<img class="sig-img"[^>]*>)?<\/div>/g)].map((m) => Boolean(m[1]))).toEqual([false, true]);
  const info = await page.evaluate(() => window.__studio.imageInfo('signatures[1]'));
  expect([info.name, info.width, info.height, info.cutout]).toEqual(['signature-2.png', 480, 160, true]);

  await setAsset(page, 'signatures[0]', 'signature-1.png');
  expect([...(await srcdoc(page, 'navy')).matchAll(/class="sig-img"/g)]).toHaveLength(2);
  const refused = await page.evaluate(async () => {
    const bytes = await (await fetch('/samples/assets/signature-3.png')).arrayBuffer();
    return window.__studio.setImage('signatures[2]', new File([bytes], 'signature-3.png', { type: 'image/png' })).then(() => 'resolved', (e) => e.message);
  });
  expect(refused).toMatch(/no signer for "signatures\[2\]"; this brief has 2/);
  expect((await page.evaluate(() => window.__studio.state())).treatments.every((t) => t.downloadable)).toBe(true);
});

test('a blank award certificate starts from the opener; signers are added and removed in the form, and their scans follow them', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  test.setTimeout(120_000);
  await openStudio(page, null);
  await page.getByRole('combobox', { name: 'Piece' }).selectOption('certificate');
  await expect(page.getByRole('combobox', { name: 'Template' }).locator('option')).toHaveText(['Participation', 'Appreciation', 'Award']);
  await page.getByRole('combobox', { name: 'Template' }).selectOption('award');
  await page.getByRole('combobox', { name: 'Brand profile' }).selectOption('ieee-sri-lanka-section');
  await page.getByRole('button', { name: 'Start a blank brief' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect(await page.evaluate(() => window.__studio.brief())).toEqual({ v: 1, profile: 'ieee-sri-lanka-section', piece: 'certificate', template: 'award' });
  // Both required fields are refused until they are given.
  expect((await page.evaluate(() => window.__studio.state())).refusals).toEqual(['recipient: the award certificate needs "recipient"', 'award: the award certificate needs "award"']);

  await page.getByRole('textbox', { name: 'Recipient' }).fill('Jordan Example');
  await page.getByRole('textbox', { name: 'Award name' }).fill('Outstanding Volunteer of the Year');
  await page.getByText('More fields').click();
  await page.getByRole('textbox', { name: 'Signer\'s name 1' }).fill('Dr. Riley Sample');
  await page.getByRole('textbox', { name: 'Signer\'s role 1' }).fill('Section Chair');
  await page.getByRole('button', { name: 'Add a signer' }).click();
  await page.getByRole('textbox', { name: 'Signer\'s name 2' }).fill('Alex Placeholder');
  await page.getByRole('textbox', { name: 'Signer\'s role 2' }).fill('Awards Chair');
  await page.evaluate(() => window.__studio.ready());
  expect((await page.evaluate(() => window.__studio.brief())).signatures).toEqual([
    { name: 'Dr. Riley Sample', role: 'Section Chair' },
    { name: 'Alex Placeholder', role: 'Awards Chair' },
  ]);
  expect((await page.evaluate(() => window.__studio.state())).refusals).toEqual([]);
  await expect(page.getByText('Signature 2: Alex Placeholder')).toBeVisible();

  // The second signer's scan moves up with them when the first signer is removed.
  await setAsset(page, 'signatures[1]', 'signature-2.png');
  await page.getByRole('button', { name: 'Remove signer 1' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect((await page.evaluate(() => window.__studio.brief())).signatures).toEqual([{ name: 'Alex Placeholder', role: 'Awards Chair' }]);
  expect((await page.evaluate(() => window.__studio.imageInfo('signatures[0]')))?.name).toBe('signature-2.png');
  expect(await page.evaluate(() => window.__studio.imageInfo('signatures[1]'))).toBeNull();
  const html = await srcdoc(page, 'classic');
  expect(html).toContain('<span class="award-name"');
  expect([...html.matchAll(/<div class="sig">/g)]).toHaveLength(1);
  expect(html).toContain('class="sig-img"');
});

test('the last signer can be removed, and a signer cleared to nothing goes, so no empty signer is left refused', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  const { signatures: _s, ...noSigners } = certificateSample('ieee-sri-lanka-section', 'participation');
  await openStudio(page, noSigners);
  const brief = () => page.evaluate(() => window.__studio.brief());
  const refusals = async () => (await page.evaluate(() => window.__studio.state())).refusals;
  await page.getByText('More fields').click();
  // No signer yet: one empty row to fill. Its Remove is there already, as typing does not redraw.
  await expect(page.getByRole('button', { name: 'Remove signer 1' })).toHaveCount(1);

  // Typed, then cleared: the signer goes with the last character, and so does the refusal.
  const name = page.getByRole('textbox', { name: 'Signer\'s name 1' });
  await name.fill('Dr. Riley Sample');
  await page.evaluate(() => window.__studio.ready());
  expect((await brief()).signatures).toEqual([{ name: 'Dr. Riley Sample' }]);
  expect(await refusals()).toEqual(['signatures[0].role: each signature needs the signer\'s role, such as Branch Chair']);
  await name.fill('');
  await page.evaluate(() => window.__studio.ready());
  expect((await brief()).signatures).toBeUndefined();
  expect(await refusals()).toEqual([]);
  await expect(page.getByRole('textbox', { name: 'Signer\'s name 1' })).toBeFocused();

  // A half-filled only signer has a Remove button too.
  await page.getByRole('textbox', { name: 'Signer\'s name 1' }).fill('Dr. Riley Sample');
  await page.evaluate(() => window.__studio.ready());
  await page.getByRole('button', { name: 'Remove signer 1' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect((await brief()).signatures).toBeUndefined();
  expect(await refusals()).toEqual([]);
  await expect(page.getByRole('textbox', { name: 'Signer\'s name 1' })).toHaveValue('');
});

test('a scan with its own paper gets a note, and a transparent one does not', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  await openStudio(page, chatbotCertificate);
  const note = page.getByText('This scan\'s paper prints as a box unless it is pure white; a transparent PNG works best.');
  await setAsset(page, 'signatures[0]', 'signature-1.png');
  await expect(note).toHaveCount(0);
  await setAsset(page, 'signatures[1]', 'photo-1.png');
  await expect(note).toHaveCount(1);
  // A note, not a refusal: the certificate still downloads.
  expect((await page.evaluate(() => window.__studio.state())).treatments.every((t) => t.downloadable)).toBe(true);
});

test('a square unit logo under the print minimum is worth a look, and still downloads', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  const { logos: _l, ...noLogo } = certificateSample('ieee-master', 'participation');
  await openStudio(page, { ...noLogo, signatures: noLogo.signatures.map(({ image, ...s }) => s) });
  await page.evaluate(async () => {
    const bytes = await (await fetch('/tests/fixtures/logo-square.png')).arrayBuffer();
    await window.__studio.setImage('logo', new File([bytes], 'logo-square.png', { type: 'image/png' }));
  });
  await page.getByRole('button', { name: 'Confirm' }).click();
  await page.evaluate(() => window.__studio.ready());
  const state = await page.evaluate(() => window.__studio.state());
  expect(state.refusals).toEqual([]);
  expect(state.warnings).toEqual(['logo: print minimum rule, in the sheet treatment your logo prints 11.6 mm wide, under the 31.75 mm the brand asks for in print; a horizontal logo, wider than it is tall, prints larger in this slot']);
  expect(state.treatments.find((t) => t.id === 'sheet').downloadable).toBe(true);
  await expect(page.getByRole('heading', { name: 'Worth a look' })).toBeVisible();
  await expect(page.getByText('Print minimum rule')).toBeVisible();
});
