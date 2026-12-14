// The studio: opens a brief (from the link, a pasted brief or a blank form), takes the
// volunteer's images (which never leave the browser), shows every treatment side by side with
// its problems, and downloads the finished file through the single export path. No AI here:
// the same brief and images always give the same pieces. main.js wires the ui/ modules.

import { briefFromFragment, briefToFragment, validateBriefShape } from '../engine/brief.js';
import { documentFromFragment, documentToFragment, parseDocument, validateDocumentShape } from '../engine/document.js';
import { deckFromFragment, deckToFragment, parseDeck, serializeDeck, validateDeckShape } from '../engine/deck.js';
import { getProfile } from '../engine/profiles/index.js';
import { checkBrief, isSpeakerFlyer } from '../engine/rules.js';
import { checkDocument } from '../engine/documents/rules.js';
import { buildPiece, availableTreatments } from '../engine/pieces/index.js';
import { conceptForTreatment } from '../engine/pieces/flyer/concepts/index.js';
import { variantFor } from '../engine/variant.js';
import { buildDocument, availableDocumentTreatments, hasDocumentBuilder } from '../engine/documents/index.js';
import { availableDeckTreatments, buildDeck } from '../engine/slides/index.js';
import { buildPptx } from '../engine/slides/pptx.js';
import { SLIDE_HEIGHT, SLIDE_WIDTH } from '../engine/slides/registry.js';
import { documentPaper, documentSpec } from '../engine/documents/registry.js';
import { PIECES, briefSize, pieceSize, pieceSpec, sizeIds } from '../engine/pieces/registry.js';
import { metaNav, siteHeader, siteNav, wireTheme } from './ui/header.js';
import { complianceFooter, wireFooter } from './ui/footer.js';
import { renderOpener, renderToolbar, createBriefForm, profileWarning, pieceTitle, profileName } from './ui/brief-form.js';
import { createSlots } from './slots-model.js';
import { createDocumentSlots } from './documents-model.js';
import { createDeckSlots, resolveDeckMediaForPptx } from './decks-model.js';
import { createUploads } from './ui/uploads.js';
import { createDocumentForm, createDocumentUploads, documentTitle, renderDocumentToolbar } from './ui/document-form.js';
import { createDeckForm, createDeckUploads, renderDeckToolbar } from './ui/deck-form.js';
import { createPreviews, treatmentTitle } from './ui/previews.js';
import { createDocumentPreviews } from './ui/document-previews.js';
import { createDeckPreviews } from './ui/deck-previews.js';
import { printDocumentInBrowser } from './ui/print.js';
import { renderBriefProblems, treatmentStatus } from './ui/problems.js';
import { downloadControls, downloadLabel, exportFrame, fileName, saveBlob } from './ui/downloads.js';
import { exportClone } from './export.js';
import { starterBrief, starterDeck, starterDocument } from './starters.js';
import { cutWarning, omitsNote } from './cut-warning.js';
import { showBrandRules, wireBrandRules } from './ui/brand-rules.js';
import { createEditor } from './editor/editor.js';
import { setPath } from './editor/paths.js';
import { esc } from './ui/html.js';

const EDIT_DEBOUNCE_MS = 250;
const $ = (sel) => document.querySelector(sel);

// ------------------------------------------------------------------ page chrome

$('#site-top').innerHTML = metaNav() + siteHeader({
  home: '/',
  // The studio's own Brand rules button opens the rules in place, so its menu leaves out the link.
  actions: siteNav('/studio/', { omit: ['/brand/'] }),
  cta: '<button type="button" class="btn btn-quiet header-rules" data-open-rules>Brand rules</button>',
});
$('#site-bottom').innerHTML = complianceFooter({
  note: '<p><strong>Private by design.</strong> The brief travels in the link\'s #fragment, which browsers never send to a server, and your images are read in this browser and never uploaded. The site uses Cloudflare Web Analytics for traffic measurement.</p>',
});
wireTheme();
wireFooter();
const rulesDialog = /** @type {HTMLDialogElement} */ ($('#brand-rules'));
wireBrandRules(rulesDialog);

// ------------------------------------------------------------------ state and scheduling

const state = {
  /** @type {'brief'|'document'|'deck'|null} */
  mode: null,
  /** @type {Record<string, any>|null} the live brief; the form and uploads edit it in place */
  brief: null,
  /** @type {Record<string, any>|null} the live document in Documents mode */
  doc: null,
  /** @type {Record<string, any>|null} the live slide deck in Decks mode */
  deck: null,
  /** the profile the brief, document or deck arrived with, for the Section switch warning */
  arrivedWith: null,
  result: { refusals: [], warnings: [], treatments: [] },
};

let timer = null;
let running = null;
let dirty = false;
let busy = 0;
const waiters = [];
const idle = () => !timer && !running && !dirty && busy === 0;
const settle = () => {
  if (idle()) waiters.splice(0).forEach((r) => r());
};
/** Resolves once every image is read and every preview is drawn and checked. */
const ready = () => new Promise((resolve) => {
  waiters.push(resolve);
  settle();
});
/** Counts work in flight (reading images) so ready() waits for it. */
const track = (p) => {
  busy++;
  return Promise.resolve(p).finally(() => {
    busy--;
    settle();
  });
};
function schedule(delay = 0) {
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    pump();
  }, delay);
}
async function pump() {
  if (running) return;
  while (dirty) {
    dirty = false;
    running = renderNow().catch(renderFailed);
    await running;
    running = null;
  }
  settle();
}

// ------------------------------------------------------------------ modules

const previews = createPreviews($('#previews'));
const docPreviews = createDocumentPreviews($('#previews'));
const deckPreviews = createDeckPreviews($('#previews'));
const slots = createSlots();
const docSlots = createDocumentSlots();
const deckSlots = createDeckSlots();
const uploads = createUploads($('#uploads'), slots, {
  onChange: () => schedule(0),
  onBriefChange: ({ debounce = false } = {}) => {
    writeLink();
    schedule(debounce ? EDIT_DEBOUNCE_MS : 0);
  },
  track,
});
const docUploads = createDocumentUploads($('#doc-uploads'), docSlots, {
  onChange: () => schedule(0),
  track,
});
const deckUploads = createDeckUploads($('#deck-uploads'), deckSlots, {
  onChange: () => schedule(0),
  track,
});
const form = createBriefForm($('#brief-form'), {
  onEdit: ({ debounce = false } = {}) => {
    editor.record(state.brief, 'form');
    writeLink();
    schedule(debounce ? EDIT_DEBOUNCE_MS : 0);
  },
  onSpeakers: ({ removed, order } = {}) => {
    if (removed !== undefined) slots.removeSpeaker(removed);
    if (order !== undefined) slots.reorderSpeakers(order);
    uploads.render();
  },
  // A certificate's signers changed: their scanned signatures follow them in the images panel.
  onSigners: ({ removed } = {}) => {
    if (removed !== undefined) slots.removeSignature(removed);
    uploads.render();
  },
});
const docForm = createDocumentForm($('#doc-form'), {
  onEdit: ({ debounce = false, slotsMayChange = false } = {}) => {
    if (slotsMayChange) docUploads.render();
    writeLink();
    schedule(debounce ? EDIT_DEBOUNCE_MS : 0);
  },
  onSigners: ({ removed } = {}) => {
    if (removed !== undefined) docSlots.removeSignature(removed);
    docUploads.render();
  },
});
const deckForm = createDeckForm($('#deck-form'), {
  onEdit: ({ debounce = false, slotsMayChange = false } = {}) => {
    if (slotsMayChange) {
      deckUploads.render();
      refreshChrome();
    }
    writeLink();
    schedule(debounce ? EDIT_DEBOUNCE_MS : 0);
  },
});

