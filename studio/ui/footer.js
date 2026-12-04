// The IEEE global compliance footer, as an HTML string, so the site layout (Task 16a) reuses
// it unchanged. Link texts, URLs and the copyright and charity line are copied verbatim from
// the ieee-benefits DESIGN.md, "Mandatory Global Page Elements" (pinned commit in
// docs/sources.md). The source asks for the current year rendered live: the HTML carries the
// year it was made in (the no-script fallback, and the year of a pre-rendered page), and
// wireFooter writes the reader's current year over it when the page runs.

import { esc } from './html.js';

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

/**
 * Each link carries the divider after it, so a divider always travels with its link;
 * wireFooter hides the divider of a link that ends a line.
 * @param {{year?: number, note?: string}} [opts] note is optional page HTML shown above the links
 */
export function complianceFooter({ year = new Date().getFullYear(), note = '' } = {}) {
  const links = LINKS.map(([text, href], i) => `<span class="footer-item"><a href="${esc(href)}">${esc(text)}</a>${i < LINKS.length - 1 ? '<span class="divider" aria-hidden="true">|</span>' : ''}</span>`).join('\n      ');
  return `<footer class="ieee-footer">
    ${note ? `<div class="footer-note">${note}</div>` : ''}
    <nav class="footer-links" aria-label="IEEE policies">
      ${links}
    </nav>
    <p class="copyright">&copy; Copyright <span class="copyright-year">${year}</span> IEEE - All rights reserved. A public charity, IEEE is the world&apos;s largest technical professional organization dedicated to advancing technology for the benefit of humanity.</p>
  </footer>`;
}

/**
 * Writes the current year into the copyright line, and marks each footer link that ends a line
 * (.line-end), so its divider is hidden and no line ends in a dangling "|". Re-runs the line
 * marks when the footer changes width.
 * @param {Document} [doc]
 */
export function wireFooter(doc = document) {
  const year = String(new doc.defaultView.Date().getFullYear());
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
    new doc.defaultView.ResizeObserver(mark).observe(nav);
    mark();
  }
}
