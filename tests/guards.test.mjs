import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findDashes } from '../scripts/dash-guard.mjs';
import { findSecrets } from '../scripts/secret-guard.mjs';

const DASH_GUARD = fileURLToPath(new URL('../scripts/dash-guard.mjs', import.meta.url));

// Git variables a hook may set; the scratch repo must never see the real one.
const GIT_LOCATION_VARS = ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE'];
const scratchEnv = () => {
  const env = { ...process.env };
  for (const name of GIT_LOCATION_VARS) delete env[name];
  return env;
};

// Builds a throwaway git repo outside this repo, runs the guard inside it.
function runGuardInScratchRepo(setup) {
  const dir = mkdtempSync(join(tmpdir(), 'guard-scope-'));
  try {
    const git = (...args) => execFileSync('git', args, { cwd: dir, env: scratchEnv(), stdio: 'ignore' });
    const write = (name, text) => writeFileSync(join(dir, name), text);
    git('init', '-q');
    setup({ git, write, dir, remove: (name) => unlinkSync(join(dir, name)) });
    return spawnSync(process.execPath, [DASH_GUARD], { cwd: dir, env: scratchEnv(), encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('findDashes reports em and en dashes with positions', () => {
  assert.deepEqual(findDashes('ok\nA \u2014 B'), [{ line: 2, column: 3 }]);
  assert.deepEqual(findDashes('12 to 14 May'), []);
  assert.equal(findDashes('a\u2013b').length, 1);
});

test('findSecrets flags tokens and phone numbers, not placeholders', () => {
  assert.equal(findSecrets('KEY="ghp_' + 'a'.repeat(36) + '"', 'x.js').length, 1);
  assert.equal(findSecrets('call +94 77 123 ' + '4567', 'x.md').length, 1);
  assert.equal(findSecrets('KEY="YOUR_KEY_HERE"', 'x.js').length, 0);
});

test('findSecrets ignores digit runs inside hashes and base64', () => {
  assert.equal(findSecrets('sha512-abc1234567890123def', 'x.md').length, 0);
  assert.equal(findSecrets('data:image/png;base64,AAAA1234567890123BBBB', 'x.md').length, 0);
});

test('findSecrets flags literal credential assignments but not placeholders', () => {
  assert.equal(findSecrets('const API_' + 'SECRET = "s3cr3t-value-123";', 'x.js').length, 1);
  assert.equal(findSecrets('const API_SECRET = "replace-with-yours";', 'x.js').length, 0);
});

test('findSecrets skips the phone check for SVG path data but still scans SVG for tokens', () => {
  const path = '<path d="M 10 20 30 ' + '40 50 60 ' + '70 80 90 ' + '100"/>';
  assert.equal(findSecrets(path, 'logo.svg').length, 0);
  assert.equal(findSecrets(path, 'x.md').length, 1);
  assert.equal(findSecrets('<!-- ghp_' + 'a'.repeat(36) + ' -->', 'logo.svg').length, 1);
});

test('findSecrets skips phone check for package-lock.json', () => {
  assert.equal(findSecrets('"size": 12345' + '67890123', 'package-lock.json').length, 0);
});

test('guards scan new untracked files and skip ignored ones', () => {
  const result = runGuardInScratchRepo(({ git, write }) => {
    write('.gitignore', 'ignored.txt\n');
    write('tracked.md', 'clean\n');
    git('add', '.gitignore', 'tracked.md');
    write('fresh.md', 'new \u2014 unstaged dash\n');
    write('ignored.txt', 'ignored \u2014 dash\n');
  });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /fresh\.md:1:5: em or en dash/);
  assert.doesNotMatch(result.stderr, /ignored\.txt/);
});

test('guards skip untracked nested git repositories', () => {
  const result = runGuardInScratchRepo(({ write, dir }) => {
    write('.gitignore', '');
    mkdirSync(join(dir, 'nested'));
    const nested = (...args) => execFileSync('git', args, { cwd: join(dir, 'nested'), env: scratchEnv(), stdio: 'ignore' });
    nested('init', '-q');
    writeFileSync(join(dir, 'nested', 'inner.md'), 'new \u2014 dash inside the nested repo\n');
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /PASS dash guard/);
});

test('guards skip tracked files deleted from the working tree', () => {
  const result = runGuardInScratchRepo(({ git, write, remove }) => {
    write('gone.md', 'clean\n');
    git('add', 'gone.md');
    remove('gone.md');
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /PASS dash guard/);
});
