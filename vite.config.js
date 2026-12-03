import { defineConfig } from 'vite';
import { cpSync, existsSync, readdirSync } from 'node:fs';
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

// Root stays the repository root (ruling R5), so /tests/fixtures/... is servable in dev.
export default defineConfig({
  root: ROOT,
  base: '/',
  plugins: [engineRuntimeFiles()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      // Task 16a adds the site's pages here.
      input: { studio: join(ROOT, 'studio/index.html') },
    },
  },
});
