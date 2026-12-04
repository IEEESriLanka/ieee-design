// Browser vector print-to-PDF for Studio Documents mode (never raster).
// Loads the clean, unpadded document HTML into a dedicated hidden print iframe, waits for
// pagination, webfonts and every image decode, and triggers the browser's native print dialog
// with @page paper size and zero margins already locked in CSS.

export async function printDocumentInBrowser(rawHtml, { width = 794, height = 1123 } = {}) {
  const frame = document.createElement('iframe');
  frame.style.position = 'fixed';
  frame.style.left = '-10000px';
  frame.style.top = '0';
  frame.style.width = `${width}px`;
  frame.style.height = `${height}px`;
  frame.style.border = '0';
  frame.setAttribute('aria-hidden', 'true');
  document.body.appendChild(frame);

  try {
    await new Promise((resolve) => {
      const onLoad = () => {
        if (frame.contentWindow?.location.href !== 'about:srcdoc') return;
        frame.removeEventListener('load', onLoad);
        resolve();
      };
      frame.addEventListener('load', onLoad);
      frame.srcdoc = rawHtml;
    });

    const doc = frame.contentDocument;
    const start = Date.now();
    while (doc.body?.dataset?.ready !== '1') {
      if (Date.now() - start > 15_000) throw new Error('timed out preparing print pages');
      await new Promise((r) => setTimeout(r, 20));
    }
    await doc.fonts.ready;
    await Promise.all(Array.from(doc.images).map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));

    frame.contentWindow.focus();
    frame.contentWindow.print();
  } finally {
    setTimeout(() => frame.remove(), 2000);
  }
}
