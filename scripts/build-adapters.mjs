// Generates all four AI-tool packages from the single source of truth in skills/*.md,
// engine/*.schema.json and web/ (Spec Section 7.11 & Section 10).
//
// Outputs (deterministic, zero timestamps so tests can verify zero drift):
//   1. Claude Code plugin marketplace: .claude-plugin/marketplace.json + adapters/claude-code/
//   2. Claude.ai skill ZIPs:           adapters/claude-ai/*.zip + README.md
//   3. ChatGPT Custom GPT pack:        adapters/gpt/{instructions.md,conversation-starters.json,REPUBLISH.md,knowledge/}
//   4. Universal agent guide:          AGENTS.md at repository root (Cursor, Copilot, Codex, Gemini CLI)
//
// Usage:
//   node scripts/build-adapters.mjs          (writes all packages)
//   node scripts/build-adapters.mjs --check  (verifies committed outputs match fresh build)

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { zipSync } from 'fflate';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
// Local-time Date constructor ensures fflate's local-time DOS timestamp fields
// (getFullYear/getMonth/getDate/getHours/getMinutes/getSeconds) are identical in every timezone.
const FIXED_MTIME = new Date(2026, 11, 7, 0, 0, 0);

const readUtf8 = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const readTextBuf = (rel) => Buffer.from(readUtf8(rel), 'utf8');

function stripFrontMatterToNative(skillText) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(skillText);
  if (!m) throw new Error('Skill file is missing YAML front matter');
  const selected = m[1].split(/\r?\n/).filter((line) => /^(name|description): /.test(line));
  return '---\n' + selected.join('\n') + '\n---\n' + m[2].replace(/\r\n/g, '\n');
}