// ------------------------------------------------------------------ the editor

/**
 * The order of the speakers in next, as indices into prev, when next only reorders them (the
 * uploaded portraits live in the slots by index and must follow); null otherwise.
 */
function speakerOrder(prev = [], next = []) {
  if (!Array.isArray(prev) || !Array.isArray(next) || prev.length !== next.length || prev.length < 2) return null;
  const key = (s) => JSON.stringify([s?.name, s?.role, s?.affiliation]);
  const used = new Set();
  const order = next.map((s) => {
    const i = prev.findIndex((p, j) => !used.has(j) && key(p) === key(s));
    used.add(i);
    return i;
  });
  return order.includes(-1) || order.every((i, j) => i === j) ? null : order;
}

/**
 * Puts a whole new brief in place (the canvas, the inspector, undo and redo), keeping the
 * brief object the form and the uploads hold, then redraws as typing in the form does.
 * @param {object} next
 * @param {{record?: boolean, coalesce?: string}} [opts]
 */
function applyBrief(next, { record = true, coalesce } = {}) {
  const b = state.brief;
  if (!b) return;
  const order = speakerOrder(b.speakers, next.speakers);
  for (const k of Object.keys(b)) delete b[k];
  Object.assign(b, structuredClone(next));
  if (order) {
    slots.reorderSpeakers(order);
    uploads.render();
  }
  form.render(b);
  if (record) editor.record(b, coalesce);
  writeLink();
  schedule(0);
}

const editor = createEditor({
  grid: $('.workspace-grid'),
  previewsRoot: $('#previews'),
  previews,
  getBrief: () => state.brief,
  applyBrief,
  result: () => state.result,
  profile: () => profile(),
  setFocal(target, y) {
    slots.setFocal(target, 0.5, y);
    slots.commitFocal(target);
    uploads.render();
    editor.record(state.brief);
    writeLink();
    schedule(0);
  },
  move(list, from, to) {
    const items = state.brief[list];
    if (!Array.isArray(items) || to < 0 || to >= items.length) return;
    const next = structuredClone(state.brief);
    [next[list][from], next[list][to]] = [next[list][to], next[list][from]];
    applyBrief(next);
  },
  remove(path) {
    const m = /^(\w+)\[(\d+)\]$/.exec(path);
    if (m?.[1] === 'speakers') {
      slots.removeSpeaker(Number(m[2]));
      uploads.render();
    }
    applyBrief(setPath(state.brief, path, ''));
  },
});

// On wide screens the previews stay in view (studio.css .stick) while they fit the window.
const previewsColumn = $('.col-previews');
const STICK_TOP = 84;
const updateStick = () => previewsColumn.classList.toggle('stick', previewsColumn.offsetHeight <= window.innerHeight - STICK_TOP - 16);
new ResizeObserver(updateStick).observe(previewsColumn);
window.addEventListener('resize', updateStick);

const profile = () => getProfile(
  state.mode === 'document' ? state.doc.profile
    : state.mode === 'deck' ? state.deck.profile
      : state.brief.profile,
);
/** The size the brief is drawn at (only a flyer brief names one; registry.js). */
const sizeOf = (brief) => briefSize(brief);
/** The CSS size of the piece's frame, for a treatment that could not be built. */
const frameSize = (brief) => {
  const { width, height } = pieceSize(brief.piece, sizeOf(brief));
  return { width, height };
};

function writeLink() {
  if (state.mode === 'document' && state.doc) history.replaceState(null, '', documentToFragment(state.doc));
  else if (state.mode === 'deck' && state.deck) history.replaceState(null, '', deckToFragment(state.deck));
  else if (state.mode === 'brief' && state.brief) history.replaceState(null, '', briefToFragment(state.brief));
}

function setModePanels(mode) {
  $('#brief-form').hidden = mode !== 'brief';
  $('#uploads').hidden = mode !== 'brief';
  $('#doc-form').hidden = mode !== 'document';
  $('#doc-uploads').hidden = mode !== 'document';
  $('#deck-form').hidden = mode !== 'deck';
  $('#deck-uploads').hidden = mode !== 'deck';
}

// ------------------------------------------------------------------ opening a brief, document or deck

function showOpener({ error = null, details = [] } = {}) {
  $('#workspace').hidden = true;
  $('#opener').hidden = false;
  setFeature(null);
  renderOpener($('#opener'), { error, details, canCancel: Boolean(state.brief || state.doc || state.deck) }, {
    onOpen: (b) => openBrief(b),
    onOpenDocument: (d) => openDocument(d),
    onOpenDeck: (dk) => openDeck(dk),
    onBlank: (b) => openBrief(b),
    onBlankDocument: (d) => openDocument(d),
    onBlankDeck: (dk) => openDeck(dk),
    onCancel: () => {
      $('#opener').hidden = true;
      $('#workspace').hidden = false;
      const item = state.mode === 'document' ? state.doc : state.mode === 'deck' ? state.deck : state.brief;
      setFeature(item, state.mode);
    },
  });
}

/**
 * @param {unknown} raw
 * @returns {{ok: boolean, error?: string}}
 */
function openBrief(raw) {
  const shape = validateBriefShape(raw);
  if (!shape.ok) {
    const error = 'The studio cannot open this brief as it is. Ask your AI assistant for a fresh one, or start from a blank brief.';
    showOpener({ error, details: shape.errors });
    return { ok: false, error: `${error} ${shape.errors.join('; ')}` };
  }
  const b = /** @type {Record<string, any>} */ (structuredClone(raw));
  const p = getProfile(b.profile);
  if (!Object.hasOwn(PIECES, b.piece) || !p.treatments?.[b.piece]?.[b.template]?.length) {
    const nouns = Object.values(PIECES).map((x) => `${x.noun}s`);
    const made = `${nouns.slice(0, -1).join(', ')} and ${nouns[nouns.length - 1]}`;
    const error = `This brief is for a ${b.template} ${b.piece}. The studio makes ${made} and multi-page PDF documents.`;
    showOpener({ error });
    return { ok: false, error };
  }
  // A piece with several sizes (the flyer) carries its size in the brief; the others have one.
  if (sizeIds(b.piece).length > 1 && !b.size) b.size = sizeIds(b.piece)[0];
  // Nothing from the previous brief may stay downloadable while this one is drawn.
  state.result = { refusals: [], warnings: [], treatments: [] };
  previewView.value = '';
  state.mode = 'brief';
  editor.setActive(true);
  state.brief = b;
  state.doc = null;
  state.deck = null;
  state.arrivedWith = b.profile;
  editor.reset(b);
  try {
    docPreviews.clear();
    deckPreviews.clear();
    previews.clear();
    setModePanels('brief');
    slots.setBrief(b, p, { reset: true });
    uploads.render();
    form.render(b);
    refreshChrome();
  } catch (e) {
    state.mode = null;
    state.brief = null;
    const error = `The studio could not open this brief (${e instanceof Error ? e.message : e}). Ask your AI assistant for a fresh one, or start from a blank brief.`;
    showOpener({ error });
    return { ok: false, error };
  }
  $('#opener').hidden = true;
  $('#workspace').hidden = false;
  writeLink();
  schedule(0);
  return { ok: true };
}

