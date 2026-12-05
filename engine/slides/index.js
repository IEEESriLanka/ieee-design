// Deck builder entry point: compiles a DeckInput into SlideScene[] + HTML + two-font fit report.
// Layout builders register here (core 7 in Task 3, extended 6 in Task 4).
// Plain ES module, no Node APIs.

import { getProfile } from '../profiles/index.js';
import { pickLogo } from '../slots.js';
import { checkDeck } from './rules.js';
import { checkScenesTwoFontFit } from './metrics.js';
import { renderDeckHtml } from './html.js';
import { LAYOUT_IDS, SLIDE_HEIGHT, SLIDE_WIDTH } from './registry.js';
import { CORE_LAYOUTS } from './layouts/core.js';
import { EXTENDED_LAYOUTS } from './layouts/extended.js';

const BUILDERS = new Map([...Object.entries(CORE_LAYOUTS), ...Object.entries(EXTENDED_LAYOUTS)]);

export function registerSlideLayout(layoutId, builder) {
  if (!LAYOUT_IDS.includes(layoutId)) throw new Error(`unknown slide layout "${layoutId}"`);
  BUILDERS.set(layoutId, builder);
}

export const hasSlideLayout = (layoutId) => BUILDERS.has(layoutId);
export const registeredSlideLayouts = () => [...BUILDERS.keys()];

/**
 * Lists treatments available for a deck in `profileId` given uploaded logos.
 * Dark-ground covers require a confirmed dark-ground unit logo in Master (Section uses its pack).
 */
export function availableDeckTreatments(deck, profileId, logos = []) {
  const profile = getProfile(profileId);
  const isSection = profile.identifiers.length > 0;
  return (profile.slides ?? []).map((t) => {
    if (isSection) return { ...t, ok: true, reason: null };
    const needDark = t.coverGround === 'dark' || t.ground === 'dark';
    const picked = pickLogo(logos, needDark ? 'dark' : 'light');
    if (picked) return { ...t, ok: true, reason: null };
    return {
      ...t,
      ok: true,
      reason: needDark ? 'Add a reversed (white) unit logo for dark slides before downloading.' : 'Add a full-colour unit logo before downloading.',
      needsLogo: true,
    };
  });
}

/**
 * Builds a complete deck: `{ scenes, html, width, height, refusals, warnings, fit, treatment }`.
 */
export function buildDeck(deck, {
  profileId = deck?.profile,
  treatmentId,
  logos = [],
  assets = {},
  images = {},
  baseUrl = '',
} = {}) {
  const profile = getProfile(profileId);
  const treatment = (profile.slides ?? []).find((t) => t.id === (treatmentId ?? deck?.treatment)) ?? profile.slides?.[0];
  if (!treatment) throw new Error(`no slide treatments configured for ${profile.id}`);

  const ruleResult = checkDeck(deck, profile, images);
  const scenes = [];
  const buildWarnings = [...ruleResult.warnings];
  const buildRefusals = [...ruleResult.refusals];

  if (profile.identifiers.length === 0) {
    const needDark = treatment.coverGround === 'dark' || treatment.ground === 'dark';
    const needLight = treatment.coverGround === 'light' || treatment.ground === 'light';
    if (needLight && !pickLogo(logos, 'light')) {
      buildRefusals.push('Add your full-colour unit logo (for light slides) under Your images before downloading.');
    }
    if (needDark && !pickLogo(logos, 'dark')) {
      buildRefusals.push('Add a reversed (white) unit logo (for dark cover and divider slides) under Your images before downloading.');
    }
  }

  const total = (deck.slides ?? []).length;
  const ctx = {
    deck,
    profile,
    treatment,
    logos,
    assets,
    baseUrl: baseUrl ? (baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`) : '/',
    total,
  };

  for (let i = 0; i < total; i++) {
    const slide = deck.slides[i];
    const builder = BUILDERS.get(slide.layout);
    if (!builder) {
      buildRefusals.push(`Slide ${i + 1}: layout "${slide.layout}" is not registered yet.`);
      continue;
    }
    const scene = builder(slide, { ...ctx, index: i });
    scenes.push({ ...scene, index: i, layout: slide.layout, notes: slide.notes ?? '' });
  }

  const fit = checkScenesTwoFontFit(scenes);
  if (!fit.ok) buildRefusals.push(...fit.problems);

  const html = renderDeckHtml(scenes, { profile, title: deck.title || 'IEEE Presentation', baseUrl });
  return {
    scenes,
    html,
    width: SLIDE_WIDTH,
    height: SLIDE_HEIGHT,
    treatment,
    refusals: buildRefusals,
    warnings: buildWarnings,
    fit,
  };
}
