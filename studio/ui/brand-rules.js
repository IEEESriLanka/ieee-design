// The Brand rules panel: the profile's brand note, one click away. The note is Markdown; a
// small renderer handles what the notes use (headings, paragraphs, lists with wrapped and
// nested items, bold, links) and escapes everything else.

import { esc } from './html.js';


/** Inline Markdown: **bold** and [text](https://...) links; everything else escaped. */
function inline(text) {
  return esc(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
}

/**
 * @param {string} md
 * @param {{headingOffset?: number}} [opts] added to each heading level (# becomes h1 + offset)
 * @returns {string} HTML
 */
export function renderMarkdown(md, { headingOffset = 0 } = {}) {
  const out = [];
  let para = [];
  // Open lists as a stack of indents; each item collects its text until the next one.
  const lists = [];
  let item = null;

  const flushItem = () => {
    if (item !== null) out.push(`${inline(item.join(' '))}`);
    item = null;
  };
  const closeLists = (toIndent = -1) => {
    flushItem();
    while (lists.length && lists[lists.length - 1] > toIndent) {
      lists.pop();
      out.push('</li></ul>');
    }
  };
  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`);
    para = [];
  };

  for (const raw of String(md).split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const bullet = /^(\s*)[-*]\s+(.*)$/.exec(line);
    if (!line.trim()) {
      flushPara();
      closeLists();
    } else if (heading) {
      flushPara();
      closeLists();
      const level = Math.min(6, heading[1].length + headingOffset);
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
    } else if (bullet) {
      flushPara();
      const indent = bullet[1].length;
      const top = lists.length ? lists[lists.length - 1] : -1;
      if (indent > top) {
        flushItem();
        lists.push(indent);
        out.push('<ul><li>');
      } else {
        closeLists(indent);
        out.push('</li><li>');
      }
      item = [bullet[2]];
    } else if (item !== null && /^\s+/.test(raw)) {
      item.push(line.trim()); // a wrapped line of the current item
    } else {
      closeLists();
      para.push(line.trim());
    }
  }
  flushPara();
  closeLists();
  return out.join('\n');
}

/**
 * Compact visual swatch bar inside the Studio's Brand rules dialog so volunteers can
 * recognise the active profile's key colours at a glance.
 */
function paletteStrip(profile) {
  const t = profile.tokens ?? {};
  const isSection = profile.id === 'ieee-sri-lanka-section';
  const chips = isSection
    ? [
      ['IEEE Blue', t.blue],
      ['Navy', t.navy0],
      ['ExCom', `linear-gradient(135deg, ${t.exTop} 0%, ${t.exBot} 100%)`],
      ['Gold', t.gold],
      ['Ground', t.ground],
    ]
    : [
      ['IEEE Blue', t.blue],
      ['Dark Blue', t.darkBlue],
      ['Cyan', t.cyan],
      ['Dark Yellow', t.darkYellow],
      ['Blue 10%', t.blue10],
    ];
  return `<div class="rules-swatches" aria-label="Profile colour palette">
    ${chips.filter(([, bg]) => bg).map(([label, bg]) => `<span class="rules-swatch"><i style="background:${esc(bg)}" aria-hidden="true"></i><span>${esc(label)}</span></span>`).join('')}
  </div>`;
}

/**
 * Fills the dialog with the profile's note and opens it.
 * @param {HTMLDialogElement} dialog
 * @param {{id?: string, name: string, tokens?: Record<string, string>, brandNote: string}} profile
 */
export function showBrandRules(dialog, profile) {
  const guideHref = profile.id ? `/brand/${encodeURIComponent(profile.id)}/` : '/brand/ieee-master/';
  dialog.innerHTML = `<div class="dialog-head">
    <div>
      <p class="eyebrow">Brand rules</p>
      <h2 id="brand-rules-title">Brand rules: ${esc(profile.name)}</h2>
    </div>
    <button type="button" class="btn btn-quiet" data-close>Close</button>
  </div>
  <div class="dialog-body md">
    <p class="dialog-lead">These are the rules the studio checks. A refusal names the rule it comes from. Switch the profile in the toolbar to read the other profile's rules, or open the <a href="${esc(guideHref)}">visual brand guide</a>.</p>
    ${paletteStrip(profile)}
    ${renderMarkdown(profile.brandNote, { headingOffset: 2 })}
  </div>`;
  dialog.setAttribute('aria-labelledby', 'brand-rules-title');
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('[data-close]').focus();
}

/** Closes the dialog when its backdrop is clicked. Call once. */
export function wireBrandRules(dialog) {
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
}