/**
 * Opens a Markdown string or parsed DocumentInput object in Documents mode.
 * @param {string|Record<string, any>} raw
 * @returns {{ok: boolean, error?: string}}
 */
function openDocument(raw) {
  let obj = raw;
  if (typeof raw === 'string') {
    const parsed = parseDocument(raw);
    if (!parsed.ok) {
      const error = 'The studio could not read this Markdown document. Check the --- front matter and try again.';
      showOpener({ error, details: parsed.errors });
      return { ok: false, error: `${error} ${parsed.errors.join('; ')}` };
    }
    obj = parsed.doc;
  }
  const shape = validateDocumentShape(obj);
  if (!shape.ok) {
    const error = 'The studio cannot open this document as it is. Check its front matter fields or start a blank document.';
    showOpener({ error, details: shape.errors });
    return { ok: false, error: `${error} ${shape.errors.join('; ')}` };
  }
  const d = /** @type {Record<string, any>} */ (structuredClone(obj));
  if (!hasDocumentBuilder(d.document)) {
    const error = `The "${d.document}" document builder is not enabled yet.`;
    showOpener({ error });
    return { ok: false, error };
  }
  const p = getProfile(d.profile);
  state.result = { refusals: [], warnings: [], treatments: [] };
  previewView.value = '';
  state.mode = 'document';
  editor.setActive(false);
  state.doc = d;
  state.brief = null;
  state.deck = null;
  state.arrivedWith = d.profile;
  try {
    previews.clear();
    deckPreviews.clear();
    docPreviews.clear();
    setModePanels('document');
    docSlots.setDoc(d, p, { reset: true });
    docUploads.render();
    docForm.render(d);
    refreshChrome();
  } catch (e) {
    state.mode = null;
    state.doc = null;
    const error = `The studio could not open this document (${e instanceof Error ? e.message : e}).`;
    showOpener({ error });
    return { ok: false, error };
  }
  $('#opener').hidden = true;
  $('#workspace').hidden = false;
  writeLink();
  schedule(0);
  return { ok: true };
}

/**
 * Opens a Markdown deck string or parsed DeckInput object in Decks mode.
 * @param {string|Record<string, any>} raw
 * @returns {{ok: boolean, error?: string}}
 */
function openDeck(raw) {
  let obj = raw;
  if (typeof raw === 'string') {
    const parsed = parseDeck(raw);
    if (!parsed.ok) {
      const error = 'The studio could not read this slide deck Markdown. Check the --- front matter and slide headings.';
      showOpener({ error, details: parsed.errors });
      return { ok: false, error: `${error} ${parsed.errors.join('; ')}` };
    }
    obj = parsed.deck;
  }
  const shape = validateDeckShape(obj);
  if (!shape.ok) {
    const error = 'The studio cannot open this slide deck as it is. Check its front matter or start a blank deck.';
    showOpener({ error, details: shape.errors });
    return { ok: false, error: `${error} ${shape.errors.join('; ')}` };
  }
  const dk = /** @type {Record<string, any>} */ (structuredClone(obj));
  const p = getProfile(dk.profile);
  state.result = { refusals: [], warnings: [], treatments: [] };
  previewView.value = '';
  state.mode = 'deck';
  editor.setActive(false);
  state.deck = dk;
  state.brief = null;
  state.doc = null;
  state.arrivedWith = dk.profile;
  try {
    previews.clear();
    docPreviews.clear();
    deckPreviews.clear();
    setModePanels('deck');
    deckSlots.setDeck(dk, p, { reset: true });
    deckUploads.render();
    deckForm.render(dk);
    refreshChrome();
  } catch (e) {
    state.mode = null;
    state.deck = null;
    const error = `The studio could not open this slide deck (${e instanceof Error ? e.message : e}).`;
    showOpener({ error });
    return { ok: false, error };
  }
  $('#opener').hidden = true;
  $('#workspace').hidden = false;
  writeLink();
  schedule(0);
  return { ok: true };
}

function setFeature(item, mode = state.mode) {
  const eyebrow = $('#feature-eyebrow');
  const title = $('#studio-title');
  const lead = $('#feature-lead');
  document.body.classList.toggle('has-brief', Boolean(item));
  if (!item) {
    eyebrow.textContent = 'Studio';
    title.textContent = 'Make an IEEE design';
    lead.textContent = 'Start with a graphic template, a multi-page PDF document or a 16:9 slide deck, or open a link from your AI assistant.';
    return;
  }
  eyebrow.textContent = `Studio · ${profileName(item.profile)}`;
  if (mode === 'document') {
    title.textContent = documentTitle(item);
    lead.textContent = 'Edit the details and Markdown, upload any logos or figures, check every page and save a vector PDF.';
  } else if (mode === 'deck') {
    title.textContent = 'Slide deck';
    lead.textContent = 'Edit the outline and speaker notes, add visuals and download an editable PowerPoint (.pptx) or 16:9 vector PDF.';
  } else {
    title.textContent = isSpeakerFlyer(item) && item.speakers?.length ? 'Panel flyer' : pieceTitle(item);
    lead.textContent = 'Edit the details, add images and choose a design to download.';
  }
}

