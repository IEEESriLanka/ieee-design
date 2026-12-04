// Shows what stops a design: the brand rules' refusals and warnings for the whole brief, and
// each treatment's own problems (layout checks, a missing logo for its ground). Every
// refusal is shown with the rule it comes from, read off the engine's message.

import { esc } from './html.js';


/**
 * Splits an engine message ("awards[0].award: prize rule, award pieces never ...") into the
 * field it is about, the rule it cites and the rest.
 * @param {string} message
 * @returns {{field: string, rule: string, text: string}}
 */
export function describe(message) {
  const m = /^([^\s:]+): (.*)$/s.exec(String(message));
  const field = m ? m[1] : '';
  const rest = m ? m[2] : String(message);
  const named = /^([a-z][a-z-]*(?: [a-z-]+)?) rule, (.*)$/is.exec(rest);
  if (named) return { field, rule: `${named[1][0].toUpperCase()}${named[1].slice(1)} rule`, text: named[2] };
  if (field === 'brief') return { field: '', rule: 'Brief format', text: rest };
  if (field === 'logo') return { field, rule: 'Logo ground', text: rest };
  if (/ needs "/.test(rest) || / needs a /.test(rest)) return { field, rule: 'Required', text: rest };
  if (field === 'photos' || field === 'awards' || field === 'partners') return { field, rule: 'Limits', text: rest };
  return { field, rule: '', text: rest };
}

function item(message, tone) {
  const d = describe(message);
  d.text = d.text.charAt(0).toUpperCase() + d.text.slice(1);
  return `<li class="issue ${tone}">${d.rule ? `<span class="rule-tag">${esc(d.rule)}</span>` : ''}${d.field ? `<code class="issue-field">${esc(d.field)}</code>` : ''}<span class="issue-text">${esc(d.text)}</span></li>`;
}

/**
 * The brief-wide panel above the previews. Refusals block every download; warnings do not.
 * @param {HTMLElement} el
 * @param {{refusals: string[], warnings: string[]}} found
 */
export function renderBriefProblems(el, { refusals, warnings }) {
  if (!refusals.length && !warnings.length) {
    el.innerHTML = '';
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const block = refusals.length
    ? `<div class="panel panel-refuse" role="group" aria-labelledby="refusals-title">
    <h2 id="refusals-title" class="panel-title">${refusals.length === 1 ? 'One thing to fix before you can download' : `${refusals.length} things to fix before you can download`}</h2>
    <ul class="issues">${refusals.map((r) => item(r, 'refuse')).join('')}</ul>
    <p class="panel-foot">Each one names the rule it comes from. <button type="button" class="link-btn" data-open-rules>Read the brand rules</button></p>
  </div>`
    : '';
  const warn = warnings.length
    ? `<div class="panel panel-warn" role="group" aria-labelledby="warnings-title">
    <h2 id="warnings-title" class="panel-title">Worth a look</h2>
    <ul class="issues">${warnings.map((w) => item(w, 'warn')).join('')}</ul>
  </div>`
    : '';
  el.innerHTML = block + warn;
}

/**
 * One treatment's status and problems, for its card, and under them what is worth a look (the
 * lines it left out to fit), which never blocks a download.
 * @param {{reasons: string[], problems: string[], warnings?: string[], downloadable: boolean, pending?: boolean}} t
 * @param {number} briefRefusals how many brief-wide refusals there are
 */
export function treatmentStatus(t, briefRefusals) {
  if (t.pending) return '<p class="status status-pending"><span class="dot" aria-hidden="true"></span>Checking the layout</p>';
  const own = [...t.reasons, ...t.problems];
  const warn = t.warnings?.length
    ? `<div class="treatment-warn" role="group" aria-label="Worth a look"><p class="treatment-warn-title">Worth a look</p><ul class="issues compact">${t.warnings.map((w) => `<li class="issue warn"><span class="issue-text">${esc(w)}</span></li>`).join('')}</ul></div>`
    : '';
  if (t.downloadable) return `<p class="status status-ok"><span class="dot" aria-hidden="true"></span>Ready to download</p>${warn}`;
  const lines = own.map((p) => `<li class="issue refuse"><span class="issue-text">${esc(p.charAt(0).toUpperCase() + p.slice(1))}</span></li>`).join('');
  const brief = briefRefusals
    ? `<li class="issue refuse"><span class="issue-text">Fix ${briefRefusals === 1 ? 'the brief problem' : `the ${briefRefusals} brief problems`} listed above</span></li>`
    : '';
  return `<p class="status status-blocked"><span class="dot" aria-hidden="true"></span>Not ready yet</p><ul class="issues compact">${lines}${brief}</ul>${warn}`;
}
