// Loads the sample briefs and resolves their images into the `assets` buildPiece takes, the
// way the studio does after an upload: URLs plus pixel size, the logo's ground and whether a
// photo is a cut-out. Image paths resolve relative to the brief file. Node only (tests).
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { analysePixels } from '../../studio/image-probe.js';
import { BG_TONES, tonePixels } from '../../engine/tone.js';
import { isCutout, MAX_AGENDA } from '../../engine/rules.js';
import { parseDocument } from '../../engine/document.js';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SAMPLES = join(ROOT, 'samples');

/**
 * Every sample brief of a piece as {file, profile, template, brief}, sorted by profile then
 * template: samples/<profile>/<piece>-<template>.json.
 */
export function loadSamples(piece = 'flyer') {
  const out = [];
  for (const profile of readdirSync(SAMPLES).filter((d) => d !== 'assets').sort()) {
    for (const name of readdirSync(join(SAMPLES, profile)).filter((n) => n.startsWith(`${piece}-`) && n.endsWith('.json')).sort()) {
      const file = join(SAMPLES, profile, name);
      const brief = JSON.parse(readFileSync(file, 'utf8'));
      const sample = name.slice(piece.length + 1, -'.json'.length);
      out.push({ file, profile, template: brief.template, sample, brief });
    }
  }
  return out;
}

const cache = new Map();
const toneCache = new Map();
function info(path) {
  if (!cache.has(path)) {
    const png = PNG.sync.read(readFileSync(path));
    const { edgeAlpha, hasAlpha, meanLum } = analysePixels(png.data, png.width, png.height);
    cache.set(path, { width: png.width, height: png.height, meanLum, cutout: isCutout({ hasAlpha, edgeAlpha }) });
  }
  return cache.get(path);
}
function tonesOf(path) {
  if (!toneCache.has(path)) {
    const png = PNG.sync.read(readFileSync(path));
    const { meanLum } = info(path);
    const out = {};
    for (const [name, preset] of Object.entries(BG_TONES)) {
      const toned = new PNG({ width: png.width, height: png.height });
      tonePixels(png.data, png.width, png.height, meanLum, preset, toned.data);
      out[name] = `data:image/png;base64,${PNG.sync.write(toned).toString('base64')}`;
    }
    toneCache.set(path, out);
  }
  return toneCache.get(path);
}

/**
 * @param {string} briefFile absolute path of the brief
 * @param {object} brief
 * @param {string} [urlBase] prefix for image URLs; '/' suits the Vite dev server at the repo root
 */
export function sampleAssets(briefFile, brief, urlBase = '/') {
  const dir = dirname(briefFile);
  const resolveSlot = (slot) => {
    const src = typeof slot === 'string' ? slot : slot.src;
    const path = resolve(dir, src);
    const { width, height, cutout } = info(path);
    return { url: urlBase + relative(ROOT, path).split(sep).join('/'), width, height, cutout, slot };
  };
  const assets = {};
  if (Array.isArray(brief.logos)) {
    assets.logo = brief.logos.map((s) => {
      const r = resolveSlot(s);
      return { src: r.url, ground: s.ground, confirmed: true, width: r.width, height: r.height };
    });
  }
  if (Array.isArray(brief.partners)) {
    assets.partners = brief.partners.map((s) => {
      const r = resolveSlot(s);
      return { src: r.url, width: r.width, height: r.height };
    });
  }
  if (brief.photo) {
    const r = resolveSlot(brief.photo);
    assets.photo = { src: r.url, width: r.width, height: r.height, cutout: r.cutout };
  }
  if (Array.isArray(brief.photos)) {
    assets.photos = brief.photos.map((s) => {
      const r = resolveSlot(s);
      return { src: r.url, width: r.width, height: r.height, ...(s.focal ? { focal: s.focal } : {}) };
    });
  }
  if (brief.qr) {
    const r = resolveSlot(brief.qr);
    assets.qr = { src: r.url, width: r.width, height: r.height };
  }
  if (brief.background) {
    const src = typeof brief.background === 'string' ? brief.background : brief.background.src;
    if (src && !src.startsWith('upload:')) {
      const r = resolveSlot(brief.background);
      const filePath = resolve(dir, src);
      assets.background = {
        src: r.url,
        width: r.width,
        height: r.height,
        tones: tonesOf(filePath),
        ...(brief.background.focal ? { focal: brief.background.focal } : {}),
      };
    }
  }
  // A signature with no image, or an upload placeholder, is a line to sign by hand.
  if (Array.isArray(brief.signatures)) {
    assets.signatures = brief.signatures.map((s) => {
      const src = typeof s?.image === 'string' ? s.image : s?.image?.src;
      if (!src || src.startsWith('upload:')) return null;
      const r = resolveSlot(s.image);
      return { src: r.url, width: r.width, height: r.height };
    });
  }
  if (Array.isArray(brief.speakers) && brief.piece === 'flyer' && brief.template === 'event') {
    assets.speakers = brief.speakers.map((s) => {
      const src = typeof s?.photo === 'string' ? s.photo : s?.photo?.src;
      if (!src || src.startsWith('upload:')) return null;
      const r = resolveSlot(s.photo);
      return { src: r.url, width: r.width, height: r.height, cutout: r.cutout };
    });
  }
  return assets;
}

