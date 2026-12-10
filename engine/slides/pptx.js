// Pure-JS in-browser ECMA-376 OOXML (.pptx) writer built directly on fflate (Spec 7.9).
// Zero runtime dependencies beyond fflate, zero eval/inline scripts, runs identically in
// Chromium, Firefox, WebKit, and Node 22+.
// Emits 16:9 widescreen slides (12,192,000 x 6,858,000 EMU), 13 named slide layouts under
// slideMaster1, real editable Calibri text boxes, aspect-preserved embedded PNG/JPEG images,
// opaque vector shapes/gradients, and real PowerPoint speaker notes (notesSlideN.xml).

import { strToU8, zipSync } from 'fflate';
import { resolveMasterAccent } from '../profiles/ieee-master/accents.js';
import {
  EMU_PER_UNIT,
  LAYOUT_IDS,
  LAYOUT_SPECS,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
} from './registry.js';

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const SLIDE_CX = SLIDE_WIDTH * EMU_PER_UNIT; // 12192000
const SLIDE_CY = SLIDE_HEIGHT * EMU_PER_UNIT; // 6858000

const emu = (units) => Math.round(Number(units ?? 0) * EMU_PER_UNIT);
const pt100 = (units) => Math.max(800, Math.round(Number(units ?? 28) * 50)); // 1 unit = 0.5 pt -> *100 = *50
const hex6 = (color, fallback = '00629B') => {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(String(color ?? '').trim());
  return m ? m[1].toUpperCase() : fallback;
};
const escXml = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

const alignAttr = (a) => (a === 'center' ? 'ctr' : a === 'right' ? 'r' : 'l');
const anchorAttr = (v) => (v === 'middle' ? 'ctr' : v === 'bottom' ? 'b' : 't');

/** Builds ppt/theme/theme1.xml using the profile's (and Chapter/AG palette's) IEEE colour scheme and Calibri typeface. */
export function buildThemeXml(profile, palette) {
  const isSection = profile?.id === 'ieee-sri-lanka-section';
  const a = isSection ? null : resolveMasterAccent(palette);
  const dk1 = isSection ? '0B1220' : hex6(a.deep);
  const lt1 = 'FFFFFF';
  const dk2 = isSection ? '000A27' : hex6(a.deep);
  const lt2 = isSection ? 'F2F5F9' : hex6(a.tint10);
  const acc1 = isSection ? '00629B' : hex6(a.primary);
  const acc2 = isSection ? 'D4A84B' : hex6(a.hairline);
  const acc3 = isSection ? '0B4F8A' : '009CA6';
  const acc4 = isSection ? '58B0EC' : 'FFC72C';
  const acc5 = isSection ? '0F6092' : '00843D';
  const acc6 = isSection ? '46566B' : '75787B';

  return `${XML_HEADER}
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="IEEE Design Kit">
  <a:themeElements>
    <a:clrScheme name="IEEE">
      <a:dk1><a:srgbClr val="${dk1}"/></a:dk1>
      <a:lt1><a:srgbClr val="${lt1}"/></a:lt1>
      <a:dk2><a:srgbClr val="${dk2}"/></a:dk2>
      <a:lt2><a:srgbClr val="${lt2}"/></a:lt2>
      <a:accent1><a:srgbClr val="${acc1}"/></a:accent1>
      <a:accent2><a:srgbClr val="${acc2}"/></a:accent2>
      <a:accent3><a:srgbClr val="${acc3}"/></a:accent3>
      <a:accent4><a:srgbClr val="${acc4}"/></a:accent4>
      <a:accent5><a:srgbClr val="${acc5}"/></a:accent5>
      <a:accent6><a:srgbClr val="${acc6}"/></a:accent6>
      <a:hlink><a:srgbClr val="00629B"/></a:hlink>
      <a:folHlink><a:srgbClr val="002855"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="IEEE Calibri">
      <a:majorFont>
        <a:latin typeface="Calibri"/>
        <a:ea typeface="Calibri"/>
        <a:cs typeface="Calibri"/>
      </a:majorFont>
      <a:minorFont>
        <a:latin typeface="Calibri"/>
        <a:ea typeface="Calibri"/>
        <a:cs typeface="Calibri"/>
      </a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="IEEE">
      <a:fillStyleLst>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="accent1"/></a:solidFill>
        <a:solidFill><a:schemeClr val="accent2"/></a:solidFill>
      </a:fillStyleLst>
      <a:lnStyleLst>
        <a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>
        <a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>
        <a:ln w="28575"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>
      </a:lnStyleLst>
      <a:effectStyleLst>
        <a:effectStyle><a:effectLst/></a:effectStyle>
        <a:effectStyle><a:effectLst/></a:effectStyle>
        <a:effectStyle><a:effectLst/></a:effectStyle>
      </a:effectStyleLst>
      <a:bgFillStyleLst>
        <a:solidFill><a:schemeClr val="lt1"/></a:solidFill>
        <a:solidFill><a:schemeClr val="lt2"/></a:solidFill>
        <a:solidFill><a:schemeClr val="dk2"/></a:solidFill>
      </a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`;
}

