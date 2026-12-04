// The IEEE Sri Lanka Section footer and global IEEE compliance bar, shared by the site
// layout and the studio. The three-column Section band mirrors ieee.lk (official identifier,
// mission, social channels, Design Kit navigation, Section address and contact, plus a smooth
// Back to top button). Below it sits the verbatim IEEE compliance bar from the ieee-benefits
// DESIGN.md, "Mandatory Global Page Elements" (pinned commit in docs/sources.md), with live
// current year rendering and dangling-divider hiding on wrap.

import { esc } from './html.js';

const IDENTIFIERS = 'engine/profiles/ieee-sri-lanka-section/identifiers/';
const LOCKUP = {
  light: 'IEEE SL Logo - Horizontal - Original.svg',
  dark: 'IEEE SL Logo - Horizontal - White.svg',
};

const LINKS = [
  ['Home', 'http://www.ieee.org/index.html'],
  ['Sitemap', 'http://www.ieee.org/sitemap.html'],
  ['Contact & Support', 'http://www.ieee.org/about/contact_center/index.html'],
  ['Accessibility', 'http://www.ieee.org/accessibility_statement.html'],
  ['Nondiscrimination Policy', 'http://www.ieee.org/p9-26.html'],
  ['IEEE Ethics Reporting', 'http://ieee-ethics-reporting.org/'],
  ['IEEE Privacy Policy', 'http://www.ieee.org/security_privacy.html'],
  ['Terms & Disclosures', 'https://www.ieee.org/about/help/site-terms-conditions.html'],
  ['Feedback', 'https://www.ieee.org/about/feedback-ieee-site.html'],
];

const KIT_LINKS = [
  ['Design Studio', '/studio/'],
  ['Template Gallery', '/gallery/'],
  ['Design Guides', '/guides/'],
  ['IEEE Master Brand Rules', '/brand/ieee-master/'],
  ['Sri Lanka Section Rules', '/brand/ieee-sri-lanka-section/'],
  ['Get the AI Kit', '/get-the-kit/'],
];

const SOCIALS = [
  [
    'IEEE Sri Lanka Section on Facebook',
    'https://www.facebook.com/IEEE.SriLanka/',
    'social-fb',
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 8.5V6.8c0-.9.6-1.3 1.4-1.3H17V2.2h-2.5C11.6 2.2 10 4 10 6.6v1.9H7.5v3.3H10V21h3.9v-9.2h2.8l.4-3.3H14z"/></svg>',
  ],
  [
    'IEEE Sri Lanka Section on LinkedIn',
    'https://www.linkedin.com/company/ieee-sri-lanka-section/',
    'social-li',
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="8.5" width="3.5" height="11"/><circle cx="4.75" cy="5.2" r="2"/><path d="M21 19.5h-3.5v-5.7c0-1.4-.5-2.3-1.8-2.3-1 0-1.6.7-1.9 1.3-.1.2-.1.6-.1.9v5.8H10.2V8.5h3.4V10c.5-.8 1.5-1.9 3.4-1.9 2.4 0 4 1.6 4 5v6.4z"/></svg>',
  ],
  [
    'IEEE Sri Lanka Section on YouTube',
    'https://www.youtube.com/@IEEESriLanka',
    'social-yt',
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM10 15.2V8.8l5.4 3.2-5.4 3.2z"/></svg>',
  ],
  [
    'IEEE Sri Lanka Section on Instagram',
    'https://www.instagram.com/ieeesrilanka/',
    'social-ig',
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.2"/></svg>',
  ],
];

const GLOBE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>';
const UP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';

/**
 * Each compliance link carries the divider after it, so a divider always travels with its link;
 * wireFooter hides the divider of a link that ends a line.
 * @param {{year?: number, note?: string, base?: string}} [opts]
 */