/**
 * Each sample plus the variants that reach the other branches of a template: an award
 * sample with one award becomes several and the other way round; a person sample gets an
 * ordinary photo (master) or an ExCom headshot on the gradient (Section); one master brief
 * has no logo at all (any event piece, the participation certificate and the slide cover); a
 * LinkedIn award card also comes without its photo, and with the other kind of photo; a slide
 * cover also comes with two speakers, without its photo, and with the other kind of photo.
 * @param {string} [urlBase]
 * @param {string} [piece] default flyer
 * @returns {{name: string, profile: string, brief: object, assets: object}[]}
 */
export function sampleCases(urlBase = '/', piece = 'flyer') {
  const cases = [];
  for (const s of loadSamples(piece)) {
    const assets = sampleAssets(s.file, s.brief, urlBase);
    const label = s.sample ?? s.template;
    // A variant sample (e.g. award-lm) tags its derived cases so their test titles stay unique.
    const tag = label === s.template ? '' : ` (${label})`;
    cases.push({ name: `${s.profile} ${label}`, profile: s.profile, brief: s.brief, assets });
    if (piece === 'flyer' && s.template === 'award') {
      const several = s.brief.awards.length > 1;
      const awards = several
        ? s.brief.awards.slice(0, 1)
        : [s.brief.awards[0], { award: 'Best Student Project', recipient: 'The Sample Robotics Team' }, { award: 'Mentor of the Year', recipient: 'Dr. Riley Sample' }];
      // One award gets the photo and citation branches too.
      const extra = several ? { photo: '../assets/person-cutout.png', citation: 'For two years of patient mentoring and a welcome for every new member.' } : {};
      const brief = { ...s.brief, awards, title: s.brief.title ?? 'Awards 2026', ...extra };
      cases.push({ name: `${s.profile} award ${several ? 'single' : 'several'}${tag}`, profile: s.profile, brief, assets: sampleAssets(s.file, brief, urlBase) });
    }
    if (s.template === 'person') {
      const master = s.profile === 'ieee-master';
      const src = master ? '../assets/person-photo.png' : '../assets/person-on-gradient.png';
      const brief = { ...s.brief, photo: src, ...(master ? {} : { photoOnGradient: true }) };
      cases.push({ name: `${s.profile} person ${master ? 'ordinary photo' : 'on gradient'}${tag}`, profile: s.profile, brief, assets: sampleAssets(s.file, brief, urlBase) });
    }
    if (piece === 'linkedin' && s.template === 'award') {
      const { photo, ...bare } = s.brief;
      cases.push({ name: `${s.profile} award no photo`, profile: s.profile, brief: bare, assets: sampleAssets(s.file, bare, urlBase) });
      const master = s.profile === 'ieee-master';
      const other = master
        ? { photo: '../assets/person-cutout.png' }
        : { photo: '../assets/person-on-gradient.png', photoOnGradient: true };
      const brief = { ...s.brief, ...other };
      cases.push({ name: `${s.profile} award ${master ? 'cut-out' : 'on gradient'}`, profile: s.profile, brief, assets: sampleAssets(s.file, brief, urlBase) });
    }
    if (piece === 'slide') {
      const two = { ...s.brief, speakers: [...s.brief.speakers, SECOND_SPEAKER] };
      cases.push({ name: `${s.profile} talk two speakers`, profile: s.profile, brief: two, assets: sampleAssets(s.file, two, urlBase) });
      const { photo, ...bare } = s.brief;
      cases.push({ name: `${s.profile} talk no photo`, profile: s.profile, brief: bare, assets: sampleAssets(s.file, bare, urlBase) });
      const master = s.profile === 'ieee-master';
      const other = master ? { photo: '../assets/person-photo.png' } : { photo: '../assets/person-on-gradient.png', photoOnGradient: true };
      const brief = { ...s.brief, ...other };
      cases.push({ name: `${s.profile} talk ${master ? 'ordinary photo' : 'on gradient'}`, profile: s.profile, brief, assets: sampleAssets(s.file, brief, urlBase) });
    }
    if (s.profile === 'ieee-master' && ((s.template === 'event' && s.sample === 'event') || s.template === 'talk' || (piece === 'certificate' && s.template === 'participation'))) {
      const { logos, ...brief } = s.brief;
      cases.push({ name: `ieee-master ${s.template} no logo`, profile: s.profile, brief, assets: sampleAssets(s.file, brief, urlBase) });
    }
  }
  return cases;
}

