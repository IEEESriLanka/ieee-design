// Core 7 presentation slide layouts modeled directly on the official IEEE Corporate
// Presentation Templates (brand-experience.ieee.org/templates/ieee-powerpoint-templates/):
// title, agenda, section, bullets, two-column, image-text, closing.
// Adapts automatically to any IEEE Chapter or Affinity Group colour palette (blue, teal,
// purple, green, orange, red) in ieee-master, and official Section Navy/Gold in Section.
// Plain ES module, 100% opaque colours, zero rgba/opacity/blur/shadow, no Node APIs.

import {
  CONTENT_WIDTH,
  FOOTER_HEIGHT,
  SAFE_MARGIN,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
} from '../registry.js';
import {
  innerChrome,
  masterDarkRings,
  resolveCoverMosaicImages,
  resolveImageSlot,
  resolveLogoBox,
  slideTheme,
} from './shared.js';

/** Renders the right-hand asymmetric 3/4-tile rounded bento mosaic from official slide1.png. */
function buildCoverMosaic(ctx, th) {
  const photos = resolveCoverMosaicImages(ctx);
  const boxes = [];
  const tiles = [
    { x: 1068, y: 56, w: 796, h: 432 }, // Top wide landscape hero
    { x: 1068, y: 512, w: 386, h: 446 }, // Bottom-left tall portrait tile
    { x: 1478, y: 512, w: 386, h: 211 }, // Bottom-right upper landscape tile
    { x: 1478, y: 747, w: 386, h: 211 }, // Bottom-right lower landscape tile
  ];

  tiles.forEach((t, idx) => {
    const p = photos[idx];
    if (p?.src) {
      boxes.push({
        kind: 'image',
        role: `cover-mosaic-${idx + 1}`,
        x: t.x,
        y: t.y,
        w: t.w,
        h: t.h,
        src: p.src,
        alt: p.alt || '',
        fit: 'cover',
        radius: 20,
      });
    } else {
      // Clean geometric IEEE architectural tiles when fewer than 4 cover photos are provided
      const fill = idx === 0
        ? th.deepPanel
        : idx === 1
          ? (th.isSection ? '#05223E' : th.surfaceDark ?? th.deepPanel)
          : idx === 2
            ? th.hairline
            : (th.isSection ? '#0B4F8A' : th.deepPanel);
      boxes.push({ kind: 'rect', x: t.x, y: t.y, w: t.w, h: t.h, fill, radius: 20 });
      if (idx === 0) {
        boxes.push({ kind: 'rect', shape: 'circle', x: t.x + 480, y: t.y - 60, w: 380, h: 380, fill: 'none', stroke: th.hairline, strokeWidth: 4 });
        boxes.push({ kind: 'rect', shape: 'circle', x: t.x + 540, y: t.y, w: 260, h: 260, fill: 'none', stroke: th.onDark, strokeWidth: 3 });
      } else if (idx === 1) {
        boxes.push({ kind: 'rect', x: t.x + 36, y: t.y + 36, w: 72, h: 6, fill: th.hairline, radius: 3 });
        boxes.push({
          kind: 'text',
          role: 'mosaic-badge',
          x: t.x + 36,
          y: t.y + t.h - 116,
          w: t.w - 72,
          h: 80,
          text: ctx.deck?.date || ctx.deck?.unit || 'IEEE',
          fontSize: 24,
          fontWeight: 600,
          color: '#FFFFFF',
          lineHeight: 1.25,
          checkFit: false,
        });
      }
    }
  });
  return boxes;
}

