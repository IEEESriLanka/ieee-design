// Pure HTML + print CSS renderer for SlideScene[] (Spec 7.9).
// Renders exact 1920 x 1080 slides with 100% opaque colours (zero rgba, opacity, blur, filter,
// mask, blend modes, box-shadow or text-shadow) and @page 338.67mm x 190.5mm for 1:1 vector PDFs.
// Plain ES module, zero inline scripts, no Node APIs.

import { FALLBACK_FONTS, fontsCss, fontStack } from '../fonts.js';
import { esc } from '../../studio/ui/html.js';
import { SLIDE_HEIGHT, SLIDE_HEIGHT_MM, SLIDE_WIDTH, SLIDE_WIDTH_MM } from './registry.js';

const CSS_BASE = `
@page { size: 13.3333in 7.5in; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  background: #E2E8F0;
  font-family: var(--slide-body);
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.deck-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 24px 0;
}
.slide-sheet {
  position: relative;
  width: ${SLIDE_WIDTH}px;
  height: ${SLIDE_HEIGHT}px;
  overflow: hidden;
  page-break-after: always;
  break-after: page;
  flex: none;
}
.slide-sheet:last-child {
  page-break-after: auto;
  break-after: auto;
}
.slide-inner {
  position: relative;
  width: ${SLIDE_WIDTH}px;
  height: ${SLIDE_HEIGHT}px;
  overflow: hidden;
}
.s-box {
  position: absolute;
  overflow: hidden;
}
.s-text {
  display: flex;
  flex-direction: column;
  word-wrap: break-word;
  overflow-wrap: break-word;
  white-space: pre-wrap;
}
.s-bullets {
  list-style: none;
  display: flex;
  flex-direction: column;
}
.s-bullets li {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}
.s-bullet-dot {
  flex: none;
  border-radius: 50%;
}
.s-img {
  display: block;
  width: 100%;
  height: 100%;
}
.s-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 16px;
  font-weight: 600;
  font-size: 20px;
}
@media print {
  html, body { background: #FFFFFF; margin: 0; padding: 0; }
  .deck-stage { display: block; padding: 0; gap: 0; }
  .slide-sheet {
    width: 1280px;
    height: 719.9px;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
  }
  .slide-sheet:last-child {
    page-break-after: auto;
    break-after: auto;
  }
  .slide-inner {
    transform: scale(0.6666667);
    transform-origin: top left;
  }
}
`;

function alignToJustify(valign) {
  if (valign === 'middle') return 'center';
  if (valign === 'bottom') return 'flex-end';
  return 'flex-start';
}

