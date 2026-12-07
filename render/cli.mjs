// npm run render -- <brief.json | document.md | deck.md> [--treatment <id>] [--story | --both] [--paper a4|a5] [--vector-pdf] [--build]
// Parses the arguments and prints the paths; the work is in render.mjs.
import { renderBrief } from './render.mjs';

const USAGE = `Usage: npm run render -- <brief.json | document.md | deck.md> [options]

Renders a graphic brief (.json), multi-page document (.md) or slide deck (.md with deck: true)
with the built studio into output/<date>-<name>/:
  - Graphic briefs: one PNG per treatment (plus 300 dpi PDF for posters/certificates) and options.png.
  - Documents (.md): one selectable-text vector PDF per treatment and options.png.
  - Slide decks (.md with deck: true): editable .pptx + 16:9 vector .pdf per theme and options.png.
Image paths resolve relative to the brief, document or deck file.

Options:
  --treatment <id>  render one treatment only
  --story           flyer: story size (1080 x 1920) instead of post (1080 x 1350)
  --both            flyer: post and story
  --paper <a4|a5>   document: paper size (a5 is supported for programme)
  --vector-pdf      graphic print pieces: also write a vector PDF (<name>-vector.pdf)
  --build           rebuild the studio first (otherwise only when dist/ is missing or stale)`;

function parse(argv) {
  const opts = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--treatment') {
      opts.treatment = argv[++i];
      if (!opts.treatment || opts.treatment.startsWith('--')) throw new Error('--treatment needs a treatment id');
    } else if (a === '--paper') {
      opts.paper = argv[++i];
      if (!opts.paper || opts.paper.startsWith('--')) throw new Error('--paper needs a paper size (a4 or a5)');
    } else if (a === '--story') opts.story = true;
    else if (a === '--both') opts.both = true;
    else if (a === '--vector-pdf') opts.vectorPdf = true;
    else if (a === '--build') opts.build = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else positional.push(a);
  }
  if (!opts.help && positional.length !== 1) throw new Error('give exactly one brief file');
  return { brief: positional[0], opts };
}

try {
  const { brief, opts } = parse(process.argv.slice(2));
  if (opts.help) {
    console.log(USAGE);
  } else {
    const files = await renderBrief(brief, { ...opts, log: (m) => console.log(m) });
    console.log(`\n${files.length} files:\n${files.map((f) => `  ${f}`).join('\n')}`);
  }
} catch (e) {
  console.error(`render: ${e instanceof Error ? e.message : e}`);
  console.error(`\n${USAGE}`);
  process.exitCode = 1;
}
