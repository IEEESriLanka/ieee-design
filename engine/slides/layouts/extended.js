// Extended 6 presentation slide layouts styled with official IEEE Brand Experience
// Corporate visual grammar and Chapter/AG palette support:
// full-image, stats, quote, people, timeline, partners.
// Plain ES module, 100% opaque colours, zero rgba/opacity/blur/shadow, no Node APIs.

import { fitPartners } from '../../slots.js';
import {
  CONTENT_WIDTH,
  FOOTER_HEIGHT,
  MAX_SLIDE_PARTNERS,
  MAX_SLIDE_PEOPLE,
  SAFE_MARGIN,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
} from '../registry.js';
import {
  innerChrome,
  masterDarkRings,
  resolveImageSlot,
  resolveLogoBox,
  slideTheme,
} from './shared.js';

/** 8. Full-bleed image slide with an opaque IEEE Corporate lower-third caption band. */
export function buildFullImageSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const isCleanMaster = !th.isSection && !th.dark;
  const bandH = 240;
  const bandY = SLIDE_HEIGHT - bandH;
  const boxes = [];

  boxes.push(resolveImageSlot(slide.image, ctx, {
    x: 0,
    y: 0,
    w: SLIDE_WIDTH,
    h: bandY,
    fit: 'cover',
    radius: 0,
    fallbackLabel: 'Upload full-bleed hero image',
  }));

  boxes.push({ kind: 'rect', x: 0, y: 0, w: SLIDE_WIDTH, h: 8, fill: th.matBg });
  boxes.push({ kind: 'rect', x: 0, y: bandY, w: SLIDE_WIDTH, h: bandH, fill: th.deepPanel });
  boxes.push({ kind: 'rect', x: 0, y: bandY, w: SLIDE_WIDTH, h: 6, fill: th.hairline });

  if (slide.kicker) {
    boxes.push({
      kind: 'text',
      role: 'kicker',
      x: SAFE_MARGIN,
      y: bandY + 28,
      w: 1260,
      h: 30,
      text: slide.kicker,
      fontSize: 20,
      fontWeight: 700,
      color: th.onDark,
      letterSpacing: 2.2,
      uppercase: true,
      maxLines: 1,
    });
  }

  boxes.push({
    kind: 'text',
    role: 'title',
    x: SAFE_MARGIN,
    y: slide.kicker ? bandY + 62 : bandY + 42,
    w: 1280,
    h: 72,
    text: slide.title ?? '',
    fontSize: 50,
    fontWeight: 600,
    fontFamily: 'heading',
    color: '#FFFFFF',
    lineHeight: 1.12,
    maxLines: 1,
  });

  const caption = slide.subtitle || slide.image?.caption || (slide.paragraphs ?? []).join(' ');
  if (caption) {
    boxes.push({
      kind: 'text',
      role: 'subtitle',
      x: SAFE_MARGIN,
      y: bandY + 144,
      w: 1280,
      h: 64,
      text: caption,
      fontSize: 25,
      fontWeight: 400,
      color: th.onDark,
      lineHeight: 1.3,
      maxLines: 2,
    });
  }

  boxes.push(...resolveLogoBox(ctx, 'dark', {
    x: SLIDE_WIDTH - SAFE_MARGIN - 280,
    y: bandY + 52,
    w: 280,
    h: 56,
    small: true,
    allowLightBadge: isCleanMaster,
  }));

  boxes.push({
    kind: 'text',
    role: 'slide-number',
    x: SLIDE_WIDTH - SAFE_MARGIN - 120,
    y: bandY + 162,
    w: 120,
    h: 32,
    text: `${String(ctx.index + 1).padStart(2, '0')} / ${String(ctx.total).padStart(2, '0')}`,
    fontSize: 19,
    fontWeight: 700,
    color: th.hairline,
    align: 'right',
    valign: 'middle',
    checkFit: false,
  });

  return {
    ground: isCleanMaster ? 'light' : 'dark',
    backgroundColor: th.deepPanel,
    backgroundCss: th.deepPanel,
    boxes,
  };
}

