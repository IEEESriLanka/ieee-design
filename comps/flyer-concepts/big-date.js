// Big date (spec 6.2, row 3): giant date numerals are the hero; the title sits in their
// counter space. The day of the month stands as a monument, lit from above: its face runs
// from the theme's light tint through the primary and sinks into the ground at its foot,
// so the month and the title stand in the space the numerals leave. Two fine outline
// echoes of the numerals step up behind them, and the theme's second colour
// is the one bar under the month; sparkles in the third colour complete the set.
//
// On both grounds: dark (deep ground, white type) and light (white ground, deep type).
// Print safe: the face is an opaque gradient that ends exactly on the ground colour at the
// numerals' baseline, and the glow behind them one that ends exactly on the ground. White type
// stands on both, so on the dark ground any stop that fails AA with white (teal's brightest
// shades) is held to the dark glow's core (`whiteStops`), and the secondary type turns white
// where the theme's on-dark would fall under AA on it (`softInk`). The echo outlines run behind
// the month, so they too hold AA with white (teal's border shade does not; its surface shade does).
//
// The date is read from the copy (parseDate), never written into the concept.
//
// Variation axes (4 variants): the numerals centred (0, 1) or on the left edge (2, 3); the
// month stacked under the numerals (even) or inline beside them (odd).
import { contrast, esc, fitLines, fitSize, inkOn, leadTone, lineBehind, parseDate, softInk, sparkle, whiteStops } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
const MX = 72;
const TEXT_W = W - 2 * MX;
const ADV = 0.586; // Open Sans digits are tabular, 0.586 em each
const TRACK = -0.03;
const CAP = 0.714;

const col = (v) => (v === 'white' ? '#FFFFFF' : `var(--t-${v})`);
const stopsOf = (stops) => stops.map(([o, v]) => `<stop offset="${o}" style="stop-color: ${col(v)}"/>`).join('');

// The numerals' face, from their top to their baseline, and the glow behind them.
const FACE = {
  dark: [[0, 'tint10'], [0.22, 'on-dark'], [0.6, 'primary'], [0.86, 'glow-dark-2'], [1, 'deep']],
  light: [[0, 'deep'], [0.38, 'primary'], [0.74, 'tint20'], [0.9, 'tint10'], [1, 'white']],
};
const GLOW = {
  dark: [[0, 'glow-dark-0'], [0.4, 'glow-dark-3'], [0.72, 'glow-dark-2'], [1, 'deep']],
  light: [[0, 'glow-light-0'], [0.5, 'glow-light-1'], [1, 'white']],
};

/** The numerals' advance width at size `fs`. */
const numWidth = (digits, fs) => digits * ADV * fs + (digits - 1) * TRACK * fs;

