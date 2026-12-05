// The site menu's panels (SITE_MENU in studio/ui/header.js) are written by hand, because the
// studio builds its header in the browser with no access to the site's pages. These checks keep
// them true to what the build makes: every guide in its group and order, every gallery piece,
// both brand profiles, and no link to a page the site does not have.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SITE_MENU, SITE_NAV, siteNav } from '../studio/ui/header.js';
import { GUIDE_GROUPS, PROFILE_NAMES, guides, loadPages } from '../site/pages.mjs';
import { galleryEntries } from '../site/gallery.mjs';

const pages = loadPages();
const routes = new Set(pages.map((p) => p.route));

test('every section in the menu has a panel, and every panel link goes to a real page or anchor', () => {
  for (const [, , section] of SITE_NAV) assert.ok(SITE_MENU[section], `${section} has a panel`);
  for (const [section, m] of Object.entries(SITE_MENU)) {
    for (const [, links] of m.groups) {
      for (const [label, href, line] of links) {
        assert.ok(label && line, `${section}: ${href} has a label and a line`);
        if (/^https:\/\//.test(href) || href.startsWith('/kit/') || href.startsWith('/studio/')) continue;
        const path = href.split('#')[0];
        assert.ok(routes.has(path), `${section}: ${href} is a page the site builds`);
      }
    }
  }
});

test('the Guides panel lists every guide, in its group and in order', () => {
  const panel = Object.fromEntries(SITE_MENU['/guides/'].groups.map(([title, links]) => [title, links.map(([, href]) => href)]));
  const all = guides(pages);
  for (const [id, title] of GUIDE_GROUPS) {
    assert.deepEqual(panel[title], all.filter((g) => g.meta.group === id).map((g) => g.route), title);
  }
  assert.equal(Object.keys(panel).length, GUIDE_GROUPS.length);
});

test('the Gallery panel links every piece the gallery shows, and the Brand panel both profiles', () => {
  const pieces = [...new Set(galleryEntries().map((e) => e.piece))];
  const gallery = SITE_MENU['/gallery/'].groups.flatMap(([, links]) => links.map(([, href]) => href));
  assert.deepEqual(gallery, pieces.map((p) => `/gallery/#${p}`));
  const brand = SITE_MENU['/brand/'].groups[0][1];
  assert.deepEqual(brand.map(([label, href]) => [label, href]), Object.entries(PROFILE_NAMES).map(([id, name]) => [name, `/brand/${id}/`]));
});

test('the phone menu keeps the five sections as its Site links, with the current one marked', () => {
  const html = siteNav('/guides/poster/');
  const sheet = /<details class="site-menu">[\s\S]*?<nav aria-label="Site">([\s\S]*?)<\/nav>/.exec(html)[1];
  assert.deepEqual([...sheet.matchAll(/>([^<]+)<\/a>/g)].map((m) => m[1]), SITE_NAV.map(([label]) => label));
  assert.match(sheet, /href="\/guides\/" style="--i: 1" aria-current="page"/);
  // The studio leaves out what it shows in place.
  assert.doesNotMatch(siteNav('/studio/', { omit: ['/brand/'] }), /menu-brand/);
});
