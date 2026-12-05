// Shared slide theme palette, identifier/image resolution, and consistent slide chrome
// (title identifier + inner slide header and footer mark) used by all 13 layouts.
// Plain ES module, 100% opaque colours, no Node APIs.

import { pickLogo } from '../../slots.js';
import {
  CONTENT_WIDTH,
  FOOTER_HEIGHT,
  SAFE_MARGIN,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
} from '../registry.js';

export function slideTheme(profile, treatment, { forceDark = false } = {}) {
  const isSection = profile.id === 'ieee-sri-lanka-section';
  const dark = forceDark || treatment.ground === 'dark';

  if (isSection) {
    if (dark) {
      return {
        isSection: true,
        dark: true,
        ground: '#000A27',
        groundCss: 'radial-gradient(ellipse 960px 680px at 88% 12%, #0A376E 0%, #04193B 46%, #000A27)',
        card: '#071B36',
        cardAlt: '#0A2548',
        cardBorder: '#1C3F66',
        ink: '#FFFFFF',
        muted: '#C9D8E8',
        accent: '#D4A84B',
        accentAlt: '#58B0EC',
        pillBg: '#0B4F8A',
        pillInk: '#FFFFFF',
        hair: '#1C3F66',
        footerBg: '#05152E',
        placeholderBg: '#0D2A4D',
        placeholderInk: '#8CCBF5',
        excomGrad: 'linear-gradient(180deg, #0F6092 0%, #0A4A75 55%, #011F32 100%)',
        excomSolid: '#0A4A75',
      };
    }
    return {
      isSection: true,
      dark: false,
      ground: '#F2F5F9',
      groundCss: 'radial-gradient(ellipse 900px 620px at 92% 8%, #D6E9F8 0%, #E7F1F9 48%, #F2F5F9)',
      card: '#FFFFFF',
      cardAlt: '#E3F0F7',
      cardBorder: '#D3DEEA',
      ink: '#0B1220',
      muted: '#46566B',
      accent: '#00629B',
      accentAlt: '#D4A84B',
      pillBg: '#E3F0F7',
      pillInk: '#0B4F8A',
      hair: '#D3DEEA',
      footerBg: '#FFFFFF',
      placeholderBg: '#E3F0F7',
      placeholderInk: '#00629B',
      excomGrad: 'linear-gradient(180deg, #0F6092 0%, #0A4A75 55%, #011F32 100%)',
      excomSolid: '#0A4A75',
    };
  }

  // IEEE Master profile
  if (dark) {
    return {
      isSection: false,
      dark: true,
      ground: '#002855',
      groundCss: 'radial-gradient(ellipse 960px 680px at 88% 12%, #005487 0%, #003A6B 48%, #002855)',
      card: '#00386B',
      cardAlt: '#004B84',
      cardBorder: '#1C5C8E',
      ink: '#FFFFFF',
      muted: '#CCE0EB',
      accent: '#00B5E2',
      accentAlt: '#FFC72C',
      pillBg: '#00629B',
      pillInk: '#FFFFFF',
      hair: '#1C5C8E',
      footerBg: '#001E40',
      placeholderBg: '#004275',
      placeholderInk: '#CCE0EB',
      excomGrad: null,
      excomSolid: '#00629B',
    };
  }
  return {
    isSection: false,
    dark: false,
    ground: '#F1F2F2',
    groundCss: 'radial-gradient(ellipse 900px 620px at 92% 8%, #DCEBF5 0%, #E8F0F6 48%, #F1F2F2)',
    card: '#FFFFFF',
    cardAlt: '#E6EFF5',
    cardBorder: '#D6D7D7',
    ink: '#002855',
    muted: '#4A5568',
    accent: '#00629B',
    accentAlt: '#00B5E2',
    pillBg: '#E6EFF5',
    pillInk: '#00629B',
    hair: '#D6D7D7',
    footerBg: '#FFFFFF',
    placeholderBg: '#E6EFF5',
    placeholderInk: '#00629B',
    excomGrad: null,
    excomSolid: '#00629B',
  };
}