export const concept = {
  id: 'big-date',
  name: 'Big date',
  idea: 'Giant date numerals are the hero; the title sits in their counter space.',
  templates: ['event'],
  ground: 'both',
  needs: ['a date it can parse'],
  variants: 4,
  css: `
.flyer { --logo-h: 72px; }
.bd-echo { fill: none; stroke-width: 2.5; }
.g-dark .bd-echo { stroke: var(--bd-echo); }
.g-light .bd-echo { stroke: var(--bd-echo); }
.bd-spark-3 { fill: var(--t-third); }
.bd-spark-2 { fill: var(--t-second); }
.g-dark .bd-spark { fill: #FFFFFF; }
.g-light .bd-spark { fill: var(--t-primary); }
.flyer > .bd-layer { position: absolute; left: 0; top: 0; width: 1080px; height: 1350px; }
.bd-num { font-family: "Open Sans", sans-serif; font-weight: 800; }

.bd-logo { position: absolute; top: 64px; }
.bd-month { position: absolute; display: flex; flex-direction: column; }
.bd-month .bd-m { font-weight: 800; letter-spacing: -.02em; line-height: 1; }
.bd-month .bd-bar { display: block; height: 12px; width: 132px; background: var(--t-second); border-radius: 6px; }
.bd-month .label { padding-left: 0; }
.bd-month .bd-t { margin-top: 26px; font-size: 24px; font-weight: 600; line-height: 1.3; }
.g-light .bd-month .bd-t { color: var(--t-deep); }
.bd-month .bd-y { font-weight: 300; line-height: 1.05; letter-spacing: -.01em; }
.g-dark .bd-month .bd-m { color: #FFFFFF; }
.g-light .bd-month .bd-m { color: var(--t-deep); }
.g-dark .bd-month .bd-y, .g-dark .bd-month .label { color: var(--bd-soft); }
.g-light .bd-month .bd-y, .g-light .bd-month .label { color: var(--t-on-light); }

.bd-copy { position: absolute; left: 72px; right: 72px; display: flex; flex-direction: column; justify-content: center; }
.bd-title { display: flex; flex-direction: column; }
.bd-title span { display: block; white-space: nowrap; }
.g-dark .bd-title { color: #FFFFFF; }
.g-dark .bd-title .bd-tone { color: var(--bd-soft); }
.g-light .bd-title { color: var(--bd-lead); }
.g-light .bd-title .bd-tone { color: var(--bd-tone); }
.bd-desc { margin-top: 26px; font-size: 27px; line-height: 1.42; max-width: 820px; text-wrap: balance; }
.g-light .bd-desc { color: var(--t-deep); }

.bd-foot { position: absolute; left: 72px; right: 72px; bottom: 72px; display: flex; align-items: center; gap: 36px; }
.bd-facts { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.bd-facts .label { padding-left: 0; }
.g-dark .bd-facts .label { color: var(--bd-soft); }
.g-light .bd-facts .label { color: var(--t-on-light); }
.bd-facts b { font-size: 26px; font-weight: 700; line-height: 1.3; }
.bd-facts span { font-size: 23px; font-weight: 600; line-height: 1.3; }
.g-light .bd-facts { color: var(--t-deep); }
.bd-qr { flex: none; background: #FFFFFF; padding: 12px; border-radius: 16px; }
.g-light .bd-qr { padding: 10px; border: 2px solid var(--t-tint20); }
.bd-qr img { width: 124px; height: 124px; image-rendering: pixelated; }
.bd-rule { flex: none; width: 2px; align-self: stretch; }
.g-dark .bd-rule { background: var(--t-border-dark); }
.g-light .bd-rule { background: var(--t-tint20); }

.bd-centre .bd-logo { left: 0; right: 0; margin: 0 auto; }
.bd-left .bd-logo { left: 72px; }
.bd-centre .bd-copy { align-items: center; text-align: center; }
.bd-centre .bd-title { align-items: center; }
.bd-centre .bd-foot { justify-content: center; }
.bd-left .bd-copy { align-items: flex-start; text-align: left; }
.bd-left .bd-title { align-items: flex-start; }
.bd-left .bd-foot { justify-content: flex-start; }
`,
  render(ctx) {
    const c = ctx.copy;
    const g = ctx.ground === 'light' ? 'light' : 'dark';
    const align = ctx.variant < 2 ? 'centre' : 'left';
    const month = ctx.variant % 2 === 0 ? 'stacked' : 'inline';
    const d = parseDate(c.date);
    const day = d.day || String(c.date ?? '').trim().split(/\s+/)[0] || '';
    const digits = Math.max(1, day.length);

    // The numerals: size, baseline and the x they start at.
    let fs;
    let colX = 0;
    let colW = 0;
    if (month === 'stacked') fs = Math.min(700, Math.floor(TEXT_W / (digits * ADV + (digits - 1) * TRACK) * 0.92));
    else {
      fs = Math.min(560, Math.floor((TEXT_W - 300) / (digits * ADV + (digits - 1) * TRACK)));
    }
    const top = 196;
    const base = Math.round(top + CAP * fs);
    const width = numWidth(digits, fs);
    const rowW = month === 'inline' ? Math.min(TEXT_W, width + 36 + Math.max(260, TEXT_W - width - 36)) : width;
    const startX = align === 'centre' ? (W - rowW) / 2 : MX - 0.03 * fs;
    if (month === 'inline') {
      colX = Math.round(startX + width + 36);
      colW = Math.round((align === 'centre' ? (W + rowW) / 2 : MX + TEXT_W) - colX);
    }
    const midX = startX + width / 2;

    // The scene: glow, echoes, numerals, sparkles. The glow is centred on the numerals.
    const ring = { cx: Math.round(midX), cy: Math.round(top + (CAP * fs) / 2), r: Math.round(Math.max(width, CAP * fs) * 0.62) };
    const echoDx = Math.round(fs * 0.03);
    const numText = (cls, dx, dy, extra) =>
      `<text class="bd-num ${cls}" x="${Math.round(startX + dx)}" y="${base + dy}" font-size="${fs}" letter-spacing="${TRACK * fs}" ${extra}>${esc(day)}</text>`;
    // Sparkles round the numerals: the big one in the third colour off their top right
    // (stacked) or in the open corner under the month (inline).
    const right = startX + width;
    // The third colour only where it stands off the ground (WIE blue on deep purple does not).
    const groundHex = g === 'dark' ? ctx.theme.deep : '#FFFFFF';
    const big = contrast(ctx.theme.third, groundHex) >= 2.5 ? 'bd-spark-3' : 'bd-spark-2';
    const sparks = month === 'stacked'
      ? [[Math.min(1028, right + 2.6 * echoDx), top - 8, 26, big], [Math.max(48, startX - 6), top + CAP * fs * 0.62, 11, 'bd-spark'], [Math.min(1034, right + 3 * echoDx), top + CAP * fs * 0.7, 8, 'bd-spark']]
      : [[colX + colW - 44, base - 40, 26, big], [startX + width * 0.52, top - 46, 9, 'bd-spark'], [colX + 18, base - 4, 11, 'bd-spark']];
    // Light ground: the title's second tone is the primary where it holds AA on the page, else the
    // deep (teal's primary is 3.3:1), the first tone steps down to match, and the echoes are a shade
    // the deep type holds AA on (teal's tint20 gives 4.29:1).
    const tone = inkOn(['#FFFFFF', ...ctx.theme.glowLight], [ctx.theme.primary, ctx.theme.deep]);
    const echo = g === 'dark'
      ? contrast(ctx.theme.borderDark, '#FFFFFF') >= 4.5 ? 'border-dark' : 'surface-dark'
      : lineBehind(ctx.theme, [ctx.theme.deep, tone], ['tint20', 'glow-light-1', 'tint10']);
    const scene = `<svg class="scene" style="--bd-echo: var(--t-${echo})" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs>
<radialGradient id="bd-glow">${stopsOf(g === 'dark' ? whiteStops(ctx.theme, GLOW.dark) : GLOW.light)}</radialGradient>
<linearGradient id="bd-face" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${base}">${stopsOf(g === 'dark' ? whiteStops(ctx.theme, FACE.dark, 0.5) : FACE.light)}</linearGradient>
</defs>
<ellipse fill="url(#bd-glow)" cx="${ring.cx}" cy="${ring.cy}" rx="${Math.round(ring.r * 1.45)}" ry="${Math.round(ring.r * 1.25)}"/>
${numText('bd-echo', 2 * echoDx, -2 * echoDx, '')}
${numText('bd-echo', echoDx, -echoDx, '')}
${numText('', 0, 0, 'fill="url(#bd-face)"')}
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(Math.round(x), Math.round(y), r)}"/>`).join('')}
</svg>`;

    // The month: stacked across the numerals' foot, or inline beside them.
    let monthHtml;
    let copyTop;
    const monthWord = d.month || '';
    if (month === 'stacked') {
      const ms = fitSize([monthWord], TEXT_W, 128, 0.64);
      const mTop = base - Math.round(ms * 0.82);
            monthHtml = `<div class="bd-month" style="left: ${MX}px; width: ${TEXT_W}px; top: ${mTop}px; align-items: ${align === 'centre' ? 'center' : 'flex-start'}; gap: 22px">
  ${monthWord ? `<p class="bd-m" style="font-size: ${ms}px">${esc(monthWord)}</p>` : ''}
  <i class="bd-bar"></i>
