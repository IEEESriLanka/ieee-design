import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PLAYWRIGHT_PORT) || 5179;
const ORIGIN = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: 'tests/browser',
  globalSetup: './tests/browser/global-setup.mjs',
  reporter: 'list',
  // Each worker drives a browser that lays out and exports full-size pieces (1080 x 1920
  // frames, three at a time in the studio tests). At Playwright's default of half the logical
  // CPUs the run pegs the CPU and new pages wait over 30 s to be created; a quarter keeps
  // headroom without slowing the run.
  workers: '25%',
  use: { baseURL: ORIGIN },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  // Vite dev at the repository root, so /studio, /engine and /tests/fixtures are all served.
  // /__warm (vite.config.js) answers once the dependencies are pre-bundled and every page and
  // module the tests load is transformed, so no test meets a cold server.
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `${ORIGIN}/__warm`,
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  },
});
