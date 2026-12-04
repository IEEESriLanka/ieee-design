// Visual representations for the /brand/ieee-sri-lanka-section/ and /brand/ieee-master/
// pages on design.ieee.lk. Every colour, ratio, identifier and clear-space metric comes
// straight from engine/profiles so the visuals never drift from what the studio checks.

import { contrastRatio, getProfile } from '../engine/profiles/index.js';
import { esc } from '../studio/ui/html.js';

const COPY_ICON = `<svg class="icon-copy" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><svg class="icon-check" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 13l4 4L19 7"/></svg>`;
const DO_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 13l4 4L19 7"/></svg>`;
const DONT_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>`;

/** Computes the strongest AA/AAA text pairing badge for a swatch hex. */
function contrastBadge(hex, darkGround) {
  const onWhite = contrastRatio(hex, '#FFFFFF');
  const onDark = contrastRatio(hex, darkGround);
  if (onWhite >= 7) return { text: `${onWhite.toFixed(1)}:1 on white`, level: 'AAA' };
  if (onWhite >= 4.5) return { text: `${onWhite.toFixed(1)}:1 on white`, level: 'AA' };
  if (onDark >= 7) return { text: `${onDark.toFixed(1)}:1 on dark`, level: 'AAA' };
  if (onDark >= 4.5) return { text: `${onDark.toFixed(1)}:1 on dark`, level: 'AA' };
  return { text: 'Ground or accent', level: 'DECO' };
}

/** One colour swatch card with a true-colour chip, computed WCAG badge and Invoker copy button. */
function swatchCard({ id, name, hex, role, darkGround, compact = false }) {
  const upper = hex.toUpperCase();
  const codeId = `hex-${id}`;
  const badge = contrastBadge(upper, darkGround);
  const lightChip = contrastRatio(upper, '#FFFFFF') < 1.25;
  return `<article class="swatch-card${compact ? ' swatch-compact' : ''}">
  <div class="swatch-chip${lightChip ? ' swatch-chip-light' : ''}" style="background:${upper}" aria-hidden="true"></div>
  <div class="swatch-body">
    <div class="swatch-top">
      <strong class="swatch-name">${esc(name)}</strong>
      <span class="swatch-badge badge-${badge.level.toLowerCase()}">${esc(badge.level)}</span>
    </div>
    ${role ? `<p class="swatch-role">${esc(role)}</p>` : ''}
    <div class="swatch-meta">
      <code id="${esc(codeId)}" class="swatch-hex">${upper}</code>
      <span class="copy">
        <button type="button" class="copy-button" command="--copy" commandfor="${esc(codeId)}" aria-label="Copy ${upper} (${esc(name)})">${COPY_ICON}</button>
        <span class="copy-tip" role="status"></span>
      </span>
    </div>
    ${compact ? '' : `<p class="swatch-ratio">${esc(badge.text)}</p>`}
  </div>
