// Two-font deterministic text fit checker (Spec 7.9):
// Every slide text box is checked against BOTH Open Sans (used in HTML preview and vector PDF)
// and Calibri (used in the editable .pptx for PowerPoint and Google Slides).
// Plain ES module, no Node APIs, deterministic across Windows, Linux, and browsers.

// Average glyph advance factors relative to font size (calibrated conservatively against
// Chromium Open Sans 400/700 and Microsoft Calibri 400/700 metrics so neither overflows).
const FONT_PROFILES = {
  'Open Sans': {
    regular: { base: 0.56, bold: 0.60, narrow: 0.30, wide: 0.84, space: 0.27, upper: 0.67, digit: 0.58, nonLatin: 0.94 },
  },
  Calibri: {
    regular: { base: 0.52, bold: 0.56, narrow: 0.28, wide: 0.80, space: 0.25, upper: 0.63, digit: 0.54, nonLatin: 0.94 },
  },
};

const NARROW_CHARS = new Set('ijlItfr1.,:;\'\"!|()[]/\\');
const WIDE_CHARS = new Set('MWm@%&QG#');

function charWidthFactor(ch, fontName, isBold) {
  const m = (FONT_PROFILES[fontName] ?? FONT_PROFILES['Open Sans']).regular;
  const weightBoost = isBold ? (m.bold / m.base) : 1;
  if (ch === ' ') return m.space;
  const code = ch.codePointAt(0) ?? 0;
  if (code > 0x024f) return m.nonLatin; // Sinhala, Tamil, CJK, symbols
  if (NARROW_CHARS.has(ch)) return m.narrow * weightBoost;
  if (WIDE_CHARS.has(ch)) return m.wide * weightBoost;
  if (ch >= 'A' && ch <= 'Z') return m.upper * weightBoost;
  if (ch >= '0' && ch <= '9') return m.digit * weightBoost;
  return m.base * weightBoost;
}

/** Measures one single unwrapped run of text in slide units. */
export function measureRunWidth(text, fontSize, fontName = 'Open Sans', weight = 400, letterSpacing = 0) {
  const isBold = Number(weight) >= 600;
  let w = 0;
  for (const ch of String(text ?? '')) {
    w += charWidthFactor(ch, fontName, isBold) * fontSize + letterSpacing;
  }
  return w;
}

/** Wraps text into lines within `maxWidth` slide units for a given font. */
export function wrapLines(text, maxWidth, fontSize, fontName = 'Open Sans', weight = 400, letterSpacing = 0) {
  const safeW = Math.max(fontSize, maxWidth);
  const paragraphs = String(text ?? '').split(/\r?\n/);
  const lines = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (!line || measureRunWidth(candidate, fontSize, fontName, weight, letterSpacing) <= safeW) {
        line = candidate;
      } else {
        lines.push(line);
        // Handle a single very long token (such as a URL) that exceeds maxWidth.
        if (measureRunWidth(word, fontSize, fontName, weight, letterSpacing) > safeW) {
          let cur = '';
          for (const ch of word) {
            if (cur && measureRunWidth(cur + ch, fontSize, fontName, weight, letterSpacing) > safeW) {
              lines.push(cur);
              cur = ch;
            } else {
              cur += ch;
            }
          }
          line = cur;
        } else {
          line = word;
        }
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

/**
 * Checks a single text or bullets box against both Open Sans and Calibri.
 * Returns `{ ok, fonts: { 'Open Sans': ..., Calibri: ... }, worstOverflowPx }`.
 */
export function checkBoxBothFonts(box) {
  const fontSize = box.fontSize ?? 28;
  const lineHeight = box.lineHeight ?? 1.32;
  const weight = box.fontWeight ?? 400;
  const letterSpacing = box.letterSpacing ?? 0;
  const padX = (box.padX ?? 0) * 2;
  const padY = (box.padY ?? 0) * 2;
  const availW = Math.max(fontSize, (box.w ?? 0) - padX);
  const availH = Math.max(fontSize, (box.h ?? 0) - padY);
  const itemGap = box.itemGap ?? Math.round(fontSize * 0.45);
  const bulletIndent = box.kind === 'bullets' ? Math.round(fontSize * 1.15) : 0;

  const fonts = {};
  let worstOverflow = 0;
  let worstMaxLinesExceeded = false;

  for (const fontName of ['Open Sans', 'Calibri']) {
    let totalLines = 0;
    let totalHeight = 0;
    if (box.kind === 'bullets') {
      const items = Array.isArray(box.items) ? box.items : [];
      items.forEach((item, idx) => {
        const lines = wrapLines(item, availW - bulletIndent, fontSize, fontName, weight, letterSpacing);
        totalLines += lines.length;
        totalHeight += lines.length * fontSize * lineHeight;
        if (idx < items.length - 1) totalHeight += itemGap;
      });
    } else {
      const lines = wrapLines(box.text ?? '', availW, fontSize, fontName, weight, letterSpacing);
      totalLines = lines.length;
      totalHeight = lines.length * fontSize * lineHeight;
    }
    const overflow = Math.max(0, Math.ceil(totalHeight - availH));
    const maxLinesExceeded = typeof box.maxLines === 'number' && totalLines > box.maxLines;
    fonts[fontName] = { lines: totalLines, height: Math.ceil(totalHeight), availH: Math.floor(availH), overflow, maxLinesExceeded };
    if (overflow > worstOverflow) worstOverflow = overflow;
    if (maxLinesExceeded) worstMaxLinesExceeded = true;
  }

  return {
    ok: worstOverflow <= 2 && !worstMaxLinesExceeded,
    fonts,
    worstOverflowPx: worstOverflow,
    maxLinesExceeded: worstMaxLinesExceeded,
  };
}

/**
 * Checks every text and bullets box across all slides in both Open Sans and Calibri.
 * @param {object[]} scenes
 * @returns {{ok: boolean, problems: string[]}}
 */
export function checkScenesTwoFontFit(scenes) {
  const problems = [];
  for (const scene of scenes) {
    const slideNum = (scene.index ?? 0) + 1;
    for (const box of scene.boxes ?? []) {
      if (box.kind !== 'text' && box.kind !== 'bullets') continue;
      if (box.checkFit === false) continue;
      const res = checkBoxBothFonts(box);
      if (!res.ok) {
        const label = box.role || box.kind;
        const failing = Object.entries(res.fonts)
          .filter(([, f]) => f.overflow > 2 || f.maxLinesExceeded)
          .map(([name, f]) => (
            f.maxLinesExceeded
              ? `${name}: ${f.lines} lines (limit ${box.maxLines})`
              : `${name}: overflows box by ${f.overflow} px`
          ));
        problems.push(`Slide ${slideNum} (${scene.layout}) "${label}": text does not fit (${failing.join('; ')}). Shorten the copy.`);
      }
    }
  }
  return { ok: problems.length === 0, problems };
}
