// Programme / Agenda document type (A4 and A5 portrait) in both profiles.
// Cover sheet, grouped session timetable (repeats <thead> cleanly across page breaks),
// speaker directory cards (ExCom gradient cut-outs in Section; circular frames in Master),
// venue / logistics Markdown notes, organiser contacts, and optional white partner band.

import { compileDocumentMarkdown } from '../markdown.js';
import {
  coverVisual, docLogo, docPartnerBand, esc, headline,
  runningFooterTemplate, runningHeaderTemplate, speakerDirectoryCard, wholeDate,
} from '../parts.js';

function coverSheet(ctx) {
  const { doc, profile, ground, paper } = ctx;
  const isDark = ground === 'dark';
  const isA5 = paper.id === 'a5';
  const toneKey = isDark ? (profile.id === 'ieee-sri-lanka-section' ? 'navy' : 'darkBlue') : 'light';
  const idSlot = docLogo(ctx, isA5 ? { width: 190, height: 38, cls: 'doc-logo cover-logo' } : { width: 280, height: 52, cls: 'doc-logo cover-logo' });
  const unit = doc.unit || profile.name;
  const sessionCount = Array.isArray(doc.sessions) ? doc.sessions.length : 0;
  const speakerCount = Array.isArray(doc.speakers) ? doc.speakers.length : 0;

  const metaItems = [
    { label: 'Date', value: wholeDate(doc.date || '') },
    { label: 'Venue', value: doc.venue || '' },
    { label: 'Organised by', value: unit },
    sessionCount || speakerCount
      ? { label: 'Schedule', value: [sessionCount ? `${sessionCount} sessions` : '', speakerCount ? `${speakerCount} speakers` : ''].filter(Boolean).join('  ·  ') }
      : null,
  ].filter((x) => x && x.value);

  const detailsCard = `<div class="cover-feature prog-cover-card">
    <p class="cover-feature-title">Event details</p>
    <div class="cover-facts">${metaItems.map((m) => `<div><span class="cover-fact-label">${esc(m.label)}</span><span class="cover-fact-val">${esc(m.value)}</span></div>`).join('')}</div>
  </div>`;

  const rings = isDark
    ? '<div class="cover-rings" aria-hidden="true"><span class="ring-a"></span><span class="ring-b"></span></div>'
    : '<div class="cover-top-bar" aria-hidden="true"></div>';

  return `<section class="doc-sheet doc-cover doc-prog-cover ${isDark ? 'doc-cover-dark' : 'doc-cover-light'}" data-sheet="fixed">
  ${coverVisual(ctx, toneKey)}
  ${rings}
  <div class="cover-top">${idSlot.html}<span class="cover-stamp">${esc(isA5 ? 'Programme  ·  A5' : 'Official Programme')}</span></div>
  <div class="cover-hero">
    <p class="cover-kicker">${esc(doc.kicker || 'Event Programme')}</p>
    <h1 class="cover-title">${headline(doc.title)}</h1>
    <div class="cover-rule"></div>
    ${doc.subtitle ? `<p class="cover-subtitle">${esc(doc.subtitle)}</p>` : ''}
    ${detailsCard}
  </div>
  <div class="cover-foot"><span>${esc(unit)}</span><span>${esc(wholeDate(doc.date || ''))}</span></div>
</section>`;
}

function timetableSection(doc, sectionNum) {
  const sessions = Array.isArray(doc.sessions) ? doc.sessions : [];
  if (!sessions.length) return { html: '', used: false };

  // Group sessions by day label (preserving insertion order).
  const groups = new Map();
  for (const s of sessions) {
    const dayKey = s.day ? String(s.day).trim() : '';
    if (!groups.has(dayKey)) groups.set(dayKey, []);
    groups.get(dayKey).push(s);
  }
  const hasTracks = sessions.some((s) => s.track);
  const hasHalls = sessions.some((s) => s.hall);
  const hasSpeakers = sessions.some((s) => s.speaker);

  const tablesHtml = [...groups.entries()].map(([day, rows]) => {
    const dayHead = day ? `<h3 class="prog-day-head" data-keep-with-next>${esc(day)}</h3>` : '';
    const headCols = [
      '<th class="col-time">Time</th>',
      '<th>Session</th>',
      hasSpeakers ? '<th>Speaker / Chair</th>' : '',
      hasHalls ? '<th class="col-hall">Hall</th>' : '',
    ].filter(Boolean).join('');
    const bodyRows = rows.map((r) => {
      const titleCell = `${esc(r.title)}${hasTracks && r.track ? `<span class="prog-track">${esc(r.track)}</span>` : ''}`;
      return `<tr>
        <td class="col-time">${esc(r.time)}</td>
        <td class="col-session">${titleCell}</td>
        ${hasSpeakers ? `<td>${esc(r.speaker || '')}</td>` : ''}
        ${hasHalls ? `<td class="col-hall">${esc(r.hall || '')}</td>` : ''}
      </tr>`;
    }).join('\n');
    return `${dayHead}
<table class="doc-table prog-timetable">
  <thead><tr>${headCols}</tr></thead>
  <tbody>${bodyRows}</tbody>
</table>`;
  }).join('\n');

  return {
    used: true,
    html: `<div class="doc-chapter-head" id="programme-schedule" data-keep-with-next><span class="doc-chapter-num">${String(sectionNum).padStart(2, '0')}</span><h2>Session Timetable</h2></div>\n${tablesHtml}`,
  };
}

