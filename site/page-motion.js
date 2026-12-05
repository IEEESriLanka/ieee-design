// The subpages' small motions (site/pages.css draws them): a spotlight that follows the pointer
// over cards, the "On this page" list that marks the section in view, and the gallery's slide
// tabs, whose pill follows the piece in view and whose lens follows the pointer. Everything
// here only writes classes, attributes and custom properties; nothing is hidden without it.

const SPOT = '.link-card, .gallery-tile, .brand-profile-card, .engine-card, .swatch-card';

/** The cursor spotlight (a glow on hover, after 21st.dev's spotlight cards): fine pointers, motion welcome. */
function spotlight(doc) {
  const view = doc.defaultView;
  if (!view.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
  doc.addEventListener('pointermove', (e) => {
    const card = e.target.closest?.(SPOT);
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`);
    card.style.setProperty('--my', `${(e.clientY - r.top).toFixed(0)}px`);
  }, { passive: true });
}

/** Calls `update` once a frame at most while the page scrolls or resizes. */
function onScroll(view, update) {
  let raf = 0;
  const tick = () => {
    raf = 0;
    update();
  };
  const ask = () => { if (!raf) raf = view.requestAnimationFrame(tick); };
  view.addEventListener('scroll', ask, { passive: true });
  view.addEventListener('resize', ask, { passive: true });
  update();
}

/** The index of the last target whose top has passed `line` pixels from the top of the window. */
function current(targets, line) {
  let at = 0;
  targets.forEach((t, i) => { if (t.getBoundingClientRect().top <= line) at = i; });
  return at;
}

/** "On this page": the section in view gets aria-current, and an indicator slides beside it. */
function tableOfContents(doc) {
  const toc = doc.querySelector('.toc');
  if (!toc) return;
  const view = doc.defaultView;
  const links = [...toc.querySelectorAll('a[href^="#"]')];
  const heads = links.map((a) => doc.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
  if (heads.length !== links.length) return;
  const list = toc.querySelector('ol');
  let last = -1;
  onScroll(view, () => {
    // At the very end of the page the last section is the one being read, however short it is.
    const end = view.innerHeight + view.scrollY >= doc.documentElement.scrollHeight - 4;
    const i = end ? heads.length - 1 : current(heads, Math.round(view.innerHeight * 0.3));
    if (i === last) return;
    last = i;
    links.forEach((a, j) => (j === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    const a = links[i];
    list.style.setProperty('--toc-y', `${a.offsetTop}px`);
    list.style.setProperty('--toc-h', `${a.offsetHeight}px`);
    toc.setAttribute('data-ready', '');
  });
}

/** The gallery's slide tabs: the pill follows the piece in view, the lens follows the pointer. */
function slideTabs(doc) {
  const nav = doc.querySelector('.jump');
  if (!nav || !nav.querySelector('.jump-pill')) return;
  const view = doc.defaultView;
  const links = [...nav.querySelectorAll('a[data-piece]')];
  const sections = links.map((a) => doc.getElementById(a.dataset.piece)).filter(Boolean);
  if (sections.length !== links.length) return;
  const place = (prefix, a) => {
    nav.style.setProperty(`--${prefix}-x`, `${a.offsetLeft}px`);
    nav.style.setProperty(`--${prefix}-w`, `${a.offsetWidth}px`);
  };
  let last = -1;
  const header = () => parseFloat(view.getComputedStyle(doc.documentElement).getPropertyValue('--header-height')) || 74;
  onScroll(view, () => {
    const i = current(sections, header() + 90);
    if (i === last) {
      place('pill', links[i]);
      return;
    }
    last = i;
    links.forEach((a, j) => (j === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    place('pill', links[i]);
    nav.setAttribute('data-ready', '');
    // On a phone the tabs scroll sideways: keep the current one in sight.
    const a = links[i];
    if (a.offsetLeft < nav.scrollLeft || a.offsetLeft + a.offsetWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollTo({ left: a.offsetLeft - 12, behavior: view.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  });
  nav.addEventListener('pointerover', (e) => {
    const a = e.target.closest?.('a');
    if (!a || e.pointerType === 'touch') return;
    place('lens', a);
    nav.setAttribute('data-lens', '');
  });
  nav.addEventListener('pointerleave', () => nav.removeAttribute('data-lens'));
}

export function wirePageMotion(doc = document) {
  spotlight(doc);
  tableOfContents(doc);
  slideTabs(doc);
}