const SLIDE_MASTER_ID = 0x80000000;
const SLIDE_LAYOUT_ID_BASE = 0x80000001;

function buildSlideMasterXml() {
  const layoutIds = LAYOUT_IDS.map((_, idx) => `<p:sldLayoutId id="${SLIDE_LAYOUT_ID_BASE + idx}" r:id="rId${idx + 1}"/>`).join('');
  return `${XML_HEADER}
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst>${layoutIds}</p:sldLayoutIdLst>
</p:sldMaster>`;
}

function buildSlideMasterRels() {
  const layoutRels = LAYOUT_IDS.map((_, idx) => (
    `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout${idx + 1}.xml"/>`
  )).join('');
  const themeRid = `rId${LAYOUT_IDS.length + 1}`;
  return `${XML_HEADER}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${layoutRels}
  <Relationship Id="${themeRid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`;
}

function buildSlideLayoutXml(layoutId) {
  const name = LAYOUT_SPECS[layoutId]?.masterName ?? layoutId;
  return `${XML_HEADER}
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld name="${escXml(name)}">
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`;
}

function buildSlideLayoutRels() {
  return `${XML_HEADER}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`;
}

function buildNotesMasterXml() {
  return `${XML_HEADER}
<p:notesMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
</p:notesMaster>`;
}

function buildNotesMasterRels() {
  return `${XML_HEADER}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`;
}

function buildNotesSlideXml(notesText, slideNum) {
  const paras = String(notesText ?? '').split(/\r?\n/).map((line) => (
    `<a:p><a:r><a:rPr lang="en-US" sz="1200"><a:latin typeface="Calibri"/></a:rPr><a:t>${escXml(line)}</a:t></a:r></a:p>`
  )).join('');
  return `${XML_HEADER}
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="457200"/><a:ext cx="5486400" cy="3086100"/></a:xfrm></p:spPr>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="3886200"/><a:ext cx="5486400" cy="4572000"/></a:xfrm></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/>${paras}</p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="4" name="Slide Number ${slideNum}"/><p:cNvSpPr/><p:nvPr><p:ph type="sldNum" idx="10"/></p:nvPr></p:nvSpPr>
        <p:spPr/>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:fld id="{A1B2C3D4-1A2B-3C4D-5E6F-A1B2C3D4E5F6}" type="slidenum"><a:t>${slideNum}</a:t></a:fld></a:p></p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:notes>`;
}

function buildNotesSlideRels(slideNum) {
  return `${XML_HEADER}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesMaster" Target="../notesMasters/notesMaster1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="../slides/slide${slideNum}.xml"/>
</Relationships>`;
}

