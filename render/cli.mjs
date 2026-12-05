// npm run render -- <brief.json> [--treatment <id>] [--story | --both] [--vector-pdf] [--build]
// Parses the arguments and prints the paths; the work is in render.mjs.
import { renderBrief } from './render.mjs';

const USAGE = `Usage: npm run render -- <brief.json> [options]

Renders the brief with the built studio into output/<date>-<name>/: one PNG per treatment
(and, for an A4 poster or a certificate, the studio's 300 dpi PDF) and options.png, a sheet
of all of them.
Image paths in the brief resolve relative to it.

Options:
  --treatment <id>  render one treatment only
  --story           flyer: story size (1080 x 1920) instead of post (1080 x 1350)
  --both            flyer: post and story
  --vector-pdf      also write a vector PDF with selectable text, <name>-vector.pdf (print
                    pieces only; ignored for flyers, LinkedIn cards and slide covers)
  --build           rebuild the studio first (otherwise only when dist/ is missing or stale)`;

function parse(argv) {
  const opts = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--treatment') {
      opts.treatment = argv[++i];
      if (!opts.treatment || opts.treatment.startsWith('--')) throw new Error('--treatment needs a treatment id');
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