/** Shared official IEEE Corporate bottom footer inside the outer brand mat (used by title, section, closing). */
function matFooter(ctx, th, hairX, label) {
  const isCover = ctx.index === 0;
  const pageText = isCover
    ? '01'
    : `${String(ctx.index + 1).padStart(2, '0')} / ${String(ctx.total).padStart(2, '0')}`;
  const boxes = [
    {
      kind: 'text',
      role: 'slide-number',
      x: 56,
      y: 1004,
      w: 140,
      h: 36,
      text: pageText,
      fontSize: 22,
      fontWeight: 700,
      color: '#FFFFFF',
      valign: 'middle',
      checkFit: false,
    },
    {
      kind: 'text',
      role: isCover ? 'cover-footer' : 'footer-title',
      x: hairX + 28,
      y: 1004,
      w: isCover ? SLIDE_WIDTH - hairX - 84 : SLIDE_WIDTH - hairX - 340,
      h: 36,
      text: label,
      fontSize: 20,
      fontWeight: 400,
      color: '#FFFFFF',
      valign: 'middle',
      checkFit: false,
    },
  ];
  if (!isCover) {
    const isCleanMaster = !th.isSection && !th.dark;
    boxes.push(...resolveLogoBox(ctx, 'dark', {
      x: SLIDE_WIDTH - 56 - 230,
      y: 1004,
      w: 230,
      h: 34,
      small: true,
      allowLightBadge: isCleanMaster,
    }));
  }
  return boxes;
}

/** 1. Cover / title slide: official IEEE Corporate frame-in-frame design (slide1.png / slide1teal.png)
 *  with outer brand mat, rounded deep left content card, piercing vertical hairline rule,
 *  asymmetric rounded photo mosaic on right, and official bottom footer strip. */
export function buildTitleSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const boxes = [];
  const matBg = th.dark ? th.deepPanel : th.matBg;
  const cardBg = th.dark ? th.surface : th.deepPanel;
  const isCleanMaster = !th.isSection && !th.dark;

  // Left rounded deep architectural panel (exact slide1.png proportions: 54% width)
  boxes.push({
    kind: 'rect',
    x: 56,
    y: 56,
    w: 984,
    h: 902,
    fill: cardBg,
    radius: 22,
  });

  // Signature piercing vertical hairline rule (top edge into card + bottom of card through footer)
  const hairX = 516;
  boxes.push({ kind: 'rect', x: hairX, y: 0, w: 3, h: 152, fill: th.hairline });
  boxes.push({ kind: 'rect', x: hairX, y: 890, w: 3, h: 190, fill: th.hairline });

  // Unit logo / Section identifier top-left inside the deep panel
  boxes.push(...resolveLogoBox(ctx, 'dark', {
    x: 114,
    y: 112,
    w: 356,
    h: 68,
    allowLightBadge: isCleanMaster,
  }));

  // Kicker / unit tag above title if provided
  const kicker = slide.kicker || (!th.isSection ? ctx.deck?.unit : '') || '';
  if (kicker) {
    boxes.push({
      kind: 'text',
      role: 'kicker',
      x: 114,
      y: 252,
      w: 868,
      h: 36,
      text: kicker,
      fontSize: 21,
      fontWeight: 700,
      color: th.onDark,
      letterSpacing: 2.2,
      uppercase: true,
      maxLines: 1,
    });
  }

  // Official IEEE Corporate airy Light/Regular display title (exact slide1.png typographic contrast!)
  boxes.push({
    kind: 'text',
    role: 'title',
    x: 114,
    y: kicker ? 302 : 276,
    w: 868,
    h: 280,
    text: slide.title || ctx.deck?.title || 'Presentation Title',
    fontSize: 72,
    fontWeight: 300,
    fontFamily: 'heading',
    color: '#FFFFFF',
    lineHeight: 1.12,
    maxLines: 3,
  });

  const subtitle = slide.subtitle || ctx.deck?.subtitle || (slide.paragraphs ?? []).join(' ');
  if (subtitle) {
    boxes.push({
      kind: 'text',
      role: 'subtitle',
      x: 114,
      y: 604,
      w: 868,
      h: 112,
      text: subtitle,
      fontSize: 30,
      fontWeight: 400,
      color: th.onDark,
      lineHeight: 1.34,
      maxLines: 3,
    });
  }

  // Bold compact third-line metadata (Date · Venue)
  const metaParts = [ctx.deck?.date, ctx.deck?.venue].filter(Boolean);
  if (metaParts.length) {
    boxes.push({
      kind: 'text',
      role: 'cover-meta',
      x: 114,
      y: 744,
      w: 868,
      h: 88,
      text: metaParts.join('  ·  '),
      fontSize: 24,
      fontWeight: 700,
      color: '#FFFFFF',
      lineHeight: 1.35,
      maxLines: 2,
      checkFit: false,
    });
  }

  // Right asymmetric 3/4-tile rounded bento mosaic (exact slide1.png layout)
  boxes.push(...buildCoverMosaic(ctx, th));

  // Bottom footer bar inside the mat (slide number left | piercing hairline | event/IEEE statement right)
  const bottomLine = [
    ctx.deck?.event || ctx.deck?.unit || ctx.profile.name,
    `${ctx.total} ${ctx.total === 1 ? 'slide' : 'slides'}`,
  ].filter(Boolean).join('  ·  ');
  boxes.push(...matFooter(ctx, th, hairX, bottomLine));

  return {
    ground: isCleanMaster ? 'light' : 'dark',
    backgroundColor: matBg,
    backgroundCss: th.dark ? th.groundCss : matBg,
    boxes,
  };
}