/** 9. Big numbers / statistics slide: vertically centred executive KPI strip in the unit's palette. */
export function buildStatsSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const boxes = [...innerChrome(slide, ctx, th)];
  const stats = (slide.stats?.length ? slide.stats : [{ value: '0', label: 'Metric', detail: '' }]).slice(0, 4);

  if (slide.subtitle) {
    boxes.push({
      kind: 'text',
      role: 'subtitle',
      x: SAFE_MARGIN,
      y: 214,
      w: CONTENT_WIDTH,
      h: 64,
      text: slide.subtitle,
      fontSize: 28,
      fontWeight: 400,
      color: th.muted,
      lineHeight: 1.32,
      maxLines: 2,
    });
  }

  const count = stats.length;
  const gap = 36;
  const colW = Math.floor((CONTENT_WIDTH - gap * (count - 1)) / count);
  const bandH = 440;
  const bandY = slide.subtitle ? 336 : 308;

  stats.forEach((st, idx) => {
    const cx = SAFE_MARGIN + idx * (colW + gap);
    const featured = idx === 0 && !th.dark;

    if (featured) {
      boxes.push({ kind: 'rect', x: cx, y: bandY, w: colW, h: bandH, fill: th.deepPanel, radius: 18 });
      boxes.push({ kind: 'rect', x: cx, y: bandY, w: colW, h: 10, fill: th.hairline, radius: 4 });
    } else if (th.dark) {
      boxes.push({ kind: 'rect', x: cx, y: bandY, w: colW, h: bandH, fill: th.surface, radius: 18 });
      boxes.push({ kind: 'rect', x: cx, y: bandY, w: colW, h: 8, fill: idx === 0 ? th.hairline : th.accentAlt, radius: 4 });
    } else {
      boxes.push({ kind: 'rect', x: cx, y: bandY, w: colW, h: bandH, fill: th.surface, radius: 18 });
      boxes.push({ kind: 'rect', x: cx, y: bandY, w: colW, h: 8, fill: th.matBg, radius: 4 });
    }

    const numColor = featured ? '#FFFFFF' : th.dark ? th.hairline : th.accent;
    const labelColor = featured ? '#FFFFFF' : th.ink;
    const detailColor = featured ? th.onDark : th.muted;
    const ruleColor = featured ? th.hairline : th.bandAccent;

    boxes.push({
      kind: 'text',
      role: `stat-value-${idx + 1}`,
      x: cx + 36,
      y: bandY + 56,
      w: colW - 72,
      h: 132,
      text: st.value,
      fontSize: count >= 4 ? 80 : 96,
      fontWeight: 700,
      fontFamily: 'heading',
      color: numColor,
      lineHeight: 1.05,
      maxLines: 1,
    });

    boxes.push({ kind: 'rect', x: cx + 36, y: bandY + 204, w: 80, h: 5, fill: ruleColor, radius: 2 });

    boxes.push({
      kind: 'text',
      role: `stat-label-${idx + 1}`,
      x: cx + 36,
      y: bandY + 232,
      w: colW - 72,
      h: 72,
      text: st.label,
      fontSize: 29,
      fontWeight: 700,
      color: labelColor,
      lineHeight: 1.2,
      maxLines: 2,
    });

    if (st.detail) {
      boxes.push({
        kind: 'text',
        role: `stat-detail-${idx + 1}`,
        x: cx + 36,
        y: bandY + 312,
        w: colW - 72,
        h: 96,
        text: st.detail,
        fontSize: 22,
        fontWeight: 400,
        color: detailColor,
        lineHeight: 1.38,
        maxLines: 3,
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

/** 10. Quote slide: dramatic architectural editorial pull-quote with vertical brand band. */
export function buildQuoteSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const contentH = SLIDE_HEIGHT - FOOTER_HEIGHT;
  const boxes = [];

  if (th.dark) {
    if (!th.isSection) boxes.push(...masterDarkRings(th));
  } else {
    boxes.push({ kind: 'rect', x: 0, y: 0, w: 120, h: contentH, fill: th.deepPanel });
    boxes.push({ kind: 'rect', x: 120, y: 0, w: 10, h: contentH, fill: th.hairline });
  }

  const qx = th.dark ? SAFE_MARGIN + 40 : 228;
  const qw = th.dark && !th.isSection ? SLIDE_WIDTH - qx - 260 : SLIDE_WIDTH - qx - 160;

  if (slide.kicker || slide.title) {
    boxes.push({
      kind: 'text',
      role: 'kicker',
      x: qx,
      y: 124,
      w: qw,
      h: 36,
      text: slide.kicker || slide.title,
      fontSize: 22,
      fontWeight: 700,
      color: th.dark ? th.onDark : th.accent,
      letterSpacing: 2.6,
      uppercase: true,
      maxLines: 1,
    });
  }

  boxes.push({
    kind: 'text',
    role: 'quote-mark',
    x: qx - 8,
    y: 184,
    w: 160,
    h: 124,
    text: '\u201C',
    fontSize: 164,
    fontWeight: 700,
    fontFamily: 'heading',
    color: th.dark ? th.hairline : th.matBg,
    lineHeight: 0.9,
    checkFit: false,
  });

  const quoteText = slide.quote || (slide.paragraphs ?? []).join(' ') || slide.subtitle || '';
  boxes.push({
    kind: 'text',
    role: 'quote',
    x: qx,
    y: 316,
    w: qw,
    h: 340,
    text: quoteText,
    fontSize: quoteText.length > 150 ? 40 : 46,
    fontWeight: 400,
    fontFamily: 'heading',
    color: th.titleInk,
    lineHeight: 1.34,
    maxLines: 5,
  });

  boxes.push({ kind: 'rect', x: qx, y: 696, w: 140, h: 6, fill: th.dark ? th.hairline : th.matBg, radius: 3 });

  if (slide.attribution) {
    boxes.push({
      kind: 'text',
      role: 'attribution',
      x: qx,
      y: 732,
      w: qw,
      h: 48,
      text: slide.attribution,
      fontSize: 31,
      fontWeight: 700,
      fontFamily: 'heading',
      color: th.ink,
      maxLines: 1,
    });
  }
  if (slide.role) {
    boxes.push({
      kind: 'text',
      role: 'attribution-role',
      x: qx,
      y: 786,
      w: qw,
      h: 44,
      text: slide.role,
      fontSize: 24,
      fontWeight: 400,
      color: th.muted,
      maxLines: 1,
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

/** 11. People / speakers slide: Section arched ExCom portrait frames vs Master double-ring circular portraits. */
export function buildPeopleSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const boxes = [...innerChrome(slide, ctx, th)];

  const people = (slide.people?.length ? slide.people : ctx.deck?.speakers ?? []).slice(0, MAX_SLIDE_PEOPLE);
  const roster = people.length ? people : [{ name: 'Speaker Name', role: 'Role', affiliation: 'Affiliation' }];
  const count = roster.length;

  const cols = count <= 4 ? count : 3;
  const rows = count <= 4 ? 1 : 2;
  const gapX = count === 4 ? 40 : 64;
  const gapY = 32;
  const topY = 240;
  const availH = SLIDE_HEIGHT - FOOTER_HEIGHT - topY - 40;
  const cardW = Math.floor((CONTENT_WIDTH - gapX * (cols - 1)) / cols);
  const cardH = Math.floor((availH - gapY * (rows - 1)) / rows);

  roster.forEach((person, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = SAFE_MARGIN + col * (cardW + gapX);
    const cy = topY + row * (cardH + gapY);

    const rawPhoto = person.photo;
    const photoAssetKey = slide.people?.length ? `slides[${ctx.index}].people[${idx}]` : `speakers[${idx}]`;
    const slotOverride = ctx.assets?.[photoAssetKey]?.src
      ? { src: ctx.assets[photoAssetKey].src, alt: person.name }
      : rawPhoto;

    if (rows === 1) {
      if (th.isSection) {
        const archW = Math.min(cardW - 36, 400);
        const archH = Math.min(Math.round(cardH * 0.62), 430);
        const ax = cx + Math.round((cardW - archW) / 2);
        const ay = cy + 12;
        const archRadii = `${Math.round(archW / 2)}px ${Math.round(archW / 2)}px 0 0`;

        boxes.push({ kind: 'rect', x: ax, y: ay, w: archW, h: archH, fill: th.excomSolid, gradient: th.excomGrad, radii: archRadii });
        boxes.push(resolveImageSlot(slotOverride, ctx, {
          x: ax,
          y: ay,
          w: archW,
          h: archH,
          fit: person.photoOnGradient ? 'cover' : 'contain',
          radii: archRadii,
          fallbackLabel: person.name || `Speaker ${idx + 1}`,
        }));
        boxes.push({ kind: 'rect', x: ax, y: ay + archH, w: archW, h: 6, fill: th.dark ? '#D4A84B' : '#00629B' });

        const infoY = ay + archH + 34;
        boxes.push({
          kind: 'text',
          role: `person-name-${idx + 1}`,
          x: cx + 8,
          y: infoY,
          w: cardW - 16,
          h: 52,
          text: person.name ?? '',
          fontSize: count === 4 ? 28 : 33,
          fontWeight: 700,
          fontFamily: 'heading',
          color: th.ink,
          align: 'center',
          lineHeight: 1.15,
          maxLines: 2,
        });
        if (person.role) {
          boxes.push({
            kind: 'text',
            role: `person-role-${idx + 1}`,
            x: cx + 8,
            y: infoY + 56,
            w: cardW - 16,
            h: 44,
            text: person.role,
            fontSize: 23,
            fontWeight: 700,
            color: th.dark ? '#58B0EC' : '#00629B',
            align: 'center',
            lineHeight: 1.25,
            maxLines: 2,
          });
        }
        if (person.affiliation) {
          boxes.push({
            kind: 'text',
            role: `person-aff-${idx + 1}`,
            x: cx + 8,
            y: infoY + 104,
            w: cardW - 16,
            h: 44,
            text: person.affiliation,
            fontSize: 21,
            fontWeight: 400,
            color: th.muted,
            align: 'center',
            lineHeight: 1.25,
            maxLines: 2,
          });
        }
      } else {
        const size = Math.min(cardW - 80, 340);
        const px = cx + Math.round((cardW - size) / 2);
        const py = cy + 24;
        const ringPad = 14;

        boxes.push({
          kind: 'rect',
          shape: 'circle',
          x: px - ringPad,
          y: py - ringPad,
          w: size + ringPad * 2,
          h: size + ringPad * 2,
          fill: th.dark ? th.surface : '#FFFFFF',
          stroke: th.dark ? th.hairline : th.matBg,
          strokeWidth: 6,
        });
        boxes.push(resolveImageSlot(slotOverride, ctx, {
          x: px,
          y: py,
          w: size,
          h: size,
          fit: 'cover',
          shape: 'circle',
          backdrop: th.surface,
          fallbackLabel: person.name || `Speaker ${idx + 1}`,
        }));

        const infoY = py + size + 44;
        boxes.push({
          kind: 'text',
          role: `person-name-${idx + 1}`,
          x: cx + 8,
          y: infoY,
          w: cardW - 16,
          h: 54,
          text: person.name ?? '',
          fontSize: count === 4 ? 28 : 33,
          fontWeight: 700,
          fontFamily: 'heading',
          color: th.ink,
          align: 'center',
          lineHeight: 1.15,
          maxLines: 2,
        });
        if (person.role) {
          boxes.push({
            kind: 'text',
            role: `person-role-${idx + 1}`,
            x: cx + 8,
            y: infoY + 58,
            w: cardW - 16,
            h: 44,
            text: person.role,
            fontSize: 23,
            fontWeight: 700,
            color: th.dark ? th.hairline : th.accent,
            align: 'center',
            lineHeight: 1.25,
            maxLines: 2,
          });
        }
        if (person.affiliation) {
          boxes.push({
            kind: 'text',
            role: `person-aff-${idx + 1}`,
            x: cx + 8,
            y: infoY + 106,
            w: cardW - 16,
            h: 44,
            text: person.affiliation,
            fontSize: 21,
            fontWeight: 400,
            color: th.muted,
            align: 'center',
            lineHeight: 1.25,
            maxLines: 2,
          });
        }
      }
    } else {
      boxes.push({ kind: 'rect', x: cx, y: cy, w: cardW, h: cardH, fill: th.surface, stroke: th.surfaceBorder, strokeWidth: 2, radius: 14 });
      const avatar = Math.min(cardH - 48, 180);
      const ax = cx + 24;
      const ay = cy + Math.round((cardH - avatar) / 2);
      if (th.isSection) {
        boxes.push({ kind: 'rect', x: ax, y: ay, w: avatar, h: avatar, fill: th.excomSolid, gradient: th.excomGrad, radius: 12 });
        boxes.push(resolveImageSlot(slotOverride, ctx, {
          x: ax,
          y: ay,
          w: avatar,
          h: avatar,
          fit: person.photoOnGradient ? 'cover' : 'contain',
          radius: 12,
          fallbackLabel: person.name || `Speaker ${idx + 1}`,
        }));
      } else {
        boxes.push(resolveImageSlot(slotOverride, ctx, {
          x: ax,
          y: ay,
          w: avatar,
          h: avatar,
          fit: 'cover',
          shape: 'circle',
          stroke: th.dark ? th.hairline : th.matBg,
          strokeWidth: 4,
          fallbackLabel: person.name || `Speaker ${idx + 1}`,
        }));
      }

      const tx = ax + avatar + 28;
      const tw = cardW - (tx - cx) - 24;
      boxes.push({
        kind: 'text',
        role: `person-name-${idx + 1}`,
        x: tx,
        y: cy + 52,
        w: tw,
        h: 64,
        text: person.name ?? '',
        fontSize: 27,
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
          y: cy + 122,
          w: tw,
          h: 48,
          text: person.role,
          fontSize: 20,
          fontWeight: 700,
          color: th.dark ? th.hairline : th.accent,
          lineHeight: 1.25,
          maxLines: 2,
        });
      }
      if (person.affiliation) {
        boxes.push({
          kind: 'text',
          role: `person-aff-${idx + 1}`,
          x: tx,
          y: cy + 174,
          w: tw,
          h: 48,
          text: person.affiliation,
          fontSize: 19,
          fontWeight: 400,
          color: th.muted,
          lineHeight: 1.25,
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

/** 12. Timeline / roadmap slide: vertically centred horizontal milestone rail in the unit's palette. */
export function buildTimelineSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const boxes = [...innerChrome(slide, ctx, th)];

  const rawSteps = (slide.milestones?.length ? slide.milestones : slide.steps?.length ? slide.steps : [{ date: 'Phase 1', title: 'Milestone', detail: '' }]);
  const steps = rawSteps.slice(0, 5);
  const count = steps.length;
  const gap = 36;
  const colW = Math.floor((CONTENT_WIDTH - gap * (count - 1)) / count);
  const railY = 472;
  const railColor = th.dark ? th.hairline : th.matBg;

  boxes.push({ kind: 'line', x: SAFE_MARGIN + 24, y: railY, w: CONTENT_WIDTH - 48, h: 6, stroke: railColor, radius: 3 });

  steps.forEach((step, idx) => {
    const cx = SAFE_MARGIN + idx * (colW + gap);
    const centerX = cx + Math.round(colW / 2);

    const pillW = Math.min(colW - 24, 210);
    boxes.push({
      kind: 'rect',
      x: centerX - Math.round(pillW / 2),
      y: railY - 122,
      w: pillW,
      h: 54,
      fill: th.pillBg,
      radius: 27,
    });
    boxes.push({
      kind: 'text',
      role: `step-date-${idx + 1}`,
      x: centerX - Math.round(pillW / 2) + 12,
      y: railY - 116,
      w: pillW - 24,
      h: 42,
      text: step.date || `Phase ${idx + 1}`,
      fontSize: 22,
      fontWeight: 700,
      color: th.pillInk,
      align: 'center',
      valign: 'middle',
      maxLines: 1,
    });

    boxes.push({ kind: 'line', x: centerX - 1, y: railY - 68, w: 2, h: 48, stroke: th.hair });

    boxes.push({
      kind: 'rect',
      shape: 'circle',
      x: centerX - 22,
      y: railY - 19,
      w: 44,
      h: 44,
      fill: railColor,
      stroke: th.ground,
      strokeWidth: 7,
    });

    boxes.push({ kind: 'line', x: centerX - 1, y: railY + 25, w: 2, h: 36, stroke: th.hair });

    boxes.push({
      kind: 'text',
      role: `step-title-${idx + 1}`,
      x: cx + 10,
      y: railY + 76,
      w: colW - 20,
      h: 82,
      text: step.title ?? '',
      fontSize: count >= 5 ? 26 : 30,
      fontWeight: 700,
      fontFamily: 'heading',
      color: th.titleInk,
      align: 'center',
      lineHeight: 1.18,
      maxLines: 2,
    });

    if (step.detail) {
      boxes.push({
        kind: 'text',
        role: `step-detail-${idx + 1}`,
        x: cx + 10,
        y: railY + 168,
        w: colW - 20,
        h: 168,
        text: step.detail,
        fontSize: count >= 5 ? 21 : 23,
        fontWeight: 400,
        color: th.muted,
        align: 'center',
        lineHeight: 1.42,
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

/** 13. Partners / sponsors slide: proportioned horizontal white showcase band in the unit's palette. */
export function buildPartnersSlide(slide, ctx) {
  const th = slideTheme(ctx.profile, ctx.treatment, { palette: ctx.deck?.palette });
  const boxes = [...innerChrome(slide, ctx, th)];

  const subtitle = slide.subtitle || slide.partnersLabel || (slide.paragraphs ?? []).join(' ') || 'Institutional and technical partners';
  boxes.push({
    kind: 'text',
    role: 'subtitle',
    x: SAFE_MARGIN,
    y: 230,
    w: CONTENT_WIDTH,
    h: 64,
    text: subtitle,
    fontSize: 30,
    fontWeight: 400,
    color: th.muted,
    lineHeight: 1.32,
    maxLines: 2,
  });

  const cardX = SAFE_MARGIN;
  const cardY = 392;
  const cardW = CONTENT_WIDTH;
  const cardH = 340;
  boxes.push({
    kind: 'rect',
    x: cardX,
    y: cardY,
    w: cardW,
    h: cardH,
    fill: '#FFFFFF',
    stroke: th.dark ? th.surfaceBorder : th.hair,
    strokeWidth: 2,
    radius: 20,
  });
  boxes.push({ kind: 'rect', x: cardX, y: cardY, w: cardW, h: 8, fill: th.matBg, radius: 4 });

  const partnerEntries = [];
  const deckPartners = Array.isArray(ctx.deck?.partners) ? ctx.deck.partners : [];
  const total = Math.min(MAX_SLIDE_PARTNERS, Math.max(deckPartners.length, 6));
  for (let i = 0; i < total; i++) {
    const asset = ctx.assets?.[`partners[${i}]`];
    if (asset?.src) {
      partnerEntries.push({ src: asset.src, width: asset.width || 300, height: asset.height || 120, alt: `Partner ${i + 1}` });
    } else if (deckPartners[i]) {
      const raw = typeof deckPartners[i] === 'string' ? deckPartners[i] : deckPartners[i].src;
      if (raw && !raw.startsWith('upload:')) {
        partnerEntries.push({ src: raw, width: 300, height: 120, alt: `Partner ${i + 1}` });
      }
    }
  }

  if (partnerEntries.length) {
    const band = { width: cardW - 160, height: 150, gap: 80 };
    const fitted = fitPartners(partnerEntries, band, { width: 360, height: 64 });
    const originX = cardX + 80;
    const originY = cardY + Math.round((cardH - band.height) / 2) + 4;
    fitted.forEach((rect, idx) => {
      if (idx > 0) {
        const prev = fitted[idx - 1];
        const midX = originX + Math.round((prev.x + prev.width + rect.x) / 2);
        boxes.push({ kind: 'line', x: midX, y: cardY + 104, w: 1, h: cardH - 208, stroke: '#D6D7D7' });
      }
      boxes.push({
        kind: 'image',
        role: `partner-${idx + 1}`,
        x: originX + Math.round(rect.x),
        y: originY + Math.round(rect.y),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
        src: partnerEntries[idx].src,
        alt: partnerEntries[idx].alt,
        fit: 'contain',
      });
    });
  } else {
    boxes.push({
      kind: 'image',
      role: 'partners-placeholder',
      x: cardX + 240,
      y: cardY + 96,
      w: cardW - 480,
      h: 152,
      src: null,
      isPlaceholder: true,
      placeholderLabel: 'Add up to 6 partner logos under Your images',
      placeholderBg: th.surface,
      placeholderInk: th.accent,
      radius: 12,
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
