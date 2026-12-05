// The IEEE global meta-navigation and the state-aware sticky site header with the Section
// lockup, as HTML strings, so the site layout and the studio reuse them unchanged. The
// meta-navigation links are copied verbatim from the ieee-benefits DESIGN.md, "Mandatory
// Global Page Elements" (pinned commit in docs/sources.md). The theme toggle and sticky
// header scroll wiring live here too.

const IDENTIFIERS = 'engine/profiles/ieee-sri-lanka-section/identifiers/';
const LOCKUP = {
  light: 'IEEE SL Logo - Horizontal - Original.svg',
  dark: 'IEEE SL Logo - Horizontal - White.svg',
};
const THEME_KEY = 'ieee-design-theme';

/** The black IEEE utility bar every IEEE web property carries at the very top. */
export function metaNav() {
  return `<nav class="ieee-meta-nav" aria-label="IEEE sites">
  <div class="meta-nav-left">
    <a href="https://www.ieee.org/index.html">IEEE.org</a>
    <span class="divider mobile-hidden" aria-hidden="true">|</span>
    <a href="https://www.ieeexplore.ieee.org/Xplore/guesthome.jsp" class="mobile-hidden">IEEE <em>Xplore</em><sup>&reg;</sup></a>
    <span class="divider mobile-hidden" aria-hidden="true">|</span>
    <a href="https://standards.ieee.org/" class="mobile-hidden">IEEE Standards</a>
    <span class="divider mobile-hidden" aria-hidden="true">|</span>
    <a href="https://spectrum.ieee.org/" class="mobile-hidden">IEEE Spectrum</a>
    <span class="divider" aria-hidden="true">|</span>
    <a href="https://www.ieee.org/sitemap.html">More Sites</a>
  </div>
  <div class="meta-nav-right">
    <a href="https://www.ieee.org/membership/join/index.html?WT.mc_id=hc_join">Join IEEE</a>
    <span class="divider" aria-hidden="true">|</span>
    <a href="https://www.ieee.org/give">Donate</a>
  </div>
</nav>`;
}

const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6z"/></svg>';
const EXT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 17L17 7M9 7h8v8"/></svg>';
/** Two bars that cross into a close mark when the menu opens (chrome.css turns them). */
const MENU_ICON = '<svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="bar-a" d="M4.5 9h15"/><path class="bar-b" d="M4.5 15h15"/></svg>';

/** The site's sections, in reading order: [label, href, the path prefix that marks it current]. */
export const SITE_NAV = [
  ['Studio', '/studio/', '/studio/'],
  ['Guides', '/guides/', '/guides/'],
  ['Gallery', '/gallery/', '/gallery/'],
  ['Brand rules', '/brand/ieee-master/', '/brand/'],
  ['Get the kit', '/get-the-kit/', '/get-the-kit/'],
];

/**
 * The site menu for a page at `route`: an inline track on wide screens, where the current
 * section carries the active pill (a named view transition, so it slides to the new section
 * when a link is followed) and a lens glides under the pointer; and on narrow screens a
 * disclosure that drops a sheet from the header, with the studio and ieee.lk under the links.
 * @param {string} route
 * @param {{omit?: string[]}} [opts] sections (by path prefix) to leave out
 */
export function siteNav(route, { omit = [] } = {}) {
  const items = SITE_NAV.filter(([, , section]) => !omit.includes(section));
  const current = (section) => route.startsWith(section);
  const inline = items.map(([text, href, section]) => (current(section)
    ? `<a href="${href}" aria-current="page"><span class="nav-active" aria-hidden="true"></span><span class="nav-text">${text}</span></a>`
    : `<a href="${href}"><span class="nav-text">${text}</span></a>`)).join('');
  const sheet = items.map(([text, href, section], i) => `<a href="${href}" style="--i: ${i}"${current(section) ? ' aria-current="page"' : ''}>${text}</a>`).join('');
  return `<nav class="site-nav" aria-label="Site"><span class="nav-lens" aria-hidden="true"></span>${inline}</nav>
      <details class="site-menu"><summary>${MENU_ICON}<span class="menu-label">Menu</span></summary><div class="menu-sheet"><nav aria-label="Site">${sheet}</nav><div class="menu-extras" style="--i: ${items.length}"><a class="btn btn-primary" href="/studio/">Launch Studio</a><a class="menu-ext" href="https://www.ieee.lk" target="_blank" rel="noopener noreferrer">ieee.lk${EXT_ICON}</a></div></div></details>`;
}

