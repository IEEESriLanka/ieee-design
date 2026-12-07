// IEEE Design Kit: Reference Global Chrome Behavior (vanilla ES module, zero dependencies)
// - Keeps the IEEE compliance footer copyright year current
// - Hides dangling "|" dividers when footer links wrap on narrow viewports
// - Wires [data-theme-toggle], [data-palette-select] and [data-scroll-top] controls

const THEME_KEY = 'ieee-web-theme';

export function wireIeeeChrome(doc = document) {
  const root = doc.documentElement;
  const view = doc.defaultView;

  // 1. Live copyright year
  const year = String(new view.Date().getFullYear());
  for (const el of doc.querySelectorAll('.ieee-footer .copyright-year')) {
    el.textContent = year;
  }

  // 2. Dangling divider hiding on wrap
  for (const nav of doc.querySelectorAll('.ieee-footer .footer-links')) {
    const mark = () => {
      const items = [...nav.querySelectorAll('.footer-item')];
      items.forEach((it) => it.classList.remove('line-end'));
      items.forEach((it, i) => {
        const next = items[i + 1];
        if (next && next.offsetTop > it.offsetTop + it.offsetHeight / 2) {
          it.classList.add('line-end');
        }
      });
    };
    if ('ResizeObserver' in view) new view.ResizeObserver(mark).observe(nav);
    mark();
  }

  // 3. Light / dark theme toggle (defaults to light unless user stored a choice)
  let stored = null;
  try {
    const v = view.localStorage.getItem(THEME_KEY);
    if (v === 'light' || v === 'dark') stored = v;
  } catch {
    stored = null;
  }
  if (stored) root.dataset.theme = stored;

  const syncButtons = () => {
    const dark = root.dataset.theme === 'dark';
    for (const btn of doc.querySelectorAll('[data-theme-toggle]')) {
      btn.setAttribute('aria-pressed', String(dark));
      btn.textContent = dark ? 'Light theme' : 'Dark theme';
    }
  };
  for (const btn of doc.querySelectorAll('[data-theme-toggle]')) {
    btn.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { view.localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
      syncButtons();
    });
  }
  syncButtons();

  // 4. Optional Chapter/AG palette switcher
  for (const sel of doc.querySelectorAll('[data-palette-select]')) {
    sel.addEventListener('change', () => {
      const val = sel.value;
      if (val === 'section') {
        root.dataset.profile = 'ieee-sri-lanka-section';
        delete root.dataset.palette;
      } else {
        delete root.dataset.profile;
        root.dataset.palette = val;
      }
    });
  }

  // 5. Reduced-motion safe Back to top button
  for (const btn of doc.querySelectorAll('[data-scroll-top]')) {
    btn.addEventListener('click', () => {
      const reduced = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
      view.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
  }
}

if (typeof document !== 'undefined' && document.readyState !== 'loading') {
  wireIeeeChrome(document);
} else if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => wireIeeeChrome(document));
}
