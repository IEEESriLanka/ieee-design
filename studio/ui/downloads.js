// Download: the studio's single export path (studio/export.js) applied to a treatment's
// preview frame, its file name, and the buttons on each treatment card. What a piece offers
// (PNG at its scale, an A4 PDF) comes from engine/pieces/registry.js.

import { exportPdfA4, exportPng } from '../export.js';
import { pieceSpec } from '../../engine/pieces/registry.js';
import { esc } from './html.js';


/** `<profile>-<template>-<treatment>-<size>.<format>` */
export function fileName(brief, treatment, size, format = 'png') {
  return `${brief.profile}-${brief.template}-${treatment}-${size}.${format}`;
}

const FORMAT_NAME = { png: 'PNG', pdf: 'PDF' };
const plural = (piece) => `${pieceSpec(piece).name.toLowerCase()}s`;

/**
 * The finished file for a frame. PNG at the piece's native size times its PNG scale (1 for
 * flyers, 2 for print pieces); PDF, for print pieces, the 300 dpi raster on an A4 page.
 * @param {HTMLIFrameElement} frame
 * @param {{width: number, height: number}} size the frame's CSS size
 * @param {string} format 'png' or 'pdf'
 * @param {string} [piece] default flyer
 * @returns {Promise<Blob>}
 */
export function exportFrame(frame, { width, height }, format, piece = 'flyer') {
  const spec = pieceSpec(piece);
  if (!spec.formats.includes(format)) {
    return Promise.reject(new Error(`download: "${format}" is not offered for ${plural(piece)}; use ${spec.formats.map((f) => `"${f}"`).join(' or ')}`));
  }
  if (format === 'pdf') return exportPdfA4(frame, { orientation: spec.pdf.orientation });
  return exportPng(frame, { width, height, scale: spec.pngScale });
}

/** Hands a blob to the browser as a file download. Nothing is sent anywhere. */
export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** What each download gives, for the line under the buttons. */
function sizeLine(t, spec) {
  const png = `${t.width * spec.pngScale} x ${t.height * spec.pngScale} px`;
  if (!spec.pdf) return png;
  const [w, h] = spec.pdf.orientation === 'portrait' ? [210, 297] : [297, 210];
  return `PDF: A4, ${w} x ${h} mm at 300 dpi. PNG: ${png}.`;
}

/**
 * The download controls for a treatment card: one button per format the piece offers, the
 * main one first.
 * @param {{id: string, title: string, downloadable: boolean, pending?: boolean, width: number, height: number}} t
 * @param {string} [piece] default flyer
 */
export function downloadControls(t, piece = 'flyer') {
  const spec = pieceSpec(piece);
  const disabled = !t.downloadable || t.pending;
  const buttons = spec.formats.map((format, i) => `<button type="button" class="btn ${i === 0 ? 'btn-primary' : 'btn-secondary'} btn-download" data-download="${esc(t.id)}" data-format="${format}" aria-label="Download ${FORMAT_NAME[format]} of ${esc(t.title)}"${disabled ? ' disabled' : ''}>
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/></svg>
    <span>Download ${FORMAT_NAME[format]}</span>
  </button>`).join('\n  ');
  return `${buttons}
  <span class="dl-size">${esc(sizeLine(t, spec))}</span>`;
}

/** The button's resting label for a format. */
export const downloadLabel = (format) => `Download ${FORMAT_NAME[format] ?? format.toUpperCase()}`;