/** 2. Agenda slide: official IEEE Corporate asymmetric split panel + clean open numbered right list. */
export function buildAgendaSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const splitW = 636;
  const contentH = SLIDE_HEIGHT - FOOTER_HEIGHT;
  const boxes = [];

  // Left architectural panel in the unit's deep brand colour + piercing vertical hairline
  boxes.push({ kind: 'rect', x: 0, y: 0, w: splitW, h: contentH, fill: th.deepPanel });
  boxes.push({ kind: 'rect', x: splitW - 6, y: 0, w: 6, h: contentH, fill: th.hairline });
  boxes.push({ kind: 'rect', x: 460, y: 0, w: 3, h: 140, fill: th.hairline });

  if (slide.kicker) {
    boxes.push({
      kind: 'text',
      role: 'kicker',
      x: SAFE_MARGIN,
      y: 252,
      w: splitW - SAFE_MARGIN * 1.6,
      h: 34,
      text: slide.kicker,
      fontSize: 21,
      fontWeight: 700,
      color: th.onDark,
      letterSpacing: 2.6,
      uppercase: true,
      maxLines: 1,
    });
  }
  boxes.push({
    kind: 'text',
    role: 'title',
    x: SAFE_MARGIN,
    y: 306,
    w: splitW - SAFE_MARGIN * 1.6,
    h: 224,
    text: slide.title || 'Agenda',
    fontSize: 64,
    fontWeight: 300,
    fontFamily: 'heading',
    color: '#FFFFFF',
    lineHeight: 1.1,
    maxLines: 3,
  });

  const sub = slide.subtitle || (slide.paragraphs ?? []).join(' ');
  if (sub) {
    boxes.push({
      kind: 'text',
      role: 'subtitle',
      x: SAFE_MARGIN,
      y: 564,
      w: splitW - SAFE_MARGIN * 1.6,
      h: 160,
      text: sub,
      fontSize: 25,
      fontWeight: 400,
      color: th.onDark,
      lineHeight: 1.42,
      maxLines: 4,
    });
  }

  // Right side: open, breathing numbered rows separated by crisp hairlines
  const items = (slide.bullets?.length ? slide.bullets : slide.paragraphs ?? []).slice(0, 7);
  const count = Math.max(1, items.length);
  const listX = splitW + 88;
  const listW = SLIDE_WIDTH - listX - SAFE_MARGIN;
  const availH = contentH - 200;
  const rowH = Math.min(180, Math.floor(availH / count));
  const totalH = rowH * count;
  const startY = Math.round((contentH - totalH) / 2);

  items.forEach((raw, idx) => {
    const parts = raw.split('|').map((s) => s.trim()).filter(Boolean);
    const hasMeta = parts.length >= 2;
    const meta = hasMeta ? parts[0] : '';
    const title = hasMeta ? parts.slice(1).join(' | ') : raw;
    const y = startY + idx * rowH;

    if (idx > 0) {
      boxes.push({ kind: 'line', x: listX, y, w: listW, h: 1, stroke: th.hair });
    }

    boxes.push({
      kind: 'text',
      role: `agenda-num-${idx + 1}`,
      x: listX,
      y: y + Math.round((rowH - 64) / 2),
      w: 112,
      h: 64,
      text: String(idx + 1).padStart(2, '0'),
      fontSize: 44,
      fontWeight: 700,
      fontFamily: 'heading',
      color: th.accent,
      valign: 'middle',
      checkFit: false,
    });

    if (meta) {
      boxes.push({
        kind: 'text',
        role: `agenda-meta-${idx + 1}`,
        x: listX + 128,
        y: y + Math.round(rowH * 0.2),
        w: listW - 128,
        h: 32,
        text: meta,
        fontSize: 21,
        fontWeight: 700,
        color: th.dark ? th.accentAlt : th.accent,
        letterSpacing: 1.2,
        uppercase: true,
        maxLines: 1,
      });
      boxes.push({
        kind: 'text',
        role: `agenda-item-${idx + 1}`,
        x: listX + 128,
        y: y + Math.round(rowH * 0.2) + 34,
        w: listW - 128,
        h: Math.max(52, rowH - Math.round(rowH * 0.2) - 42),
        text: title,
        fontSize: count >= 6 ? 26 : 31,
        fontWeight: 600,
        color: th.ink,
        lineHeight: 1.25,
        maxLines: 2,
      });
    } else {
      boxes.push({
        kind: 'text',
        role: `agenda-item-${idx + 1}`,
        x: listX + 128,
        y: y + 16,
        w: listW - 128,
        h: rowH - 32,
        text: title,
        fontSize: count >= 6 ? 28 : 33,
        fontWeight: 600,
        color: th.ink,
        valign: 'middle',
        lineHeight: 1.25,
        maxLines: 2,
      });
    }
  });

  boxes.push(...innerChrome(slide, ctx, th, { hideHeader: true }));

  return {
    ground: th.dark ? 'dark' : 'light',
    backgroundColor: th.ground,
    backgroundCss: th.groundCss,
    boxes,
  };
}