/** The toolbar, the profile warning, the feature card and the previews heading. */
function refreshChrome() {
  if (state.mode === 'document') {
    const d = state.doc;
    const p = profile();
    renderDocumentToolbar($('#toolbar'), d, p, {
      onProfile: (id) => {
        d.profile = id;
        const next = getProfile(id);
        if (d.font !== undefined && !next.fonts.allowed.includes(d.font)) delete d.font;
        if (id !== 'ieee-master') delete d.palette;
        if (d.treatment !== undefined && !next.documents?.[d.document]?.some((t) => t.id === d.treatment)) delete d.treatment;
        docSlots.setDoc(d, next);
        docUploads.render();
        refreshChrome();
        writeLink();
        schedule(0);
      },
      onPalette: (palette) => {
        if (palette) d.palette = palette;
        else delete d.palette;
        writeLink();
        schedule(0);
      },
      onPaper: (paper) => {
        d.paper = paper;
        writeLink();
        schedule(0);
      },
      onFont: (font) => {
        if (font) d.font = font;
        else delete d.font;
        writeLink();
        schedule(0);
      },
      onNew: () => showOpener(),
      async onShare() {
        const share = $('#brief-share');
        const result = $('#brief-share-status');
        const url = new URL(location.pathname, location.origin);
        url.hash = documentToFragment(d);
        try {
          await navigator.clipboard.writeText(url.href);
          share.hidden = true;
          result.textContent = 'Document link copied. Images stay on this device.';
        } catch {
          share.hidden = false;
          share.value = url.href;
          share.focus();
          share.select();
          result.textContent = 'Copy the link below. Images stay on this device.';
        }
      },
    });
    $('#profile-note').innerHTML = profileWarning(state.arrivedWith, d.profile);
    setFeature(d, 'document');
    return;
  }
  if (state.mode === 'deck') {
    const dk = state.deck;
    const p = profile();
    renderDeckToolbar($('#toolbar'), dk, p, {
      onProfile: (id) => {
        dk.profile = id;
        const next = getProfile(id);
        if (dk.treatment !== undefined && !next.slides?.some((t) => t.id === dk.treatment)) delete dk.treatment;
        if (id !== 'ieee-master') delete dk.palette;
        deckSlots.setDeck(dk, next);
        deckUploads.render();
        refreshChrome();
        writeLink();
        schedule(0);
      },
      onPalette: (palette) => {
        if (palette) dk.palette = palette;
        else delete dk.palette;
        writeLink();
        schedule(0);
      },
      onNew: () => showOpener(),
      async onShare() {
        const share = $('#deck-share');
        const result = $('#deck-share-status');
        const url = new URL(location.pathname, location.origin);
        url.hash = deckToFragment(dk);
        try {
          await navigator.clipboard.writeText(url.href);
          share.hidden = true;
          result.textContent = 'Deck link copied. Images stay on this device.';
        } catch {
          share.hidden = false;
          share.value = url.href;
          share.focus();
          share.select();
          result.textContent = 'Copy the link below. Images stay on this device.';
        }
      },
      async onCopyMarkdown() {
        const result = $('#deck-share-status');
        try {
          await navigator.clipboard.writeText(serializeDeck(dk));
          result.textContent = 'Deck Markdown copied.';
        } catch {
          result.textContent = 'Could not copy Markdown automatically.';
        }
      },
    });
    $('#profile-note').innerHTML = profileWarning(state.arrivedWith, dk.profile);
    setFeature(dk, 'deck');
    return;
  }
  const b = state.brief;
  const p = profile();
  renderToolbar($('#toolbar'), b, p, {
    onProfile: (id) => {
      b.profile = id;
      const next = getProfile(id);
      if (b.font !== undefined && !next.fonts.allowed.includes(b.font)) delete b.font;
      if (id !== 'ieee-master') delete b.palette;
      if (b.treatment !== undefined && !next.treatments[b.piece]?.[b.template]?.some((t) => t.id === b.treatment)) delete b.treatment;
      slots.setBrief(b, next);
      uploads.render();
      refreshChrome();
      writeLink();
      schedule(0);
    },
    onPalette: (palette) => {
      if (palette) b.palette = palette;
      else delete b.palette;
      uploads.render();
      writeLink();
      schedule(0);
    },
    onSize: (size) => {
      b.size = size;
      writeLink();
      schedule(0);
    },
    onFont: (font) => {
      if (font) b.font = font;
      else delete b.font;
      writeLink();
      schedule(0);
    },
    onNew: () => showOpener(),
    async onShare() {
      const share = $('#brief-share');
      const result = $('#brief-share-status');
      const url = new URL(location.pathname, location.origin);
      url.hash = briefToFragment(b);
      try {
        await navigator.clipboard.writeText(url.href);
        share.hidden = true;
        result.textContent = 'Brief link copied. Images stay on this device.';
      } catch {
        share.hidden = false;
        share.value = url.href;
        share.focus();
        share.select();
        result.textContent = 'Copy the link below. Images stay on this device.';
      }
    },
  });
  $('#profile-note').innerHTML = profileWarning(state.arrivedWith, b.profile);
  setFeature(b, 'brief');
}

// ------------------------------------------------------------------ rendering

const previewView = $('#preview-view');
previewView.addEventListener('change', applyPreviewView);

function applyPreviewView() {
  const id = previewView.value;
  $('#previews').classList.toggle('focus-layout', Boolean(id));
  $('#previews').querySelectorAll('.treatment').forEach((card) => {
    card.hidden = Boolean(id) && card.dataset.id !== id;
  });
  $('#previews').querySelectorAll('.preview-group').forEach((h) => { h.hidden = Boolean(id); });
}

function syncPreviewView(items) {
  const ids = items.map((item) => item.id);
  if (ids.join('|') !== Array.from(previewView.options).slice(1).map((option) => option.value).join('|')) {
    const current = previewView.value;
    previewView.replaceChildren(new Option('Compare all', ''), ...items.map((item) => new Option(item.title || treatmentTitle(item.id), item.id)));
    if (ids.includes(current)) previewView.value = current;
  }
  applyPreviewView();
}