</article>`;
}

// ------------------------------------------------------------------ palettes

function sectionPalette(profile) {
  const t = profile.tokens;
  const core = [
    { id: 'sl-blue', name: 'IEEE Blue', hex: t.blue, role: 'Primary brand anchor, pills, links and accent bars' },
    { id: 'sl-blue-deep', name: 'Deep Blue', hex: t.blueDeep, role: 'Feature cards, call-to-action fills and headings on light' },
    { id: 'sl-navy0', name: 'Section Navy', hex: t.navy0, role: 'Dark flyer ground for occasions, panels and awards' },
    { id: 'sl-navy-panel', name: 'Navy Panel', hex: t.navyPanel, role: 'Elevated detail cards and speaker cards on navy' },
    { id: 'sl-ground', name: 'Pale Ground', hex: t.ground, role: 'Calm light ground for notices, lineups and thank-yous' },
    { id: 'sl-wash2', name: 'Glow Wash', hex: t.wash2, role: 'Opaque radial glow peak on light grounds' },
    { id: 'sl-gold', name: 'Section Gold', hex: t.gold, role: 'Accent for congratulations, roles and calls to action' },
    { id: 'sl-ink', name: 'Section Ink', hex: t.ink, role: 'Primary body and headline ink on light grounds' },
  ];
  const cards = core.map((s) => swatchCard({ ...s, darkGround: t.navy0 })).join('');

  const excomSpecimen = `<section class="excom-showcase" aria-labelledby="excom-title">
  <div class="excom-copy">
    <p class="bv-eyebrow-dark">Section people ground</p>
    <h3 id="excom-title">The ExCom blue gradient</h3>
    <p>Every person on an IEEE Sri Lanka Section piece sits on this three-stop vertical gradient, with a transparent PNG cut-out or an ExCom headshot already placed on it.</p>
    <div class="excom-stops">
      <div class="excom-stop">
        <span class="stop-dot" style="background:${t.exTop}" aria-hidden="true"></span>
        <span>Top</span>
        <code id="hex-excom-top">${t.exTop}</code>
        <span class="copy"><button type="button" class="copy-button copy-on-dark" command="--copy" commandfor="hex-excom-top" aria-label="Copy ${t.exTop} (ExCom top)">${COPY_ICON}</button><span class="copy-tip" role="status"></span></span>
      </div>
      <div class="excom-stop">
        <span class="stop-dot" style="background:${t.exMid}" aria-hidden="true"></span>
        <span>Mid</span>
        <code id="hex-excom-mid">${t.exMid}</code>
        <span class="copy"><button type="button" class="copy-button copy-on-dark" command="--copy" commandfor="hex-excom-mid" aria-label="Copy ${t.exMid} (ExCom mid)">${COPY_ICON}</button><span class="copy-tip" role="status"></span></span>
      </div>
      <div class="excom-stop">
        <span class="stop-dot" style="background:${t.exBot}" aria-hidden="true"></span>
        <span>Base</span>
        <code id="hex-excom-bot">${t.exBot}</code>
        <span class="copy"><button type="button" class="copy-button copy-on-dark" command="--copy" commandfor="hex-excom-bot" aria-label="Copy ${t.exBot} (ExCom base)">${COPY_ICON}</button><span class="copy-tip" role="status"></span></span>
      </div>
      <div class="excom-stop">
        <span class="stop-dot" style="background:${t.surname}" aria-hidden="true"></span>
        <span>Surname</span>
        <code id="hex-excom-sur">${t.surname}</code>
        <span class="copy"><button type="button" class="copy-button copy-on-dark" command="--copy" commandfor="hex-excom-sur" aria-label="Copy ${t.surname} (Surname blue)">${COPY_ICON}</button><span class="copy-tip" role="status"></span></span>
      </div>
    </div>
  </div>
  <figure class="excom-diagram">
    <svg viewBox="0 0 280 310" role="img" aria-labelledby="excom-svg-title">
      <title id="excom-svg-title">Diagram of a Section speaker card showing a cut-out portrait silhouette on the ExCom blue gradient from #0F6092 to #011F32, with the first name in white and the surname in bright blue #2EA3F2</title>
      <defs>
        <linearGradient id="bv-excom-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${t.exTop}"/>
          <stop offset="52%" stop-color="${t.exMid}"/>
          <stop offset="100%" stop-color="${t.exBot}"/>
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="268" height="298" rx="20" fill="url(#bv-excom-grad)" stroke="#2E6F9E" stroke-width="2"/>
      <g aria-hidden="true">
        <text x="140" y="38" text-anchor="middle" fill="${t.exLabel}" font-size="11" font-weight="700" letter-spacing="2.2">KEYNOTE SPEAKER</text>
        <circle cx="140" cy="112" r="34" fill="#CBE7FA"/>
        <path d="M74 214c8-38 35-58 66-58s58 20 66 58z" fill="#CBE7FA"/>
        <rect x="24" y="214" width="232" height="2" fill="#2E6F9E"/>
        <text x="140" y="248" text-anchor="middle" font-size="21" font-weight="800">
          <tspan fill="#FFFFFF">Dr. Kavindi </tspan><tspan fill="${t.surname}">Perera</tspan>
        </text>
        <text x="140" y="274" text-anchor="middle" fill="${t.mist}" font-size="12.5" font-weight="600">Chair, Power and Energy</text>
      </g>
    </svg>
  </figure>
</section>`;

  return `<section class="bv-section" aria-labelledby="bv-palette">
  <div class="bv-head">
    <p class="bv-eyebrow">Colour system</p>
    <h2 id="bv-palette">Section palette and grounds</h2>
    <p>Navy and pale grey grounds lit by opaque IEEE Blue glows, with Section Gold as the accent. Click any hex value to copy it.</p>
  </div>
  <div class="swatch-grid">${cards}</div>
  ${excomSpecimen}