export function complianceFooter({ year = new Date().getFullYear(), note = '', base = '/' } = {}) {
  const src = (file) => `${base}${IDENTIFIERS}${encodeURIComponent(file)}`;
  const socials = SOCIALS.map(([label, href, cls, svg]) => `<a class="social-btn ${cls}" aria-label="${esc(label)}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${svg}</a>`).join('');
  const kitNav = KIT_LINKS.map(([text, href]) => `<li><a href="${esc(href)}">${esc(text)}</a></li>`).join('');
  const links = LINKS.map(([text, href], i) => `<span class="footer-item"><a href="${esc(href)}">${esc(text)}</a>${i < LINKS.length - 1 ? '<span class="divider" aria-hidden="true">|</span>' : ''}</span>`).join('\n      ');

  return `<footer class="ieee-footer">
    <div class="footer-accent" aria-hidden="true"></div>
    <div class="footer-main">
      <div class="footer-grid">
        <div class="footer-brand">
          <a class="footer-logo-link" href="/">
            <img class="footer-logo for-light" src="${src(LOCKUP.light)}" alt="IEEE Sri Lanka Section" width="210" height="32">
            <img class="footer-logo for-dark" src="${src(LOCKUP.dark)}" alt="IEEE Sri Lanka Section" width="210" height="32">
          </a>
          <p class="footer-tagline">Empowering the engineering community in Sri Lanka and worldwide to create unmistakably on-brand IEEE designs directly in the browser.</p>
          <div class="footer-socials">${socials}</div>
        </div>

        <nav class="footer-col" aria-label="Design Kit">
          <h2>Design Kit</h2>
          <ul class="footer-col-list">${kitNav}</ul>
        </nav>

        <div class="footer-col">
          <h2>Contact &amp; Section</h2>
          <ul class="footer-contact">
            <li class="footer-address">${GLOBE_ICON}<span>IEEE Sri Lanka Section,<br>Trace Expert City,<br>Colombo 10</span></li>
            <li class="footer-mail"><span class="footer-live-dot" aria-hidden="true"></span><a href="mailto:info@ieee.lk">info@ieee.lk</a></li>
            <li><a href="https://www.ieee.lk" target="_blank" rel="noopener noreferrer">ieee.lk</a></li>
            <li><a href="https://www.ieee.lk/brand-guidelines" target="_blank" rel="noopener noreferrer">Section Brand Guidelines</a></li>
          </ul>
          <button type="button" class="footer-top-btn" data-scroll-top>${UP_ICON}<span>Back to top</span></button>
        </div>
      </div>
    </div>

    <div class="footer-compliance">
      ${note ? `<div class="footer-note">${note}</div>` : ''}
      <nav class="footer-links" aria-label="IEEE policies">
        ${links}
      </nav>
      <p class="copyright">&copy; Copyright <span class="copyright-year">${year}</span> IEEE - All rights reserved. A public charity, IEEE is the world&apos;s largest technical professional organization dedicated to advancing technology for the benefit of humanity.</p>
      <p class="footer-credit">Designed and developed for the IEEE Sri Lanka Section by <a href="https://www.linkedin.com/in/sachinthawickramasinghe/" target="_blank" rel="noopener noreferrer">Sachintha Wickramasinghe</a>, Editor, 2026.</p>
    </div>
  </footer>`;
}

/**
 * Writes the current year into the copyright line, marks each compliance link that ends a line
 * (.line-end) so no line ends in a dangling "|", and wires the Back to top button.
 * @param {Document} [doc]
 */
export function wireFooter(doc = document) {
  const view = doc.defaultView;
  const year = String(new view.Date().getFullYear());
  for (const el of doc.querySelectorAll('.ieee-footer .copyright-year')) el.textContent = year;
  for (const nav of doc.querySelectorAll('.ieee-footer .footer-links')) {
    const mark = () => {
      const items = [...nav.querySelectorAll('.footer-item')];
      items.forEach((it) => it.classList.remove('line-end'));
      items.forEach((it, i) => {
        const next = items[i + 1];
        if (next && next.offsetTop > it.offsetTop + it.offsetHeight / 2) it.classList.add('line-end');
      });
    };
    new view.ResizeObserver(mark).observe(nav);
    mark();
  }
  for (const btn of doc.querySelectorAll('[data-scroll-top]')) {
    btn.addEventListener('click', () => {
      const still = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
      view.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    });
  }
}
