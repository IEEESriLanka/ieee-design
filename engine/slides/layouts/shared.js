// Shared slide theme palette (supporting all 6 official IEEE Expanded Palette Chapter/AG
// colour families in ieee-master, plus the official Section Navy/Gold/ExCom palette in
// ieee-sri-lanka-section), identifier/image resolution, and official IEEE Corporate slide chrome.
// Plain ES module, 100% opaque colours, zero rgba/opacity/blur/shadow, no Node APIs.

import { pickLogo } from '../../slots.js';
import { resolveMasterAccent } from '../../profiles/ieee-master/accents.js';
import {
  CONTENT_WIDTH,
  FOOTER_HEIGHT,
  SAFE_MARGIN,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
} from '../registry.js';

export function slideTheme(profile, treatment, { forceDark = false, palette } = {}) {
  const isSection = profile.id === 'ieee-sri-lanka-section';
  const dark = forceDark || treatment.ground === 'dark';

  if (isSection) {
    if (dark) {
      return {
        isSection: true,
        dark: true,
        matBg: '#0B4F8A',
        deepPanel: '#000A27',
        hairline: '#D4A84B',
        ground: '#000A27',
        groundCss: 'radial-gradient(ellipse 1400px 900px at 78% -12%, #1C86D6 0%, #0B57A8 24%, #06307A 48%, #021650 72%, #000A27)',
        bandBg: '#05223E',
        bandAccent: '#D4A84B',
        surface: '#071B36',
        surfaceAlt: '#0A2548',
        surfaceBorder: '#1C3F66',
        ink: '#FFFFFF',
        titleInk: '#FFFFFF',
        muted: '#C9D8E8',
        onDark: '#C9D8E8',
        accent: '#D4A84B',
        accentAlt: '#58B0EC',
        pillBg: '#0B4F8A',
        pillInk: '#FFFFFF',
        hair: '#1C3F66',
        footerBg: '#04122B',
        placeholderBg: '#0D2A4D',
        placeholderInk: '#8CCBF5',
        excomGrad: 'linear-gradient(180deg, #0F6092 0%, #0C5585 24%, #0A4A75 44%, #052F4E 68%, #011F32)',
        excomSolid: '#0A4A75',
      };
    }
    return {
      isSection: true,
      dark: false,
      matBg: '#00629B',
      deepPanel: '#000A27',
      hairline: '#D4A84B',
      ground: '#FFFFFF',
      groundCss: '#FFFFFF',
      bandBg: '#05223E',
      bandAccent: '#D4A84B',
      surface: '#F2F5F9',
      surfaceAlt: '#E3F0F7',
      surfaceBorder: '#D3DEEA',
      ink: '#0B1220',
      titleInk: '#0B4F8A',
      muted: '#46566B',
      onDark: '#C9D8E8',
      accent: '#00629B',
      accentAlt: '#D4A84B',
      pillBg: '#E3F0F7',
      pillInk: '#0B4F8A',
      hair: '#D3DEEA',
      footerBg: '#FFFFFF',
      placeholderBg: '#E3F0F7',
      placeholderInk: '#00629B',
      excomGrad: 'linear-gradient(180deg, #0F6092 0%, #0C5585 24%, #0A4A75 44%, #052F4E 68%, #011F32)',
      excomSolid: '#0A4A75',
    };
  }

  // IEEE Master Brand profile: adapts seamlessly to any official Chapter/AG palette
  const a = resolveMasterAccent(palette);
  const leadHighlight = a.highlight ?? a.primary;
  if (dark) {
    return {
      isSection: false,
      dark: true,
      paletteId: a.id,
      matBg: a.primary,
      deepPanel: a.deep,
      hairline: a.hairline,
      ground: a.deep,
      groundCss: `radial-gradient(ellipse 1400px 920px at 80% -10%, ${a.primary} 0%, ${a.glowDark[0]} 26%, ${a.glowDark[1]} 54%, ${a.deep})`,
      bandBg: a.surfaceDark,
      bandAccent: a.hairline,
      surface: a.surfaceDark,
      surfaceAlt: a.borderDark,
      surfaceBorder: a.borderDark,
      ink: '#FFFFFF',
      titleInk: '#FFFFFF',
      muted: a.onDark,
      onDark: a.onDark,
      accent: a.hairline,
      accentAlt: a.onDark,
      pillBg: a.primary,
      pillInk: '#FFFFFF',
      hair: a.borderDark,
      footerBg: a.footerDark,
      placeholderBg: a.surfaceDark,
      placeholderInk: a.onDark,
      excomGrad: null,
      excomSolid: a.primary,
    };
  }
  return {
    isSection: false,
    dark: false,
    paletteId: a.id,
    matBg: a.primary,
    deepPanel: a.deep,
    hairline: a.hairline,
    ground: '#FFFFFF',
    groundCss: '#FFFFFF',
    bandBg: a.deep,
    bandAccent: a.highlight ?? a.hairline,
    surface: a.tint10,
    surfaceAlt: a.tint20,
    surfaceBorder: a.tint20,
    ink: '#1A2433',
    titleInk: a.deep,
    muted: '#4A5568',
    onDark: a.onDark,
    accent: a.onLight,
    accentAlt: leadHighlight,
    pillBg: a.tint10,
    pillInk: a.onLight,
    hair: '#D6D7D7',
    footerBg: '#FFFFFF',
    placeholderBg: a.tint10,
    placeholderInk: a.onLight,
    excomGrad: null,
    excomSolid: a.primary,
  };
}

