/* Noksha admin panel logic. Talks only to the admin API under the secret path.
 * The password is checked on the server; nothing secret is stored in this file.
 */
(function () {
  'use strict';

  const R = window.NokshaRender;
  const $ = (id) => document.getElementById(id);

  const bootEl = $('boot');
  const loginView = $('login-view');
  const appView = $('app-view');
  const loginForm = $('login-form');
  const loginPassword = $('login-password');
  const loginError = $('login-error');
  const loginSubmit = $('login-submit');
  const logoutBtn = $('logout-btn');
  const newBtn = $('new-btn');
  const listEl = $('tpl-list');
  const emptyEl = $('admin-empty');
  const gridEl = $('admin-grid');
  const previewStage = $('preview-stage');
  const previewMeta = $('preview-meta');
  const formEl = $('admin-form');
  const saveBtn = $('save-btn');
  const discardBtn = $('discard-btn');
  const dirtyState = $('dirty-state');
  const editingTitle = $('editing-title');
  const toastEl = $('toast');

  const state = {
    categories: [],
    templates: [],
    current: null,
    original: null,
    isNew: false,
    dirty: false,
    saving: false,
  };

  // ------------------------------------------------------------------ small helpers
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

  let toastTimer = 0;
  function toast(message, kind) {
    toastEl.textContent = message;
    toastEl.className = `toast show${kind ? ` ${kind}` : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.className = 'toast'; }, kind === 'error' ? 5200 : 3200);
  }

  function isToken(v) { return typeof v === 'string' && v.startsWith('@'); }
  function tokenKey(v) { return v.slice(1); }
  function hex6(v, palette) {
    const raw = isToken(v) ? R.resolveColor(v, palette || {}) : String(v || '');
    const s = raw.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
    return '#000000';
  }
  function paletteKeyName(key) {
    const d = state.current;
    return (d && d.paletteLabels && d.paletteLabels[key]) || key;
  }
  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
  function round1(v) { return Math.round(Number(v) * 10) / 10; }
  function tokenExists(key) { return state.current && state.current.palette && Object.prototype.hasOwnProperty.call(state.current.palette, key); }

  async function api(path, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    const options = Object.assign({ credentials: 'same-origin' }, opts, { headers });
    if (opts.json !== undefined) {
      options.body = JSON.stringify(opts.json);
      headers['Content-Type'] = 'application/json';
      delete options.json;
    }
    let res;
    try {
      res = await fetch(`api/${path}`, options);
    } catch (e) {
      throw new Error('Network error. Please check your connection and try again.');
    }
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (res.status === 401) {
      showLogin();
      throw new Error((data && data.error) || 'Please log in again.');
    }
    if (!res.ok) throw new Error((data && data.error) || 'Something went wrong. Please try again.');
    return data;
  }

  // ------------------------------------------------------------------ login / logout
  function showLogin() {
    bootEl.hidden = true;
    appView.hidden = true;
    loginView.hidden = false;
    loginError.hidden = true;
    loginSubmit.disabled = false;
    loginSubmit.textContent = 'Log in';
    loginPassword.value = '';
    setTimeout(() => { try { loginPassword.focus(); } catch (e) { /* ignore */ } }, 30);
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = loginPassword.value;
    if (!password) { loginError.textContent = 'Please type the admin password.'; loginError.hidden = false; return; }
    loginError.hidden = true;
    loginSubmit.disabled = true;
    loginSubmit.textContent = 'Checking…';
    try {
      await api('login', { method: 'POST', json: { password } });
      loginPassword.value = '';
      await showApp();
    } catch (err) {
      loginError.textContent = err.message || 'Could not log in.';
      loginError.hidden = false;
      loginSubmit.disabled = false;
      loginSubmit.textContent = 'Log in';
      loginPassword.select();
    }
  });

  logoutBtn.addEventListener('click', async () => {
    if (state.dirty && !window.confirm('You have unsaved changes. Log out anyway?')) return;
    try { await api('logout', { method: 'POST' }); } catch (e) { /* ignore */ }
    clearEditor();
    state.dirty = false;
    showLogin();
  });

  async function showApp() {
    bootEl.hidden = true;
    loginView.hidden = true;
    appView.hidden = false;
    loginError.hidden = true;
    await R.fontsReady();
    await loadTemplates();
    if (!state.current) {
      emptyEl.hidden = false;
      gridEl.hidden = true;
    }
  }

  async function loadTemplates() {
    const data = await api('templates');
    state.categories = data.categories || [];
    state.templates = data.templates || [];
    renderList();
  }

  // ------------------------------------------------------------------ template list
  function renderList() {
    listEl.textContent = '';
    if (!state.templates.length) {
      listEl.appendChild(el('p', { class: 'side-empty', text: 'No templates yet. Press “New template” to add the first one.' }));
      return;
    }
    for (const t of state.templates) {
      const active = state.current && !state.isNew && state.current.id === t.id;
      const item = el('div', { class: `tpl-item${active ? ' active' : ''}`, dataset: { id: t.id } });
      const openBtn = el('button', { class: 'tpl-open', type: 'button', on: { click: () => requestOpen(t.id) } },
        el('span', { class: 'tpl-name', text: t.name }),
        el('span', { class: 'tpl-meta', text: `${R.categoryName(state.categories, t.category)} · ${Math.round(t.widthMm)} × ${Math.round(t.heightMm)} mm` }),
      );
      const actions = el('div', { class: 'tpl-actions' },
        el('button', { class: 'icon-btn', type: 'button', text: 'Copy', title: 'Duplicate this template', on: { click: () => duplicateTemplate(t.id) } }),
        el('button', { class: 'icon-btn danger', type: 'button', text: 'Delete', title: 'Delete this template', on: { click: () => deleteTemplate(t) } }),
      );
      item.append(openBtn, actions);
      listEl.appendChild(item);
    }
  }

  function syncListName() {
    if (!state.current || state.isNew) return;
    const items = listEl.querySelectorAll('.tpl-item');
    for (const item of items) {
      if (item.dataset.id === state.current.id) {
        const nameEl = item.querySelector('.tpl-name');
        if (nameEl) nameEl.textContent = state.current.name;
      }
    }
  }

  function requestOpen(id) {
    if (state.current && state.dirty) {
      const label = state.isNew ? 'your new template' : 'your unsaved changes';
      if (!window.confirm(`You have not saved ${label}. Open another template and lose them?`)) return;
    }
    const tpl = state.templates.find((t) => t.id === id);
    if (!tpl) return;
    setTemplate(structuredClone(tpl), false);
  }

  function setTemplate(tpl, isNew) {
    state.current = tpl;
    state.original = isNew ? null : structuredClone(tpl);
    state.isNew = isNew;
    state.dirty = isNew;
    state.saving = false;
    emptyEl.hidden = true;
    gridEl.hidden = false;
    renderForm();
    updatePreview();
    renderList();
    updateSaveBar();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function clearEditor() {
    state.current = null;
    state.original = null;
    state.isNew = false;
    state.dirty = false;
    state.saving = false;
    formEl.textContent = '';
    previewStage.textContent = '';
    previewMeta.textContent = '';
    emptyEl.hidden = false;
    gridEl.hidden = true;
    updateSaveBar();
  }

  function markDirty() {
    if (!state.current) return;
    state.dirty = true;
    updateSaveBar();
  }

  function updateSaveBar() {
    const has = !!state.current;
    saveBtn.disabled = !has || !state.dirty || state.saving;
    discardBtn.disabled = !has || !state.dirty || state.saving;
    saveBtn.textContent = state.saving ? 'Saving…' : (state.isNew ? 'Save new template' : 'Save template');
    if (!has) {
      editingTitle.textContent = 'Editing';
      dirtyState.textContent = '';
      dirtyState.classList.remove('dirty');
      return;
    }
    editingTitle.textContent = state.isNew ? `New template · ${state.current.name}` : state.current.name;
    if (state.saving) dirtyState.textContent = 'Saving…';
    else if (state.dirty) dirtyState.textContent = state.isNew ? 'Not saved yet' : 'You have unsaved changes';
    else dirtyState.textContent = 'All changes saved';
    dirtyState.classList.toggle('dirty', state.dirty && !state.saving);
  }

  function updatePreview() {
    const d = state.current;
    if (!d) return;
    try {
      previewStage.replaceChildren(R.buildSVG(d));
    } catch (err) {
      console.error(err);
    }
    previewMeta.textContent = `${d.name} · ${R.categoryName(state.categories, d.category)} · ${Math.round(d.widthMm)} × ${Math.round(d.heightMm)} mm${state.isNew ? ' · not saved yet' : ''}`;
  }

  // ------------------------------------------------------------------ new / copy / delete
  function starterFor(categoryId) {
    const cat = state.categories.find((c) => c.id === categoryId) || state.categories[0];
    const W = Math.round((cat.widthMm * 96) / 25.4);
    const H = Math.round((cat.heightMm * 96) / 25.4);
    const m = Math.min(W, H);
    const titleSize = Math.max(20, Math.round(m * 0.11));
    const subSize = Math.max(12, Math.round(m * 0.048));
    return {
      name: 'New template',
      category: cat.id,
      description: 'Describe this template in one short line.',
      widthMm: cat.widthMm,
      heightMm: cat.heightMm,
      width: W,
      height: H,
      background: { type: 'gradient', color: '#ffffff', from: '@bgFrom', to: '@bgTo', angle: 135, src: '' },
      palette: { bgFrom: '#eef2ff', bgTo: '#c7d2fe', primary: '#1e1b4b', accent: '#f59e0b', soft: '#ffffff' },
      paletteLabels: { bgFrom: 'Background 1', bgTo: 'Background 2', primary: 'Main colour', accent: 'Accent', soft: 'Soft text' },
      layers: [
        { id: 'deco-1', label: 'Decorative circle', type: 'ellipse', x: Math.round(W * 0.62), y: Math.round(-m * 0.12), w: Math.round(m * 0.62), h: Math.round(m * 0.62), fill: '@soft', stroke: 'none', strokeWidth: 0, radius: 0, opacity: 0.28, rotate: 0, deco: true },
        { id: 'deco-2', label: 'Accent bar', type: 'rect', x: Math.round(W * 0.07), y: Math.round(H * 0.3), w: Math.round(W * 0.14), h: Math.max(6, Math.round(m * 0.016)), fill: '@accent', stroke: 'none', strokeWidth: 0, radius: Math.round(m * 0.008), opacity: 1, rotate: 0, deco: true },
        { id: 'logo', label: 'Logo', type: 'image', x: Math.round(W * 0.07), y: Math.round(H * 0.05), w: Math.round(m * 0.17), h: Math.round(m * 0.17), src: '', fit: 'contain', radius: Math.round(m * 0.02), placeholder: 'logo', opacity: 1, rotate: 0, deco: false },
        { id: 'title', label: 'Main title', type: 'text', x: Math.round(W * 0.07), y: Math.round(H * 0.36), w: Math.round(W * 0.86), text: 'Your headline here', font: 'poppins', size: titleSize, weight: 700, color: '@primary', align: 'left', lineHeight: 1.15, letterSpacing: 0, box: null, opacity: 1, rotate: 0, deco: false },
        { id: 'subtitle', label: 'Subtitle', type: 'text', x: Math.round(W * 0.07), y: Math.round(H * 0.36 + titleSize * 1.15 * 2 + m * 0.05), w: Math.round(W * 0.72), text: 'Add your message, date or details', font: 'bengali', size: subSize, weight: 400, color: '@primary', align: 'left', lineHeight: 1.4, letterSpacing: 0, box: null, opacity: 1, rotate: 0, deco: false },
      ],
    };
  }

  newBtn.addEventListener('click', () => {
    if (state.current && state.dirty) {
      const label = state.isNew ? 'your new template' : 'your unsaved changes';
      if (!window.confirm(`You have not saved ${label}. Start a new template and lose them?`)) return;
    }
    setTemplate(starterFor(state.categories[0] ? state.categories[0].id : 'banner'), true);
    toast('New template started. Change the name, category and fields, then press Save new template.');
  });

  function duplicateTemplate(id) {
    if (state.current && state.dirty) {
      const label = state.isNew ? 'your new template' : 'your unsaved changes';
      if (!window.confirm(`You have not saved ${label}. Copy another template and lose them?`)) return;
    }
    const src = state.templates.find((t) => t.id === id);
    if (!src) return;
    const copy = structuredClone(src);
    delete copy.id;
    delete copy.createdAt;
    delete copy.updatedAt;
    copy.name = `${src.name} (copy)`.slice(0, 80);
    setTemplate(copy, true);
    toast('Copy opened as a new template. Edit it, then press Save new template.');
  }

  async function deleteTemplate(t) {
    if (!window.confirm(`Delete “${t.name}”? This cannot be undone.`)) return;
    try {
      await api(`templates/${encodeURIComponent(t.id)}`, { method: 'DELETE' });
      state.templates = state.templates.filter((x) => x.id !== t.id);
      if (state.current && !state.isNew && state.current.id === t.id) clearEditor();
      renderList();
      toast('Template deleted. It is gone from the gallery.', 'ok');
    } catch (err) {
      toast(err.message || 'Could not delete this template.', 'error');
    }
  }

  // ------------------------------------------------------------------ shared form inputs
  function numberInput(value, opts = {}) {
    const inp = el('input', { type: 'number', value: String(value), step: opts.step !== undefined ? opts.step : 1 });
    if (opts.min !== undefined) inp.setAttribute('min', opts.min);
    if (opts.max !== undefined) inp.setAttribute('max', opts.max);
    if (opts.label) inp.setAttribute('aria-label', opts.label);
    const fire = (v) => { if (opts.onInput) opts.onInput(v); else if (opts.onChange) opts.onChange(v); };
    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      if (inp.value !== '' && Number.isFinite(v)) fire(v);
    });
    inp.addEventListener('change', () => {
      let v = Number(inp.value);
      if (inp.value === '' || !Number.isFinite(v)) v = Number(value);
      if (opts.min !== undefined) v = Math.max(opts.min, v);
      if (opts.max !== undefined) v = Math.min(opts.max, v);
      inp.value = String(v);
      if (opts.onChange) opts.onChange(v); else fire(v);
    });
    return inp;
  }

  function selectInput(options, value, onChange, label) {
    const sel = el('select', label ? { 'aria-label': label } : undefined);
    for (const o of options) sel.appendChild(el('option', { value: String(o.value), text: o.label }));
    sel.value = String(value);
    sel.addEventListener('change', () => onChange(sel.value));
    return sel;
  }

  function fieldWrap(labelText, control, hint) {
    return el('div', { class: 'field' },
      el('label', { text: labelText }),
      control,
      hint ? el('p', { class: 'mini-note', text: hint }) : null,
    );
  }

  function colourField(value, onChange) {
    const d = state.current;
    const palette = d.palette || {};
    const token = isToken(value) && tokenExists(tokenKey(value)) ? tokenKey(value) : '';
    const sel = el('select', { 'aria-label': 'Colour source' });
    sel.appendChild(el('option', { value: '', text: 'Custom colour' }));
    for (const key of Object.keys(palette)) {
      sel.appendChild(el('option', { value: key, text: `Theme: ${paletteKeyName(key)}` }));
    }
    sel.value = token;
    const resolved = hex6(value, palette);
    const color = el('input', { type: 'color', 'aria-label': 'Colour' });
    color.value = resolved;
    const hex = el('span', { class: 'hex', text: resolved });
    sel.addEventListener('change', () => {
      onChange(sel.value ? `@${sel.value}` : color.value, true);
    });
    color.addEventListener('input', () => {
      hex.textContent = color.value;
      if (token) {
        palette[token] = color.value;
        onChange(`@${token}`, false);
        syncPaletteInputs();
      } else {
        onChange(color.value, false);
      }
    });
    return el('div', { class: 'colorfield' }, sel, color, hex);
  }

  function syncPaletteInputs() {
    const d = state.current;
    if (!d) return;
    for (const inp of formEl.querySelectorAll('input[data-pal-key]')) {
      const key = inp.dataset.palKey;
      if (d.palette && d.palette[key]) inp.value = hex6(d.palette[key]);
    }
  }

  async function uploadImageFile(file) {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Please choose a PNG, JPG, WEBP or GIF image.');
    if (file.size > 10 * 1024 * 1024) throw new Error('That image is bigger than 10 MB. Please choose a smaller one.');
    const fd = new FormData();
    fd.append('file', file);
    const data = await api('upload', { method: 'POST', body: fd });
    return data.url;
  }

  // Upload button. onDone(url) runs after a successful upload.
  function uploadButton(labelText, onDone) {
    const input = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', 'aria-label': labelText });
    const label = el('label', { class: 'btn btn-soft btn-sm upload-btn' }, labelText, input);
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const original = label.firstChild.textContent;
      label.firstChild.textContent = 'Uploading…';
      try {
        const url = await uploadImageFile(file);
        onDone(url);
        toast('Image uploaded and added to the template. Remember to save.', 'ok');
      } catch (err) {
        toast(err.message || 'Upload failed. Please try again.', 'error');
      } finally {
        label.firstChild.textContent = original;
        input.value = '';
      }
    });
    return label;
  }

  // ------------------------------------------------------------------ form builder
  function card(title, ...children) {
    return el('section', { class: 'form-card' }, el('h3', { text: title }), ...children);
  }

  function tagOf(layer) {
    if (layer.type === 'text') return 'Text';
    return layer.placeholder === 'logo' ? 'Logo' : 'Photo';
  }

  function renderForm() {
    formEl.textContent = '';
    const d = state.current;
    if (!d) return;
    if (!d.palette) d.palette = {};
    if (!d.paletteLabels) d.paletteLabels = {};
    if (!d.background) d.background = { type: 'solid', color: '#ffffff', from: '#ffffff', to: '#dddddd', angle: 135, src: '' };

    formEl.appendChild(buildDetailsCard(d));
    formEl.appendChild(buildBackgroundCard(d));
    formEl.appendChild(buildPaletteCard(d));
    formEl.appendChild(buildTextCard(d));
    formEl.appendChild(buildImageCard(d));
    formEl.appendChild(buildAdvancedCard(d));
    updateSaveBar();
  }

  // --- template details ---
  function buildDetailsCard(d) {
    const nameIn = el('input', { type: 'text', value: d.name, maxlength: 80, 'aria-label': 'Template name' });
    nameIn.addEventListener('input', () => {
      d.name = nameIn.value;
      markDirty();
      syncListName();
      updatePreview();
      updateSaveBar();
    });

    const catSel = selectInput(
      state.categories.map((c) => ({ value: c.id, label: c.name })),
      d.category,
      (val) => {
        const prev = state.categories.find((c) => c.id === d.category);
        const next = state.categories.find((c) => c.id === val);
        d.category = val;
        if (next && prev && Math.abs(Number(d.widthMm) - prev.widthMm) < 0.01 && Math.abs(Number(d.heightMm) - prev.heightMm) < 0.01) {
          applySize(next.widthMm, next.heightMm);
        }
        markDirty();
        updatePreview();
        renderList();
        renderForm();
      },
      'Category',
    );
    const catHint = (state.categories.find((c) => c.id === d.category) || {}).hint || '';

    const descIn = el('input', { type: 'text', value: d.description || '', maxlength: 200, 'aria-label': 'Short description', placeholder: 'One short line for the gallery card' });
    descIn.addEventListener('input', () => { d.description = descIn.value; markDirty(); });

    const wIn = numberInput(d.widthMm, { min: 20, max: 6000, step: 1, label: 'Width in mm', onChange: (v) => { applySize(v, d.heightMm); wIn.value = String(d.widthMm); updateSaveBar(); } });
    const hIn = numberInput(d.heightMm, { min: 20, max: 6000, step: 1, label: 'Height in mm', onChange: (v) => { applySize(d.widthMm, v); hIn.value = String(d.heightMm); updateSaveBar(); } });
    const sizeNote = el('p', { class: 'mini-note', text: `Design space: ${Math.round(d.width)} × ${Math.round(d.height)} units. Changing the size scales all elements to fit.` });
    sizeNote.dataset.sizeNote = '1';

    return card('Template details',
      fieldWrap('Template name', nameIn),
      fieldWrap('Category (where it shows in the gallery)', catSel, catHint),
      fieldWrap('Short description', descIn),
      el('div', { class: 'grid-2' }, fieldWrap('Width (mm)', wIn), fieldWrap('Height (mm)', hIn)),
      sizeNote,
    );
  }

  function applySize(newWmm, newHmm) {
    const d = state.current;
    newWmm = clamp(Number(newWmm) || d.widthMm, 20, 6000);
    newHmm = clamp(Number(newHmm) || d.heightMm, 20, 6000);
    const newW = Math.round((newWmm * 96) / 25.4);
    const newH = Math.round((newHmm * 96) / 25.4);
    const oldW = Number(d.width) || newW;
    const oldH = Number(d.height) || newH;
    const sx = newW / oldW;
    const sy = newH / oldH;
    if (Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002) {
      const sm = Math.min(sx, sy);
      for (const l of d.layers || []) {
        l.x = Math.round((Number(l.x) || 0) * sx);
        l.y = Math.round((Number(l.y) || 0) * sy);
        l.w = Math.round((Number(l.w) || 0) * sx * 100) / 100;
        if (l.type === 'text') {
          l.size = round1((Number(l.size) || 0) * sm);
          l.letterSpacing = round1((Number(l.letterSpacing) || 0) * sx);
          if (l.box) {
            l.box.padY = round1((Number(l.box.padY) || 0) * sy);
            l.box.padX = round1((Number(l.box.padX) || 0) * sx);
            l.box.radius = round1((Number(l.box.radius) || 0) * sm);
          }
        } else {
          l.h = Math.round((Number(l.h) || 0) * sy * 100) / 100;
          if (l.type === 'rect' || l.type === 'image') l.radius = round1((Number(l.radius) || 0) * sm);
          if (l.type === 'rect' || l.type === 'ellipse') l.strokeWidth = round1((Number(l.strokeWidth) || 0) * sm);
        }
      }
    }
    d.widthMm = round1(newWmm);
    d.heightMm = round1(newHmm);
    d.width = newW;
    d.height = newH;
    markDirty();
    updatePreview();
    const note = formEl.querySelector('[data-size-note]');
    if (note) note.textContent = `Design space: ${newW} × ${newH} units. Changing the size scales all elements to fit.`;
    updateSaveBar();
  }

  // --- background ---
  function buildBackgroundCard(d) {
    const bg = d.background;
    const typeSel = selectInput(
      [{ value: 'solid', label: 'Solid colour' }, { value: 'gradient', label: 'Gradient (two colours)' }, { value: 'image', label: 'Uploaded background image' }],
      bg.type || 'solid',
      (val) => { bg.type = val; markDirty(); updatePreview(); renderForm(); },
      'Background type',
    );
    const parts = [fieldWrap('Background type', typeSel)];
    const setter = (key) => (v, structural) => {
      bg[key] = v;
      markDirty();
      if (structural) renderForm(); else updatePreview();
    };

    if ((bg.type || 'solid') === 'solid') {
      parts.push(fieldWrap('Background colour', colourField(bg.color, setter('color'))));
    } else if (bg.type === 'gradient') {
      parts.push(el('div', { class: 'grid-2' },
        fieldWrap('Gradient colour 1', colourField(bg.from, setter('from'))),
        fieldWrap('Gradient colour 2', colourField(bg.to, setter('to'))),
      ));
      const angle = el('input', { type: 'range', min: 0, max: 360, step: 5, value: String(Number(bg.angle) || 0), 'aria-label': 'Gradient angle' });
      const out = el('span', { class: 'hex', text: `${Math.round(Number(bg.angle) || 0)}°` });
      angle.addEventListener('input', () => { bg.angle = Number(angle.value); out.textContent = `${bg.angle}°`; markDirty(); updatePreview(); });
      parts.push(fieldWrap('Gradient direction', el('div', { class: 'row' }, angle, out)));
    } else {
      const row = el('div', { class: 'upload-row' });
      if (bg.src) row.appendChild(el('img', { class: 'bg-thumb', src: bg.src, alt: 'Background preview' }));
      row.appendChild(uploadButton(bg.src ? 'Change background image' : 'Upload background image', (url) => {
        bg.src = url;
        bg.type = 'image';
        markDirty();
        renderForm();
        updatePreview();
      }));
      if (bg.src) {
        row.appendChild(el('button', { class: 'btn btn-danger-soft btn-sm', type: 'button', text: 'Remove image', on: { click: () => { bg.src = ''; markDirty(); renderForm(); updatePreview(); } } }));
      }
      parts.push(fieldWrap('Background image', row, 'Use a big image for the best print result. It is placed behind your text and logo.'));
      parts.push(fieldWrap('Fallback colour', colourField(bg.color, setter('color'))));
    }
    return card('Background', ...parts);
  }

  // --- theme colours ---
  function buildPaletteCard(d) {
    const list = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } });
    const keys = Object.keys(d.palette);
    if (!keys.length) list.appendChild(el('p', { class: 'mini-note', text: 'No theme colours yet. Add one to use it in text and backgrounds.' }));
    for (const key of keys) {
      const labelIn = el('input', { type: 'text', value: d.paletteLabels[key] || key, maxlength: 40, placeholder: key, 'aria-label': `Name for the ${key} colour` });
      labelIn.addEventListener('input', () => {
        d.paletteLabels[key] = labelIn.value;
        markDirty();
      });
      const colorIn = el('input', { type: 'color', 'aria-label': `Colour value for ${key}`, dataset: { palKey: key } });
      colorIn.value = hex6(d.palette[key]);
      colorIn.addEventListener('input', () => {
        d.palette[key] = colorIn.value;
        markDirty();
        updatePreview();
      });
      const row = el('div', { class: 'pal-row' },
        labelIn,
        colorIn,
        el('button', { class: 'icon-btn danger', type: 'button', text: 'Remove', title: `Remove theme colour ${key}`, on: { click: () => removePaletteKey(key) } }),
      );
      list.appendChild(el('div', {}, row, el('div', { style: { marginTop: '3px' } }, el('code', { text: `@${key}` }))));
    }
    return card('Theme colours',
      el('p', { class: 'mini-note', text: 'These colours are shared by the design. Users can change them in the editor, and the whole design updates.' }),
      list,
      el('div', { class: 'add-btn-row' },
        el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Add theme colour', on: { click: addPaletteKey } }),
      ),
    );
  }

  function addPaletteKey() {
    const d = state.current;
    let n = Object.keys(d.palette).length + 1;
    let key = `color${n}`;
    while (d.palette[key]) { n += 1; key = `color${n}`; }
    d.palette[key] = '#4f46e5';
    d.paletteLabels[key] = `Colour ${n}`;
    markDirty();
    renderForm();
    updatePreview();
  }

  function removePaletteKey(key) {
    const d = state.current;
    const token = `@${key}`;
    const used = (d.layers || []).some((l) => l.fill === token || l.stroke === token || l.color === token || (l.box && l.box.fill === token))
      || (d.background && (d.background.color === token || d.background.from === token || d.background.to === token));
    if (used && !window.confirm(`“${paletteKeyName(key)}” is used by this template. Remove it anyway? Those parts will turn black.`)) return;
    delete d.palette[key];
    delete d.paletteLabels[key];
    markDirty();
    renderForm();
    updatePreview();
  }

  // --- text fields ---
  function buildTextCard(d) {
    const layers = d.layers || [];
    const cardEl = el('section', { class: 'form-card' }, el('h3', { text: 'Text fields' }),
      el('p', { class: 'mini-note', text: 'These are the words users can edit. Change the default text here, then save.' }));
    let openCount = 0;
    layers.forEach((layer) => {
      if (layer.type !== 'text') return;
      const sumText = el('span', { text: layer.label || 'Text field' });
      const details = el('details');
      if (openCount === 0) details.open = true;
      openCount += 1;
      details.appendChild(el('summary', {}, sumText, el('span', { class: 'sum-kind', text: 'Text' })));
      const body = el('div', { class: 'details-body' });

      const labelIn = el('input', { type: 'text', value: layer.label || '', maxlength: 60, 'aria-label': 'Field name' });
      labelIn.addEventListener('input', () => { layer.label = labelIn.value; sumText.textContent = labelIn.value || 'Text field'; markDirty(); });

      const ta = el('textarea', { maxlength: 800, 'aria-label': 'Default text', spellcheck: 'false' });
      ta.value = layer.text == null ? '' : String(layer.text);
      ta.addEventListener('input', () => { layer.text = ta.value; markDirty(); updatePreview(); });

      const fontSel = selectInput(R.FONT_LIST.map((f) => ({ value: f.id, label: f.label })), R.FONTS[layer.font] ? layer.font : 'bengali',
        (v) => { layer.font = v; markDirty(); updatePreview(); }, 'Font');
      const weightSel = selectInput(R.WEIGHTS.map((w) => ({ value: w.value, label: w.label })), Number(layer.weight) || 400,
        (v) => { layer.weight = Number(v); markDirty(); updatePreview(); }, 'Weight');
      const alignSel = selectInput([{ value: 'left', label: 'Left' }, { value: 'center', label: 'Centre' }, { value: 'right', label: 'Right' }], layer.align || 'left',
        (v) => { layer.align = v; markDirty(); updatePreview(); }, 'Align');
      const sizeIn = numberInput(layer.size, { min: 4, max: 4000, step: 1, label: 'Font size', onInput: (v) => { layer.size = v; markDirty(); updatePreview(); } });
      const lhIn = numberInput(layer.lineHeight !== undefined ? layer.lineHeight : 1.25, { min: 0.8, max: 3, step: 0.05, label: 'Line spacing', onInput: (v) => { layer.lineHeight = v; markDirty(); updatePreview(); } });
      const lsIn = numberInput(layer.letterSpacing || 0, { min: -20, max: 300, step: 0.5, label: 'Letter spacing', onInput: (v) => { layer.letterSpacing = v; markDirty(); updatePreview(); } });
      const color = colourField(layer.color || '#111111', (v, structural) => { layer.color = v; markDirty(); if (structural) renderForm(); else updatePreview(); });

      body.append(
        fieldWrap('Field name (shown in the editor)', labelIn),
        fieldWrap('Default text', ta, 'Bangla and English both work. Press Enter for a new line.'),
        el('div', { class: 'grid-2' }, fieldWrap('Font', fontSel), fieldWrap('Weight', weightSel)),
        el('div', { class: 'grid-2' }, fieldWrap('Font size', sizeIn), fieldWrap('Align', alignSel)),
        fieldWrap('Colour', color),
        el('div', { class: 'grid-4' },
          fieldWrap('X', numberInput(layer.x, { min: -60000, max: 60000, label: 'X position', onInput: (v) => { layer.x = v; markDirty(); updatePreview(); } })),
          fieldWrap('Y', numberInput(layer.y, { min: -60000, max: 60000, label: 'Y position', onInput: (v) => { layer.y = v; markDirty(); updatePreview(); } })),
          fieldWrap('Width', numberInput(layer.w, { min: 10, max: 60000, label: 'Text box width', onInput: (v) => { layer.w = v; markDirty(); updatePreview(); } })),
          fieldWrap('Line spacing', lhIn),
        ),
        fieldWrap('Letter spacing', lsIn),
        el('div', { class: 'add-btn-row' },
          el('button', { class: 'btn btn-danger-soft btn-sm', type: 'button', text: 'Remove this text field', on: { click: () => removeLayer(layer) } }),
        ),
      );
      details.appendChild(body);
      cardEl.appendChild(details);
    });
    cardEl.appendChild(el('div', { class: 'add-btn-row' },
      el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Add text field', on: { click: addTextField } }),
    ));
    return cardEl;
  }

  function removeLayer(layer) {
    if (!window.confirm(`Remove “${layer.label || layer.id}” from this template?`)) return;
    const d = state.current;
    d.layers = d.layers.filter((l) => l !== layer);
    markDirty();
    renderForm();
    updatePreview();
  }

  function addTextField() {
    const d = state.current;
    const W = Number(d.width) || 100;
    const H = Number(d.height) || 100;
    let n = 1;
    while (d.layers.some((l) => l.id === `text-new-${n}`)) n += 1;
    const size = Math.max(18, Math.round(Math.min(W, H) * 0.065));
    const palKeys = Object.keys(d.palette || {});
    const color = d.palette && d.palette.primary !== undefined ? '@primary' : (palKeys.length ? `@${palKeys[0]}` : '#1a2233');
    d.layers.push({
      id: `text-new-${n}`, label: `New text ${n}`, type: 'text',
      x: Math.round(W * 0.1), y: Math.round(H * 0.45), w: Math.round(W * 0.8), text: 'New text',
      font: 'bengali', size, weight: 700, color, align: 'left', lineHeight: 1.25, letterSpacing: 0,
      box: null, deco: false, rotate: 0, opacity: 1,
    });
    markDirty();
    renderForm();
    updatePreview();
    toast('Text field added at the middle of the design. Change its text, then save.');
  }

  // --- images / logos ---
  function buildImageCard(d) {
    const layers = d.layers || [];
    const cardEl = el('section', { class: 'form-card' }, el('h3', { text: 'Photos and logos' }),
      el('p', { class: 'mini-note', text: 'Upload a default logo or photo, or leave the placeholder for users to replace.' }));
    layers.forEach((layer) => {
      if (layer.type !== 'image') return;
      const sumText = el('span', { text: layer.label || 'Image' });
      const details = el('details');
      details.appendChild(el('summary', {}, sumText, el('span', { class: 'sum-kind', text: 'Image' })));
      const body = el('div', { class: 'details-body' });

      const labelIn = el('input', { type: 'text', value: layer.label || '', maxlength: 60, 'aria-label': 'Field name' });
      labelIn.addEventListener('input', () => { layer.label = labelIn.value; sumText.textContent = labelIn.value || 'Image'; markDirty(); });

      const row = el('div', { class: 'upload-row' });
      if (layer.src) row.appendChild(el('img', { class: 'bg-thumb', src: layer.src, alt: 'Current image' }));
      row.appendChild(uploadButton(layer.src ? 'Change image' : 'Upload image', (url) => { layer.src = url; layer.fit = layer.fit || 'contain'; markDirty(); renderForm(); updatePreview(); }));
      if (layer.src) {
        row.appendChild(el('button', { class: 'btn btn-danger-soft btn-sm', type: 'button', text: 'Remove image', on: { click: () => { layer.src = ''; markDirty(); renderForm(); updatePreview(); } } }));
      }
      const placeholderSel = selectInput([
        { value: 'logo', label: 'Logo placeholder (dashed box)' },
        { value: 'photo', label: 'Photo placeholder (grey person)' },
        { value: 'none', label: 'Empty frame' },
      ], layer.placeholder || 'photo', (v) => { layer.placeholder = v; markDirty(); renderForm(); updatePreview(); }, 'Placeholder style');
      const fitSel = selectInput([{ value: 'cover', label: 'Fill the frame (crop)' }, { value: 'contain', label: 'Fit inside (no crop)' }], layer.fit === 'contain' ? 'contain' : 'cover',
        (v) => { layer.fit = v; markDirty(); updatePreview(); }, 'Image fit');
      const radiusIn = numberInput(layer.radius || 0, { min: 0, max: 30000, step: 1, label: 'Round corners', onInput: (v) => { layer.radius = v; markDirty(); updatePreview(); } });

      body.append(
        fieldWrap('Field name (shown in the editor)', labelIn),
        fieldWrap('Uploaded image', row, 'PNG, JPG, WEBP or GIF, up to 10 MB. A PNG with a clear background is best for logos.'),
        fieldWrap('Placeholder when no image is uploaded', placeholderSel),
        el('div', { class: 'grid-3' }, fieldWrap('Image fit', fitSel), fieldWrap('Round corners', radiusIn), el('div')),
        el('div', { class: 'grid-4' },
          fieldWrap('X', numberInput(layer.x, { min: -60000, max: 60000, label: 'X position', onInput: (v) => { layer.x = v; markDirty(); updatePreview(); } })),
          fieldWrap('Y', numberInput(layer.y, { min: -60000, max: 60000, label: 'Y position', onInput: (v) => { layer.y = v; markDirty(); updatePreview(); } })),
          fieldWrap('Width', numberInput(layer.w, { min: 10, max: 60000, label: 'Width', onInput: (v) => { layer.w = v; markDirty(); updatePreview(); } })),
          fieldWrap('Height', numberInput(layer.h, { min: 10, max: 60000, label: 'Height', onInput: (v) => { layer.h = v; markDirty(); updatePreview(); } })),
        ),
        el('div', { class: 'add-btn-row' },
          el('button', { class: 'btn btn-danger-soft btn-sm', type: 'button', text: 'Remove this image field', on: { click: () => removeLayer(layer) } }),
        ),
      );
      details.appendChild(body);
      cardEl.appendChild(details);
    });
    cardEl.appendChild(el('div', { class: 'add-btn-row' },
      el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Add logo / image field', on: { click: addImageField } }),
    ));
    return cardEl;
  }

  function addImageField() {
    const d = state.current;
    const W = Number(d.width) || 100;
    const H = Number(d.height) || 100;
    let n = 1;
    while (d.layers.some((l) => l.id === `image-new-${n}`)) n += 1;
    const side = Math.max(20, Math.round(Math.min(W, H) * 0.16));
    d.layers.push({
      id: `image-new-${n}`, label: `New image ${n}`, type: 'image',
      x: Math.round(W * 0.08), y: Math.round(H * 0.06), w: side, h: side,
      src: '', fit: 'contain', radius: Math.round(side * 0.12), placeholder: 'logo', deco: false, rotate: 0, opacity: 1,
    });
    markDirty();
    renderForm();
    updatePreview();
    toast('Image field added near the top left. Upload an image or keep the placeholder, then save.');
  }

  // --- advanced ---
  function buildAdvancedCard(d) {
    const ta = el('textarea', { class: 'adv-textarea', spellcheck: 'false', 'aria-label': 'Layers JSON' });
    ta.value = JSON.stringify(d.layers || [], null, 2);
    const details = el('details');
    details.appendChild(el('summary', {}, el('span', { text: 'Advanced: edit shapes and layers as code' })));
    details.appendChild(el('div', { class: 'details-body' },
      el('p', { class: 'mini-note', text: 'For fine control only. Shapes, decorative parts and exact positions live here. Press Apply to use your edited JSON.' }),
      ta,
      el('div', { class: 'add-btn-row' },
        el('button', {
          class: 'btn btn-ghost btn-sm', type: 'button', text: 'Apply layers JSON',
          on: {
            click: () => {
              try {
                const parsed = JSON.parse(ta.value);
                if (!Array.isArray(parsed)) throw new Error('The layers must be a list inside [ ].');
                d.layers = parsed;
                markDirty();
                renderForm();
                updatePreview();
                toast('Layers updated. Press Save to keep them.', 'ok');
              } catch (err) {
                toast(`JSON problem: ${err.message}`, 'error');
              }
            },
          },
        }),
      ),
    ));
    return card('Advanced', details);
  }

  // ------------------------------------------------------------------ save / discard
  saveBtn.addEventListener('click', async () => {
    if (!state.current || state.saving) return;
    state.saving = true;
    updateSaveBar();
    try {
      const payload = state.current;
      let data;
      if (state.isNew) {
        data = await api('templates', { method: 'POST', json: payload });
      } else {
        data = await api(`templates/${encodeURIComponent(payload.id)}`, { method: 'PUT', json: payload });
      }
      const saved = data.template;
      state.current = structuredClone(saved);
      state.original = structuredClone(saved);
      state.isNew = false;
      state.dirty = false;
      state.saving = false;
      try {
        const fresh = await api('templates');
        state.templates = fresh.templates || [];
        state.categories = fresh.categories || state.categories;
      } catch (e) {
        const i = state.templates.findIndex((t) => t.id === saved.id);
        if (i >= 0) state.templates[i] = structuredClone(saved); else state.templates.push(structuredClone(saved));
      }
      renderForm();
      updatePreview();
      renderList();
      updateSaveBar();
      toast('Saved. Your changes are live on the site now.', 'ok');
    } catch (err) {
      state.saving = false;
      updateSaveBar();
      toast(err.message || 'Could not save. Please try again.', 'error');
    }
  });

  discardBtn.addEventListener('click', () => {
    if (!state.current) return;
    if (state.isNew) {
      if (!window.confirm('Discard this new template? It has not been saved.')) return;
      clearEditor();
      renderList();
      return;
    }
    if (!window.confirm('Discard your changes and go back to the saved version?')) return;
    const id = state.current.id;
    const saved = state.templates.find((t) => t.id === id) || state.original;
    setTemplate(structuredClone(saved), false);
    toast('Changes discarded.');
  });

  window.addEventListener('beforeunload', (e) => {
    if (state.current && state.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // ------------------------------------------------------------------ boot
  async function boot() {
    try {
      const res = await fetch('api/session', { credentials: 'same-origin', cache: 'no-store' });
      const data = await res.json();
      if (data && data.authed) await showApp();
      else showLogin();
    } catch (err) {
      bootEl.textContent = 'The admin panel could not start. Please reload the page.';
    }
  }

  boot();
})();