/** 3. Section divider slide: cohesive frame-in-frame design matching the official IEEE Corporate cover! */
export function buildSectionSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const isCleanMaster = !th.isSection && !th.dark;
  const matBg = th.dark ? th.deepPanel : th.matBg;
  const cardBg = th.dark ? th.surface : th.deepPanel;
  const hairX = 516;
  const boxes = [];

  // Rounded deep architectural card inside the brand mat frame (same 902px frame as cover)
  boxes.push({
    kind: 'rect',
    x: 56,
    y: 56,
    w: SLIDE_WIDTH - 112,
    h: 902,
    fill: cardBg,
    radius: 22,
  });

  // Piercing vertical hairline rule top and bottom through the mat + subtle decorative rings on right
  boxes.push({ kind: 'rect', x: hairX, y: 0, w: 3, h: 152, fill: th.hairline });
  boxes.push({ kind: 'rect', x: hairX, y: 890, w: 3, h: 190, fill: th.hairline });
  if (!th.isSection) boxes.push(...masterDarkRings(th));

  const num = slide.number || String(ctx.index + 1).padStart(2, '0');
  boxes.push({
    kind: 'text',
    role: 'section-number',
    x: 120,
    y: 316,
    w: 360,
    h: 220,
    text: num,
    fontSize: 172,
    fontWeight: 300,
    fontFamily: 'heading',
    color: th.hairline,
    lineHeight: 1.0,
    maxLines: 1,
  });

  const rightX = 564;
  const rightW = SLIDE_WIDTH - rightX - 180;
  if (slide.kicker) {
    boxes.push({
      kind: 'text',
      role: 'kicker',
      x: rightX,
      y: 312,
      w: rightW,
      h: 36,
      text: slide.kicker,
      fontSize: 22,
      fontWeight: 700,
      color: th.onDark,
      letterSpacing: 3.0,
      uppercase: true,
      maxLines: 1,
    });
  }

  boxes.push({
    kind: 'text',
    role: 'title',
    x: rightX,
    y: slide.kicker ? 366 : 332,
    w: rightW,
    h: 230,
    text: slide.title ?? '',
    fontSize: 78,
    fontWeight: 300,
    fontFamily: 'heading',
    color: '#FFFFFF',
    lineHeight: 1.08,
    maxLines: 3,
  });

  const sub = slide.subtitle || (slide.paragraphs ?? []).join(' ');
  if (sub) {
    boxes.push({
      kind: 'text',
      role: 'subtitle',
      x: rightX,
      y: 620,
      w: rightW,
      h: 120,
      text: sub,
      fontSize: 31,
      fontWeight: 400,
      color: th.onDark,
      lineHeight: 1.38,
      maxLines: 3,
    });
  }

  boxes.push(...matFooter(ctx, th, hairX, ctx.deck?.event || ctx.deck?.title || ctx.profile.name));

  return {
    ground: isCleanMaster ? 'light' : 'dark',
    backgroundColor: matBg,
    backgroundCss: th.dark ? th.groundCss : matBg,
    boxes,
  };
}

