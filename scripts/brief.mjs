import { readFileSync } from 'node:fs';
import { briefToFragment, validateBriefShape } from '../engine/brief.js';
import { getProfile } from '../engine/profiles/index.js';
import { checkBrief } from '../engine/rules.js';

const [file] = process.argv.slice(2);
if (!file || file === '--help') {
  console.log('Usage: npm run --silent brief -- <brief.json>');
  console.log('Validates a browser brief and prints a Studio link. Use upload: placeholders for images.');
  process.exit(file ? 0 : 1);
}

try {
  const brief = JSON.parse(readFileSync(file, 'utf8'));
  const shape = validateBriefShape(brief);
  if (!shape.ok) throw new Error(shape.errors.join('\n'));
  const { refusals, warnings } = checkBrief(brief, getProfile(brief.profile));
  if (refusals.length) throw new Error(refusals.join('\n'));
  for (const warning of warnings) console.error(warning);

  const placeholder = (slot) => typeof slot === 'string' && slot.startsWith('upload:');
  const images = [
    brief.logo, brief.photo, brief.qr, ...brief.logos ?? [], ...brief.photos ?? [], ...brief.partners ?? [],
    ...(brief.speakers ?? []).map((speaker) => speaker.photo),
    ...(brief.signatures ?? []).map((signer) => signer.image),
  ];
  if (images.some((slot) => slot !== undefined && !placeholder(slot))) {
    throw new Error('Replace every image path with an upload: placeholder before making a shareable link.');
  }
  console.log('https://design.ieee.lk/studio/' + briefToFragment(brief));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
