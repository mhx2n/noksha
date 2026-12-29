/* Noksha design renderer.
 * Builds a live SVG preview from a template object. The same renderer is used
 * for gallery thumbnails, the editor, the admin preview and PNG/PDF export.
 * Shared by the public site and the admin panel. No site secrets live here.
 */
(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';

  const FONTS = {
    poppins: { label: 'Poppins (clean English)', stack: "'Poppins', 'Noto Sans Bengali', sans-serif" },
    bengali: { label: 'Noto Sans Bengali (Bangla + English)', stack: "'Noto Sans Bengali', 'Poppins', sans-serif" },
    serif: { label: 'Noto Serif Bengali (elegant)', stack: "'Noto Serif Bengali', 'Noto Sans Bengali', serif" },
    anton: { label: 'Anton (big bold poster)', stack: "'Anton', 'Poppins', 'Noto Sans Bengali', sans-serif" },
  };
  const FONT_LIST = Object.keys(FONTS).map((id) => ({ id, label: FONTS[id].label }));
  const WEIGHTS = [
    { value: 400, label: 'Regular' },
    { value: 600, label: 'Semi bold' },
    { value: 700, label: 'Bold' },
  ];

  let uidCounter = 0;
  let measureCtx = null;
  let graphemeSegmenter = null;
  try {
    graphemeSegmenter = new Intl.Segmenter('bn', { granularity: 'grapheme' });
  } catch (e) { graphemeSegmenter = null; }

  function n(v, fallback) {
    const x = Number(v);
    return Number.isFinite(x) ? x : fallback;
  }

  function svgEl(tag, attrs) {
    const el = document.createElementNS(NS, tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        if (attrs[k] !== undefined && attrs[k] !== null) el.setAttribute(k, attrs[k]);
      }
    }
    return el;
  }

  function resolveColor(value, palette) {
    if (typeof value !== 'string' || value === '') return 'none';
    const v = value.trim();
    if (v.startsWith('@')) {
      const key = v.slice(1);
      return (palette && palette[key]) || '#000000';
    }
    return v;
  }

  function fontStack(fontId) {
    return (FONTS[fontId] || FONTS.bengali).stack;
  }

  function getMeasureCtx() {
    if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
    return measureCtx;
  }

  function graphemes(str) {
    if (graphemeSegmenter) return Array.from(graphemeSegmenter.segment(str), (s) => s.segment);
    return Array.from(str);
  }

  // Split text into lines that fit in the layer width.
  // Respects explicit new lines and works with Bangla and English.
  function wrapText(layer) {
    const size = Math.max(1, n(layer.size, 40));
    const weight = n(layer.weight, 400);
    const letterSpacing = n(layer.letterSpacing, 0);
    const maxW = Math.max(1, n(layer.w, 400));
    const ctx = getMeasureCtx();
    ctx.font = `${weight} ${size}px ${fontStack(layer.font)}`;
    const widthOf = (s) => ctx.measureText(s).width + letterSpacing * Math.max(0, graphemes(s).length - 1);
    const raw = String(layer.text == null ? '' : layer.text);
    const paragraphs = raw.replace(/\r\n?/g, '\n').split('\n');
    const lines = [];

    const breakLongWord = (word) => {
      // A single word wider than the box: break it by whole letters, so Bangla
      // conjuncts are not cut in the middle.
      const parts = graphemes(word);
      let chunk = '';
      for (const g of parts) {
        if (chunk && widthOf(chunk + g) > maxW) { lines.push(chunk); chunk = g; }
        else chunk += g;
      }
      return chunk;
    };

    for (const para of paragraphs) {
      const words = para.trim() === '' ? [] : para.trim().split(/\s+/);
      if (words.length === 0) { lines.push(''); continue; }
      let line = '';
      for (let word of words) {
        if (widthOf(word) > maxW) word = breakLongWord(word);
        const test = line ? `${line} ${word}` : word;
        if (!line || widthOf(test) <= maxW) {
          line = test;
        } else {
          lines.push(line);
          line = word;
        }
      }
      if (line) lines.push(line);
    }
    return lines.length ? lines : [''];
  }

  // Selection box of a layer in design units (used for the drag/resize overlay).
  function layerBounds(layer) {
    const x = n(layer.x, 0), y = n(layer.y, 0);
    if (layer.type === 'text') {
      const size = Math.max(1, n(layer.size, 40));
      const lh = n(layer.lineHeight, 1.25);
      const lines = wrapText(layer);
      const padY = layer.box ? n(layer.box.padY, 0) : 0;
      return { x, y: y - padY, w: Math.max(1, n(layer.w, 100)), h: lines.length * size * lh + padY * 2, rotate: n(layer.rotate, 0) };
    }
    return { x, y, w: Math.max(1, n(layer.w, 100)), h: Math.max(1, n(layer.h, 100)), rotate: n(layer.rotate, 0) };
  }

  function roundRectAttrs(layer) {
    const w = Math.max(1, n(layer.w, 100)), h = Math.max(1, n(layer.h, 100));
    const r = Math.min(n(layer.radius, 0), w / 2, h / 2);
    return r > 0 ? { rx: r, ry: r } : {};
  }

  function addRotation(g, angle, cx, cy) {
    const a = n(angle, 0);
    if (a) g.setAttribute('transform', `rotate(${a} ${cx} ${cy})`);
  }

  // --- image placeholder (also drawn in exports when no image is chosen) ----
  function drawPlaceholder(layer, palette, defs, uid, clipAttr) {
    const x = n(layer.x, 0), y = n(layer.y, 0), w = Math.max(1, n(layer.w, 100)), h = Math.max(1, n(layer.h, 100));
    const m = Math.min(w, h);
    const g = svgEl('g');
    if (clipAttr) g.setAttribute('clip-path', clipAttr);
    const kind = layer.placeholder || 'photo';

    if (kind === 'logo') {
      const r = Math.min(n(layer.radius, m * 0.16), m / 2);
      g.appendChild(svgEl('rect', {
        x, y, width: w, height: h, rx: r, ry: r, fill: '#ffffff', 'fill-opacity': 0.94,
        stroke: '#9aa7b8', 'stroke-width': Math.max(1.5, m * 0.014), 'stroke-dasharray': `${Math.max(4, m * 0.05)} ${Math.max(4, m * 0.04)}`,
      }));
      const cx = x + w / 2, cy = y + h * 0.41, rr = m * 0.15;
      g.appendChild(svgEl('circle', { cx, cy, r: rr, fill: 'none', stroke: '#8b98ab', 'stroke-width': Math.max(1.5, m * 0.026) }));
      g.appendChild(svgEl('circle', { cx: cx + rr * 0.32, cy: cy - rr * 0.3, r: rr * 0.17, fill: '#8b98ab' }));
      g.appendChild(svgEl('path', {
        d: `M ${cx - rr * 0.62} ${cy + rr * 0.42} L ${cx - rr * 0.14} ${cy - rr * 0.02} L ${cx + rr * 0.1} ${cy + rr * 0.22} L ${cx + rr * 0.3} ${cy + rr * 0.04} L ${cx + rr * 0.62} ${cy + rr * 0.42} Z`,
        fill: '#8b98ab',
      }));
      const label = svgEl('text', {
        x: cx, y: y + h * 0.79, 'text-anchor': 'middle', 'font-family': FONTS.poppins.stack,
        'font-size': Math.max(9, m * 0.125), 'font-weight': 600, fill: '#6f7b8f',
      });
      label.textContent = 'Your logo';
      g.appendChild(label);
      return g;
    }

    if (kind === 'none') {
      const r = Math.min(n(layer.radius, 0), m / 2);
      g.appendChild(svgEl('rect', {
        x, y, width: w, height: h, rx: r, ry: r, fill: '#ffffff', 'fill-opacity': 0.35,
        stroke: '#b6bfcc', 'stroke-width': Math.max(1.5, m * 0.012), 'stroke-dasharray': `${Math.max(4, m * 0.04)} ${Math.max(4, m * 0.04)}`,
      }));
      return g;
    }

    // photo placeholder
    const gradId = `${uid}-ph`;
    if (!defs.querySelector(`#${gradId}`)) {
      const lg = svgEl('linearGradient', { id: gradId, x1: 0, y1: 0, x2: 1, y2: 1 });
      lg.appendChild(svgEl('stop', { offset: 0, 'stop-color': '#efeae1' }));
      lg.appendChild(svgEl('stop', { offset: 1, 'stop-color': '#d8d0c2' }));
      defs.appendChild(lg);
    }
    g.appendChild(svgEl('rect', { x, y, width: w, height: h, fill: `url(#${gradId})` }));
    const cx = x + w / 2, sil = '#b7ae9e';
    g.appendChild(svgEl('circle', { cx, cy: y + h * 0.4, r: m * 0.155, fill: sil }));
    g.appendChild(svgEl('ellipse', { cx, cy: y + h * 0.95, rx: m * 0.37, ry: m * 0.28, fill: sil }));
    const chipH = Math.max(16, m * 0.115), chipW = Math.max(chipH * 3.4, m * 0.62);
    g.appendChild(svgEl('rect', { x: cx - chipW / 2, y: y + h - chipH - m * 0.055, width: chipW, height: chipH, rx: chipH / 2, fill: '#ffffff', 'fill-opacity': 0.92 }));
    const label = svgEl('text', {
      x: cx, y: y + h - chipH / 2 - m * 0.055 + chipH * 0.18, 'text-anchor': 'middle', 'font-family': FONTS.poppins.stack,
      'font-size': chipH * 0.52, 'font-weight': 600, fill: '#6f6758',
    });
    label.textContent = 'Your photo';
    g.appendChild(label);
    return g;
  }

  function renderLayer(layer, tpl, defs, uid, idx, options) {
    if (!layer || !layer.type) return null;
    const palette = tpl.palette || {};
    const outer = svgEl('g', { 'data-layer-id': layer.id });
    parts: {
      if (layer.type === 'rect') {
        const x = n(layer.x, 0), y = n(layer.y, 0), w = Math.max(1, n(layer.w, 100)), h = Math.max(1, n(layer.h, 100));
        const inner = svgEl('g');
        addRotation(inner, layer.rotate, x + w / 2, y + h / 2);
        const attrs = {
          x, y, width: w, height: h, fill: resolveColor(layer.fill, palette), ...roundRectAttrs(layer),
        };
        const stroke = resolveColor(layer.stroke, palette);
        if (stroke !== 'none' && n(layer.strokeWidth, 0) > 0) {
          attrs.stroke = stroke;
          attrs['stroke-width'] = n(layer.strokeWidth, 0);
        }
        inner.appendChild(svgEl('rect', attrs));
        outer.appendChild(inner);
      } else if (layer.type === 'ellipse') {
        const x = n(layer.x, 0), y = n(layer.y, 0), w = Math.max(1, n(layer.w, 100)), h = Math.max(1, n(layer.h, 100));
        const inner = svgEl('g');
        addRotation(inner, layer.rotate, x + w / 2, y + h / 2);
        const attrs = {
          cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2, fill: resolveColor(layer.fill, palette),
        };
        const stroke = resolveColor(layer.stroke, palette);
        if (stroke !== 'none' && n(layer.strokeWidth, 0) > 0) {
          attrs.stroke = stroke;
          attrs['stroke-width'] = n(layer.strokeWidth, 0);
        }
        inner.appendChild(svgEl('ellipse', attrs));
        outer.appendChild(inner);
      } else if (layer.type === 'image') {
        const x = n(layer.x, 0), y = n(layer.y, 0), w = Math.max(1, n(layer.w, 100)), h = Math.max(1, n(layer.h, 100));
        const inner = svgEl('g');
        addRotation(inner, layer.rotate, x + w / 2, y + h / 2);
        const r = Math.min(n(layer.radius, 0), w / 2, h / 2);
        let clipAttr = null;
        if (r > 0) {
          const clipId = `${uid}-c${idx}`;
          const cp = svgEl('clipPath', { id: clipId });
          cp.appendChild(svgEl('rect', { x, y, width: w, height: h, rx: r, ry: r }));
          defs.appendChild(cp);
          clipAttr = `url(#${clipId})`;
        }
        const src = typeof layer.src === 'string' ? layer.src.trim() : '';
        if (src) {
          const url = options.resolveImage ? options.resolveImage(src) : src;
          const image = svgEl('image', {
            x, y, width: w, height: h,
            preserveAspectRatio: layer.fit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice',
          });
          image.setAttribute('href', url || src);
          if (clipAttr) image.setAttribute('clip-path', clipAttr);
          inner.appendChild(image);
        } else {
          inner.appendChild(drawPlaceholder(layer, palette, defs, uid, clipAttr));
        }
        outer.appendChild(inner);
      } else if (layer.type === 'text') {
        const x = n(layer.x, 0), y = n(layer.y, 0), w = Math.max(1, n(layer.w, 100));
        const size = Math.max(1, n(layer.size, 40));
        const lh = n(layer.lineHeight, 1.25);
        const lines = wrapText(layer);
        const blockH = lines.length * size * lh;
        const inner = svgEl('g');
        addRotation(inner, layer.rotate, x + w / 2, y + blockH / 2);

        const box = layer.box;
        if (box) {
          const padY = n(box.padY, 0), padX = n(box.padX, 0);
          const bh = blockH + padY * 2, bw = w + padX * 2;
          inner.appendChild(svgEl('rect', {
            x: x - padX, y: y - padY, width: bw, height: bh,
            rx: Math.min(n(box.radius, 0), bh / 2, bw / 2), ry: Math.min(n(box.radius, 0), bh / 2, bw / 2),
            fill: resolveColor(box.fill, palette),
          }));
        }

        const align = layer.align === 'center' ? 'center' : layer.align === 'right' ? 'right' : 'left';
        const anchorX = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x;
        const textAttrs = {
          'font-family': fontStack(layer.font),
          'font-size': size,
          'font-weight': n(layer.weight, 400),
          fill: resolveColor(layer.color, palette),
          'text-anchor': align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start',
        };
        const ls = n(layer.letterSpacing, 0);
        if (ls) textAttrs['letter-spacing'] = ls;
        const textEl = svgEl('text', textAttrs);
        const firstBaseline = y + (size * lh - size) / 2 + size * 0.8;
        lines.forEach((line, i) => {
          const tspan = svgEl('tspan', { x: anchorX, y: firstBaseline + i * size * lh });
          tspan.textContent = line === '' ? '\u00A0' : line;
          textEl.appendChild(tspan);
        });
        inner.appendChild(textEl);
        outer.appendChild(inner);
      }
    }
    const op = n(layer.opacity, 1);
    if (op < 1) outer.setAttribute('opacity', Math.max(0, op));
    return outer.firstChild ? outer : null;
  }

  function renderBackground(tpl, svg, defs, uid, palette, options) {
    const bg = tpl.background || {};
    const W = n(tpl.width, 100), H = n(tpl.height, 100);
    const type = bg.type || 'solid';
    if (type === 'gradient') {
      const gradId = `${uid}-bg`;
      const angle = (n(bg.angle, 135) * Math.PI) / 180;
      const dx = Math.sin(angle), dy = -Math.cos(angle);
      const lg = svgEl('linearGradient', {
        id: gradId, x1: 0.5 - dx / 2, y1: 0.5 - dy / 2, x2: 0.5 + dx / 2, y2: 0.5 + dy / 2,
      });
      lg.appendChild(svgEl('stop', { offset: 0, 'stop-color': resolveColor(bg.from, palette) }));
      lg.appendChild(svgEl('stop', { offset: 1, 'stop-color': resolveColor(bg.to, palette) }));
      defs.appendChild(lg);
      svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#${gradId})` }));
      return;
    }
    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: resolveColor(bg.color || '#ffffff', palette) }));
    if (type === 'image' && bg.src) {
      const url = options.resolveImage ? options.resolveImage(bg.src) : bg.src;
      const image = svgEl('image', { x: 0, y: 0, width: W, height: H, preserveAspectRatio: 'xMidYMid slice' });
      image.setAttribute('href', url || bg.src);
      svg.appendChild(image);
    }
  }

  /**
   * Build the SVG for a template.
   * options.fontCss  - CSS text with @font-face rules to inline (used for export)
   * options.resolveImage - function(src) -> URL to use for an image (used for export)
   */
  function buildSVG(tpl, options = {}) {
    const uid = `nk${++uidCounter}`;
    const W = n(tpl.width, 100), H = n(tpl.height, 100);
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, preserveAspectRatio: 'xMidYMid meet' });
    svg.setAttribute('class', 'nk-svg');
    if (options.fontCss) {
      const style = svgEl('style');
      style.textContent = options.fontCss;
      svg.appendChild(style);
    }
    const defs = svgEl('defs');
    svg.appendChild(defs);
    renderBackground(tpl, svg, defs, uid, tpl.palette || {}, options);
    const layers = Array.isArray(tpl.layers) ? tpl.layers : [];
    layers.forEach((layer, idx) => {
      const node = renderLayer(layer, tpl, defs, uid, idx, options);
      if (node) svg.appendChild(node);
    });
    return svg;
  }

  function layerTypeName(layer) {
    if (!layer) return '';
    if (layer.type === 'text') return 'Text';
    if (layer.type === 'image') return layer.placeholder === 'logo' ? 'Logo' : 'Photo';
    return 'Shape';
  }

  function categoryName(categories, id) {
    const c = (categories || []).find((x) => x.id === id);
    return c ? c.name : id;
  }

  function sizeLabel(tpl) {
    const mmW = Math.round(n(tpl.widthMm, 0)), mmH = Math.round(n(tpl.heightMm, 0));
    const orientation = mmW === mmH ? 'square' : mmW > mmH ? 'landscape' : 'portrait';
    return `${mmW} × ${mmH} mm · ${orientation}`;
  }

  // Make sure the fonts are ready before we draw or measure text.
  async function fontsReady() {
    if (!document.fonts || !document.fonts.load) return;
    const jobs = [];
    for (const id of Object.keys(FONTS)) {
      for (const w of [400, 600, 700]) {
        jobs.push(Promise.resolve(document.fonts.load(`${w} 40px ${FONTS[id].stack.split(',')[0]}`, 'AaBb আর')).catch(() => {}));
      }
    }
    try { await Promise.all(jobs); await document.fonts.ready; } catch (e) { /* ignore */ }
  }

  window.NokshaRender = {
    FONTS, FONT_LIST, WEIGHTS,
    buildSVG, wrapText, layerBounds, resolveColor,
    layerTypeName, categoryName, sizeLabel, fontsReady,
  };
})();
