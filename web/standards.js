// Single source of truth for IEEE web standards (Spec 7.7 & Section 9), shared by the
// reference components, the automated compliance checker (web/checker/), and the ieee-web
// skill. Meta-navigation links, compliance footer links and the copyright/charity line are
// copied verbatim from the pinned ieee-benefits DESIGN.md (docs/sources.md).
// Plain ES module, no Node APIs.

import { ACCENT_IDS, MASTER_ACCENTS } from '../engine/profiles/ieee-master/accents.js';

export const WEB_VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 650, height: 900 },
  { name: 'desktop', width: 1440, height: 900 },
];

/** Verbatim IEEE global meta-navigation bar links (7 links, top of every IEEE website). */
export const META_NAV_LINKS = [
  ['IEEE.org', 'https://www.ieee.org/index.html'],
  ['IEEE Xplore\u00ae', 'https://www.ieeexplore.ieee.org/Xplore/guesthome.jsp'],
  ['IEEE Standards', 'https://standards.ieee.org/'],
  ['IEEE Spectrum', 'https://spectrum.ieee.org/'],
  ['More Sites', 'https://www.ieee.org/sitemap.html'],
  ['Join IEEE', 'https://www.ieee.org/membership/join/index.html?WT.mc_id=hc_join'],
  ['Donate', 'https://www.ieee.org/give'],
];

/** Verbatim IEEE global compliance footer links (9 links, bottom of every IEEE website). */
export const FOOTER_LINKS = [
  ['Home', 'http://www.ieee.org/index.html'],
  ['Sitemap', 'http://www.ieee.org/sitemap.html'],
  ['Contact & Support', 'http://www.ieee.org/about/contact_center/index.html'],
  ['Accessibility', 'http://www.ieee.org/accessibility_statement.html'],
  ['Nondiscrimination Policy', 'http://www.ieee.org/p9-26.html'],
  ['IEEE Ethics Reporting', 'http://ieee-ethics-reporting.org/'],
  ['IEEE Privacy Policy', 'http://www.ieee.org/security_privacy.html'],
  ['Terms & Disclosures', 'https://www.ieee.org/about/help/site-terms-conditions.html'],
  ['Feedback', 'https://www.ieee.org/about/feedback-ieee-site.html'],
];

/** Verbatim IEEE copyright and charity line for a given calendar year. */
export function copyrightText(year = new Date().getFullYear()) {
  return `\u00a9 Copyright ${year} IEEE - All rights reserved. A public charity, IEEE is the world's largest technical professional organization dedicated to advancing technology for the benefit of humanity.`;
}

/**
 * Light and dark web tokens for all 6 official IEEE Expanded Palette Chapter/AG families
 * plus the official IEEE Sri Lanka Section profile.
 * Every text/ground and button/ground pair is verified >= 4.5:1 WCAG AA in tests/web-standards.test.mjs.
 */
const DARK_LINK_HEX = {
  blue: '#6EC8F5',
  teal: '#5CE1E6',
  purple: '#E59CE8',
  green: '#6EE2A0',
  orange: '#FFB84D',
  red: '#FF94A8',
  yp: '#6EC8F5',
  sight: '#6EC8F5',
  wie: '#E59CE8',
  lm: '#5CE1E6',
};

export const WEB_PALETTES = Object.fromEntries(
  ACCENT_IDS.map((id) => {
    const a = MASTER_ACCENTS[id];
    const btnBg = a.id === 'teal' ? a.deep : a.primary;
    return [id, {
      id: a.id,
      name: a.name,
      units: a.units,
      light: {
        ground: '#FFFFFF',
        surface: a.tint10,
        surfaceAlt: a.tint20,
        ink: '#0F172A',
        muted: '#475569',
        brand: a.primary,
        brandDeep: a.deep,
        accent: a.hairline,
        link: a.onLight,
        buttonBg: btnBg,
        buttonInk: '#FFFFFF',
        border: '#D5DEE7',
      },
      dark: {
        ground: '#07111F',
        surface: '#0D1C31',
        surfaceAlt: '#132844',
        ink: '#F1F5F9',
        muted: '#B6C6D8',
        brand: a.primary,
        brandDeep: a.deep,
        accent: a.hairline,
        link: DARK_LINK_HEX[id],
        buttonBg: btnBg,
        buttonInk: '#FFFFFF',
        border: '#203754',
      },
    }];
  }),
);

export const SECTION_WEB_THEME = {
  id: 'ieee-sri-lanka-section',
  name: 'IEEE Sri Lanka Section',
  light: {
    ground: '#F2F5F9',
    surface: '#FFFFFF',
    surfaceAlt: '#E6EFF5',
    ink: '#0B1220',
    muted: '#46566B',
    brand: '#00629B',
    brandDeep: '#000A27',
    accent: '#D4A84B',
    link: '#00629B',
    buttonBg: '#00629B',
    buttonInk: '#FFFFFF',
    border: '#D3DEEA',
  },
  dark: {
    ground: '#000A27',
    surface: '#071B36',
    surfaceAlt: '#0B2447',
    ink: '#FFFFFF',
    muted: '#C9D8E8',
    brand: '#00629B',
    brandDeep: '#000A27',
    accent: '#D4A84B',
    link: '#6EC8F5',
    buttonBg: '#00629B',
    buttonInk: '#FFFFFF',
    border: '#1C3F66',
  },
};

export const PROFILE_WEB_RULES = {
  'ieee-master': {
    id: 'ieee-master',
    bodyFonts: ['Open Sans'],
    headingFonts: ['Lora', 'Open Sans'],
    globalBarFont: 'Verdana',
    minBodyPx: 15,
    minLineHeight: 1.45,
    themeColor: '#00629B',
    palettes: ACCENT_IDS,
  },
  'ieee-sri-lanka-section': {
    id: 'ieee-sri-lanka-section',
    bodyFonts: ['Outfit', 'Open Sans'],
    headingFonts: ['Outfit', 'Open Sans'],
    globalBarFont: 'Verdana',
    minBodyPx: 15,
    minLineHeight: 1.45,
    themeColor: '#00629B',
    palettes: ['blue'],
  },
};

export const SEO_REQUIREMENTS = {
  minDescriptionLength: 50,
  shareImageWidth: 1200,
  shareImageHeight: 630,
  themeColor: '#00629B',
  requiredOgTags: ['og:title', 'og:description', 'og:url', 'og:type', 'og:image'],
  requiredTwitterTags: ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image'],
};

/** CSS properties forbidden inside @media print blocks (opaque PDF / Apple Preview safe). */
export const PRINT_FORBIDDEN_PATTERNS = [
  { name: 'blurred box-shadow', re: /box-shadow\s*:\s*(?!none(?:\s*!important)?\s*[;}])\S[^;]+/i },
  { name: 'text-shadow', re: /text-shadow\s*:\s*(?!none(?:\s*!important)?\s*[;}])\S[^;]+/i },
  { name: 'backdrop-filter', re: /backdrop-filter\s*:\s*(?!none(?:\s*!important)?\s*[;}])\S[^;]+/i },
  { name: 'filter blur', re: /filter\s*:\s*[^;]*blur\(/i },
  { name: 'rgba() colour', re: /rgba\s*\(/i },
  { name: 'fractional opacity', re: /opacity\s*:\s*0?\.\d+/i },
];
