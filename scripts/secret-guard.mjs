import { pathToFileURL } from 'node:url';
import { guardedTextFiles } from './guard-files.mjs';

const PLACEHOLDER = /^(?:\s*|\[.*\]|<.*>|(?:YOUR_|REPLACE_|replace-with-|CHANGE_ME|EXAMPLE_|TEST_ONLY_|test-only-|placeholder)[\w\s.-]*)$/i;
const ASSIGNMENT = /\b[\w]*(?:PASSWORD|APP_PASS|API_KEY|API_SECRET|SECRET_KEY|ACCESS_TOKEN|AUTH_TOKEN|CLIENT_SECRET|PRIVATE_KEY)['"]?\s*[=:]\s*(['"`])([^'"`]+)\1/i;
const PROVIDER = /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{60,}|AKIA[A-Z0-9]{16}|sk_live_[A-Za-z0-9]{20,})\b/;
const PRIVATE_KEY = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;
// Optional +, then 9 to 15 digits with optional single spaces or dashes,
// bounded by non-alphanumerics so digit runs inside hashes or base64 do not match.
const PHONE = /(?<![A-Za-z0-9+])\+?\d(?:[ -]?\d){8,14}(?![A-Za-z0-9])/;

// Files that quote the guard's own phone test fixture as documentation.
const PHONE_EXEMPT = new Set(['docs/plans/plan-1-graphics.md']);

export function findSecrets(text, file) {
  const findings = [];
  const skipPhone = /(?:^|\/)package-lock\.json$/.test(file) || /\.svg$/i.test(file) || PHONE_EXEMPT.has(file);
  text.split(/\r?\n/).forEach((line, i) => {
    const n = i + 1;
    if (PRIVATE_KEY.test(line)) findings.push({ line: n, kind: 'private key' });
    if (PROVIDER.test(line)) findings.push({ line: n, kind: 'provider credential' });
    const a = line.match(ASSIGNMENT);
    if (a && !PLACEHOLDER.test(a[2])) findings.push({ line: n, kind: 'literal credential assignment' });
    if (!skipPhone && PHONE.test(line)) findings.push({ line: n, kind: 'phone number' });
  });
  return findings;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const failures = [];
  for (const [path, text] of guardedTextFiles()) {
    for (const f of findSecrets(text, path)) failures.push(`${path}:${f.line}: ${f.kind} (value not printed)`);
  }
  if (failures.length) {
    console.error('Secret guard failed:\n' + failures.join('\n'));
    process.exitCode = 1;
  } else console.log('PASS secret guard');
}