/**
 * The state-aware sticky site header: the Section lockup (Original on light, White on dark)
 * beside the Design Kit mark, the navigation, page actions, the theme toggle and the
 * compositor scroll-progress indicator. At the top of a page it sits flush on the ground; once
 * the page scrolls under it, it lifts into a floating glass capsule.
 * @param {{base?: string, home?: string, actions?: string, cta?: string}} [opts]
 */
export function siteHeader({ base = '/', home = '/studio/', actions = '', cta = '' } = {}) {
  const src = (file) => `${base}${IDENTIFIERS}${encodeURIComponent(file)}`;
  return `<div class="header-sentinel" aria-hidden="true"></div>
<header class="site-header">
  <div class="site-header-backdrop" aria-hidden="true"></div>
  <div class="site-header-bar">
    <div class="site-header-inner">
      <a class="brand-group" href="${home}">
        <img class="brand-logo for-light" src="${src(LOCKUP.light)}" alt="IEEE Sri Lanka Section" width="200" height="30">
        <img class="brand-logo for-dark" src="${src(LOCKUP.dark)}" alt="IEEE Sri Lanka Section" width="200" height="30">
        <span class="brand-separator" aria-hidden="true"></span>
        <span class="brand-text">Design Kit</span>
      </a>
      <div class="site-actions">
        <div class="nav-cluster">
          ${actions}
        </div>
        <a class="header-ieee-link" href="https://www.ieee.lk" target="_blank" rel="noopener noreferrer"><span>ieee.lk</span>${EXT_ICON}</a>
        ${cta}
        <button type="button" class="icon-btn theme-toggle" data-theme-toggle>
          <span class="theme-icon for-light">${MOON}</span><span class="theme-icon for-dark">${SUN}</span>
          <span class="theme-label">Dark theme</span>
        </button>
      </div>
    </div>
    <div class="scroll-progress-track" aria-hidden="true"><div class="scroll-progress"></div></div>
  </div>
</header>`;
}

function readStored() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function store(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private windows and blocked storage: the choice lasts for this page only.
  }
}

/**
 * Progressive enhancement for sticky header state and scroll-progress indicator:
 * - Uses native CSS `@container site-header scroll-state(stuck: top)` where supported,
 *   and falls back to an IntersectionObserver on `.header-sentinel` otherwise.
 * - Uses native CSS `animation-timeline: scroll()` for `.scroll-progress` where supported,
 *   and falls back to a passive scroll listener otherwise (skipped under reduced motion).
 * @param {Document} [doc]
 */
export function wireHeader(doc = document) {
  const view = doc.defaultView;
  const header = doc.querySelector('.site-header');
  const sentinel = doc.querySelector('.header-sentinel');
  if (header && sentinel && 'IntersectionObserver' in view) {
    const supportsScrollState = typeof view.CSS?.supports === 'function'
      && view.CSS.supports('container-type', 'scroll-state');
    if (!supportsScrollState) {
      const io = new view.IntersectionObserver(([entry]) => {
        header.classList.toggle('is-stuck', !entry.isIntersecting);
      }, { threshold: 0 });
      io.observe(sentinel);
    }
  }

  wireNavLens(doc);
  wireMenu(doc);

  const bar = doc.querySelector('.scroll-progress');
  const reduced = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const supportsScrollTimeline = typeof view.CSS?.supports === 'function'
    && view.CSS.supports('animation-timeline', 'scroll()');
  if (bar && !reduced && !supportsScrollTimeline) {
    const update = () => {
      const scrollable = doc.documentElement.scrollHeight - view.innerHeight;
      const p = scrollable > 0 ? Math.min(1, Math.max(0, view.scrollY / scrollable)) : 0;
      bar.style.transform = `scaleX(${p})`;
    };
    view.addEventListener('scroll', update, { passive: true });
    view.addEventListener('resize', update, { passive: true });
    update();
  }
}