/** 4. Bullets / talking points slide: open editorial canvas with vertical accent bars and crisp hairlines. */
export function buildBulletsSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const boxes = [...innerChrome(slide, ctx, th)];

  let topY = 228;
  const lead = slide.subtitle || (slide.paragraphs ?? [])[0] || '';
  if (lead) {
    boxes.push({
      kind: 'text',
      role: 'lead',
      x: SAFE_MARGIN,
      y: topY,
      w: CONTENT_WIDTH,
      h: 80,
      text: lead,
      fontSize: 29,
      fontWeight: 600,
      color: th.muted,
      lineHeight: 1.35,
      maxLines: 2,
    });
    topY += 96;
  }

  const items = (slide.bullets?.length ? slide.bullets : slide.paragraphs?.slice(lead ? 1 : 0) ?? []).slice(0, 6);
  if (items.length) {
    const availH = SLIDE_HEIGHT - FOOTER_HEIGHT - topY - 48;
    const rowH = Math.min(168, Math.floor(availH / items.length));
    const blockH = rowH * items.length;
    const startY = topY + Math.round((availH - blockH) / 2);

    items.forEach((item, idx) => {
      const y = startY + idx * rowH;
      if (idx > 0) {
        boxes.push({ kind: 'line', x: SAFE_MARGIN, y, w: CONTENT_WIDTH, h: 1, stroke: th.hair });
      }
      boxes.push({
        kind: 'rect',
        x: SAFE_MARGIN,
        y: y + Math.round((rowH - 44) / 2),
        w: 6,
        h: 44,
        fill: th.dark ? th.hairline : th.matBg,
        radius: 3,
      });
      boxes.push({
        kind: 'text',
        role: `bullet-idx-${idx + 1}`,
        x: SAFE_MARGIN + 26,
        y: y + Math.round((rowH - 48) / 2),
        w: 72,
        h: 48,
        text: String(idx + 1).padStart(2, '0'),
        fontSize: 28,
        fontWeight: 700,
        fontFamily: 'heading',
        color: th.accent,
        valign: 'middle',
        checkFit: false,
      });
      boxes.push({
        kind: 'text',
        role: `bullet-${idx + 1}`,
        x: SAFE_MARGIN + 112,
        y: y + 14,
        w: CONTENT_WIDTH - 112,
        h: rowH - 28,
        text: item,
        fontSize: items.length >= 5 ? 29 : 32,
        fontWeight: 400,
        color: th.ink,
        valign: 'middle',
        lineHeight: 1.32,
        maxLines: 3,
      });
    });
  }

  return {
    ground: th.dark ? 'dark' : 'light',
    backgroundColor: th.ground,
    backgroundCss: th.groundCss,
    boxes,
  };
}

