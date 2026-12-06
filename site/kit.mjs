import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync } from 'fflate';

const read = (path) => readFileSync(new URL(path, import.meta.url));

function stripFrontMatterToNative(skillBuf) {
  const [, header, body] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(skillBuf.toString('utf8'));
  const selected = header.split(/\r?\n/).filter((line) => /^(name|description): /.test(line));
  return Buffer.from('---\n' + selected.join('\n') + '\n---\n' + body);
}

export function writeDocumentsKit(outDir) {
  const skill = read('../skills/ieee-documents.md');
  const native = stripFrontMatterToNative(skill);
  const folder = join(outDir, 'kit');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'ieee-documents.md'), skill);
  writeFileSync(join(folder, 'ieee-documents.zip'), zipSync({
    'ieee-documents/SKILL.md': native,
    'ieee-documents/references/document.schema.json': read('../engine/document.schema.json'),
    'ieee-documents/LICENSE': read('../LICENSE'),
  }));
}

export function writeSlidesKit(outDir) {
  const skill = read('../skills/ieee-slides.md');
  const native = stripFrontMatterToNative(skill);
  const folder = join(outDir, 'kit');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'ieee-slides.md'), skill);
  writeFileSync(join(folder, 'ieee-slides.zip'), zipSync({
    'ieee-slides/SKILL.md': native,
    'ieee-slides/references/deck.schema.json': read('../engine/deck.schema.json'),
    'ieee-slides/LICENSE': read('../LICENSE'),
  }));
}

export function writeGraphicsKit(outDir) {
  const skill = read('../skills/ieee-graphics.md');
  const native = stripFrontMatterToNative(skill);
  const folder = join(outDir, 'kit');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'ieee-graphics.md'), skill);
  writeFileSync(join(folder, 'ieee-graphics.zip'), zipSync({
    'ieee-graphics/SKILL.md': native,
    'ieee-graphics/references/brief.schema.json': read('../engine/brief.schema.json'),
    'ieee-graphics/LICENSE': read('../LICENSE'),
  }));
  writeDocumentsKit(outDir);
  writeSlidesKit(outDir);
}
