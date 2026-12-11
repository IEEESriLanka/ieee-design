// Gallery wall (spec 6.2, row 12): the YP Hall of Fame piece, in a light gallery. The
// recipient's portrait hangs in a deep moulded frame with a white matte, on a wire from a
// nail, on a tinted wall washed by a picture light, with confetti in the theme's colours
// round it. A nameplate, crowned by a rule in the theme's second colour (the one accent),
// names the recipient: a plaque under the frame, or a museum label beside it. Under the
// dado rail, on the white lower wall, the award name is the hero; the recipient is second.
//
// Print safe: the picture light is an opaque radial gradient that ends exactly on the wall
// colour; the frame and the plate float on solid tint blocks, never a shadow; the photo is
// cropped by overflow, not a mask.
//
// Variation axes (4 variants): the frame is portrait (even) or landscape (odd); the plate
// hangs under the frame, on the centre axis (0, 1), or beside it, on the left edge axis
// (2, 3).
import { alsoLine, backdropCore, esc, featuredAward, fitLines, initials, inkOn, leadTone, r2, sparkle, str } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
const MX = 72;
const TEXT_W = W - 2 * MX;
const COPY_END = 1236;

/**
 * The type colours, each held to AA on its ground: the hero's second tone on the white lower
 * wall, the labels on the wall's tint and on the white plate.
 * @param {{onLight: string, primary: string, deep: string, tint10: string}} t
 */
export function galleryInks(t) {
  return {
    tone: inkOn(['#FFFFFF'], [t.onLight, t.primary, t.deep]),
    label: inkOn(['#FFFFFF', t.tint10], [t.onLight, t.primary, t.deep]),
  };
}

/**
 * The frame, the plate and the rail for a variant. The plate's name is one line under the
 * frame, up to two beside it, sized to fit; the plate's height follows from it (with a line
 * for the awarding body and the year when `byLine`), and under the frame the rail sits
 * below the plate. With no name there is no plate.
 * @param {boolean} landscape
 * @param {boolean} beside
 * @param {string} [name] the name on the plate
 * @param {boolean} [byLine]
 */
export function galleryLayout(landscape, beside, name = '', byLine = false) {
  const top = 290;
  const frame = landscape
    ? { w: beside ? 560 : 600, h: beside ? 400 : 420 }
    : { w: beside ? 390 : 360, h: beside ? 488 : 450 };
  frame.x = beside ? MX : (W - frame.w) / 2;
  frame.y = top;
  const w = beside ? W - MX - (frame.x + frame.w + 58) : 500;
  const inner = w - 64;
  const most = beside ? 2 : 1;
  const size = name ? Math.max(22, Math.min(beside ? 36 : 34, Math.floor((inner * most) / (name.length * 0.58)))) : 0;
  const lines = name ? Math.max(1, Math.ceil((name.length * 0.58 * size) / inner)) : 0;
  const h = name ? Math.ceil((beside ? 60 : 52) + 4 + 20 + 6 + lines * size * 1.12 + (beside && byLine ? 39 : 0)) : 0;
  const plate = beside
    ? { x: frame.x + frame.w + 58, w, h, size, top: frame.y + frame.h - h, bottom: frame.y + frame.h }
    : { x: (W - w) / 2, w, h, size, top: frame.y + frame.h + 40, bottom: frame.y + frame.h + 40 + h };
  const rail = beside || !name ? frame.y + frame.h + 66 : plate.bottom + 44;
  return { frame, plate, rail };
}

/** A small seeded generator, so the confetti lands in the same places on every render. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    // The Numerical Recipes LCG constants.
    s = (Math.imul(s, 0x19660d) + 0x3c6ef35f) >>> 0;
    return s / 2 ** 32;
  };
}

/** Confetti on the wall, kept clear of the frame, the plate, the logo and the words. */
function confetti(seed, keepOut, wallBottom, colours) {
  const rand = rng(seed);
  const pieces = [];
  const hit = (x, y, pad) => keepOut.some((b) => x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad);
  for (let i = 0; i < 160 && pieces.length < 34; i += 1) {
    const x = 40 + rand() * (W - 80);
    const y = 40 + rand() * (wallBottom - 70);
    if (hit(x, y, 26) || pieces.some((p) => Math.hypot(p.x - x, p.y - y) < 62)) continue;
    const colour = colours[pieces.length % colours.length];
    const kind = rand();
    const angle = Math.round(rand() * 180 - 90);
    if (kind < 0.3) pieces.push({ x, y, svg: `<circle class="gw-c-${colour}" cx="${r2(x)}" cy="${r2(y)}" r="${kind < 0.15 ? 6 : 8}"/>` });
    else pieces.push({ x, y, svg: `<rect class="gw-c-${colour}" x="${r2(x - 6)}" y="${r2(y - 14)}" width="12" height="28" rx="3" transform="rotate(${angle} ${r2(x)} ${r2(y)})"/>` });
  }
  return pieces.map((p) => p.svg).join('');
}

