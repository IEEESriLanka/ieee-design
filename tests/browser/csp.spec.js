// The built site under its real Content-Security-Policy (Task 17), before any deployment:
// dist/ (global-setup.mjs builds it when stale) served by scripts/assets-server.mjs, which
// applies dist/_headers (Vite copies public/_headers there) and answers paths the way
// Workers static assets do, the 404 page included. The same checks run against a live
// deployment in deployed.spec.js. Every piece's checks run in Chromium, Firefox and WebKit.
import { test } from '@playwright/test';
import { join } from 'node:path';
import { ROOT } from '../../render/server.mjs';
import { serveAssets } from '../../scripts/assets-server.mjs';
import { deploymentTests } from './helpers/deployment.js';

let server;
test.beforeAll(async () => {
  server = await serveAssets({ dir: join(ROOT, 'dist') });
});
test.afterAll(async () => {
  await server?.close();
});

deploymentTests(() => server.origin);