</div>`;
      copyTop = mTop + ms + 22 + 12 + 52;
    } else {
      const ms = fitSize([monthWord], colW, 112, 0.62);
      monthHtml = `<div class="bd-month" style="left: ${colX}px; width: ${colW}px; top: ${top - 8}px; align-items: flex-start; text-align: left; gap: 0">
  ${d.weekday ? `<p class="label" style="margin-bottom: 18px">${esc(d.weekday)}</p>` : ''}
  ${monthWord ? `<p class="bd-m" style="font-size: ${ms}px">${esc(monthWord)}</p>` : ''}
  ${d.year ? `<p class="bd-y" style="font-size: ${Math.round(ms * 0.72)}px; margin-top: 6px">${esc(d.year)}</p>` : ''}
  <i class="bd-bar" style="margin-top: 30px"></i>
  <p class="bd-t">${esc(c.time)}</p>
</div>`;
      copyTop = base + 64;
    }

    const footTop = H - 72 - 148;
    const room = footTop - 44 - copyTop - 130;
    const fit = fitLines(c.title, { width: TEXT_W, height: room, max: 112, most: 2 });
    const half = Math.ceil(fit.lines.length / 2);
    const title = fit.lines.map((l, i) => `<span class="${i >= half ? 'bd-tone' : ''}">${esc(l)}</span>`).join('');
    const qr = c.qr ? `<div class="bd-qr"><img src="${esc(c.qr)}" alt="QR code"></div>` : '';
    const when = month === 'stacked' ? [d.weekday, c.time].filter(Boolean).join('  ·  ') : 'Venue';
    const logo = `<img class="logo bd-logo" src="${esc(ctx.logo)}" alt="Unit logo">`;

    return `${scene}
<div class="bd-${align} bd-layer" style="--bd-soft: ${softInk(ctx.theme)}; --bd-tone: ${tone}; --bd-lead: var(--t-${leadTone(ctx.theme, tone)})">
${logo}
${monthHtml}
<div class="bd-copy" style="top: ${copyTop}px; height: ${footTop - 44 - copyTop}px">
  <h1 class="hero bd-title" style="font-size: ${fit.size}px">${title}</h1>
  <p class="bd-desc">${esc(c.description)}</p>
</div>
<div class="bd-foot">
  ${qr}
  <div class="bd-facts" style="text-align: left">
    <p class="label">${esc(when)}</p>
    <b>${esc(c.venue)}</b>
    <span>${esc(c.cta)}  ·  ${esc(c.link)}</span>
  </div>
</div>
</div>`;
  },
};
