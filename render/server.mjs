// Building the studio and serving dist/ with `vite preview`, shared by the local renderer
// and scripts/check-build.mjs so both drive the same built studio.
import { build, preview } from 'vite';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BUILT_PAGE = join(ROOT, 'dist/studio/index.html');
/** What the built studio is made from; a change in any of these makes dist/ stale. */
const SOURCES = ['studio', 'engine', 'vite.config.js', 'package.json', 'package-lock.json'];

/** The newest modification time (ms) under a file or folder, 0 when it does not exist. */
function newest(path) {
  if (!existsSync(path)) return 0;
  const stat = statSync(path);
  if (!stat.isDirectory()) return stat.mtimeMs;
  return readdirSync(path).reduce((latest, name) => Math.max(latest, newest(join(path, name))), stat.mtimeMs);
}

/** Whether dist/ is missing or older than the sources. */
export function isStale() {
  if (!existsSync(BUILT_PAGE)) return true;
  const built = statSync(BUILT_PAGE).mtimeMs;
  return SOURCES.some((source) => newest(join(ROOT, source)) > built);
}

/**
 * Builds the studio into dist/ when it is missing or stale, or always when `force` is set.
 * @returns {Promise<boolean>} whether a build ran
 */
export async function ensureBuilt({ force = false, log = () => {} } = {}) {
  if (!force && !isStale()) return false;
  log(force ? 'Building the studio (--build)' : 'Building the studio (dist/ is missing or older than the sources)');
  await build({ root: ROOT, logLevel: 'warn' });
  return true;
}

/**
 * Serves dist/ on 127.0.0.1. Port 0 takes any free port.
 * @returns {Promise<{origin: string, close: () => Promise<void>}>}
 */
export async function startPreview({ port = 0 } = {}) {
  const server = await preview({ root: ROOT, logLevel: 'warn', preview: { host: '127.0.0.1', port, strictPort: port !== 0 } });
  const { port: bound } = /** @type {import('node:net').AddressInfo} */ (server.httpServer.address());
  return {
    origin: `http://127.0.0.1:${bound}`,
    close: () => new Promise((resolve) => {
      server.httpServer.close(() => resolve());
      server.httpServer.closeAllConnections?.();
    }),
  };
}
