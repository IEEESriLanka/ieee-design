// The IEEE global meta-navigation and the site header with the Section lockup, as HTML
// strings, so the site layout (Task 16a) reuses them unchanged. The meta-navigation links are
// copied verbatim from the ieee-benefits DESIGN.md, "Mandatory Global Page Elements" (pinned
// commit in docs/sources.md). The theme toggle lives here too, since it sits in the header.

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

/**
 * The site header: the Section lockup (Original on light, White on dark) beside the site
 * name, then any actions for the page.
 * @param {{base?: string, home?: string, actions?: string}} [opts] base is the URL prefix of the
 *   engine files; home is where the lockup links; actions is extra HTML for the right side.
 */
export function siteHeader({ base = '/', home = '/studio/', actions = '' } = {}) {
  const src = (file) => `${base}${IDENTIFIERS}${encodeURIComponent(file)}`;
  return `<header class="site-header">
  <div class="site-header-inner">
    <a class="brand-group" href="${home}">
      <img class="brand-logo for-light" src="${src(LOCKUP.light)}" alt="IEEE Sri Lanka Section" width="200" height="30">
      <img class="brand-logo for-dark" src="${src(LOCKUP.dark)}" alt="IEEE Sri Lanka Section" width="200" height="30">
      <span class="brand-separator" aria-hidden="true"></span>
      <span class="brand-text">Design Kit</span>
    </a>
    <div class="site-actions">
      ${actions}
      <button type="button" class="icon-btn theme-toggle" data-theme-toggle>
        <span class="theme-icon for-light">${MOON}</span><span class="theme-icon for-dark">${SUN}</span>
        <span class="theme-label">Dark theme</span>
      </button>
    </div>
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
 * Applies a stored theme choice and wires every [data-theme-toggle] button. Without a stored
 * choice the page is light, whatever the system prefers (public/theme-init.js applies a stored
 * choice before the first paint; this repeats it for a page without that script). The button
 * names the theme it switches to, and the change crossfades where the browser has View
 * Transitions and the volunteer has not asked for reduced motion.
 * @param {Document} [doc]
 */
export function wireTheme(doc = document) {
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
      if (typeof doc.startViewTransition === 'function' && !still) doc.startViewTransition(apply);
      else apply();
    });
  }
  label();
}
