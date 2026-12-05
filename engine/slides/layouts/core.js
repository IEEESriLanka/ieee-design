// Core 7 slide layouts (Spec 7.9):
// title, agenda, section, bullets, two-column, image-text, closing.
// Plain ES module, pure SlideScene box-model output, no Node APIs.

import { CONTENT_WIDTH, SAFE_MARGIN, SLIDE_HEIGHT, SLIDE_WIDTH } from '../registry.js';
import { innerChrome, resolveImageSlot, resolveLogoBox, slideTheme } from './shared.js';

/** 1. Title slide (full identifier top-left, big display title, event/date/venue metadata). */
export function buildTitleSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { forceDark: true });
  const boxes = [];

  // Top accent bar + left vertical architectural stripe
  boxes.push({ kind: 'rect', x: 0, y: 0, w: SLIDE_WIDTH, h: 8, fill: th.accent });
  boxes.push({ kind: 'rect', x: 0, y: 8, w: 14, h: SLIDE_HEIGHT - 8, fill: th.isSection ? '#00629B' : '#00B5E2' });

  // Full identifier lockup top-left (Spec 7.9: identifier on the title slide)
  boxes.push(resolveLogoBox(ctx, 'dark', { x: SAFE_MARGIN, y: 68, w: 420, h: 66 }));

  // Event / unit badge top-right
  const topRight = ctx.deck?.event || ctx.deck?.unit || '';
  if (topRight) {
    boxes.push({
      kind: 'text',
      role: 'event',
      x: 920,
      y: 78,
      w: SLIDE_WIDTH - SAFE_MARGIN - 920,
      h: 46,
      text: topRight,
      fontSize: 24,
      fontWeight: 600,
      color: th.muted,
      align: 'right',
      valign: 'middle',
      maxLines: 2,
    });
  }

  // Accent bar above title
  boxes.push({ kind: 'rect', x: SAFE_MARGIN, y: 266, w: 120, h: 6, fill: th.accent, radius: 3 });

  if (slide.kicker || ctx.deck?.kicker) {
    boxes.push({
      kind: 'text',
      role: 'kicker',
      x: SAFE_MARGIN,
      y: 292,
      w: 1560,
      h: 36,
      text: slide.kicker || ctx.deck.kicker,
      fontSize: 22,
      fontWeight: 700,
      color: th.accent,
      letterSpacing: 2.2,
      uppercase: true,
      maxLines: 1,
    });
  }

  const titleTop = (slide.kicker || ctx.deck?.kicker) ? 344 : 298;
  boxes.push({
    kind: 'text',
    role: 'title',
    x: SAFE_MARGIN,
    y: titleTop,
    w: 1620,
    h: 276,
    text: slide.title || ctx.deck?.title || '',
    fontSize: 74,
    fontWeight: 700,
    fontFamily: 'heading',
    color: th.ink,
    lineHeight: 1.12,
    maxLines: 3,
  });

  const subtitle = slide.subtitle || ctx.deck?.subtitle || '';
  if (subtitle) {
    boxes.push({
      kind: 'text',
      role: 'subtitle',
      x: SAFE_MARGIN,
      y: titleTop + 286,
      w: 1460,
      h: 110,
      text: subtitle,
      fontSize: 32,
      fontWeight: 400,
      color: th.muted,
      lineHeight: 1.35,
      maxLines: 2,
    });
  }

  // Footer metadata card (date, venue, unit/speaker)
  const metaParts = [ctx.deck?.date, ctx.deck?.venue, ctx.deck?.unit].filter(Boolean);
  const footY = 890;
  boxes.push({ kind: 'line', x: SAFE_MARGIN, y: footY, w: CONTENT_WIDTH, h: 2, stroke: th.hair });
  if (metaParts.length) {
    boxes.push({
      kind: 'text',
      role: 'metadata',
      x: SAFE_MARGIN,
      y: footY + 26,
      w: 1440,
      h: 64,
      text: metaParts.join('   ·   '),
      fontSize: 24,
      fontWeight: 600,
      color: th.muted,
      valign: 'middle',
      maxLines: 2,
    });
  }
  boxes.push({
    kind: 'text',
    role: 'slide-count',
    x: SLIDE_WIDTH - SAFE_MARGIN - 200,
    y: footY + 26,
    w: 200,
    h: 64,
    text: `${ctx.total} ${ctx.total === 1 ? 'slide' : 'slides'}`,
    fontSize: 22,
    fontWeight: 700,
    color: th.accent,
    align: 'right',
    valign: 'middle',
    checkFit: false,
  });

  return {
    ground: 'dark',
    backgroundColor: th.ground,
    backgroundCss: th.groundCss,
    boxes,
  };
}

