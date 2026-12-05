// Serves a built dist/ the way the `ieee-design` Worker's static assets serve it (wrangler.json),
// so the browser tests can hold the built site to its real headers before any deployment
// (tests/browser/csp.spec.js): the rules of its _headers file applied to every response, the
// default html_handling ("auto-trailing-slash": /guides/ serves guides/index.html, /guides and
// /guides/index.html redirect to /guides/) and not_found_handling "404-page" (the nearest
// 404.html, with a 404 status). _headers itself is not served. Only what the site uses of the
// _headers syntax is read (path rules with splats and :placeholders, "! Name" to detach);
// anything else throws rather than being served differently from Cloudflare.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
};

/**
 * @typedef {{pattern: string, headers: [string, string][], detach: string[]}} HeaderRule
 *   detach: lower-case names an earlier rule set that this one removes ("! Name")
 */

/**
 * Parses a _headers file.
 * @param {string} text
 * @returns {HeaderRule[]}
 */
export function parseHeaders(text) {
  const rules = [];
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (!/^\s/.test(raw)) {
      if (!line.startsWith('/')) throw new Error(`_headers line ${i + 1}: only path rules are supported: ${line}`);
      rules.push({ pattern: line, headers: [], detach: [] });
      continue;
    }
    const rule = rules.at(-1);
    if (!rule) throw new Error(`_headers line ${i + 1}: a header with no path rule above it`);
    if (line.startsWith('!')) {
      rule.detach.push(line.slice(1).trim().toLowerCase());
      continue;
    }
    const at = line.indexOf(':');
    if (at < 1) throw new Error(`_headers line ${i + 1}: not "Name: value": ${line}`);
    rule.headers.push([line.slice(0, at).trim(), line.slice(at + 1).trim()]);
  }
  return rules;
}

/** A rule's path pattern as a regular expression: * matches anything, :name one segment. */
const matcher = (pattern) => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/:\w+/g, '[^/]+')}$`);

/**
 * The headers the rules give a path, in order: a header several rules set is joined with ", ",
 * and a detached one is removed.
 * @param {HeaderRule[]} rules
 * @param {string} pathname
 * @returns {[string, string][]}
 */
export function headersFor(rules, pathname) {
  /** @type {Map<string, [string, string]>} */
  const out = new Map();
  for (const rule of rules) {
    if (!matcher(rule.pattern).test(pathname)) continue;
    for (const name of rule.detach) out.delete(name);
    for (const [name, value] of rule.headers) {
      const key = name.toLowerCase();
      out.set(key, out.has(key) ? [out.get(key)[0], `${out.get(key)[1]}, ${value}`] : [name, value]);
    }
  }
  return [...out.values()];
}

/**
 * What a path answers with: a file (200), a redirect (307) or the nearest 404 page.
 * @param {string} dir
 * @param {string} pathname decoded, starting with "/"
 * @returns {{status: number, file?: string, location?: string}}
 */
export function resolveAsset(dir, pathname) {
  const fileAt = (p) => {
    if (p === '/_headers' || p.split('/').includes('..')) return null;
    const file = normalize(join(dir, p));
    if (!file.startsWith(normalize(dir) + sep)) return null;
    return existsSync(file) && statSync(file).isFile() ? file : null;
  };
  if (pathname.endsWith('/index.html') && fileAt(pathname)) return { status: 307, location: pathname.slice(0, -'index.html'.length) };
  if (pathname.endsWith('/')) {
    const index = fileAt(`${pathname}index.html`);
    if (index) return { status: 200, file: index };
  } else {
    const file = fileAt(pathname);
    if (file) return { status: 200, file };
    if (fileAt(`${pathname}/index.html`)) return { status: 307, location: `${pathname}/` };
  }
  const parts = pathname.split('/').slice(1, -1);
  for (let n = parts.length; n >= 0; n--) {
    const page = fileAt(`/${[...parts.slice(0, n), '404.html'].join('/')}`);
    if (page) return { status: 404, file: page };
  }
  return { status: 404 };
}

/**
 * Serves dir on 127.0.0.1 with the rules of dir/_headers. Port 0 takes any free port.
 * @param {{dir: string, port?: number}} opts
 * @returns {Promise<{origin: string, close: () => Promise<void>}>}
 */
export function serveAssets({ dir, port = 0 }) {
  const headersFile = join(dir, '_headers');
  if (!existsSync(headersFile)) throw new Error(`serveAssets: ${headersFile} is missing; Vite copies public/_headers into dist/`);
  const rules = parseHeaders(readFileSync(headersFile, 'utf8'));
  const server = createServer((req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    } catch {
      pathname = '/';
    }
    const { status, file, location } = resolveAsset(dir, pathname);
    for (const [name, value] of headersFor(rules, pathname)) res.setHeader(name, value);
    res.statusCode = status;
    if (location) {
      res.setHeader('Location', location);
      res.end();
      return;
    }
    if (!file) {
      res.end();
      return;
    }
    // A Content-Type from _headers wins, as it does on Cloudflare (the speculation rules file).
    if (!res.hasHeader('Content-Type')) res.setHeader('Content-Type', TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream');
    res.end(req.method === 'HEAD' ? undefined : readFileSync(file));
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const { port: bound } = /** @type {import('node:net').AddressInfo} */ (server.address());
      resolve({
        origin: `http://127.0.0.1:${bound}`,
        close: () => new Promise((done) => {
          server.close(() => done());
          server.closeAllConnections?.();
        }),
      });
    });
  });
}
