import { pathToFileURL } from 'node:url';
import { guardedTextFiles } from './guard-files.mjs';

// Escapes only: this file must never contain a literal en or em dash.
const DASH = /[\u2013\u2014]/g;

export function findDashes(text) {
  const findings = [];
  text.split(/\r?\n/).forEach((line, i) => {
    for (const m of line.matchAll(DASH)) findings.push({ line: i + 1, column: m.index + 1 });
  });
  return findings;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const failures = [];
  for (const [path, text] of guardedTextFiles()) {
    for (const f of findDashes(text)) failures.push(`${path}:${f.line}:${f.column}: em or en dash`);
  }
  if (failures.length) {
    console.error('Dash guard failed:\n' + failures.join('\n'));
    process.exitCode = 1;
  } else console.log('PASS dash guard');
}