/** 5. Two-column comparison slide: open editorial left column + subtle brand-tinted right column. */
export function buildTwoColumnSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const boxes = [...innerChrome(slide, ctx, th)];

  const cols = slide.columns?.length ? slide.columns.slice(0, 2) : [{ heading: 'Overview', bullets: slide.bullets ?? [] }];
  const gap = 72;
  const colW = Math.floor((CONTENT_WIDTH - gap) / 2);
  const topY = 240;
  const colH = SLIDE_HEIGHT - FOOTER_HEIGHT - topY - 56;

  cols.forEach((col, idx) => {
    const cx = SAFE_MARGIN + idx * (colW + gap);
    const isRight = idx === 1;
    const ruleColor = isRight ? th.bandAccent : (th.dark ? th.hairline : th.matBg);

    if (isRight) {
      boxes.push({ kind: 'rect', x: cx - 32, y: topY - 12, w: colW + 48, h: colH + 24, fill: th.surface, radius: 14 });
    }
    boxes.push({ kind: 'rect', x: cx, y: topY, w: 120, h: 6, fill: ruleColor, radius: 3 });

    let yCursor = topY + 28;
    if (col.heading) {
      boxes.push({
        kind: 'text',
        role: `col-heading-${idx + 1}`,
        x: cx,
        y: yCursor,
        w: colW - 16,
        h: 58,
        text: col.heading,
        fontSize: 35,
        fontWeight: 700,
        fontFamily: 'heading',
        color: th.titleInk,
        lineHeight: 1.18,
        maxLines: 2,
      });
      yCursor += 74;
    }

    if (col.bullets?.length) {
      boxes.push({
        kind: 'bullets',
        role: `col-bullets-${idx + 1}`,
        x: cx,
        y: yCursor,
        w: colW - 16,
        h: topY + colH - yCursor,
        items: col.bullets.slice(0, 6),
        fontSize: 28,
        fontWeight: 400,
        color: th.ink,
        bulletColor: ruleColor,
        lineHeight: 1.42,
        itemGap: 26,
      });
    } else if (col.paragraphs?.length) {
      boxes.push({
        kind: 'text',
        role: `col-body-${idx + 1}`,
        x: cx,
        y: yCursor,
        w: colW - 16,
        h: topY + colH - yCursor,
        text: col.paragraphs.join('\n\n'),
        fontSize: 28,
        fontWeight: 400,
        color: th.ink,
        lineHeight: 1.45,
      });
    }
  });

  return {
    ground: th.dark ? 'dark' : 'light',
    backgroundColor: th.ground,
    backgroundCss: th.groundCss,
    boxes,
  };
}