/**
 * A certificate brief with every field at its longest likely length and three signers (the
 * sample's own, then made-up ones, so the sample's signature images stay where they were).
 */
export function fullCertificate(brief) {
  const extra = [
    { name: 'Dr. Morgan Placeholder-Example', role: 'Chair, Educational Activities Committee' },
    { name: 'Taylor Example', role: 'Honorary Secretary' },
    { name: 'Avery Sample', role: 'Programme Coordinator and Volunteer Lead' },
  ];
  return {
    ...brief,
    recipient: 'Dr. Alexandra Placeholder-Samplewright',
    citation: 'For taking part in every session of the two-day programme, leading a team through the hands-on design challenge and presenting its results to the panel on the final afternoon.',
    eventTitle: 'Embedded Systems and Internet of Things Workshop 2027',
    date: 'Saturday, 13 March 2027',
    venue: 'Main Auditorium, Sample University of Technology, Colombo',
    issuer: 'Educational Activities Committee',
    certificateId: 'SAMPLE-2027-EDU-000142',
    ...(brief.template === 'award' ? { award: 'Outstanding Student Volunteer of the Year' } : {}),
    signatures: [...(brief.signatures ?? []), ...extra].slice(0, 3),
  };
}

/**
 * The longest copy an event flyer is likely to get: a 60-character title, a long description,
 * three highlights, a long venue, and a labelled partner band of three logos.
 */
const FULL_FLYER_EVENT = {
  kicker: 'Hands-on workshop',
  title: 'Embedded Systems and Internet of Things Workshop for Schools',
  description: 'Two days of hands-on sessions on sensors, microcontrollers and cloud dashboards, led by engineers from industry, with a team build on the final afternoon.',
  highlights: ['Kits and lunch provided', 'Certificates for every participant', 'Open to all undergraduates'],
  date: 'Saturday, 13 March 2027',
  time: '9.30 am to 4.30 pm',
  venue: 'Main Auditorium, Faculty of Engineering, Sample University of Technology',
  cta: 'Register by 6 March',
  link: 'example.org/iot-workshop-2027',
  partnersLabel: 'With thanks to',
  partners: ['../assets/partner-a.png', '../assets/partner-b.png', '../assets/partner-c.png'],
};

/**
 * A master event flyer sample case with the longest likely copy and three labelled partners:
 * the fullest an event flyer takes. The browser sweep runs every concept treatment on it at
 * post and story size (tests/browser/flyer.spec.js).
 * @param {{name: string, profile: string, brief: object, assets: object}} c a sampleCases case
 */
export function fullFlyer(c) {
  const brief = { ...c.brief, ...FULL_FLYER_EVENT };
  const file = join(SAMPLES, c.profile, 'flyer-event.json');
  return { ...c, name: `${c.name} fullest`, brief, assets: { ...c.assets, partners: sampleAssets(file, { partners: brief.partners }).partners } };
}

/**
 * The longest copy a person flyer is likely to get: a long name, role, affiliation, talk and
 * event, a 160-character quote, and three labelled partners.
 */