async function renderNow() {
  if (state.mode === 'document') {
    await renderDocumentNow();
    return;
  }
  if (state.mode === 'deck') {
    await renderDeckNow();
    return;
  }
  const brief = state.brief;
  if (!brief) return;
  const p = getProfile(brief.profile);
  const size = sizeOf(brief);
  const assets = slots.assets();
  const { refusals, warnings } = checkBrief(slots.checkedBrief(brief), p, slots.infos());
  refusals.push(...slots.blockers());
  const metas = p.treatments[brief.piece][brief.template];
  const items = availableTreatments(brief, p, assets.logo ?? [], assets).map((t) => {
    const meta = metas.find((m) => m.id === t.id);
    const ground = meta?.ground ?? 'light';
    const concept = meta?.concept === true ? conceptForTreatment(t.id) : null;
    let note = t.note;
    if (isSpeakerFlyer(brief) && brief.speakers?.length) {
      if (t.id === 'date') note = 'Navy date-led speaker lineup with sky-blue day numeral, gold accent bar and ExCom gradient portraits.';
      else if (t.id === 'calendar') note = 'Pale grey speaker lineup led by an IEEE Blue calendar tile, white speaker cards and registration card.';
      else if (t.id === 'block') note = 'IEEE Blue top masthead over a pale grey speaker sheet with crisp white cards and details.';
      else if (t.id === 'navy') note = 'Navy ground lit by blue blooms with gold accents, ExCom gradient portrait cards and a dark logistics panel.';
      else if (t.id === 'light') note = 'Pale Section wash with white hairline speaker cards on ExCom gradients and a deep IEEE Blue details card.';
      else note = 'Pale grey ground with soft glows, white speaker cards and a deep IEEE Blue details feature card.';
    }
    const base = {
      id: t.id,
      title: concept ? (concept.grounds.length > 1 ? `${concept.name}, ${ground}` : concept.name) : treatmentTitle(t.id),
      note,
      // A concept look that leaves out fields the volunteer filled in says so on its card.
      omits: concept ? omitsNote(meta.omits, brief) : '',
      ground,
      ok: t.ok,
      reason: t.reason,
      concept: Boolean(concept),
      variant: concept ? variantFor(brief, meta) : null,
      variants: concept ? meta.variants : 0,
      multiGround: Boolean(concept && concept.grounds.length > 1),
    };
    try {
      const built = buildPiece({ brief, treatment: t.id, size, profile: p, assets, base: '/' });
      for (const w of built.warnings) if (!warnings.includes(w)) warnings.push(w);
      return { ...base, html: built.html, width: built.width, height: built.height, check: built.check };
    } catch (e) {
      return { ...base, error: `this treatment could not be built (${e instanceof Error ? e.message : e})`, ...frameSize(brief) };
    }
  });

  renderBriefProblems($('#problems'), { refusals, warnings });
  $('#previews-lead').textContent = `${items.length} treatments ${sizeText(brief)}. A treatment with problems cannot be downloaded until they are fixed.`;

  // Two groups, Classic then Concepts, only when the template has concepts; the chosen
  // treatment leads its own group.
  const hasConcepts = items.some((it) => it.concept);
  items.sort((a, b) => Number(a.concept) - Number(b.concept) || Number(b.id === brief.treatment) - Number(a.id === brief.treatment));
  if (hasConcepts) for (const it of items) it.group = it.concept ? 'Concepts' : 'Classic';
  const drawing = previews.render(items);
  editor.rendered(items);
  syncPreviewView(items);
  for (const it of items) paintCard({ ...it, reasons: [], problems: [], downloadable: false, pending: true }, refusals.length);
  paintVariantReset(brief);
  const results = await drawing;

  const treatments = items.map((it, i) => {
    const r = results[i];
    const reasons = [...(it.ok ? [] : [it.reason]), ...(r.error ? [r.error] : [])];
    return {
      id: it.id,
      title: it.title,
      note: it.note,
      omits: it.omits,
      ground: it.ground,
      concept: it.concept,
      variant: it.variant,
      variants: it.variants,
      multiGround: it.multiGround,
      width: it.width,
      height: it.height,
      reasons,
      problems: r.problems,
      // Lines the treatment left out to fit: worth a look, never a refusal.
      warnings: r.cut ? [cutWarning(r.cut, brief, pieceSpec(brief.piece).noun)] : [],
      downloadable: !reasons.length && !r.problems.length && !refusals.length,
    };
  });
  state.result = { refusals, warnings, treatments };
  for (const t of treatments) paintCard(t, refusals.length);
  paintVariantReset(brief);
  editor.drawn();
}

async function renderDocumentNow() {
  const doc = state.doc;
  if (!doc) return;
  const p = getProfile(doc.profile);
  const paper = documentPaper(doc.document, doc.paper);
  const assets = docSlots.assets();
  const { refusals, warnings } = checkDocument(doc, p, docSlots.infos());
  refusals.push(...docSlots.blockers());

  const items = availableDocumentTreatments(doc, p, assets.logo ?? []).map((t) => {
    const base = { id: t.id, title: t.title, note: t.note, ground: t.ground, ok: t.ok, reason: t.reason };
    try {
      const built = buildDocument({ doc, treatment: t.id, paper: paper.id, profile: p, assets, base: '/' });
      for (const w of built.warnings) if (!warnings.includes(w)) warnings.push(w);
      return { ...base, html: built.html, width: built.width, height: built.height, paper: built.paper };
    } catch (e) {
      return { ...base, error: `this treatment could not be built (${e instanceof Error ? e.message : e})`, width: paper.width, height: paper.height, paper: paper.id };
    }
  });

  renderBriefProblems($('#problems'), { refusals, warnings });
  $('#previews-lead').textContent = `${items.length} treatments on ${paper.label} (${paper.mm[0]} x ${paper.mm[1]} mm), exported as a selectable-text vector PDF. Any problem blocks export until fixed.`;

  if (doc.treatment) items.sort((a, b) => Number(b.id === doc.treatment) - Number(a.id === doc.treatment));
  const drawing = docPreviews.render(items);
  syncPreviewView(items);
  for (const it of items) paintDocumentCard({ ...it, reasons: [], problems: [], warnings: [], pageCount: 0, downloadable: false, pending: true }, refusals.length);
  const results = await drawing;

  const treatments = items.map((it, i) => {
    const r = results[i];
    const reasons = [...(it.ok ? [] : [it.reason]), ...(r.error ? [r.error] : [])];
    return {
      id: it.id,
      title: it.title || treatmentTitle(it.id),
      note: it.note,
      ground: it.ground,
      width: it.width,
      height: it.height,
      paper: it.paper,
      pageCount: r.pageCount ?? 0,
      reasons,
      problems: r.problems ?? [],
      warnings: r.warnings ?? [],
      downloadable: !reasons.length && !(r.problems ?? []).length && !refusals.length,
    };
  });
  state.result = { refusals, warnings, treatments };
  for (const t of treatments) paintDocumentCard(t, refusals.length);
}

async function renderDeckNow() {
  const deck = state.deck;
  if (!deck) return;
  const p = getProfile(deck.profile);
  const logos = deckSlots.logos();
  const assets = deckSlots.assets();
  const infos = deckSlots.infos();
  const blockers = deckSlots.blockers();
  const globalRefusals = [...blockers];
  const globalWarnings = [];

  const items = availableDeckTreatments(deck, p.id, logos).map((t) => {
    const base = { id: t.id, title: t.title, note: t.note, ground: t.ground, ok: t.ok, reason: t.reason };
    try {
      const built = buildDeck(deck, { profileId: p.id, treatmentId: t.id, logos, assets, images: infos, baseUrl: '/' });
      for (const w of built.warnings) if (!globalWarnings.includes(w)) globalWarnings.push(w);
      return {
        ...base,
        html: built.html,
        scenes: built.scenes,
        fit: built.fit,
        buildRefusals: built.refusals,
        width: built.width,
        height: built.height,
      };
    } catch (e) {
      return {
        ...base,
        error: `this deck theme could not be built (${e instanceof Error ? e.message : e})`,
        scenes: [],
        buildRefusals: [],
        width: SLIDE_WIDTH,
        height: SLIDE_HEIGHT,
      };
    }
  });

  renderBriefProblems($('#problems'), { refusals: globalRefusals, warnings: globalWarnings });
  const slideCount = deck.slides?.length ?? 0;
  $('#previews-lead').textContent = `${items.length} themes · ${slideCount} ${slideCount === 1 ? 'slide' : 'slides'} at 16:9 widescreen (1920 x 1080). Download an editable PowerPoint (.pptx) or save a 16:9 vector PDF.`;

  if (deck.treatment) items.sort((a, b) => Number(b.id === deck.treatment) - Number(a.id === deck.treatment));
  const drawing = deckPreviews.render(items);
  syncPreviewView(items);
  for (const it of items) paintDeckCard({ ...it, reasons: [], problems: [], warnings: [], slideCount, downloadable: false, pending: true }, globalRefusals.length);
  const results = await drawing;

  const treatments = items.map((it, i) => {
    const r = results[i];
    const reasons = [
      ...(it.ok ? [] : [it.reason]),
      ...(r.error ? [r.error] : []),
      ...(it.buildRefusals ?? []).filter((msg) => !(it.fit?.problems ?? []).includes(msg)),
    ];
    const problems = r.problems ?? [];
    return {
      id: it.id,
      title: it.title || treatmentTitle(it.id),
      note: it.note,
      ground: it.ground,
      width: it.width,
      height: it.height,
      slideCount: r.slideCount ?? slideCount,
      reasons: [...new Set(reasons)],
      problems,
      warnings: [],
      downloadable: !reasons.length && !problems.length && !globalRefusals.length,
    };
  });
  state.result = { refusals: globalRefusals, warnings: globalWarnings, treatments };
  for (const t of treatments) paintDeckCard(t, globalRefusals.length);
}

