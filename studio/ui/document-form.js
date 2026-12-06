// Documents mode UI: toolbar (profile, paper size, font, copy link, new), structured metadata
// form + Markdown body editor with quick-insert helpers, and schema-driven image uploads panel.

import { FONTS } from '../../engine/fonts.js';
import { DOCUMENTS, documentSpec } from '../../engine/documents/registry.js';
import { MAX_PARTNERS, MAX_SIGNATURES } from '../../engine/rules.js';
import { DOCUMENT_FIELDS, DOCUMENT_PAPERS } from '../document-facts.js';
import { usable as ok } from '../slots-model.js';
import { esc, capitalise } from './html.js';
import { SECTION, paletteSelectHtml } from './brief-form.js';

const PROFILE_OPTIONS = [
  ['ieee-master', 'IEEE master (any unit)'],
  [SECTION, 'IEEE Sri Lanka Section'],
];

const DOC_FIELD_META = {
  title: { label: 'Document title' },
  kicker: { label: 'Kicker', hint: 'Small label above the cover title, such as Quick guide.' },
  subtitle: { label: 'Subtitle', kind: 'long' },
  date: { label: 'Date', hint: 'Such as 12 March 2027.' },
  ref: { label: 'Reference number', hint: 'Such as IEEE-SL/2027/EC-018.' },
  recipient: { label: 'Recipient / Addressee', hint: 'One line per address line.', kind: 'long' },
  salutation: { label: 'Salutation', hint: 'Such as Dear Sir/Madam,.' },
  subject: { label: 'Subject line' },
  valediction: { label: 'Sign-off phrase', hint: 'Such as Yours sincerely,.' },
  senderUnit: { label: 'Sender unit / committee' },
  senderAddress: { label: 'Sender address' },
  senderContact: { label: 'Sender contact line', hint: 'Such as info@ieee.lk  ·  www.ieee.lk.' },
  footerAddress: { label: 'Footer address' },
  footerWeb: { label: 'Footer web address' },
  unit: { label: 'Issuing unit', hint: 'Shown on the cover and running header.' },
  audience: { label: 'Audience' },
  version: { label: 'Version / Edition' },
  edition: { label: 'Edition / Year' },
  venue: { label: 'Venue' },
  eventTitle: { label: 'Event or initiative title' },
  preparedFor: { label: 'Prepared for' },
  summary: { label: 'Cover summary', kind: 'long' },
  colophon: { label: 'Colophon note', kind: 'long' },
  contact: { label: 'Back-cover contact', kind: 'long' },
  partnersLabel: { label: 'Partner band label' },
};

const SKIP_SIMPLE_FIELDS = new Set([
  'logo', 'logos', 'coverImage', 'images', 'partners',
  'signatures', 'speakers', 'sessions', 'tiers', 'metrics', 'facts', 'contacts', 'authors', 'award',
]);

export function documentTitle(doc) {
  return documentSpec(doc.document).name;
}

