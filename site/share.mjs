// Each page's share image (og:image, 1200 x 630), made by the kit itself: an IEEE Sri Lanka
// Section LinkedIn announcement card, in an approved treatment, with the page's own copy from
// its front matter. The card is 1200 x 627; site/assets.mjs makes it 1200 x 630 by repeating
// the card's bottom row of pixels three times below it, never by scaling, and encodes it as a
// JPEG at quality 0.9 (a PNG of the card's glows is about 480 KB; the JPEG is a fraction).
export const SHARE_QUALITY = 0.9;

export const SHARE_PROFILE = 'ieee-sri-lanka-section';
export const SHARE_TREATMENTS = ['navy', 'light'];
export const SHARE_WIDTH = 1200;
export const SHARE_HEIGHT = 630;

/** The address the card prints for a route, such as design.ieee.lk/guides/flyer. */
export const shortLink = (route) => `design.ieee.lk${route === '/' ? '' : route.replace(/\/$/, '')}`;

/**
 * The card's brief for a page.
 * @param {import('./pages.mjs').Page} page
 */
export function shareBrief(page) {
  const treatment = page.meta['share-treatment'] ?? 'navy';
  if (!SHARE_TREATMENTS.includes(treatment)) throw new Error(`${page.id}: share-treatment must be one of ${SHARE_TREATMENTS.join(', ')}`);
  return {
    v: 1,
    profile: SHARE_PROFILE,
    piece: 'linkedin',
    template: 'announcement',
    treatment,
    kicker: page.meta['share-kicker'],
    title: page.meta['share-title'],
    description: page.meta['share-description'],
    cta: page.meta['share-cta'],
    link: shortLink(page.route),
  };
}

/** The share image's alt text: what the card says. */
export const shareAlt = (page) => `${page.meta['share-title']}. ${page.meta['share-description']}`;
