import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const BINARY = /\.(?:png|jpe?g|webp|gif|ico|woff2?|ttf|otf|pdf|heic|zip)$/i;

function isRegularFile(path) {
  return existsSync(path) && statSync(path).isFile();
}

function gitPaths(args, cwd) {
  const out = execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return out.split('\0').filter(Boolean);
}

// Text files the guards scan, as [path, content] pairs: git-tracked files plus
// new files that git does not ignore. Binary extensions, directories (an
// untracked nested repository is listed as a directory) and files missing from
// the working tree are skipped.
export function guardedTextFiles({ cwd = process.cwd() } = {}) {
  const paths = new Set([
    ...gitPaths(['ls-files', '-z'], cwd),
    ...gitPaths(['ls-files', '--others', '--exclude-standard', '-z'], cwd),
  ]);
  return [...paths]
    .filter((p) => !BINARY.test(p) && isRegularFile(join(cwd, p)))
    .map((p) => [p, readFileSync(join(cwd, p), 'utf8')]);
}
