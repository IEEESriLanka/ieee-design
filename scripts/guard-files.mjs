import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const BINARY = /\.(?:png|jpe?g|webp|gif|ico|woff2?|ttf|otf|pdf|heic|zip)$/i;

// Git-tracked text files only, as [path, content] pairs.
export function trackedTextFiles() {
  const out = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return out.split('\0').filter(Boolean).filter((p) => !BINARY.test(p)).map((p) => [p, readFileSync(p, 'utf8')]);
}