function renderBox(box, bodyFont, headingFont) {
  const pos = `left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;`;

  if (box.kind === 'rect') {
    const bg = box.gradient
      ? `background:${box.gradient};`
      : box.fill && box.fill !== 'none'
        ? `background:${box.fill};`
        : 'background:transparent;';
    const border = box.stroke ? `border:${box.strokeWidth ?? 1}px solid ${box.stroke};` : '';
    const radius = box.shape === 'circle'
      ? 'border-radius:50%;'
      : box.radii
        ? `border-radius:${box.radii};`
        : box.radius
          ? `border-radius:${box.radius}px;`
          : '';
    return `<div class="s-box s-rect" style="${pos}${bg}${border}${radius}"></div>`;
  }

  if (box.kind === 'line') {
    const bg = `background:${box.stroke ?? '#00629B'};`;
    const radius = box.radius ? `border-radius:${box.radius}px;` : '';
    return `<div class="s-box s-line" style="${pos}${bg}${radius}"></div>`;
  }

  if (box.kind === 'text') {
    const family = box.fontFamily === 'heading' ? 'var(--slide-heading)' : 'var(--slide-body)';
    const style = [
      `left:${box.x}px`,
      `top:${box.y}px`,
      `width:${box.w}px`,
      `height:${box.h}px`,
      `font-family:${family}`,
      `font-size:${box.fontSize ?? 28}px`,
      `font-weight:${box.fontWeight ?? 400}`,
      `line-height:${box.lineHeight ?? 1.3}`,
      `color:${box.color ?? '#0B1220'}`,
      `text-align:${box.align ?? 'left'}`,
      `justify-content:${alignToJustify(box.valign)}`,
      box.letterSpacing ? `letter-spacing:${box.letterSpacing}px` : '',
      box.uppercase ? 'text-transform:uppercase' : '',
      box.padX ? `padding-left:${box.padX}px;padding-right:${box.padX}px` : '',
      box.padY ? `padding-top:${box.padY}px;padding-bottom:${box.padY}px` : '',
    ].filter(Boolean).join(';');
    const roleAttr = box.role ? ` data-role="${esc(box.role)}"` : '';
    return `<div class="s-box s-text"${roleAttr} style="${esc(style)};"><span>${esc(box.text ?? '')}</span></div>`;
  }

  if (box.kind === 'bullets') {
    const fs = box.fontSize ?? 28;
    const gap = box.itemGap ?? Math.round(fs * 0.45);
    const dotSize = Math.max(10, Math.round(fs * 0.32));
    const dotTop = Math.round(fs * 0.48);
    const style = [
      `left:${box.x}px`,
      `top:${box.y}px`,
      `width:${box.w}px`,
      `height:${box.h}px`,
      'font-family:var(--slide-body)',
      `font-size:${fs}px`,
      `font-weight:${box.fontWeight ?? 400}`,
      `line-height:${box.lineHeight ?? 1.35}`,
      `color:${box.color ?? '#0B1220'}`,
      `gap:${gap}px`,
      box.padX ? `padding-left:${box.padX}px;padding-right:${box.padX}px` : '',
      box.padY ? `padding-top:${box.padY}px;padding-bottom:${box.padY}px` : '',
    ].filter(Boolean).join(';');
    const items = (box.items ?? []).map((item) => (
      `<li><span class="s-bullet-dot" style="width:${dotSize}px;height:${dotSize}px;margin-top:${dotTop}px;background:${box.bulletColor ?? '#00629B'};"></span><span>${esc(item)}</span></li>`
    )).join('');
    const roleAttr = box.role ? ` data-role="${esc(box.role)}"` : '';
    return `<ul class="s-box s-bullets"${roleAttr} style="${esc(style)};">${items}</ul>`;
  }

  if (box.kind === 'image') {
    const radius = box.shape === 'circle'
      ? 'border-radius:50%;'
      : box.radii
        ? `border-radius:${box.radii};`
        : box.radius
          ? `border-radius:${box.radius}px;`
          : '';
    const bg = box.backdrop ? `background:${box.backdrop};` : '';
    const border = box.stroke ? `border:${box.strokeWidth ?? 1}px solid ${box.stroke};` : '';
    if (box.isPlaceholder || !box.src) {
      const phBg = box.placeholderBg ?? '#E3F0F7';
      const phInk = box.placeholderInk ?? '#00629B';
      return `<div class="s-box s-placeholder" data-placeholder="1" style="${pos}${radius}background:${phBg};color:${phInk};border:2px dashed ${phInk};">${esc(box.placeholderLabel || 'Upload image')}</div>`;
    }
    const fit = box.fit === 'contain' ? 'contain' : 'cover';
    const focal = box.focal ? `${Math.round(box.focal.x * 100)}% ${Math.round(box.focal.y * 100)}%` : '50% 50%';
    return `<div class="s-box" style="${pos}${radius}${bg}${border}"><img class="s-img" src="${esc(box.src)}" alt="${esc(box.alt ?? '')}" style="object-fit:${fit};object-position:${focal};"></div>`;
  }

  return '';
}

function renderSlideSheet(scene, bodyFont, headingFont) {
  const bg = scene.backgroundCss ?? scene.backgroundColor ?? '#FFFFFF';
  const baseBg = scene.backgroundColor ?? '#FFFFFF';
  const boxes = (scene.boxes ?? []).map((b) => renderBox(b, bodyFont, headingFont)).join('\n');
  return `<section class="slide-sheet" data-slide="${scene.index + 1}" data-layout="${esc(scene.layout)}" style="background:${baseBg};">
<div class="slide-inner" style="background:${bg};">
${boxes}
</div>
</section>`;
}

/**
 * Renders compiled SlideScene[] to a full standalone HTML document (used for Studio preview
 * iframe and 1:1 vector PDF print export).
 */
export function renderDeckHtml(scenes, { profile, title = 'Presentation Deck', baseUrl = '' } = {}) {
  const root = baseUrl ? (baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`) : '/';
  const faces = [...new Set([...(profile?.fonts?.allowed ?? ['open-sans']), ...FALLBACK_FONTS])];
  const fontFaceCss = fontsCss(`${root}engine/fonts/`, faces);
  const bodyStack = fontStack('open-sans');
  const headingStack = profile?.id === 'ieee-sri-lanka-section' ? fontStack('outfit') : fontStack('open-sans');
  const sheets = scenes.map((s) => renderSlideSheet(s, bodyStack, headingStack)).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<style>
${fontFaceCss}
:root {
  --slide-body: ${bodyStack};
  --slide-heading: ${headingStack};
}
${CSS_BASE}
</style>
</head>
<body data-ready="1" data-slides="${scenes.length}">
<main class="deck-stage">
${sheets}
</main>
</body>
</html>`;
}