function paintDeckCard(t, refusals) {
  const parts = deckPreviews.parts(t.id);
  if (!parts) return;
  parts.card.dataset.state = t.pending ? 'pending' : t.downloadable ? 'ready' : 'blocked';
  parts.status.innerHTML = treatmentStatus(t, refusals);
  const disabled = !t.downloadable || t.pending;
  const metaLabel = t.slideCount ? `${t.slideCount} ${t.slideCount === 1 ? 'slide' : 'slides'} · 16:9 PPTX (Calibri) + PDF` : 'Preparing slides';
  parts.actions.innerHTML = `<button type="button" class="btn btn-primary btn-download" data-download-pptx="${esc(t.id)}" aria-label="Download PPTX of ${esc(t.title)}"${disabled ? ' disabled' : ''}>
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/></svg>
    <span>Download PPTX</span>
  </button>
  <button type="button" class="btn btn-secondary btn-download" data-print-deck="${esc(t.id)}" aria-label="Save as PDF of ${esc(t.title)}"${disabled ? ' disabled' : ''}>
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9V4h12v5M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v6H6z"/></svg>
    <span>Save as PDF</span>
  </button>
  <span class="dl-size">${esc(metaLabel)}</span>`;
}

function paintDocumentCard(t, refusals) {
  const parts = docPreviews.parts(t.id);
  if (!parts) return;
  parts.card.dataset.state = t.pending ? 'pending' : t.downloadable ? 'ready' : 'blocked';
  parts.status.innerHTML = treatmentStatus(t, refusals);
  const disabled = !t.downloadable || t.pending;
  const pageLabel = t.pageCount ? `${t.pageCount} ${t.pageCount === 1 ? 'page' : 'pages'} · ${(t.paper || 'a4').toUpperCase()} vector PDF` : 'Preparing pages';
  parts.actions.innerHTML = `<button type="button" class="btn btn-primary btn-download" data-print-doc="${esc(t.id)}" aria-label="Save as PDF of ${esc(t.title)}"${disabled ? ' disabled' : ''}>
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9V4h12v5M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v6H6z"/></svg>
    <span>Save as PDF</span>
  </button>
  <span class="dl-size">${esc(pageLabel)}</span>`;
}

/** "at post size, 1080 x 1350 px" or, for a print piece, its paper size. */
function sizeText(brief) {
  const size = pieceSize(brief.piece, sizeOf(brief));
  if (size.mm) return `on ${size.label} paper, ${size.mm[0]} x ${size.mm[1]} mm`;
  return `at ${size.label.toLowerCase()} size, ${size.width} x ${size.height} px`;
}

function paintCard(t, refusals) {
  const parts = previews.parts(t.id);
  if (!parts) return;
  parts.card.dataset.state = t.pending ? 'pending' : t.downloadable ? 'ready' : 'blocked';
  parts.status.innerHTML = treatmentStatus(t, refusals);
  parts.actions.innerHTML = downloadControls(t, state.brief?.piece);
  parts.variation.innerHTML = variationControls(t, state.brief);
}

/** A concept card's variation controls: the shown variation, step it, and go back to the default. */
function variationControls(t, brief) {
  if (!t.concept || !(t.variants > 1)) return '';
  return `<span class="variation-count">Variation ${t.variant + 1} of ${t.variants}</span>
  <button type="button" class="btn btn-secondary" data-variant-step="${esc(t.id)}" aria-label="Try another variation of ${esc(t.title)}">Try another variation</button>`;
}

/** The one "Back to the default variation" control, beside the Concepts heading, while a variation is chosen. */
function paintVariantReset(brief) {
  const slot = $('#previews').querySelector('.preview-group[data-group="Concepts"] .preview-group-action');
  if (!slot) return;
  slot.innerHTML = Number.isInteger(brief?.variant)
    ? '<button type="button" class="btn btn-quiet" data-variant-reset>Back to the default variation</button>'
    : '';
}

/** Steps the brief's variation from the one shown on a card (variantFor wraps it round). */
function stepVariant(id) {
  const b = state.brief;
  const t = state.result.treatments.find((x) => x.id === id);
  if (!b || !t || !Number.isInteger(t.variant)) return;
  // From the variation the card shows now: the brief's own when set (a click during a pending
  // re-render has already moved it), else the card's.
  b.variant = (Number.isInteger(b.variant) ? b.variant : t.variant) + 1;
  writeLink();
  schedule(0);
}
function resetVariant() {
  const b = state.brief;
  if (!b || b.variant === undefined) return;
  delete b.variant;
  writeLink();
  schedule(0);
}
$('#previews').addEventListener('click', (e) => {
  const step = e.target.closest?.('[data-variant-step]');
  if (step) return stepVariant(step.dataset.variantStep);
  if (e.target.closest?.('[data-variant-reset]')) resetVariant();
});

/**
 * A render that throws must never leave an earlier result downloadable: every treatment is
 * blocked and the panel says why.
 */
function renderFailed(e) {
  const refusal = `studio: the previews could not be checked (${e instanceof Error ? e.message : e}); reload the page, or ask your AI assistant for a fresh brief`;
  const known = new Map(state.result.treatments.map((t) => [t.id, t]));
  const { width, height } = state.brief ? frameSize(state.brief) : { width: 0, height: 0 };
  const treatments = previews.ids().map((id) => ({
    ...(known.get(id) ?? { id, title: treatmentTitle(id), note: '', ground: 'light', width, height, problems: [], warnings: [] }),
    reasons: ['the previews could not be checked'],
    downloadable: false,
  }));
  state.result = { refusals: [refusal], warnings: [], treatments };
  renderBriefProblems($('#problems'), { refusals: [refusal], warnings: [] });
  for (const t of treatments) paintCard(t, 1);
}

// ------------------------------------------------------------------ downloading