/** Master Dark concentric precision rings off the right edge, tinted to the unit's palette. */
export function masterDarkRings(th) {
  return [
    { kind: 'rect', shape: 'circle', x: 1710, y: 170, w: 660, h: 660, fill: 'none', stroke: th.hairline, strokeWidth: 4 },
    { kind: 'rect', shape: 'circle', x: 1764, y: 260, w: 480, h: 480, fill: 'none', stroke: th.onDark, strokeWidth: 3 },
  ];
}

/**
 * Resolves the identifier/unit logo for a ground.
 * On dark corporate panels (cover/section/closing) in Master `clean` mode, uses the reversed
 * dark-ground logo if uploaded; if only a light-ground logo is uploaded, cleanly places it on
 * a rounded crisp white pill so volunteers without a reversed logo are never blocked.
 */
export function resolveLogoBox(ctx, ground, { x, y, w, h, small = false, allowLightBadge = false } = {}) {
  const { profile, logos = [], baseUrl = '/' } = ctx;
  if (profile.identifiers.length > 0) {
    const file = ground === 'dark'
      ? 'IEEE SL Logo - Horizontal - White.svg'
      : 'IEEE SL Logo - Horizontal - Original.svg';
    return [{
      kind: 'image',
      role: small ? 'footer-logo' : 'identifier',
      x,
      y,
      w,
      h,
      src: `${baseUrl}engine/profiles/${profile.id}/identifiers/${encodeURIComponent(file)}`,
      alt: 'IEEE Sri Lanka Section',
      fit: 'contain',
      ground,
    }];
  }

  const picked = pickLogo(logos, ground);
  if (picked?.src) {
    return [{
      kind: 'image',
      role: small ? 'footer-logo' : 'identifier',
      x,
      y,
      w,
      h,
      src: picked.src,
      alt: ctx.deck?.unit || 'IEEE Unit Logo',
      fit: 'contain',
      ground,
    }];
  }

  if (ground === 'dark' && allowLightBadge) {
    const lightLogo = pickLogo(logos, 'light');
    if (lightLogo?.src) {
      const padX = 20;
      const padY = 12;
      return [
        { kind: 'rect', x: x - 4, y: y - 4, w: w + 8, h: h + 8, fill: '#FFFFFF', radius: 12 },
        {
          kind: 'image',
          role: small ? 'footer-logo' : 'identifier',
          x: x + padX - 4,
          y: y + padY - 4,
          w: w - padX * 2 + 8,
          h: h - padY * 2 + 8,
          src: lightLogo.src,
          alt: ctx.deck?.unit || 'IEEE Unit Logo',
          fit: 'contain',
          ground: 'light',
        },
      ];
    }
  }

  if (small) {
    return [{
      kind: 'text',
      role: 'footer-unit',
      x,
      y: y + 2,
      w: 520,
      h: h - 2,
      text: ctx.deck?.unit || ctx.deck?.title || 'IEEE',
      fontSize: 18,
      fontWeight: 700,
      color: ground === 'dark' ? '#FFFFFF' : '#00629B',
      valign: 'middle',
      checkFit: false,
    }];
  }

  return [{
    kind: 'image',
    role: 'identifier',
    x,
    y,
    w,
    h,
    src: null,
    isPlaceholder: true,
    placeholderLabel: ground === 'dark' ? 'Your reversed unit logo' : 'Your unit logo',
    placeholderBg: ground === 'dark' ? '#004275' : '#E6EFF5',
    placeholderInk: ground === 'dark' ? '#CCE0EB' : '#00629B',
  }];
}