const FULL_FLYER_PERSON = {
  kicker: 'Distinguished keynote speaker',
  name: 'Dr. Alexandra Placeholder-Samplewright',
  role: 'Principal Research Engineer and Head of Embedded Systems, Example Systems International',
  affiliation: 'Fellow, IEEE Sample Society and Member, IEEE Young Professionals',
  topic: 'Building reliable embedded systems for the next decade of connected devices in schools and clinics',
  eventTitle: 'Embedded Systems and Internet of Things Workshop for Schools',
  date: 'Saturday, 13 March 2027',
  time: '9.30 am to 4.30 pm',
  venue: 'Main Auditorium, Faculty of Engineering, Sample University of Technology',
  quote: 'Leading a technical team is not about having every answer. It is about asking the question nobody else will ask, and then listening.',
  partnersLabel: 'With thanks to',
  partners: ['../assets/partner-a.png', '../assets/partner-b.png', '../assets/partner-c.png'],
};

/**
 * A master person flyer sample case with the longest likely copy and three labelled partners:
 * the fullest a person flyer takes. The browser sweep runs every concept treatment on it at
 * post and story size (tests/browser/flyer.spec.js).
 * @param {{name: string, profile: string, brief: object, assets: object}} c a sampleCases case
 */
export function fullPerson(c) {
  const brief = { ...c.brief, ...FULL_FLYER_PERSON };
  const file = join(SAMPLES, c.profile, 'flyer-person.json');
  return { ...c, name: `${c.name} fullest`, brief, assets: { ...c.assets, partners: sampleAssets(file, { partners: brief.partners }).partners } };
}

/**
 * The longest copy an award flyer is likely to get: a long award name and recipient, a citation,
 * a long title, a kicker, two other honours, and three labelled partners; the recipient's
 * cut-out is the sample's.
 */
const FULL_FLYER_AWARD = {
  kicker: 'Congratulations to our volunteers',
  title: 'IEEE Sample Region Student Branch Awards 2026',
  awards: [
    { award: 'Outstanding Student Branch Project of the Year', recipient: 'The Sample Robotics and Automation Team' },
    { award: 'Mentor of the Year', recipient: 'Dr. Alexandra Placeholder-Samplewright' },
    { award: 'Best New Student Branch', recipient: 'Example University of Technology' },
    { award: 'Volunteer of the Year', recipient: 'Sam Example' },
  ],
  awardingBody: 'IEEE Sample Region Student Activities Committee',
  year: '2026',
  citation: 'For two years of patient mentoring, a welcome for every new member and a workshop series that reached forty schools.',
  photo: '../assets/person-cutout.png',
  partnersLabel: 'With thanks to',
  partners: ['../assets/partner-a.png', '../assets/partner-b.png', '../assets/partner-c.png'],
};

/**
 * A master award flyer sample case with the longest likely copy, a cut-out photo and three
 * labelled partners: the fullest an award flyer takes. The browser sweep runs every concept
 * treatment on it at post and story size (tests/browser/flyer.spec.js).
 * @param {{name: string, profile: string, brief: object, assets: object}} c a sampleCases case
 */
export function fullAward(c) {
  const brief = { ...c.brief, ...FULL_FLYER_AWARD };
  const file = join(SAMPLES, c.profile, 'flyer-award.json');
  const assets = sampleAssets(file, brief);
  return { ...c, name: `${c.name} fullest`, brief, assets: { ...c.assets, photo: assets.photo, partners: assets.partners } };
}

/**
 * The longest copy a recap flyer is likely to get: a long title, a headline, a long thanks, the
 * event's name, six photos and three labelled partners.
 */
const FULL_FLYER_RECAP = {
  headline: 'Thank you',
  title: 'Embedded Systems and Internet of Things Workshop for Schools',
  thanks: 'Thank you to every mentor, volunteer and school team who gave two days to build, test and present with us, and to our partners who made it possible.',
  eventTitle: 'Embedded Systems Workshop 2027',
  date: 'Saturday, 13 March 2027',
  photos: ['../assets/photo-1.png', '../assets/photo-2.png', '../assets/photo-3.png', '../assets/photo-4.png', '../assets/photo-5.png', '../assets/photo-6.png'],
  partnersLabel: 'With thanks to',
  partners: ['../assets/partner-a.png', '../assets/partner-b.png', '../assets/partner-c.png'],
};

/**
 * A master recap flyer sample case with the longest likely copy, six photos and three labelled
 * partners: the fullest a recap flyer takes (tests/browser/flyer.spec.js sweeps it).
 * @param {{name: string, profile: string, brief: object, assets: object}} c a sampleCases case
 */
export function fullRecap(c) {
  const brief = { ...c.brief, ...FULL_FLYER_RECAP };
  const file = join(SAMPLES, c.profile, 'flyer-recap.json');
  const assets = sampleAssets(file, brief);
  return { ...c, name: `${c.name} fullest`, brief, assets: { ...c.assets, photos: assets.photos, partners: assets.partners } };
}

