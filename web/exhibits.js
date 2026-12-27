(() => {
  'use strict';
  const all = window.ECLIPSE_EXHIBITS;
  if (!all?.length) {
    document.querySelector('#exhibits').hidden = false;
    document.querySelector('#ex-grid').textContent = 'Не удалось прочитать список. Обновите страницу или откройте «Анимации».';
    return;
  }
  const $ = sel => document.querySelector(sel);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const button = (cls, label) => {
    const b = el('button', cls, label);
    b.type = 'button';
    return b;
  };
  const requested = new URLSearchParams(location.search).get('example');
  const grid = $('#ex-grid'), query = $('#ex-query'), filters = $('#ex-filters');
  const player = $('#ex-player'), host = $('.ex-frame'), veil = $('#ex-veil');
  const retry = $('#ex-retry'), load = $('#ex-load'), screen = $('.ex-screen');
  const normalize = s => s.toLowerCase().replaceAll('ё', 'е').trim();
  const index = new Map(all.map(c => [c.id, normalize([c.title, c.id, c.category, c.keywords, c.hint].join(' '))]));
  const byId = new Map(all.map(c => [c.id, c]));
  const alternate = c => byId.get(c.id.startsWith('alt-') ? c.id.slice(4) : 'alt-' + c.id);
  const primary = c => c.id.startsWith('alt-') ? alternate(c) || c : c;
  const version = $('#ex-version'), still = $('#ex-still'), network = $('#ex-network');
  let filter = 'Все', shown = [], current, controller, timeout, origin, frozen = false;
  let onlineAllowed = false;
  $('#exhibits').hidden = false;
  for (const name of new Set(['Все', ...all.map(c => c.group)])) {
    const b = button('', name);
    b.addEventListener('click', () => { filter = name; render(); });
    filters.append(b);
  }
  const covers = new Map([
    ['scene-erida-reveal', 'experiments/erida-reveal/assets/masked-small.webp'],
    ['scene-coffee-cat', 'experiments/coffee-cat/assets/poster.webp']
  ]);
  const lead = ['scene-erida-reveal','galaxy-animation','scene-coffee-cat','lab-kinetic-delete','scrolling','lab-interactive-checkout','black-hole'];
  const rank = item => lead.includes(item.id) ? lead.indexOf(item.id) : lead.length;
  const ordered = [...all].sort((a,b) => rank(a) - rank(b));
  function card(c) {
    const b = button('ex-card');
    b.dataset.id = c.id;
    b.setAttribute('aria-label', 'Открыть пример «' + c.title + '»');
    const art = el('span', 'ex-poster');
    const img = el('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = '';
    img.addEventListener('error', () => { img.replaceWith(el('span', 'ex-unavailable', 'Открыть без обложки')); });
    img.src = covers.get(c.id) || 'assets/exhibits/' + c.id + '.jpg';
    const play = el('span', 'ex-play');
    play.setAttribute('aria-hidden', 'true');
    art.append(img, play);
    const caption = el('span', 'ex-caption');
    const tag = alternate(c) ? '2 версии' : c.id === 'scene-artefakt' ? 'Нужен интернет' : '';
    caption.append(el('strong', '', c.title), el('small', '', [c.group, c.category, tag].filter(Boolean).join('  ·  ')));
    b.append(art, caption);
    b.addEventListener('click', () => open(c));
    return b;
  }
  function render() {
    const words = normalize(query.value).split(/\s+/);
    const matches = c => words.every(w => index.get(c.id).includes(w));
    stopPreview();
    shown = ordered.filter(c => {
      if (filter !== 'Все') return c.group === filter && matches(c);
      if (primary(c) !== c) return false;
      return matches(c) || (alternate(c) && matches(alternate(c)));
    });
    for (const b of filters.children) b.setAttribute('aria-pressed', b.textContent === filter);
    grid.replaceChildren(...shown.map(card));
    $('#ex-empty').hidden = !!shown.length;
    $('#ex-count').textContent = shown.length;
    $('#ex-status').textContent = 'Найдено примеров ' + shown.length;
  }
  function stop() {
    clearTimeout(timeout);
    controller?.abort();
    host.replaceChildren();
  }
  function fail() {
    stop();
    load.textContent = 'Не удалось открыть пример. Проверьте доступ к файлу.';
    veil.hidden = false;
    retry.hidden = false;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = $('#ex-hover'), wide = $('#ex-wide');
  const offscreen = new IntersectionObserver(entries=>{
    if (entries.some(e=>e.target===previewCard && !e.isIntersecting)) stopPreview();
  });
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  let previewTimer, previewCard, previewFrame;
  function stopPreview() {
    offscreen.disconnect();
    clearTimeout(previewTimer);
    previewFrame?.remove();
    previewCard?.classList.remove('is-previewing');
    previewCard = previewFrame = null;
  }
  function preview(e) {
    const next = e.target.closest('.ex-card');
    if (!next || next === previewCard) return;
    stopPreview();
    const item = byId.get(next.dataset.id);
    // Never auto-load network-gated examples or bypass the preview opt-in.
    if (!item || item.id === 'scene-artefakt' || hover.hidden || hover.getAttribute('aria-pressed') !== 'true') return;
    if (!/^[\w/-]+\.html(?:\?scene=[\w-]+)?$/.test(item.file) || item.file.startsWith('/')) return;
    previewCard = next;
    offscreen.observe(next);
    previewTimer = setTimeout(() => {
      if (document.hidden || player.open || !next.isConnected) return stopPreview();
      const art = next.querySelector('.ex-poster');
      const frame = el('iframe','ex-peek');
      frame.tabIndex = -1;
      frame.inert = true;
      frame.setAttribute('aria-hidden','true');
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.referrerPolicy = 'no-referrer';
      frame.title = item.title;
      frame.style.transform = 'scale(' + art.clientWidth / 960 + ')';
      frame.onload = () => {
        if (previewFrame === frame) next.classList.add('is-previewing');
      };
      previewFrame = frame;
      frame.src = item.file;
      art.append(frame);
    }, 350);
  }
  function syncPreview() {
    stopPreview();
    hover.hidden = reduce.matches || !fine.matches || location.protocol === 'file:';
    if (hover.hidden) hover.setAttribute('aria-pressed','false');
  }
  syncPreview();
  hover.onclick = () => {
    stopPreview();
    hover.setAttribute('aria-pressed',String(hover.getAttribute('aria-pressed') !== 'true'));
  };
  grid.addEventListener('pointerover',preview);
  grid.addEventListener('focusin',preview);
  grid.addEventListener('pointerout',e => {
    if (previewCard && !previewCard.contains(e.relatedTarget)) stopPreview();
  });
  grid.addEventListener('focusout',stopPreview);
  window.addEventListener('resize',stopPreview);
  document.addEventListener('visibilitychange',stopPreview);
  reduce.addEventListener('change',syncPreview);
  fine.addEventListener('change',syncPreview);
  window.addEventListener('blur',stopPreview);
  function expand(value) {
    player.classList.toggle('is-wide',value);
    wide.setAttribute('aria-pressed',String(value));
    wide.title = value ? 'Вернуть обычный размер' : 'Развернуть сцену';
    wide.setAttribute('aria-label',wide.title);
  }
  wide.onclick = () => expand(!player.classList.contains('is-wide'));
  const lesson = $('#ex-lesson');
  let leaveJournal = () => {}, journalId;
  $('#ex-explain').onclick = () => lesson.showModal();
  $('#ex-return').onclick = () => lesson.close();
  function cover(c) {
    const poster = el('img', 'ex-still-image');
    poster.alt = c.title;
    poster.onerror = () => {
      if (poster.isConnected) poster.replaceWith(el('p', 'ex-unavailable', 'Обложку не удалось загрузить. Можно открыть сам пример.'));
    };
    poster.src = 'assets/exhibits/' + c.id + '.jpg';
    host.append(poster);
  }
  function freeze(c, reason) {
    stop();
    frozen = true;
    cover(c);
    still.hidden = false;
    veil.hidden = true;
    network.hidden = true;
    still.textContent = 'Запустить';
    $('#ex-hint').textContent = reason;
  }
  reduce.addEventListener('change', () => {
    if (player.open && !frozen && reduce.matches && location.protocol !== 'file:') {
      freeze(current, 'Движение отключено. Открыта обложка.');
    }
  });
  async function open(c, keepOrigin = false, explicitPlay = false) {
    stop();
    stopPreview();
    screen.style.setProperty('--shot','url("assets/exhibits/'+c.id+'.jpg")');
    if (!keepOrigin) origin = c;
    current = c;
    frozen = false;
    still.textContent = 'Остановить';
    still.hidden = network.hidden = true;
    version.hidden = !alternate(c);
    version.textContent = c.group === 'Варианты' ? 'К оригиналу' : 'Другой вариант';
    controller = new AbortController();
    const {signal} = controller;
    $('#ex-title').textContent = c.title + (alternate(c) ? (c === primary(c) ? ' · 1/2' : ' · 2/2') : '');
    $('#ex-hint').textContent = c.tryIt;
    $('#ex-task').textContent = c.tryIt;
    $('#ex-result').textContent = c.check;
    $('#ex-relay').hidden = c.id !== 'scene-signal-relay';
    if(journalId!==c.id){
      leaveJournal();
      journalId=c.id;
      if(window.LibraryJournal)leaveJournal=window.LibraryJournal([c.id,c.title],$('#ex-log'),undefined,{
        capture:()=>({summary:(frozen?'Обложка':'Просмотр')+' · '+host.clientWidth+' × '+host.clientHeight+' px'})
      });
      else $('#ex-log').textContent='Записи недоступны. Перезагрузите страницу.';
    }
    $('#ex-limit').textContent = c.group === 'Схемы'
      ? 'Схема объясняет связи. Проверяйте состояние рабочего сервиса отдельно.'
      : (c.id === 'scene-artefakt' ? 'Для загрузки этой модели нужно соединение с внешним сайтом. ' : '')
        + 'Учебная сцена. Не указывайте пароли, настоящие коды, платёжные данные и личные файлы. Условия использования кода и графики проверяйте отдельно.';
    $('#ex-index').textContent = (shown.indexOf(origin) + 1) + ' / ' + shown.length;
    $('#ex-next').disabled = $('#ex-prev').disabled = shown.length <= 1;
    load.textContent = 'Открываем пример…';
    retry.hidden = true;
    veil.hidden = false;
    if (!player.open) player.showModal();
    if (location.protocol === 'file:') {
      cover(c);
      veil.hidden = true;
      $('#ex-hint').textContent = 'Открыта обложка. Для запуска сцен используйте локальный просмотрщик Библиотеки.';
      $('#ex-replay').hidden = true;
      return;
    }
    if (reduce.matches && !explicitPlay) {
      freeze(c, 'Движение отключено. Нажмите «Запустить» для просмотра.');
      return;
    }
    if (c.id === 'scene-artefakt' && !onlineAllowed) {
      load.textContent = 'ARTEFAKT загружает модель и эффекты с storage.getlayers.ai и cdn.jsdelivr.net.';
      network.hidden = false;
      return;
    }
    const frame = el('iframe');
    frame.title = c.title;
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.referrerPolicy = 'no-referrer';
    frame.addEventListener('load', () => {
      if (signal.aborted) return;
      clearTimeout(timeout);
      frame.classList.add('ex-ready');
      still.hidden = false;
      veil.hidden = true;
    });
    frame.addEventListener('error', () => { if (!signal.aborted) fail(); });
    timeout = setTimeout(fail, 15000);
    try {
      const res = await fetch(c.file, {method: 'HEAD', signal, redirect: 'error'});
      if (signal.aborted) return;
      if (!res.ok || !res.headers.get('content-type')?.includes('text/html')) return fail();
      frame.src = c.file;
      host.append(frame);
    } catch { if (!signal.aborted) fail(); }
  }
  function step(dir) { open(shown[(shown.indexOf(origin) + dir + shown.length) % shown.length]); }
  network.onclick = () => { onlineAllowed = true; open(current, true, true); };
  version.onclick = () => open(alternate(current), true);
  still.onclick = () => {
    if (frozen) return open(current, true, true);
    freeze(current, 'Сцена остановлена. Запуск начнёт пример заново.');
  };
  $('#ex-prev').onclick = () => step(-1);
  $('#ex-next').onclick = () => step(1);
  $('#ex-replay').onclick = retry.onclick = () => open(current, true, true);
  $('#ex-close').onclick = () => player.close();
  player.addEventListener('close', () => {
    if (player.open) return;
    stop();
    expand(false);
    onlineAllowed = false;
    const url = new URL(location.href);
    if (url.searchParams.has('example')) {
      url.searchParams.delete('example');
      history.replaceState(null, '', url);
      const card = grid.children[shown.indexOf(origin)];
      (card || query).focus();
    }
  });
  player.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  const sizes = [...document.querySelectorAll('.ex-sizes button')];
  for (const b of sizes) b.onclick = () => {
    screen.dataset.size = b.dataset.width;
    for (const item of sizes) item.setAttribute('aria-pressed', item === b);
  };
  function fit() {
    const width = screen.clientWidth || innerWidth - 60;
    for (const b of sizes) {
      b.disabled = b.dataset.width === 'tablet' ? width <= 768 : b.dataset.width === 'phone' && width <= 390;
      if (b.disabled && b.getAttribute('aria-pressed') === 'true') sizes[0].click();
    }
  }
  new ResizeObserver(fit).observe(screen);
  $('#ex-reset').onclick = () => { query.value = ''; filter = 'Все'; render(); query.focus(); };
  query.addEventListener('input', render);
  render();
  if (requested) {
    const target = byId.get(requested);
    if (target) {
      origin = primary(target);
      open(target, true);
    } else {
      $('#ex-status').textContent = 'Пример недоступен. Выберите другой или вернитесь к заданию.';
    }
  }
})();
