// Loads the sample briefs and resolves their images into the `assets` buildPiece takes, the
// way the studio does after an upload: URLs plus pixel size, the logo's ground and whether a
// photo is a cut-out. Image paths resolve relative to the brief file. Node only (tests).
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { analysePixels } from '../../studio/image-probe.js';
import { isCutout, MAX_AGENDA } from '../../engine/rules.js';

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
      out.push({ file, profile, template: brief.template, brief });
    }
  }
  return out;
}

const cache = new Map();
function info(path) {
  if (!cache.has(path)) {
    const png = PNG.sync.read(readFileSync(path));
    const { edgeAlpha, hasAlpha } = analysePixels(png.data, png.width, png.height);
    cache.set(path, { width: png.width, height: png.height, cutout: isCutout({ hasAlpha, edgeAlpha }) });
  }
  return cache.get(path);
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
  // A signature with no image, or an upload placeholder, is a line to sign by hand.
  if (Array.isArray(brief.signatures)) {
    assets.signatures = brief.signatures.map((s) => {
      const src = typeof s?.image === 'string' ? s.image : s?.image?.src;
      if (!src || src.startsWith('upload:')) return null;
      const r = resolveSlot(s.image);
      return { src: r.url, width: r.width, height: r.height };
    });
  }
  return assets;
}

/**
 * Each sample plus the variants that reach the other branches of a template: an award
 * sample with one award becomes several and the other way round; a person sample gets an
 * ordinary photo (master) or an ExCom headshot on the gradient (Section); one master brief
 * has no logo at all (any event piece, and the participation certificate).
 * @param {string} [urlBase]
 * @param {string} [piece] default flyer
 * @returns {{name: string, profile: string, brief: object, assets: object}[]}
 */
export function sampleCases(urlBase = '/', piece = 'flyer') {
  const cases = [];
  for (const s of loadSamples(piece)) {
    const assets = sampleAssets(s.file, s.brief, urlBase);
    cases.push({ name: `${s.profile} ${s.template}`, profile: s.profile, brief: s.brief, assets });
    if (piece === 'flyer' && s.template === 'award') {
      const several = s.brief.awards.length > 1;
      const awards = several
        ? s.brief.awards.slice(0, 1)
        : [s.brief.awards[0], { award: 'Best Student Project', recipient: 'The Sample Robotics Team' }, { award: 'Mentor of the Year', recipient: 'Dr. Riley Sample' }];
      // One award gets the photo and citation branches too.
      const extra = several ? { photo: '../assets/person-cutout.png', citation: 'For two years of patient mentoring and a welcome for every new member.' } : {};
      const brief = { ...s.brief, awards, title: s.brief.title ?? 'Awards 2026', ...extra };
      cases.push({ name: `${s.profile} award ${several ? 'single' : 'several'}`, profile: s.profile, brief, assets: sampleAssets(s.file, brief, urlBase) });
    }
    if (s.template === 'person') {
      const master = s.profile === 'ieee-master';
      const src = master ? '../assets/person-photo.png' : '../assets/person-on-gradient.png';
      const brief = { ...s.brief, photo: src, ...(master ? {} : { photoOnGradient: true }) };
      cases.push({ name: `${s.profile} person ${master ? 'ordinary photo' : 'on gradient'}`, profile: s.profile, brief, assets: sampleAssets(s.file, brief, urlBase) });
    }
    if (s.profile === 'ieee-master' && (s.template === 'event' || (piece === 'certificate' && s.template === 'participation'))) {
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
