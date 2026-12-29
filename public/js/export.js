/* Noksha export helpers: draw a template to a canvas and download PNG or PDF.
 * Fonts and images are inlined into the SVG before drawing, so Bangla and
 * English text come out correctly and print sizes stay exact.
 */
(function () {
  'use strict';

  const R = window.NokshaRender;
  let embedCssPromise = null;
  const dataUrlCache = new Map();

  function getEmbedCss() {
    if (!embedCssPromise) {
      embedCssPromise = fetch('/fonts-embed.css', { cache: 'force-cache' })
        .then((res) => {
          if (!res.ok) throw new Error('Could not load the fonts for export.');
          return res.text();
        })
        .catch((err) => { embedCssPromise = null; throw err; });
    }
    return embedCssPromise;
  }

  async function toDataUrl(src) {
    if (!src) return src;
    if (src.startsWith('data:')) return src;
    if (dataUrlCache.has(src)) return dataUrlCache.get(src);
    const res = await fetch(src);
    if (!res.ok) throw new Error('An image could not be loaded for export.');
    const blob = await res.blob();
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('An image could not be read.'));
      reader.readAsDataURL(blob);
    });
    dataUrlCache.set(src, url);
    return url;
  }

  async function collectImages(tpl) {
    const srcs = new Set();
    if (tpl.background && tpl.background.src) srcs.add(tpl.background.src);
    for (const layer of tpl.layers || []) {
      if (layer.type === 'image' && layer.src) srcs.add(layer.src);
    }
    const map = {};
    await Promise.all(Array.from(srcs).map(async (src) => { map[src] = await toDataUrl(src); }));
    return map;
  }

  function slugify(text) {
    return String(text || 'design').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'design';
  }

  function baseName(tpl) {
    return `${slugify(tpl.name)}-${Math.round(Number(tpl.widthMm) || 0)}x${Math.round(Number(tpl.heightMm) || 0)}mm`;
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not draw the design. Please try again.'));
      img.src = url;
    });
  }

  // Draw the template into a canvas at a pixel size based on the print size.
  async function renderCanvas(tpl, opts = {}) {
    const maxSide = opts.maxSide || 6000;
    const W = Number(tpl.width) || 100;
    const H = Number(tpl.height) || 100;
    const css = await getEmbedCss();
    const images = await collectImages(tpl);
    const scale = Math.min(maxSide / Math.max(W, H), 8);
    const pxW = Math.max(1, Math.round(W * scale));
    const pxH = Math.max(1, Math.round(H * scale));

    const svg = R.buildSVG(tpl, { fontCss: css, resolveImage: (src) => images[src] || src });
    svg.setAttribute('width', pxW);
    svg.setAttribute('height', pxH);
    const xml = new XMLSerializer().serializeToString(svg);
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
    const img = await loadImage(url);

    const canvas = document.createElement('canvas');
    canvas.width = pxW;
    canvas.height = pxH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pxW, pxH);
    ctx.drawImage(img, 0, 0, pxW, pxH);
    return { canvas, pxW, pxH };
  }

  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function downloadPNG(tpl) {
    const { canvas, pxW, pxH } = await renderCanvas(tpl, { maxSide: 6000 });
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the PNG.'))), 'image/png');
    });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `${baseName(tpl)}.png`);
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return { pxW, pxH };
  }

  async function downloadPDF(tpl) {
    if (!window.jspdf || !window.jspdf.jsPDF) throw new Error('The PDF library did not load.');
    const { jsPDF } = window.jspdf;
    const wMm = Number(tpl.widthMm) || 210;
    const hMm = Number(tpl.heightMm) || 297;
    // About 200 px per inch for A4 and posters, with a 2000 px floor for small
    // items (photo card) and a 4096 px ceiling for large banners.
    const maxSide = Math.min(4096, Math.max(2000, Math.round((Math.max(wMm, hMm) / 25.4) * 200)));
    const { canvas } = await renderCanvas(tpl, { maxSide });
    const big = canvas.width * canvas.height > 6e6;
    const data = big ? canvas.toDataURL('image/jpeg', 0.95) : canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: wMm > hMm ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [wMm, hMm],
      compress: true,
    });
    pdf.addImage(data, big ? 'JPEG' : 'PNG', 0, 0, wMm, hMm, undefined, 'FAST');
    pdf.save(`${baseName(tpl)}.pdf`);
    return { wMm, hMm };
  }

  window.NokshaExport = { renderCanvas, downloadPNG, downloadPDF, toDataUrl, collectImages, baseName };
})();