/**
 * The lens in the inline menu: a soft pill that glides under the pointer from link to link
 * (and under the keyboard focus), and fades back out when the pointer leaves the track. Its
 * place is written as custom properties; chrome.css moves it on a spring curve.
 * @param {Document} doc
 */
function wireNavLens(doc) {
  for (const nav of doc.querySelectorAll('.site-nav')) {
    const lens = nav.querySelector('.nav-lens');
    if (!lens) continue;
    const to = (link) => {
      const n = nav.getBoundingClientRect();
      const r = link.getBoundingClientRect();
      // From rest the lens appears in place (it only fades and grows), then glides between links.
      if (!nav.hasAttribute('data-lens')) {
        lens.style.transitionProperty = 'opacity, scale';
        requestAnimationFrame(() => requestAnimationFrame(() => lens.style.removeProperty('transition-property')));
      }
      nav.style.setProperty('--lens-x', `${r.left - n.left}px`);
      nav.style.setProperty('--lens-w', `${r.width}px`);
      nav.setAttribute('data-lens', '');
    };
    const rest = () => nav.removeAttribute('data-lens');
    nav.addEventListener('pointerover', (e) => {
      const link = e.target.closest?.('a');
      if (link && nav.contains(link) && e.pointerType !== 'touch') to(link);
    });
    nav.addEventListener('pointerleave', rest);
    nav.addEventListener('focusin', (e) => {
      if (e.target.matches?.(':focus-visible')) to(e.target);
    });
    nav.addEventListener('focusout', (e) => {
      if (!nav.contains(e.relatedTarget)) rest();
    });
  }
}

/**
 * The narrow screen menu (a <details>, so it works without script): closes on Escape, on a
 * press outside it and when one of its links is followed.
 * @param {Document} doc
 */
function wireMenu(doc) {
  const menu = doc.querySelector('.site-menu');
  if (!menu) return;
  doc.addEventListener('click', (e) => {
    if (menu.open && !menu.contains(e.target)) menu.open = false;
  });
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  // Coming back to a page from the history must not find the sheet still open.
  doc.defaultView.addEventListener('pageshow', () => { menu.open = false; });
  doc.documentElement.toggleAttribute('data-menu-open', false);
  menu.addEventListener('toggle', () => doc.documentElement.toggleAttribute('data-menu-open', menu.open));
}

/**
 * Applies a stored theme choice and wires every [data-theme-toggle] button and sticky header
 * behavior. Without a stored choice the page is light, whatever the system prefers. Where
 * view transitions run, the new theme spreads out from the button in a growing circle.
 * @param {Document} [doc]
 */
export function wireTheme(doc = document) {
  wireHeader(doc);
  const root = doc.documentElement;
  const view = doc.defaultView;
  const stored = readStored();
  if (stored) root.dataset.theme = stored;
  // The theme chosen last, kept here: a crossfade applies it a frame later, and a second
  // click inside that frame must switch back, not choose the same theme again.
  let chosen = root.dataset.theme === 'dark' ? 'dark' : 'light';
  const label = () => {
    const next = chosen === 'dark' ? 'Light theme' : 'Dark theme';
    for (const b of doc.querySelectorAll('[data-theme-toggle]')) {
      b.querySelector('.theme-label').textContent = next;
      b.setAttribute('title', next);
    }
  };
  const apply = () => {
    root.dataset.theme = chosen;
  };
  for (const b of doc.querySelectorAll('[data-theme-toggle]')) {
    b.addEventListener('click', () => {
      chosen = chosen === 'dark' ? 'light' : 'dark';
      store(chosen);
      label();
      const still = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (typeof doc.startViewTransition === 'function' && !still) {
        // The circle grows from the button's centre to the farthest corner of the window.
        const r = b.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        const reach = Math.hypot(Math.max(x, view.innerWidth - x), Math.max(y, view.innerHeight - y));
        root.style.setProperty('--theme-x', `${x}px`);
        root.style.setProperty('--theme-y', `${y}px`);
        root.style.setProperty('--theme-r', `${Math.ceil(reach)}px`);
        root.classList.add('theme-switching');
        const vt = doc.startViewTransition(apply);
        const done = () => root.classList.remove('theme-switching');
        vt?.ready?.catch(() => {});
        if (vt?.finished) vt.finished.then(done, done);
        else done();
      } else {
        apply();
      }
    });
  }
  label();
}
