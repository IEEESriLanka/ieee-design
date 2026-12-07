// Brand rules for presentation decks (Spec 7.9, 8, 9).
// Mirrors engine/documents/rules.js and engine/rules.js without altering graphic or document rules.
// Plain ES module, no Node APIs.

import { validateDeckShape } from '../deck.js';
import {
  hasDash,
  isCutout,
  mentionsPrize,
  speakersOutOfProtocol,
} from '../rules.js';
import { MAX_SLIDE_PARTNERS, MAX_SLIDE_PEOPLE } from './registry.js';

/** Walks all user-authored text fields in a deck (skipping file paths, slots, and image URLs). */
function deckTextFields(deck) {
  const out = [];
  for (const k of ['title', 'subtitle', 'event', 'date', 'venue', 'unit', 'kicker', 'partnersLabel', 'contact', 'email', 'web', 'titleNotes']) {
    if (typeof deck[k] === 'string' && deck[k]) out.push([k, deck[k]]);
  }
  if (Array.isArray(deck.speakers)) {
    deck.speakers.forEach((s, i) => {
      for (const f of ['name', 'role', 'affiliation']) {
        if (typeof s?.[f] === 'string' && s[f]) out.push([`speakers[${i}].${f}`, s[f]]);
      }
    });
  }
  if (Array.isArray(deck.slides)) {
    deck.slides.forEach((s, i) => {
      const pfx = `slide ${i + 1}`;
      for (const f of ['title', 'kicker', 'subtitle', 'number', 'attribution', 'role', 'quote', 'email', 'web', 'contact', 'notes', 'partnersLabel']) {
        if (typeof s?.[f] === 'string' && s[f]) out.push([`${pfx}.${f}`, s[f]]);
      }
      (s.bullets ?? []).forEach((b, bi) => out.push([`${pfx}.bullet[${bi}]`, b]));
      (s.paragraphs ?? []).forEach((p, pi) => out.push([`${pfx}.paragraph[${pi}]`, p]));
      (s.columns ?? []).forEach((c, ci) => {
        if (c.heading) out.push([`${pfx}.column[${ci}].heading`, c.heading]);
        (c.bullets ?? []).forEach((b, bi) => out.push([`${pfx}.column[${ci}].bullet[${bi}]`, b]));
        (c.paragraphs ?? []).forEach((p, pi) => out.push([`${pfx}.column[${ci}].paragraph[${pi}]`, p]));
      });
    });
  }
  return out;
}

/**
 * Checks a parsed DeckInput against brand rules for `profile`.
 * @param {Record<string, any>} deck
 * @param {object} profile
 * @param {Record<string, any>} [images]
 * @returns {{refusals: string[], warnings: string[]}}
 */
export function checkDeck(deck, profile, images = {}) {
  const refusals = [];
  const warnings = [];
  const shape = validateDeckShape(deck);
  if (!shape.ok) return { refusals: shape.errors, warnings };
  if (deck.profile !== profile.id) {
    refusals.push(`deck profile "${deck.profile}" does not match "${profile.id}"`);
    return { refusals, warnings };
  }
  if (!String(deck.title ?? '').trim()) refusals.push('deck needs a title');
  if (!Array.isArray(deck.slides) || deck.slides.length === 0) refusals.push('deck needs at least one slide');

  // Em and en dashes are refused in every copy field across both profiles.
  for (const [field, text] of deckTextFields(deck)) {
    if (hasDash(text)) {
      refusals.push(`${field}: contains an em or en dash; use a colon, comma or hyphen instead`);
    }
  }

  // Award prize rule: refused in Section, warned in Master whenever award: true on deck or slide.
  const awardDeck = deck.award === true;
  for (const [field, text] of deckTextFields(deck)) {
    const slideMatch = /^slide (\d+)\./.exec(field);
    const slideAward = slideMatch ? deck.slides?.[Number(slideMatch[1]) - 1]?.award === true : false;
    const isAwardScope = awardDeck || slideAward;
    const word = mentionsPrize(text);
    if (word) {
      const msg = `${field}: mentions "${word}"; name what the award recognises, never a prize`;
      if (isAwardScope && profile.rules.prize === 'refuse') refusals.push(msg);
      else warnings.push(msg);
    }
  }

  // Partner cap: at most 6 logos.
  if (Array.isArray(deck.partners) && deck.partners.length > MAX_SLIDE_PARTNERS) {
    refusals.push(`partners takes at most ${MAX_SLIDE_PARTNERS} logos (got ${deck.partners.length})`);
  }

  // People cap + Section protocol order & cut-out rule.
  const checkRoster = (list, scope, imgPrefix) => {
    if (!Array.isArray(list) || !list.length) return;
    if (list.length > MAX_SLIDE_PEOPLE) {
      refusals.push(`${scope} takes at most ${MAX_SLIDE_PEOPLE} people (got ${list.length})`);
    }
    if (profile.id === 'ieee-sri-lanka-section' && speakersOutOfProtocol(list)) {
      warnings.push(`${scope}: Section protocol orders chairs and moderators first, then Professors, then Doctors.`);
    }
    if (profile.rules.cutout === 'required') {
      list.forEach((p, idx) => {
        const info = images[`${imgPrefix}[${idx}]`];
        if (info && !p.photoOnGradient && !isCutout(info)) {
          refusals.push(`${scope} (${p.name || `person ${idx + 1}`}): Section portraits must be transparent PNG cut-outs on the ExCom blue gradient (or marked photoOnGradient).`);
        }
      });
    }
  };
  checkRoster(deck.speakers, 'speakers', 'speakers');
  (deck.slides ?? []).forEach((s, si) => {
    if (s.layout === 'people' && Array.isArray(s.people)) {
      checkRoster(s.people, `slide ${si + 1} people`, `slides[${si}].people`);
    }
  });

  // Treatment check if explicitly specified.
  if (deck.treatment !== undefined) {
    const known = (profile.slides ?? []).map((t) => t.id);
    if (!known.includes(deck.treatment)) {
      refusals.push(`unknown slide treatment "${deck.treatment}" for ${profile.id}; use ${known.join(' or ')}`);
    }
  }

  return { refusals, warnings };
}
