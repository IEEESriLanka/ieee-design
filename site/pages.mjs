// The site's pages: one Markdown file each under site/, with its head, its share card
// and its place in the site in a front matter block. The build, the share images script and
// the tests all read this one list, so a page cannot lack a share card or a sitemap entry.
//
// Front matter keys (one "key: value" per line):
//   title        the document title, before " | IEEE Design Kit" (the home page's is whole)
//   description  the meta and share description, 50 to 160 characters
//   heading      the page's one h1
//   kicker       the small label above the h1
//   lead         the line under the h1
//   label        a short name for cards and menus
//   group, order a guide's group on the guides page, and its place in it
//   share-kicker, share-title, share-description, share-cta, share-treatment
//                the page's 1200 x 630 share card (a Section LinkedIn announcement card)
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE_DIR = fileURLToPath(new URL('.', import.meta.url));
/** Content files sit in site/ itself: home.md, guides/*.md, brand/*.md and the rest. */
export const CONTENT = SITE_DIR;
export const ORIGIN = 'https://design.ieee.lk';
export const SITE_NAME = 'IEEE Design Kit';

/**
 * @typedef {object} Page
 * @property {string} id      the content file's path without .md, such as guides/flyer
 * @property {string} route   such as /guides/flyer/ (the 404 page is /404.html)
 * @property {string} out     the built file, relative to dist/
 * @property {string} slug    the share image's name, such as guides-flyer
 * @property {Record<string, string>} meta  the front matter
 * @property {string} body    the Markdown after the front matter
 * @property {boolean} indexed  false for the 404 page: no canonical, not in the sitemap
 */

/** "key: value" lines between two --- lines at the top of the file. */
export function parseFrontMatter(text, file = 'page') {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) throw new Error(`${file}: no front matter block at the top`);
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const at = line.indexOf(':');
    if (at < 1) throw new Error(`${file}: front matter line "${line}" is not "key: value"`);
    meta[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return { meta, body: text.slice(m[0].length) };
}

/** The route a content file is served at. */
export function routeOf(id) {
  if (id === 'home') return '/';
  if (id === '404') return '/404.html';
  if (id === 'guides/index') return '/guides/';
  return `/${id}/`;
}

const slugOf = (route) => (route === '/' ? 'home' : route.replace(/^\/|\/$/g, '').replace(/\//g, '-'));

const REQUIRED = ['title', 'description', 'heading'];
const SHARE = ['share-kicker', 'share-title', 'share-description', 'share-cta'];

/** @returns {Page[]} every page, home first, then in path order */
export function loadPages() {
  const files = [];
  const visit = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) visit(p);
      else if (e.name.endsWith('.md') && !e.name.startsWith('_')) files.push(p);
    }
  };
  visit(CONTENT);
  const pages = files.map((file) => {
    const id = relative(CONTENT, file).split('\\').join('/').replace(/\.md$/, '');
    const { meta, body } = parseFrontMatter(readFileSync(file, 'utf8'), id);
    const route = routeOf(id);
    const indexed = id !== '404';
    for (const key of [...REQUIRED, ...(indexed ? SHARE : [])]) {
      if (!meta[key]) throw new Error(`site/${id}.md: front matter needs "${key}"`);
    }
    const out = id === '404' ? '404.html' : `${route.slice(1)}index.html`;
    return { id, route, out, slug: indexed ? slugOf(route) : null, meta, body, indexed };
  });
  return pages.sort((a, b) => (a.route === '/' ? -1 : b.route === '/' ? 1 : a.route.localeCompare(b.route)));
}

/** The document title: "<title> | IEEE Design Kit", or the home page's own. */
export const documentTitle = (page) => (page.route === '/' ? page.meta.title : `${page.meta.title} | ${SITE_NAME}`);

/** A content partial (a file starting with _), as Markdown. */
export const partial = (name) => readFileSync(join(CONTENT, `${name}.md`), 'utf8');

/** The guides, in their groups and order, for the guides page and each guide's side panel. */
export function guides(pages = loadPages()) {
  const groupRank = (g) => {
    const i = GUIDE_GROUPS.findIndex(([id]) => id === g);
    return i >= 0 ? i : GUIDE_GROUPS.length;
  };
  return pages
    .filter((p) => p.id.startsWith('guides/') && p.id !== 'guides/index')
    .sort((a, b) => (groupRank(a.meta.group) - groupRank(b.meta.group)) || (Number(a.meta.order) - Number(b.meta.order)));
}

/** The profiles as the site names them (a profile's own name for master is just "IEEE"). */
export const PROFILE_NAMES = { 'ieee-master': 'IEEE master brand', 'ieee-sri-lanka-section': 'IEEE Sri Lanka Section' };

/** The guide groups, in the order the guides page shows them. */
export const GUIDE_GROUPS = [
  ['make', 'Make a piece', 'Step by step, from the brief to the file you post or print.'],
  ['images', 'Get your images right', 'The two things that most often hold a download back.'],
  ['assistants', 'Use it with your AI assistant', 'Add the kit to the assistant you already use, so it writes the brief for you.'],
];