/** Computes contain-fitted box inside (x, y, w, h) so logos/images keep natural aspect ratio. */
function containBox(box, naturalW, naturalH) {
  if (!naturalW || !naturalH || box.fit !== 'contain') {
    return { x: box.x, y: box.y, w: box.w, h: box.h };
  }
  const scale = Math.min(box.w / naturalW, box.h / naturalH);
  const w = naturalW * scale;
  const h = naturalH * scale;
  // Left-align identifiers in header/footer; centre partner logos and portraits.
  const leftAlign = box.role === 'identifier' || box.role === 'footer-logo';
  const x = leftAlign ? box.x : box.x + (box.w - w) / 2;
  const y = box.y + (box.h - h) / 2;
  return { x, y, w, h };
}

function rectFillXml(box) {
  if (box.gradient && box.gradient.includes('#0F6092')) {
    return `<a:gradFill><a:gsLst><a:gs pos="0"><a:srgbClr val="0F6092"/></a:gs><a:gs pos="55000"><a:srgbClr val="0A4A75"/></a:gs><a:gs pos="100000"><a:srgbClr val="011F32"/></a:gs></a:gsLst><a:lin ang="5400000" scaled="1"/></a:gradFill>`;
  }
  if (!box.fill || box.fill === 'none') return '<a:noFill/>';
  return `<a:solidFill><a:srgbClr val="${hex6(box.fill)}"/></a:solidFill>`;
}