/** Resolves a slide image slot (`slot:key`, `upload:label`, object `{src}`, or asset key). */
export function resolveImageSlot(slotVal, ctx, { x, y, w, h, fit = 'cover', shape = 'rect', radius = 0, radii, backdrop, stroke, strokeWidth, fallbackLabel = 'Upload image' } = {}) {
  const raw = typeof slotVal === 'string' ? slotVal : slotVal?.src;
  const alt = (typeof slotVal === 'object' ? slotVal?.alt : '') || '';
  const focal = typeof slotVal === 'object' ? slotVal?.focal : undefined;
  const assets = ctx.assets ?? {};
  const deckImages = ctx.deck?.images ?? {};

  let resolvedSrc = null;
  let placeholderLabel = fallbackLabel;

  if (typeof raw === 'string') {
    if (raw.startsWith('slot:')) {
      const key = raw.slice('slot:'.length).trim();
      const asset = assets[`images.${key}`];
      const def = deckImages[key];
      const defSrc = typeof def === 'string' ? def : def?.src;
      if (asset?.src) resolvedSrc = asset.src;
      else if (defSrc && !defSrc.startsWith('upload:')) resolvedSrc = defSrc;
      else placeholderLabel = (typeof defSrc === 'string' && defSrc.startsWith('upload:') ? defSrc.slice('upload:'.length).trim() : '') || alt || key;
    } else if (raw.startsWith('upload:')) {
      const slideKey = `slides[${ctx.index}].image`;
      const asset = assets[slideKey] ?? assets[raw];
      if (asset?.src) resolvedSrc = asset.src;
      else placeholderLabel = raw.slice('upload:'.length).trim() || alt || fallbackLabel;
    } else if (raw) {
      resolvedSrc = raw;
    }
  }

  return {
    kind: 'image',
    x,
    y,
    w,
    h,
    src: resolvedSrc,
    alt,
    fit,
    shape,
    radius,
    radii,
    focal,
    backdrop,
    stroke,
    strokeWidth,
    isPlaceholder: !resolvedSrc,
    placeholderLabel,
  };
}

/** Collects resolved cover mosaic image URLs from `deck.images` and uploaded assets. */
export function resolveCoverMosaicImages(ctx) {
  const out = [];
  const deckImages = ctx.deck?.images ?? {};
  const assets = ctx.assets ?? {};
  for (const [k, def] of Object.entries(deckImages)) {
    const asset = assets[`images.${k}`];
    const defSrc = typeof def === 'string' ? def : def?.src;
    const alt = (typeof def === 'object' ? def?.alt : '') || k;
    if (asset?.src) out.push({ src: asset.src, alt });
    else if (defSrc && !defSrc.startsWith('upload:')) out.push({ src: defSrc, alt });
  }
  // Also scan slide images if deck.images had fewer than 4
  for (let i = 0; i < (ctx.deck?.slides?.length ?? 0) && out.length < 4; i++) {
    const asset = assets[`slides[${i}].image`];
    if (asset?.src && !out.some((x) => x.src === asset.src)) {
      out.push({ src: asset.src, alt: `Slide ${i + 1} image` });
    }
  }
  return out;
}

/**
 * Official IEEE Brand Experience interior chrome:
 * - Top 8px structural brand bar
 * - Left vertical brand accent rail beside kicker + clean airy title (matching brand-experience.ieee.org!)
 * - Sleek bottom footer strip with slide number left, piercing hairline divider, event title, and identifier right
 */
