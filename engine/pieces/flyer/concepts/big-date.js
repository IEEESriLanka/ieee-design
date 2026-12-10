// Big date (spec 6.2, row 3): giant date numerals are the hero; the title sits in their
// counter space. The day of the month stands as a monument, lit from above: its face runs
// from the theme's light tint through the primary and sinks into the ground at its foot,
// so the month and the title stand in the space the numerals leave. Two fine outline
// echoes of the numerals step up behind them, and the theme's second colour is the one bar
// under the month; sparkles in the third colour complete the set.
//
// On both grounds, one treatment each: big-date-dark (deep ground, white type) and
// big-date-light (white ground, deep type). The ground comes from the treatment, never from
// the variant.
//
// Print safe: the face is an opaque gradient that ends exactly on the ground colour at the
// numerals' baseline, and the glow behind them one that ends exactly on the ground. White type
// stands on both, so on the dark ground any stop that fails AA with white (teal's brightest
// shades) is held to the dark glow's core (`whiteStops`), and the secondary type turns white
// where the theme's on-dark would fall under AA on it (`softInk`). The echo outlines run behind
// the month, so they too hold AA with white (teal's border shade does not; its surface shade
// does); on the light ground they hold AA with the deep type (`lineBehind`).
//
// The date is read from the copy (parseDate), never written into the concept. The numerals
// and their echoes stand below the logo's clear space, so no part of them enters it.
//
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: the numerals as large (they are as wide as the column) but lower, under a
// stretch of open ground, the month larger, and a taller copy block that lets the title take
// three lines, over a larger QR and facts. A partner band (150 px) lifts the foot clear of it.
//
// Variation axes (4 variants): the numerals centred (0, 1) or on the left edge (2, 3); the
// month stacked under the numerals (even) or inline beside them (odd).
import { contrast, fitLines, fitSize, inkOn, leadTone, lineBehind, parseDate, r2, softInk, sparkle, whiteStops } from './parts.js';
import { bindHeadline, esc } from '../../../parts.js';
import { INK, linkSegments, toneHtml, toneSize, twoTone } from './type.js';

const W = 1080;
const MX = 72;
const TEXT_W = W - 2 * MX;
const TRACK = -0.03;
const CAP = 0.714;

// Open Sans digits are tabular, 0.586 em each; a letter (an undated "TBC") is wider.
const advance = (ch) => (/\d/.test(ch) ? 0.586 : 0.72);
/** The numerals' advance width at size `fs`. */
const numWidth = (text, fs) => {
  const chars = [...text];
  return chars.reduce((s, ch) => s + advance(ch), 0) * fs + (chars.length - 1) * TRACK * fs;
};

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