function buildShapeXml(box, shapeId, mediaRef) {
  const name = escXml(box.role || `${box.kind}-${shapeId}`);

  if (box.kind === 'rect' || box.kind === 'line') {
    const isCircle = box.shape === 'circle';
    const isArch = Boolean(box.radii);
    const isRound = !isCircle && !isArch && box.radius && box.radius > 0 && box.w > 0 && box.h > 0;
    const adj = isRound ? Math.min(50000, Math.round((box.radius / Math.min(box.w, box.h)) * 100000)) : 0;
    const geom = isCircle
      ? '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>'
      : isArch
        ? '<a:prstGeom prst="round2SameRect"><a:avLst><a:gd name="adj1" fmla="val 50000"/><a:gd name="adj2" fmla="val 0"/></a:avLst></a:prstGeom>'
        : isRound
          ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${adj}"/></a:avLst></a:prstGeom>`
          : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
    const fill = box.kind === 'line'
      ? `<a:solidFill><a:srgbClr val="${hex6(box.stroke)}"/></a:solidFill>`
      : rectFillXml(box);
    const stroke = box.kind === 'rect' && box.stroke
      ? `<a:ln w="${Math.max(9525, Math.round((box.strokeWidth ?? 1) * 9525))}"><a:solidFill><a:srgbClr val="${hex6(box.stroke)}"/></a:solidFill></a:ln>`
      : '<a:ln><a:noFill/></a:ln>';

    return `<p:sp>
      <p:nvSpPr><p:cNvPr id="${shapeId}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
      <p:spPr>
        <a:xfrm><a:off x="${emu(box.x)}" y="${emu(box.y)}"/><a:ext cx="${emu(box.w)}" cy="${emu(box.h)}"/></a:xfrm>
        ${geom}
        ${fill}
        ${stroke}
      </p:spPr>
    </p:sp>`;
  }

  if (box.kind === 'text') {
    const bold = Number(box.fontWeight ?? 400) >= 600 ? ' b="1"' : '';
    const cap = box.uppercase ? ' cap="all"' : '';
    const spc = box.letterSpacing ? ` spc="${Math.round(box.letterSpacing * 50)}"` : '';
    const sz = pt100(box.fontSize);
    const color = hex6(box.color, '0B1220');
    const lnSpc = Math.round((box.lineHeight ?? 1.3) * 100000);
    const lIns = emu(box.padX ?? 0);
    const tIns = emu(box.padY ?? 0);
    const textValue = box.uppercase ? String(box.text ?? '').toUpperCase() : String(box.text ?? '');
    const paras = textValue.split(/\r?\n/).map((line) => (
      `<a:p><a:pPr algn="${alignAttr(box.align)}"><a:lnSpc><a:spcPct val="${lnSpc}"/></a:lnSpc></a:pPr><a:r><a:rPr lang="en-US" sz="${sz}"${bold}${cap}${spc} dirty="0"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Calibri"/><a:ea typeface="Calibri"/><a:cs typeface="Calibri"/></a:rPr><a:t>${escXml(line)}</a:t></a:r></a:p>`
    )).join('');

    return `<p:sp>
      <p:nvSpPr><p:cNvPr id="${shapeId}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
      <p:spPr>
        <a:xfrm><a:off x="${emu(box.x)}" y="${emu(box.y)}"/><a:ext cx="${emu(box.w)}" cy="${emu(box.h)}"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        <a:noFill/>
      </p:spPr>
      <p:txBody>
        <a:bodyPr wrap="square" lIns="${lIns}" tIns="${tIns}" rIns="${lIns}" bIns="${tIns}" anchor="${anchorAttr(box.valign)}"/>
        <a:lstStyle/>
        ${paras}
      </p:txBody>
    </p:sp>`;
  }

  if (box.kind === 'bullets') {
    const bold = Number(box.fontWeight ?? 400) >= 600 ? ' b="1"' : '';
    const sz = pt100(box.fontSize);
    const color = hex6(box.color, '0B1220');
    const bulletColor = hex6(box.bulletColor, '00629B');
    const lnSpc = Math.round((box.lineHeight ?? 1.35) * 100000);
    const spcAft = Math.round((box.itemGap ?? 20) * 50);
    const marL = emu(Math.round((box.fontSize ?? 28) * 1.1));
    const indent = -emu(Math.round((box.fontSize ?? 28) * 0.72));
    const paras = (box.items ?? []).map((item) => (
      `<a:p><a:pPr marL="${marL}" indent="${indent}" algn="l"><a:lnSpc><a:spcPct val="${lnSpc}"/></a:lnSpc><a:spcAft><a:spcPts val="${spcAft}"/></a:spcAft><a:buClr><a:srgbClr val="${bulletColor}"/></a:buClr><a:buFont typeface="Calibri"/><a:buChar char="&#x2022;"/></a:pPr><a:r><a:rPr lang="en-US" sz="${sz}"${bold} dirty="0"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Calibri"/><a:ea typeface="Calibri"/><a:cs typeface="Calibri"/></a:rPr><a:t>${escXml(item)}</a:t></a:r></a:p>`
    )).join('');

    return `<p:sp>
      <p:nvSpPr><p:cNvPr id="${shapeId}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
      <p:spPr>
        <a:xfrm><a:off x="${emu(box.x)}" y="${emu(box.y)}"/><a:ext cx="${emu(box.w)}" cy="${emu(box.h)}"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        <a:noFill/>
      </p:spPr>
      <p:txBody>
        <a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"/>
        <a:lstStyle/>
        ${paras}
      </p:txBody>
    </p:sp>`;
  }

  if (box.kind === 'image') {
    if (mediaRef?.rId) {
      const placed = containBox(box, mediaRef.width, mediaRef.height);
      const geom = box.shape === 'circle'
        ? '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>'
        : box.radius
          ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${Math.min(50000, Math.round((box.radius / Math.min(placed.w, placed.h)) * 100000))}"/></a:avLst></a:prstGeom>`
          : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
      const stroke = box.stroke
        ? `<a:ln w="${Math.round((box.strokeWidth ?? 2) * 9525)}"><a:solidFill><a:srgbClr val="${hex6(box.stroke)}"/></a:solidFill></a:ln>`
        : '<a:ln><a:noFill/></a:ln>';
      return `<p:pic>
        <p:nvPicPr>
          <p:cNvPr id="${shapeId}" name="${name}" descr="${escXml(box.alt ?? '')}"/>
          <p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>
          <p:nvPr/>
        </p:nvPicPr>
        <p:blipFill>
          <a:blip r:embed="${mediaRef.rId}"/>
          <a:stretch><a:fillRect/></a:stretch>
        </p:blipFill>
        <p:spPr>
          <a:xfrm><a:off x="${emu(placed.x)}" y="${emu(placed.y)}"/><a:ext cx="${emu(placed.w)}" cy="${emu(placed.h)}"/></a:xfrm>
          ${geom}
          ${stroke}
        </p:spPr>
      </p:pic>`;
    }
    // Placeholder box when image is missing or unresolved
    const bg = hex6(box.placeholderBg, 'E6EFF5');
    const ink = hex6(box.placeholderInk, '00629B');
    return `<p:sp>
      <p:nvSpPr><p:cNvPr id="${shapeId}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
      <p:spPr>
        <a:xfrm><a:off x="${emu(box.x)}" y="${emu(box.y)}"/><a:ext cx="${emu(box.w)}" cy="${emu(box.h)}"/></a:xfrm>
        <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 6000"/></a:avLst></a:prstGeom>
        <a:solidFill><a:srgbClr val="${bg}"/></a:solidFill>
        <a:ln w="19050"><a:solidFill><a:srgbClr val="${ink}"/></a:solidFill><a:prstDash val="dash"/></a:ln>
      </p:spPr>
      <p:txBody>
        <a:bodyPr wrap="square" anchor="ctr"/>
        <a:lstStyle/>
        <a:p><a:pPr algn="ctr"/><a:r><a:rPr lang="en-US" sz="1200" b="1"><a:solidFill><a:srgbClr val="${ink}"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${escXml(box.placeholderLabel || 'Upload image')}</a:t></a:r></a:p>
      </p:txBody>
    </p:sp>`;
  }

  return '';
}

