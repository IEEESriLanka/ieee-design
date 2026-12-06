// Toolbar, metadata + Markdown outline form, and upload controls for Studio Decks mode.
// Plain ES module, no Node APIs.

import { parseDeck, serializeDeck } from '../../engine/deck.js';
import { MAX_SLIDE_PARTNERS } from '../../engine/slides/registry.js';
import { esc } from './html.js';
import { SECTION, paletteSelectHtml } from './brief-form.js';

const PROFILE_OPTIONS = [
  ['ieee-master', 'IEEE master (any unit)'],
  [SECTION, 'IEEE Sri Lanka Section'],
];

export function renderDeckToolbar(root, deck, profile, hooks) {
  const slideCount = deck.slides?.length ?? 1;
  const paletteField = paletteSelectHtml(deck.profile, deck.palette, 'tb-deck-palette');
  root.innerHTML = `<div class="tb-row">
    <div class="tb-field">
      <label class="field-label" for="tb-deck-profile">Brand profile</label>
      <select id="tb-deck-profile" class="input">${PROFILE_OPTIONS.map(([id, name]) => `<option value="${id}"${id === deck.profile ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select>
    </div>
    ${paletteField}
    <div class="tb-field seg">
      <span class="field-label">Deck format</span>
      <p class="tb-size-one">16:9 Widescreen <small>1920 x 1080 · ${slideCount} ${slideCount === 1 ? 'slide' : 'slides'} · PPTX + PDF</small></p>
    </div>
    <div class="tb-actions">
      <button type="button" class="btn btn-quiet" data-share-deck>Copy deck link</button>
      <button type="button" class="btn btn-quiet" data-copy-deck-md>Copy Markdown</button>
      <button type="button" class="btn btn-quiet" data-open-rules>Brand rules</button>
      <button type="button" class="btn btn-secondary" data-new-deck>New design</button>
    </div>
  </div>
  <input id="deck-share" class="input share-out" type="text" readonly hidden aria-label="Deck link">
  <p id="deck-share-status" class="field-hint" role="status"></p>`;

  root.querySelector('#tb-deck-profile').addEventListener('change', (e) => hooks.onProfile(e.target.value));
  root.querySelector('#tb-deck-palette')?.addEventListener('change', (e) => hooks.onPalette?.(e.target.value === 'blue' ? null : e.target.value));
  root.querySelector('[data-share-deck]').addEventListener('click', () => hooks.onShare());
  root.querySelector('[data-copy-deck-md]').addEventListener('click', () => hooks.onCopyMarkdown());
  root.querySelector('[data-new-deck]').addEventListener('click', () => hooks.onNew());
}

export function createDeckForm(root, { onEdit }) {
  let deck = null;

  function render(d) {
    deck = d;
    root.innerHTML = `<div class="card-head">
      <h2 class="card-title" id="deck-form-title">The slides</h2>
      <p class="card-lead">Edit deck details and Markdown slides (one <code>## Heading</code> per slide, optional <code>layout:</code> and <code>notes:</code>).</p>
    </div>
    <div class="form-fields">
      <div class="field"><label class="field-label" for="dk-title">Deck title</label><input id="dk-title" class="input" type="text" data-dk="title" value="${esc(d.title ?? '')}"></div>
      <div class="field"><label class="field-label" for="dk-subtitle">Subtitle</label><input id="dk-subtitle" class="input" type="text" data-dk="subtitle" value="${esc(d.subtitle ?? '')}"></div>
      <div class="field"><label class="field-label" for="dk-event">Event or occasion</label><input id="dk-event" class="input" type="text" data-dk="event" value="${esc(d.event ?? '')}"></div>
      <div class="field"><label class="field-label" for="dk-date">Date</label><input id="dk-date" class="input" type="text" data-dk="date" value="${esc(d.date ?? '')}"></div>
      <div class="field"><label class="field-label" for="dk-venue">Venue</label><input id="dk-venue" class="input" type="text" data-dk="venue" value="${esc(d.venue ?? '')}"></div>
      <div class="field"><label class="field-label" for="dk-unit">Unit</label><input id="dk-unit" class="input" type="text" data-dk="unit" value="${esc(d.unit ?? '')}"></div>
      <div class="field">
        <label class="field-label" for="dk-body">Slide outline (Markdown)</label>
        <textarea id="dk-body" class="input doc-body-input" rows="16" spellcheck="true" data-dk-body>${esc(d.body ?? '')}</textarea>
        <p class="field-hint">Layouts: <code>title</code>, <code>agenda</code>, <code>section</code>, <code>bullets</code>, <code>two-column</code>, <code>image-text</code>, <code>full-image</code>, <code>stats</code>, <code>quote</code>, <code>people</code>, <code>timeline</code>, <code>partners</code>, <code>closing</code>. Add speaker notes after <code>notes:</code>.</p>
      </div>
    </div>`;

    root.querySelectorAll('[data-dk]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.dk;
        const val = input.value;
        if (val) deck[key] = val;
        else delete deck[key];
        const reparsed = parseDeck(serializeDeck(deck));
        if (reparsed.ok) deck.slides = reparsed.deck.slides;
        onEdit({ debounce: true });
      });
    });

    const bodyEl = root.querySelector('[data-dk-body]');
    bodyEl.addEventListener('input', () => {
      deck.body = bodyEl.value;
      const reparsed = parseDeck(serializeDeck(deck));
      if (reparsed.ok) deck.slides = reparsed.deck.slides;
      onEdit({ debounce: true, slotsMayChange: true });
    });
  }

  return { render };
}

export function createDeckUploads(root, slots, { onChange, track }) {
  function render() {
    const v = slots.view();
    const parts = [];

    if (v.isMaster) {
      const logoRows = v.logos.map((l) => {
        const e = l.entry;
        const groundNote = e && !e.confirmed
          ? `<p class="field-hint">Confirm ground: <button type="button" class="btn btn-quiet btn-xs" data-confirm-logo="${esc(l.key)}">Confirm ${esc(e.ground)}</button></p>`
          : '';
        const groundToggle = e
          ? `<div class="ground-pick"><label><input type="radio" name="dk-g-${esc(l.key)}" value="light"${e.ground === 'light' ? ' checked' : ''} data-logo-ground="${esc(l.key)}"> Light ground</label><label><input type="radio" name="dk-g-${esc(l.key)}" value="dark"${e.ground === 'dark' ? ' checked' : ''} data-logo-ground="${esc(l.key)}"> Dark ground</label></div>`
          : '';
        return `<div class="slot-row">
          <div class="slot-head"><span class="field-label">${esc(l.label)}</span>${e ? `<button type="button" class="btn btn-quiet btn-xs" data-remove="${esc(l.key)}">Remove</button>` : ''}</div>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" class="input" data-upload="${esc(l.key)}" aria-label="Upload ${esc(l.label)}">
          ${e ? `<p class="field-hint">${esc(e.name)} (${e.info?.width ?? 0} x ${e.info?.height ?? 0})</p>${groundToggle}${groundNote}` : ''}
          ${l.error ? `<p class="field-error">${esc(l.error)}</p>` : ''}
        </div>`;
      }).join('');
      parts.push(`<div class="slot-group"><h3 class="slot-title">Unit logo</h3>${logoRows}${v.canAddLogo ? '<button type="button" class="btn btn-quiet btn-xs" data-add-logo>Add reversed logo</button>' : ''}</div>`);
    }

    if (v.images.length) {
      const rows = v.images.map((im) => `<div class="slot-row">
        <div class="slot-head"><span class="field-label">${esc(im.label)}</span>${im.entry ? `<button type="button" class="btn btn-quiet btn-xs" data-remove="${esc(im.key)}">Remove</button>` : ''}</div>
        <input type="file" accept="image/png,image/jpeg,image/webp" class="input" data-upload="${esc(im.key)}" aria-label="Upload ${esc(im.label)}">
        ${im.entry ? `<p class="field-hint">${esc(im.entry.name)} (${im.entry.info?.width ?? 0} x ${im.entry.info?.height ?? 0})</p>` : ''}
        ${im.error ? `<p class="field-error">${esc(im.error)}</p>` : ''}
      </div>`).join('');
      parts.push(`<div class="slot-group"><h3 class="slot-title">Slide images</h3>${rows}</div>`);
    }

    if (v.speakers.length) {
      const rows = v.speakers.map((sp) => `<div class="slot-row">
        <div class="slot-head"><span class="field-label">${esc(sp.label)}</span>${sp.entry ? `<button type="button" class="btn btn-quiet btn-xs" data-remove="${esc(sp.key)}">Remove</button>` : ''}</div>
        <input type="file" accept="image/png,image/jpeg,image/webp" class="input" data-upload="${esc(sp.key)}" aria-label="Upload portrait for ${esc(sp.label)}">
        ${sp.entry ? `<p class="field-hint">${esc(sp.entry.name)}</p>` : ''}
        ${sp.error ? `<p class="field-error">${esc(sp.error)}</p>` : ''}
      </div>`).join('');
      parts.push(`<div class="slot-group"><h3 class="slot-title">Speaker portraits</h3>${rows}</div>`);
    }

    if (v.hasQr) {
      parts.push(`<div class="slot-group"><h3 class="slot-title">Closing QR code</h3>
        <div class="slot-row">
          <div class="slot-head"><span class="field-label">QR code (optional)</span>${v.qr ? '<button type="button" class="btn btn-quiet btn-xs" data-remove="qr">Remove</button>' : ''}</div>
          <input type="file" accept="image/png,image/jpeg,image/webp" class="input" data-upload="qr" aria-label="Upload QR code">
          ${v.qr ? `<p class="field-hint">${esc(v.qr.name)}</p>` : ''}
          ${v.qrError ? `<p class="field-error">${esc(v.qrError)}</p>` : ''}
        </div>
      </div>`);
    }

    if (v.hasPartners) {
      const existing = v.partners.map((p, i) => `<li class="partner-item"><span>${esc(p.name)}</span><button type="button" class="btn btn-quiet btn-xs" data-remove="partners[${i}]">Remove</button></li>`).join('');
      parts.push(`<div class="slot-group"><h3 class="slot-title">Partner logos (up to ${MAX_SLIDE_PARTNERS})</h3>
        ${existing ? `<ul class="partner-list">${existing}</ul>` : ''}
        ${v.partners.length < MAX_SLIDE_PARTNERS ? `<input type="file" accept="image/png,image/jpeg,image/webp" class="input" data-upload="partners[${v.partners.length}]" aria-label="Add partner logo">` : ''}
        ${v.partnersNote ? `<p class="field-hint">${esc(v.partnersNote)}</p>` : ''}
        ${v.partnersError ? `<p class="field-error">${esc(v.partnersError)}</p>` : ''}
      </div>`);
    }

    root.innerHTML = `<div class="card-head">
      <h2 class="card-title" id="deck-uploads-title">Your images</h2>
      <p class="card-lead">Logos, slide visuals and portraits stay in your browser and embed directly into your exported PPTX and PDF.</p>
    </div>${parts.length ? parts.join('') : '<p class="field-hint">This outline has no image slots yet. Add an image slide or partner slide to upload visuals.</p>'}`;

    root.querySelectorAll('input[data-upload]').forEach((input) => {
      input.addEventListener('change', () => {
        const file = input.files?.[0];
        if (!file) return;
        track(slots.setImage(input.dataset.upload, file).then(() => {
          render();
          onChange();
        }));
      });
    });
    root.querySelectorAll('[data-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        slots.remove(btn.dataset.remove);
        render();
        onChange();
      });
    });
    root.querySelectorAll('[data-confirm-logo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        slots.confirmLogo(btn.dataset.confirmLogo);
        render();
        onChange();
      });
    });
    root.querySelectorAll('[data-logo-ground]').forEach((radio) => {
      radio.addEventListener('change', () => {
        slots.setLogoGround(radio.dataset.logoGround, radio.value);
        render();
        onChange();
      });
    });
    root.querySelector('[data-add-logo]')?.addEventListener('click', () => {
      slots.addLogoSlot();
      render();
    });
  }

  return {
    render,
    async setImage(slot, file) {
      const r = await slots.setImage(slot, file);
      render();
      onChange();
      return r.entry;
    },
  };
}
