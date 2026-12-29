/* Editor page: live preview, click + drag, resize, text/colour/font edits, PNG/PDF download. */
(function () {
  'use strict';

  const R = window.NokshaRender;
  const X = window.NokshaExport;

  const stage = document.getElementById('stage');
  const wrap = document.getElementById('canvas-wrap');
  const panel = document.getElementById('panel');
  const stageHint = document.getElementById('stage-hint');
  const errorBox = document.getElementById('editor-error');
  const nameEl = document.getElementById('tpl-name');
  const metaEl = document.getElementById('tpl-meta');
  const toastEl = document.getElementById('toast');
  const busyEl = document.getElementById('busy');
  const busyTitle = document.getElementById('busy-title');
  const resetBtn = document.getElementById('reset-btn');
  const pngBtn = document.getElementById('png-btn');
  const pdfBtn = document.getElementById('pdf-btn');

  const state = {
    templateId: '',
    categories: [],
    template: null,   // original copy from the server
    design: null,     // working copy
    selectedId: null,
    activeTab: 'content',
    layerQuery: '',
  };
  let tabBodyEl = null;
  const tabButtons = {};

  // ------------------------------------------------------------------ helpers
  function el(tag, props, ...kids) {
    const node = document.createElement(tag);
    if (props) {
      for (const k of Object.keys(props)) {
        const v = props[k];
        if (v === undefined || v === null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'on') { for (const ev of Object.keys(v)) node.addEventListener(ev, v[ev]); }
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else if (k === 'style') { if (typeof v === 'string') node.style.cssText = v; else Object.assign(node.style, v); }
        else if (k === 'value') node.value = v;
        else if (k === 'checked' || k === 'selected' || k === 'disabled' || k === 'hidden') node[k] = v === true;
        else node.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const kid of kids.flat()) {
      if (kid === null || kid === undefined || kid === false) continue;
      node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return node;
  }

  function toHex6(value) {
    const s = String(value || '').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
    return '#000000';
  }

  let toastTimer = 0;
  function toast(message, kind) {
    toastEl.textContent = message;
    toastEl.className = `toast show${kind ? ` ${kind}` : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.className = 'toast'; }, kind === 'error' ? 5200 : 3400);
  }

  function setBusy(show, title) {
    if (show) {
      busyTitle.textContent = title || 'Making your file…';
      busyEl.hidden = false;
    } else {
      busyEl.hidden = true;
    }
  }
  function nextPaint() {
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }

  // ------------------------------------------------------------------ selection overlay
  const selBox = el('div', { class: 'sel-box', hidden: true });
  const selHandle = el('div', { class: 'sel-handle', title: 'Drag to resize' });
  selBox.appendChild(selHandle);

  function selectedLayer() {
    if (!state.design || !state.selectedId) return null;
    return state.design.layers.find((l) => l.id === state.selectedId) || null;
  }

  function applyOverlay() {
    const layer = selectedLayer();
    if (!layer || !state.design) { selBox.hidden = true; return; }
    const W = Number(state.design.width) || 100;
    const H = Number(state.design.height) || 100;
    const b = R.layerBounds(layer);
    selBox.hidden = false;
    selBox.style.left = `${(b.x / W) * 100}%`;
    selBox.style.top = `${(b.y / H) * 100}%`;
    selBox.style.width = `${(b.w / W) * 100}%`;
    selBox.style.height = `${(b.h / H) * 100}%`;
    selBox.style.transform = b.rotate ? `rotate(${b.rotate}deg)` : '';
    // Very small text boxes are easier to grab when the outline has a minimum size.
    selBox.style.minWidth = '18px';
    selBox.style.minHeight = '18px';
  }

  function renderPreview() {
    if (!state.design) return;
    const svg = R.buildSVG(state.design);
    svg.addEventListener('pointerdown', onSvgPointerDown);
    wrap.replaceChildren(svg, selBox);
    applyOverlay();
  }

  let rafId = 0;
  function schedulePreview() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => { rafId = 0; renderPreview(); });
  }

  function fitCanvas() {
    if (!state.design) return;
    const cs = getComputedStyle(stage);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const hintSpace = stageHint.offsetParent === null ? 0 : 44;
    const availW = Math.max(80, stage.clientWidth - padX);
    const availH = Math.max(80, stage.clientHeight - padY - hintSpace);
    const W = Number(state.design.width) || 100;
    const H = Number(state.design.height) || 100;
    const scale = Math.max(0.02, Math.min(availW / W, availH / H));
    wrap.style.width = `${Math.max(40, Math.round(W * scale))}px`;
    wrap.style.height = `${Math.max(40, Math.round(H * scale))}px`;
    applyOverlay();
  }

  // ------------------------------------------------------------------ drag + resize
  let drag = null;

  function beginInteraction(e, layer, mode) {
    const rect = wrap.getBoundingClientRect();
    const scale = (Number(state.design.width) || 100) / Math.max(1, rect.width);
    drag = {
      layer, mode, pointerId: e.pointerId,
      startX: e.clientX, startY: e.clientY,
      ox: Number(layer.x) || 0, oy: Number(layer.y) || 0,
      ow: Number(layer.w) || 100, oh: Number(layer.h) || 100,
      scale,
    };
    window.addEventListener('pointermove', onDragMove);
    window.addEventListener('pointerup', onDragEnd);
    window.addEventListener('pointercancel', onDragEnd);
    document.body.style.userSelect = 'none';
  }

  function onDragMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = (e.clientX - drag.startX) * drag.scale;
    const dy = (e.clientY - drag.startY) * drag.scale;
    const layer = drag.layer;
    if (drag.mode === 'move') {
      layer.x = Math.round(drag.ox + dx);
      layer.y = Math.round(drag.oy + dy);
    } else if (drag.mode === 'resize-text') {
      layer.w = Math.max(30, Math.round(drag.ow + dx));
    } else {
      layer.w = Math.max(20, Math.round(drag.ow + dx));
      layer.h = Math.max(20, Math.round(drag.oh + dy));
    }
    schedulePreview();
  }

  function onDragEnd(e) {
    if (drag && e && e.pointerId !== undefined && e.pointerId !== drag.pointerId) return;
    drag = null;
    window.removeEventListener('pointermove', onDragMove);
    window.removeEventListener('pointerup', onDragEnd);
    window.removeEventListener('pointercancel', onDragEnd);
    document.body.style.userSelect = '';
  }

  function onSvgPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const node = e.target && e.target.closest ? e.target.closest('[data-layer-id]') : null;
    const layer = node ? state.design.layers.find((l) => l.id === node.getAttribute('data-layer-id')) : null;
    if (layer && layer.deco) return;
    if (!layer) {
      if (state.selectedId) selectLayer(null);
      return;
    }
    if (e.cancelable) e.preventDefault();
    if (state.selectedId !== layer.id) selectLayer(layer.id, { fromCanvas: true });
    beginInteraction(e, layer, 'move');
  }

  selBox.addEventListener('pointerdown', (e) => {
    if (e.target === selHandle) return;
    const layer = selectedLayer();
    if (!layer) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    beginInteraction(e, layer, 'move');
  });
  selHandle.addEventListener('pointerdown', (e) => {
    const layer = selectedLayer();
    if (!layer) return;
    e.preventDefault();
    e.stopPropagation();
    beginInteraction(e, layer, layer.type === 'text' ? 'resize-text' : 'resize');
  });

  function selectLayer(id, opts) {
    state.selectedId = id;
    renderPreview();
    if (opts && opts.fromCanvas) {
      // A tap on the preview always opens the text/photo controls, even if the
      // user was looking at the colours tab or a search filter.
      state.layerQuery = '';
      state.activeTab = 'content';
    }
    syncTabButtons();
    renderTabBody();
    if (id && opts && opts.fromCanvas) {
      const open = panel.querySelector('.layer-item.open');
      if (open && open.scrollIntoView) open.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  // ------------------------------------------------------------------ panel controls
  function segControl(options, value, onChange) {
    const seg = el('div', { class: 'seg', role: 'group' });
    const current = String(value);
    for (const o of options) {
      const btn = el('button', { type: 'button', text: o.label, 'aria-pressed': String(String(o.value) === current) });
      btn.addEventListener('click', () => {
        for (const c of seg.children) c.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-pressed', 'true');
        onChange(o.value);
      });
      seg.appendChild(btn);
    }
    return seg;
  }

  function rangeNumber(opts) {
    const fmt = (v) => (opts.decimals ? Number(v).toFixed(opts.decimals) : String(Math.round(Number(v))));
    const num = el('input', { type: 'number', min: opts.min, max: opts.max, step: opts.step, 'aria-label': 'Exact value' });
    const range = el('input', { type: 'range', min: opts.min, max: opts.max, step: opts.step, 'aria-label': 'Slider' });
    const start = Math.min(opts.max, Math.max(opts.min, Number(opts.value) || opts.min));
    num.value = fmt(start);
    range.value = String(start);
    range.addEventListener('input', () => {
      const v = Number(range.value);
      num.value = fmt(v);
      opts.onChange(v);
    });
    num.addEventListener('change', () => {
      let v = Number(num.value);
      if (!Number.isFinite(v)) v = start;
      v = Math.min(opts.max, Math.max(opts.min, v));
      num.value = fmt(v);
      range.value = String(v);
      opts.onChange(v);
    });
    return el('div', { class: 'row' }, range, num);
  }

  function buildColorField(layer, origLayer) {
    const d = state.design;
    const isToken = typeof layer.color === 'string' && layer.color.startsWith('@');
    const resolved = toHex6(R.resolveColor(layer.color, d.palette));
    const input = el('input', { type: 'color', 'aria-label': 'Text colour' });
    input.value = resolved;
    const hex = el('span', { class: 'hex', text: resolved });
    const row = el('div', { class: 'color-row' }, input, hex);
    input.addEventListener('input', () => {
      layer.color = input.value;
      hex.textContent = input.value;
      renderPreview();
    });
    if (isToken) {
      row.appendChild(el('button', {
        class: 'link-btn', type: 'button', text: 'Use own colour',
        on: { click: () => { layer.color = resolved; renderPreview(); renderPanel(); } },
      }));
    } else {
      const origColor = origLayer && typeof origLayer.color === 'string' && origLayer.color.startsWith('@') ? origLayer.color : null;
      if (origColor) {
        row.appendChild(el('button', {
          class: 'link-btn', type: 'button', text: 'Use theme colour',
          on: { click: () => { layer.color = origColor; renderPreview(); renderPanel(); } },
        }));
      }
    }
    const label = el('label', { class: 'field-label' }, 'Colour', isToken ? el('span', { class: 'tag-theme', text: 'Theme colour' }) : null);
    return el('div', { class: 'field' }, label, row);
  }

  function buildNudge(layer) {
    const stepX = Math.max(1, Math.round((Number(state.design.width) || 100) * 0.012));
    const stepY = Math.max(1, Math.round((Number(state.design.height) || 100) * 0.012));
    const move = (dx, dy) => {
      layer.x = Math.round((Number(layer.x) || 0) + dx);
      layer.y = Math.round((Number(layer.y) || 0) + dy);
      renderPreview();
    };
    const btn = (text, dx, dy, label) => el('button', {
      class: 'btn btn-ghost btn-sm', type: 'button', text, 'aria-label': label, on: { click: () => move(dx, dy) },
    });
    return el('div', { class: 'field' },
      el('label', { text: 'Move by a little' }),
      el('div', { class: 'nudge-grid' },
        btn('Left', -stepX, 0, 'Move left'), btn('Right', stepX, 0, 'Move right'),
        btn('Up', 0, -stepY, 'Move up'), btn('Down', 0, stepY, 'Move down'),
      ),
    );
  }

  async function prepareImageFile(file) {
    if (!file.type || !file.type.startsWith('image/')) throw new Error('Please choose an image file (PNG, JPG, WEBP or GIF).');
    if (file.size > 10 * 1024 * 1024) throw new Error('That image is bigger than 10 MB. Please choose a smaller one.');
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('That image could not be read.'));
      reader.readAsDataURL(file);
    });
    // Very large photos are scaled down to keep the editor and downloads fast.
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('That image could not be opened.'));
      im.src = dataUrl;
    });
    const MAX = 2200;
    if (Math.max(img.naturalWidth, img.naturalHeight) <= MAX) return dataUrl;
    const k = MAX / Math.max(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const keepAlpha = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/gif';
    return keepAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9);
  }

  function buildLayerBody(layer) {
    const d = state.design;
    const origLayer = (state.template.layers || []).find((l) => l.id === layer.id);
    const body = el('div', { class: 'layer-body' });

    if (layer.type === 'text') {
      const ta = el('textarea', { maxlength: 800, 'aria-label': 'Text', spellcheck: 'false' });
      ta.value = layer.text == null ? '' : String(layer.text);
      ta.addEventListener('input', () => { layer.text = ta.value; renderPreview(); });
      body.appendChild(el('div', { class: 'field' }, el('label', { text: 'Text (English or Bangla)' }), ta));

      const fontSel = el('select', { 'aria-label': 'Font' });
      for (const f of R.FONT_LIST) fontSel.appendChild(el('option', { value: f.id, text: f.label }));
      fontSel.value = R.FONTS[layer.font] ? layer.font : 'bengali';
      fontSel.addEventListener('change', () => { layer.font = fontSel.value; renderPreview(); });
      body.appendChild(el('div', { class: 'field' }, el('label', { text: 'Font' }), fontSel));

      const origSize = Number((origLayer && origLayer.size) || layer.size || 40);
      body.appendChild(el('div', { class: 'field' },
        el('label', { text: 'Text size' }),
        rangeNumber({
          min: Math.max(4, Math.round(origSize * 0.35)),
          max: Math.round(origSize * 2.4),
          step: 1,
          value: layer.size,
          onChange: (v) => { layer.size = v; renderPreview(); },
        }),
      ));

      body.appendChild(el('div', { class: 'field' },
        el('label', { text: 'Weight' }),
        segControl(R.WEIGHTS, layer.weight, (v) => { layer.weight = v; renderPreview(); }),
      ));

      body.appendChild(el('div', { class: 'field' },
        el('label', { text: 'Align' }),
        segControl(
          [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Centre' }, { value: 'right', label: 'Right' }],
          layer.align || 'left',
          (v) => { layer.align = v; renderPreview(); },
        ),
      ));

      body.appendChild(buildColorField(layer, origLayer));

      body.appendChild(el('div', { class: 'field' },
        el('label', { text: 'Line spacing' }),
        rangeNumber({
          min: 0.9, max: 2.2, step: 0.05, decimals: 2, value: Number(layer.lineHeight) || 1.25,
          onChange: (v) => { layer.lineHeight = v; renderPreview(); },
        }),
      ));
    } else {
      const isLogo = layer.placeholder === 'logo';
      const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', 'aria-label': 'Upload image' });
      file.addEventListener('change', async () => {
        const f = file.files && file.files[0];
        if (!f) return;
        try {
          const url = await prepareImageFile(f);
          layer.src = url;
          renderPreview();
          renderPanel();
          toast('Image added. Drag it on the preview, or use the round handle to resize it.', 'ok');
        } catch (err) {
          toast(err.message || 'Could not use that image.', 'error');
        } finally {
          file.value = '';
        }
      });
      const upLabel = el('label', { class: `btn btn-soft btn-sm upload-btn${layer.src ? '' : ' is-empty'}` },
        layer.src ? 'Change image' : (isLogo ? 'Upload logo' : 'Upload photo'), file);
      const row = el('div', { class: 'upload-row' }, upLabel);
      if (layer.src) {
        row.appendChild(el('button', {
          class: 'btn btn-ghost btn-sm', type: 'button', text: 'Remove',
          on: { click: () => { layer.src = ''; renderPreview(); renderPanel(); } },
        }));
      }
      const note = layer.src
        ? 'Your image stays on this device. It is not sent to the server.'
        : (isLogo ? 'No logo yet. The dashed box is a placeholder.' : 'No photo yet. The grey box is a placeholder.');
      body.appendChild(el('div', { class: 'field' },
        el('label', { text: isLogo ? 'Logo image' : 'Photo' }), row, el('p', { class: 'mini-note', text: note }),
      ));

      if (layer.src) {
        const fitSel = el('select', { 'aria-label': 'Image fit' },
          el('option', { value: 'cover', text: 'Fill the frame (crop)' }),
          el('option', { value: 'contain', text: 'Fit inside (no crop)' }),
        );
        fitSel.value = layer.fit === 'contain' ? 'contain' : 'cover';
        fitSel.addEventListener('change', () => { layer.fit = fitSel.value; renderPreview(); });
        body.appendChild(el('div', { class: 'field' }, el('label', { text: 'Image fit' }), fitSel));
      }

      const maxR = Math.max(0, Math.round(Math.min(Number(layer.w) || 100, Number(layer.h) || 100) / 2));
      body.appendChild(el('div', { class: 'field' },
        el('label', { text: 'Round corners' }),
        rangeNumber({
          min: 0, max: maxR, step: 1, value: Math.min(Number(layer.radius) || 0, maxR),
          onChange: (v) => { layer.radius = v; renderPreview(); },
        }),
      ));
    }

    body.appendChild(buildNudge(layer));
    return body;
  }

  function syncTabButtons() {
    for (const key of Object.keys(tabButtons)) {
      const btn = tabButtons[key];
      const on = key === state.activeTab;
      btn.setAttribute('aria-selected', String(on));
      btn.tabIndex = on ? 0 : -1;
    }
  }

  function switchTab(tab) {
    if (tab !== 'content' && tab !== 'colours') return;
    state.activeTab = tab;
    syncTabButtons();
    renderTabBody();
    if (panel.scrollHeight > panel.clientHeight && panel.scrollTop > 120) panel.scrollTop = 0;
  }

  function layerMatchesQuery(layer, q) {
    if (!q) return true;
    const hay = `${layer.label || ''} ${layer.text || ''} ${R.layerTypeName(layer)}`.toLowerCase();
    return hay.includes(q);
  }

  function buildLayerItem(layer) {
    const isOpen = layer.id === state.selectedId;
    const item = el('div', { class: `layer-item${isOpen ? ' open' : ''}` });
    const iconText = layer.type === 'text' ? 'T' : (layer.placeholder === 'logo' ? 'L' : 'P');
    const head = el('button', {
      class: 'layer-head', type: 'button', 'aria-expanded': String(isOpen),
      on: { click: () => { if (state.selectedId === layer.id) selectLayer(null); else selectLayer(layer.id); } },
    },
      el('span', { class: `layer-icon${layer.type === 'image' ? ' img' : ''}`, text: iconText, 'aria-hidden': 'true' }),
      el('span', { class: 'layer-name', text: layer.label || R.layerTypeName(layer) }),
      el('span', { class: 'layer-kind', text: R.layerTypeName(layer) }),
      el('span', { class: 'layer-chev', text: '›', 'aria-hidden': 'true' }),
    );
    item.appendChild(head);
    if (isOpen) item.appendChild(buildLayerBody(layer));
    return item;
  }

  function renderLayerList(list) {
    const d = state.design;
    if (!d) return;
    const q = state.layerQuery.trim().toLowerCase();
    const editable = d.layers.filter((l) => l.type === 'text' || l.type === 'image');
    const shown = editable.filter((l) => layerMatchesQuery(l, q));
    list.textContent = '';
    if (!shown.length) {
      const box = el('div', { class: 'layer-empty' });
      box.appendChild(el('p', { text: q ? `No text or photo matches “${state.layerQuery.trim()}”.` : 'This template has no editable text or photos.' }));
      if (q) {
        box.appendChild(el('button', {
          class: 'link-btn', type: 'button', text: 'Show all',
          on: { click: () => { state.layerQuery = ''; renderTabBody(); } },
        }));
      }
      list.appendChild(box);
      return;
    }
    for (const layer of shown) list.appendChild(buildLayerItem(layer));
  }

  function buildContentTab() {
    const d = state.design;
    const frag = document.createDocumentFragment();
    const editable = d.layers.filter((l) => l.type === 'text' || l.type === 'image');

    // Short 3-step guide, shown until the user picks something to edit.
    if (!state.selectedId && editable.length) {
      frag.appendChild(el('ol', { class: 'how-steps', 'aria-label': 'How to use the editor' },
        el('li', {}, el('b', { text: '1', 'aria-hidden': 'true' }), 'Tap text or photo'),
        el('li', {}, el('b', { text: '2', 'aria-hidden': 'true' }), 'Change it here'),
        el('li', {}, el('b', { text: '3', 'aria-hidden': 'true' }), 'Download PNG or PDF'),
      ));
    }

    const list = el('div', { class: 'layer-list' });
    if (editable.length > 7) {
      const input = el('input', {
        type: 'search', placeholder: 'Find a text or photo…', autocomplete: 'off',
        'aria-label': 'Find a text or photo in this template',
      });
      input.value = state.layerQuery;
      input.addEventListener('input', () => {
        state.layerQuery = input.value;
        renderLayerList(list);
      });
      frag.appendChild(el('div', { class: 'layer-search' }, input));
    }

    renderLayerList(list);
    frag.appendChild(list);
    frag.appendChild(el('p', { class: 'panel-note', text: `Downloads use the print size ${Math.round(Number(d.widthMm))} × ${Math.round(Number(d.heightMm))} mm.` }));
    return frag;
  }

  function buildColoursTab() {
    const d = state.design;
    const frag = document.createDocumentFragment();
    frag.appendChild(el('p', { class: 'panel-note tab-lead', text: 'Change a colour once and the whole design updates.' }));
    const palKeys = Object.keys(d.palette || {});
    if (!palKeys.length) {
      frag.appendChild(el('p', { class: 'panel-note', text: 'This template has no theme colours.' }));
      return frag;
    }
    const grid = el('div', { class: 'palette-grid' });
    for (const key of palKeys) {
      const input = el('input', { type: 'color', 'aria-label': (d.paletteLabels && d.paletteLabels[key]) || key, dataset: { token: key } });
      input.value = toHex6(R.resolveColor(d.palette[key], d.palette));
      input.addEventListener('input', () => {
        d.palette[key] = input.value;
        renderPreview();
      });
      grid.appendChild(el('label', { class: 'palette-item' }, input, el('span', { text: (d.paletteLabels && d.paletteLabels[key]) || key })));
    }
    frag.appendChild(grid);
    frag.appendChild(el('p', { class: 'panel-note', text: 'Tip: use Reset at the top to get the original colours back.' }));
    return frag;
  }

  function renderTabBody() {
    if (!tabBodyEl || !state.design) return;
    tabBodyEl.textContent = '';
    tabBodyEl.appendChild(state.activeTab === 'colours' ? buildColoursTab() : buildContentTab());
  }

  function renderPanel() {
    panel.textContent = '';
    tabBodyEl = null;
    for (const key of Object.keys(tabButtons)) delete tabButtons[key];
    const d = state.design;
    if (!d) return;

    panel.appendChild(el('div', { class: 'panel-head' },
      el('div', {},
        el('h2', { text: d.name }),
        el('p', { text: `${R.categoryName(state.categories, d.category)} · ${R.sizeLabel(d)}` }),
      ),
    ));
    panel.appendChild(el('p', { class: 'panel-note', text: 'Pick a text or photo on the preview, or choose it from the list.' }));

    const tabs = el('div', { class: 'panel-tabs', role: 'tablist', 'aria-label': 'Editor sections' });
    const addTab = (key, label) => {
      const b = el('button', { class: 'panel-tab', type: 'button', role: 'tab', text: label });
      b.addEventListener('click', () => switchTab(key));
      tabButtons[key] = b;
      tabs.appendChild(b);
    };
    addTab('content', 'Text & photos');
    addTab('colours', 'Colours');
    panel.appendChild(tabs);

    tabBodyEl = el('div', { class: 'panel-tab-body' });
    panel.appendChild(tabBodyEl);
    syncTabButtons();
    renderTabBody();
  }

  // ------------------------------------------------------------------ actions
  function setButtonsEnabled(on) {
    resetBtn.disabled = !on;
    pngBtn.disabled = !on;
    pdfBtn.disabled = !on;
  }

  resetBtn.addEventListener('click', () => {
    if (!state.template) return;
    state.design = structuredClone(state.template);
    state.layerQuery = '';
    if (state.selectedId && !state.design.layers.some((l) => l.id === state.selectedId && !l.deco)) state.selectedId = null;
    renderPreview();
    renderPanel();
    toast('Design reset to the original template.');
  });

  async function download(kind) {
    if (!state.design) return;
    setBusy(true, kind === 'png' ? 'Making your PNG…' : 'Making your PDF…');
    await nextPaint();
    try {
      if (kind === 'png') await X.downloadPNG(state.design);
      else await X.downloadPDF(state.design);
      setBusy(false);
      toast(kind === 'png' ? 'PNG is ready. Please check your Downloads.' : 'PDF is ready. Please check your Downloads.', 'ok');
    } catch (err) {
      console.error(err);
      setBusy(false);
      toast(err && err.message ? err.message : 'The download failed. Please try again.', 'error');
    }
  }
  pngBtn.addEventListener('click', () => download('png'));
  pdfBtn.addEventListener('click', () => download('pdf'));

  function showError(message, actionText, action) {
    wrap.hidden = true;
    stageHint.hidden = true;
    panel.textContent = '';
    errorBox.hidden = false;
    errorBox.textContent = '';
    errorBox.appendChild(el('div', { class: 'brand-mark', 'aria-hidden': 'true', text: '◆' }));
    errorBox.appendChild(el('h2', { text: 'Template not available' }));
    errorBox.appendChild(el('p', { class: 'panel-note', text: message }));
    const a = el('a', { class: 'btn btn-primary', href: '/', text: actionText || 'Browse templates' });
    errorBox.appendChild(a);
    if (action) {
      const b = el('button', { class: 'btn btn-ghost', type: 'button', text: actionText, on: { click: action } });
      errorBox.replaceChildren(errorBox.children[0], errorBox.children[1], errorBox.children[2], b);
    }
    setButtonsEnabled(false);
  }

  // ------------------------------------------------------------------ start
  async function init() {
    const parts = location.pathname.split('/').filter(Boolean);
    state.templateId = decodeURIComponent(parts[parts.length - 1] || '');
    try {
      const res = await fetch('/api/site', { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load the site data.');
      const data = await res.json();
      state.categories = data.categories || [];
      const tpl = (data.templates || []).find((t) => t.id === state.templateId);
      if (!tpl) {
        nameEl.textContent = 'Template not found';
        showError('We could not find this template. It may have been removed from the gallery.');
        return;
      }
      state.template = structuredClone(tpl);
      state.design = structuredClone(tpl);
      document.title = `${tpl.name} · ${(data.site && data.site.name) || 'Noksha'}`;
      nameEl.textContent = tpl.name;
      metaEl.textContent = `${R.categoryName(state.categories, tpl.category)} · ${R.sizeLabel(tpl)}`;

      await R.fontsReady();
      wrap.hidden = false;
      renderPreview();
      renderPanel();
      fitCanvas();
      setButtonsEnabled(true);
    } catch (err) {
      console.error(err);
      showError('The editor could not load. Please check your connection, then try again.', 'Try again', () => location.reload());
      setButtonsEnabled(false);
    }
  }

  window.addEventListener('resize', fitCanvas);
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => fitCanvas());
    ro.observe(stage);
  }

  init();
})();