/**
 * @param {string} id treatment id
 * @param {string} [format] 'png', or 'pdf' for a print piece (registry.js formats)
 * @returns {Promise<Blob>}
 */
async function download(id, format = 'png') {
  const t = await downloadable(id, 'download');
  return exportFrame(previews.frame(id), t, format, state.brief.piece);
}

/** The treatment's state once it may be downloaded; throws, naming the caller, while it may not. */
async function downloadable(id, caller) {
  await ready();
  if (!state.brief) throw new Error(`${caller}: no brief is open`);
  const t = state.result.treatments.find((x) => x.id === id);
  if (!t) throw new Error(`${caller}: no treatment "${id}"; use one of ${state.result.treatments.map((x) => x.id).join(', ')}`);
  if (!t.downloadable) {
    throw new Error(`${caller}: ${id} cannot be downloaded yet: ${[...state.result.refusals, ...t.reasons, ...t.problems].join('; ')}`);
  }
  return t;
}

/**
 * The SVG a treatment's PNG is drawn from (export.js exportClone): the export's clone of its
 * frame, held to the frame's layout, for the check that holds every export to the frame
 * (tests/browser/goldens.spec.js). The same download rules apply.
 * @param {string} id
 * @returns {Promise<SVGSVGElement>}
 */
async function cloneOf(id) {
  const t = await downloadable(id, 'cloneOf');
  return exportClone(previews.frame(id), t);
}

async function downloadPptx(id) {
  await ready();
  if (state.mode !== 'deck' || !state.deck) throw new Error('downloadPptx: no deck is open');
  const t = state.result.treatments.find((x) => x.id === id);
  if (!t?.downloadable) {
    throw new Error(`downloadPptx: ${id} cannot be downloaded yet: ${[...state.result.refusals, ...(t?.reasons ?? []), ...(t?.problems ?? [])].join('; ')}`);
  }
  const scenes = deckPreviews.scenes(id);
  const media = await resolveDeckMediaForPptx(scenes);
  const bytes = buildPptx(scenes, {
    profile: profile(),
    palette: state.deck.palette,
    title: state.deck.title || 'IEEE Presentation',
    author: state.deck.unit || profile().name,
    media,
  });
  return new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
}

function deckFileName(deck, treatmentId) {
  const slug = String(deck?.title || 'presentation').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'presentation';
  return `${deck.profile}-${slug}-${treatmentId}.pptx`;
}

/**
 * The treatment's document as drawn, with every image it uses inlined as a data: URL, so the
 * local renderer can open it on a page of its own and print a vector PDF of it (Playwright
 * page.pdf), with what the page script decided in the studio's frame (its zoom and each
 * fitted text's size), so the renderer can check the print page drew the same. The same
 * download rules apply.
 * @param {string} id
 * @returns {Promise<{html: string, width: number, height: number, layout: {zoom?: string|null, fits?: string[], pageCount?: number, slideCount?: number}}>}
 */
