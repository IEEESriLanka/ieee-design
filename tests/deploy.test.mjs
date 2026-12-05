// The deployment config (Task 17): wrangler.json for the `ieee-design` Worker, its static
// assets' public/_headers (one Content-Security-Policy, ruling R12's 404 page, no sitemap.xml
// committed, R10) and robots.txt, and the local server that serves dist/ the way Workers static
// assets do, which tests/browser/csp.spec.js drives the built studio through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPiece } from '../engine/pieces/index.js';
import { PIECES } from '../engine/pieces/registry.js';
import { buildDocument, hasDocumentBuilder } from '../engine/documents/index.js';
import { getProfile } from '../engine/profiles/index.js';
import { loadDocumentSamples, sampleCases, sampleDocumentAssets, ROOT } from './helpers/samples.mjs';
import { headersFor, parseHeaders, serveAssets } from '../scripts/assets-server.mjs';

const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const HEADERS = parseHeaders(read('public/_headers'));
const CSP_NAME = 'content-security-policy';

/** The one CSP of the site, as directive name to its sources. */
function cspDirectives() {
  const csp = headersFor(HEADERS, '/studio/').filter(([name]) => name.toLowerCase() === CSP_NAME);
  assert.equal(csp.length, 1, 'exactly one Content-Security-Policy');
  return new Map(csp[0][1].split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
    const [name, ...sources] = d.split(/\s+/);
    return [name, sources];
  }));
}

/** Every inline script a built piece runs (its fit script), as CSP hash sources. */
function pieceScriptHashes() {
  const hashes = new Set();
  for (const piece of Object.keys(PIECES)) {
    for (const c of sampleCases('/', piece)) {
      for (const t of getProfile(c.profile).treatments[piece][c.brief.template]) {
        const { html } = buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets });
        for (const [, body] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
          hashes.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`);
        }
        assert.doesNotMatch(html, /<script(?!>)/, `${piece} ${c.name} ${t.id}: only plain inline scripts, hashed below`);
      }
    }
  }
  for (const s of loadDocumentSamples()) {
    if (!hasDocumentBuilder(s.type)) continue;
    const assets = sampleDocumentAssets(s.file, s.doc);
    for (const t of getProfile(s.profile).documents[s.type]) {
      const { html } = buildDocument({ doc: s.doc, treatment: t.id, profile: s.profile, assets });
      for (const [, body] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
        hashes.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`);
      }
      assert.doesNotMatch(html, /<script(?!>)/, `document ${s.type} ${s.profile} ${t.id}: only plain inline scripts, hashed below`);
    }
  }
  return [...hashes].sort();
}

test('wrangler.json deploys dist/ as the static assets of the ieee-design Worker, with a 404 page (R12)', () => {
  const config = JSON.parse(read('wrangler.json'));
  assert.deepEqual(Object.keys(config).sort(), ['assets', 'compatibility_date', 'name']);
  assert.equal(config.name, 'ieee-design');
  assert.match(config.compatibility_date, /^20\d\d-\d\d-\d\d$/);
  assert.deepEqual(config.assets, { directory: './dist', not_found_handling: '404-page' });
});

test('wrangler is a pinned dev dependency, so Workers Builds deploys with a known version', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.devDependencies.wrangler ?? '', /^\d+\.\d+\.\d+$/);
});

test('public/_headers: one rule for every path, one CSP, no referrer, no sniffing, speculation rules', () => {
  // The second rule only gives the speculation rules file the MIME type browsers require of it.
  assert.deepEqual(HEADERS.map((r) => r.pattern), ['/*', '/speculation-rules.json']);
  const names = HEADERS[0].headers.map(([n]) => n.toLowerCase()).sort();
  assert.deepEqual(names, [CSP_NAME, 'referrer-policy', 'speculation-rules', 'x-content-type-options']);
  assert.deepEqual(headersFor(HEADERS, '/robots.txt').map(([n]) => n.toLowerCase()).sort(), names);
  assert.deepEqual(HEADERS[1].headers, [['Content-Type', 'application/speculationrules+json']]);
  const value = (name) => HEADERS[0].headers.find(([n]) => n.toLowerCase() === name)[1];
  assert.equal(value('referrer-policy'), 'no-referrer');
  assert.equal(value('x-content-type-options'), 'nosniff');
  // Pages change instantly: site pages prerender on hover, the heavy studio is only prefetched.
  assert.equal(value('speculation-rules'), '"/speculation-rules.json"');
  const rules = JSON.parse(read('public/speculation-rules.json'));
  assert.equal(rules.prerender[0].eagerness, 'moderate');
  assert.ok(JSON.stringify(rules.prerender).includes('/studio/*'), 'the studio is not prerendered');
});

const ANALYTICS_SCRIPT = 'https://static.cloudflareinsights.com';
const ANALYTICS_REPORT = 'https://cloudflareinsights.com';

