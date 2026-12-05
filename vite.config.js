import { defineConfig } from 'vite';
import { cpSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));

/**
 * Built pieces load fonts and the Section identifiers by URL at runtime (buildPiece writes
 * /engine/fonts/... and /engine/profiles/<id>/identifiers/... into the piece HTML), so the
 * build carries those files at the same paths. In dev they are served from the repo root.
 */
function engineRuntimeFiles() {
  return {
    name: 'engine-runtime-files',
    apply: 'build',
    writeBundle(options) {
      const out = options.dir ?? join(ROOT, 'dist');
      cpSync(join(ROOT, 'engine/fonts'), join(out, 'engine/fonts'), {
        recursive: true,
        filter: (src) => !/\.(css|js)$/.test(src),
      });
      const profiles = join(ROOT, 'engine/profiles');
      for (const id of readdirSync(profiles)) {
        const dir = join(profiles, id, 'identifiers');
        if (!existsSync(dir)) continue;
        cpSync(dir, join(out, 'engine/profiles', id, 'identifiers'), {
          recursive: true,
          filter: (src) => src === dir || src.endsWith('.svg'),
        });
      }
    },
  };
}

/** Files under a folder of the repo whose names match, as repo-relative paths with "/". */
function filesUnder(dir, match) {
  const out = [];
  const visit = (rel) => {
    for (const entry of readdirSync(join(ROOT, rel), { withFileTypes: true })) {
      const path = `${rel}/${entry.name}`;
      if (entry.isDirectory()) visit(path);
      else if (match.test(entry.name)) out.push(path);
    }
  };
  visit(dir);
  return out;
}

/** The pages the browser tests open, and the modules they and the studio load. */
const DEV_PAGES = ['studio/index.html', ...filesUnder('tests/fixtures', /\.html$/)];
const DEV_MODULES = [...filesUnder('engine', /\.js$/), ...filesUnder('studio', /\.js$/)];

/**
 * Dev only: transform every page and module the browser tests load before answering
 * GET /__warm, which the Playwright webServer waits on. A cold server otherwise does that work
 * under the first tests' page loads (ten workers at once), which then run past their timeout.
 */
function warmDevServer() {
  return {
    name: 'warm-dev-server',
    apply: 'serve',
    configureServer(server) {
      let warm = null;
      const warmUp = () => (warm ??= (async () => {
        await Promise.all(DEV_MODULES.map((file) => server.warmupRequest(`/${file}`)));
        // Each page's inline module scripts, so their imports are crawled and transformed too.
        for (const page of DEV_PAGES) await server.transformIndexHtml(`/${page}`, readFileSync(join(ROOT, page), 'utf8'));
        await server.environments.client.waitForRequestsIdle?.();
      })());
      server.middlewares.use('/__warm', (req, res) => {
        warmUp().then(
          () => res.end('warm'),
          (e) => {
            res.statusCode = 500;
            res.end(String(e?.stack ?? e));
          },
        );
      });
    },
  };
}

// Root stays the repository root (ruling R5), so /tests/fixtures/... is servable in dev.
export default defineConfig({
  root: ROOT,
  base: '/',
  plugins: [engineRuntimeFiles(), warmDevServer()],
  // Pre-bundle every bare import at startup, found from every page the tests open, so the
  // optimizer never discovers one mid-run and reloads the pages already open.
  optimizeDeps: {
    entries: DEV_PAGES,
    include: ['modern-screenshot', 'jspdf', 'fflate', 'marked'],
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // site/build.mjs reads the manifest for the site script's built names, then removes it.
    manifest: true,
    rollupOptions: {
      // The studio page, and the one script (with its stylesheet) of every site page, which
      // site/build.mjs pre-renders around it.
      input: { studio: join(ROOT, 'studio/index.html'), site: join(ROOT, 'site/site.js') },
    },
  },
});