function render(cctx) {
  const { copy: c, theme, edit, fit, headline, height: H } = cctx;
  const g = cctx.ground === 'light' ? 'light' : 'dark';
  const align = cctx.variant < 2 ? 'centre' : 'left';
  const stacked = cctx.variant % 2 === 0;
  const story = H > 1350;
  const d = parseDate(c.date);
  const day = d.day || String(c.date ?? '').trim().split(/\s+/)[0] || '';

  const logoTop = story ? 120 : 64;
  const lg = cctx.logo({ height: 72, align: align === 'left' ? 'start' : 'center' });
  // The foot of the logo's clear space: nothing of the numerals rises above it.
  const zone = logoTop + lg.box.height + lg.clear;

  // The foot (the QR and the facts) and the copy's least room come first: the numerals take
  // what is left, up to the column's width, so a partner band or a kicker shrinks them rather
  // than the title.
  const footBottom = cctx.band ? cctx.band + 64 : story ? 120 : 72;
  const qrSize = story ? 172 : 124;
  const footH = qrSize + 24;
  const footTop = H - footBottom - footH;
  const descFs = story ? 31 : 27;
  const descMax = c.description ? Math.ceil(descFs * 1.42 * (story ? 4 : 3) + INK * descFs) : 0;
  const kickH = c.kicker ? 50 : 0;
  // A post's title needs a line at 100 px, a story's two at 110.
  const titleNeed = story ? Math.ceil(2 * 0.96 * 110 + 0.2 * 110) : Math.ceil(0.96 * 100 + 0.2 * 100);
  const copyGap = stacked ? 52 : 64;
  const air = story ? 96 : 0;
  // Below the numerals' baseline: the month's foot, its bar and the gap (stacked), or a little.
  const below = stacked ? (d.month ? Math.round(0.18 * (story ? 150 : 128)) : 0) + 34 : 16;
  const budget = footTop - 44 - zone - 4 - air - copyGap - below - kickH - titleNeed - (descMax ? descMax + 26 : 0);

  // The numerals: size, top, baseline and the x they start at.
  const em = day ? numWidth(day, 1) : 0;
  // The width cap comes last, so the floor never pushes a long word off the page.
  const widthCap = (stacked ? TEXT_W * 0.92 : TEXT_W - 300) / (em || 1);
  const fs = day ? Math.floor(Math.min(widthCap, Math.max(160, Math.min(stacked ? 700 : 560, budget / (CAP + 0.06))))) : 0;
  const echoDx = Math.round(fs * 0.03);
  // Round digits overshoot the cap height (about 0.02 em with the echo's stroke), so the margin allows for it.
  const top = zone + 2 * echoDx + 4 + Math.ceil(0.02 * fs + 1.25) + air;
  const base = Math.round(top + CAP * fs);
  const width = day ? numWidth(day, fs) : 0;
  const rowW = stacked ? width : Math.min(TEXT_W, width + 36 + Math.max(260, TEXT_W - width - 36));
  const startX = align === 'centre' ? (W - rowW) / 2 : MX - 0.03 * fs;
  const colX = stacked ? 0 : Math.round(startX + width + 36);
  const colW = stacked ? 0 : Math.round((align === 'centre' ? (W + rowW) / 2 : MX + TEXT_W) - colX);
  const midX = startX + width / 2;

  // Light ground: the title's second tone is the primary where it holds AA on the page, else the
  // deep (teal's primary is 3.3:1), the first tone steps down to match, and the echoes are a shade
  // the deep type holds AA on (teal's tint20 gives 4.29:1).
  const tone = inkOn(['#FFFFFF', ...theme.glowLight], [theme.primary, theme.deep]);
  const soft = softInk(theme);
  const label = g === 'dark' ? soft : inkOn(['#FFFFFF', ...theme.glowLight], [theme.onLight, theme.deep]);
  const echo = g === 'dark'
    ? contrast(theme.borderDark, '#FFFFFF') >= 4.5 ? 'border-dark' : 'surface-dark'
    : lineBehind(theme, [theme.deep, tone], ['tint20', 'glow-light-1', 'tint10']);
  const vars = `--bd-soft: ${soft}; --bd-tone: ${tone}; --bd-lead: var(--t-${leadTone(theme, tone)}); --bd-label: ${label}; --bd-echo: var(--t-${echo})`;

  // The glow behind the numerals, a full-bleed layer.
  const ring = { cx: Math.round(day ? midX : W / 2), cy: Math.round(day ? top + (CAP * fs) / 2 : zone + 300), r: Math.round(day ? Math.max(width, CAP * fs) * 0.62 : 360) };
  const glow = `<div class="deco bd-glow" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs><radialGradient id="bd-glow">${stopsOf(g === 'dark' ? whiteStops(theme, GLOW.dark) : GLOW.light)}</radialGradient></defs>
<ellipse fill="url(#bd-glow)" cx="${ring.cx}" cy="${ring.cy}" rx="${Math.round(ring.r * 1.45)}" ry="${Math.round(ring.r * 1.25)}"/>
</svg></div>`;

  // The month: stacked across the numerals' foot, or a column beside them with the weekday,
  // the year, the bar and the time.
  const heroTop = top - 2 * echoDx - 4 - Math.ceil(0.02 * fs + 1.25);
  const monthWord = d.month || '';
  let monthHtml = '';
  let heroBottom;
  let colBottom = 0;
  if (stacked) {
    const ms = fitSize([monthWord || 'M'], TEXT_W, story ? 150 : 128, 0.64);
    const mTop = day ? base - Math.round(ms * 0.82) : heroTop;
    monthHtml = `<div class="bd-month bd-stacked" style="left: 0; width: ${TEXT_W}px; top: ${mTop - heroTop}px; align-items: ${align === 'centre' ? 'center' : 'flex-start'}">
  ${monthWord ? `<p class="bd-m" style="font-size: ${ms}px"${edit('date')}>${esc(monthWord)}</p>` : ''}
  <i class="bd-bar"></i>
</div>`;
    heroBottom = (monthWord ? mTop + ms + 22 : day ? base + 22 : heroTop) + 12;
  } else {
    const ms = fitSize([monthWord || 'M'], colW, story ? 120 : 112, 0.66);
    const ys = Math.round(ms * 0.72);
    const timeMax = Math.ceil((story ? 28 : 24) * 1.3 * 2 + INK * (story ? 28 : 24));
    monthHtml = `<div class="bd-month bd-inline" style="left: ${colX - MX}px; width: ${colW}px; top: ${top - 8 - heroTop}px">
  ${d.weekday ? `<p class="label bd-wd"${edit('date')}>${esc(d.weekday)}</p>` : ''}
  ${monthWord ? `<p class="bd-m" style="font-size: ${ms}px"${edit('date')}>${esc(monthWord)}</p>` : ''}
  ${d.year ? `<p class="bd-y" style="font-size: ${ys}px"${edit('date')}>${esc(d.year)}</p>` : ''}
  <i class="bd-bar"></i>
  ${c.time ? fit(timeMax, 'bd-t', esc(c.time), 'p', undefined, 'time') : ''}
</div>`;
    const column = (d.weekday ? 43 : 0) + (monthWord ? ms : 0) + (d.year ? ys * 1.05 + 6 : 0) + 42 + (c.time ? timeMax + 26 : 0);
    colBottom = top - 8 + column;
    heroBottom = Math.max(day ? base + 16 : heroTop, colBottom + 52);
  }

  // The numerals, their echoes and the sparkles, drawn in the hero's own art layer in flyer
  // coordinates, so they move with the month if the page script ever zooms the copy.
  // The day is set once, in the art's <defs>, and drawn three times through <use>: the face
  // and its two echoes. A text box spans the font's whole ascent, about 0.36 em above the
  // numerals' cap height, so a <text> drawn in place would claim the logo's clear space though
  // its ink starts below it (tests/concepts.test.mjs holds the ink below it). The source is
  // set OFF px below the page, where its box claims nothing, and each copy is moved up into
  // place. The export's clone keeps <defs> but not the styles a class gives an element it
  // never draws, so the source carries its font as attributes.
  const OFF = 4000;
  const numText = `<text id="bd-day" class="bd-num" x="${r2(startX)}" y="${base + OFF}" font-size="${fs}" font-family="Open Sans, sans-serif" font-weight="800" letter-spacing="${r2(TRACK * fs)}">${esc(day)}</text>`;
  const copyAt = (k, attrs) => `<use href="#bd-day"${attrs} transform="translate(${k * echoDx} ${-k * echoDx - OFF})"/>`;
  const right = startX + width;
  // The third colour only where it stands off the ground (WIE blue on deep purple does not).
  const groundHex = g === 'dark' ? theme.deep : '#FFFFFF';
  const big = contrast(theme.third, groundHex) >= 2.5 ? 'bd-spark-3' : 'bd-spark-2';
  const sparks = !day ? [] : stacked
    ? [[Math.min(1028, right + 2.6 * echoDx), top - 8, 26, big], [Math.max(48, startX - 6), top + CAP * fs * 0.62, 11, 'bd-spark'], [Math.min(1034, right + 3 * echoDx), top + CAP * fs * 0.7, 8, 'bd-spark']]
    // Inline: in the open corner under the month column, below its last line.
    : [[colX + colW - 44, Math.max(base - 40, colBottom + 20), 26, big], [startX + width * 0.52, top - 20, 9, 'bd-spark'], [colX + 18, Math.max(base - 4, colBottom + 14), 11, 'bd-spark']];
  const heroH = heroBottom - heroTop;
  const numerals = day
    ? `<defs>${numText}<linearGradient id="bd-face" gradientUnits="userSpaceOnUse" x1="0" y1="${top + OFF}" x2="0" y2="${base + OFF}">${stopsOf(g === 'dark' ? whiteStops(theme, FACE.dark, 0.5) : FACE.light)}</linearGradient></defs>
${copyAt(2, ' class="bd-echo"')}
${copyAt(1, ' class="bd-echo"')}
${copyAt(0, ` fill="url(#bd-face)"${edit('date')}`)}`
    : '';
  const art = `<div class="deco bd-art" aria-hidden="true"><svg viewBox="0 ${heroTop} ${W} ${heroH}" width="${W}" height="${heroH}">
${numerals}
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(Math.round(x), Math.round(y), r)}"/>`).join('')}
</svg></div>`;
  const hero = `<section class="bd-hero bd-${align}" style="margin-top: ${heroTop - logoTop - lg.box.height}px; height: ${heroH}px; ${vars}">
