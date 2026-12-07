// Official IEEE Master Brand expanded palette colour families for Chapters, Societies and
// Affinity Groups (from brand-experience.ieee.org/guidelines/digital/style-guide/branding-visual-elements/).
// Every pair is verified >= 4.5:1 WCAG AA contrast (tests/master-accents.test.mjs).
// Default is 'blue' (IEEE Blue #00629B), keeping existing Master briefs and goldens unchanged.
// Plain ES module, 100% opaque hex colours, no Node APIs.

export const ACCENT_IDS = ['blue', 'teal', 'purple', 'green', 'orange', 'red'];

/**
 * Each palette uses official IEEE Master Brand tokens plus official 10-20% tints.
 * - `primary`: hero mat / primary brand colour (white text AA on primary or deep)
 * - `deep`: dark architectural panel / dark headline / dark auditorium ground (white text >= 5.5:1 AA)
 * - `hairline`: bright piercing vertical accent line and bar on dark grounds (decorative)
 * - `onLight`: accessible accent colour for text/headings/labels on white & pale grounds (>= 4.5:1 AA)
 * - `onDark`: accessible light tint for secondary text on `deep` ground (>= 4.5:1 AA)
 * - `tint10`: subtle 10% pale surface tint
 * - `tint20`: 20% soft highlight / badge / divider tint
 * - `surfaceDark`: dark card surface on `deep` auditorium ground
 * - `borderDark`: hairline border on `deep` auditorium ground
 * - `footerDark`: footer bar on `deep` auditorium ground
 */
export const MASTER_ACCENTS = {
  blue: {
    id: 'blue',
    name: 'IEEE Blue',
    units: 'Student Branches, Sections, ComSoc, YP',
    primary: '#00629B',
    deep: '#002855',
    hairline: '#00B5E2',
    onLight: '#00629B',
    onDark: '#CCE0EB',
    tint10: '#E6EFF5',
    tint20: '#CCE0EB',
    surfaceDark: '#003566',
    borderDark: '#1C5C8E',
    footerDark: '#001D3D',
    glowDark: ['#00578F', '#004478', '#00335F', '#004A80', '#00386A'],
    glowLight: ['#D9E8F0', '#ECF0F3'],
  },
  teal: {
    id: 'teal',
    name: 'IEEE Teal',
    units: 'RAS, EMBS, Signal Processing, Systems',
    primary: '#009CA6',
    deep: '#007377',
    hairline: '#78BE20',
    onLight: '#007377',
    onDark: '#D1EEF0',
    tint10: '#E6F5F6',
    tint20: '#C4E7E9',
    surfaceDark: '#005B5E',
    borderDark: '#1F8B8F',
    footerDark: '#00484B',
    glowDark: ['#008E97', '#008188', '#007A7E', '#00858C', '#00787C'],
    glowLight: ['#D5EFF1', '#EDF6F6'],
  },
  purple: {
    id: 'purple',
    name: 'IEEE Purple',
    units: 'WIE, Photonics, Education Society',
    primary: '#981D97',
    deep: '#772583',
    hairline: '#00B5E2',
    onLight: '#772583',
    onDark: '#EDD7EF',
    tint10: '#F5EBF6',
    tint20: '#E5CBE7',
    surfaceDark: '#5E1B68',
    borderDark: '#9A4AA6',
    footerDark: '#4B1454',
    glowDark: ['#8F1F90', '#85228B', '#7D2486', '#89218D', '#7E2387'],
    glowLight: ['#EEDDF0', '#F5EFF6'],
  },
  green: {
    id: 'green',
    name: 'IEEE Green',
    units: 'PES, Power & Energy, SIGHT, Sustainability',
    primary: '#00843D',
    deep: '#006341',
    hairline: '#78BE20',
    onLight: '#006341',
    onDark: '#D2ECDD',
    tint10: '#E6F3EC',
    tint20: '#C3E3D1',
    surfaceDark: '#004D32',
    borderDark: '#23805F',
    footerDark: '#003D27',
    glowDark: ['#007C3E', '#00723F', '#006A40', '#00763E', '#006B40'],
    glowLight: ['#D5ECDF', '#EEF5F1'],
  },
  orange: {
    id: 'orange',
    name: 'Computer Society Orange & Blue',
    units: 'Computer Society (CS), Circuits, Hardware',
    primary: '#00629B',
    deep: '#002855',
    hairline: '#FFA300',
    highlight: '#E87722',
    onLight: '#00629B',
    onDark: '#FFE1B3',
    tint10: '#FDF1E6',
    tint20: '#F8D8B8',
    surfaceDark: '#003566',
    borderDark: '#1C5C8E',
    footerDark: '#001D3D',
    glowDark: ['#00578F', '#004478', '#00335F', '#004A80', '#00386A'],
    glowLight: ['#FBE5CE', '#F8F2EC'],
  },
  red: {
    id: 'red',
    name: 'IEEE Crimson',
    units: 'IAS, MTT-S, Industrial, Aerospace',
    primary: '#BA0C2F',
    deep: '#861F41',
    hairline: '#FFA300',
    onLight: '#861F41',
    onDark: '#F5D3DC',
    tint10: '#F8E9ED',
    tint20: '#EDC8D2',
    surfaceDark: '#691732',
    borderDark: '#A63D5E',
    footerDark: '#521127',
    glowDark: ['#AE1134', '#9F1739', '#921B3D', '#A41537', '#941A3C'],
    glowLight: ['#F2D9E0', '#F6EFF1'],
  },
};

/** Returns a validated Master Brand accent family, defaulting safely to 'blue'. */
export function resolveMasterAccent(id) {
  if (typeof id === 'string' && Object.hasOwn(MASTER_ACCENTS, id)) {
    return MASTER_ACCENTS[id];
  }
  return MASTER_ACCENTS.blue;
}

/**
 * Remaps the default IEEE Master Brand CSS palette hexes to a Chapter/AG expanded palette
 * (`teal`, `purple`, `green`, `orange`, `red`). Returns `css` untouched when `paletteId` is
 * omitted or `'blue'`, preserving byte-identical output for all existing goldens.
 */
export function applyMasterPaletteCss(css, paletteId) {
  if (!paletteId || paletteId === 'blue' || !Object.hasOwn(MASTER_ACCENTS, paletteId)) {
    return css;
  }
  const a = MASTER_ACCENTS[paletteId];
  const map = new Map([
    ['#00629B', a.primary],
    ['#002855', a.deep],
    ['#00B5E2', a.hairline],
    ['#E6EFF5', a.tint10],
    ['#CCE0EB', a.tint20],
    ['#00578F', a.glowDark[0]],
    ['#004478', a.glowDark[1]],
    ['#00335F', a.glowDark[2]],
    ['#004A80', a.glowDark[3]],
    ['#00386A', a.glowDark[4]],
    ['#D9E8F0', a.glowLight[0]],
    ['#ECF0F3', a.glowLight[1]],
  ]);
  return css.replace(/#[0-9a-fA-F]{6}\b/g, (hex) => map.get(hex.toUpperCase()) ?? hex);
}
