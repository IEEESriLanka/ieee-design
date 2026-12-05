// Pure-JS OOXML (.pptx) reader built on fflate for automated round-trip verification (Spec 9).
// Reads slide dimensions, named slide layouts, every text box (text, fonts, EMU bounds),
// embedded images, and speaker notes from a generated .pptx archive.

import { strFromU8, unzipSync } from 'fflate';

const unescXml = (s) => String(s ?? '')
  .replace(/&apos;/g, "'")
  .replace(/&quot;/g, '"')
  .replace(/&gt;/g, '>')
  .replace(/&lt;/g, '<')
  .replace(/&amp;/g, '&');

function parseRels(xml) {
  const out = new Map();
  for (const m of String(xml ?? '').matchAll(/<Relationship\s+[^>]*Id="([^"]+)"[^>]*Type="([^"]+)"[^>]*Target="([^"]+)"/g)) {
    out.set(m[1], { id: m[1], type: m[2], target: m[3] });
  }
  return out;
}

function parseBounds(block) {
  const off = /<a:off\s+x="(-?\d+)"\s+y="(-?\d+)"/.exec(block);
  const ext = /<a:ext\s+cx="(\d+)"\s+cy="(\d+)"/.exec(block);
  return {
    x: off ? Number(off[1]) : 0,
    y: off ? Number(off[2]) : 0,
    cx: ext ? Number(ext[1]) : 0,
    cy: ext ? Number(ext[2]) : 0,
  };
}

/**
 * Parses a `.pptx` Uint8Array into a structured inspection object for tests.
 * @param {Uint8Array} bytes
 */
export function readPptx(bytes) {
  const zip = unzipSync(bytes);
  const text = (path) => (zip[path] ? strFromU8(zip[path]) : null);

  const presXml = text('ppt/presentation.xml');
  if (!presXml) throw new Error('PPTX missing ppt/presentation.xml');
  const presRels = parseRels(text('ppt/_rels/presentation.xml.rels'));

  const szMatch = /<p:sldSz\s+[^>]*cx="(\d+)"[^>]*cy="(\d+)"/.exec(presXml);
  const slideSize = szMatch ? { cx: Number(szMatch[1]), cy: Number(szMatch[2]) } : null;

  // Read all slide layout names
  const layoutNames = new Map();
  for (const key of Object.keys(zip).filter((k) => /^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(k)).sort()) {
    const xml = text(key);
    const m = /<p:cSld\s+name="([^"]+)"/.exec(xml);
    layoutNames.set(key, m ? unescXml(m[1]) : '');
  }

  // Read slides in presentation order
  const slides = [];
  for (const m of presXml.matchAll(/<p:sldId\s+[^>]*r:id="([^"]+)"/g)) {
    const rel = presRels.get(m[1]);
    if (!rel) continue;
    const slidePath = `ppt/${rel.target.replace(/^\/+/, '')}`;
    const slideXml = text(slidePath);
    if (!slideXml) continue;

    const relsPath = slidePath.replace(/ppt\/slides\/(slide\d+\.xml)$/, 'ppt/slides/_rels/$1.rels');
    const slideRels = parseRels(text(relsPath));

    // Find layout name
    let layoutName = '';
    let notes = '';
    for (const r of slideRels.values()) {
      if (r.type.endsWith('/slideLayout')) {
        const lp = `ppt/slideLayouts/${r.target.split('/').pop()}`;
        layoutName = layoutNames.get(lp) ?? '';
      } else if (r.type.endsWith('/notesSlide')) {
        const np = `ppt/notesSlides/${r.target.split('/').pop()}`;
        const nXml = text(np) ?? '';
        const bodyMatch = /<p:sp>[\s\S]*?<p:ph\s+type="body"[\s\S]*?<p:txBody>([\s\S]*?)<\/p:txBody>/.exec(nXml);
        if (bodyMatch) {
          notes = [...bodyMatch[1].matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)]
            .map((pm) => [...pm[1].matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((tm) => unescXml(tm[1])).join(''))
            .join('\n')
            .trim();
        }
      }
    }

    // Parse text shapes
    const textBoxes = [];
    for (const sp of slideXml.matchAll(/<p:sp>([\s\S]*?)<\/p:sp>/g)) {
      const block = sp[1];
      if (!block.includes('<p:txBody>')) continue;
      const nameM = /<p:cNvPr\s+[^>]*name="([^"]*)"/.exec(block);
      const texts = [...block.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((tm) => unescXml(tm[1]));
      const fonts = [...new Set([...block.matchAll(/<a:latin\s+typeface="([^"]+)"/g)].map((fm) => fm[1]))];
      textBoxes.push({
        name: nameM ? unescXml(nameM[1]) : '',
        text: texts.join('\n'),
        fonts,
        bounds: parseBounds(block),
      });
    }

    // Parse embedded pictures
    const images = [];
    for (const pic of slideXml.matchAll(/<p:pic>([\s\S]*?)<\/p:pic>/g)) {
      const block = pic[1];
      const nameM = /<p:cNvPr\s+[^>]*name="([^"]*)"/.exec(block);
      const embedM = /<a:blip\s+[^>]*r:embed="([^"]+)"/.exec(block);
      const relInfo = embedM ? slideRels.get(embedM[1]) : null;
      const mediaPath = relInfo ? `ppt/media/${relInfo.target.split('/').pop()}` : null;
      images.push({
        name: nameM ? unescXml(nameM[1]) : '',
        mediaPath,
        bytes: mediaPath && zip[mediaPath] ? zip[mediaPath].length : 0,
        bounds: parseBounds(block),
      });
    }

    slides.push({
      index: slides.length,
      layoutName,
      textBoxes,
      images,
      notes,
    });
  }

  return {
    slideSize,
    layouts: [...layoutNames.values()],
    slides,
    entries: Object.keys(zip).sort(),
  };
}
