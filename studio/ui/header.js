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
 * What each section holds, for its menu panel and the phone sheet: groups of [label, href,
 * one line]. Written here because the studio builds its header in the browser with no access
 * to the site's pages; tests/menu.test.mjs checks it against the pages the build makes (every
 * guide in its group and order, every gallery piece, both brand profiles), so it cannot drift.
 */
export const SITE_MENU = {
  '/studio/': {
    lead: 'Make a design in your browser',
    groups: [
      ['Start from', [
        ['Event flyer', '/studio/?starter=flyer', 'A workshop, webinar or meetup'],
        ['Panel flyer', '/studio/?starter=panel', 'Up to six speakers'],
        ['Certificate', '/studio/?starter=certificate', 'Participation, appreciation or award'],
        ['Quick guide', '/studio/?starter=guide-sample', 'Multi-page vector PDF document'],
        ['Slide deck', '/studio/?starter=deck-sample', '16:9 editable PPTX and vector PDF'],
      ]],
      ['Or', [
        ['Try a sample panel', '/studio/?starter=panel-sample', 'Four speakers, ready to change'],
        ['Open the studio', '/studio/', 'Paste a brief or start blank'],
      ]],
    ],
  },
  '/guides/': {
    lead: 'Short steps for every job',
    groups: [
      ['Make a piece', [
        ['Flyer', '/guides/flyer/', 'Posts and stories'],
        ['A4 poster', '/guides/poster/', 'Print-ready PDF'],
        ['Certificate', '/guides/certificate/', 'A4 landscape PDF'],
        ['LinkedIn card', '/guides/linkedin-card/', '1200 x 627 PNG'],
        ['Slide cover', '/guides/slide-cover/', '16:9 title slide'],
        ['Document', '/guides/document/', 'Multi-page A4 and A5 PDFs'],
        ['Slide deck', '/guides/slide-deck/', '16:9 PPTX and vector PDF decks'],
        ['Website', '/guides/website/', 'Global bars, palettes and web checker'],
      ]],
      ['Get your images right', [
        ['Cut-out photo', '/guides/cut-out-photo/', 'A see-through PNG of a person'],
        ['Logos for dark grounds', '/guides/logos-for-dark-grounds/', 'Which file goes where'],
      ]],
      ['Use it with your AI assistant', [
        ['Claude.ai', '/guides/claude-ai/', 'Add the skill, ask in your words'],
        ['ChatGPT', '/guides/chatgpt/', 'Add the file to a project'],
        ['Claude Code', '/guides/claude-code/', 'Render on your own computer'],
      ]],
    ],
    all: ['All guides', '/guides/'],
  },
  '/gallery/': {
    lead: 'Every approved look, ready to open',
    groups: [
      ['Pieces', [
        ['Flyers', '/gallery/#flyer', '4:5 posts and 9:16 stories'],
        ['A4 posters', '/gallery/#poster', 'To print and pin up'],
        ['Certificates', '/gallery/#certificate', 'Participation to award'],
        ['LinkedIn cards', '/gallery/#linkedin', 'Feed cards that read at half size'],
        ['Slide covers', '/gallery/#slide', 'The front of a deck'],
        ['Documents', '/gallery/#document', 'Letters, guides, reports, programmes and proposals'],
        ['Slide decks', '/gallery/#deck', '13 layouts, editable PPTX and 16:9 PDF'],
      ]],
    ],
    all: ['The whole gallery', '/gallery/'],
  },
  '/brand/': {
    lead: 'Two brands, every rule on show',
    groups: [
      ['Brand rules', [
        ['IEEE master brand', '/brand/ieee-master/', 'For any IEEE unit, with its own logo'],
        ['IEEE Sri Lanka Section', '/brand/ieee-sri-lanka-section/', 'The Section and its own projects'],
      ]],
      ['The official sources', [
        ['Section brand guidelines', 'https://www.ieee.lk/brand-guidelines', 'On ieee.lk'],
        ['IEEE Brand Experience', 'https://brand-experience.ieee.org/', 'IEEE marks and rules'],
      ]],
    ],
  },
  '/get-the-kit/': {
    lead: 'Let your AI assistant write the brief',
    groups: [
      ['Set it up', [
        ['Claude.ai', '/guides/claude-ai/', 'The skill ZIP'],
        ['ChatGPT', '/guides/chatgpt/', 'The Markdown file'],
        ['Claude Code', '/guides/claude-code/', 'The skill and local renderer'],
      ]],
      ['Download', [
        ['Graphics skill ZIP', '/kit/ieee-graphics.zip', 'Flyers, posters, certificates and cards'],
        ['Documents skill ZIP', '/kit/ieee-documents.zip', 'Letters, guides, reports, programmes and proposals'],
        ['Slides skill ZIP', '/kit/ieee-slides.zip', '16:9 editable PowerPoint and vector PDF decks'],
        ['Web skill ZIP', '/kit/ieee-web.zip', 'Global bars, palettes and web compliance checker'],
        ['Graphics Markdown', '/kit/ieee-graphics.md', 'For any assistant'],
        ['Documents Markdown', '/kit/ieee-documents.md', 'For any assistant'],
        ['Slides Markdown', '/kit/ieee-slides.md', 'For any assistant'],
        ['Web Markdown', '/kit/ieee-web.md', 'For any assistant'],
      ]],
    ],
    all: ['Get the kit', '/get-the-kit/'],
  },
};