</section>`;
}

function masterPalette(profile) {
  const t = profile.tokens;
  const primary = [
    { id: 'm-blue', name: 'IEEE Blue', hex: t.blue, role: 'Mandatory primary colour on every piece' },
    { id: 'm-dark-blue', name: 'Dark Blue', hex: t.darkBlue, role: 'Dark ground and primary heading ink' },
    { id: 'm-black', name: 'Black', hex: t.black, role: 'High-contrast print ink and monochrome marks' },
    { id: 'm-gray', name: 'Neutral Gray', hex: t.gray, role: 'Secondary rules and subtle metadata' },
    { id: 'm-white', name: 'White', hex: t.white, role: 'Clean light canvas and partner bands' },
    { id: 'm-blue10', name: 'Blue 10% tint', hex: t.blue10, role: 'Lightest allowed tint for panels and glow edges' },
    { id: 'm-blue20', name: 'Blue 20% tint', hex: t.blue20, role: 'Glow peaks and secondary text on Dark Blue' },
    { id: 'm-gray10', name: 'Gray 10% tint', hex: t.gray10, role: 'Soft off-white ground for light treatments' },
  ];
  const secondary = [
    { id: 'm-cyan', name: 'Cyan', hex: t.cyan },
    { id: 'm-teal', name: 'Teal', hex: t.teal },
    { id: 'm-dark-teal', name: 'Dark Teal', hex: t.darkTeal },
    { id: 'm-dark-green', name: 'Dark Green', hex: t.darkGreen },
    { id: 'm-green', name: 'Green', hex: t.green },
    { id: 'm-olive', name: 'Olive Green', hex: t.olive },
    { id: 'm-bright-green', name: 'Bright Green', hex: t.brightGreen },
    { id: 'm-yellow', name: 'Yellow', hex: t.yellow },
    { id: 'm-dark-yellow', name: 'Dark Yellow', hex: t.darkYellow },
    { id: 'm-orange', name: 'Orange', hex: t.orange },
    { id: 'm-dark-orange', name: 'Dark Orange', hex: t.darkOrange },
    { id: 'm-red', name: 'Red', hex: t.red },
    { id: 'm-dark-red', name: 'Dark Red', hex: t.darkRed },
    { id: 'm-purple', name: 'Purple', hex: t.purple },
    { id: 'm-dark-purple', name: 'Dark Purple', hex: t.darkPurple },
  ];

  return `<section class="bv-section" aria-labelledby="bv-palette">
  <div class="bv-head">
    <p class="bv-eyebrow">Colour system</p>
    <h2 id="bv-palette">IEEE Blue, neutrals and allowed tints</h2>
    <p>IEEE Blue (#00629B) anchors every piece. Tints are allowed down to 10 per cent and no lighter, and every text pair meets WCAG AA (4.5 to 1). Click any hex value to copy it.</p>
  </div>
  <div class="swatch-grid">${primary.map((s) => swatchCard({ ...s, darkGround: t.darkBlue })).join('')}</div>
  <div class="bv-subhead">
    <h3>IEEE secondary and accent palette</h3>
    <p>Approved accents for highlights, categories and graphic details alongside IEEE Blue.</p>
  </div>
  <div class="swatch-grid swatch-grid-compact">${secondary.map((s) => swatchCard({ ...s, darkGround: t.darkBlue, compact: true })).join('')}</div>
</section>`;
}

// ------------------------------------------------------------------ identifiers & clear space

const VARIATION = { 'full-colour': 'Full colour', 'reversed-white': 'Reversed white', monochrome: 'Monochrome black' };

function sectionIdentifiersVisual(profile) {
  const rank = (f) => (f.file.includes('Flag') ? 20 : f.layout === 'stacked' ? 10 : 0) + Object.keys(VARIATION).indexOf(f.variation);
  const tiles = [...profile.identifiers].sort((a, b) => rank(a) - rank(b)).map((f) => {
    const name = f.file.replace(/\.svg$/i, '').replace(/\s+-\s+/g, ', ');
    const ground = f.ground === 'dark' ? (f.file.includes('Horizontal') ? 'blue' : 'navy') : 'light';
    const use = f.ground === 'dark' ? 'Dark, IEEE Blue or black grounds' : 'White and pale grounds';
    const layout = f.file.includes('Flag') ? 'flag' : f.layout;
    const tag = f.file.includes('Flag') ? 'Flag mark' : f.layout === 'horizontal' && f.variation === 'full-colour' ? 'Primary default' : f.layout === 'stacked' ? 'Narrow fallback' : 'Official variant';
    return `<article class="id-card id-ground-${ground}">
  <div class="id-stage"><img src="/engine/profiles/${profile.id}/identifiers/${encodeURIComponent(f.file)}" alt="${esc(name)}" class="id-${layout}"></div>
  <div class="id-meta">
    <span class="id-tag">${esc(tag)}</span>
    <strong>${esc(VARIATION[f.variation] ?? f.variation)}, ${esc(layout)}</strong>
    <span>${esc(use)}</span>
  </div>
</article>`;
  }).join('');

  const blueprint = clearSpaceBlueprint({
    title: 'Section identifier clear space and minimum size blueprint',
    printClear: '1x height on all sides',
    screenClear: '1x height on all sides',
    printMin: '22.225 mm (0.875 in)',
    screenMin: '100 px minimum',
    note: 'Horizontal identifier first. Stacked only where horizontal cannot fit at minimum width.',
    label: 'IEEE SRI LANKA SECTION',
  });

  return `<section class="bv-section" aria-labelledby="bv-identifiers">
  <div class="bv-head">
    <p class="bv-eyebrow">Official lock-ups</p>
    <h2 id="bv-identifiers">Identifier pack and clear space</h2>
    <p>The kit ships the official Section identifier SVGs unchanged, selects the right file for every ground, and protects clear space automatically.</p>
  </div>
  <div class="id-grid">${tiles}</div>
  ${blueprint}
</section>`;
}

function masterIdentifiersVisual() {
  const twoFiles = `<div class="unit-logo-grid">
  <article class="id-card id-ground-light">
    <div class="id-stage">
      <svg viewBox="0 0 320 76" class="unit-lockup-svg" role="img" aria-labelledby="m-light-title">
        <title id="m-light-title">Master brand unit lock-up diagram on a white ground showing the IEEE master mark separated by a vertical rule from the unit name</title>
        <g aria-hidden="true">
          <rect x="16" y="18" width="96" height="40" rx="8" fill="#E6EFF5" stroke="#00629B" stroke-width="2"/>
          <text x="64" y="43" text-anchor="middle" fill="#00629B" font-size="14" font-weight="800">IEEE MARK</text>
          <line x1="128" y1="16" x2="128" y2="60" stroke="#00629B" stroke-width="2"/>
          <text x="144" y="36" fill="#002855" font-size="15" font-weight="800">Your Unit Name</text>
          <text x="144" y="54" fill="#46566B" font-size="11.5" font-weight="600">Student Branch or Chapter</text>
        </g>
      </svg>
    </div>
    <div class="id-meta">
      <span class="id-tag">Light grounds</span>
      <strong>Full-colour or blue unit file</strong>
      <span>Used on white and pale grey treatments. Upload from brand-experience.ieee.org.</span>
    </div>
  </article>
  <article class="id-card id-ground-navy">
    <div class="id-stage">
      <svg viewBox="0 0 320 76" class="unit-lockup-svg" role="img" aria-labelledby="m-dark-title">
        <title id="m-dark-title">Master brand reversed white unit lock-up diagram on a Dark Blue ground showing the reversed mark separated by a vertical rule from the white unit name</title>
        <g aria-hidden="true">
          <rect x="16" y="18" width="96" height="40" rx="8" fill="#0F3C6E" stroke="#CCE0EB" stroke-width="2"/>
          <text x="64" y="43" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="800">IEEE MARK</text>
          <line x1="128" y1="16" x2="128" y2="60" stroke="#CCE0EB" stroke-width="2"/>
          <text x="144" y="36" fill="#FFFFFF" font-size="15" font-weight="800">Your Unit Name</text>
          <text x="144" y="54" fill="#CCE0EB" font-size="11.5" font-weight="600">Reversed white PNG or SVG</text>
        </g>
      </svg>
    </div>
    <div class="id-meta">
      <span class="id-tag">Dark grounds</span>
      <strong>Reversed white unit file</strong>
      <span>Unlocks dark and IEEE Blue treatments. The kit never fakes or recolours a logo.</span>
    </div>
  </article>
</div>`;

  const blueprint = clearSpaceBlueprint({
    title: 'IEEE master brand clear space and minimum size blueprint',
    printClear: '1x height on all sides',
    screenClear: '0.5x height on all sides',
    printMin: '31.75 mm (1.25 in)',
    screenMin: 'Keep legible at feed size',
    note: 'Never use the kite or IEEE letters on their own. Always keep a dividing line between the master brand and your unit name.',
    label: 'IEEE  |  UNIT IDENTIFIER',
  });

  return `<section class="bv-section" aria-labelledby="bv-identifiers">
  <div class="bv-head">
    <p class="bv-eyebrow">Unit logos</p>
    <h2 id="bv-identifiers">Two-file logo system and clear space</h2>
    <p>The kit ships no IEEE marks in the master profile. Upload your official light-ground and reversed white unit files once, and the studio guards size and clear space on every piece.</p>
  </div>
  ${twoFiles}
  ${blueprint}
</section>`;
}

function clearSpaceBlueprint({ title, printClear, screenClear, printMin, screenMin, note, label }) {
  return `<div class="blueprint-card">
  <figure class="blueprint-art">
    <svg viewBox="0 0 640 220" role="img" aria-labelledby="bp-title">
      <title id="bp-title">${esc(title)}: clear space ${esc(printClear)} in print, ${esc(screenClear)} on screen, minimum print width ${esc(printMin)}</title>
      <g aria-hidden="true">
        <rect x="20" y="18" width="600" height="184" rx="14" fill="#F2F5F9" stroke="#C5D5E6" stroke-width="1.5"/>
        <rect x="112" y="42" width="416" height="136" rx="10" fill="#E3F0F7" stroke="#00629B" stroke-width="1.5" stroke-dasharray="6 5"/>
        <rect x="176" y="78" width="288" height="64" rx="8" fill="#00629B"/>
        <text x="320" y="116" text-anchor="middle" fill="#FFFFFF" font-size="16" font-weight="800" letter-spacing="1.2">${esc(label)}</text>
        <line x1="320" y1="42" x2="320" y2="78" stroke="#0B4F8A" stroke-width="1.5"/>
        <text x="330" y="65" fill="#0B4F8A" font-size="12" font-weight="700">H clear</text>
        <line x1="112" y1="110" x2="176" y2="110" stroke="#0B4F8A" stroke-width="1.5"/>
        <text x="144" y="102" text-anchor="middle" fill="#0B4F8A" font-size="12" font-weight="700">H</text>
        <line x1="464" y1="110" x2="528" y2="110" stroke="#0B4F8A" stroke-width="1.5"/>
        <text x="496" y="102" text-anchor="middle" fill="#0B4F8A" font-size="12" font-weight="700">H</text>
        <line x1="176" y1="162" x2="464" y2="162" stroke="#0B1220" stroke-width="1.5"/>
        <line x1="176" y1="156" x2="176" y2="168" stroke="#0B1220" stroke-width="1.5"/>
        <line x1="464" y1="156" x2="464" y2="168" stroke="#0B1220" stroke-width="1.5"/>
        <text x="320" y="191" text-anchor="middle" fill="#0B1220" font-size="12.5" font-weight="700">Min print width: ${esc(printMin)}</text>
      </g>
    </svg>
  </figure>
  <dl class="blueprint-specs">
    <div><dt>Print clear space</dt><dd>${esc(printClear)}</dd></div>
    <div><dt>Screen clear space</dt><dd>${esc(screenClear)}</dd></div>
    <div><dt>Print minimum width</dt><dd>${esc(printMin)}</dd></div>
    <div><dt>Screen minimum width</dt><dd>${esc(screenMin)}</dd></div>
  </dl>
  <p class="blueprint-note">${esc(note)}</p>
</div>`;
}

// ------------------------------------------------------------------ typography & co-branding

function typographyAndCobranding(profileId) {
  const isSection = profileId === 'ieee-sri-lanka-section';
  const fonts = isSection
    ? [
      { name: 'Open Sans', tag: 'Default graphic face', note: 'Social media, flyers, posters, certificates, slides and email.' },
      { name: 'Outfit / Poppins', tag: 'Match series only', note: 'Only when matching an existing Section series set in Outfit or Poppins.' },
      { name: 'Noto Sans Sinhala & Tamil', tag: 'Automatic fallback', note: 'Trilingual titles, names and copy set cleanly without missing glyphs.' },
    ]
    : [
      { name: 'Open Sans', tag: 'Every graphic and UI', note: 'Body text, headings, labels and details on every exported graphic.' },
      { name: 'Lora', tag: 'Web headings only', note: 'Reserved for web page headings. Using Lora on a graphic raises a warning.' },
      { name: 'Noto Sans Sinhala & Tamil', tag: 'Automatic fallback', note: 'Multi-script names and copy fall back cleanly with matching weight.' },
    ];

  return `<section class="bv-section" aria-labelledby="bv-type">
  <div class="bv-head">
    <p class="bv-eyebrow">Type &amp; layout rhythm</p>
    <h2 id="bv-type">Typography hierarchy and co-branding</h2>
    <p>Strong, short headlines balanced automatically to prevent orphan words, paired with strict partner hierarchy so IEEE always leads.</p>
  </div>
  <div class="bv-two-col">
    <article class="visual-panel">
      <p class="panel-tag">Type specimen &amp; allowed faces</p>
      <div class="type-specimen" aria-hidden="true">
        <span class="ts-kicker">ANNUAL CONGRESS 2026</span>
        <strong class="ts-display">Engineering what comes next.</strong>
        <span class="ts-body">Saturday, 14 November 2026 · BMICH, Colombo · 9.00 am to 5.00 pm</span>
      </div>
      <ul class="font-pill-list">
        ${fonts.map((f) => `<li><div><strong>${esc(f.name)}</strong><span class="font-tag">${esc(f.tag)}</span></div><p>${esc(f.note)}</p></li>`).join('')}
      </ul>
    </article>
    <article class="visual-panel">
      <p class="panel-tag">Co-branding &amp; partner band</p>
      <figure class="cobrand-diagram">
        <svg viewBox="0 0 420 230" role="img" aria-labelledby="cb-title">
          <title id="cb-title">Co-branding layout blueprint: IEEE identifier dominant at top with protected clear space, and up to six partner logos below on a white band scaled smaller than the identifier with thin vertical dividers</title>
          <g aria-hidden="true">
            <rect x="8" y="8" width="404" height="214" rx="14" fill="${isSection ? '#000A27' : '#002855'}"/>
            <rect x="118" y="24" width="184" height="36" rx="7" fill="#00629B" stroke="#7CC4F2" stroke-width="1.5"/>
            <text x="210" y="47" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="800">IEEE IDENTIFIER (100%)</text>
            <rect x="44" y="76" width="332" height="44" rx="6" fill="#0D2C52"/>
            <text x="210" y="103" text-anchor="middle" fill="#CBE7FA" font-size="12" font-weight="700">Title, speaker lineup and event details</text>
            <rect x="8" y="140" width="404" height="82" rx="0" fill="#FFFFFF"/>
            <text x="210" y="159" text-anchor="middle" fill="#46566B" font-size="10" font-weight="700" letter-spacing="1.4">IN PARTNERSHIP WITH (UP TO 6)</text>
            <rect x="40" y="172" width="66" height="28" rx="5" fill="#E3F0F7" stroke="#B7CFE0"/>
            <text x="73" y="190" text-anchor="middle" fill="#0B4F8A" font-size="10.5" font-weight="700">Partner 1</text>
            <line x1="124" y1="174" x2="124" y2="198" stroke="#C5D5E6" stroke-width="1.5"/>
            <rect x="142" y="172" width="66" height="28" rx="5" fill="#E3F0F7" stroke="#B7CFE0"/>
            <text x="175" y="190" text-anchor="middle" fill="#0B4F8A" font-size="10.5" font-weight="700">Partner 2</text>
            <line x1="226" y1="174" x2="226" y2="198" stroke="#C5D5E6" stroke-width="1.5"/>
            <rect x="244" y="172" width="66" height="28" rx="5" fill="#E3F0F7" stroke="#B7CFE0"/>
            <text x="277" y="190" text-anchor="middle" fill="#0B4F8A" font-size="10.5" font-weight="700">Partner 3</text>
            <line x1="328" y1="174" x2="328" y2="198" stroke="#C5D5E6" stroke-width="1.5"/>
            <rect x="342" y="172" width="46" height="28" rx="5" fill="#E3F0F7" stroke="#B7CFE0"/>
            <text x="365" y="190" text-anchor="middle" fill="#0B4F8A" font-size="10.5" font-weight="700">...6</text>
          </g>
        </svg>
      </figure>
      <ul class="rule-bullets">
        <li>IEEE keeps equal or greater prominence on every layout.</li>
        <li>At most 6 partner logos, equalised to a common visual area and always smaller than the IEEE identifier.</li>
        <li>Partners rest on a solid white band separated by clean hairline rules, never inside logo clear space.</li>
      </ul>
    </article>
  </div>
</section>`;
}

// ------------------------------------------------------------------ visual Do vs Don't cards

function doDontSection(profileId) {
  const isSection = profileId === 'ieee-sri-lanka-section';
  const items = [
    {
      topic: 'Ground & identifier contrast',
      doTitle: 'Match file to ground',
      doText: 'Reversed white mark on Navy or IEEE Blue; full-colour or black mark on white and pale grey.',
      dontTitle: 'Never recolour or clash',
      dontText: 'Never place a dark mark on navy, a white mark on pale grey, or any identifier over faces or clutter.',
      art: `<svg viewBox="0 0 360 88" role="img" aria-label="Comparison: white mark on navy passes, dark mark on navy fails"><g aria-hidden="true">
        <rect x="0" y="0" width="172" height="88" rx="10" fill="#000A27"/>
        <rect x="34" y="28" width="104" height="32" rx="6" fill="#00629B" stroke="#FFFFFF" stroke-width="1.5"/>
        <text x="86" y="49" text-anchor="middle" fill="#FFFFFF" font-size="11.5" font-weight="800">WHITE ON DARK</text>
        <rect x="188" y="0" width="172" height="88" rx="10" fill="#000A27"/>
        <rect x="222" y="28" width="104" height="32" rx="6" fill="#102544" stroke="#2D4769" stroke-width="1.5"/>
        <text x="274" y="49" text-anchor="middle" fill="#3B5372" font-size="11.5" font-weight="800">LOW CONTRAST</text>
        <line x1="210" y1="16" x2="338" y2="72" stroke="#D94B5A" stroke-width="3"/>
      </g></svg>`,
    },
    isSection ? {
      topic: 'People & speaker lineups',
      doTitle: 'ExCom gradient + cut-outs',
      doText: 'Place transparent PNG cut-outs (or ExCom headshots) on the ExCom blue gradient in protocol order.',
      dontTitle: 'No unstyled backgrounds',
      dontText: 'Never drop an uncropped room photo onto a Section person piece unless it already sits on the ExCom gradient.',
      art: `<svg viewBox="0 0 360 88" role="img" aria-label="Comparison: Section cut-out on ExCom gradient passes, raw room photo fails"><defs><linearGradient id="dd-ex" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0F6092"/><stop offset="100%" stop-color="#011F32"/></linearGradient></defs><g aria-hidden="true">
        <rect x="0" y="0" width="172" height="88" rx="10" fill="url(#dd-ex)"/>
        <circle cx="86" cy="34" r="16" fill="#D5EEFF"/><path d="M54 88c6-20 18-30 32-30s26 10 32 30z" fill="#D5EEFF"/>
        <rect x="188" y="0" width="172" height="88" rx="10" fill="#E8D8C3"/>
        <rect x="206" y="14" width="44" height="40" fill="#B89B78"/><rect x="294" y="18" width="48" height="48" fill="#A08564"/>
        <circle cx="274" cy="34" r="16" fill="#5A4634"/><path d="M242 88c6-20 18-30 32-30s26 10 32 30z" fill="#5A4634"/>
        <line x1="210" y1="14" x2="338" y2="74" stroke="#BA0C2F" stroke-width="3"/>
      </g></svg>`,
    } : {
      topic: 'People & speaker portraits',
      doTitle: 'Clean circular or rounded frames',
      doText: 'Use a cut-out or an ordinary photo framed cleanly at its focal point in IEEE Blue and Dark Blue.',
      dontTitle: 'Never borrow Section ExCom',
      dontText: 'The ExCom blue gradient belongs only to the IEEE Sri Lanka Section. Master units keep their own palette.',
      art: `<svg viewBox="0 0 360 88" role="img" aria-label="Comparison: circular portrait on IEEE Blue passes, ExCom gradient on master fails"><defs><linearGradient id="dd-exm" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0F6092"/><stop offset="100%" stop-color="#011F32"/></linearGradient></defs><g aria-hidden="true">
        <rect x="0" y="0" width="172" height="88" rx="10" fill="#E6EFF5"/>
        <circle cx="86" cy="44" r="30" fill="#00629B" stroke="#FFFFFF" stroke-width="3"/>
        <circle cx="86" cy="37" r="10" fill="#FFFFFF"/><path d="M68 65c4-11 11-16 18-16s14 5 18 16z" fill="#FFFFFF"/>
        <rect x="188" y="0" width="172" height="88" rx="10" fill="url(#dd-exm)"/>
        <text x="274" y="48" text-anchor="middle" fill="#CBE7FA" font-size="11" font-weight="700">SECTION ONLY</text>
        <line x1="210" y1="14" x2="338" y2="74" stroke="#D94B5A" stroke-width="3"/>
      </g></svg>`,
    },
    {
      topic: 'Awards without prizes',
      doTitle: 'Celebrate the recognition',
      doText: 'Make the award title the hero and state what the achievement recognises.',
      dontTitle: isSection ? 'Never mention prizes (refused)' : 'Avoid prize wording (warning)',
      dontText: 'Never write cash amounts, plaques, trophies, medals or fee waivers on any award graphic.',
      art: `<svg viewBox="0 0 360 88" role="img" aria-label="Comparison: naming the award passes, naming cash or trophies fails"><g aria-hidden="true">
        <rect x="0" y="0" width="172" height="88" rx="10" fill="#F2F5F9" stroke="#C5D5E6"/>
        <text x="86" y="38" text-anchor="middle" fill="#00629B" font-size="12" font-weight="800">BEST VOLUNTEER</text>
        <text x="86" y="58" text-anchor="middle" fill="#46566B" font-size="10.5" font-weight="600">Outstanding service</text>
        <rect x="188" y="0" width="172" height="88" rx="10" fill="#FBECEF" stroke="#E5B7C0"/>
        <text x="274" y="38" text-anchor="middle" fill="#8F1D2C" font-size="12" font-weight="800">WIN LKR 50,000</text>
        <text x="274" y="58" text-anchor="middle" fill="#8F1D2C" font-size="10.5" font-weight="600">+ Trophy &amp; Plaque</text>
        <line x1="210" y1="14" x2="338" y2="74" stroke="#BA0C2F" stroke-width="3"/>
      </g></svg>`,
    },
    {
      topic: 'PDF-safe visuals & clean copy',
      doTitle: 'Opaque glows & clean ranges',
      doText: 'Solid radial glows, pre-baked background scenes, and "12 to 14 May" with no em or en dashes.',
      dontTitle: 'No rgba, blur or long dashes',
      dontText: 'Alpha blur prints as grey boxes on mobile PDFs, and em or en dashes are refused by the studio.',
      art: `<svg viewBox="0 0 360 88" role="img" aria-label="Comparison: clean opaque design passes, blurred grey PDF artifact fails"><g aria-hidden="true">
        <rect x="0" y="0" width="172" height="88" rx="10" fill="#000A27"/>
        <circle cx="86" cy="44" r="34" fill="#0786D3"/>
        <circle cx="86" cy="44" r="22" fill="#000A27"/>
        <text x="86" y="48" text-anchor="middle" fill="#FFFFFF" font-size="11" font-weight="700">12 to 14 May</text>
        <rect x="188" y="0" width="172" height="88" rx="10" fill="#6F7782"/>
        <rect x="212" y="20" width="124" height="48" rx="8" fill="#9AA2AC"/>
        <text x="274" y="48" text-anchor="middle" fill="#2A2F36" font-size="11" font-weight="700">rgba / blur box</text>
        <line x1="210" y1="14" x2="338" y2="74" stroke="#BA0C2F" stroke-width="3"/>
      </g></svg>`,
    },
  ];

  return `<section class="bv-section" aria-labelledby="bv-dodont">
  <div class="bv-head">
    <p class="bv-eyebrow">Automated checks</p>
    <h2 id="bv-dodont">Do and do not at a glance</h2>
    <p>Every rule below is verified by the design engine before you export a PNG or PDF.</p>
  </div>
  <div class="dodont-grid">
    ${items.map((item) => `<article class="dodont-card">
      <h3>${esc(item.topic)}</h3>
      <div class="dodont-art">${item.art}</div>
      <div class="dodont-cols">
        <div class="dd-do"><span class="dd-pill dd-pill-do">${DO_ICON} Do</span><strong>${esc(item.doTitle)}</strong><p>${esc(item.doText)}</p></div>
        <div class="dd-dont"><span class="dd-pill dd-pill-dont">${DONT_ICON} Avoid</span><strong>${esc(item.dontTitle)}</strong><p>${esc(item.dontText)}</p></div>
      </div>
    </article>`).join('')}
  </div>
</section>`;
}

/** Builds the complete visual brand showcase HTML for a profile page. */
export function brandVisualsHtml(profileId) {
  const profile = getProfile(profileId);
  const isSection = profileId === 'ieee-sri-lanka-section';
  return `<div class="brand-visuals">
  ${isSection ? sectionPalette(profile) : masterPalette(profile)}
  ${isSection ? sectionIdentifiersVisual(profile) : masterIdentifiersVisual()}
  ${typographyAndCobranding(profileId)}
  ${doDontSection(profileId)}
</div>`;
}