/** Resolves the horizontal Section identifier URL or Master unit logo for a ground. */
export function resolveLogoBox(ctx, ground, { x, y, w, h, small = false } = {}) {
  const { profile, logos = [], baseUrl = '/' } = ctx;
  if (profile.identifiers.length > 0) {
    const file = ground === 'dark'
      ? 'IEEE SL Logo - Horizontal - White.svg'
      : 'IEEE SL Logo - Horizontal - Original.svg';
    return {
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
    };
  }
  const picked = pickLogo(logos, ground);
  if (picked?.src) {
    return {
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
    };
  }
  if (small) {
    return {
      kind: 'text',
      role: 'footer-unit',
      x,
      y: y + 4,
      w: 520,
      h: h - 4,
      text: ctx.deck?.unit || ctx.deck?.title || 'IEEE',
      fontSize: 18,
      fontWeight: 700,
      color: ground === 'dark' ? '#CCE0EB' : '#00629B',
      valign: 'middle',
      checkFit: false,
    };
  }
  return {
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
  };
}

/** Resolves a slide image slot (`slot:key`, `upload:label`, object `{src}`, or asset key). */
export function resolveImageSlot(slotVal, ctx, { x, y, w, h, fit = 'cover', shape = 'rect', radius = 16, backdrop, stroke, strokeWidth, fallbackLabel = 'Upload image' } = {}) {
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
    focal,
    backdrop,
    stroke,
    strokeWidth,
    isPlaceholder: !resolvedSrc,
    placeholderLabel,
  };
}

/** Standard top accent bar, kicker + slide heading, and consistent footer mark for inner slides. */
export function innerChrome(slide, ctx, th, { hideHeader = false } = {}) {
  const boxes = [];
  // Top brand ribbon (6 px solid accent)
  boxes.push({ kind: 'rect', x: 0, y: 0, w: SLIDE_WIDTH, h: 6, fill: th.isSection ? (th.dark ? '#D4A84B' : '#00629B') : '#00629B' });

  if (!hideHeader) {
    let titleY = 58;
    if (slide.kicker) {
      boxes.push({
        kind: 'text',
        role: 'kicker',
        x: SAFE_MARGIN,
        y: 44,
        w: CONTENT_WIDTH,
        h: 32,
        text: slide.kicker,
        fontSize: 20,
        fontWeight: 700,
        color: th.accent,
        letterSpacing: 1.8,
        uppercase: true,
        lineHeight: 1.2,
        maxLines: 1,
      });
      titleY = 82;
    }
    boxes.push({
      kind: 'text',
      role: 'title',
      x: SAFE_MARGIN,
      y: titleY,
      w: CONTENT_WIDTH,
      h: 74,
      text: slide.title ?? '',
      fontSize: 48,
      fontWeight: 700,
      fontFamily: 'heading',
      color: th.ink,
      lineHeight: 1.15,
      maxLines: 2,
    });
    boxes.push({
      kind: 'line',
      x: SAFE_MARGIN,
      y: 174,
      w: CONTENT_WIDTH,
      h: 2,
      stroke: th.hair,
    });
  }

  // Footer band (Spec 7.9: consistent footer/corner mark on every content slide)
  const fy = SLIDE_HEIGHT - FOOTER_HEIGHT;
  boxes.push({ kind: 'rect', x: 0, y: fy, w: SLIDE_WIDTH, h: FOOTER_HEIGHT, fill: th.footerBg });
  boxes.push({ kind: 'line', x: 0, y: fy, w: SLIDE_WIDTH, h: 1, stroke: th.hair });
  boxes.push(resolveLogoBox(ctx, th.dark ? 'dark' : 'light', { x: SAFE_MARGIN, y: fy + 16, w: 220, h: 32, small: true }));

  const footerTitle = ctx.deck?.event || ctx.deck?.title || '';
  if (footerTitle) {
    boxes.push({
      kind: 'text',
      role: 'footer-title',
      x: 340,
      y: fy + 18,
      w: 1320,
      h: 28,
      text: footerTitle,
      fontSize: 18,
      fontWeight: 400,
      color: th.muted,
      align: 'center',
      valign: 'middle',
      checkFit: false,
    });
  }

  const pageLabel = `${String(ctx.index + 1).padStart(2, '0')} / ${String(ctx.total).padStart(2, '0')}`;
  boxes.push({
    kind: 'text',
    role: 'slide-number',
    x: SLIDE_WIDTH - SAFE_MARGIN - 120,
    y: fy + 18,
    w: 120,
    h: 28,
    text: pageLabel,
    fontSize: 18,
    fontWeight: 700,
    color: th.accent,
    align: 'right',
    valign: 'middle',
    checkFit: false,
  });

  return boxes;
}