async function printDocument(id) {
  await ready();
  const t = state.result.treatments.find((x) => x.id === id);
  if (!t?.downloadable) throw new Error(`printDocument: ${id} cannot be downloaded yet`);
  const isDoc = state.mode === 'document';
  const isDeck = state.mode === 'deck';
  const frame = isDoc ? docPreviews.frame(id) : isDeck ? deckPreviews.frame(id) : previews.frame(id);
  const doc = frame.contentDocument;
  const layout = isDoc
    ? { pageCount: Number(doc.body.dataset.pageCount ?? 0) }
    : isDeck
      ? { slideCount: t.slideCount ?? deckPreviews.scenes(id).length }
      : {
          zoom: doc.body.dataset.zoom ?? null,
          fits: [...doc.querySelectorAll('[data-fit]')].map((el) => doc.defaultView.getComputedStyle(el).fontSize),
        };
  let html = isDoc ? docPreviews.rawHtml(id) : isDeck ? deckPreviews.rawHtml(id) : frame.srcdoc;
  const blobs = [...new Set(html.match(/blob:[^"')\s]+/g) ?? [])];
  for (const url of blobs) {
    const blob = await (await fetch(url)).blob();
    const data = await new Promise((done, fail) => {
      const r = new FileReader();
      r.onload = () => done(r.result);
      r.onerror = () => fail(r.error);
      r.readAsDataURL(blob);
    });
    html = html.split(url).join(String(data));
  }
  return {
    html,
    width: t.width,
    height: t.height,
    ...(isDoc ? { paper: t.paper, pageCount: t.pageCount } : {}),
    ...(isDeck ? { slideCount: t.slideCount } : {}),
    layout,
  };
}

$('#previews').addEventListener('click', async (e) => {
  const pptxBtn = e.target.closest('button[data-download-pptx]');
  if (pptxBtn && !pptxBtn.disabled) {
    const id = pptxBtn.dataset.downloadPptx;
    const label = pptxBtn.querySelector('span');
    pptxBtn.disabled = true;
    label.textContent = 'Building PPTX';
    try {
      const blob = await downloadPptx(id);
      saveBlob(blob, deckFileName(state.deck, id));
      label.textContent = 'Download PPTX';
    } catch (err) {
      label.textContent = 'Download PPTX';
      const status = deckPreviews.parts(id)?.status;
      if (status) {
        const msg = document.createElement('p');
        msg.className = 'msg msg-refuse';
        msg.setAttribute('role', 'alert');
        msg.textContent = err instanceof Error ? err.message : String(err);
        status.append(msg);
      }
    } finally {
      pptxBtn.disabled = !state.result.treatments.find((x) => x.id === id)?.downloadable;
    }
    return;
  }

  const printDeckBtn = e.target.closest('button[data-print-deck]');
  if (printDeckBtn && !printDeckBtn.disabled) {
    const id = printDeckBtn.dataset.printDeck;
    const rawHtml = deckPreviews.rawHtml(id);
    if (!rawHtml) return;
    const label = printDeckBtn.querySelector('span');
    printDeckBtn.disabled = true;
    label.textContent = 'Opening print';
    try {
      await printDocumentInBrowser(rawHtml, { width: SLIDE_WIDTH, height: SLIDE_HEIGHT });
      const status = deckPreviews.parts(id)?.status;
      if (status && !status.querySelector('.doc-print-hint')) {
        const hint = document.createElement('p');
        hint.className = 'doc-print-hint';
        hint.textContent = 'Choose Save as PDF with Background graphics enabled. 16:9 widescreen slide size is already set.';
        status.append(hint);
      }
    } catch (err) {
      const status = deckPreviews.parts(id)?.status;
      if (status) {
        const msg = document.createElement('p');
        msg.className = 'msg msg-refuse';
        msg.setAttribute('role', 'alert');
        msg.textContent = err instanceof Error ? err.message : String(err);
        status.append(msg);
      }
    } finally {
      label.textContent = 'Save as PDF';
      printDeckBtn.disabled = !state.result.treatments.find((x) => x.id === id)?.downloadable;
    }
    return;
  }

  const printBtn = e.target.closest('button[data-print-doc]');
  if (printBtn && !printBtn.disabled) {
    const id = printBtn.dataset.printDoc;
    const rawHtml = docPreviews.rawHtml(id);
    if (!rawHtml) return;
    const label = printBtn.querySelector('span');
    printBtn.disabled = true;
    label.textContent = 'Opening print';
    try {
      const tr = state.result.treatments.find((x) => x.id === id);
      await printDocumentInBrowser(rawHtml, tr ? { width: tr.width, height: tr.height } : undefined);
      const status = docPreviews.parts(id)?.status;
      if (status && !status.querySelector('.doc-print-hint')) {
        const hint = document.createElement('p');
        hint.className = 'doc-print-hint';
        hint.textContent = 'Choose Save as PDF with Background graphics enabled. Paper size and margins are already set.';
        status.append(hint);
      }
    } catch (err) {
      const status = docPreviews.parts(id)?.status;
      if (status) {
        const msg = document.createElement('p');
        msg.className = 'msg msg-refuse';
        msg.setAttribute('role', 'alert');
        msg.textContent = err instanceof Error ? err.message : String(err);
        status.append(msg);
      }
    } finally {
      label.textContent = 'Save as PDF';
      printBtn.disabled = !state.result.treatments.find((x) => x.id === id)?.downloadable;
    }
    return;
  }

  const button = e.target.closest('button[data-download]');
  if (!button || button.disabled) return;
  const id = button.dataset.download;
  const format = button.dataset.format ?? pieceSpec(state.brief.piece).formats[0];
  const label = button.querySelector('span');
  button.disabled = true;
  label.textContent = 'Preparing';
  try {
    const blob = await download(id, format);
    saveBlob(blob, fileName(state.brief, id, sizeOf(state.brief), format));
    label.textContent = downloadLabel(format);
  } catch (err) {
    label.textContent = downloadLabel(format);
    const status = previews.parts(id)?.status;
    if (status) {
      const msg = document.createElement('p');
      msg.className = 'msg msg-refuse';
      msg.setAttribute('role', 'alert');
      msg.textContent = err instanceof Error ? err.message : String(err);
      status.append(msg);
    }
  } finally {
    button.disabled = !state.result.treatments.find((x) => x.id === id)?.downloadable;
  }
});

// Every "Brand rules" control on the page opens the panel for the current profile.
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-open-rules]')) return;
  const activeProfile = state.mode === 'document' ? state.doc?.profile
    : state.mode === 'deck' ? state.deck?.profile
      : state.brief?.profile;
  showBrandRules(rulesDialog, getProfile(activeProfile ?? 'ieee-master'));
});

// ------------------------------------------------------------------ the link, and the hooks

function openFromHash() {
  const deckLink = deckFromFragment(location.hash);
  if (deckLink.deck || deckLink.error) {
    if (deckLink.deck) openDeck(deckLink.deck);
    else showOpener({ error: deckLink.error });
    return;
  }
  const docLink = documentFromFragment(location.hash);
  if (docLink.doc || docLink.error) {
    if (docLink.doc) openDocument(docLink.doc);
    else showOpener({ error: docLink.error });
    return;
  }
  const { brief, error } = briefFromFragment(location.hash);
  const starterId = !error ? new URLSearchParams(location.search).get('starter') : null;
  const starterDk = starterId ? starterDeck(starterId) : null;
  if (starterDk) {
    if (location.search) history.replaceState(null, '', location.pathname + location.hash);
    openDeck(starterDk);
    return;
  }
  const starterDoc = starterId ? starterDocument(starterId) : null;
  if (starterDoc) {
    if (location.search) history.replaceState(null, '', location.pathname + location.hash);
    openDocument(starterDoc);
    return;
  }
  const starter = !error && starterBrief(starterId);
  if (brief || starter) {
    if (location.search) history.replaceState(null, '', location.pathname + location.hash);
    openBrief(brief ?? starter);
  } else showOpener({ error });
}
window.addEventListener('hashchange', openFromHash);
openFromHash();

/**
 * For the local renderer (render/) and the tests. The first four are the contract; the rest
 * are helpers.
 */
window.__studio = {
  /** @param {object} brief */
  async loadBrief(brief) {
    const r = openBrief(brief);
    if (!r.ok) throw new Error(r.error);
    await ready();
  },
  /** @param {string|object} doc */
  async loadDocument(doc) {
    const r = openDocument(doc);
    if (!r.ok) throw new Error(r.error);
    await ready();
  },
  /** @param {string|object} deck */
  async loadDeck(deck) {
    const r = openDeck(deck);
    if (!r.ok) throw new Error(r.error);
    await ready();
  },
  /**
   * Rejects when the file cannot be read; a photo the rules refuse is shown, not rejected.
   * @param {string} slot @param {File} file
   */
  async setImage(slot, file) {
    if (state.mode === 'document') {
      const entry = await docUploads.setImage(slot, file);
      await ready();
      if (entry?.error) throw new Error(`setImage ${slot}: ${entry.name}: ${entry.error}`);
      return;
    }
    if (state.mode === 'deck') {
      const entry = await deckUploads.setImage(slot, file);
      await ready();
      if (entry?.error) throw new Error(`setImage ${slot}: ${entry.name}: ${entry.error}`);
      return;
    }
    if (!state.brief) throw new Error('setImage: load a brief first');
    const entry = await uploads.setImage(slot, file);
    await ready();
    if (entry?.error) throw new Error(`setImage ${slot}: ${entry.name}: ${entry.error}`);
  },
  /** @returns {string[]} the template's, document's or deck's treatment ids, default first */
  treatments: () => {
    if (state.mode === 'document' && state.doc) return (profile().documents?.[state.doc.document] ?? []).map((t) => t.id);
    if (state.mode === 'deck' && state.deck) return (profile().slides ?? []).map((t) => t.id);
    return state.brief ? profile().treatments[state.brief.piece][state.brief.template].map((t) => t.id) : [];
  },
  download,
  downloadPptx,
  // helpers
  cloneOf,
  ready,
  printDocument,
  brief: () => (state.brief ? structuredClone(state.brief) : null),
  document: () => (state.doc ? structuredClone(state.doc) : null),
  deck: () => (state.deck ? structuredClone(state.deck) : null),
  mode: () => state.mode,
  state: () => structuredClone(state.result),
  imageInfo: (slot) => (
    state.mode === 'document' ? docSlots.imageInfo(slot)
      : state.mode === 'deck' ? deckSlots.imageInfo(slot)
        : slots.imageInfo(slot)
  ),
  // the editor
  canvas: () => editor.canvasId(),
  setCanvas: (id) => editor.setCanvas(id),
  select: (path) => editor.select(path),
  selected: () => editor.selected(),
  /** Types words into a part of the design, as the canvas does. */
  async editText(path, text) {
    applyBrief(setPath(state.brief, path, text), { coalesce: `text:${path}` });
    await ready();
  },
  undo: () => editor.undo(),
  redo: () => editor.redo(),
};
