// Cover story (spec 6.2, row 4): a magazine cover: masthead, one cover photo, cover lines.
// The unit's name is set as the masthead, the event's photo is the cover, and the event is
// the cover story: its title and standfirst sit on a white cover-line block that cuts up
// into the photo, under a short rule in the theme's second colour. The date is the cover's
// round burst sticker, in the theme's third colour where it holds AA type, and the QR sits
// in the corner where a magazine carries its barcode.
//
// Print safe: flat opaque fills only; the photo is an <img>, cropped by object-fit.
//
// Variation axes (4 variants): the masthead across the top (0, 1) or up the left edge
// (2, 3); the cover photo full bleed (even) or framed with a mat and a fine rule (odd).
import { contrast, esc, fitLines, inkOn, leadTone, parseDate, r2 } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
const MX = 72;

/** The masthead word: the unit's name without its leading "IEEE". */
const mastheadOf = (unit) => String(unit ?? '').replace(/^IEEE\s+/i, '').trim().toUpperCase() || 'IEEE';

/**
 * The masthead's lines and size in a box: one line unless two set it at least 30 per cent
 * larger, since a masthead reads best as one line.
 */
function mastFit(word, width, height) {
  const box = { width, height, max: 220, lh: 0.88, em: 0.72 };
  const one = fitLines(word, { ...box, most: 1 });
  const two = fitLines(word, { ...box, most: 2 });
  return two.size > one.size * 1.3 ? two : one;
}

/** A round burst: `k` shallow points between radii r and r * 0.92. */
function burst(cx, cy, r, k = 28) {
  const pts = [];
  for (let i = 0; i < 2 * k; i += 1) {
    const a = (Math.PI * i) / k;
    const rr = i % 2 ? r * 0.92 : r;
    pts.push(`${r2(cx + rr * Math.sin(a))},${r2(cy - rr * Math.cos(a))}`);
  }
  return pts.join(' ');
}

/**
 * The sticker's fill and type: the third colour, then the primary, then the deep, whichever
 * first holds white or deep type at AA. Returns custom property names, never a new hex.
 */
function stickerColours(theme) {
  for (const fill of ['third', 'primary', 'deep']) {
    const hex = theme[fill];
    if (contrast(hex, '#FFFFFF') >= 4.5) return { fill, ink: 'white' };
    if (fill !== 'deep' && contrast(hex, theme.deep) >= 4.5) return { fill, ink: 'deep' };
  }
  return { fill: 'deep', ink: 'white' };
}

