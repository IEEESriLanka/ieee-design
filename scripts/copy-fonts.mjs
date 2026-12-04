// Copies the shipped faces out of the @fontsource packages into engine/fonts/ and writes
// engine/fonts.css. Run after changing engine/fonts.js or upgrading a font package:
//   node scripts/copy-fonts.mjs
// Then record the package versions in docs/sources.md.
import { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { FONTS, fontFiles, fontsCss } from '../engine/fonts.js';

const OUT = 'engine/fonts';
const pkg = (dir) => join('node_modules', '@fontsource', dir);

const wanted = new Set();
for (const f of fontFiles()) {
  const dir = dirname(f.path);
  mkdirSync(join(OUT, dir), { recursive: true });
  copyFileSync(join(pkg(dir), 'files', basename(f.path)), join(OUT, f.path));
  wanted.add(f.path);
}
for (const f of Object.values(FONTS)) {
  copyFileSync(join(pkg(f.dir), 'LICENSE'), join(OUT, f.dir, 'OFL.txt'));
  wanted.add(`${f.dir}/OFL.txt`);
}

// Anything else in engine/fonts/ is a face we no longer ship.
for (const dir of readdirSync(OUT)) {
  for (const file of readdirSync(join(OUT, dir))) {
    if (!wanted.has(`${dir}/${file}`)) {
      rmSync(join(OUT, dir, file));
      console.log(`removed ${dir}/${file}`);
    }
  }
}

writeFileSync('engine/fonts.css', fontsCss());
console.log(`copied ${wanted.size} files and wrote engine/fonts.css`);
