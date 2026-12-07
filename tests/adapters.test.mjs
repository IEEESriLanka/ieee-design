// Verifies all four generated AI-tool packages (Spec Section 7.11 & Section 10):
// 1. Claude Code plugin marketplace (.claude-plugin/marketplace.json + adapters/claude-code/)
// 2. Claude.ai skill ZIPs (adapters/claude-ai/*.zip)
// 3. ChatGPT Custom GPT pack (adapters/gpt/)
// 4. Universal root AGENTS.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { checkAdapters, ROOT } from '../scripts/build-adapters.mjs';
import { findDashes } from '../scripts/dash-guard.mjs';
import { validateBriefShape } from '../engine/brief.js';
import { checkBrief } from '../engine/rules.js';
import { getProfile } from '../engine/profiles/index.js';

const readText = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const SKILL_IDS = ['ieee-graphics', 'ieee-documents', 'ieee-slides', 'ieee-web'];

test('committed adapter outputs match fresh scripts/build-adapters.mjs build with zero drift', () => {
  const diffs = checkAdapters();
  assert.deepEqual(diffs, [], 'Run `npm run build:adapters` to regenerate stale adapters');
});

test('Claude Code marketplace and plugin manifests declare ieee-design with all four skills', () => {
  const market = JSON.parse(readText('.claude-plugin/marketplace.json'));
  assert.equal(market.name, 'ieee-design');
  assert.equal(market.plugins.length, 1);
  assert.equal(market.plugins[0].name, 'ieee-design');
  assert.equal(market.plugins[0].source, './adapters/claude-code');

  const plugin = JSON.parse(readText('adapters/claude-code/.claude-plugin/plugin.json'));
  assert.equal(plugin.name, 'ieee-design');
  assert.equal(plugin.license, 'MIT');
  assert.equal(plugin.skills, './skills');

  for (const id of SKILL_IDS) {
    const skillPath = `adapters/claude-code/skills/${id}/SKILL.md`;
    assert.ok(existsSync(join(ROOT, skillPath)), `${skillPath} exists`);
    const content = readText(skillPath);
    assert.match(content, new RegExp(`^---\\nname: ${id}\\ndescription: `));
    assert.deepEqual(findDashes(content), [], `${skillPath} has zero em/en dashes`);
  }
});

test('Claude.ai skill ZIPs unzip cleanly with SKILL.md, references and LICENSE', () => {
  for (const id of SKILL_IDS) {
    const zipPath = join(ROOT, 'adapters', 'claude-ai', `${id}.zip`);
    assert.ok(existsSync(zipPath), `${id}.zip exists`);
    const files = unzipSync(readFileSync(zipPath));
    const names = Object.keys(files);
    assert.ok(names.includes(`${id}/SKILL.md`), `${id}.zip contains SKILL.md`);
    assert.ok(names.includes(`${id}/LICENSE`), `${id}.zip contains LICENSE`);
    assert.ok(names.some((n) => n.startsWith(`${id}/references/`)), `${id}.zip contains references/`);
  }
});

test('ChatGPT Custom GPT pack stays within OpenAI limits and carries republishing notes', () => {
  const instructions = readText('adapters/gpt/instructions.md');
  assert.ok(instructions.length <= 8000, `GPT instructions length (${instructions.length}) must stay <= 8000 chars`);
  assert.match(instructions, /ieee-graphics\.md/);
  assert.match(instructions, /ieee-documents\.md/);
  assert.match(instructions, /ieee-slides\.md/);
  assert.match(instructions, /ieee-web\.md/);
  assert.match(instructions, /#brief=/);
  assert.match(instructions, /#doc=/);
  assert.match(instructions, /#deck=/);
  assert.deepEqual(findDashes(instructions), []);

  const starters = JSON.parse(readText('adapters/gpt/conversation-starters.json'));
  assert.equal(starters.length, 4);
  for (const s of starters) assert.deepEqual(findDashes(s), []);

  const republish = readText('adapters/gpt/REPUBLISH.md');
  assert.match(republish, /Sachintha Wickramasinghe/);
  assert.match(republish, /Image Generation \(DALL-E\):\*\* \*\*OFF\*\*/);
  assert.deepEqual(findDashes(republish), []);

  for (const file of [
    'ieee-graphics.md',
    'ieee-documents.md',
    'ieee-slides.md',
    'ieee-web.md',
    'brief.schema.json',
    'document.schema.json',
    'deck.schema.json',
    'web-tokens.css',
    'web-reference-components.md',
  ]) {
    assert.ok(existsSync(join(ROOT, 'adapters/gpt/knowledge', file)), `GPT knowledge/${file} exists`);
  }
});

test('root AGENTS.md lists all four skills, local commands and standing rules with zero dashes', () => {
  const agents = readText('AGENTS.md');
  for (const id of SKILL_IDS) {
    assert.ok(agents.includes(`skills/${id}.md`), `AGENTS.md references skills/${id}.md`);
  }
  assert.match(agents, /npm run render/);
  assert.match(agents, /npm run check:web/);
  assert.match(agents, /npm run build:adapters/);
  assert.deepEqual(findDashes(agents), []);
});

test('all 12 launch-series briefs (6 flyers + 6 LinkedIn cards) validate cleanly with QR files and zero dashes', () => {
  const dir = join(ROOT, 'samples', 'launch-series');
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  assert.equal(files.length, 12);
  const profile = getProfile('ieee-sri-lanka-section');
  for (const file of files) {
    const raw = readFileSync(join(dir, file), 'utf8');
    assert.deepEqual(findDashes(raw), [], `${file} has zero dashes`);
    const brief = JSON.parse(raw);
    assert.equal(brief.profile, 'ieee-sri-lanka-section', file);
    assert.deepEqual(validateBriefShape(brief), { ok: true, errors: [] }, file);
    const checked = checkBrief(brief, profile);
    assert.deepEqual(checked.refusals, [], `${file} refusals`);
    if (brief.piece === 'flyer') {
      assert.ok(brief.qr && existsSync(join(dir, brief.qr)), `${file} QR image exists`);
    }
  }
});