/** A poster brief with all eight agenda rows, half with a who: the fullest a poster takes. */
export function fullAgenda(brief) {
  return {
    ...brief,
    agenda: Array.from({ length: MAX_AGENDA }, (_, i) => ({
      time: `${((7 + i) % 12) + 1}.30 ${8 + i < 12 ? 'am' : 'pm'}`,
      item: `Session ${i + 1}: a longer title for the agenda row`,
      ...(i % 2 ? { who: 'Dr. Jordan Example' } : {}),
    })),
  };
}

/**
 * The longest copy a LinkedIn card is likely to get, by template: every field its template
 * takes. (A person card draws the event and leaves the affiliation out when it has both.)
 */
const FULL_LINKEDIN = {
  event: {
    kicker: 'Workshop series',
    title: 'Embedded Systems and Internet of Things Workshop',
    accent: '2027',
    date: 'Saturday, 13 March 2027',
    time: '9.30 am to 4.30 pm',
    venue: 'Main Auditorium, Sample University of Technology',
    cta: 'Register by 6 March',
    link: 'example.org/iot-workshop-2027',
  },
  person: {
    kicker: 'Keynote speaker',
    name: 'Dr. Alexandra Placeholder-Samplewright',
    role: 'Professor of Electrical Engineering',
    affiliation: 'Sample University of Technology',
    topic: 'Designing trustworthy systems for the next generation of engineers',
    eventTitle: 'Sample Leadership Forum 2027',
    date: 'Saturday, 10 April 2027',
    time: '9.00 am',
    venue: 'Example Hall, Colombo',
  },
  award: {
    recipient: 'The Sample Robotics and Automation Team',
    award: 'Outstanding Student Branch Project of the Year',
    awardingBody: 'IEEE Example Region',
    year: '2026',
  },
  announcement: {
    kicker: 'Section news',
    title: 'Nominations are open for the 2027 volunteer recognitions',
    description: 'Put forward a volunteer whose work this year deserves to be recognised by the whole Section.',
    cta: 'Nominate by 30 June',
    link: 'example.org/nominations-2027',
  },
};

/**
 * A LinkedIn sample case with every field of its template at its longest likely length and a
 * labelled partner card of three logos: the fullest a card takes.
 * @param {{name: string, profile: string, brief: object, assets: object}} c a sampleCases case
 */
export function fullLinkedin(c) {
  const brief = { ...c.brief, ...FULL_LINKEDIN[c.brief.template], partnersLabel: 'With thanks to', partners: ['../assets/partner-a.png', '../assets/partner-b.png', '../assets/partner-c.png'] };
  const file = join(SAMPLES, c.profile, `linkedin-${c.brief.template}.json`);
  return { ...c, name: `${c.name} fullest`, brief, assets: { ...c.assets, partners: sampleAssets(file, { partners: brief.partners }).partners } };
}

/** The second speaker a slide cover sample gets. */
const SECOND_SPEAKER = { name: 'Riley Placeholder', role: 'Senior Lecturer', affiliation: 'Sample Institute of Technology' };

/**
 * The longest copy a slide cover is likely to get: a title of three lines beside the photo, a
 * long subtitle, two speakers with long roles, a long event and venue, the unit (a Section
 * committee, or a master unit's full name), and a labelled partner card of three logos.
 */
const FULL_SLIDE = {
  kicker: 'Distinguished lecture series',
  title: 'Designing Trustworthy Machine Learning Systems',
  subtitle: 'What it takes to test a model before it reaches the people who rely on it',
  speakers: [
    { name: 'Prof. Alexandra Samplewright', role: 'Professor of Electrical Engineering', affiliation: 'Sample University of Technology' },
    { name: 'Dr. Jordan Example', role: 'Principal Research Scientist', affiliation: 'Example Research Laboratories' },
  ],
  eventTitle: 'Sample Leadership and Technology Forum 2027',
  date: 'Saturday, 10 April 2027',
  venue: 'Main Auditorium, Sample University of Technology',
};
const FULL_UNIT = { 'ieee-master': 'IEEE Sample Society Student Branch Chapter, Sample University', 'ieee-sri-lanka-section': 'Educational Activities Committee' };

