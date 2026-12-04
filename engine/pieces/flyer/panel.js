import { detailRows, esc, fit, headline, logo, partnerBand, parseDate, rowsHtml } from './parts.js';
import { MAX_FLYER_SPEAKERS } from '../../rules.js';

const calendarTreatments = new Set(['date', 'calendar']);

export function panelEvent(ctx) {
  const { brief, assets, treatment, ground, profile } = ctx;
  const speakers = brief.speakers.slice(0, MAX_FLYER_SPEAKERS);
  const calendar = calendarTreatments.has(treatment) ? parseDate(brief.date) : null;
  const lg = logo(ctx, { width: 365, height: 100 });
  const cards = speakers.map((speaker, index) => {
    const portrait = assets.speakers?.[index];
    const face = portrait ? `<img class="panel-face" src="${esc(portrait.src)}" alt="">` : '';
    const label = [speaker.role, speaker.affiliation].filter(Boolean).map((value, i) => i === 0 ? '<span>' + esc(value) + '</span>' : esc(value)).join('<br>');
    return `<li class="panel-speaker">${face}<div class="panel-speaker-copy">
      ${fit(68, 'panel-name', esc(speaker.name ?? ''), 'strong')}
      ${label ? fit(69, 'panel-role', label) : ''}
    </div></li>`;
  }).join('');
  const highlights = brief.highlights?.length
    ? `<ul class="panel-highlights">${brief.highlights.slice(0, 4).map((line) => `<li>${esc(line)}</li>`).join('')}</ul>`
    : '';
  const qr = assets.qr ? `<img class="panel-qr" src="${esc(assets.qr.src)}" alt="">` : '';
  const section = profile.id === 'ieee-sri-lanka-section';
  return `<main class="flyer panel-flyer panel-${esc(ground)}${section ? ' panel-section' : ''}${calendar ? ' panel-calendar' : ''}">
    <header class="panel-brand">${lg.html}</header>
    <section class="panel-intro">
      ${calendar ? `<div class="panel-date" aria-hidden="true">${esc(calendar.day)} <span>${esc(calendar.month)}</span></div>` : ''}
      ${fit(68, 'panel-kicker', esc(brief.kicker || 'Speakers'), 'p')}
      ${fit(236, 'panel-title', `${headline(brief.title)}${brief.accent ? ` <span data-accent-line>${headline(brief.accent)}</span>` : ''}`, 'h1')}
      ${brief.description ? fit(77, 'panel-description', esc(brief.description), 'p') : ''}
      ${highlights}
    </section>
    <p class="panel-lineup-label">Speaker lineup</p>
    <ul class="panel-roster${speakers.length > 4 ? ' panel-dense' : ''}" aria-label="Speaker lineup">${cards}</ul>
    <section class="panel-details">
      <div class="panel-logistics">${fit(156, 'panel-facts', rowsHtml(detailRows(brief)))}
        ${brief.cta ? fit(58, 'panel-cta', esc(brief.cta), 'p') : ''}
        ${brief.link ? fit(58, 'panel-url', esc(brief.link), 'p') : ''}
      </div>${qr}
    </section>
    ${partnerBand(ctx, lg.box)}
  </main>`;
}
