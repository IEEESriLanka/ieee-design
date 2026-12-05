// The one script of every content page (no inline scripts: Task 17 sets a strict CSP). It
// forwards a brief link that lands on the home page to the studio (ruling R1, so the spec's
// https://design.ieee.lk/#brief=... links keep working), wires the shared header (theme
// toggle, menu, nav lens), the compliance footer, accessible Invoker Command copy buttons on
// brand swatches, and lets the sections below the fold rise in as they scroll into view. The
// home page's two showpieces (the warp carousel and the glass folders) load as their own
// chunks, only on the page that has them.

import { wireTheme } from '../studio/ui/header.js';
import { wireFooter } from '../studio/ui/footer.js';
import { wirePageMotion } from './page-motion.js';
import './site.css';
// After site.css, so the home page's own rules win where they meet the shared ones.
import './hero.css';
import './glass-folder.css';
// The subpages' look (page heads, bento guides, guide rail, gallery tabs, spotlight).
import './pages.css';

const hasBrief = location.hash.replace(/^#/, '').split('&').some((p) => p.startsWith('brief='));
if ((location.pathname === '/' || location.pathname === '/index.html') && hasBrief) {
  location.replace(`/studio/${location.hash}`);
} else {
  wireTheme();
  wireFooter();
  wireCopyButtons();
  revealOnScroll();
  wirePageMotion();
  const warp = document.querySelector('[data-warp]');
  if (warp) import('./warp-carousel.js').then(({ mountWarpCarousel }) => mountWarpCarousel(warp)).catch(() => {});
  if (document.querySelector('[data-glass-folder]')) import('./glass-folder.js').then(({ mountGlassFolders }) => mountGlassFolders()).catch(() => {});
}

/**
 * Wires declarative copy buttons (`command="--copy" commandfor="..."`) using Invoker Commands
 * with a progressive click fallback where CommandEvent is not yet shipped.
 */
function wireCopyButtons() {
  const timers = new WeakMap();
  function report(button, ok) {
    const tip = button.nextElementSibling;
    clearTimeout(timers.get(button));
    const wasActive = button.hasAttribute('data-copied') || button.hasAttribute('data-failed');
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    const base = ok ? 'Copied' : 'Copy failed';
    // Alternate trailing non-breaking space on repeat clicks so screen readers re-announce.
    const message = wasActive && tip?.textContent === base ? `${base}\u00A0` : base;
    if (tip) tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    requestAnimationFrame(() => { if (tip) tip.textContent = message; });
    timers.set(button, setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      if (tip) tip.textContent = '';
    }, 2000));
  }

  async function copy(button, target) {
    if (!button || !target) return;
    const text = target.matches('input, textarea') ? target.value : target.innerText.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      report(button, true);
    } catch {
      report(button, false);
    }
  }

  // `command` events do not bubble: listen in the capture phase on document.
  document.addEventListener('command', (event) => {
    if (event.command === '--copy') copy(event.source, event.target);
  }, true);

  // Fallback for browsers without Invoker Commands.
  if (!('CommandEvent' in window)) {
    document.addEventListener('click', (event) => {
      const btn = event.target?.closest?.('button[command="--copy"][commandfor]');
      if (!btn) return;
      const target = document.getElementById(btn.getAttribute('commandfor'));
      if (target) copy(btn, target);
    });
  }
}

/**
 * Gives every block below the fold the reveal class and, as each scrolls into view, is-in:
 * site.css fades and lifts it in, the blocks that arrive together a beat apart. Blocks already
 * on screen are left alone, so nothing a reader can already see moves, and nothing is hidden
 * without script (the js class), with reduced motion, or without IntersectionObserver.
 */
function revealOnScroll() {
  // The blocks that rise in: each card of a grid, and the sections and prose blocks around them.
  const REVEAL = [
    '.card-grid > *', '.ways > *', '.pieces > *', '.gallery-grid > *', '.swatch-row > *',
    '.workflow-steps > *', '.showcase-grid > *', '.engine-grid > *', '.brand-profile-cards > *',
    '.swatch-grid > *', '.id-grid > *', '.unit-logo-grid > *', '.bv-two-col > *', '.dodont-grid > *',
    '.excom-showcase', '.blueprint-card', '.assistant-band',
    '.section-head', '.bv-head', '.feature-card', '.compare', '.jump', '.page > h2',
    '.gallery-piece > header', '.gallery-profile > h3', '.aside-card', '.prose > *',
  ].join(', ');
  const STAGGER_MS = 70;
  const STAGGER_MAX = 6;
  const root = document.documentElement;
  if (!root.classList.contains('js') || !('IntersectionObserver' in window)) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const all = [...document.querySelectorAll(REVEAL)];
  const set = new Set(all);
  // A block inside another block rises with it, never twice.
  const blocks = all.filter((el) => {
    for (let n = el.parentElement; n; n = n.parentElement) if (set.has(n)) return false;
    return el.getBoundingClientRect().top > window.innerHeight;
  });
  const settle = (el) => {
    el.classList.remove('reveal', 'is-in');
    el.style.removeProperty('--reveal-delay');
  };
  const io = new IntersectionObserver((entries) => {
    let n = 0;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      io.unobserve(el);
      el.style.setProperty('--reveal-delay', `${Math.min(n++, STAGGER_MAX) * STAGGER_MS}ms`);
      el.classList.add('is-in');
      // Back to the block's own transitions (a card's hover lift) once it has risen.
      el.addEventListener('transitionend', (t) => {
        if (t.target === el && t.propertyName === 'transform') settle(el);
      });
      setTimeout(() => settle(el), 1500);
    }
  }, { rootMargin: '0px 0px -6% 0px' });
  for (const el of blocks) {
    el.classList.add('reveal');
    io.observe(el);
  }
}