export function renderDocumentToolbar(root, doc, profile, hooks) {
  const papers = DOCUMENT_PAPERS[doc.document] ?? ['a4'];
  const activePaper = doc.paper ?? papers[0];
  const paperField = papers.length > 1
    ? `<div class="tb-field seg">
        <span class="field-label" id="tb-paper-label">Paper</span>
        <div class="seg-options" role="radiogroup" aria-labelledby="tb-paper-label">${papers.map((p) => {
          const mm = DOCUMENTS[doc.document].papers[p].mm;
          return `<label class="seg-option"><input type="radio" name="tb-paper" value="${p}"${p === activePaper ? ' checked' : ''}><span>${p.toUpperCase()} <small>${mm[0]} x ${mm[1]} mm</small></span></label>`;
        }).join('')}</div>
      </div>`
    : `<div class="tb-field seg">
        <span class="field-label">Paper</span>
        <p class="tb-size-one">A4 portrait <small>210 x 297 mm · Vector PDF</small></p>
      </div>`;

  const faces = profile.fonts.allowed.filter((id) => id !== 'lora');
  const font = faces.includes(doc.font) ? doc.font : profile.fonts.heading;
  const fontField = faces.length > 1
    ? `<div class="tb-field">
        <label class="field-label" for="tb-font">Typeface</label>
        <select id="tb-font" class="input">${faces.map((id) => `<option value="${id}"${id === font ? ' selected' : ''}>${esc(FONTS[id].family)}</option>`).join('')}</select>
      </div>`
    : '';

  const paletteField = paletteSelectHtml(profile.id, doc.palette, 'tb-doc-palette');
  root.innerHTML = `<div class="tb-field">
      <label class="field-label" for="tb-profile">Profile</label>
      <select id="tb-profile" class="input">${PROFILE_OPTIONS.map(([id, short]) => `<option value="${id}"${id === profile.id ? ' selected' : ''}>${esc(short)}</option>`).join('')}</select>
    </div>
    ${paletteField}
    ${paperField}
    ${fontField}
    <div class="tb-actions">
      <button type="button" class="btn btn-secondary tb-rules" data-open-rules>Brand rules</button>
      <a class="btn btn-secondary editor-jump" href="#preview-area">See previews</a>
      <button type="button" class="btn btn-secondary" data-share-doc>Copy document link</button>
      <button type="button" class="btn btn-secondary" data-new-doc>New design</button>
    </div>
    <input id="brief-share" class="input" readonly hidden aria-label="Document link">
    <p id="brief-share-status" class="field-hint" role="status"></p>`;

  root.querySelector('#tb-profile').addEventListener('change', (e) => hooks.onProfile(e.target.value));
  root.querySelector('#tb-doc-palette')?.addEventListener('change', (e) => hooks.onPalette?.(e.target.value === 'blue' ? null : e.target.value));
  root.querySelectorAll('input[name="tb-paper"]').forEach((r) => r.addEventListener('change', (e) => hooks.onPaper(e.target.value)));
  root.querySelector('#tb-font')?.addEventListener('change', (e) => hooks.onFont(e.target.value === profile.fonts.heading ? null : e.target.value));
  root.querySelector('[data-share-doc]').addEventListener('click', hooks.onShare);
  root.querySelector('[data-new-doc]').addEventListener('click', hooks.onNew);
}

const SNIPPETS = {
  section: '\n\n## New Section Heading\n\nWrite your paragraph here.\n',
  steps: '\n\n:::steps\n1. **First step.** Explain what to do.\n2. **Second step.** Explain the next action.\n:::\n',
  tip: '\n\n> [!TIP]\n> Add a practical tip for the reader.\n',
  warning: '\n\n> [!WARNING]\n> Highlight an important caution here.\n',
  table: '\n\n| Column 1 | Column 2 | Status |\n|---|---|---|\n| Item A | Details | Ready |\n',
  figure: '\n\n![Figure caption](upload: screenshot or diagram)\n',
};