/** 6. Image + text split slide: framed rounded-corner photography (matching slide1.png) paired with open editorial copy. */
export function buildImageTextSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const contentH = SLIDE_HEIGHT - FOOTER_HEIGHT;
  const imgLeft = slide.imagePosition === 'left';
  const imgW = 860;
  const imgX = imgLeft ? 56 : SLIDE_WIDTH - imgW - 56;
  const txtX = imgLeft ? imgX + imgW + 76 : SAFE_MARGIN;
  const txtW = SLIDE_WIDTH - imgW - 56 - 76 - SAFE_MARGIN;
  const boxes = [];

  const imgKey = slide.image?.src?.startsWith('slot:') ? slide.image.src.slice(5).trim() : null;
  const deckDef = imgKey ? ctx.deck?.images?.[imgKey] : null;
  const imgCaption = slide.image?.caption || (typeof deckDef === 'object' ? deckDef?.caption : '') || '';

  // Sleek brand mat strip behind the rounded photo frame
  boxes.push(resolveImageSlot(slide.image, ctx, {
    x: imgX,
    y: 64,
    w: imgW,
    h: contentH - (imgCaption ? 176 : 120),
    fit: 'cover',
    radius: 20,
    fallbackLabel: 'Upload slide visual',
  }));

  if (imgCaption) {
    boxes.push({
      kind: 'rect',
      x: imgX,
      y: contentH - 96,
      w: imgW,
      h: 52,
      fill: th.surface,
      radius: 10,
    });
    boxes.push({
      kind: 'text',
      role: 'caption',
      x: imgX + 20,
      y: contentH - 90,
      w: imgW - 40,
      h: 40,
      text: imgCaption,
      fontSize: 20,
      fontWeight: 600,
      color: th.muted,
      valign: 'middle',
      maxLines: 1,
    });
  }

  let yCursor = 96;
  const hasKicker = Boolean(slide.kicker);
  const titleText = slide.title ?? '';
  const twoLineTitle = titleText.length > 26;

  // Vertical brand accent rail beside kicker + title
  boxes.push({
    kind: 'rect',
    x: txtX,
    y: yCursor,
    w: 7,
    h: (hasKicker ? 44 : 0) + (twoLineTitle ? 132 : 70),
    fill: th.dark ? th.hairline : th.matBg,
    radius: 3,
  });

  if (hasKicker) {
    boxes.push({
      kind: 'text',
      role: 'kicker',
      x: txtX + 26,
      y: yCursor,
      w: txtW - 26,
      h: 32,
      text: slide.kicker,
      fontSize: 20,
      fontWeight: 700,
      color: th.dark ? th.accentAlt : th.accent,
      letterSpacing: 2.2,
      uppercase: true,
      maxLines: 1,
    });
    yCursor += 42;
  }

  boxes.push({
    kind: 'text',
    role: 'title',
    x: txtX + 26,
    y: yCursor,
    w: txtW - 26,
    h: twoLineTitle ? 136 : 74,
    text: titleText,
    fontSize: 50,
    fontWeight: 600,
    fontFamily: 'heading',
    color: th.titleInk,
    lineHeight: 1.12,
    maxLines: 2,
  });
  yCursor += (twoLineTitle ? 164 : 104);

  const lead = slide.subtitle || (slide.paragraphs ?? [])[0] || '';
  if (lead) {
    boxes.push({
      kind: 'text',
      role: 'lead',
      x: txtX,
      y: yCursor,
      w: txtW,
      h: slide.bullets?.length ? 128 : contentH - yCursor - 64,
      text: lead,
      fontSize: 28,
      fontWeight: 600,
      color: th.muted,
      lineHeight: 1.38,
    });
    yCursor += 144;
  }
  if (slide.bullets?.length) {
    boxes.push({
      kind: 'bullets',
      role: 'bullets',
      x: txtX,
      y: yCursor,
      w: txtW,
      h: contentH - yCursor - 56,
      items: slide.bullets.slice(0, 5),
      fontSize: 27,
      fontWeight: 400,
      color: th.ink,
      bulletColor: th.dark ? th.hairline : th.matBg,
      lineHeight: 1.4,
      itemGap: 24,
    });
  }

  boxes.push(...innerChrome(slide, ctx, th, { hideHeader: true }));

  return {
    ground: th.dark ? 'dark' : 'light',
    backgroundColor: th.ground,
    backgroundCss: th.groundCss,
    boxes,
  };
}