/** 2. Agenda slide (up to 6 numbered cards in 1 or 2 columns). */
export function buildAgendaSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment);
  const boxes = [...innerChrome(slide, ctx, th)];
  const items = (slide.items?.length ? slide.items : (slide.bullets ?? []).map((t) => ({ label: '', text: t, detail: '' }))).slice(0, 6);

  const twoCols = items.length > 4;
  const cols = twoCols ? 2 : 1;
  const rows = Math.ceil(items.length / cols) || 1;
  const gapX = 36;
  const gapY = 24;
  const topY = 216;
  const availH = 768;
  const cardW = twoCols ? Math.floor((CONTENT_WIDTH - gapX) / 2) : CONTENT_WIDTH;
  const cardH = Math.min(168, Math.floor((availH - gapY * (rows - 1)) / rows));

  items.forEach((item, idx) => {
    const col = twoCols ? Math.floor(idx / rows) : 0;
    const row = twoCols ? idx % rows : idx;
    const cx = SAFE_MARGIN + col * (cardW + gapX);
    const cy = topY + row * (cardH + gapY);

    boxes.push({ kind: 'rect', x: cx, y: cy, w: cardW, h: cardH, fill: th.card, stroke: th.cardBorder, strokeWidth: 2, radius: 14 });
    boxes.push({ kind: 'rect', x: cx, y: cy, w: 10, h: cardH, fill: th.accent, radius: 4 });

    // Number badge
    const badgeSize = 60;
    const badgeY = cy + Math.round((cardH - badgeSize) / 2);
    boxes.push({ kind: 'rect', x: cx + 28, y: badgeY, w: badgeSize, h: badgeSize, fill: th.pillBg, radius: 12 });
    boxes.push({
      kind: 'text',
      role: `agenda-num-${idx + 1}`,
      x: cx + 28,
      y: badgeY,
      w: badgeSize,
      h: badgeSize,
      text: String(idx + 1).padStart(2, '0'),
      fontSize: 24,
      fontWeight: 700,
      color: th.pillInk,
      align: 'center',
      valign: 'middle',
      checkFit: false,
    });

    const textX = cx + 112;
    const textW = cardW - 144;
    if (item.label) {
      boxes.push({
        kind: 'text',
        role: `agenda-label-${idx + 1}`,
        x: textX,
        y: cy + 20,
        w: textW,
        h: 30,
        text: item.label,
        fontSize: 20,
        fontWeight: 700,
        color: th.accent,
        maxLines: 1,
      });
      boxes.push({
        kind: 'text',
        role: `agenda-text-${idx + 1}`,
        x: textX,
        y: cy + 54,
        w: textW,
        h: cardH - 68,
        text: item.detail ? `${item.text} - ${item.detail}` : item.text,
        fontSize: twoCols ? 25 : 28,
        fontWeight: 600,
        color: th.ink,
        lineHeight: 1.25,
        maxLines: 2,
      });
    } else {
      boxes.push({
        kind: 'text',
        role: `agenda-text-${idx + 1}`,
        x: textX,
        y: cy + 16,
        w: textW,
        h: cardH - 32,
        text: item.text,
        fontSize: twoCols ? 26 : 30,
        fontWeight: 600,
        color: th.ink,
        valign: 'middle',
        lineHeight: 1.25,
        maxLines: 2,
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

/** 3. Section divider slide (always dramatic dark ground, big chapter numeral, accent bar). */
export function buildSectionSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { forceDark: true });
  const boxes = [...innerChrome(slide, ctx, th, { hideHeader: true })];

  // Giant chapter numeral
  if (slide.number) {
    boxes.push({
      kind: 'text',
      role: 'section-number',
      x: SAFE_MARGIN,
      y: 180,
      w: 420,
      h: 150,
      text: String(slide.number),
      fontSize: 124,
      fontWeight: 700,
      fontFamily: 'heading',
      color: th.accent,
      lineHeight: 1.0,
      checkFit: false,
    });
  }

  const ruleY = slide.number ? 356 : 310;
  boxes.push({ kind: 'rect', x: SAFE_MARGIN, y: ruleY, w: 128, h: 6, fill: th.accent, radius: 3 });

  if (slide.kicker) {
    boxes.push({
      kind: 'text',
      role: 'kicker',
      x: SAFE_MARGIN,
      y: ruleY + 28,
      w: 1560,
      h: 36,
      text: slide.kicker,
      fontSize: 22,
      fontWeight: 700,
      color: th.accentAlt,
      letterSpacing: 2,
      uppercase: true,
      maxLines: 1,
    });
  }

  const titleY = slide.kicker ? ruleY + 76 : ruleY + 34;
  boxes.push({
    kind: 'text',
    role: 'title',
    x: SAFE_MARGIN,
    y: titleY,
    w: 1620,
    h: 220,
    text: slide.title ?? '',
    fontSize: 68,
    fontWeight: 700,
    fontFamily: 'heading',
    color: th.ink,
    lineHeight: 1.14,
    maxLines: 3,
  });

  const sub = slide.subtitle || (slide.paragraphs ?? []).join(' ');
  if (sub) {
    boxes.push({
      kind: 'text',
      role: 'subtitle',
      x: SAFE_MARGIN,
      y: titleY + 230,
      w: 1420,
      h: 120,
      text: sub,
      fontSize: 30,
      fontWeight: 400,
      color: th.muted,
      lineHeight: 1.38,
      maxLines: 3,
    });
  }

  return {
    ground: 'dark',
    backgroundColor: th.ground,
    backgroundCss: th.groundCss,
    boxes,
  };
}

/** 4. Title and bullets slide (clean hairline container card with concise bullets). */
export function buildBulletsSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment);
  const boxes = [...innerChrome(slide, ctx, th)];

  boxes.push({
    kind: 'rect',
    x: SAFE_MARGIN,
    y: 210,
    w: CONTENT_WIDTH,
    h: 774,
    fill: th.card,
    stroke: th.cardBorder,
    strokeWidth: 2,
    radius: 18,
  });
  boxes.push({
    kind: 'rect',
    x: SAFE_MARGIN,
    y: 210,
    w: CONTENT_WIDTH,
    h: 8,
    fill: th.accent,
    radius: 4,
  });

  let bodyTop = 264;
  const lead = slide.subtitle || (slide.paragraphs ?? [])[0] || '';
  if (lead) {
    boxes.push({
      kind: 'text',
      role: 'lead',
      x: SAFE_MARGIN + 52,
      y: bodyTop,
      w: CONTENT_WIDTH - 104,
      h: 92,
      text: lead,
      fontSize: 28,
      fontWeight: 600,
      color: th.muted,
      lineHeight: 1.35,
      maxLines: 2,
    });
    bodyTop += 108;
  }

  const items = slide.bullets?.length ? slide.bullets : (slide.paragraphs ?? []).slice(lead ? 1 : 0);
  if (items.length) {
    boxes.push({
      kind: 'bullets',
      role: 'bullets',
      x: SAFE_MARGIN + 52,
      y: bodyTop,
      w: CONTENT_WIDTH - 104,
      h: 950 - bodyTop,
      items,
      fontSize: items.length > 5 ? 27 : 31,
      fontWeight: 400,
      color: th.ink,
      bulletColor: th.accent,
      lineHeight: 1.36,
      itemGap: items.length > 5 ? 18 : 26,
    });
  }

  return {
    ground: th.dark ? 'dark' : 'light',
    backgroundColor: th.ground,
    backgroundCss: th.groundCss,
    boxes,
  };
}

/** 5. Two-column slide (two balanced hairline cards with column headings and points). */
export function buildTwoColumnSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment);
  const boxes = [...innerChrome(slide, ctx, th)];
  const cols = (slide.columns?.length ? slide.columns : [
    { heading: 'Column 1', bullets: slide.bullets?.slice(0, Math.ceil((slide.bullets?.length ?? 0) / 2)) ?? [], paragraphs: [] },
    { heading: 'Column 2', bullets: slide.bullets?.slice(Math.ceil((slide.bullets?.length ?? 0) / 2)) ?? [], paragraphs: [] },
  ]).slice(0, 2);

  const gap = 44;
  const colW = Math.floor((CONTENT_WIDTH - gap) / 2);
  const cardY = 212;
  const cardH = 770;

  cols.forEach((col, i) => {
    const cx = SAFE_MARGIN + i * (colW + gap);
    boxes.push({ kind: 'rect', x: cx, y: cardY, w: colW, h: cardH, fill: th.card, stroke: th.cardBorder, strokeWidth: 2, radius: 18 });
    boxes.push({ kind: 'rect', x: cx, y: cardY, w: colW, h: 8, fill: i === 0 ? th.accent : th.accentAlt, radius: 4 });

    let yCursor = cardY + 38;
    if (col.heading) {
      boxes.push({
        kind: 'text',
        role: `column-${i + 1}-heading`,
        x: cx + 40,
        y: yCursor,
        w: colW - 80,
        h: 58,
        text: col.heading,
        fontSize: 34,
        fontWeight: 700,
        fontFamily: 'heading',
        color: th.ink,
        lineHeight: 1.2,
        maxLines: 2,
      });
      yCursor += 74;
      boxes.push({ kind: 'line', x: cx + 40, y: yCursor, w: colW - 80, h: 2, stroke: th.hair });
      yCursor += 26;
    }

    if (col.paragraphs?.length) {
      boxes.push({
        kind: 'text',
        role: `column-${i + 1}-text`,
        x: cx + 40,
        y: yCursor,
        w: colW - 80,
        h: col.bullets?.length ? 120 : cardY + cardH - yCursor - 32,
        text: col.paragraphs.join('\n\n'),
        fontSize: 26,
        fontWeight: 400,
        color: th.muted,
        lineHeight: 1.38,
      });
      yCursor += 132;
    }

    if (col.bullets?.length) {
      boxes.push({
        kind: 'bullets',
        role: `column-${i + 1}-bullets`,
        x: cx + 40,
        y: yCursor,
        w: colW - 80,
        h: cardY + cardH - yCursor - 32,
        items: col.bullets,
        fontSize: 26,
        fontWeight: 400,
        color: th.ink,
        bulletColor: i === 0 ? th.accent : th.accentAlt,
        lineHeight: 1.38,
        itemGap: 20,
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

/** 6. Image and text slide (52/48 split with framed image card + bullets/copy). */
export function buildImageTextSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment);
  const boxes = [...innerChrome(slide, ctx, th)];
  const imgLeft = slide.imagePosition === 'left';

  const gap = 48;
  const imgW = 840;
  const txtW = CONTENT_WIDTH - imgW - gap; // 872
  const topY = 212;
  const boxH = 770;

  const imgX = imgLeft ? SAFE_MARGIN : SAFE_MARGIN + txtW + gap;
  const txtX = imgLeft ? SAFE_MARGIN + imgW + gap : SAFE_MARGIN;

  // Image frame card
  boxes.push({ kind: 'rect', x: imgX, y: topY, w: imgW, h: boxH, fill: th.card, stroke: th.cardBorder, strokeWidth: 2, radius: 18 });
  const imgCaption = (typeof slide.image === 'object' ? slide.image?.caption : '') || '';
  const innerImgH = imgCaption ? boxH - 80 : boxH - 28;
  boxes.push(resolveImageSlot(slide.image, ctx, {
    x: imgX + 14,
    y: topY + 14,
    w: imgW - 28,
    h: innerImgH,
    fit: 'cover',
    radius: 12,
    fallbackLabel: 'Upload slide image',
  }));
  if (imgCaption) {
    boxes.push({
      kind: 'text',
      role: 'caption',
      x: imgX + 24,
      y: topY + boxH - 54,
      w: imgW - 48,
      h: 40,
      text: imgCaption,
      fontSize: 19,
      fontWeight: 600,
      color: th.muted,
      valign: 'middle',
      maxLines: 1,
    });
  }

  // Copy card
  boxes.push({ kind: 'rect', x: txtX, y: topY, w: txtW, h: boxH, fill: th.card, stroke: th.cardBorder, strokeWidth: 2, radius: 18 });
  boxes.push({ kind: 'rect', x: txtX, y: topY, w: txtW, h: 8, fill: th.accent, radius: 4 });

  let yCursor = topY + 42;
  const lead = slide.subtitle || (slide.paragraphs ?? [])[0] || '';
  if (lead) {
    boxes.push({
      kind: 'text',
      role: 'lead',
      x: txtX + 40,
      y: yCursor,
      w: txtW - 80,
      h: slide.bullets?.length ? 140 : boxH - 84,
      text: lead,
      fontSize: 28,
      fontWeight: 600,
      color: th.ink,
      lineHeight: 1.38,
    });
    yCursor += 156;
  }
  if (slide.bullets?.length) {
    boxes.push({
      kind: 'bullets',
      role: 'bullets',
      x: txtX + 40,
      y: yCursor,
      w: txtW - 80,
      h: topY + boxH - yCursor - 36,
      items: slide.bullets,
      fontSize: 27,
      fontWeight: 400,
      color: th.ink,
      bulletColor: th.accent,
      lineHeight: 1.36,
      itemGap: 20,
    });
  }

  return {
    ground: th.dark ? 'dark' : 'light',
    backgroundColor: th.ground,
    backgroundCss: th.groundCss,
    boxes,
  };
}

/** 7. Closing / Thank you and contact slide (dark ground, contact card, optional QR code). */
export function buildClosingSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { forceDark: true });
  const boxes = [...innerChrome(slide, ctx, th, { hideHeader: true })];

  // Identifier top-left
  boxes.push(resolveLogoBox(ctx, 'dark', { x: SAFE_MARGIN, y: 68, w: 380, h: 60 }));
  boxes.push({ kind: 'rect', x: SAFE_MARGIN, y: 244, w: 120, h: 6, fill: th.accent, radius: 3 });

  const qrSlot = slide.qr ?? ctx.deck?.qr;
  const hasQr = qrSlot !== undefined;
  const leftW = hasQr ? 1240 : 1620;

  boxes.push({
    kind: 'text',
    role: 'title',
    x: SAFE_MARGIN,
    y: 278,
    w: leftW,
    h: 190,
    text: slide.title || 'Thank you',
    fontSize: 78,
    fontWeight: 700,
    fontFamily: 'heading',
    color: th.ink,
    lineHeight: 1.1,
    maxLines: 2,
  });

  const sub = slide.subtitle || (slide.paragraphs ?? []).join(' ') || 'Questions and discussion';
  boxes.push({
    kind: 'text',
    role: 'subtitle',
    x: SAFE_MARGIN,
    y: 484,
    w: leftW,
    h: 100,
    text: sub,
    fontSize: 32,
    fontWeight: 400,
    color: th.muted,
    lineHeight: 1.35,
    maxLines: 2,
  });

  // Contact details card
  const contactLines = [
    slide.contact || ctx.deck?.contact,
    slide.email || ctx.deck?.email,
    slide.web || ctx.deck?.web,
    ...(slide.bullets ?? []),
  ].filter(Boolean);

  if (contactLines.length) {
    boxes.push({
      kind: 'rect',
      x: SAFE_MARGIN,
      y: 636,
      w: leftW,
      h: 280,
      fill: th.card,
      stroke: th.cardBorder,
      strokeWidth: 2,
      radius: 18,
    });
    boxes.push({
      kind: 'bullets',
      role: 'contacts',
      x: SAFE_MARGIN + 40,
      y: 672,
      w: leftW - 80,
      h: 210,
      items: contactLines.slice(0, 4),
      fontSize: 28,
      fontWeight: 600,
      color: th.ink,
      bulletColor: th.accent,
      lineHeight: 1.35,
      itemGap: 18,
    });
  }

  if (hasQr) {
    const qx = SLIDE_WIDTH - SAFE_MARGIN - 340;
    const qy = 560;
    boxes.push({ kind: 'rect', x: qx, y: qy, w: 340, h: 356, fill: '#FFFFFF', stroke: th.accent, strokeWidth: 3, radius: 18 });
    boxes.push(resolveImageSlot(qrSlot, ctx, {
      x: qx + 30,
      y: qy + 24,
      w: 280,
      h: 280,
      fit: 'contain',
      radius: 8,
      fallbackLabel: 'Upload QR code',
    }));
    boxes.push({
      kind: 'text',
      role: 'qr-label',
      x: qx + 16,
      y: qy + 312,
      w: 308,
      h: 32,
      text: 'Scan to connect',
      fontSize: 18,
      fontWeight: 700,
      color: '#002855',
      align: 'center',
      valign: 'middle',
      checkFit: false,
    });
  }

  return {
    ground: 'dark',
    backgroundColor: th.ground,
    backgroundCss: th.groundCss,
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
