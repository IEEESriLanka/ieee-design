// Reads docs/approvals.md, the record of what Sachintha approved at full resolution. Scripts
// only read it; the rows are written by hand, exactly as the approval was given.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './catalog.mjs';

export const APPROVALS_FILE = join(ROOT, 'docs/approvals.md');
export const APPROVALS_HEADER = '| piece | profile | template | treatment | approved on | by |';

const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

/**
 * @param {string} text the file's contents
 * @returns {{piece: string, profile: string, template: string, treatment: string, approvedOn: string, by: string}[]}
 */
export function parseApprovals(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const at = lines.findIndex((l) => l.startsWith('|'));
  if (at < 0 || lines[at] !== APPROVALS_HEADER) {
    throw new Error(`approvals: the table must start with the header ${APPROVALS_HEADER}`);
  }
  if (!/^\|[\s:|-]+\|?$/.test(lines[at + 1] ?? '')) {
    throw new Error('approvals: the separator line must follow the header directly');
  }
  // Only the run of pipe lines directly under the separator is the table: a second table, a
  // pipe line in a code block or a comment further down never approves anything.
  const rows = [];
  for (const line of lines.slice(at + 2)) {
    if (!line.startsWith('|')) break;
    const c = cells(line);
    if (c.length !== 6 || c.some((x) => !x)) throw new Error(`approvals: a row needs six filled columns: ${line.trim()}`);
    rows.push({ piece: c[0], profile: c[1], template: c[2], treatment: c[3], approvedOn: c[4], by: c[5] });
  }
  return rows;
}

export const readApprovals = (file = APPROVALS_FILE) => parseApprovals(readFileSync(file, 'utf8'));

/** Approval template key: primary sample uses template; variant sample uses template-sample. */
export const approvalTemplate = (e) => (e.sample && e.sample !== e.template ? `${e.template}-${e.sample}` : e.template);

/** Whether the entry's (piece, profile, template, treatment) has a row; size is not a column. */
export const isApproved = (rows, e) =>
  rows.some((r) => r.piece === e.piece && r.profile === e.profile && r.template === approvalTemplate(e) && r.treatment === e.treatment);