/** The frame: lift block, moulding, matte and liner, hung on a wire from a nail. */
function frameArt(f) {
  const nail = { x: f.x + f.w / 2, y: f.y - 58 };
  const m = 26;
  return `<rect class="gw-lift" x="${f.x + 18}" y="${f.y + 18}" width="${f.w}" height="${f.h}" rx="6"/>
<path class="gw-wire" d="M${r2(f.x + f.w * 0.2)} ${f.y + 6}L${nail.x} ${nail.y}L${r2(f.x + f.w * 0.8)} ${f.y + 6}"/>
<circle class="gw-nail" cx="${nail.x}" cy="${nail.y}" r="11"/>
<rect fill="url(#gw-moulding)" x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" rx="6"/>
<rect class="gw-bevel" x="${f.x + 7}" y="${f.y + 7}" width="${f.w - 14}" height="${f.h - 14}" rx="3"/>
<rect class="gw-matte" x="${f.x + m}" y="${f.y + m}" width="${f.w - 2 * m}" height="${f.h - 2 * m}"/>
<rect class="gw-liner" x="${f.x + m + 22}" y="${f.y + m + 22}" width="${f.w - 2 * m - 44}" height="${f.h - 2 * m - 44}"/>`;
}

/** The photo in the frame's window: the backdrop, the picture cropped on its upper centre. */
function photoHtml(f, src, name, tall) {
  const inset = 26 + 24;
  const box = `left: ${f.x + inset}px; top: ${f.y + inset}px; width: ${f.w - 2 * inset}px; height: ${f.h - 2 * inset}px`;
  const mono = initials(name);
  const inner = src
    ? `<img src="${esc(src)}" alt="${esc(name || 'Portrait')}">`
    : mono ? `<b class="gw-mono" style="font-size: ${Math.round((f.h - 2 * inset) * 0.34)}px">${esc(mono)}</b>` : '';
  return `<div class="gw-photo${tall ? ' gw-tall' : ''}" style="${box}">${inner}</div>`;
}

/** The nameplate: the accent rule across its head, then the recipient. */
function plateHtml(p, a, beside) {
  const body = str(a.body);
  if (!a.recipient && !body) return '';
  const who = a.recipient
    ? `<span class="label">Awarded to</span><b style="font-size: ${a.size}px">${esc(a.recipient)}</b>`
    : `<span class="label">Awarded by</span><b style="font-size: ${a.size}px">${esc(body)}</b>`;
  const by = beside && a.recipient && (body || a.year) ? `<em>${esc([body, a.year].filter(Boolean).join(', '))}</em>` : '';
  const pos = beside ? `left: ${p.x}px; bottom: ${H - p.bottom}px; width: ${p.w}px` : `left: ${p.x}px; top: ${p.top}px; width: ${p.w}px`;
  return `<div class="gw-plate${beside ? ' gw-label' : ''}" style="${pos}"><i class="gw-plate-lift"></i><div class="gw-plate-face"><i class="gw-rule"></i>${who}${by}</div></div>`;
}