export function createDocumentForm(root, { onEdit, onSigners }) {
  let current = null;

  function renderField(field, required) {
    const meta = DOC_FIELD_META[field] ?? { label: capitalise(field) };
    const val = current[field] ?? '';
    const id = `df-${field}`;
    const reqTag = required ? '' : ' <span class="optional">optional</span>';
    const control = meta.kind === 'long'
      ? `<textarea id="${id}" class="input" rows="3" data-doc-field="${esc(field)}">${esc(val)}</textarea>`
      : `<input id="${id}" class="input" type="text" value="${esc(val)}" data-doc-field="${esc(field)}">`;
    return `<div class="field"><label class="field-label" for="${id}">${esc(meta.label)}${reqTag}</label>${control}${meta.hint ? `<p class="field-hint">${esc(meta.hint)}</p>` : ''}</div>`;
  }

  function renderSigners() {
    if (current.document !== 'letter') return '';
    const list = Array.isArray(current.signatures) ? current.signatures : [];
    const rows = list.map((s, i) => `<div class="signer-row">
      <div class="signer-head"><span>Signer ${i + 1}</span><button type="button" class="btn btn-quiet btn-small" data-remove-signer="${i}">Remove</button></div>
      <div class="field"><label class="field-label" for="dsig-name-${i}">Name</label><input id="dsig-name-${i}" class="input" value="${esc(s.name ?? '')}" data-signer="${i}" data-sfield="name"></div>
      <div class="field"><label class="field-label" for="dsig-role-${i}">Role</label><input id="dsig-role-${i}" class="input" value="${esc(s.role ?? '')}" data-signer="${i}" data-sfield="role"></div>
      <div class="field"><label class="field-label" for="dsig-unit-${i}">Unit <span class="optional">optional</span></label><input id="dsig-unit-${i}" class="input" value="${esc(s.unit ?? '')}" data-signer="${i}" data-sfield="unit"></div>
    </div>`).join('');
    const addBtn = list.length < MAX_SIGNATURES
      ? '<button type="button" class="btn btn-secondary btn-small" data-add-signer>Add signer</button>'
      : '';
    return `<div class="speakers-field"><h3 class="slot-title">Signers <span class="optional">up to ${MAX_SIGNATURES}</span></h3>${rows}${addBtn}</div>`;
  }

  function render(doc) {
    current = doc;
    const spec = DOCUMENT_FIELDS[doc.document] ?? { required: ['title'], optional: [] };
    const req = spec.required.filter((f) => !SKIP_SIMPLE_FIELDS.has(f));
    const opt = spec.optional.filter((f) => !SKIP_SIMPLE_FIELDS.has(f));

    root.innerHTML = `<h2 class="card-title" id="form-title">Document details &amp; Markdown</h2>
      ${req.map((f) => renderField(f, true)).join('')}
      ${renderSigners()}
      <div class="field">
        <label class="field-label" for="df-body">Document body (Markdown)</label>
        <div class="md-insert-bar" role="toolbar" aria-label="Insert Markdown block">
          <button type="button" class="btn btn-quiet btn-small" data-insert="section">+ Section</button>
          <button type="button" class="btn btn-quiet btn-small" data-insert="steps">+ Steps</button>
          <button type="button" class="btn btn-quiet btn-small" data-insert="tip">+ Tip</button>
          <button type="button" class="btn btn-quiet btn-small" data-insert="warning">+ Warning</button>
          <button type="button" class="btn btn-quiet btn-small" data-insert="table">+ Table</button>
          <button type="button" class="btn btn-quiet btn-small" data-insert="figure">+ Figure</button>
        </div>
        <textarea id="df-body" class="input doc-md-box" rows="12" spellcheck="true">${esc(doc.body ?? '')}</textarea>
        <p class="field-hint">Use Markdown headings, lists, tables, callouts (&gt; [!TIP], &gt; [!WARNING]) and ![caption](upload: label) for figures.</p>
      </div>
      ${opt.length ? `<details class="more-fields"><summary>More fields (${opt.length})</summary><div class="more-body">${opt.map((f) => renderField(f, false)).join('')}</div></details>` : ''}`;
  }

  root.addEventListener('input', (e) => {
    if (!current) return;
    const el = e.target;
    if (el.id === 'df-body') {
      current.body = el.value;
      onEdit({ debounce: true, slotsMayChange: true });
      return;
    }
    if (el.dataset.docField) {
      const f = el.dataset.docField;
      if (el.value.trim()) current[f] = el.value;
      else delete current[f];
      onEdit({ debounce: true });
      return;
    }
    if (el.dataset.signer !== undefined) {
      const i = Number(el.dataset.signer);
      const f = el.dataset.sfield;
      if (!Array.isArray(current.signatures)) current.signatures = [];
      current.signatures[i] ??= { name: '', role: '' };
      if (el.value.trim() || f === 'name' || f === 'role') current.signatures[i][f] = el.value;
      else delete current.signatures[i][f];
      onEdit({ debounce: true });
    }
  });

  root.addEventListener('click', (e) => {
    if (!current) return;
    const ins = e.target.closest('button[data-insert]');
    if (ins) {
      const box = root.querySelector('#df-body');
      const snippet = SNIPPETS[ins.dataset.insert] ?? '';
      const pos = box.selectionEnd ?? box.value.length;
      box.value = box.value.slice(0, pos) + snippet + box.value.slice(pos);
      current.body = box.value;
      box.focus();
      onEdit({ debounce: false, slotsMayChange: ins.dataset.insert === 'figure' });
      return;
    }
    if (e.target.closest('[data-add-signer]')) {
      current.signatures = [...(current.signatures ?? []), { name: '', role: '' }];
      render(current);
      onSigners();
      onEdit({ debounce: false });
      return;
    }
    const rm = e.target.closest('[data-remove-signer]');
    if (rm) {
      const i = Number(rm.dataset.removeSigner);
      current.signatures.splice(i, 1);
      if (!current.signatures.length) delete current.signatures;
      render(current);
      onSigners({ removed: i });
      onEdit({ debounce: false });
    }
  });

  return { render };
}

