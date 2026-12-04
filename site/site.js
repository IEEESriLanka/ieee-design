// The one script of every content page (no inline scripts: Task 17 sets a strict CSP). It
// forwards a brief link that lands on the home page to the studio (ruling R1, so the spec's
// https://design.ieee.lk/#brief=... links keep working), and wires the shared header's theme
// toggle and the compliance footer.

import { wireTheme } from '../studio/ui/header.js';
import { wireFooter } from '../studio/ui/footer.js';
import './site.css';

const hasBrief = location.hash.replace(/^#/, '').split('&').some((p) => p.startsWith('brief='));
if ((location.pathname === '/' || location.pathname === '/index.html') && hasBrief) {
  location.replace(`/studio/${location.hash}`);
} else {
  wireTheme();
  wireFooter();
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
