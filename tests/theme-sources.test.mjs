// Keeps the unit theme colours in accents.js tied to the sources recorded in docs/sources.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MASTER_ACCENTS, UNIT_THEME_IDS } from '../engine/profiles/ieee-master/accents.js';

function unitThemeRows() {
  const lines = readFileSync(new URL('../docs/sources.md', import.meta.url), 'utf8').split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith('## Unit themes'));
  assert.ok(start >= 0, 'docs/sources.md has a "Unit themes" section');
  const header = lines.findIndex((l, i) => i > start && l.startsWith('| Theme | Role | Hex | Official name | Source | Page |'));
  assert.ok(header >= 0, 'the Unit themes table has the expected header');
  const rows = [];
  for (let i = header + 2; i < lines.length && lines[i].startsWith('|'); i += 1) {
    const [theme, role, hex, name, source, page] = lines[i].split('|').slice(1, -1).map((c) => c.trim().replace(/`/g, ''));
    rows.push({ theme, role, hex, name, source, page });
  }
  return rows;
}

test('every unit theme colour matches docs/sources.md', () => {
  const rows = unitThemeRows();
  assert.ok(rows.length > 0);
  for (const r of rows) {
    assert.ok(UNIT_THEME_IDS.includes(r.theme), `unknown theme ${r.theme}`);
    assert.equal(MASTER_ACCENTS[r.theme][r.role], r.hex, `${r.theme} ${r.role}`);
    assert.ok(r.page && r.source && r.name, `${r.theme} ${r.role} needs a name, source and page`);
  }
});

test('every unit theme has a sourced primary and second', () => {
  const pairs = new Set(unitThemeRows().map((r) => `${r.theme}|${r.role}`));
  for (const id of UNIT_THEME_IDS) {
    for (const role of ['primary', 'second']) {
      assert.ok(pairs.has(`${id}|${role}`), `${id} ${role} has no source row`);
    }
  }
});

test('yp, sight and wie have a sourced third colour', () => {
  const pairs = new Set(unitThemeRows().map((r) => `${r.theme}|${r.role}`));
  for (const id of ['yp', 'sight', 'wie']) assert.ok(pairs.has(`${id}|third`), `${id} third has no source row`);
});