/** 7. Closing / Thank you slide: official IEEE Corporate frame-in-frame bookend matching slide1.png! */
export function buildClosingSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const isCleanMaster = !th.isSection && !th.dark;
  const matBg = th.dark ? th.deepPanel : th.matBg;
  const cardBg = th.dark ? th.surface : th.deepPanel;
  const hairX = 516;
  const cardH = 902;

  const qrSlot = ctx.assets?.qr?.src
    ? { src: ctx.assets.qr.src, alt: 'QR code' }
    : (slide.qr ?? ctx.deck?.qr);
  const hasQr = qrSlot !== undefined;

  const contactLines = [
    slide.contact || ctx.deck?.contact,
    slide.email || ctx.deck?.email,
    slide.web || ctx.deck?.web,
    ...(slide.bullets ?? []),
  ].filter(Boolean);

  const boxes = [];
  const leftCardW = hasQr ? 1236 : SLIDE_WIDTH - 112;

  // Left rounded deep architectural panel inside the mat (exact 902px frame matching cover)
  boxes.push({
    kind: 'rect',
    x: 56,
    y: 56,
    w: leftCardW,
    h: cardH,
    fill: cardBg,
    radius: 22,
  });

  // Signature piercing vertical hairline rule through top and bottom mat
  boxes.push({ kind: 'rect', x: hairX, y: 0, w: 3, h: 152, fill: th.hairline });
  boxes.push({ kind: 'rect', x: hairX, y: 890, w: 3, h: 190, fill: th.hairline });

  // Logo top-left
  boxes.push(...resolveLogoBox(ctx, 'dark', {
    x: 114,
    y: 112,
    w: 356,
    h: 68,
    allowLightBadge: isCleanMaster,
  }));

  boxes.push({
    kind: 'text',
    role: 'title',
    x: 114,
    y: 256,
    w: leftCardW - 120,
    h: 164,
    text: slide.title || 'Thank you',
    fontSize: 84,
    fontWeight: 300,
    fontFamily: 'heading',
    color: '#FFFFFF',
    lineHeight: 1.08,
    maxLines: 2,
  });

  const sub = slide.subtitle || (slide.paragraphs ?? []).join(' ') || 'Questions and discussion';
  boxes.push({
    kind: 'text',
    role: 'subtitle',
    x: 114,
    y: 432,
    w: leftCardW - 120,
    h: 100,
    text: sub,
    fontSize: 32,
    fontWeight: 400,
    color: th.onDark,
    lineHeight: 1.35,
    maxLines: 2,
  });

  if (contactLines.length) {
    boxes.push({ kind: 'line', x: 114, y: 576, w: leftCardW - 120, h: 1, stroke: th.hair });
    boxes.push({
      kind: 'bullets',
      role: 'contacts',
      x: 114,
      y: 614,
      w: leftCardW - 120,
      h: 250,
      items: contactLines.slice(0, 4),
      fontSize: 27,
      fontWeight: 600,
      color: '#FFFFFF',
      bulletColor: th.hairline,
      lineHeight: 1.4,
      itemGap: 18,
    });
  }

  // Right rounded white QR showcase card inside the mat
  if (hasQr) {
    const rx = 56 + leftCardW + 28;
    const rw = SLIDE_WIDTH - rx - 56;
    boxes.push({
      kind: 'rect',
      x: rx,
      y: 56,
      w: rw,
      h: cardH,
      fill: '#FFFFFF',
      radius: 22,
    });
    const qrSize = Math.min(rw - 96, 320);
    const qx = rx + Math.round((rw - qrSize) / 2);
    const qy = 56 + Math.round((cardH - qrSize - 80) / 2);
    boxes.push(resolveImageSlot(qrSlot, ctx, {
      x: qx,
      y: qy,
      w: qrSize,
      h: qrSize,
      fit: 'contain',
      radius: 8,
      fallbackLabel: 'Upload QR code',
    }));
    boxes.push({
      kind: 'text',
      role: 'qr-label',
      x: rx + 24,
      y: qy + qrSize + 28,
      w: rw - 48,
      h: 44,
      text: 'Scan to connect',
      fontSize: 23,
      fontWeight: 700,
      color: th.deepPanel,
      align: 'center',
      valign: 'middle',
      checkFit: false,
    });
  }

  boxes.push(...matFooter(ctx, th, hairX, ctx.deck?.event || ctx.deck?.title || ctx.profile.name));

  return {
    ground: isCleanMaster ? 'light' : 'dark',
    backgroundColor: matBg,
    backgroundCss: th.dark ? th.groundCss : matBg,
    boxes,
  };
}

export const CORE_LAYOUTS = {
  title: buildTitleSlide,
  agenda: buildAgendaSlide,
  section: buildSectionSlide,
  bullets: buildBulletsSlide,
  'two-column': buildTwoColumnSlide,
  'image-text': buildImageTextSlide,
  closing: buildClosingSlide,
};