const UPLOAD_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 16V5M7 9.5l5-5 5 5M5 19.5h14"/></svg>';
const fileInput = (key, multiple = false) => `<input type="file" accept="image/*" hidden data-doc-input="${esc(key)}"${multiple ? ' multiple' : ''}>`;
const pickBtn = (key, label, { multiple = false, text } = {}) => `<button type="button" class="btn btn-secondary" data-doc-pick="${esc(key)}">${UPLOAD_ICON}<span>${esc(text ?? `Upload ${label}`)}</span></button>${fileInput(key, multiple)}`;

export function createDocumentUploads(root, slots, { onChange, track }) {
  function fileRow(key, e, label) {
    const dims = e.vector ? `SVG, ${e.width} x ${e.height}` : `${e.width} x ${e.height} px`;
    return `<div class="file-row">
      <div class="thumb"><img src="${esc(e.url)}" alt=""></div>
      <div class="file-meta"><p class="file-name">${esc(e.name)}</p><p class="file-facts">${esc(dims)}</p></div>
      <div class="file-actions">
        <button type="button" class="btn btn-quiet btn-small" data-doc-pick="${esc(key)}">Replace</button>${fileInput(key)}
        <button type="button" class="btn btn-quiet btn-small" data-doc-remove="${esc(key)}">Remove</button>
      </div>
    </div>`;
  }

  function render() {
    const v = slots.view();
    const sections = [];

    if (v.master) {
      const logoBlocks = v.logos.map((l) => {
        const err = v.errors.get(l.key) ? `<p class="msg msg-refuse" role="alert">${esc(v.errors.get(l.key))}</p>` : '';
        let body = err;
        if (ok(l.entry)) {
          body += fileRow(l.key, l.entry, l.label);
          const g = l.entry.ground;
          body += `<div class="ground-ask">
            <label><input type="radio" name="dground-${esc(l.key)}" value="light" data-doc-ground="${esc(l.key)}"${g === 'light' ? ' checked' : ''}> For light grounds</label>
            <label><input type="radio" name="dground-${esc(l.key)}" value="dark" data-doc-ground="${esc(l.key)}"${g === 'dark' ? ' checked' : ''}> For dark grounds (reversed)</label>
            ${l.entry.confirmed ? '<span class="confirmed-tag">Confirmed</span>' : `<button type="button" class="btn btn-primary btn-small" data-confirm="${esc(l.key)}" data-doc-confirm="${esc(l.key)}">Confirm</button>`}
          </div>`;
        } else {
          body += `<div class="drop">${pickBtn(l.key, l.label)}</div>`;
        }
        return `<div class="logo-slot"><p class="slot-sub">${esc(capitalise(l.label))}${l.named && !ok(l.entry) ? ` <code>${esc(l.named)}</code>` : ''}</p>${body}</div>`;
      }).join('');
      sections.push(`<section class="slot"><h3 class="slot-title">Your unit logo</h3><p class="slot-hint">Required for master brand documents. Add a reversed white logo to unlock dark covers or headers.</p>${logoBlocks}${v.canAddLogo ? '<button type="button" class="btn btn-quiet btn-small" data-doc-add-logo>Add another logo</button>' : ''}</section>`);
    }

    if (v.takesCover) {
      const err = v.errors.get('coverImage') ? `<p class="msg msg-refuse" role="alert">${esc(v.errors.get('coverImage'))}</p>` : '';
      sections.push(`<section class="slot"><h3 class="slot-title">Cover visual <span class="optional">optional</span></h3>${err}${ok(v.cover) ? fileRow('coverImage', v.cover, v.coverLabel) : `<div class="drop">${pickBtn('coverImage', v.coverLabel)}</div>`}</section>`);
    }

    if (v.figures.length) {
      const items = v.figures.map((f) => {
        const err = v.errors.get(f.key) ? `<p class="msg msg-refuse" role="alert">${esc(v.errors.get(f.key))}</p>` : '';
        return `<div class="logo-slot"><p class="slot-sub">${esc(capitalise(f.label))}</p>${err}${ok(f.entry) ? fileRow(f.key, f.entry, f.label) : `<div class="drop">${pickBtn(f.key, f.label)}</div>`}</div>`;
      }).join('');
      sections.push(`<section class="slot"><h3 class="slot-title">Figures &amp; screenshots</h3><p class="slot-hint">Upload crisp PNG or JPEG files so every printed image meets the 150 dpi check.</p>${items}</section>`);
    }

    if (v.signatures.length) {
      const items = v.signatures.map((s) => {
        const err = v.errors.get(s.key) ? `<p class="msg msg-refuse" role="alert">${esc(v.errors.get(s.key))}</p>` : '';
        return `<div class="logo-slot"><p class="slot-sub">${esc(s.signer || capitalise(s.label))} <span class="optional">optional scan</span></p>${err}${ok(s.entry) ? fileRow(s.key, s.entry, s.label) : `<div class="drop">${pickBtn(s.key, s.label)}</div>`}</div>`;
      }).join('');
      sections.push(`<section class="slot"><h3 class="slot-title">Signatures</h3><p class="slot-hint">Leave blank to sign by hand, or upload a scanned PNG placed as it is on solid white.</p>${items}</section>`);
    }

    if (v.speakers.length) {
      const items = v.speakers.map((s) => {
        const err = v.errors.get(s.key) ? `<p class="msg msg-refuse" role="alert">${esc(v.errors.get(s.key))}</p>` : '';
        return `<div class="logo-slot"><p class="slot-sub">${esc(s.name || `Speaker ${s.index + 1}`)}</p>${err}${ok(s.entry) ? fileRow(s.key, s.entry, s.name || 'speaker portrait') : `<div class="drop">${pickBtn(s.key, `portrait of ${s.name || `speaker ${s.index + 1}`}`)}</div>`}</div>`;
      }).join('');
      sections.push(`<section class="slot"><h3 class="slot-title">Speaker portraits</h3>${items}</section>`);
    }

    if (v.takesPartners) {
      const rows = v.partners.map((e, i) => (ok(e) ? fileRow(`partners[${i}]`, e, `partner ${i + 1}`) : '')).join('');
      const add = v.partners.length < MAX_PARTNERS ? `<div class="drop">${pickBtn('partners', 'partner logos', { multiple: true, text: v.partners.length ? 'Add more partner logos' : 'Upload partner logos' })}</div>` : '';
      sections.push(`<section class="slot"><h3 class="slot-title">Partner logos <span class="optional">optional</span></h3>${v.partnersNote ? `<p class="msg msg-warn">${esc(v.partnersNote)}</p>` : ''}${rows}${add}</section>`);
    }

    root.innerHTML = `<h2 class="card-title" id="uploads-title">Your images</h2>
      <p class="card-lead">Everything stays on this device. Nothing is uploaded.</p>
      ${sections.length ? sections.join('') : '<p class="slot-hint">This Section document needs no images unless you add figures or signature scans.</p>'}`;
  }

  async function setImage(slot, file) {
    const r = await track(slots.setImage(slot, file));
    render();
    onChange();
    return r.entry;
  }

  root.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-doc-pick]');
    if (pick) {
      pick.parentElement.querySelector(`input[data-doc-input="${CSS.escape(pick.dataset.docPick)}"]`)?.click();
      return;
    }
    const rm = e.target.closest('[data-doc-remove]');
    if (rm) {
      slots.remove(rm.dataset.docRemove);
      render();
      onChange();
      return;
    }
    const conf = e.target.closest('[data-doc-confirm]');
    if (conf) {
      slots.confirmGround(conf.dataset.docConfirm);
      render();
      onChange();
      return;
    }
    if (e.target.closest('[data-doc-add-logo]')) {
      slots.addLogoSlot();
      render();
    }
  });

  root.addEventListener('change', async (e) => {
    const input = e.target;
    if (input.dataset.docGround) {
      slots.setGround(input.dataset.docGround, input.value);
      render();
      onChange();
      return;
    }
    if (input.dataset.docInput) {
      const files = Array.from(input.files ?? []);
      const slot = input.dataset.docInput;
      for (const f of files) await setImage(slot, f);
    }
  });

  return { render, setImage };
}