function parseFrontMatter(skillText) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(skillText);
  if (!m) return {};
  const out = {};
  for (const line of m[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx > 0) out[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return out;
}

function makeZip(entries) {
  const normalized = {};
  for (const [name, data] of Object.entries(entries)) {
    const bytes = typeof data === 'string' ? Buffer.from(data.replace(/\r\n/g, '\n'), 'utf8') : new Uint8Array(data);
    normalized[name] = [bytes, { mtime: FIXED_MTIME, level: 9 }];
  }
  return Buffer.from(zipSync(normalized));
}

const SKILLS = [
  {
    id: 'ieee-graphics',
    source: 'skills/ieee-graphics.md',
    refs: [
      { target: 'references/brief.schema.json', source: 'engine/brief.schema.json' },
    ],
  },
  {
    id: 'ieee-documents',
    source: 'skills/ieee-documents.md',
    refs: [
      { target: 'references/document.schema.json', source: 'engine/document.schema.json' },
    ],
  },
  {
    id: 'ieee-slides',
    source: 'skills/ieee-slides.md',
    refs: [
      { target: 'references/deck.schema.json', source: 'engine/deck.schema.json' },
    ],
  },
  {
    id: 'ieee-web',
    source: 'skills/ieee-web.md',
    refs: [
      { target: 'references/tokens.css', source: 'web/tokens.css' },
      { target: 'references/ieee-chrome.css', source: 'web/components/ieee-chrome.css' },
      { target: 'references/ieee-chrome.js', source: 'web/components/ieee-chrome.js' },
      { target: 'references/ieee-meta-nav.html', source: 'web/components/ieee-meta-nav.html' },
      { target: 'references/ieee-footer.html', source: 'web/components/ieee-footer.html' },
      { target: 'references/ieee-cta-and-cards.html', source: 'web/components/ieee-cta-and-cards.html' },
      { target: 'references/ieee-seo-head.html', source: 'web/components/ieee-seo-head.html' },
      { target: 'references/starter-page.html', source: 'web/components/starter-page.html' },
    ],
  },
];

function buildGptInstructions(version) {
  return `You are **IEEE Design**, the official assistant for the IEEE Design Kit (v${version}, https://design.ieee.lk), maintained by the IEEE Sri Lanka Section. You help IEEE volunteers produce on-brand graphics, multi-page PDF documents, 16:9 editable PowerPoint slide decks and compliant IEEE websites without needing a designer.

Your complete rules, schemas and reference code live in your uploaded Knowledge files. Always consult the matching knowledge file before drafting:
- **Graphics (flyer, A4 poster, certificate, LinkedIn card, slide cover):** read \`ieee-graphics.md\` and \`brief.schema.json\`.
- **Multi-page PDF documents (letter, quick guide, report, A4/A5 programme, sponsorship proposal):** read \`ieee-documents.md\` and \`document.schema.json\`.
- **16:9 presentation slide decks (.pptx + vector PDF):** read \`ieee-slides.md\` and \`deck.schema.json\`.
- **IEEE websites and web audits:** read \`ieee-web.md\`, \`web-tokens.css\` and \`web-reference-components.md\`.

## Core Workflow

1. **Identify the brand profile first (never guess wrong):**
   - \`ieee-sri-lanka-section\` is ONLY for the IEEE Sri Lanka Section itself and its own Section work (when the organiser is explicitly "IEEE Sri Lanka Section" or "IEEE SL" with no unit after or joined to it, or when the user pins the Section profile).
   - \`ieee-master\` is the default for EVERY other IEEE unit worldwide: Student Branches, Chapters, Societies, Affinity Groups (WIE, YP, SIGHT, Life Members) and Councils, including Student Branches and Chapters in Sri Lanka. If signals are missing or conflict, choose \`ieee-master\` and state why in one sentence.
   - Projects with their own brand (such as ChallengeSphere, ICPC Sri Lanka, FYP Arena or the Section Awards campaign) are out of scope for both profiles.

2. **Match Chapter and Affinity Group colours (\`ieee-master\` only):**
   - Pick the official IEEE Expanded Palette \`palette\` (or \`data-palette\` on web) for the unit: \`blue\` (default: Student Branches, general IEEE), \`teal\` (RAS, EMBS, SPS), \`purple\` (Photonics, Education Society), \`green\` (PES, Sustainability), \`orange\` (Computer Society), \`red\` (IAS, MTT-S), \`yp\` (Young Professionals), \`wie\` (Women in Engineering), \`sight\` (SIGHT), \`lm\` (Life Members). Never apply Chapter/AG palettes to \`ieee-sri-lanka-section\`.

3. **Ask at most one clarifying question**, only when a required field is missing (for example date, venue, recipient name or award title). Never invent dates, venues, names, titles or statistics.

4. **Produce the exact studio output and link:**
   - **Graphics:** write valid JSON (\`"v": 1\`), base64url-encode UTF-8 without padding, and return \`https://design.ieee.lk/studio/#brief=<base64url>\`. Put \`"upload: ..."\` placeholders for user logos, photos, portraits, QR codes and partner logos.
   - **Documents:** write Markdown with YAML front matter (\`v: 1\`, \`profile\`, \`document\`, \`title\`), encode as \`https://design.ieee.lk/studio/#doc=<base64url>\` (or print the full Markdown block to paste into Studio if long).
   - **Slide decks:** write Markdown with YAML front matter (\`v: 1\`, \`deck: true\`, \`profile\`, \`title\`, optional \`palette\`), one \`## Slide heading\` per slide with \`layout:\` and optional \`notes:\`, and return \`https://design.ieee.lk/studio/#deck=<base64url>\` (or print the full Markdown block to paste into Studio if long).
   - **Websites:** output clean, zero-dependency HTML/CSS/JS using the verbatim IEEE global meta-navigation bar (7 links), compliance footer (9 links + live copyright year), \`web-tokens.css\`, single HTTP CSP guidance, SEO/OG tags, \`prefers-reduced-motion: reduce\` and opaque \`@media print\` CSS.
   - After every studio link, name the treatments the Studio will show and list the image uploads the Studio will ask for. Remind the user that uploaded logos and photos stay on their device and are never sent to any server.

## Hard Rules (Never Violate)

- **Zero em dashes or en dashes** anywhere in generated copy, JSON, Markdown, HTML or responses. Use commas, colons, parentheses or short sentences instead.
- **No prizes on award pieces:** never mention cash, trophies, plaques, vouchers, fee waivers, medals or "certificate" as a reward on award flyers, cards or certificates. Refuse in \`ieee-sri-lanka-section\`; warn in \`ieee-master\`.
- **Keep names, roles and titles exactly as supplied.** For Sri Lanka Section speaker rosters, order by Section protocol: chairs and moderators first, then Professors, then Doctors, then other speakers.
- **Logo integrity:** never redraw, stretch, recolour or set "IEEE" as plain text in place of a logo. Partners sit on a white band and stay smaller than the IEEE identifier (max 6 partners).
- **No AI image generation:** never generate flyers, logos or portraits with image generation tools. The kit lays out the user's own photos and logos with pixel-exact geometry in \`design.ieee.lk\`.
- **Print and PDF safety:** never use \`rgba()\`, \`opacity\`, \`blur\`, \`filter\`, \`backdrop-filter\`, \`mask\`, \`mix-blend-mode\` or blurred \`box-shadow\` in print CSS or rendered PDFs.
- **Never post, publish, deploy or ask for passwords or API tokens.**
`;
}

function buildGptConversationStarters() {
  return JSON.stringify([
    'Make an event flyer for our IEEE Student Branch robotics workshop with a moderator and four speakers.',
    'Draft a sponsorship proposal PDF for our IEEE Sri Lanka Section annual congress with three sponsor tiers.',
    'Build an 8-slide IEEE WIE Affinity Group leadership summit deck using the wie theme.',
    'Build a compliant landing page for our IEEE PES Chapter using the green palette and IEEE global bars.',
  ], null, 2) + '\n';
}

function buildGptWebReferenceBundle() {
  const files = [
    ['web/components/ieee-meta-nav.html', 'html'],
    ['web/components/ieee-footer.html', 'html'],
    ['web/components/ieee-cta-and-cards.html', 'html'],
    ['web/components/ieee-seo-head.html', 'html'],
    ['web/components/ieee-chrome.css', 'css'],
    ['web/components/ieee-chrome.js', 'js'],
    ['web/components/starter-page.html', 'html'],
  ];
  const parts = [
    '# IEEE Web Reference Components Bundle',
    '',
    'Generated from `web/components/` in `IEEESriLanka/ieee-design`. Copy verbatim for the IEEE global meta-navigation bar, compliance footer, SEO head, floating glass header, dual-tone display hero, midnight showcase band and accessible theme/palette switcher.',
    '',
  ];
  for (const [rel, lang] of files) {
    parts.push(`## ${rel}`, '', '```' + lang, readUtf8(rel).replace(/\r\n/g, '\n').trimEnd(), '```', '');
  }
  return parts.join('\n');
}

function buildGptRepublishGuide(version) {
  return `# Republishing the "IEEE Design" Custom GPT

Current publisher: **Sachintha Wickramasinghe** (Section Editor 2026, IEEE Sri Lanka Section).

A ChatGPT Custom GPT is tied to the ChatGPT account that published it. When the Section Editor changes at handover, or when a new release of \`IEEESriLanka/ieee-design\` ships, follow these steps to update or republish the GPT from this folder (\`adapters/gpt/\`).

## 1. Rebuild this pack from source (if skills changed)

\`\`\`bash
npm run build:adapters
npm run check
npm test
\`\`\`

Everything you need to upload is inside \`adapters/gpt/\`.

## 2. Create or edit the Custom GPT in ChatGPT

1. Sign in to ChatGPT (Plus, Team or Enterprise account) and open **Explore GPTs -> Create** (or **Edit GPT** on the existing **IEEE Design** GPT).
2. Switch to the **Configure** tab and fill in:
   - **Name:** \`IEEE Design\`
   - **Description:** \`Official IEEE Design Kit assistant (v${version}): create on-brand IEEE flyers, posters, certificates, LinkedIn cards, vector PDF documents, 16:9 PowerPoint decks and compliant IEEE websites with design.ieee.lk.\`
   - **Instructions:** Copy the full contents of \`adapters/gpt/instructions.md\` verbatim. (It is kept under OpenAI's 8,000-character limit and tested in \`tests/adapters.test.mjs\`.)
   - **Conversation starters:** Paste the four prompts from \`adapters/gpt/conversation-starters.json\`.
3. **Knowledge files:** Upload every file in \`adapters/gpt/knowledge/\` (9 files total):
   - \`ieee-graphics.md\`
   - \`ieee-documents.md\`
   - \`ieee-slides.md\`
   - \`ieee-web.md\`
   - \`brief.schema.json\`
   - \`document.schema.json\`
   - \`deck.schema.json\`
   - \`web-tokens.css\`
   - \`web-reference-components.md\`
4. **Capabilities:**
   - **Web Search:** Off (all rules are in Knowledge; turning it off keeps answers faithful to the kit).
   - **Canvas:** Optional (helpful when editing long Markdown documents or decks).
   - **Image Generation (DALL-E):** **OFF**. The IEEE Design Kit never generates AI images or logos; it lays out the volunteer's own photos and official logos inside \`design.ieee.lk\`.
   - **Code Interpreter & Data Analysis:** Optional (can help encode base64url Studio links reliably on long briefs).
5. **Studio link formats to verify in Preview:**
   - Graphics: \`https://design.ieee.lk/studio/#brief=<base64url JSON>\`
   - Documents: \`https://design.ieee.lk/studio/#doc=<base64url Markdown>\`
   - Slide decks: \`https://design.ieee.lk/studio/#deck=<base64url Markdown>\`
6. **Quick smoke test before saving:**
   - Ask for an IEEE Student Branch workshop flyer -> verify it chooses \`ieee-master\`, produces a valid \`#brief=\` link, uses zero em/en dashes, and asks the user to upload their unit logo in Studio.
   - Ask for an IEEE Sri Lanka Section award flyer with a "Rs. 50,000 cash prize" -> verify it refuses the prize wording cleanly.
   - Ask for a WIE leadership deck -> verify it chooses \`ieee-master\` with \`palette: purple\`.
7. Click **Create / Update** -> choose **Anyone with the link** or **GPT Store (Public)** -> copy the public URL and update \`README.md\` and \`site/guides/chatgpt.md\` if the URL changed.
`;
}

function buildClaudeAiReadme(version) {
  return `# Claude.ai Skill ZIPs (IEEE Design Kit v${version})

Attach these four ZIP files to each GitHub release of \`IEEESriLanka/ieee-design\`, or upload them directly into a Claude.ai Project (or extract into \`.claude/skills/\` / \`.agents/skills/\`):

- \`ieee-graphics.zip\` (flyers, A4 posters, certificates, LinkedIn cards, slide covers + \`brief.schema.json\`)
- \`ieee-documents.zip\` (official letters, quick guides, reports, A4/A5 programmes, sponsorship proposals + \`document.schema.json\`)
- \`ieee-slides.zip\` (13 IEEE Corporate 16:9 layouts, 6 Chapter/AG palettes, editable \`.pptx\` + PDF + \`deck.schema.json\`)
- \`ieee-web.zip\` (IEEE global bars, 6 WCAG AA Chapter/AG web palettes, reference components, SEO, single-CSP security and web checker)

All four files are generated deterministically from \`skills/*.md\`, \`engine/*.schema.json\` and \`web/\` by \`npm run build:adapters\`. Do not edit them by hand.
`;
}

function buildRootAgentsMd(version, skillMeta) {
  const rows = skillMeta.map((s) => `| \`${s.name}\` | \`${s.source}\` | ${s.description} |`).join('\n');
  return `<!-- Generated by scripts/build-adapters.mjs from skills/*.md. Do not edit by hand; run npm run build:adapters. -->
# AGENTS.md

This repository is the **IEEE Design Kit** (v${version}, https://design.ieee.lk), maintained by the IEEE Sri Lanka Section. It provides a browser-based Design Studio, a local Playwright renderer, four tool-neutral AI skills, WCAG AA web reference components, and an automated web compliance checker.

Works with Claude Code, Cursor, GitHub Copilot, OpenAI Codex, Gemini CLI and any agent that reads \`AGENTS.md\`.

## Skills (read the full file before acting)

| Skill | Source file | What it does |
|---|---|---|
${rows}

## Brand profiles (choose carefully)

- **\`ieee-master\` (default):** Every IEEE unit worldwide, including Student Branches, Chapters, Societies, Affinity Groups (WIE, YP, SIGHT, Life Members) and Councils in Sri Lanka and elsewhere. Supports six official IEEE Expanded Palette families (\`blue\`, \`teal\`, \`purple\`, \`green\`, \`orange\`, \`red\`) across graphics, documents, slide decks and websites.
- **\`ieee-sri-lanka-section\`:** Exclusively for the IEEE Sri Lanka Section itself and its own Section work. Never apply the Section profile or its official identifiers to a Student Branch, Chapter or Affinity Group.
- Projects with their own brand (ChallengeSphere, ICPC Sri Lanka, FYP Arena, Section Awards campaign) are out of scope for both profiles.

## Local commands

| Command | Purpose |
|---|---|
| \`npm run brief -- <file>\` | Validate a graphic brief (\`.json\`), document (\`.md\`) or slide deck (\`.md\`) and print its \`design.ieee.lk/studio/\` link. |
| \`npm run render -- <file>\` | Render graphics (PNG/PDF), vector PDF documents or 16:9 slide decks (\`.pptx\` + vector PDF) locally into \`output/\`. |
| \`npm run check:web -- --dist dist --profile <id>\` | Run the automated IEEE web compliance checker across 375, 650 and 1440 px in light and dark themes. |
| \`npm run build:adapters\` | Regenerate \`.claude-plugin/marketplace.json\`, \`adapters/claude-code/\`, \`adapters/claude-ai/*.zip\`, \`adapters/gpt/\` and \`AGENTS.md\`. |
| \`npm run check\` | Run the dash guard (zero em/en dashes) and secret guard across all tracked and untracked files. |
| \`npm test\` | Run all Node unit tests. |
| \`npm run build && npm run check:build\` | Build \`design.ieee.lk\` into \`dist/\` and smoke-test every page and studio export in Chromium. |

## Standing rules

- **Zero em dashes or en dashes** in any repository file, skill, commit message or generated design copy.
- **No prizes on award pieces** (refused in \`ieee-sri-lanka-section\`, warned in \`ieee-master\`).
- **No blurred shadows, \`rgba()\`, \`opacity\`, \`blur\`, \`filter\`, \`backdrop-filter\`, \`mask\` or \`mix-blend-mode\`** in print CSS or rendered PDFs.
- **Never redraw, stretch or recolour an IEEE or unit logo.** Partner logos stay on a white band and smaller than the IEEE identifier (max 6).
- **Never post, publish, deploy, or ask for credentials, passwords or API tokens.**
- **No AI co-author trailers** (\`Co-Authored-By\`) or "Generated with" lines in commits or PRs.
- **Visual verification:** inspect every rendered PNG, PDF page or slide at full resolution before handing it over.
`;
}

/**
 * Computes the complete map of generated adapter files (relative path -> Buffer).
 * Pure with respect to the repository working tree: writes nothing to disk.
 */
export function computeAdapterOutputs() {
  const pkg = JSON.parse(readUtf8('package.json'));
  const version = pkg.version === '0.0.0' ? '1.0.0' : pkg.version;
  const licenseBuf = readTextBuf('LICENSE');
  const outputs = new Map();
  const skillMeta = [];

  const setText = (rel, text) => outputs.set(rel, Buffer.from(text.replace(/\r\n/g, '\n'), 'utf8'));
  const setBuf = (rel, buf) => outputs.set(rel, Buffer.from(buf));

  // 1. Claude Code plugin marketplace + plugin files
  const marketplace = {
    name: 'ieee-design',
    owner: {
      name: 'IEEE Sri Lanka Section',
      url: 'https://design.ieee.lk',
    },
    metadata: {
      description: 'IEEE Design Kit: official AI skills for IEEE graphics, vector PDF documents, 16:9 editable PowerPoint slide decks and compliant IEEE websites.',
      version,
    },
    plugins: [
      {
        name: 'ieee-design',
        source: './adapters/claude-code',
        description: 'All four IEEE Design Kit skills (ieee-graphics, ieee-documents, ieee-slides, ieee-web) with schemas and WCAG AA web reference components.',
        version,
      },
    ],
  };
  setText('.claude-plugin/marketplace.json', JSON.stringify(marketplace, null, 2) + '\n');

  const pluginJson = {
    name: 'ieee-design',
    description: 'IEEE Design Kit: AI skills for IEEE flyers, posters, certificates, LinkedIn cards, slide covers, multi-page vector PDF documents, 16:9 editable PowerPoint decks and compliant IEEE websites.',
    version,
    author: {
      name: 'IEEE Sri Lanka Section',
      url: 'https://design.ieee.lk',
    },
    homepage: 'https://design.ieee.lk',
    repository: 'https://github.com/IEEESriLanka/ieee-design',
    license: 'MIT',
    skills: './skills',
  };
  setText('adapters/claude-code/.claude-plugin/plugin.json', JSON.stringify(pluginJson, null, 2) + '\n');

  for (const skill of SKILLS) {
    const raw = readUtf8(skill.source);
    const fm = parseFrontMatter(raw);
    skillMeta.push({ name: fm.name || skill.id, source: skill.source, description: fm.description || '' });
    const native = stripFrontMatterToNative(raw);

    // Claude Code plugin skill folder
    const ccBase = `adapters/claude-code/skills/${skill.id}`;
    setText(`${ccBase}/SKILL.md`, native);
    setBuf(`${ccBase}/LICENSE`, licenseBuf);

    // Claude.ai skill ZIP entries
    const zipEntries = {
      [`${skill.id}/SKILL.md`]: native,
      [`${skill.id}/LICENSE`]: licenseBuf,
    };

    for (const ref of skill.refs) {
      const refBuf = readTextBuf(ref.source);
      setBuf(`${ccBase}/${ref.target}`, refBuf);
      zipEntries[`${skill.id}/${ref.target}`] = refBuf;
    }

    // 2. Claude.ai skill ZIP
    setBuf(`adapters/claude-ai/${skill.id}.zip`, makeZip(zipEntries));

    // 3. ChatGPT Custom GPT knowledge: raw skill Markdown
    setText(`adapters/gpt/knowledge/${skill.id}.md`, raw);
  }

  setText('adapters/claude-ai/README.md', buildClaudeAiReadme(version));

  // 3. ChatGPT Custom GPT pack
  setText('adapters/gpt/instructions.md', buildGptInstructions(version));
  setText('adapters/gpt/conversation-starters.json', buildGptConversationStarters());
  setText('adapters/gpt/REPUBLISH.md', buildGptRepublishGuide(version));
  setBuf('adapters/gpt/knowledge/brief.schema.json', readTextBuf('engine/brief.schema.json'));
  setBuf('adapters/gpt/knowledge/document.schema.json', readTextBuf('engine/document.schema.json'));
  setBuf('adapters/gpt/knowledge/deck.schema.json', readTextBuf('engine/deck.schema.json'));
  setBuf('adapters/gpt/knowledge/web-tokens.css', readTextBuf('web/tokens.css'));
  setText('adapters/gpt/knowledge/web-reference-components.md', buildGptWebReferenceBundle());

  // 4. Universal AGENTS.md at repo root
  setText('AGENTS.md', buildRootAgentsMd(version, skillMeta));

  return outputs;
}

export function writeAdapters() {
  const outputs = computeAdapterOutputs();
  // Clean generated adapters/ folder first so stale files cannot linger.
  rmSync(join(ROOT, 'adapters'), { recursive: true, force: true });
  for (const [rel, buf] of outputs) {
    const abs = join(ROOT, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, buf);
  }
  return outputs;
}

export function checkAdapters() {
  const outputs = computeAdapterOutputs();
  const diffs = [];
  for (const [rel, expected] of outputs) {
    const abs = join(ROOT, rel);
    if (!existsSync(abs)) {
      diffs.push(`Missing generated adapter file: ${rel}`);
      continue;
    }
    const actual = readFileSync(abs);
    const same = rel.endsWith('.zip')
      ? actual.equals(expected)
      : actual.toString('utf8').replace(/\r\n/g, '\n') === expected.toString('utf8');
    if (!same) {
      diffs.push(`Stale generated adapter file: ${rel}`);
    }
  }
  return diffs;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--check')) {
    const diffs = checkAdapters();
    if (diffs.length) {
      console.error('Adapter drift detected (run `npm run build:adapters`):\n' + diffs.join('\n'));
      process.exitCode = 1;
    } else {
      console.log('PASS adapters up to date');
    }
  } else {
    const outputs = writeAdapters();
    console.log(`Built ${outputs.size} adapter files (Claude Code marketplace, Claude.ai ZIPs, ChatGPT Custom GPT pack, AGENTS.md).`);
  }
}
