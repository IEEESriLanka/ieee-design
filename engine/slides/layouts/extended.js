// Remaining 6 slide layouts (Spec 7.9):
// full-image, stats, quote, people, timeline, partners.
// Plain ES module, pure SlideScene box-model output, 100% opaque colours, no Node APIs.

import { CONTENT_WIDTH, FOOTER_HEIGHT, MAX_SLIDE_PARTNERS, MAX_SLIDE_PEOPLE, SAFE_MARGIN, SLIDE_HEIGHT, SLIDE_WIDTH } from '../registry.js';
import { innerChrome, resolveImageSlot, resolveLogoBox, slideTheme } from './shared.js';

/** 8. Full-bleed image slide with a 100% opaque dark caption band at the bottom. */
export function buildFullImageSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { forceDark: true });
  const boxes = [];

  // Full-bleed photo covering the slide above the opaque caption band
  const bandH = 264;
  const bandY = SLIDE_HEIGHT - bandH;
  boxes.push(resolveImageSlot(slide.image, ctx, {
    x: 0,
    y: 0,
    w: SLIDE_WIDTH,
    h: bandY,
    fit: 'cover',
    radius: 0,
    fallbackLabel: 'Upload full-bleed slide image',
  }));

  // Top accent ribbon
  boxes.push({ kind: 'rect', x: 0, y: 0, w: SLIDE_WIDTH, h: 6, fill: th.accent });

  // Solid opaque caption band (never rgba or transparent)
  boxes.push({ kind: 'rect', x: 0, y: bandY, w: SLIDE_WIDTH, h: bandH, fill: th.ground });
  boxes.push({ kind: 'rect', x: 0, y: bandY, w: SLIDE_WIDTH, h: 6, fill: th.accent });

  if (slide.kicker) {
    boxes.push({
      kind: 'text',
      role: 'kicker',
      x: SAFE_MARGIN,
      y: bandY + 24,
      w: CONTENT_WIDTH - 240,
      h: 28,
      text: slide.kicker,
      fontSize: 18,
      fontWeight: 700,
      color: th.accent,
      letterSpacing: 1.8,
      uppercase: true,
      maxLines: 1,
    });
  }

  const titleY = slide.kicker ? bandY + 58 : bandY + 34;
  boxes.push({
    kind: 'text',
    role: 'title',
    x: SAFE_MARGIN,
    y: titleY,
    w: CONTENT_WIDTH - 260,
    h: 64,
    text: slide.title ?? '',
    fontSize: 44,
    fontWeight: 700,
    fontFamily: 'heading',
    color: th.ink,
    lineHeight: 1.15,
    maxLines: 1,
  });

  const caption = slide.subtitle || (slide.paragraphs ?? []).join(' ') || (slide.bullets ?? []).join(' · ');
  if (caption) {
    boxes.push({
      kind: 'text',
      role: 'caption',
      x: SAFE_MARGIN,
      y: titleY + 68,
      w: CONTENT_WIDTH - 260,
      h: 68,
      text: caption,
      fontSize: 24,
      fontWeight: 400,
      color: th.muted,
      lineHeight: 1.35,
      maxLines: 2,
    });
  }

  // Footer mark & slide number on right of caption band
  boxes.push(resolveLogoBox(ctx, 'dark', { x: SLIDE_WIDTH - SAFE_MARGIN - 240, y: bandY + 42, w: 240, h: 36, small: true }));
  const pageLabel = `${String(ctx.index + 1).padStart(2, '0')} / ${String(ctx.total).padStart(2, '0')}`;
  boxes.push({
    kind: 'text',
    role: 'slide-number',
    x: SLIDE_WIDTH - SAFE_MARGIN - 120,
    y: bandY + 196,
    w: 120,
    h: 32,
    text: pageLabel,
    fontSize: 18,
    fontWeight: 700,
    color: th.accent,
    align: 'right',
    valign: 'middle',
    checkFit: false,
  });

  return {
    ground: 'dark',
    backgroundColor: th.ground,
    backgroundCss: th.ground,
    boxes,
  };
}