export function innerChrome(slide, ctx, th, { hideHeader = false, footerGround, hideFooter = false } = {}) {
  const boxes = [];
  const fGround = footerGround ?? (th.dark ? 'dark' : 'light');

  // Top brand ribbon
  boxes.push({
    kind: 'rect',
    x: 0,
    y: 0,
    w: SLIDE_WIDTH,
    h: 8,
    fill: th.dark ? th.hairline : th.matBg,
  });

  if (!hideHeader) {
    // Official brand-experience.ieee.org vertical left accent rail beside the slide header
    const hasKicker = Boolean(slide.kicker);
    boxes.push({
      kind: 'rect',
      x: SAFE_MARGIN,
      y: 48,
      w: 7,
      h: hasKicker ? 112 : 76,
      fill: th.dark ? th.hairline : th.matBg,
      radius: 3,
    });

    const tx = SAFE_MARGIN + 28;
    const tw = CONTENT_WIDTH - 28;
    if (hasKicker) {
      boxes.push({
        kind: 'text',
        role: 'kicker',
        x: tx,
        y: 46,
        w: tw,
        h: 32,
        text: slide.kicker,
        fontSize: 20,
        fontWeight: 700,
        color: th.dark ? th.accentAlt : th.accent,
        letterSpacing: 2.2,
        uppercase: true,
        lineHeight: 1.2,
        maxLines: 1,
      });
    }
    boxes.push({
      kind: 'text',
      role: 'title',
      x: tx,
      y: hasKicker ? 84 : 50,
      w: tw,
      h: 76,
      text: slide.title ?? '',
      fontSize: 52,
      fontWeight: 600,
      fontFamily: 'heading',
      color: th.titleInk,
      lineHeight: 1.12,
      maxLines: 2,
    });
    boxes.push({
      kind: 'line',
      x: SAFE_MARGIN,
      y: 184,
      w: CONTENT_WIDTH,
      h: 1,
      stroke: th.hair,
    });
  }

  if (!hideFooter) {
    const fy = SLIDE_HEIGHT - FOOTER_HEIGHT;
    const fBg = fGround === 'dark' ? th.footerBg : '#FFFFFF';
    const fHair = fGround === 'dark' ? th.hair : th.hair;
    const fMuted = fGround === 'dark' ? th.onDark : '#5A6778';
    const fNum = fGround === 'dark' ? th.hairline : th.accent;

    boxes.push({ kind: 'rect', x: 0, y: fy, w: SLIDE_WIDTH, h: FOOTER_HEIGHT, fill: fBg });
    boxes.push({ kind: 'line', x: 0, y: fy, w: SLIDE_WIDTH, h: 1, stroke: fHair });

    // Official IEEE Corporate footer pattern: slide number left | vertical hairline | event title | logo right
    const pageLabel = `${String(ctx.index + 1).padStart(2, '0')} / ${String(ctx.total).padStart(2, '0')}`;
    boxes.push({
      kind: 'text',
      role: 'slide-number',
      x: SAFE_MARGIN,
      y: fy + 18,
      w: 112,
      h: 28,
      text: pageLabel,
      fontSize: 19,
      fontWeight: 700,
      color: fNum,
      align: 'left',
      valign: 'middle',
      checkFit: false,
    });

    boxes.push({ kind: 'rect', x: SAFE_MARGIN + 116, y: fy + 14, w: 2, h: 36, fill: fGround === 'dark' ? th.hairline : th.matBg });

    const footerTitle = ctx.deck?.event || ctx.deck?.title || '';
    if (footerTitle) {
      boxes.push({
        kind: 'text',
        role: 'footer-title',
        x: SAFE_MARGIN + 138,
        y: fy + 18,
        w: 1180,
        h: 28,
        text: footerTitle,
        fontSize: 18,
        fontWeight: 400,
        color: fMuted,
        align: 'left',
        valign: 'middle',
        checkFit: false,
      });
    }

    boxes.push(...resolveLogoBox(ctx, fGround, { x: SLIDE_WIDTH - SAFE_MARGIN - 230, y: fy + 16, w: 230, h: 32, small: true }));
  }

  return boxes;
}