${art}
${monthHtml}
</section>`;

  // The copy: a kicker the brief sets, the title, the description; it fills the room between
  // the hero and the foot, centred in it. The title is two-tone, a tone a line, unless it is
  // set much larger on one line in one tone, as the comp set a short title in a post.
  const copyTop = heroBottom + copyGap;
  const kicker = c.kicker ? `<p class="label bd-kicker"${edit('kicker')}>${esc(c.kicker)}</p>` : '';
  const titleMax = Math.max(60, footTop - 44 - copyTop - (descMax ? descMax + 26 : 0) - kickH);
  const max = story ? 132 : 112;
  const tl = twoTone(c, { first: 'bd-l1', second: 'bd-tone' });
  const twoSize = toneSize(tl.lines, { width: TEXT_W, height: titleMax, max, most: story ? 3 : 2 });
  const whole = [c.title, c.accent].filter(Boolean).join(' ');
  const oneSize = Math.min(max, fitLines(bindHeadline(whole).replace(/\u00a0/g, '_'), { width: TEXT_W, height: titleMax, max, most: 1, lh: 0.96 }).size);
  const oneLine = oneSize > twoSize * 1.15;
  const size = oneLine ? oneSize : twoSize;
  const titleHtml = !oneLine
    ? toneHtml(tl, edit, headline)
    : c.accent
      ? `<span class="bd-l1"${edit('title')}>${headline(c.title ?? '')}</span> <span class="bd-l1"${edit('accent')}>${headline(c.accent)}</span>`
      : headline(c.title ?? '');
  const title = fit(titleMax + INK * size, 'hero bd-title', titleHtml, 'h1', undefined, c.accent ? undefined : 'title');
  const desc = c.description ? fit(descMax, 'bd-desc', esc(c.description), 'p', undefined, 'description') : '';
  const copy = `<section class="bd-copy bd-${align}" style="margin-top: ${stacked ? 52 : 64}px; margin-bottom: 44px; ${vars}; --bd-title: ${size}px">
  ${kicker}${title}${desc}
