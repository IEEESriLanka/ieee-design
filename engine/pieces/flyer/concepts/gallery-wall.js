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
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: a larger frame hung lower on a taller wall, a bigger plate, and the award name
// set larger on a deeper lower wall. A partner band (150 px) shrinks the frame (down to 64 per
// cent) so the award name keeps its room (`galleryLayout`).
//
// Variation axes (4 variants): the frame is portrait (even) or landscape (odd); the plate
// hangs under the frame, on the centre axis (0, 1), or beside it, on the left edge axis
// (2, 3).
//
// The concept needs the recipient's photo (the brief's `photo`); with none, their initials hang
// in the frame. The comp's "Awarded to" and "Also honoured" labels are gone (no concept invents
// a label): the plate holds the name, the other honours are listed as lines.
import { backdropCore, esc, inkOn, initials, leadTone, r2, rng, sparkle } from './parts.js';
import { focalPosition } from '../../../parts.js';
import { AWARD_CSS, awardBlock, awardOf } from './awards.js';
import { linesFor } from './type.js';

const W = 1080;
const MX = 72;
const TEXT_W = W - 2 * MX;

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

/** The frame's size for a variant and size: portrait or landscape, with the plate under or beside it. */
function frameBox(landscape, beside, story) {
  if (story) {
    if (landscape) return beside ? { w: 540, h: 560 } : { w: 800, h: 580 };
    return beside ? { w: 470, h: 660 } : { w: 480, h: 640 };
  }
  if (landscape) return beside ? { w: 560, h: 400 } : { w: 600, h: 420 };
  return beside ? { w: 390, h: 488 } : { w: 360, h: 450 };
}

/**
 * The frame, the plate, the rail and the room for the award name, for a variant. The plate's
 * name is one line under the frame, up to two beside it, sized to fit; the plate's height
 * follows from it (with a line for the awarding body and the year when `byLine`), and under
 * the frame the rail sits below the plate. With no name there is no plate. The frame shrinks
 * (to 64 per cent at the least) until the award name has `minCopy` px under the rail.
 * @param {{height: number, band: number, variant: number, name?: string, byLine?: string, minCopy?: number}} o
 */
export function galleryLayout({ height, band, variant, name = '', byLine = '', minCopy }) {
  const story = height > 1350;
  const landscape = variant % 2 === 1;
  const beside = variant >= 2;
  const base = frameBox(landscape, beside, story);
  const top = story ? 380 : 290;
  const copyEnd = height - (band ? band + 56 : 72);
  const want = minCopy ?? (story ? 560 : 330);
  let k = 1;
  for (; k >= 0.64; k = Math.round((k - 0.02) * 100) / 100) {
    const out = at(k);
    if (copyEnd - out.copyTop >= want) return out;
  }
  return at(0.64);

  function at(scale) {
    const frame = { w: Math.round(base.w * scale), h: Math.round(base.h * scale), y: top };
    frame.x = beside ? MX : Math.round((W - frame.w) / 2);
    const w = beside ? W - MX - (frame.x + frame.w + 58) : story ? 580 : 500;
    const inner = w - 64;
    const most = beside ? 2 : 1;
    const nameSize = name ? Math.max(22, Math.min(beside ? (story ? 44 : 36) : (story ? 42 : 34), Math.floor((inner * most) / (name.length * 0.58)))) : 0;
    const lines = name ? Math.max(1, Math.ceil((name.length * 0.58 * nameSize) / inner)) : 0;
    const byLines = beside && byLine ? linesFor(byLine, 19, inner, 0.55) : 0;
    const h = name ? Math.ceil(64 + lines * nameSize * 1.12 + (byLines ? 8 + byLines * 25 : 0)) : 0;
    const plate = beside
      ? { x: frame.x + frame.w + 58, w, h, size: nameSize, top: frame.y + frame.h - h, bottom: frame.y + frame.h }
      : { x: Math.round((W - w) / 2), w, h, size: nameSize, top: frame.y + frame.h + 40, bottom: frame.y + frame.h + 40 + h };
    const rail = beside || !name ? frame.y + frame.h + (story ? 80 : 66) : plate.bottom + (story ? 56 : 44);
    return { story, landscape, beside, k: scale, frame, plate, rail, copyTop: rail + (story ? 64 : 46), copyEnd, byLines };
  }
}