export const concept = {
  id: 'cover-story',
  name: 'Cover story',
  idea: 'A magazine cover: masthead, one cover photo, cover lines.',
  templates: ['event'],
  ground: 'light',
  needs: ['a photo'],
  variants: 4,
  css: `
.flyer { --logo-h: 64px; }
.cs-logo { position: absolute; top: 64px; }
.cs-dateline { position: absolute; top: 84px; right: 72px; color: var(--t-on-light); padding-left: 0; }
.cs-mast { position: absolute; display: flex; flex-direction: column; align-items: flex-start; text-align: left; color: var(--cs-tone); font-weight: 800; letter-spacing: -.035em; line-height: .86; white-space: nowrap; }
.cs-mast span { display: block; }
.cs-rules { position: absolute; height: 9px; border-top: 4px solid var(--t-deep); border-bottom: 1.5px solid var(--t-deep); }
.cs-photo { position: absolute; display: block; object-fit: cover; }
.cs-mat { position: absolute; background: #FFFFFF; border: 2px solid var(--t-deep); }
.cs-sticker { position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.cs-sticker svg { position: absolute; left: 0; top: 0; }
.cs-sticker p { position: relative; }
.cs-sticker .label { font-size: 17px; padding-left: var(--track-label); }
.cs-sticker .cs-d { font-size: 92px; font-weight: 800; letter-spacing: -.04em; line-height: .9; margin: 4px 0 2px; }
.cs-sticker .cs-m { font-size: 24px; font-weight: 800; letter-spacing: .12em; padding-left: .12em; text-transform: uppercase; line-height: 1.1; }
.cs-burst { stroke: none; }
.cs-burst-ring { fill: none; stroke-width: 2; stroke-dasharray: 2 7; stroke-linecap: round; }
.cs-ink-white { color: #FFFFFF; }
.cs-ink-white .cs-burst-ring { stroke: #FFFFFF; }
.cs-ink-deep { color: var(--t-deep); }
.cs-ink-deep .cs-burst-ring { stroke: var(--t-deep); }
.cs-fill-third .cs-burst { fill: var(--t-third); }
.cs-fill-primary .cs-burst { fill: var(--t-primary); }
.cs-fill-deep .cs-burst { fill: var(--t-deep); }

.cs-lines { position: absolute; background: #FFFFFF; display: flex; flex-direction: column; align-items: flex-start; text-align: left; color: var(--t-deep); }
.cs-rule { display: block; width: 120px; height: 10px; background: var(--t-second); }
.cs-title { margin-top: 30px; display: flex; flex-direction: column; }
.cs-title span { display: block; white-space: nowrap; }
.cs-title { color: var(--cs-lead); }
.cs-title .cs-tone { color: var(--cs-tone); }
.cs-stand { margin-top: 24px; font-size: 26px; line-height: 1.42; text-wrap: pretty; }

.cs-side { position: absolute; display: flex; flex-direction: column; align-items: flex-start; text-align: left; color: var(--t-deep); }
.cs-side .label { padding-left: 0; font-size: 16px; color: var(--t-on-light); }
.cs-side b { font-size: 23px; font-weight: 700; line-height: 1.3; text-wrap: balance; }
.cs-fact { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.cs-link { font-size: 20px; font-weight: 600; line-height: 1.3; }
.cs-when { margin-top: auto; padding-top: 26px; display: flex; flex-direction: column; gap: 6px; }
.cs-when .label { padding-left: 0; font-size: 16px; color: var(--t-on-light); }
.cs-when b { font-size: 24px; font-weight: 700; line-height: 1.3; }
.cs-qr { flex: none; background: #FFFFFF; border: 2px solid var(--t-deep); padding: 8px; }
.cs-qr img { width: 116px; height: 116px; image-rendering: pixelated; }
`,
  render(ctx) {
    const c = ctx.copy;
    const top = ctx.variant < 2;
    const framed = ctx.variant % 2 === 1;
    const d = parseDate(c.date);
    // The masthead and the title's second tone: the primary where it holds AA on the page and the
    // cover lines, else the deep (teal's primary is 3.33:1); the first tone steps down to match.
    const tone = inkOn(['#FFFFFF', ...ctx.theme.glowLight], [ctx.theme.primary, ctx.theme.deep]);
    const word = mastheadOf(c.unit);
    const sc = stickerColours(ctx.theme);
    const photo = c.photo ?? '';

    // Geometry for the two masthead positions.
    let mast;
    let mastHtml;
    let col;
    if (top) {
      const fit = mastFit(word, W - 2 * MX, 196);
      mast = { x: MX, y: 164 + Math.ceil(fit.size * 0.26), h: Math.round(fit.lines.length * fit.size * 0.86) };
      mastHtml = `<h2 class="cs-mast" style="--cs-tone: ${tone}; left: ${MX}px; top: ${mast.y}px; font-size: ${fit.size}px">${fit.lines.map((l) => `<span>${esc(l)}</span>`).join('')}</h2>
<i class="cs-rules" style="left: ${MX}px; right: ${MX}px; top: ${mast.y + mast.h + 22}px"></i>`;
      col = { x: MX, right: W - MX, photoTop: mast.y + mast.h + 58 };
    } else {
      // Up the left edge, reading from the foot: a rotated block 1206 long, at most 190 deep.
      const fit = mastFit(word, H - 2 * MX, 186);
      const depth = Math.round(fit.lines.length * fit.size * 0.86);
      mast = { x: 56, w: depth };
      mastHtml = `<h2 class="cs-mast" style="--cs-tone: ${tone}; left: ${56 + depth}px; top: ${H - MX}px; font-size: ${fit.size}px; transform-origin: 0 0; transform: rotate(-90deg) translateY(-${depth}px)">${fit.lines.map((l) => `<span>${esc(l)}</span>`).join('')}</h2>
<i class="cs-rules" style="left: ${56 + depth + 22}px; top: ${MX}px; width: 9px; height: ${H - 2 * MX}px; border-top: 0; border-bottom: 0; border-left: 4px solid var(--t-deep); border-right: 1.5px solid var(--t-deep)"></i>`;
      col = { x: 56 + depth + 72, right: W - MX, photoTop: 170 };
    }

    // The cover photo, full bleed or framed. A full-bleed cover has the cover-line block cut
    // up into it; a framed one keeps its frame whole and the block sits under it.
    const photoBottom = top ? (framed ? 820 : 880) : (framed ? 760 : 800);
    const ph = framed
      ? { x: col.x + 16, y: col.photoTop + 16, w: col.right - col.x - 32, h: photoBottom - col.photoTop - 32 }
      : { x: top ? 0 : col.x - 22, y: col.photoTop, w: top ? W : W - col.x + 22, h: photoBottom - col.photoTop };
    const mat = framed ? `<i class="cs-mat" style="left: ${col.x}px; top: ${col.photoTop}px; width: ${col.right - col.x}px; height: ${photoBottom - col.photoTop}px"></i>` : '';

    // The date burst: over the photo's top right corner and the masthead rules (masthead
    // on top), or on the photo's right side (masthead up the left, clear of the dateline).
    const R = 116;
    const st = top
      ? { cx: (framed ? col.right : W - MX) - R + 34, cy: col.photoTop + 30 }
      : { cx: col.right - R + 34, cy: col.photoTop + 230 };
    const sticker = `<div class="cs-sticker cs-fill-${sc.fill} cs-ink-${sc.ink}" style="left: ${st.cx - R}px; top: ${st.cy - R}px; width: ${2 * R}px; height: ${2 * R}px">
  <svg viewBox="0 0 ${2 * R} ${2 * R}" width="${2 * R}" height="${2 * R}" aria-hidden="true"><polygon class="cs-burst" points="${burst(R, R, R)}"/><circle class="cs-burst-ring" cx="${R}" cy="${R}" r="${R - 20}"/></svg>
  <p class="label">${esc(d.weekday.slice(0, 3) || 'Date')}</p>
  <p class="cs-d">${esc(d.day || c.date)}</p>
  <p class="cs-m">${esc(d.monthShort || '')}</p>
</div>`;

    // The cover-line block: the rule, the title, the standfirst and the when and where.
    const cut = framed ? -16 : 120;
    const linesBox = top
      ? { x: 0, y: photoBottom - cut, w: 704, pad: MX, bottom: H - 72 }
      : { x: col.x - 22, y: photoBottom - cut, w: framed ? col.right - col.x + 22 : 620, pad: 22, bottom: 1110 };
    const textW = linesBox.w - linesBox.pad - 40;
    const standLines = Math.ceil((c.description.length * 26 * 0.5) / textW);
    const titleRoom = linesBox.bottom - linesBox.y - 44 - 10 - 30 - 24 - standLines * 37 - (top ? 92 : 0);
    const tf = fitLines(c.title, { width: textW, height: titleRoom, max: top ? 96 : 104, most: 3 });
    const half = Math.ceil(tf.lines.length / 2);
    const title = tf.lines.map((l, i) => `<span class="${i >= half ? 'cs-tone' : ''}">${esc(l)}</span>`).join('');
    const when = top ? `<p class="cs-when"><span class="label">${esc(c.time)}</span><b>${esc(c.venue)}</b></p>` : '';
    const lines = `<div class="cs-lines" style="--cs-tone: ${tone}; --cs-lead: var(--t-${leadTone(ctx.theme, tone)}); left: ${linesBox.x}px; top: ${linesBox.y}px; width: ${linesBox.w}px;${top ? ` height: ${H - 72 - linesBox.y}px;` : ''} padding: 44px 40px 0 ${linesBox.pad}px">
  <i class="cs-rule"></i>
  <h1 class="hero cs-title" style="font-size: ${tf.size}px">${title}</h1>
  <p class="cs-stand" style="max-width: ${textW}px">${esc(c.description)}</p>
  ${when}
</div>`;

    // The barcode corner: the QR and how to register.
    const qr = c.qr ? `<div class="cs-qr"><img src="${esc(c.qr)}" alt="QR code"></div>` : '';
    const side = top
      ? `<div class="cs-side" style="left: ${linesBox.w + 36}px; right: ${MX}px; bottom: 72px; gap: 14px">
  <span class="label">Scan to register</span>
  ${qr}
  <b style="margin-top: 4px">${esc(c.cta)}</b>
  <span class="cs-link">${esc(c.link)}</span>
</div>`
      : `<div class="cs-side" style="left: ${col.x}px; right: ${MX}px; bottom: 72px; flex-direction: row; justify-content: space-between; align-items: flex-end; gap: 32px">
  <div class="cs-fact"><span class="label">${esc(c.time)}</span><b>${esc(c.venue)}</b><span class="cs-link">${esc(c.cta)}  ·  ${esc(c.link)}</span></div>
  ${qr}
</div>`;

    return `${mat}
<img class="cs-photo" style="left: ${ph.x}px; top: ${ph.y}px; width: ${ph.w}px; height: ${ph.h}px" src="${esc(photo)}" alt="">
<img class="logo cs-logo" style="left: ${col.x}px" src="${esc(ctx.logo)}" alt="Unit logo">
<p class="label cs-dateline">${esc([d.month, d.year].filter(Boolean).join(' '))}</p>
${mastHtml}
${lines}
${sticker}
${side}`;
  },
};
