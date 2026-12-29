/* Gallery page: loads templates from the server and groups them by type. */
(function () {
  'use strict';

  const R = window.NokshaRender;
  const galleryEl = document.getElementById('gallery');
  const chipsEl = document.getElementById('chips');
  const searchEl = document.getElementById('search');

  const state = { categories: [], templates: [], active: 'all', query: '' };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function matches(tpl, query) {
    if (!query) return true;
    const hay = `${tpl.name} ${tpl.description || ''} ${R.categoryName(state.categories, tpl.category)}`.toLowerCase();
    return hay.includes(query);
  }

  function buildCard(tpl) {
    const catName = R.categoryName(state.categories, tpl.category);
    const a = el('a', 'card');
    a.href = `/design/${encodeURIComponent(tpl.id)}`;
    a.setAttribute('aria-label', `Customise ${tpl.name}`);

    const thumb = el('div', 'thumb');
    try {
      const svg = R.buildSVG(tpl);
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', `${tpl.name} preview`);
      thumb.appendChild(svg);
    } catch (err) {
      thumb.appendChild(el('span', 'mini-note', 'Preview not available'));
    }

    const body = el('div', 'card-body');
    body.appendChild(el('span', 'pill', catName));
    body.appendChild(el('h3', 'card-title', tpl.name));
    body.appendChild(el('p', 'card-desc', tpl.description || 'Editable design template.'));
    body.appendChild(el('div', 'card-meta', `${R.sizeLabel(tpl)} · PNG + PDF`));
    const cta = el('div', 'card-cta');
    cta.appendChild(el('span', '', 'Customise'));
    cta.appendChild(el('span', 'arrow', '›'));
    body.appendChild(cta);

    a.appendChild(thumb);
    a.appendChild(body);
    return a;
  }

  function renderChips() {
    chipsEl.textContent = '';
    const items = [{ id: 'all', name: 'All templates' }].concat(state.categories);
    for (const cat of items) {
      const b = el('button', 'chip', cat.name);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(state.active === cat.id));
      b.addEventListener('click', () => {
        state.active = cat.id;
        renderChips();
        renderGallery();
      });
      chipsEl.appendChild(b);
    }
  }

  function renderGallery() {
    const query = state.query.trim().toLowerCase();
    const sections = [];
    for (const cat of state.categories) {
      if (state.active !== 'all' && state.active !== cat.id) continue;
      const list = state.templates.filter((t) => t.category === cat.id && matches(t, query));
      if (list.length) sections.push({ cat, list });
    }

    galleryEl.textContent = '';
    if (!sections.length) {
      const empty = el('div', 'empty');
      empty.appendChild(el('h3', '', state.templates.length ? 'No templates match your search.' : 'No templates yet.'));
      empty.appendChild(el('p', '', state.templates.length ? 'Try a different word, or pick “All templates”.' : 'Please come back soon. New designs are on the way.'));
      if (state.templates.length) {
        const btn = el('button', 'btn btn-soft btn-sm', 'Clear search and filters');
        btn.type = 'button';
        btn.style.marginTop = '14px';
        btn.addEventListener('click', () => {
          state.active = 'all';
          state.query = '';
          searchEl.value = '';
          renderChips();
          renderGallery();
        });
        empty.appendChild(btn);
      }
      galleryEl.appendChild(empty);
      return;
    }

    for (const { cat, list } of sections) {
      const section = el('section', 'cat-section');
      const head = el('div', 'cat-head');
      head.appendChild(el('h2', '', cat.name));
      head.appendChild(el('span', 'count', `${list.length} ${list.length === 1 ? 'template' : 'templates'}`));
      head.appendChild(el('span', 'hint', cat.hint || ''));
      section.appendChild(head);
      const cards = el('div', 'cards');
      for (const tpl of list) cards.appendChild(buildCard(tpl));
      section.appendChild(cards);
      galleryEl.appendChild(section);
    }
  }

  async function load() {
    try {
      const res = await fetch('/api/site', { cache: 'no-store' });
      if (!res.ok) throw new Error('Bad response');
      const data = await res.json();
      state.categories = data.categories || [];
      state.templates = data.templates || [];
      if (data.site && data.site.name) document.title = `${data.site.name} · Free design templates you can customise`;
      await R.fontsReady();
      renderChips();
      renderGallery();
    } catch (err) {
      galleryEl.textContent = '';
      const box = el('div', 'empty');
      box.appendChild(el('h3', '', 'Templates could not load.'));
      box.appendChild(el('p', '', 'Please check your internet connection, then try again.'));
      const btn = el('button', 'btn btn-soft btn-sm', 'Try again');
      btn.type = 'button';
      btn.style.marginTop = '14px';
      btn.addEventListener('click', load);
      box.appendChild(btn);
      galleryEl.appendChild(box);
    }
  }

  let searchTimer = null;
  searchEl.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = searchEl.value;
      renderGallery();
    }, 120);
  });

  load();
})();
