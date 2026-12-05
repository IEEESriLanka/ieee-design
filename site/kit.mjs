import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync } from 'fflate';

const read = (path) => readFileSync(new URL(path, import.meta.url));

export function writeGraphicsKit(outDir) {
  const skill = read('../skills/ieee-graphics.md');
  const [, header, body] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(skill.toString('utf8'));
  const selected = header.split(/\r?\n/).filter((line) => /^(name|description): /.test(line));
  const native = Buffer.from('---\n' + selected.join('\n') + '\n---\n' + body);
  const folder = join(outDir, 'kit');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'ieee-graphics.md'), skill);
  writeFileSync(join(folder, 'ieee-graphics.zip'), zipSync({
    'ieee-graphics/SKILL.md': native,
    'ieee-graphics/references/brief.schema.json': read('../engine/brief.schema.json'),
    'ieee-graphics/LICENSE': read('../LICENSE'),
  }));
}