export const concept = {
  id: 'gallery-wall',
  name: 'Gallery wall',
  idea: 'The recipient hangs in a frame on a gallery wall, named on a plate; the award name below is the hero.',
  templates: ['award'],
  ground: 'light',
  needs: ['photo'],
  variants: 4,
  css: `
.flyer { --logo-h: 72px; }
.gw-wall { fill: var(--t-tint10); }
.gw-lower { fill: #FFFFFF; }
.gw-rail { fill: var(--t-deep); }
.gw-rail-line { stroke: var(--t-tint20); stroke-width: 2; }
.gw-lift { fill: var(--t-tint20); }
.gw-wire { fill: none; stroke: var(--t-deep); stroke-width: 3; stroke-linejoin: round; }
.gw-nail { fill: var(--t-tint20); stroke: var(--t-deep); stroke-width: 4; }
.gw-bevel { fill: none; stroke: var(--t-primary); stroke-width: 2; }
.gw-matte { fill: #FFFFFF; }
.gw-liner { fill: none; stroke: var(--t-tint20); stroke-width: 2; }
.gw-c-third { fill: var(--t-third); }
.gw-c-second { fill: var(--t-second); }
.gw-c-primary { fill: var(--t-primary); }
.gw-c-deep { fill: var(--t-deep); }
.gw-c-tint { fill: var(--t-tint20); }
.gw-spark-third { fill: var(--t-third); }
.gw-spark-p { fill: var(--t-primary); }

.flyer > .gw-layer { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
.gw-logo { position: absolute; left: ${MX}px; right: ${MX}px; top: 64px; display: flex; justify-content: center; }
.gw-start .gw-logo { justify-content: flex-start; }
.gw-kick { position: absolute; left: ${MX}px; right: ${MX}px; top: 182px; color: var(--gw-label); }
.gw-start .gw-kick { text-align: left; padding-left: 0; }

.gw-photo { position: absolute; overflow: hidden; background: radial-gradient(circle at 50% 30%, var(--gw-core) 0%, var(--t-deep) 80%); display: flex; align-items: center; justify-content: center; }
.gw-photo img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 32%; }
.gw-tall img { object-position: 50% 22%; transform: scale(1.22); transform-origin: 50% 16%; }
.gw-mono { font-weight: 800; letter-spacing: -.03em; line-height: 1; color: #FFFFFF; }

.gw-plate { position: absolute; }
.gw-plate-lift { position: absolute; left: 8px; top: 8px; width: 100%; height: 100%; border-radius: 8px; background: var(--t-tint20); }
.gw-plate-face { position: relative; overflow: hidden; border-radius: 8px; background: #FFFFFF; border: 2px solid var(--t-tint20); padding: 30px 30px 22px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px; }
.gw-label .gw-plate-face { align-items: flex-start; text-align: left; padding: 34px 30px 26px; }
.gw-rule { position: absolute; left: 0; right: 0; top: 0; height: 10px; background: var(--t-second); }
.gw-plate-face .label { font-size: 15px; color: var(--gw-label); }
.gw-label .gw-plate-face .label { padding-left: 0; }
.gw-plate-face b { font-weight: 800; letter-spacing: -.015em; line-height: 1.12; color: var(--t-deep); text-wrap: balance; }
.gw-plate-face em { margin-top: 8px; font-style: normal; font-size: 19px; font-weight: 600; line-height: 1.3; color: var(--t-deep); text-wrap: balance; }

.gw-copy { position: absolute; left: ${MX}px; right: ${MX}px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.gw-start .gw-copy { align-items: flex-start; text-align: left; }
.gw-hero { display: flex; flex-direction: column; align-items: inherit; color: var(--gw-lead); line-height: 1.04; }
.gw-hero span { display: block; white-space: nowrap; }
.gw-hero .gw-tone { color: var(--gw-tone); }
.gw-title { margin-top: 18px; color: var(--gw-label); }
.gw-start .gw-title { padding-left: 0; }
.gw-also { margin-top: 12px; max-width: 900px; font-size: 22px; line-height: 1.36; color: var(--t-deep); text-wrap: balance; }
.gw-also b { font-weight: 700; color: var(--gw-label); margin-right: 6px; }
.gw-foot { position: absolute; left: ${MX}px; right: ${MX}px; bottom: 64px; display: flex; align-items: center; justify-content: center; gap: 18px; font-size: 16px; color: var(--t-deep); }
.gw-start .gw-foot { justify-content: flex-start; padding-left: 0; }
.gw-foot i { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--gw-label); }
`,
  render(ctx) {
    const c = ctx.copy;
    const t = ctx.theme;
    const landscape = ctx.variant % 2 === 1;
    const beside = ctx.variant >= 2;
    const ink = galleryInks(t);
    const a = featuredAward(c);
    const plateName = a.recipient || str(c.awardingBody);
    const byLine = Boolean(a.recipient && (str(c.awardingBody) || a.year));
    const { frame, plate, rail } = galleryLayout(landscape, beside, plateName, byLine);
    const plateBox = { x: plate.x, y: plate.top, w: plate.w + 8, h: plate.h + 8 };

    const third = t.third.toUpperCase() !== t.second.toUpperCase();
    const colours = [third ? 'third' : 'deep', 'primary', 'second', 'tint', third ? 'third' : 'primary', 'deep'];
    const logoBox = beside ? { x: MX - 36, y: 28, w: 460, h: 220 } : { x: 290, y: 28, w: 500, h: 220 };
    const keepOut = [logoBox, { x: frame.x - 10, y: frame.y - 80, w: frame.w + 40, h: frame.h + 110 }, { x: plateBox.x, y: plateBox.y, w: plateBox.w, h: plateBox.h }];
    const sparks = beside
      ? [[W - 110, 228, 26, third ? 'gw-spark-third' : 'gw-spark-p'], [frame.x + frame.w + 46, frame.y + 30, 11, 'gw-spark-p']]
      : [[frame.x + frame.w + 92, frame.y + 70, 26, third ? 'gw-spark-third' : 'gw-spark-p'], [frame.x - 70, frame.y + frame.h - 90, 11, 'gw-spark-p']];
    const lightX = frame.x + frame.w / 2;
    const scene = `<svg class="scene" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs>
<radialGradient id="gw-light" cx="0.5" cy="0.5" r="0.5"><stop offset="0" style="stop-color: #FFFFFF"/><stop offset="0.3" style="stop-color: #FFFFFF"/><stop offset="1" style="stop-color: var(--t-tint10)"/></radialGradient>
<linearGradient id="gw-moulding" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color: var(--t-primary)"/><stop offset="0.55" style="stop-color: var(--t-deep)"/><stop offset="1" style="stop-color: var(--t-deep)"/></linearGradient>
</defs>
<rect class="gw-wall" x="0" y="0" width="${W}" height="${rail}"/>
<ellipse fill="url(#gw-light)" cx="${lightX}" cy="${frame.y + frame.h * 0.3}" rx="${frame.w / 2 + 300}" ry="${frame.h / 2 + 250}"/>
${confetti(7 + ctx.variant * 31, keepOut, rail, colours)}
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(r2(x), r2(y), r)}"/>`).join('')}
${frameArt(frame)}
<rect class="gw-lower" x="0" y="${rail}" width="${W}" height="${H - rail}"/>
<rect class="gw-rail" x="0" y="${rail}" width="${W}" height="6"/>
<line class="gw-rail-line" x1="0" y1="${rail + 17}" x2="${W}" y2="${rail + 17}"/>
</svg>`;

    // The hero: the award name, two-tone, in the room under the rail.
    const copyTop = rail + 46;
    const alsoText = alsoLine(a.others);
    const alsoLines = alsoText ? Math.min(2, Math.ceil(((alsoText.length + 14) * 22 * 0.55) / 900)) : 0;
    const rest = (a.label ? 18 + 25 : 0) + (alsoLines ? 12 + alsoLines * 30 : 0);
    // On the left edge axis, two full lines fill the measure better than three short ones,
    // unless two would make the hero small.
    const box = { width: TEXT_W, height: Math.min(330, COPY_END - copyTop - rest), max: 104, most: 3, lh: 1.04 };
    const two = a.award ? fitLines(a.award, { ...box, most: 2 }) : null;
    const fit = !a.award ? null : beside && two.size >= 72 ? two : fitLines(a.award, box);
    const tone = fit && fit.lines.length > 1 ? fit.lines.length - 1 : 1;
    const hero = fit ? fit.lines.map((l, i) => `<span${i >= tone ? ' class="gw-tone"' : ''}>${esc(l)}</span>`).join('') : '';
    const kicker = str(c.kicker);
    const foot = [str(c.unit), str(c.web)].filter(Boolean);
    const vars = `--gw-tone: ${ink.tone}; --gw-lead: var(--t-${leadTone(t, ink.tone)}); --gw-label: ${ink.label}; --gw-core: var(--t-${backdropCore(t)})`;
    return `${scene}
<div class="gw-layer${beside ? ' gw-start' : ''}" style="${vars}">
<div class="gw-logo"><img class="logo" src="${esc(ctx.logo)}" alt="Unit logo"></div>
${kicker ? `<p class="label gw-kick">${esc(kicker)}</p>` : ''}
${photoHtml(frame, a.photo, a.recipient, !landscape)}
${plateHtml(plate, { ...a, body: str(c.awardingBody), size: plate.size }, beside)}
<div class="gw-copy" style="top: ${copyTop}px; height: ${COPY_END - copyTop}px">
  ${fit ? `<h1 class="hero gw-hero" style="font-size: ${fit.size}px">${hero}</h1>` : ''}
  ${a.label ? `<p class="label gw-title">${esc(a.label)}</p>` : ''}
  ${alsoLines ? `<p class="gw-also"><b>Also honoured</b> ${esc(alsoText)}</p>` : ''}
</div>
${foot.length ? `<p class="label gw-foot">${foot.map(esc).join('<i></i>')}</p>` : ''}
</div>`;
  },
};
