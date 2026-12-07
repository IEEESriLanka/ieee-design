import { readFileSync } from 'node:fs';
import { briefToFragment, validateBriefShape } from '../engine/brief.js';
import { deckToFragment, isDeckMarkdown, parseDeck, validateDeckShape } from '../engine/deck.js';
import { documentToFragment, markdownImageRefs, parseDocument, validateDocumentShape } from '../engine/document.js';
import { checkDocument } from '../engine/documents/rules.js';
import { getProfile } from '../engine/profiles/index.js';
import { checkBrief } from '../engine/rules.js';

const [file] = process.argv.slice(2);
if (!file || file === '--help') {
  console.log('Usage: npm run --silent brief -- <brief.json|document.md>');
  console.log('Validates a browser brief or Markdown document and prints a Studio link. Use upload: placeholders for images.');
  process.exit(file ? 0 : 1);
}

const slotSrc = (slot) => (typeof slot === 'string' ? slot : slot && typeof slot === 'object' ? slot.src : undefined);
const isPlaceholder = (slot) => {
  const s = slotSrc(slot);
  return typeof s === 'string' && s.startsWith('upload:');
};

try {
  const raw = readFileSync(file, 'utf8');
  if (isDeckMarkdown(raw)) {
    const parsed = parseDeck(raw);
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const shape = validateDeckShape(parsed.deck);
    if (!shape.ok) throw new Error(shape.errors.join('\n'));
    const deck = parsed.deck;
    const images = [
      deck.logo, deck.qr, ...deck.logos ?? [], ...deck.partners ?? [],
      ...(deck.speakers ?? []).map((s) => s.photo),
      ...Object.values(deck.images ?? {}),
      ...(deck.slides ?? []).flatMap((s) => [s.image, s.qr, ...(s.people ?? []).map((p) => p.photo)]),
    ];
    const nonPlaceholder = (slot) => {
      if (slot === undefined) return false;
      const s = slotSrc(slot);
      return !(typeof s === 'string' && (s.startsWith('upload:') || s.startsWith('slot:')));
    };
    if (images.some(nonPlaceholder)) {
      throw new Error('Replace every image path with an upload: or slot: placeholder before making a shareable link.');
    }
    console.log('https://design.ieee.lk/studio/' + deckToFragment(raw));
  } else if (file.toLowerCase().endsWith('.md') || raw.startsWith('---')) {
    const parsed = parseDocument(raw);
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const shape = validateDocumentShape(parsed.doc);
    if (!shape.ok) throw new Error(shape.errors.join('\n'));
    const doc = parsed.doc;
    const { refusals, warnings } = checkDocument(doc, getProfile(doc.profile));
    if (refusals.length) throw new Error(refusals.join('\n'));
    for (const warning of warnings) console.error(warning);
    const images = [
      doc.logo, doc.coverImage, ...doc.logos ?? [], ...doc.partners ?? [],
      ...(doc.signatures ?? []).map((s) => s.image),
      ...(doc.speakers ?? []).map((s) => s.photo),
      ...Object.values(doc.images ?? {}),
    ];
    const inlineNonPlaceholder = markdownImageRefs(doc.body).some((r) => !r.isUpload && !r.slotKey);
    if (inlineNonPlaceholder || images.some((slot) => slot !== undefined && !isPlaceholder(slot))) {
      throw new Error('Replace every image path with an upload: placeholder before making a shareable link.');
    }
    console.log('https://design.ieee.lk/studio/' + documentToFragment(raw));
  } else {
    const brief = JSON.parse(raw);
    const shape = validateBriefShape(brief);
    if (!shape.ok) throw new Error(shape.errors.join('\n'));
    const { refusals, warnings } = checkBrief(brief, getProfile(brief.profile));
    if (refusals.length) throw new Error(refusals.join('\n'));
    for (const warning of warnings) console.error(warning);

    const images = [
      brief.logo, brief.photo, brief.qr, brief.background, ...brief.logos ?? [], ...brief.photos ?? [], ...brief.partners ?? [],
      ...(brief.speakers ?? []).map((speaker) => speaker.photo),
      ...(brief.signatures ?? []).map((signer) => signer.image),
    ];
    if (images.some((slot) => slot !== undefined && !isPlaceholder(slot))) {
      throw new Error('Replace every image path with an upload: placeholder before making a shareable link.');
    }
    console.log('https://design.ieee.lk/studio/' + briefToFragment(brief));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