/** 9. Big numbers / statistics slide (2 to 4 metric cards). */
export function buildStatsSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment);
  const boxes = [...innerChrome(slide, ctx, th)];
  const stats = (slide.stats?.length ? slide.stats : [{ value: '0', label: 'Metric', detail: '' }]).slice(0, 4);

  const count = stats.length;
  const gap = 32;
  const cardW = Math.floor((CONTENT_WIDTH - gap * (count - 1)) / count);
  const cardY = slide.subtitle ? 290 : 250;
  const cardH = slide.subtitle ? 640 : 680;

  if (slide.subtitle) {
    boxes.push({
      kind: 'text',
      role: 'subtitle',
      x: SAFE_MARGIN,
      y: 204,
      w: CONTENT_WIDTH,
      h: 64,
      text: slide.subtitle,
      fontSize: 26,
      fontWeight: 400,
      color: th.muted,
      lineHeight: 1.3,
      maxLines: 2,
    });
  }

  stats.forEach((st, idx) => {
    const cx = SAFE_MARGIN + idx * (cardW + gap);
    const featured = idx === 0 && !th.dark;
    const bg = featured ? '#00629B' : th.card;
    const border = featured ? '#00629B' : th.cardBorder;
    const numColor = featured ? '#FFFFFF' : th.accent;
    const labelColor = featured ? '#FFFFFF' : th.ink;
    const detailColor = featured ? '#E3F0F7' : th.muted;

    boxes.push({ kind: 'rect', x: cx, y: cardY, w: cardW, h: cardH, fill: bg, stroke: border, strokeWidth: 2, radius: 18 });
    boxes.push({ kind: 'rect', x: cx, y: cardY, w: cardW, h: 10, fill: featured ? (th.isSection ? '#D4A84B' : '#00B5E2') : th.accent, radius: 4 });

    boxes.push({
      kind: 'text',
      role: `stat-value-${idx + 1}`,
      x: cx + 32,
      y: cardY + 92,
      w: cardW - 64,
      h: 132,
      text: st.value,
      fontSize: count >= 4 ? 72 : 88,
      fontWeight: 700,
      fontFamily: 'heading',
      color: numColor,
      lineHeight: 1.08,
      maxLines: 1,
    });

    boxes.push({ kind: 'line', x: cx + 32, y: cardY + 250, w: 96, h: 4, stroke: featured ? '#FFFFFF' : th.accent });

    boxes.push({
      kind: 'text',
      role: `stat-label-${idx + 1}`,
      x: cx + 32,
      y: cardY + 286,
      w: cardW - 64,
      h: 92,
      text: st.label,
      fontSize: count >= 4 ? 26 : 30,
      fontWeight: 700,
      color: labelColor,
      lineHeight: 1.25,
      maxLines: 2,
    });

    if (st.detail) {
      boxes.push({
        kind: 'text',
        role: `stat-detail-${idx + 1}`,
        x: cx + 32,
        y: cardY + 394,
        w: cardW - 64,
        h: cardH - 426,
        text: st.detail,
        fontSize: 22,
        fontWeight: 400,
        color: detailColor,
        lineHeight: 1.38,
        maxLines: 4,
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

/** 10. Quote slide (statement card with accent vertical rule, large quote, attribution). */
export function buildQuoteSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment);
  const boxes = [...innerChrome(slide, ctx, th)];

  const cardY = 230;
  const cardH = 710;
  boxes.push({ kind: 'rect', x: SAFE_MARGIN, y: cardY, w: CONTENT_WIDTH, h: cardH, fill: th.card, stroke: th.cardBorder, strokeWidth: 2, radius: 22 });
  boxes.push({ kind: 'rect', x: SAFE_MARGIN + 56, y: cardY + 64, w: 10, h: cardH - 128, fill: th.accent, radius: 5 });

  // Decorative quotation glyph
  boxes.push({
    kind: 'text',
    role: 'quote-mark',
    x: SAFE_MARGIN + 104,
    y: cardY + 52,
    w: 120,
    h: 96,
    text: '"',
    fontSize: 108,
    fontWeight: 700,
    fontFamily: 'heading',
    color: th.accent,
    lineHeight: 1,
    checkFit: false,
  });

  const quoteText = slide.quote || (slide.paragraphs ?? []).join(' ') || slide.title || '';
  boxes.push({
    kind: 'text',
    role: 'quote',
    x: SAFE_MARGIN + 104,
    y: cardY + 146,
    w: CONTENT_WIDTH - 190,
    h: 340,
    text: quoteText,
    fontSize: 42,
    fontWeight: 600,
    fontFamily: 'heading',
    color: th.ink,
    lineHeight: 1.36,
    maxLines: 5,
  });

  if (slide.attribution || slide.role) {
    boxes.push({ kind: 'line', x: SAFE_MARGIN + 104, y: cardY + 528, w: 180, h: 3, stroke: th.accent });
    if (slide.attribution) {
      boxes.push({
        kind: 'text',
        role: 'attribution',
        x: SAFE_MARGIN + 104,
        y: cardY + 552,
        w: CONTENT_WIDTH - 190,
        h: 46,
        text: slide.attribution,
        fontSize: 30,
        fontWeight: 700,
        color: th.ink,
        maxLines: 1,
      });
    }
    if (slide.role) {
      boxes.push({
        kind: 'text',
        role: 'attribution-role',
        x: SAFE_MARGIN + 104,
        y: cardY + 604,
        w: CONTENT_WIDTH - 190,
        h: 42,
        text: slide.role,
        fontSize: 24,
        fontWeight: 400,
        color: th.muted,
        maxLines: 1,
      });
    }
  }

  return {
    ground: th.dark ? 'dark' : 'light',
    backgroundColor: th.ground,
    backgroundCss: th.groundCss,
    boxes,
  };
}

/** 11. Speakers / people grid (2 to 6 cards; Section ExCom gradient, Master circular portraits). */
export function buildPeopleSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment);
  const boxes = [...innerChrome(slide, ctx, th)];
  const roster = (slide.people?.length ? slide.people : ctx.deck?.speakers ?? []).slice(0, MAX_SLIDE_PEOPLE);
  const count = roster.length || 1;

  const cols = count <= 3 ? count : count === 4 ? 4 : 3;
  const rows = Math.ceil(count / cols);
  const gapX = 28;
  const gapY = 26;
  const topY = 212;
  const availH = 772;
  const cardW = Math.floor((CONTENT_WIDTH - gapX * (cols - 1)) / cols);
  const cardH = Math.floor((availH - gapY * (rows - 1)) / rows);

  roster.forEach((person, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = SAFE_MARGIN + col * (cardW + gapX);
    const cy = topY + row * (cardH + gapY);

    boxes.push({ kind: 'rect', x: cx, y: cy, w: cardW, h: cardH, fill: th.card, stroke: th.cardBorder, strokeWidth: 2, radius: 16 });

    // Resolve portrait from slide or deck speakers assets
    const rawPhoto = person.photo;
    const photoAssetKey = slide.people?.length ? `slides[${ctx.index}].people[${idx}]` : `speakers[${idx}]`;
    const slotOverride = ctx.assets?.[photoAssetKey]?.src
      ? { src: ctx.assets[photoAssetKey].src, alt: person.name }
      : rawPhoto;

    if (rows === 1) {
      // Tall portrait card (2, 3, or 4 across)
      const photoH = Math.round(cardH * 0.56);
      if (th.isSection) {
        boxes.push({ kind: 'rect', x: cx + 12, y: cy + 12, w: cardW - 24, h: photoH, fill: th.excomSolid, gradient: th.excomGrad, radius: 12 });
        boxes.push(resolveImageSlot(slotOverride, ctx, {
          x: cx + 12,
          y: cy + 12,
          w: cardW - 24,
          h: photoH,
          fit: 'contain',
          radius: 12,
          fallbackLabel: person.name || `Speaker ${idx + 1}`,
        }));
      } else {
        const size = Math.min(cardW - 80, photoH - 20, 240);
        const px = cx + Math.round((cardW - size) / 2);
        const py = cy + Math.round((photoH - size) / 2) + 12;
        boxes.push(resolveImageSlot(slotOverride, ctx, {
          x: px,
          y: py,
          w: size,
          h: size,
          fit: 'cover',
          shape: 'circle',
          stroke: th.accent,
          strokeWidth: 4,
          fallbackLabel: person.name || `Speaker ${idx + 1}`,
        }));
      }

      const infoY = cy + photoH + 30;
      boxes.push({
        kind: 'text',
        role: `person-name-${idx + 1}`,
        x: cx + 24,
        y: infoY,
        w: cardW - 48,
        h: 72,
        text: person.name ?? '',
        fontSize: count === 4 ? 26 : 30,
        fontWeight: 700,
        fontFamily: 'heading',
        color: th.ink,
        align: 'center',
        lineHeight: 1.2,
        maxLines: 2,
      });
      if (person.role) {
        boxes.push({
          kind: 'text',
          role: `person-role-${idx + 1}`,
          x: cx + 24,
          y: infoY + 76,
          w: cardW - 48,
          h: 58,
          text: person.role,
          fontSize: 21,
          fontWeight: 700,
          color: th.accent,
          align: 'center',
          lineHeight: 1.25,
          maxLines: 2,
        });
      }
      if (person.affiliation) {
        boxes.push({
          kind: 'text',
          role: `person-aff-${idx + 1}`,
          x: cx + 24,
          y: infoY + 138,
          w: cardW - 48,
          h: 64,
          text: person.affiliation,
          fontSize: 19,
          fontWeight: 400,
          color: th.muted,
          align: 'center',
          lineHeight: 1.3,
          maxLines: 2,
        });
      }
    } else {
      // Compact 2-row horizontal card (5 to 6 people)
      const photoSize = Math.min(cardH - 36, 176);
      const px = cx + 20;
      const py = cy + Math.round((cardH - photoSize) / 2);
      if (th.isSection) {
        boxes.push({ kind: 'rect', x: px, y: py, w: photoSize, h: photoSize, fill: th.excomSolid, gradient: th.excomGrad, radius: 14 });
        boxes.push(resolveImageSlot(slotOverride, ctx, {
          x: px,
          y: py,
          w: photoSize,
          h: photoSize,
          fit: 'contain',
          radius: 14,
          fallbackLabel: person.name || `Speaker ${idx + 1}`,
        }));
      } else {
        boxes.push(resolveImageSlot(slotOverride, ctx, {
          x: px,
          y: py,
          w: photoSize,
          h: photoSize,
          fit: 'cover',
          shape: 'circle',
          stroke: th.accent,
          strokeWidth: 3,
          fallbackLabel: person.name || `Speaker ${idx + 1}`,
        }));
      }
      const tx = px + photoSize + 22;
      const tw = cx + cardW - tx - 20;
      boxes.push({
        kind: 'text',
        role: `person-name-${idx + 1}`,
        x: tx,
        y: cy + 44,
        w: tw,
        h: 72,
        text: person.name ?? '',
        fontSize: 25,
        fontWeight: 700,
        fontFamily: 'heading',
        color: th.ink,
        lineHeight: 1.2,
        maxLines: 2,
      });
      if (person.role) {
        boxes.push({
          kind: 'text',
          role: `person-role-${idx + 1}`,
          x: tx,
          y: cy + 124,
          w: tw,
          h: 64,
          text: person.role,
          fontSize: 20,
          fontWeight: 700,
          color: th.accent,
          lineHeight: 1.25,
          maxLines: 2,
        });
      }
      if (person.affiliation) {
        boxes.push({
          kind: 'text',
          role: `person-aff-${idx + 1}`,
          x: tx,
          y: cy + 196,
          w: tw,
          h: 72,
          text: person.affiliation,
          fontSize: 18,
          fontWeight: 400,
          color: th.muted,
          lineHeight: 1.3,
          maxLines: 2,
        });
      }
    }
  });

  return {
    ground: th.dark ? 'dark' : 'light',
    backgroundColor: th.ground,
    backgroundCss: th.groundCss,
    boxes,
  };
}

/** 12. Horizontal timeline slide (3 to 5 dated milestones on an IEEE Blue/Gold rail). */
export function buildTimelineSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment);
  const boxes = [...innerChrome(slide, ctx, th)];
  const steps = (slide.milestones?.length ? slide.milestones : [{ date: 'Phase 1', title: 'Kickoff', detail: '' }]).slice(0, 5);
  const count = steps.length;
  const gap = 24;
  const colW = Math.floor((CONTENT_WIDTH - gap * (count - 1)) / count);

  const railY = 368;
  boxes.push({ kind: 'rect', x: SAFE_MARGIN + 40, y: railY, w: CONTENT_WIDTH - 80, h: 6, fill: th.accent, radius: 3 });

  steps.forEach((step, idx) => {
    const cx = SAFE_MARGIN + idx * (colW + gap);
    const centerX = cx + Math.round(colW / 2);

    // Date pill above the rail
    boxes.push({ kind: 'rect', x: cx + 16, y: 244, w: colW - 32, h: 56, fill: th.pillBg, radius: 12 });
    boxes.push({
      kind: 'text',
      role: `timeline-date-${idx + 1}`,
      x: cx + 24,
      y: 244,
      w: colW - 48,
      h: 56,
      text: step.date || `Step ${idx + 1}`,
      fontSize: 21,
      fontWeight: 700,
      color: th.pillInk,
      align: 'center',
      valign: 'middle',
      maxLines: 1,
    });

    // Connector node on rail
    boxes.push({ kind: 'rect', x: centerX - 18, y: railY - 15, w: 36, h: 36, fill: th.accent, stroke: th.ground, strokeWidth: 5, radius: 18 });

    // Milestone card below the rail
    const cardY = 426;
    const cardH = 524;
    boxes.push({ kind: 'rect', x: cx, y: cardY, w: colW, h: cardH, fill: th.card, stroke: th.cardBorder, strokeWidth: 2, radius: 16 });
    boxes.push({ kind: 'rect', x: cx, y: cardY, w: colW, h: 8, fill: th.accent, radius: 4 });

    boxes.push({
      kind: 'text',
      role: `timeline-title-${idx + 1}`,
      x: cx + 24,
      y: cardY + 34,
      w: colW - 48,
      h: 112,
      text: step.title ?? '',
      fontSize: count >= 5 ? 24 : 28,
      fontWeight: 700,
      fontFamily: 'heading',
      color: th.ink,
      lineHeight: 1.24,
      maxLines: 3,
    });

    if (step.detail) {
      boxes.push({
        kind: 'text',
        role: `timeline-detail-${idx + 1}`,
        x: cx + 24,
        y: cardY + 162,
        w: colW - 48,
        h: cardH - 196,
        text: step.detail,
        fontSize: count >= 5 ? 20 : 22,
        fontWeight: 400,
        color: th.muted,
        lineHeight: 1.38,
        maxLines: 6,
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

/** 13. Partners / sponsors slide (up to 6 logos on a white card, strictly smaller than IEEE identifier). */
export function buildPartnersSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment);
  const boxes = [...innerChrome(slide, ctx, th)];
  const partners = (ctx.deck?.partners ?? []).slice(0, MAX_SLIDE_PARTNERS);
  const lead = slide.subtitle || (slide.paragraphs ?? []).join(' ') || slide.partnersLabel || ctx.deck?.partnersLabel || 'With thanks to our supporting organisations and community partners.';

  boxes.push({
    kind: 'text',
    role: 'lead',
    x: SAFE_MARGIN,
    y: 214,
    w: CONTENT_WIDTH,
    h: 72,
    text: lead,
    fontSize: 28,
    fontWeight: 400,
    color: th.muted,
    lineHeight: 1.35,
    maxLines: 2,
  });

  // Always a clean white card so partner logos sit on white (never recoloured onto dark)
  const cardY = 320;
  const cardH = 560;
  boxes.push({ kind: 'rect', x: SAFE_MARGIN, y: cardY, w: CONTENT_WIDTH, h: cardH, fill: '#FFFFFF', stroke: th.cardBorder, strokeWidth: 2, radius: 22 });

  const count = Math.max(1, partners.length);
  const cols = count <= 3 ? count : 3;
  const rows = Math.ceil(count / cols);
  // Keep every partner box height <= 84 px (strictly smaller than the 420x66 title identifier area)
  const slotW = Math.min(260, Math.floor((CONTENT_WIDTH - 160 - (cols - 1) * 48) / cols));
  const slotH = 80;
  const totalGridW = cols * slotW + (cols - 1) * 48;
  const totalGridH = rows * slotH + (rows - 1) * 72;
  const startX = SAFE_MARGIN + Math.round((CONTENT_WIDTH - totalGridW) / 2);
  const startY = cardY + Math.round((cardH - totalGridH) / 2);

  if (!partners.length) {
    boxes.push({
      kind: 'image',
      role: 'partner-placeholder',
      x: SAFE_MARGIN + 560,
      y: cardY + 220,
      w: 640,
      h: 120,
      src: null,
      isPlaceholder: true,
      placeholderLabel: 'Add up to 6 partner logos under Your images',
      placeholderBg: '#E6EFF5',
      placeholderInk: '#00629B',
    });
  } else {
    partners.forEach((p, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const px = startX + col * (slotW + 48);
      const py = startY + row * (slotH + 72);
      const asset = ctx.assets?.[`partners[${idx}]`];
      const slotVal = asset?.src ? { src: asset.src, alt: `Partner ${idx + 1}` } : p;
      boxes.push({
        ...resolveImageSlot(slotVal, ctx, {
          x: px,
          y: py,
          w: slotW,
          h: slotH,
          fit: 'contain',
          radius: 8,
          fallbackLabel: `Partner ${idx + 1}`,
        }),
        role: `partner-${idx + 1}`,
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

export const EXTENDED_LAYOUTS = {
  'full-image': buildFullImageSlide,
  stats: buildStatsSlide,
  quote: buildQuoteSlide,
  people: buildPeopleSlide,
  timeline: buildTimelineSlide,
  partners: buildPartnersSlide,
};
