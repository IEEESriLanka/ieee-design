// The IEEE global compliance footer, as an HTML string, so the site layout (Task 16a) reuses
// it unchanged. Link texts, URLs and the copyright and charity line are copied verbatim from
// the ieee-benefits DESIGN.md, "Mandatory Global Page Elements" (pinned commit in
// docs/sources.md); the year is the current one.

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

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * @param {{year?: number, note?: string}} [opts] note is optional page HTML shown above the links
 */
export function complianceFooter({ year = new Date().getFullYear(), note = '' } = {}) {
  const links = LINKS.map(([text, href]) => `<a href="${esc(href)}">${esc(text)}</a>`).join('\n      <span class="divider" aria-hidden="true">|</span>\n      ');
  return `<footer class="ieee-footer">
    ${note ? `<div class="footer-note">${note}</div>` : ''}
    <nav class="footer-links" aria-label="IEEE policies">
      ${links}
    </nav>
    <p class="copyright">&copy; Copyright ${year} IEEE - All rights reserved. A public charity, IEEE is the world&apos;s largest technical professional organization dedicated to advancing technology for the benefit of humanity.</p>
  </footer>`;
}
