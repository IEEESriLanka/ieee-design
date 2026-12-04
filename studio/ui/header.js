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
const CYAN_TICK = '<svg class="nav-cyan-tick" width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" focusable="false"><path d="M1 1 L13 13" stroke="#00B5E2" stroke-width="1.6" stroke-linecap="square"/></svg>';
const EXT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 5h5v5M19 5l-9 9M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg>';

/**
 * The state-aware sticky site header: the Section lockup (Original on light, White on dark)
 * beside the Design Kit mark, the navigation cluster with ieee.lk's signature cyan angled
 * accent line, page actions, theme toggle and compositor scroll-progress indicator.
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
          <span class="nav-cyan-accent" aria-hidden="true">${CYAN_TICK}<span class="nav-cyan-line"></span></span>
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
 * Applies a stored theme choice and wires every [data-theme-toggle] button and sticky header
 * behavior. Without a stored choice the page is light, whatever the system prefers.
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
        const vt = doc.startViewTransition(apply);
        vt?.ready?.catch(() => {});
        vt?.finished?.catch(() => {});
      } else {
        apply();
      }
    });
  }
  label();
}
