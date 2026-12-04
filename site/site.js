// The one script of every content page (no inline scripts: Task 17 sets a strict CSP). It
// forwards a brief link that lands on the home page to the studio (ruling R1, so the spec's
// https://design.ieee.lk/#brief=... links keep working), and wires the shared header's theme
// toggle and the compliance footer, and lets the sections below the fold rise in as they
// scroll into view.

import { wireTheme } from '../studio/ui/header.js';
import { wireFooter } from '../studio/ui/footer.js';
import './site.css';

const hasBrief = location.hash.replace(/^#/, '').split('&').some((p) => p.startsWith('brief='));
if ((location.pathname === '/' || location.pathname === '/index.html') && hasBrief) {
  location.replace(`/studio/${location.hash}`);
} else {
  wireTheme();
  wireFooter();
  revealOnScroll();
  // The narrow screen menu (a <details>) closes on Escape and on a click outside it.
  const menu = document.querySelector('.site-menu');
  if (menu) {
    document.addEventListener('click', (e) => {
      if (menu.open && !menu.contains(e.target)) menu.open = false;
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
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
    '.section-head', '.feature-card', '.compare', '.jump', '.page > h2',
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
