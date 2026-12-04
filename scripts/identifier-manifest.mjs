// Keeps the Section's identifiers/manifest.json in step with the files in that folder.
//   node scripts/identifier-manifest.mjs           check: exit 1 if the manifest is out of date
//   node scripts/identifier-manifest.mjs --write   hash every file and rewrite the manifest
// --write keeps the hand-set variation, ground and layout of files already listed. New
// files get null for those, and tests/profiles.test.mjs fails until they are set by hand.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = 'engine/profiles/ieee-sri-lanka-section/identifiers';
const MANIFEST = join(DIR, 'manifest.json');
const write = process.argv.includes('--write');

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const listed = new Map(manifest.files.map((f) => [f.file, f]));
const sha256 = (file) => createHash('sha256').update(readFileSync(join(DIR, file))).digest('hex');

const names = readdirSync(DIR)
  .filter((n) => n !== 'manifest.json' && statSync(join(DIR, n)).isFile())
  .sort();

const problems = [];
const files = names.map((file) => {
  const old = listed.get(file);
  const hash = sha256(file);
  if (!old) problems.push(`${file}: not in the manifest`);
  else if (old.sha256 !== hash) problems.push(`${file}: SHA-256 differs from the manifest`);
  const entry = { file, sha256: hash, variation: old?.variation ?? null, ground: old?.ground ?? null };
  if (old?.layout !== undefined) entry.layout = old.layout;
  if (entry.variation === null || entry.ground === null) problems.push(`${file}: set variation and ground by hand`);
  return entry;
});
for (const file of listed.keys()) if (!names.includes(file)) problems.push(`${file}: listed but missing from the folder`);

if (write) {
  writeFileSync(MANIFEST, `${JSON.stringify({ ...manifest, files }, null, 2)}\n`);
  console.log(`wrote ${MANIFEST} with ${files.length} files`);
  for (const p of problems.filter((x) => x.includes('by hand'))) console.log(p);
} else if (problems.length) {
  for (const p of problems) console.error(p);
  console.error('run node scripts/identifier-manifest.mjs --write');
  process.exitCode = 1;
} else {
  console.log(`${MANIFEST}: ${files.length} files, all match`);
}
