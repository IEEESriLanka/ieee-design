// Download: the studio's single export path (studio/export.js) applied to a treatment's
// preview frame, its file name, and the button on each treatment card.

import { exportPng } from '../export.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** `<profile>-<template>-<treatment>-<size>.png` */
export function fileName(brief, treatment, size, format = 'png') {
  return `${brief.profile}-${brief.template}-${treatment}-${size}.${format}`;
}

/**
 * The finished file for a frame at its native size. Flyers are PNG at scale 1; the print
 * pieces' PDF and 2x PNG arrive with them (Task 12).
 * @param {HTMLIFrameElement} frame
 * @param {{width: number, height: number}} size
 * @param {string} format
 * @returns {Promise<Blob>}
 */
export function exportFrame(frame, { width, height }, format) {
  if (format !== 'png') return Promise.reject(new Error(`download: "${format}" is not offered for flyers; use "png"`));
  return exportPng(frame, { width, height, scale: 1 });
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

/**
 * The download control for a treatment card.
 * @param {{id: string, title: string, downloadable: boolean, pending?: boolean, width: number, height: number}} t
 */
export function downloadControls(t) {
  const disabled = !t.downloadable || t.pending;
  return `<button type="button" class="btn btn-primary btn-download" data-download="${esc(t.id)}" aria-label="Download PNG of ${esc(t.id)}"${disabled ? ' disabled' : ''}>
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/></svg>
    <span>Download PNG</span>
  </button>
  <span class="dl-size">${t.width} x ${t.height} px</span>`;
}