</section>`;

  // The foot: the QR, then the when (stacked: the weekday and the time), the venue and how to
  // register.
  const qr = c.qr ? `<div class="bd-qr"${edit('qr')}><img src="${esc(c.qr.src)}" alt=""></div>` : '';
  const when = stacked ? [d.weekday && `<span${edit('date')}>${esc(d.weekday)}</span>`, c.time && `<span${edit('time')}>${esc(c.time)}</span>`].filter(Boolean).join('  ·  ') : '';
  const act = [c.cta && `<span${edit('cta')}>${esc(c.cta)}</span>`, c.link && `<span${edit('link')}>${linkSegments(c.link, 'bd-seg')}</span>`].filter(Boolean).join('  ·  ');
  const facts = [
    when && `<p class="label bd-when">${when}</p>`,
    c.venue && `<p class="bd-venue"${edit('venue')}>${esc(c.venue)}</p>`,
    act && `<p class="bd-act">${act}</p>`,
  ].filter(Boolean).join('\n    ');
  const foot = qr || facts
    ? `<section class="bd-foot bd-${align}" style="min-height: ${footH}px; margin-bottom: ${footBottom - 56}px; ${vars}">
  ${qr}${facts ? `<div class="bd-facts">\n    ${facts}\n  </div>` : ''}
</section>`
    : '';

  return `${glow}
<header class="top${align === 'left' ? ' start' : ''}" style="padding-top: ${logoTop}px">${lg.html}</header>
${hero}
${copy}
${foot}
${cctx.partners(lg.box)}`;
}

export const concept = {
  id: 'big-date',
  name: 'Big date',
  idea: 'Giant date numerals are the hero; the title sits in their counter space.',
  templates: ['event'],
  grounds: ['dark', 'light'],
  needs: {},
  variants: 4,
  css: `
