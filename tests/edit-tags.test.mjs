// The studio editor's map from the design to the brief: every field a template draws carries
// data-edit="<brief path>" on the element that holds it, so a click on the canvas edits exactly
// that field. Paths are the rules' own (copyFields): title, speakers[0].name, highlights[1].
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPiece } from '../engine/pieces/index.js';
import { getProfile } from '../engine/profiles/index.js';
import { copyFields } from '../engine/rules.js';
import { sampleCases } from './helpers/samples.mjs';

export const EDIT_PIECES = ['flyer', 'linkedin', 'poster', 'certificate', 'slide'];

const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The words a page shows: tags, comments and the headline's binding spaces out, entities read. */
const shown = (html) => html
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;| |⁠|​/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ');
const norm = (s) => String(s).replace(/\s+/g, ' ').trim();

/** Every build of every sample of a piece, in every treatment of its profile. */
export function* builds(piece) {
  for (const c of sampleCases('/', piece)) {
    const profile = getProfile(c.profile);
    for (const t of profile.treatments[piece]?.[c.brief.template] ?? []) {
      let built;
      try {
        built = buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets });
      } catch (e) {
        // A treatment the sample cannot use (a missing logo, a date-led look without a date) is
        // refused by buildPiece itself; anything else is a broken template.
        if (e instanceof ReferenceError || e instanceof TypeError || e instanceof SyntaxError) throw e;
        continue;
      }
      yield { label: `${piece} ${c.name} ${t.id}`, brief: c.brief, assets: c.assets, html: built.html };
    }
  }
}

for (const piece of EDIT_PIECES) {
  test(`every text field a ${piece} sample draws is tagged with its brief path`, () => {
    const misses = new Set();
    for (const b of builds(piece)) {
      const text = shown(b.html);
      const fields = copyFields(b.brief).map(([p, value]) => [p, norm(value)]);
      for (const [path, v] of fields) {
        if (v.length < 2 || !text.includes(v)) continue;
        const count = (x) => text.split(x).length - 1;
        const inside = fields.filter(([p, o]) => p !== path && o.length > v.length && o.includes(v) && text.includes(o)).reduce((n, [, o]) => n + count(o) * (o.split(v).length - 1), 0);
        if (count(v) <= inside) continue;
        if (!new RegExp(` data-edit="${reEsc(path)}"`).test(b.html)) misses.add(`${b.label}: ${path} ("${v.slice(0, 30)}")`);
      }
    }
    assert.deepEqual([...misses], [], 'drawn but not tagged');
  });

  test(`every image slot a ${piece} sample draws is tagged`, () => {
    const misses = new Set();
    const need = (ok, msg) => { if (!ok) misses.add(msg); };
    for (const b of builds(piece)) {
      for (const slot of ['photo', 'background', 'qr']) {
        const src = b.assets[slot]?.src;
        if (src && b.html.includes(src)) need(new RegExp(` data-edit="${slot}"`).test(b.html), `${b.label}: ${slot}`);
      }
      (b.assets.partners ?? []).forEach((p, i) => {
        if (p?.src && b.html.includes(p.src)) need(b.html.includes(` data-edit="partners[${i}]"`), `${b.label}: partners[${i}]`);
      });
      if (/<img[^>]*class="logo/.test(b.html)) need(/ data-edit="logo"/.test(b.html), `${b.label}: logo`);
    }
    assert.deepEqual([...misses], [], 'drawn but not tagged');
  });
}

test('a tag names a real brief path, never an invented one', () => {
  const known = /^(title|accent|kicker|description|eventTitle|topic|topicLabel|awardingBody|lead|date|time|venue|cta|link|award|recipient|year|unit|unitName|partnersLabel|logo|photo|background|qr|role|name|affiliation|event|thanks|message|caption|subtitle|citation|speaker|org|headline|body|quote|tag|note)$|^(highlights|partners|photos|awards|speakers|agenda|signatures)\[\d+\](\.(name|role|affiliation|photo|award|recipient|time|item|who|image))?$|^(certificateId|issuer|subtitle|unit|eventTitle)$/;
  for (const piece of EDIT_PIECES) {
    for (const b of builds(piece)) {
      for (const [, path] of b.html.matchAll(/ data-edit="([^"]+)"/g)) assert.match(path, known, `${b.label}: unexpected tag ${path}`);
    }
  }
});