/** Confetti on the wall, kept clear of the frame, the plate, the logo and the words. */
function confetti(seed, keepOut, wallBottom, colours) {
  const rand = rng(seed);
  const pieces = [];
  const hit = (x, y, pad) => keepOut.some((b) => x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad);
  for (let i = 0; i < 200 && pieces.length < 34; i += 1) {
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

/** The photo in the frame's window: the backdrop, the picture cropped on its upper centre. Positions are in the stage (its top is the frame's top, its left the column's). */
function photoHtml(f, photo, name, tall, edit) {
  const inset = 26 + 24;
  const box = `left: ${f.x - MX + inset}px; top: ${inset}px; width: ${f.w - 2 * inset}px; height: ${f.h - 2 * inset}px`;
  const mono = initials(name);
  const inner = photo
    ? `<img src="${esc(photo.src)}" alt="${esc(name || 'Portrait')}"${edit('photo')} style="object-position: ${focalPosition(photo, tall ? '50% 22%' : '50% 32%')}">`
    : mono ? `<b class="gw-mono" style="font-size: ${Math.round((f.h - 2 * inset) * 0.34)}px">${esc(mono)}</b>` : '';
  return `<div class="gw-photo${tall ? ' gw-tall' : ''}" style="${box}">${inner}</div>`;
}

/** The nameplate: the accent rule across its head, then the recipient (and, beside the frame, the awarding body and year). */
function plateHtml(L, a, name, namePath, by, edit) {
  if (!name) return '';
  const { plate: p, frame: f, beside } = L;
  const pos = `left: ${p.x - MX}px; top: ${p.top - f.y}px; width: ${p.w}px`;
  const byHtml = beside && by.length ? `<em>${by.join(', ')}</em>` : '';
  return `<div class="gw-plate${beside ? ' gw-label' : ''}" style="${pos}"><i class="gw-plate-lift"></i><div class="gw-plate-face"><i class="gw-rule"></i><b style="font-size: ${p.size}px"${edit(namePath)}>${esc(name)}</b>${byHtml}</div></div>`;
}

export const concept = {
  id: 'gallery-wall',
  name: 'Gallery wall',
  idea: 'The recipient hangs in a frame on a gallery wall, named on a plate; the award name below is the hero.',
  templates: ['award'],
  grounds: ['light'],
  needs: { award: { needsPhoto: true } },
  variants: 4,
  css: `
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

.flyer > .deco.gw-scene { width: var(--w); height: var(--h); }
.gw-kick { flex: none; width: 100%; color: var(--gw-label); text-align: center; }
.g-light > .top.start + .gw-kick { text-align: left; padding-left: 0; }
.gw-stage { flex: none; position: relative; width: 100%; }

.gw-photo { position: absolute; overflow: hidden; background: radial-gradient(circle at 50% 30%, var(--gw-core) 0%, var(--t-deep) 80%); display: flex; align-items: center; justify-content: center; }
.gw-photo img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 32%; }
.gw-tall img { transform: scale(1.22); transform-origin: 50% 16%; }
.gw-mono { font-weight: 800; letter-spacing: -.03em; line-height: 1; color: #FFFFFF; }

.gw-plate { position: absolute; }
.gw-plate-lift { position: absolute; left: 8px; top: 8px; width: 100%; height: 100%; border-radius: 8px; background: var(--t-tint20); }
.gw-plate-face { position: relative; overflow: hidden; border-radius: 8px; background: #FFFFFF; border: 2px solid var(--t-tint20); padding: 34px 30px 24px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px; }
.gw-label .gw-plate-face { align-items: flex-start; text-align: left; }
.gw-rule { position: absolute; left: 0; right: 0; top: 0; height: 10px; background: var(--t-second); }
.gw-plate-face b { font-weight: 800; letter-spacing: -.015em; line-height: 1.12; color: var(--t-deep); text-wrap: balance; }
.gw-plate-face em { margin-top: 8px; font-style: normal; font-size: 19px; font-weight: 600; line-height: 1.3; color: var(--t-deep); text-wrap: balance; }

.gw-copy { flex: none; width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.gw-start .gw-copy { align-items: flex-start; text-align: left; }
.gw-start .aw-label { padding-left: 0; }
${AWARD_CSS}
`,
  render(cctx) {
    const { copy: c, theme: t, edit, height: H } = cctx;
    const landscape = cctx.variant % 2 === 1;
    const beside = cctx.variant >= 2;
    const story = H > 1350;
    const ink = galleryInks(t);
    const a = awardOf(c);
    const name = a.recipient || a.body;
    const namePath = a.recipient ? a.recipientPath : 'awardingBody';
    const byParts = [a.body && `<span${edit('awardingBody')}>${esc(a.body)}</span>`, a.year && `<span${a.yearSet ? edit('year') : ''}>${esc(a.year)}</span>`].filter(Boolean);
    const byText = [a.body, a.year].filter(Boolean).join(', ');
    const L = galleryLayout({ height: H, band: cctx.band, variant: cctx.variant, name, byLine: a.recipient ? byText : '' });
    const { frame, plate, rail } = L;

    const lg = cctx.logo({ height: 72, align: beside ? 'start' : 'center' });
    const logoTop = story ? 120 : 72;
    const logoBottom = logoTop + lg.box.height;
    const kickTop = logoBottom + (story ? 48 : 42);
    const kickH = story ? 30 : 26;
    const vars = `--gw-label: ${ink.label}; --gw-core: var(--t-${backdropCore(t)}); --aw-hero: var(--t-${leadTone(t, ink.tone)}); --aw-tone: ${ink.tone}; --aw-who: var(--t-deep); --aw-soft: ${ink.label}`;
    const kicker = c.kicker ? `<p class="label gw-kick" data-cut="3" data-cut-field="kicker" style="${vars}; margin-top: ${kickTop - logoBottom}px; height: ${kickH}px; line-height: ${kickH}px; font-size: ${story ? 21 : 19}px"${edit('kicker')}>${esc(c.kicker)}</p>` : '';
    const stageTop = frame.y;
    const above = c.kicker ? kickTop + kickH : logoBottom;
    const stageH = beside || !name ? frame.h : plate.bottom + 8 - frame.y;
    const plateBox = { x: plate.x, y: plate.top, w: plate.w + 8, h: plate.h + 8 };

    const third = t.third.toUpperCase() !== t.second.toUpperCase();
    const colours = [third ? 'third' : 'deep', 'primary', 'second', 'tint', third ? 'third' : 'primary', 'deep'];
    const logoBox = beside ? { x: MX - 36, y: 28, w: 460, h: logoBottom + 60 } : { x: 290, y: 28, w: 500, h: logoBottom + 60 };
    const kickBox = c.kicker ? [{ x: MX - 10, y: kickTop - 10, w: TEXT_W + 20, h: kickH + 20 }] : [];
    const keepOut = [logoBox, ...kickBox, { x: frame.x - 10, y: frame.y - 80, w: frame.w + 40, h: frame.h + 110 }, plateBox];
    const sparks = beside
      ? [[W - 110, stageTop - 62, 26, third ? 'gw-spark-third' : 'gw-spark-p'], [frame.x + frame.w + 46, frame.y + 30, 11, 'gw-spark-p']]
      : [[frame.x + frame.w + 92, frame.y + 70, 26, third ? 'gw-spark-third' : 'gw-spark-p'], [frame.x - 70, frame.y + frame.h - 90, 11, 'gw-spark-p']];
    const lightX = frame.x + frame.w / 2;
    const scene = `<div class="deco gw-scene" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<radialGradient id="gw-light" cx="0.5" cy="0.5" r="0.5"><stop offset="0" style="stop-color: #FFFFFF"/><stop offset="0.3" style="stop-color: #FFFFFF"/><stop offset="1" style="stop-color: var(--t-tint10)"/></radialGradient>
<linearGradient id="gw-moulding" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color: var(--t-primary)"/><stop offset="0.55" style="stop-color: var(--t-deep)"/><stop offset="1" style="stop-color: var(--t-deep)"/></linearGradient>
</defs>
<rect class="gw-wall" x="0" y="0" width="${W}" height="${rail}"/>
<ellipse fill="url(#gw-light)" cx="${lightX}" cy="${frame.y + frame.h * 0.3}" rx="${frame.w / 2 + 300}" ry="${frame.h / 2 + 250}"/>
${confetti(7 + cctx.variant * 31, keepOut, rail, colours)}
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(r2(x), r2(y), r)}"/>`).join('')}
${frameArt(frame)}
<rect class="gw-lower" x="0" y="${rail}" width="${W}" height="${H - rail}"/>
<rect class="gw-rail" x="0" y="${rail}" width="${W}" height="6"/>
<line class="gw-rail-line" x1="0" y1="${rail + 17}" x2="${W}" y2="${rail + 17}"/>
</svg></div>`;

    // The hero: the award name, two-tone, in the room under the rail.
    const block = awardBlock(cctx, a, { width: TEXT_W, room: L.copyEnd - L.copyTop, heroMax: story ? 132 : 104, most: 3, who: false, body: !beside });
    // The award stays the hero: the name on the plate is never more than three quarters of its size.
    if (block.hero.size) plate.size = Math.max(20, Math.min(plate.size, Math.floor(block.hero.size * 0.75)));
    const stage = `<section class="gw-stage" style="${vars}; margin-top: ${stageTop - above}px; height: ${stageH}px">
${photoHtml(frame, c.photo, a.recipient, !landscape, edit)}
${plateHtml(L, a, name, namePath, byParts, edit)}
</section>`;
    return `${scene}
<header class="top${beside ? ' start' : ''}" style="padding-top: ${logoTop}px">${lg.html}</header>
${kicker}
${stage}
<section class="gw-copy${beside ? ' gw-start' : ''}" style="margin-top: ${L.copyTop - (stageTop + stageH)}px; height: ${L.copyEnd - L.copyTop}px; ${vars}">
${block.html}
</section>
${cctx.partners(lg.box)}`;
  },
};