/**
 * Generates an editable 16:9 OOXML `.pptx` buffer directly from `SlideScene[]`.
 * @param {object[]} scenes compiled scenes from buildDeck()
 * @param {{profile?: object, title?: string, author?: string, media?: Map<string, {bytes: Uint8Array, ext: 'png'|'jpeg', width?: number, height?: number}>}} [opts]
 * @returns {Uint8Array}
 */
export function buildPptx(scenes, { profile, palette, title = 'IEEE Presentation', author = 'IEEE Design Kit', media = new Map() } = {}) {
  const files = {};
  const addText = (path, text) => { files[path] = strToU8(text); };

  // Deduplicated media registry (`ppt/media/imageN.png|jpeg`)
  const mediaFiles = new Map();
  let mediaCounter = 0;
  const registerMedia = (src) => {
    if (!src) return null;
    const info = media instanceof Map ? media.get(src) : media?.[src];
    if (!info?.bytes?.length) return null;
    if (mediaFiles.has(src)) return mediaFiles.get(src);
    mediaCounter++;
    const ext = info.ext === 'jpeg' || info.ext === 'jpg' ? 'jpeg' : 'png';
    const target = `../media/image${mediaCounter}.${ext}`;
    files[`ppt/media/image${mediaCounter}.${ext}`] = info.bytes;
    const rec = { target, ext, width: info.width, height: info.height };
    mediaFiles.set(src, rec);
    return rec;
  };

  // Theme, slideMaster, 13 named slideLayouts, notesMaster
  addText('ppt/theme/theme1.xml', buildThemeXml(profile, palette));
  addText('ppt/slideMasters/slideMaster1.xml', buildSlideMasterXml());
  addText('ppt/slideMasters/_rels/slideMaster1.xml.rels', buildSlideMasterRels());
  LAYOUT_IDS.forEach((id, idx) => {
    addText(`ppt/slideLayouts/slideLayout${idx + 1}.xml`, buildSlideLayoutXml(id));
    addText(`ppt/slideLayouts/_rels/slideLayout${idx + 1}.xml.rels`, buildSlideLayoutRels());
  });
  addText('ppt/notesMasters/notesMaster1.xml', buildNotesMasterXml());
  addText('ppt/notesMasters/_rels/notesMaster1.xml.rels', buildNotesMasterRels());

  const slideOverrides = [];
  const notesOverrides = [];
  const presSlideRels = [];
  const presSlideIds = [];

  scenes.forEach((scene, sIdx) => {
    const slideNum = sIdx + 1;
    const layoutIdx = Math.max(0, LAYOUT_IDS.indexOf(scene.layout)) + 1;
    const rels = [
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout${layoutIdx}.xml"/>`,
    ];
    let nextRid = 2;

    if (scene.notes && String(scene.notes).trim()) {
      const notesRid = `rId${nextRid++}`;
      rels.push(`<Relationship Id="${notesRid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${slideNum}.xml"/>`);
      addText(`ppt/notesSlides/notesSlide${slideNum}.xml`, buildNotesSlideXml(scene.notes, slideNum));
      addText(`ppt/notesSlides/_rels/notesSlide${slideNum}.xml.rels`, buildNotesSlideRels(slideNum));
      notesOverrides.push(`<Override PartName="/ppt/notesSlides/notesSlide${slideNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`);
    }

    const slideMediaRids = new Map();
    let shapeId = 2;
    const shapesXml = (scene.boxes ?? []).map((box) => {
      let mediaRef = null;
      if (box.kind === 'image' && box.src && !box.isPlaceholder) {
        const rec = registerMedia(box.src);
        if (rec) {
          let rId = slideMediaRids.get(rec.target);
          if (!rId) {
            rId = `rId${nextRid++}`;
            slideMediaRids.set(rec.target, rId);
            rels.push(`<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${rec.target}"/>`);
          }
          mediaRef = { rId, width: rec.width, height: rec.height };
        }
      }
      return buildShapeXml(box, shapeId++, mediaRef);
    }).join('\n');

    const bgHex = hex6(scene.backgroundColor, 'FFFFFF');
    const slideXml = `${XML_HEADER}
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="${bgHex}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${shapesXml}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;

    addText(`ppt/slides/slide${slideNum}.xml`, slideXml);
    addText(`ppt/slides/_rels/slide${slideNum}.xml.rels`, `${XML_HEADER}\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
    slideOverrides.push(`<Override PartName="/ppt/slides/slide${slideNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`);
    const presRid = `rId${slideNum + 3}`;
    presSlideRels.push(`<Relationship Id="${presRid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${slideNum}.xml"/>`);
    presSlideIds.push(`<p:sldId id="${256 + sIdx}" r:id="${presRid}"/>`);
  });

  // presentation.xml & rels
  addText('ppt/presentation.xml', `${XML_HEADER}
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" saveSubsetFonts="1">
  <p:sldMasterIdLst><p:sldMasterId id="${SLIDE_MASTER_ID}" r:id="rId1"/></p:sldMasterIdLst>
  <p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst>
  <p:sldIdLst>${presSlideIds.join('')}</p:sldIdLst>
  <p:sldSz cx="${SLIDE_CX}" cy="${SLIDE_CY}"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`);

  addText('ppt/_rels/presentation.xml.rels', `${XML_HEADER}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesMaster" Target="notesMasters/notesMaster1.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
  ${presSlideRels.join('')}
</Relationships>`);

  // Package rels, docProps, [Content_Types].xml
  addText('_rels/.rels', `${XML_HEADER}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`);

  addText('docProps/core.xml', `${XML_HEADER}
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:title>${escXml(title)}</dc:title>
  <dc:creator>${escXml(author)}</dc:creator>
</cp:coreProperties>`);

  addText('docProps/app.xml', `${XML_HEADER}
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>IEEE Design Kit</Application>
  <Slides>${scenes.length}</Slides>
  <PresentationFormat>On-screen Show (16:9)</PresentationFormat>
</Properties>`);

  const layoutOverrides = LAYOUT_IDS.map((_, idx) => (
    `<Override PartName="/ppt/slideLayouts/slideLayout${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>`
  )).join('');

  addText('[Content_Types].xml', `${XML_HEADER}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/notesMasters/notesMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
  ${layoutOverrides}
  ${slideOverrides.join('')}
  ${notesOverrides.join('')}
</Types>`);

  return zipSync(files, { level: 6 });
}
