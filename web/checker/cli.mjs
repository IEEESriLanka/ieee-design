#!/usr/bin/env node
// CLI for the IEEE Web Compliance Checker (`npm run check:web`).
// Usage:
//   npm run check:web -- https://design.ieee.lk --profile ieee-sri-lanka-section
//   npm run check:web -- --dist dist --profile ieee-sri-lanka-section --routes /,/gallery/,/get-the-kit/

import { checkSite, serveStaticSite } from './check-site.mjs';

const USAGE = 'Usage: npm run check:web -- <url | --dist dir> [--routes /,/gallery/] [--profile ieee-master|ieee-sri-lanka-section] [--no-csp] [--json]';

function parseArgs(argv) {
  const opts = {
    url: null,
    dist: null,
    routes: ['/'],
    profile: 'ieee-master',
    requireCspHeader: true,
    json: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dist') opts.dist = argv[++i];
    else if (a === '--routes') opts.routes = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--profile') opts.profile = argv[++i];
    else if (a === '--no-csp') opts.requireCspHeader = false;
    else if (a === '--json') opts.json = true;
    else if (a === '-h' || a === '--help') {
      console.log(USAGE);
      process.exit(0);
    } else if (!a.startsWith('-')) opts.url = a;
    else throw new Error(`Unknown option: ${a}`);
  }
  if (!opts.url && !opts.dist) throw new Error('Pass a URL or --dist <directory>');
  return opts;
}

try {
  const opts = parseArgs(process.argv.slice(2));
  let server = null;
  let baseUrl = opts.url;
  if (opts.dist) {
    server = await serveStaticSite(opts.dist);
    baseUrl = server.origin;
  }
  try {
    const report = await checkSite({
      baseUrl,
      routes: opts.routes,
      profile: opts.profile,
      requireCspHeader: opts.requireCspHeader,
    });
    if (opts.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`IEEE Web Compliance Checker (${report.profile}): ${report.routesChecked} route(s) checked at ${report.baseUrl}`);
      for (const d of report.details) {
        console.log(`  ${d.ok ? 'PASS' : 'FAIL'} ${d.route}`);
        for (const e of d.errors) console.log(`    ERROR: ${e}`);
        for (const w of d.warnings) console.log(`    WARN:  ${w}`);
      }
      console.log(`\nSummary: ${report.errors.length} error(s), ${report.warnings.length} warning(s).`);
    }
    if (!report.ok) process.exitCode = 1;
  } finally {
    await server?.close();
  }
} catch (err) {
  console.error(`check:web: ${err instanceof Error ? err.message : err}`);
  console.error(USAGE);
  process.exitCode = 1;
}