/**
 * A slide cover sample case with every field at its longest likely length and a labelled
 * partner card of three logos: the fullest a slide takes. With one speaker (the speaker-led
 * treatment takes only one), the first of the two.
 * @param {{name: string, profile: string, brief: object, assets: object}} c a sampleCases case
 * @param {1|2} [speakers]
 */
export function fullSlide(c, speakers = 2) {
  const brief = { ...c.brief, ...FULL_SLIDE, speakers: FULL_SLIDE.speakers.slice(0, speakers), unit: FULL_UNIT[c.profile], partnersLabel: 'With thanks to', partners: ['../assets/partner-a.png', '../assets/partner-b.png', '../assets/partner-c.png'] };
  const file = join(SAMPLES, c.profile, 'slide-talk.json');
  return { ...c, name: `${c.name} fullest${speakers === 1 ? ' one speaker' : ''}`, brief, assets: { ...c.assets, partners: sampleAssets(file, { partners: brief.partners }).partners } };
}

/**
 * Loads Markdown sample documents (`samples/<profile>/document-<type>.md`).
 * @param {string} [type] optional document type filter
 */
export function loadDocumentSamples(type) {
  const out = [];
  for (const profile of readdirSync(SAMPLES).filter((d) => d !== 'assets').sort()) {
    for (const name of readdirSync(join(SAMPLES, profile)).filter((n) => n.startsWith('document-') && n.endsWith('.md')).sort()) {
      const sampleType = name.slice('document-'.length, -'.md'.length);
      if (type && sampleType !== type) continue;
      const file = join(SAMPLES, profile, name);
      const markdown = readFileSync(file, 'utf8');
      const parsed = parseDocument(markdown);
      if (!parsed.ok) throw new Error(`sample ${file} failed to parse: ${parsed.errors.join('; ')}`);
      out.push({ file, profile, type: parsed.doc.document, markdown, doc: parsed.doc });
    }
  }
  return out;
}

/** Resolves all image slots declared in a sample Markdown document (logos, coverImage, signatures, speakers, images, partners). */
export function sampleDocumentAssets(docFile, doc, urlBase = '/') {
  const dir = dirname(docFile);
  const resolveSlot = (slot) => {
    const src = typeof slot === 'string' ? slot : slot?.src;
    if (!src || src.startsWith('upload:')) return null;
    const path = resolve(dir, src);
    const { width, height, cutout } = info(path);
    return { path, url: urlBase + relative(ROOT, path).split(sep).join('/'), width, height, cutout, slot };
  };
  const assets = {};
  if (Array.isArray(doc.logos)) {
    assets.logo = doc.logos.map((s) => {
      const r = resolveSlot(s);
      return r ? { src: r.url, ground: s.ground, confirmed: true, width: r.width, height: r.height } : null;
    }).filter(Boolean);
  } else if (doc.logo) {
    const r = resolveSlot(doc.logo);
    if (r) assets.logo = [{ src: r.url, ground: doc.logo.ground ?? 'light', confirmed: true, width: r.width, height: r.height }];
  }
  if (doc.coverImage) {
    const r = resolveSlot(doc.coverImage);
    if (r) {
      assets.coverImage = {
        src: r.url,
        width: r.width,
        height: r.height,
        tones: tonesOf(r.path),
        ...(doc.coverImage.focal ? { focal: doc.coverImage.focal } : {}),
      };
    }
  }
  if (doc.images && typeof doc.images === 'object') {
    assets.images = {};
    for (const [k, v] of Object.entries(doc.images)) {
      const r = resolveSlot(v);
      if (r) assets.images[k] = { src: r.url, width: r.width, height: r.height, ...(v?.focal ? { focal: v.focal } : {}) };
    }
  }
  if (Array.isArray(doc.signatures)) {
    assets.signatures = doc.signatures.map((s) => {
      const r = resolveSlot(s?.image);
      return r ? { src: r.url, width: r.width, height: r.height } : null;
    });
  }
  if (Array.isArray(doc.speakers)) {
    assets.speakers = doc.speakers.map((s) => {
      const r = resolveSlot(s?.photo);
      return r ? { src: r.url, width: r.width, height: r.height, cutout: r.cutout } : null;
    });
  }
  if (Array.isArray(doc.partners)) {
    assets.partners = doc.partners.map((s) => {
      const r = resolveSlot(s);
      return r ? { src: r.url, width: r.width, height: r.height } : null;
    }).filter(Boolean);
  }
  return assets;
}