.flyer > .deco.bd-glow { width: var(--w); height: var(--h); }
.bd-hero { flex: none; width: 100%; }
.bd-hero > .deco { position: absolute; left: -72px; top: 0; }
.bd-hero > .deco svg { overflow: visible; }
.bd-num { font-family: "Open Sans", sans-serif; font-weight: 800; }
.bd-echo { fill: none; stroke: var(--bd-echo); stroke-width: 2.5; }
.bd-spark-3 { fill: var(--t-third); }
.bd-spark-2 { fill: var(--t-second); }
.g-dark .bd-spark { fill: #FFFFFF; }
.g-light .bd-spark { fill: var(--t-primary); }

.bd-month { position: absolute; display: flex; flex-direction: column; }
.bd-stacked { gap: 22px; }
.bd-inline { align-items: flex-start; text-align: left; }
.bd-m { font-weight: 800; letter-spacing: -.02em; line-height: 1; }
.bd-bar { display: block; flex: none; width: 132px; height: 12px; background: var(--t-second); border-radius: 6px; }
.bd-inline .bd-bar { margin-top: 30px; }
.bd-wd { margin-bottom: 18px; padding-left: 0; color: var(--bd-label); }
.bd-y { margin-top: 6px; font-weight: 300; line-height: 1.05; letter-spacing: -.01em; color: var(--bd-label); }
.bd-t { margin-top: 26px; font-size: 24px; font-weight: 600; line-height: 1.3; max-width: 100%; text-wrap: balance; }
.g-dark .bd-m { color: #FFFFFF; }
.g-light .bd-m, .g-light .bd-t { color: var(--t-deep); }
.g-dark .bd-y { color: var(--bd-soft); }

.bd-copy { flex: 1 1 auto; width: 100%; display: flex; flex-direction: column; justify-content: center; }
.bd-kicker { margin-bottom: 24px; color: var(--bd-label); }
.bd-title { font-size: var(--bd-title); max-width: 100%; }
.g-dark .bd-title { color: #FFFFFF; }
.g-dark .bd-title .bd-tone { color: var(--bd-soft); }
.g-light .bd-title { color: var(--bd-lead); }
.g-light .bd-title .bd-tone { color: var(--bd-tone); }
.bd-desc { margin-top: 26px; max-width: 820px; font-size: 27px; line-height: 1.42; text-wrap: balance; }
.g-light .bd-desc { color: var(--t-deep); }

.bd-foot { flex: none; width: 100%; display: flex; align-items: center; gap: 36px; }
.bd-facts { display: flex; flex-direction: column; gap: 10px; min-width: 0; text-align: left; }
.bd-when { padding-left: 0; color: var(--bd-label); }
.bd-venue { font-size: 26px; font-weight: 700; line-height: 1.3; text-wrap: balance; }
.bd-act { font-size: 23px; font-weight: 600; line-height: 1.3; }
.bd-seg { white-space: nowrap; }
.g-light .bd-facts { color: var(--t-deep); }
.bd-qr { flex: none; background: #FFFFFF; padding: 12px; border-radius: 16px; }
.g-light .bd-qr { padding: 10px; border: 2px solid var(--t-tint20); }
.bd-qr img { width: 124px; height: 124px; image-rendering: pixelated; }

.bd-copy.bd-centre { align-items: center; text-align: center; }
.bd-copy.bd-left { align-items: flex-start; text-align: left; }
.bd-foot.bd-centre { justify-content: center; }
.bd-foot.bd-left { justify-content: flex-start; }

.s-story .bd-kicker { font-size: 22px; }
.s-story .bd-t { font-size: 28px; }
.s-story .bd-desc { max-width: 880px; font-size: 31px; }
.s-story .bd-facts { gap: 12px; }
.s-story .bd-when { font-size: 22px; }
.s-story .bd-venue { font-size: 30px; }
.s-story .bd-act { font-size: 27px; }
.s-story .bd-qr { padding: 14px; border-radius: 18px; }
.s-story .bd-qr img { width: 172px; height: 172px; }
`,
  render,
};