const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7,10l5,5l5,-5"/></svg>';
const external = (href) => /^https?:/.test(href);
const linkAttrs = (href) => (external(href) ? ' target="_blank" rel="noopener noreferrer"' : '');
const idOf = (section) => section.replace(/\//g, '') || 'home';

/** One section's panel: its groups as columns, each page with its one line. */
function menuPanel(section, label) {
  const m = SITE_MENU[section];
  if (!m) return '';
  const cols = m.groups.map(([title, links]) => `<div class="mega-col"><p class="mega-title">${title}</p><ul>${links.map(([text, href, line]) => `<li><a href="${href}"${linkAttrs(href)}><span class="mega-link">${text}${external(href) ? EXT_ICON : ''}</span><span class="mega-line">${line}</span></a></li>`).join('')}</ul></div>`).join('');
  const all = m.all ? `<a class="mega-all" href="${m.all[1]}">${m.all[0]}<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5,12h14M13,6l6,6l-6,6"/></svg></a>` : '';
  return `<div class="mega-panel" id="menu-${idOf(section)}" data-for="${section}" role="group" aria-label="${label}" hidden><div class="mega-head"><p class="mega-lead">${m.lead}</p>${all}</div><div class="mega-cols">${cols}</div></div>`;
}

/**
 * The site menu for a page at `route`. Wide screens: the five sections as quiet links, the
 * current one on an IEEE Blue pill, a lens gliding under the pointer, and under each section a
 * glass panel of its pages (opened by a short hover, by its chevron button, or from the keyboard;
 * wireMegaMenu below). Narrow screens: a <details> that drops a sheet with the five sections,
 * then every page grouped by section, then the studio and ieee.lk.
 * @param {string} route
 * @param {{omit?: string[]}} [opts] sections (by path prefix) to leave out
 */
export function siteNav(route, { omit = [] } = {}) {
  const items = SITE_NAV.filter(([, , section]) => !omit.includes(section));
  const current = (section) => route.startsWith(section);
  const inline = items.map(([text, href, section]) => {
    const link = current(section)
      ? `<a href="${href}" data-section="${section}" aria-current="page"><span class="nav-active" aria-hidden="true"></span><span class="nav-text">${text}</span></a>`
      : `<a href="${href}" data-section="${section}"><span class="nav-text">${text}</span></a>`;
    const button = SITE_MENU[section] ? `<button type="button" class="nav-disclose" aria-expanded="false" aria-controls="menu-${idOf(section)}"><span class="nav-sr">${text} pages</span>${CHEVRON}</button>` : '';
    return `<li class="nav-item" data-menu="${section}">${link}${button}</li>`;
  }).join('');
  const panels = items.map(([text, , section]) => menuPanel(section, `${text} pages`)).join('');
  const sheet = items.map(([text, href, section], i) => `<a href="${href}" style="--i: ${i}"${current(section) ? ' aria-current="page"' : ''}>${text}</a>`).join('');
  const pages = items.filter(([, , section]) => SITE_MENU[section]).map(([text, , section]) => `<section class="sheet-group${current(section) ? ' is-current' : ''}"><p class="sheet-title">${text}</p><ul>${SITE_MENU[section].groups.flatMap(([, links]) => links).map(([label, href]) => `<li><a href="${href}"${linkAttrs(href)}>${label}</a></li>`).join('')}</ul></section>`).join('');
  return `<nav class="site-nav" aria-label="Site"><ul class="nav-list"><li class="nav-lens" aria-hidden="true"></li>${inline}</ul><div class="mega" data-mega>${panels}</div></nav>
      <details class="site-menu"><summary>${MENU_ICON}<span class="menu-label">Menu</span></summary><div class="menu-sheet"><nav aria-label="Site">${sheet}</nav><nav class="sheet-pages" aria-label="All pages" style="--i: ${items.length}">${pages}</nav><div class="menu-extras" style="--i: ${items.length + 1}"><a class="btn btn-primary" href="/studio/">Launch Studio</a><a class="menu-ext" href="https://www.ieee.lk" target="_blank" rel="noopener noreferrer">ieee.lk${EXT_ICON}</a></div></div></details>`;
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
  wireMegaMenu(doc);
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
 * The lens in the inline menu: a soft pill under the section the pointer or keyboard is on. From
 * rest it appears in place (data-lens-snap turns off its glide for one frame), then glides from
 * section to section, and fades where it is when the pointer leaves.
 * @param {Document} doc
 */
function wireNavLens(doc) {
  for (const nav of doc.querySelectorAll('.site-nav')) {
    const list = nav.querySelector('.nav-list');
    if (!list || !list.querySelector('.nav-lens')) continue;
    const to = (link) => {
      const n = list.getBoundingClientRect();
      const r = link.getBoundingClientRect();
      if (!nav.hasAttribute('data-lens')) {
        nav.setAttribute('data-lens-snap', '');
        requestAnimationFrame(() => requestAnimationFrame(() => nav.removeAttribute('data-lens-snap')));
      }
      list.style.setProperty('--lens-x', `${r.left - n.left}px`);
      list.style.setProperty('--lens-w', `${r.width}px`);
      nav.setAttribute('data-lens', '');
    };
    const rest = () => nav.removeAttribute('data-lens');
    list.addEventListener('pointerover', (e) => {
      const link = e.target.closest?.('.nav-item > a');
      if (link && e.pointerType !== 'touch') to(link);
    });
    list.addEventListener('pointerleave', rest);
    list.addEventListener('focusin', (e) => {
      const link = e.target.closest?.('.nav-item > a');
      if (link && link.matches(':focus-visible')) to(link);
    });
    list.addEventListener('focusout', (e) => {
      if (!list.contains(e.relatedTarget)) rest();
    });
  }
}

/**
 * The section panels (an Apple-style menu): a short hover on a section opens its panel, and
 * moving to another section swaps the panel in place while the glass resizes to fit; leaving
 * both closes it after a grace period, so a diagonal move to the panel never loses it. The
 * chevron beside each section opens it from the keyboard or a tap; ArrowDown opens it and goes
 * to its first page, the arrow keys move through the pages, Escape closes and returns focus.
 * @param {Document} doc
 */
function wireMegaMenu(doc) {
  const view = doc.defaultView;
  for (const nav of doc.querySelectorAll('.site-nav')) {
    const mega = nav.querySelector('[data-mega]');
    if (!mega) continue;
    const items = [...nav.querySelectorAll('.nav-item[data-menu]')];
    const panelOf = (section) => mega.querySelector(`.mega-panel[data-for="${section}"]`);
    const buttonOf = (section) => nav.querySelector(`.nav-item[data-menu="${section}"] .nav-disclose`);
    let open = null;
    let openTimer = 0;
    let closeTimer = 0;
    let hideTimer = 0;
    const fine = view.matchMedia('(hover: hover) and (pointer: fine)');

    const show = (section) => {
      const panel = panelOf(section);
      if (!panel) return;
      view.clearTimeout(hideTimer);
      for (const p of mega.querySelectorAll('.mega-panel')) p.hidden = p !== panel;
      for (const item of items) buttonOf(item.dataset.menu)?.setAttribute('aria-expanded', String(item.dataset.menu === section));
      mega.style.setProperty('--mega-h', `${panel.offsetHeight}px`);
      mega.setAttribute('data-open', section);
      open = section;
    };
    const hide = () => {
      if (!open) return;
      const was = panelOf(open);
      for (const item of items) buttonOf(item.dataset.menu)?.setAttribute('aria-expanded', 'false');
      mega.removeAttribute('data-open');
      open = null;
      // The panel fades with the glass, then leaves the page (and the tab order).
      hideTimer = view.setTimeout(() => { if (!open && was) was.hidden = true; }, 220);
    };
    const cancel = () => {
      view.clearTimeout(openTimer);
      view.clearTimeout(closeTimer);
    };
    const later = () => {
      cancel();
      closeTimer = view.setTimeout(hide, 240);
    };

    for (const item of items) {
      const section = item.dataset.menu;
      item.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch' || !fine.matches || !panelOf(section)) return;
        cancel();
        // Already open: swap at once. Closed: a short hover, so passing over the menu opens nothing.
        if (open) show(section);
        else openTimer = view.setTimeout(() => show(section), 120);
      });
      item.addEventListener('pointerleave', later);
      buttonOf(section)?.addEventListener('click', () => {
        cancel();
        if (open === section) hide();
        else show(section);
      });
    }
    mega.addEventListener('pointerenter', cancel);
    mega.addEventListener('pointerleave', later);

    const pagesOf = (section) => [...(panelOf(section)?.querySelectorAll('a') ?? [])];
    nav.addEventListener('keydown', (e) => {
      const item = e.target.closest?.('.nav-item');
      const inPanel = e.target.closest?.('.mega-panel');
      if (e.key === 'Escape' && open) {
        const section = open;
        hide();
        (buttonOf(section) ?? nav.querySelector(`.nav-item[data-menu="${section}"] > a`))?.focus();
        e.preventDefault();
        return;
      }
      if (item && e.key === 'ArrowDown' && panelOf(item.dataset.menu)) {
        e.preventDefault();
        show(item.dataset.menu);
        pagesOf(item.dataset.menu)[0]?.focus();
        return;
      }
      if (inPanel && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End')) {
        e.preventDefault();
        const links = pagesOf(inPanel.dataset.for);
        const at = links.indexOf(doc.activeElement);
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? links.length - 1 : at + (e.key === 'ArrowDown' ? 1 : -1);
        if (next < 0) buttonOf(inPanel.dataset.for)?.focus();
        else links[Math.min(next, links.length - 1)]?.focus();
      }
    });
    // Focus leaving the whole menu closes it; a press anywhere else does too.
    nav.addEventListener('focusout', (e) => {
      if (open && !nav.contains(e.relatedTarget)) hide();
    });
    doc.addEventListener('pointerdown', (e) => {
      if (open && !nav.contains(e.target)) hide();
    });
    // Following a link closes the panel, and a page restored from the history has none open.
    mega.addEventListener('click', (e) => { if (e.target.closest('a')) hide(); });
    view.addEventListener('pageshow', () => { cancel(); hide(); });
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