test('the CSP allows only this origin, plus blob: and data: images and fonts, and the pieces\' own scripts by hash', () => {
  const d = cspDirectives();
  assert.deepEqual(d.get('default-src'), ["'self'"]);
  assert.deepEqual(d.get('img-src'), ["'self'", 'blob:', 'data:']);
  assert.deepEqual(d.get('font-src'), ["'self'", 'blob:', 'data:']);
  assert.deepEqual(d.get('frame-ancestors'), ["'self'"]);
  assert.deepEqual(d.get('base-uri'), ["'self'"]);
  assert.deepEqual(d.get('form-action'), ["'self'"]);
  assert.deepEqual(d.get('object-src'), ["'none'"]);
  // Why each of these is needed: tests/browser/helpers/deployment.js.
  assert.deepEqual(d.get('style-src'), ["'self'", "'unsafe-inline'"]);
  assert.deepEqual(d.get('connect-src'), ["'self'", 'blob:', ANALYTICS_REPORT]);
  assert.deepEqual([...d.keys()], ['default-src', 'script-src', 'style-src', 'img-src', 'font-src', 'connect-src', 'frame-ancestors', 'base-uri', 'form-action', 'object-src']);
  // No source reaches another origin except Cloudflare Web Analytics, which the ieee.lk zone
  // injects into every page (its beacon script and where it reports), and nothing evaluates
  // strings as code.
  for (const [name, sources] of d) {
    for (const s of sources) {
      if ((name === 'script-src' && s === ANALYTICS_SCRIPT) || (name === 'connect-src' && s === ANALYTICS_REPORT)) continue;
      assert.match(s, /^('self'|'none'|'unsafe-inline'|'sha256-[A-Za-z0-9+/]+=*'|blob:|data:)$/, `${name} ${s}`);
    }
  }
  assert.ok(![...d.values()].flat().includes("'unsafe-eval'"));
  // Scripts: the site's and the studio's own files, plus each piece's inline fit script by its
  // hash (a piece is an iframe srcdoc, which runs under this policy). Never 'unsafe-inline'.
  const scripts = d.get('script-src');
  assert.equal(scripts[0], "'self'");
  const expected = ["'self'", ANALYTICS_SCRIPT, ...pieceScriptHashes()];
  assert.deepEqual(scripts, expected, `a piece's fit script changed; script-src must be: script-src ${expected.join(' ')}`);
});

test('no page declares a CSP of its own: the header is the only one (docs/design.md 7.7)', () => {
  const meta = /http-equiv=["']?content-security-policy/i;
  for (const file of ['studio/index.html', 'site/layout.html']) assert.doesNotMatch(read(file), meta, file);
  const c = sampleCases('/', 'flyer')[0];
  assert.doesNotMatch(buildPiece({ brief: c.brief, profile: c.profile, assets: c.assets }).html, meta);
});

test('robots.txt allows every crawler and names the sitemap the site build writes (R10)', () => {
  assert.equal(read('public/robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: https://design.ieee.lk/sitemap.xml\n');
  assert.equal(existsSync(join(ROOT, 'public/sitemap.xml')), false, 'site/build.mjs writes dist/sitemap.xml; none is committed');
});

test('parseHeaders reads rules, splats and placeholders, comments and detached headers', () => {
  const rules = parseHeaders('# a comment\n/*\n  X-One: 1\n  X-Two: a: b\n\n/guides/:name/*\n  X-One: 2\n  ! X-Two\n');
  assert.deepEqual(rules, [
    { pattern: '/*', headers: [['X-One', '1'], ['X-Two', 'a: b']], detach: [] },
    { pattern: '/guides/:name/*', headers: [['X-One', '2']], detach: ['x-two'] },
  ]);
  assert.deepEqual(headersFor(rules, '/studio/'), [['X-One', '1'], ['X-Two', 'a: b']]);
  assert.deepEqual(headersFor(rules, '/guides/flyer/'), [['X-One', '1, 2']]);
  assert.throws(() => parseHeaders('  X-One: 1\n'), /no path/);
});

test('serveAssets answers as Workers static assets do: index pages, trailing slashes, the 404 page with a 404', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'assets-'));
  mkdirSync(join(dir, 'guides'));
  writeFileSync(join(dir, 'index.html'), 'home');
  writeFileSync(join(dir, 'guides/index.html'), 'guides');
  writeFileSync(join(dir, 'app.js'), 'js');
  writeFileSync(join(dir, '404.html'), 'not here');
  writeFileSync(join(dir, '_headers'), '/*\n  X-Test: yes\n');
  const server = await serveAssets({ dir });
  const get = (path) => fetch(server.origin + path, { redirect: 'manual' });
  try {
    const home = await get('/');
    assert.deepEqual([home.status, await home.text(), home.headers.get('x-test'), home.headers.get('content-type')], [200, 'home', 'yes', 'text/html; charset=utf-8']);
    const guides = await get('/guides');
    assert.deepEqual([guides.status, guides.headers.get('location')], [307, '/guides/']);
    assert.equal(await (await get('/guides/')).text(), 'guides');
    const index = await get('/guides/index.html');
    assert.deepEqual([index.status, index.headers.get('location')], [307, '/guides/']);
    const js = await get('/app.js');
    assert.deepEqual([js.status, js.headers.get('content-type')], [200, 'text/javascript; charset=utf-8']);
    for (const path of ['/missing/', '/guides/missing', '/_headers', '/../package.json']) {
      const r = await get(path);
      assert.deepEqual([r.status, await r.text(), r.headers.get('x-test')], [404, 'not here', 'yes'], path);
    }
  } finally {
    await server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
