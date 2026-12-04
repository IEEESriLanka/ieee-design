import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Runs every guard over tracked and new untracked files; shell-agnostic so it works under any npm script shell.
let code = 0;
for (const guard of ['dash-guard.mjs', 'secret-guard.mjs']) {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL(guard, import.meta.url))], { stdio: 'inherit' });
  if (r.status !== 0) code = 1;
}
process.exitCode = code;