function speakersSection(ctx, sectionNum) {
  const speakers = Array.isArray(ctx.doc.speakers) ? ctx.doc.speakers : [];
  if (!speakers.length) return { html: '', used: false };

  const isA5 = ctx.paper.id === 'a5';
  const cards = speakers.map((sp, i) => speakerDirectoryCard(sp, i, ctx));

  // Paginate cleanly: on A4 pair cards into rows of 2 (each row data-keep); on A5 emit single cards so breaks stay crisp.
  let gridHtml = '';
  if (isA5) {
    gridHtml = cards.join('\n');
  } else {
    const rows = [];
    for (let i = 0; i < cards.length; i += 2) {
      const pair = cards.slice(i, i + 2).join('\n');
      rows.push(`<div class="doc-speaker-row" data-keep>${pair}</div>`);
    }
    gridHtml = rows.join('\n');
  }

  return {
    used: true,
    html: `<div class="doc-chapter-head" id="speaker-directory" data-keep-with-next><span class="doc-chapter-num">${String(sectionNum).padStart(2, '0')}</span><h2>Featured Speakers</h2></div>\n${gridHtml}`,
  };
}

function contactsSection(ctx, sectionNum) {
  const contacts = Array.isArray(ctx.doc.contacts) ? ctx.doc.contacts : [];
  if (!contacts.length) return { html: '', used: false };

  const cards = contacts.map((c) => `<div class="doc-contact-card">
    <p class="contact-name">${esc(c.name)}</p>
    ${c.role ? `<p class="contact-role">${esc(c.role)}</p>` : ''}
    ${c.email ? `<p class="contact-line">${esc(c.email)}</p>` : ''}
    ${c.web ? `<p class="contact-line">${esc(c.web)}</p>` : ''}
  </div>`).join('\n');

  return {
    used: true,
    html: `<div class="doc-chapter-head" id="organiser-contacts" data-keep-with-next><span class="doc-chapter-num">${String(sectionNum).padStart(2, '0')}</span><h2>Organiser Contacts</h2></div>
<div class="doc-contact-grid" data-keep>${cards}</div>`,
  };
}

export function buildProgramme(ctx) {
  const { doc, profile, assets, paper } = ctx;
  const unit = doc.unit || profile.name;
  const isA5 = paper.id === 'a5';
  const idBox = docLogo(ctx, isA5 ? { width: 190, height: 38 } : { width: 280, height: 52 }).box;

  let nextNum = 1;
  const schedule = timetableSection(doc, nextNum);
  if (schedule.used) nextNum++;
  const speakers = speakersSection(ctx, nextNum);
  if (speakers.used) nextNum++;

  const { html: rawBodyHtml } = compileDocumentMarkdown(doc.body || '', { doc, assets });
  // Offset markdown chapter badges so section numbers continue seamlessly after Timetable and Speakers.
  const bodyHtml = rawBodyHtml.replace(/<span class="doc-chapter-num">(\d+)<\/span>/g, (_, n) => {
    const num = nextNum + Number(n) - 1;
    return `<span class="doc-chapter-num">${String(num).padStart(2, '0')}</span>`;
  });
  const bodyHeadingCount = (rawBodyHtml.match(/class="doc-chapter-num"/g) ?? []).length;
  nextNum += bodyHeadingCount;

  const contacts = contactsSection(ctx, nextNum);
  const partners = docPartnerBand(ctx, idBox);

  const footLeft = isA5
    ? (doc.title || unit)
    : [doc.title, wholeDate(doc.date || '')].filter(Boolean).join('  ·  ');

  return `${coverSheet(ctx)}
<div class="doc-flow doc-flow-programme" data-first-header="running">
  ${runningHeaderTemplate(unit, doc.title)}
  ${runningFooterTemplate(footLeft, { showPageNumbers: true })}
  ${schedule.html}
  ${speakers.html}
  ${bodyHtml}
  ${contacts.html}
  ${partners}
</div>`;
}
