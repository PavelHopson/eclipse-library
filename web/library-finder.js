// Browsing suggestions only. All queries use the catalogue's Rust search
// engine and its existing fallback. The full search form still works alone.
window.LibraryFinder = (form, input, engine, getData) => {
  'use strict';
  const list = document.createElement('div');
  list.hidden = true;
  list.id = 'finderList';
  list.setAttribute('role','listbox');
  list.setAttribute('aria-label','Быстрый переход');
  form.append(list);
  input.setAttribute('role','combobox');
  input.setAttribute('aria-controls',list.id);
  input.setAttribute('aria-expanded','false');
  input.setAttribute('aria-autocomplete','list');

  let selected = -1, timer;
  function close() {
    clearTimeout(timer);
    list.hidden = true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    selected = -1;
  }
  function show() {
    const query = input.value.slice(0,160).trim();
    const {cards, guides, exhibits, available} = getData();
    if (!available || query.length < 2 || document.activeElement !== input) return;
    const plan = engine.createQueryPlan(query);
    if (!plan.direct.length) return;
    const rows = document.createDocumentFragment();
    const offered = new Set();
    function offer(title, kind, url, image) {
      if (!title || offered.has(url)) return false;
      offered.add(url);
      const option = document.createElement('a');
      option.id = 'finder-hit-' + offered.size;
      option.href = url;
      option.tabIndex = -1;
      option.setAttribute('role','option');
      option.setAttribute('aria-selected','false');
      const badge = document.createElement('span');
      badge.setAttribute('aria-hidden','true');
      if (image) {
        const cover = document.createElement('img');
        cover.src = image;
        cover.alt = '';
        badge.append(cover);
      } else {
        const ns = 'http://www.w3.org/2000/svg';
        const icon = document.createElementNS(ns,'svg');
        const path = document.createElementNS(ns,'path');
        icon.setAttribute('viewBox','0 0 24 24');
        path.setAttribute('d', kind === 'Гайд'
          ? 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'
          : 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10');
        icon.append(path);
        badge.append(icon);
      }
      const text = document.createElement('b');
      text.textContent = title;
      const label = document.createElement('small');
      label.textContent = kind;
      option.append(badge,text,label);
      rows.append(option);
      return true;
    }
    let count = 0;
    for (const scene of exhibits) {
      const title = scene.id === 'scene-erida-reveal' ? 'Эрида. За маской' : scene.title;
      if (!engine.matches(title + ' ' + (scene.keywords || ''),plan)) continue;
      if (!/^[a-z0-9-]+$/.test(scene.id)) continue;
      const id = encodeURIComponent(scene.id);
      if (offer(title,'Сцена','exhibits.html?example='+id,'assets/exhibits/'+id+'.jpg') && ++count === 2) break;
    }
    count = 0;
    for (const g of guides) {
      if (engine.matches(g.title+' '+g.name,plan) && offer(g.title,'Гайд','#guide/'+encodeURIComponent(g.name)) && ++count === 2) break;
    }
    for (const {resource:r} of cards) {
      if (offered.size >= 5) break;
      if (r.id && engine.matches(r.title,plan)) offer(r.title,'Каталог','#item/'+encodeURIComponent(r.id));
    }
    if (!offered.size) {
      const tip = document.createElement('span');
      tip.setAttribute('role','option');
      tip.setAttribute('aria-disabled','true');
      tip.textContent = 'В названиях ничего нет. Нажмите Enter для поиска по описаниям.';
      rows.append(tip);
    }
    list.replaceChildren(rows);
    list.hidden = false;
    list.scrollTop = 0;
    input.setAttribute('aria-expanded','true');
  }
  function schedule() {
    close();
    if (input.value.trim().length >= 2) timer = setTimeout(show, 90);
  }
  input.addEventListener('focus',schedule);
  input.addEventListener('input',schedule);
  input.addEventListener('keydown',event => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape' && !list.hidden) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') {
      close();
    } else if (event.key === 'Enter' && selected >= 0) {
      event.preventDefault();
      list.children[selected].click();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (list.hidden) { clearTimeout(timer); show(); }
      if (list.hidden || !list.querySelector('a')) return;
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const n = list.children.length;
      if (selected >= 0) list.children[selected].setAttribute('aria-selected','false');
      selected = selected < 0 ? (direction > 0 ? 0 : n - 1) : (selected + direction + n) % n;
      const row = list.children[selected];
      row.setAttribute('aria-selected','true');
      input.setAttribute('aria-activedescendant',row.id);
      row.scrollIntoView({block:'nearest'});
    }
  });
  form.addEventListener('submit',close);
  form.addEventListener('focusout',event => {
    if (!form.contains(event.relatedTarget)) close();
  });
  list.addEventListener('mousedown',event => event.preventDefault());
  list.addEventListener('click',event => {
    if (event.target.closest('a')) close();
  });
  document.addEventListener('pointerdown',event => {
    if (!form.contains(event.target)) close();
  });
  window.addEventListener('hashchange',close);
};
