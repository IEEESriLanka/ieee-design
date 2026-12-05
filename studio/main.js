// The studio: opens a brief (from the link, a pasted brief or a blank form), takes the
// volunteer's images (which never leave the browser), shows every treatment side by side with
// its problems, and downloads the finished file through the single export path. No AI here:
// the same brief and images always give the same pieces. main.js wires the ui/ modules.

import { briefFromFragment, briefToFragment, validateBriefShape } from '../engine/brief.js';
import { getProfile } from '../engine/profiles/index.js';
import { checkBrief, isSpeakerFlyer } from '../engine/rules.js';
import { buildPiece, availableTreatments } from '../engine/pieces/index.js';
import { PIECES, briefSize, pieceSize, pieceSpec, sizeIds } from '../engine/pieces/registry.js';
import { metaNav, siteHeader, siteNav, wireTheme } from './ui/header.js';
import { complianceFooter, wireFooter } from './ui/footer.js';
import { renderOpener, renderToolbar, createBriefForm, profileWarning, pieceTitle, profileName } from './ui/brief-form.js';
import { createSlots } from './slots-model.js';
import { createUploads } from './ui/uploads.js';
import { createPreviews, treatmentTitle } from './ui/previews.js';
import { renderBriefProblems, treatmentStatus } from './ui/problems.js';
import { downloadControls, downloadLabel, exportFrame, fileName, saveBlob } from './ui/downloads.js';
import { exportClone } from './export.js';
import { starterBrief } from './starters.js';
import { cutWarning } from './cut-warning.js';
import { showBrandRules, wireBrandRules } from './ui/brand-rules.js';
import { createEditor } from './editor/editor.js';
import { setPath } from './editor/paths.js';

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
  /** @type {Record<string, any>|null} the live brief; the form and uploads edit it in place */
  brief: null,
  /** the profile the brief arrived with, for the Section switch warning */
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
const slots = createSlots();
const uploads = createUploads($('#uploads'), slots, {
  onChange: () => schedule(0),
  onBriefChange: ({ debounce = false } = {}) => {
    writeLink();
    schedule(debounce ? EDIT_DEBOUNCE_MS : 0);
  },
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

const profile = () => getProfile(state.brief.profile);
/** The size the brief is drawn at (only a flyer brief names one; registry.js). */
const sizeOf = (brief) => briefSize(brief);
/** The CSS size of the piece's frame, for a treatment that could not be built. */
const frameSize = (brief) => {
  const { width, height } = pieceSize(brief.piece, sizeOf(brief));
  return { width, height };
};

function writeLink() {
  if (state.brief) history.replaceState(null, '', briefToFragment(state.brief));
}

// ------------------------------------------------------------------ opening a brief

function showOpener({ error = null, details = [] } = {}) {
  $('#workspace').hidden = true;
  $('#opener').hidden = false;
  setFeature(null);
  renderOpener($('#opener'), { error, details, canCancel: Boolean(state.brief) }, {
    onOpen: (b) => openBrief(b),
    onBlank: (b) => openBrief(b),
    onCancel: () => {
      $('#opener').hidden = true;
      $('#workspace').hidden = false;
      setFeature(state.brief);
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
    const error = `This brief is for a ${b.template} ${b.piece}. The studio makes ${made} today; the other pieces arrive in a later version.`;
    showOpener({ error });
    return { ok: false, error };
  }
  // A piece with several sizes (the flyer) carries its size in the brief; the others have one.
  if (sizeIds(b.piece).length > 1 && !b.size) b.size = sizeIds(b.piece)[0];
  // Nothing from the previous brief may stay downloadable while this one is drawn.
  state.result = { refusals: [], warnings: [], treatments: [] };
  previewView.value = '';
  state.brief = b;
  state.arrivedWith = b.profile;
  editor.reset(b);
  try {
    previews.clear();
    slots.setBrief(b, p, { reset: true });
    uploads.render();
    form.render(b);
    refreshChrome();
  } catch (e) {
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

function setFeature(brief) {
  const eyebrow = $('#feature-eyebrow');
  const title = $('#studio-title');
  const lead = $('#feature-lead');
  document.body.classList.toggle('has-brief', Boolean(brief));
  if (!brief) {
    eyebrow.textContent = 'Studio';
    title.textContent = 'Make an IEEE design';
    lead.textContent = 'Start with a template or open a brief from your AI assistant. Add your details and preview the designs as you go.';
    return;
  }
  eyebrow.textContent = `Studio · ${profileName(brief.profile)}`;
  title.textContent = isSpeakerFlyer(brief) && brief.speakers?.length ? 'Panel flyer' : pieceTitle(brief);
  lead.textContent = 'Edit the details, add images and choose a design to download.';
}

/** The toolbar, the profile warning, the feature card and the previews heading. */
function refreshChrome() {
  const b = state.brief;
  const p = profile();
  renderToolbar($('#toolbar'), b, p, {
    onProfile: (id) => {
      b.profile = id;
      const next = getProfile(id);
      if (b.font !== undefined && !next.fonts.allowed.includes(b.font)) delete b.font;
      if (b.treatment !== undefined && !next.treatments[b.piece]?.[b.template]?.some((t) => t.id === b.treatment)) delete b.treatment;
      slots.setBrief(b, next);
      uploads.render();
      refreshChrome();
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
  setFeature(b);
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
}

function syncPreviewView(items) {
  const ids = items.map((item) => item.id);
  if (ids.join('|') !== Array.from(previewView.options).slice(1).map((option) => option.value).join('|')) {
    const current = previewView.value;
    previewView.replaceChildren(new Option('Compare all', ''), ...ids.map((id) => new Option(treatmentTitle(id), id)));
    if (ids.includes(current)) previewView.value = current;
  }
  applyPreviewView();
}

async function renderNow() {
  const brief = state.brief;
  if (!brief) return;
  const p = getProfile(brief.profile);
  const size = sizeOf(brief);
  const assets = slots.assets();
  const { refusals, warnings } = checkBrief(slots.checkedBrief(brief), p, slots.infos());
  refusals.push(...slots.blockers());
  const metas = p.treatments[brief.piece][brief.template];
  const items = availableTreatments(brief, p, assets.logo ?? [], assets).map((t) => {
    const ground = metas.find((m) => m.id === t.id)?.ground ?? 'light';
    let note = t.note;
    if (isSpeakerFlyer(brief) && brief.speakers?.length) {
      if (t.id === 'date') note = 'Navy date-led speaker lineup with sky-blue day numeral, gold accent bar and ExCom gradient portraits.';
      else if (t.id === 'calendar') note = 'Pale grey speaker lineup led by an IEEE Blue calendar tile, white speaker cards and registration card.';
      else if (t.id === 'block') note = 'IEEE Blue top masthead over a pale grey speaker sheet with crisp white cards and details.';
      else if (t.id === 'navy') note = 'Navy ground lit by blue blooms with gold accents, ExCom gradient portrait cards and a dark logistics panel.';
      else if (t.id === 'light') note = 'Pale Section wash with white hairline speaker cards on ExCom gradients and a deep IEEE Blue details card.';
      else note = 'Pale grey ground with soft glows, white speaker cards and a deep IEEE Blue details feature card.';
    }
    const base = { id: t.id, note, ground, ok: t.ok, reason: t.reason };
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

  if (brief.treatment) items.sort((a, b) => Number(b.id === brief.treatment) - Number(a.id === brief.treatment));
  const drawing = previews.render(items);
  editor.rendered(items);
  syncPreviewView(items);
  for (const it of items) paintCard({ ...it, title: treatmentTitle(it.id), reasons: [], problems: [], downloadable: false, pending: true }, refusals.length);
  const results = await drawing;

  const treatments = items.map((it, i) => {
    const r = results[i];
    const reasons = [...(it.ok ? [] : [it.reason]), ...(r.error ? [r.error] : [])];
    return {
      id: it.id,
      title: treatmentTitle(it.id),
      note: it.note,
      ground: it.ground,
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
  editor.drawn();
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
}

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

/**
 * The treatment's document as drawn, with every image it uses inlined as a data: URL, so the
 * local renderer can open it on a page of its own and print a vector PDF of it (Playwright
 * page.pdf), with what the page script decided in the studio's frame (its zoom and each
 * fitted text's size), so the renderer can check the print page drew the same. The same
 * download rules apply.
 * @param {string} id
 * @returns {Promise<{html: string, width: number, height: number, layout: {zoom: string|null, fits: string[]}}>}
 */
async function printDocument(id) {
  await ready();
  const t = state.result.treatments.find((x) => x.id === id);
  if (!t?.downloadable) throw new Error(`printDocument: ${id} cannot be downloaded yet`);
  const frame = previews.frame(id);
  const doc = frame.contentDocument;
  const layout = {
    zoom: doc.body.dataset.zoom ?? null,
    fits: [...doc.querySelectorAll('[data-fit]')].map((el) => doc.defaultView.getComputedStyle(el).fontSize),
  };
  let html = frame.srcdoc;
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
  return { html, width: t.width, height: t.height, layout };
}

$('#previews').addEventListener('click', async (e) => {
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
  showBrandRules(rulesDialog, getProfile(state.brief?.profile ?? 'ieee-master'));
});

// ------------------------------------------------------------------ the link, and the hooks

function openFromHash() {
  const { brief, error } = briefFromFragment(location.hash);
  const starter = !error && starterBrief(new URLSearchParams(location.search).get('starter'));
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
  /**
   * Rejects when the file cannot be read; a photo the rules refuse is shown, not rejected.
   * @param {string} slot @param {File} file
   */
  async setImage(slot, file) {
    if (!state.brief) throw new Error('setImage: load a brief first');
    const entry = await uploads.setImage(slot, file);
    await ready();
    if (entry?.error) throw new Error(`setImage ${slot}: ${entry.name}: ${entry.error}`);
  },
  /** @returns {string[]} the template's treatment ids, default first */
  treatments: () => (state.brief ? profile().treatments[state.brief.piece][state.brief.template].map((t) => t.id) : []),
  download,
  // helpers
  cloneOf,
  ready,
  printDocument,
  brief: () => (state.brief ? structuredClone(state.brief) : null),
  state: () => structuredClone(state.result),
  imageInfo: (slot) => slots.imageInfo(slot),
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
