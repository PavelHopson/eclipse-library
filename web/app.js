/* Eclipse Library — client-side directory over the structured catalog.
   No framework: static JSON is the source for records, guides and exports. */
(() => {
  'use strict';

  const REPO = 'PavelHopson/eclipse-library';
  const REPO_URL = `https://github.com/${REPO}`;
  const SUMMARY_URL = 'catalog-summary.json?v=1';
  const DETAIL_BASE_URL = 'catalog-details/';
  const DETAIL_SHARD_COUNT = 16;
  const GUIDES_URL = 'guides.json?v=1';
  const LINK_HEALTH_URL = 'link-health.json?v=1';
  const GITHUB_METADATA_URL = 'github-metadata.json?v=1';
  const MCP_AUDIT_URL = 'mcp-audit.json?v=2';
  const PROJECTS_URL = 'projects.json?v=1';
  const PAGE_SIZE = 36;
  const FAVORITES_KEY = 'eclipse-library:favorites:v1';
  const MAX_FAVORITES = 500;
  const WORKFLOW_KEY = 'eclipse-library:workflow:v1';
  const RECENT_KEY = 'eclipse-library:recent:v1';
  const LAYOUT_KEY = 'eclipse-library:layout:v1';
  const runtime = window.EclipseCatalogRuntime;
  if (!runtime) throw new Error('catalog-runtime.js is required before app.js');
  const workflowRuntime = window.EclipseCatalogWorkflow;
  const cardRuntime = window.EclipseCatalogCard;
  const editorialRuntime = window.EclipseCatalogEditorial;
  const progressiveRuntime = window.EclipseCatalogProgressive;
  const inspectorRuntime = window.EclipseCatalogInspector;
  const reviewRuntime = window.EclipseCatalogReview;
  const searchRuntime = window.EclipseCatalogSearch;
  if (!workflowRuntime || !cardRuntime || !editorialRuntime || !progressiveRuntime || !inspectorRuntime || !reviewRuntime || !searchRuntime) throw new Error('catalog UI modules are required before app.js');
  const { canonicalUrl, githubRepoKey, groupsFromItems } = runtime;
  const DECISIONS = {
    now: 'Советуем',
    roadmap: 'Стоит попробовать',
    reference: 'Для справки',
    no: 'Не советуем',
  };
  const TRUST = {
    official: 'Официальный источник',
    verified: 'Источник проверен',
    community: 'Community-проект',
    caution: 'Нужна осторожность',
    unknown: 'Нужна проверка',
  };
  const RISK = {
    low: 'Низкий риск',
    medium: 'Средний риск',
    high: 'Высокий риск',
  };
  const FRESHNESS = {
    fresh: 'Проверено недавно',
    review: 'Нужно перепроверить',
    unknown: 'Без даты проверки',
  };
  const LINK_HEALTH = {
    ok: 'Ссылка работает',
    restricted: 'Сервис отвечает с ограничением',
    unavailable: 'Временно недоступна',
    unknown: 'Не удалось проверить',
    broken: 'Ссылка не работает',
    blocked: 'Заблокирована проверкой безопасности',
    skipped: 'Автопроверка пропущена',
    unchecked: 'Ещё не проверялась автоматически',
  };
  const REPOSITORY_STATE = {
    active: 'Активный GitHub-репозиторий',
    archived: 'GitHub-репозиторий архивирован',
    disabled: 'GitHub-репозиторий отключён',
    unknown: 'Состояние GitHub не проверено',
  };
  const COST = {
    free: 'Бесплатно',
    freemium: 'Можно начать бесплатно',
    paid: 'Только платно',
    unknown: 'Стоимость нужно проверить',
  };
  const SIGNUP = {
    none: 'Без регистрации',
    optional: 'Регистрация необязательна',
    required: 'Нужен аккаунт',
    unknown: 'Регистрацию нужно проверить',
  };
  const RUNTIME = {
    local: 'На своём устройстве',
    'self-host': 'На своём сервере',
    cloud: 'В облаке',
    hybrid: 'Локально и в облаке',
    unknown: 'Место запуска нужно проверить',
  };
  const MCP_AUDIT = {
    'static-reviewed': 'Статически проверен',
    'runtime-pending': 'Runtime-аудит ожидается',
    'runtime-scanned': 'Автоскан metadata пройден',
    'runtime-reviewed': 'Runtime-аудит пройден',
    blocked: 'Не запускать',
  };
  const TOPIC_ROUTES = {
    recent: { title: 'Новое и проверенное', description: 'Последние материалы, которые редактор проверил вручную и добавил с понятным решением для Eclipse Forge.', match: (c) => Boolean(c.resource.detail && c.resource.addedAt) },
    verified: { title: 'Проверено редактором', description: 'Материалы с ручной проверкой источника, лицензии, условий, рисков и применимости к проектам Eclipse Forge.', match: (c) => Boolean(c.resource.detail) },
    skills: { title: 'Skills для AI-агентов', description: 'Готовые инструкции и повторяемые workflows. Перед установкой проверьте permissions и содержимое skill.', type: 'skill', match: (c) => c.type === 'skill' },
    mcp: { title: 'MCP и интеграции', description: 'Серверы и инструменты, которые подключают AI к внешним данным и действиям. Начинайте с минимальных прав.', match: (c) => /\bmcp\b/i.test(c.text) },
    models: { title: 'AI-модели', description: 'Локальные и облачные модели. Сравнивайте качество, требования к железу, стоимость и лицензию.', type: 'model', match: (c) => c.type === 'model' },
    prompts: { title: 'Промпты', description: 'Готовые запросы для типовых задач. Не вставляйте секреты и проверяйте результат перед использованием.', type: 'prompt', match: (c) => c.type === 'prompt' },
    security: {
      title: 'Security и privacy',
      description: 'Защитные инструменты и рискованные материалы с явными ограничениями и безопасным сценарием проверки.',
      match: (c) => {
        const resource = c.resource || {};
        const topic = `${resource.category || ''} ${resource.subcategory || ''} ${resource.title || ''}`;
        return c.type === 'grey' || c.type === 'privacy' || /security|privacy|opsec|безопасност/i.test(topic);
      },
    },
    courses: { title: 'Курсы и обучение', description: 'Практические материалы, которые можно пройти по порядку и закрепить небольшим проектом.', type: 'learn', match: (c) => c.type === 'learn' },
  };
  const TASK_ROUTES = {
    'local-ai': { label: 'Запустить AI локально', hint: 'без отправки данных во внешний API', match: (c) => ['model', 'tool', 'oss'].includes(c.type) && (c.platforms.includes('Local') || /ollama|lm studio|gpt4all|local ai|local model/i.test(c.text)) },
    automation: { label: 'Автоматизировать работу', hint: 'agents, skills и повторяемые workflows', match: (c) => ['agent', 'skill'].includes(c.type) || /automation|автоматизац|оркестрац/i.test(c.text) },
    research: { label: 'Искать и разбирать данные', hint: 'research, RAG, OCR и документы', match: (c) => /research|rag|ocr|поиск|документ|knowledge|crawl|scrap/i.test(c.text) },
    growth: { label: 'Продвигать бренд', hint: 'контент, SEO, офферы и аналитика', match: (c) => /marketing|growth|smm|seo|бренд|контент|реклам|лид-магнит|lead magnet|конверси|аудит профил/i.test(c.text) },
    security: { label: 'Проверить безопасность', hint: 'privacy, аудит и защитные инструменты', match: (c) => TOPIC_ROUTES.security.match(c) },
    media: { label: 'Создать или обработать медиа', hint: 'изображения, видео и аудио', match: (c) => c.type === 'media' },
    commerce: { label: 'Сделать сайт или магазин', hint: 'лендинг, storefront и платежи', match: (c) => c.type === 'shop' || /storefront|e-commerce|интернет-магазин|лендинг|payment|платеж/i.test(c.text) },
  };
  let detailsByUrl = new Map();
  const fullDetailsById = new Map();
  const detailShardPromises = new Map();
  let catalogSourceHash = '';
  let itemRequestToken = 0;
  let catalogTotals = { all: 0, verified: 0, inferred: 0, licenseReviewRequired: 0, agentSafe: 0 };
  let structuredItems = [];
  let guideRequestToken = 0;
  let guideCount = 0;
  let linkHealthByUrl = new Map();
  let linkHealthSnapshot = null;
  let githubMetadataByRepo = new Map();
  let githubMetadataSnapshot = null;
  let mcpAuditByUrl = new Map();
  let mcpAuditSnapshot = null;
  let duplicateCount = 0;
  let projects = null;
  let projectStatus = '';
  let currentView = 'catalog';
  const favorites = loadFavorites();
  let workflowState;
  try { workflowState = workflowRuntime.load(localStorage, WORKFLOW_KEY); }
  catch { workflowState = workflowRuntime.empty(); }
  let recentKeys = loadRecent();
  const compareKeys = new Set();
  let feedbackTimer = 0;
  let inspectorActiveId = '';
  let inspectorReturnFocus = null;
  let catalogLayout = loadCatalogLayout();

  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const slug = (s) => s.toLowerCase().replace(/[^\wа-яё]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  function loadFavorites() {
    try {
      const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
      return new Set(Array.isArray(stored) ? stored.filter((value) => typeof value === 'string' && /^https?:\/\//.test(value)).slice(0, MAX_FAVORITES) : []);
    } catch (error) { return new Set(); }
  }

  function loadCatalogLayout() {
    try { return localStorage.getItem(LAYOUT_KEY) === 'compact' ? 'compact' : 'cards'; }
    catch (error) { return 'cards'; }
  }

  function setCatalogLayout(layout, announce = false) {
    catalogLayout = layout === 'compact' ? 'compact' : 'cards';
    document.body.dataset.catalogLayout = catalogLayout;
    document.querySelectorAll('[data-catalog-layout]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.catalogLayout === catalogLayout));
    });
    try { localStorage.setItem(LAYOUT_KEY, catalogLayout); } catch (error) {}
    if (announce) showFeedback(catalogLayout === 'compact' ? 'Включён компактный список.' : 'Включены подробные карточки.');
  }

  function loadRecent() {
    try {
      const stored = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      return Array.isArray(stored) ? [...new Set(stored.filter((value) => typeof value === 'string' && /^https?:\/\//.test(value)))].slice(0, 8) : [];
    } catch (error) { return []; }
  }

  function persistFavorites() {
    try { localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites])); return true; }
    catch { showFeedback('Не удалось сохранить избранное. Изменение действует до перезагрузки.'); return false; }
  }

  // A rollback or a partial catalogue must not erase a user's notes or saved links.
  function visibleFavoriteCount() {
    return [...favorites].filter((key) => detailsByUrl.has(key)).length;
  }

  function visibleWorkflowCounts() {
    const items = Object.fromEntries(Object.entries(workflowState.items).filter(([key]) => detailsByUrl.has(key)));
    return workflowRuntime.counts({ ...workflowState, items });
  }

  function favoriteButton(resource, wide = false) {
    const button = el('button', `save-button${wide ? ' save-button-wide' : ''}`);
    button.type = 'button';
    button.dataset.favoriteKey = canonicalUrl(resource.url);
    button.dataset.favoriteTitle = resource.title;
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.8 4.5c0-1 .8-1.7 1.7-1.7h7c.9 0 1.7.8 1.7 1.7v16l-5.2-3.3-5.2 3.3z"/></svg><span>В избранное</span>';
    return button;
  }

  function compareButton(resource, wide = false) {
    const button = el('button', `compare-button${wide ? ' compare-button-wide' : ''}`);
    button.type = 'button';
    button.dataset.compareKey = canonicalUrl(resource.url);
    button.dataset.compareTitle = resource.title;
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16M17 4v16M3.5 8H10M14 16h6.5M5 6l2-2 2 2M15 18l2 2 2-2"/></svg><span>К сравнению</span>';
    return button;
  }

  function reviewButton(resource, wide = false) {
    const button = el('button', `review-button${wide ? ' review-button-wide' : ''}`);
    button.type = 'button';
    button.dataset.reviewId = resource.id;
    button.dataset.reviewTitle = resource.title;
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM8 8h8M8 12h5M8 16h3"/></svg><span>Проверить карточку</span>';
    button.setAttribute('aria-label', `Проверить карточку: ${resource.title}`);
    return button;
  }

  function workflowStatusLabel(status) {
    return workflowRuntime.STATUSES.find((item) => item.id === status)?.label || 'Без статуса';
  }

  function workflowControl(resource, wide = false) {
    const key = canonicalUrl(resource.url);
    const label = el('label', `workflow-select${wide ? ' workflow-select-wide' : ''}`);
    const select = document.createElement('select');
    select.dataset.workflowKey = key;
    select.dataset.workflowTitle = resource.title;
    select.setAttribute('aria-label', `Рабочий статус: ${resource.title}`);
    select.innerHTML = `<option value="">Без статуса</option>${workflowRuntime.STATUSES.map(({ id, label: text }) => `<option value="${id}">${text}</option>`).join('')}`;
    select.value = workflowRuntime.get(workflowState, key).status;
    select.classList.toggle('has-status', Boolean(select.value));
    label.appendChild(select);
    return label;
  }

  function persistWorkflow(key, patch) {
    if (!workflowState.items[key] && (patch.status || patch.note)
        && Object.keys(workflowState.items).length >= workflowRuntime.MAX_ITEMS) {
      showFeedback('Достигнут лимит заметок и статусов. Освободите место перед сохранением.');
      return false;
    }
    const next = workflowRuntime.update(workflowState, key, patch);
    workflowState = next;
    try { workflowState = workflowRuntime.save(localStorage, WORKFLOW_KEY, next); return true; }
    catch { showFeedback('Не удалось сохранить изменения. Они доступны до перезагрузки.'); return false; }
  }

  function updateWorkflowUI() {
    document.querySelectorAll('[data-workflow-key]').forEach((select) => {
      select.value = workflowRuntime.get(workflowState, select.dataset.workflowKey).status;
      select.classList.toggle('has-status', Boolean(select.value));
    });
    renderPersonalPanel();
  }

  function setWorkflowStatus(key, status, title) {
    if (!cards.some((card) => card.favoriteKey === key)) return;
    const persisted = persistWorkflow(key, { status });
    if (activeWorkflowStatus && visibleWorkflowCounts()[activeWorkflowStatus] === 0) activeWorkflowStatus = '';
    updateWorkflowUI();
    applyFilters(false);
    if (!persisted) return;
    showFeedback(status ? `«${title}»: ${workflowStatusLabel(status)}.` : `Рабочий статус «${title}» очищен.`);
  }

  function setWorkflowNote(key, note, title) {
    if (!cards.some((card) => card.favoriteKey === key)) return;
    const current = workflowRuntime.get(workflowState, key);
    const clean = typeof note === 'string' ? note.trim() : '';
    const persisted = persistWorkflow(key, { note: clean, status: current.status || (clean ? 'backlog' : '') });
    updateWorkflowUI();
    applyFilters(false);
    if (!persisted) return;
    showFeedback(clean ? `Заметка к «${title}» сохранена на этом устройстве.` : `Заметка к «${title}» очищена.`);
  }

  function updateFavoritesUI() {
    document.querySelectorAll('[data-favorite-key]').forEach((button) => {
      const saved = favorites.has(button.dataset.favoriteKey);
      button.classList.toggle('saved', saved);
      button.setAttribute('aria-pressed', String(saved));
      button.setAttribute('aria-label', `${saved ? 'Убрать из избранного' : 'Сохранить в избранное'}: ${button.dataset.favoriteTitle || 'материал'}`);
      const label = button.querySelector('span');
      if (label) label.textContent = saved ? 'Сохранено' : 'В избранное';
    });
    const toggle = $('#savedToggle');
    const savedCount = visibleFavoriteCount();
    if (toggle) {
      toggle.classList.toggle('active', activeFavorites);
      toggle.setAttribute('aria-pressed', String(activeFavorites));
      toggle.disabled = savedCount === 0 && !activeFavorites;
    }
    const count = $('#savedCount');
    if (count) count.textContent = String(savedCount);
    renderPersonalPanel();
  }

  function recordRecent(resource) {
    const key = canonicalUrl(resource.url);
    recentKeys = [key, ...recentKeys.filter((item) => item !== key)].slice(0, 8);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recentKeys)); } catch (error) {}
    renderPersonalPanel();
  }

  function renderPersonalPanel() {
    const panel = $('#personalPanel');
    if (!panel) return;
    const recent = recentKeys.map((key) => cards.find((card) => card.favoriteKey === key)).filter(Boolean);
    const workflowEntries = workflowRuntime.entries(workflowState).map((entry) => ({ ...entry, card: cards.find((card) => card.favoriteKey === entry.key) })).filter((entry) => entry.card);
    const savedCount = visibleFavoriteCount();
    panel.hidden = recent.length === 0 && savedCount === 0 && workflowEntries.length === 0;
    $('#personalSavedCount').textContent = String(savedCount);
    $('#personalSaved').disabled = savedCount === 0;
    $('#personalRecentCount').textContent = String(recent.length);
    $('#clearRecent').hidden = recent.length === 0;
    const counts = visibleWorkflowCounts();
    const summary = $('#workflowSummary');
    summary.hidden = workflowEntries.length === 0;
    summary.innerHTML = workflowRuntime.STATUSES.filter(({ id }) => counts[id] > 0).map(({ id, label }) =>
      `<button type="button" class="${activeWorkflowStatus === id ? 'active' : ''}" data-workflow-filter="${id}" aria-pressed="${activeWorkflowStatus === id}">${esc(label)} <i>${counts[id]}</i></button>`
    ).join('');
    const workflowList = $('#workflowList');
    workflowList.hidden = workflowEntries.length === 0;
    workflowList.innerHTML = workflowEntries.slice(0, 6).map(({ card, status, note }) =>
      `<a href="#item/${encodeURIComponent(card.resource.id)}"><b>${esc(card.resource.title)}</b><span>${esc(workflowStatusLabel(status))}</span><small>${esc(note || card.resource.useCases[0] || card.resource.simpleDescription)}</small></a>`
    ).join('');
    $('#recentList').innerHTML = recent.map((card) =>
      `<a href="#item/${encodeURIComponent(card.resource.id)}"><span>${esc(TYPES[card.type] || card.type)}</span><b>${esc(card.resource.title)}</b><small>${esc(card.resource.useCases[0] || card.resource.simpleDescription)}</small></a>`
    ).join('');
  }

  function toggleFavorite(key, title) {
    if (!cards.some((card) => card.favoriteKey === key)) return;
    const saved = favorites.has(key);
    if (!saved && favorites.size >= MAX_FAVORITES) {
      showFeedback('Избранное заполнено. Уберите один материал перед добавлением.');
      return;
    }
    if (saved) favorites.delete(key); else favorites.add(key);
    const persisted = persistFavorites();
    updateFavoritesUI();
    applyFilters(false);
    if (!persisted) return;
    showFeedback(saved ? `«${title}» убрано из избранного.` : `«${title}» сохранено на этом устройстве.`);
  }

  function updateCompareUI() {
    document.querySelectorAll('[data-compare-key]').forEach((button) => {
      const selected = compareKeys.has(button.dataset.compareKey);
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
      button.setAttribute('aria-label', `${selected ? 'Убрать из сравнения' : 'Добавить к сравнению'}: ${button.dataset.compareTitle || 'материал'}`);
      const label = button.querySelector('span');
      if (label) label.textContent = selected ? 'В сравнении' : 'К сравнению';
    });
    const selected = [...compareKeys].map((key) => cards.find((card) => card.favoriteKey === key)).filter(Boolean);
    const tray = $('#compareTray');
    tray.hidden = selected.length === 0 || !$('#compareView').hidden;
    $('#compareHint').textContent = selected.length < 2 ? 'Выберите ещё один материал' : `${selected.length} из 3 выбрано`;
    $('#compareOpen').disabled = selected.length < 2;
    $('#compareOpen').textContent = selected.length < 2 ? 'Сравнить' : `Сравнить ${selected.length}`;
    $('#comparePills').innerHTML = selected.map((card) => `<button type="button" data-compare-remove="${escAttr(card.favoriteKey)}" aria-label="Убрать из сравнения: ${escAttr(card.resource.title)}">${esc(card.resource.title)} <span>×</span></button>`).join('');
  }

  function toggleCompare(key, title) {
    if (!cards.some((card) => card.favoriteKey === key)) return;
    if (compareKeys.has(key)) compareKeys.delete(key);
    else if (compareKeys.size >= 3) { showFeedback('Можно сравнить не больше трёх материалов.'); return; }
    else compareKeys.add(key);
    updateCompareUI();
    showFeedback(compareKeys.has(key) ? `«${title}» добавлено к сравнению.` : `«${title}» убрано из сравнения.`);
  }

  function clearCompare() {
    compareKeys.clear();
    closeCompare();
    updateCompareUI();
  }

  function evidenceLinks(r) {
    // Suppressed links must not reappear as supporting references.
    if (r.linkHealth.status === 'blocked') return [];
    return (r.evidence || []).filter(e => {
      try {
        const u = new URL(e.url);
        if (u.protocol !== 'https:' || u.username || u.password) return false;
        return linkHealthByUrl.get(canonicalUrl(e.url))?.status !== 'blocked';
      } catch { return false; }
    });
  }
  function comparisonRows() {
    return [
      ['Для чего', r => r.simpleDescription],
      ['Пример', r => r.useCases?.[0]],
      ['Устройство и среда', r => r.platforms?.join(', ')],
      ['Где запускается', r => r.runtime === 'unknown' ? null : RUNTIME[r.runtime]],
      ['Стоимость', r => r.cost === 'unknown' ? null : r.pricing],
      ['Регистрация', r => r.signup === 'unknown' ? null : SIGNUP[r.signup]],
      ['Лицензия', r => r.licenseInfo?.kind === 'unknown' ? null : (r.licenseInfo?.label || r.license)],
      ['Подтверждение прав', r => r.licenseInfo?.requiresReview ? 'Нужна проверка' :
        ({'source-declared':'Указано источником', 'editor-reviewed':'Проверено редактором'})[r.licenseInfo?.status]],
      ['Ограничение', r => r.risks?.[0]],
      ['Проверка записи', r => r.reviewStatus === 'verified' ? 'Проверено редакцией' : 'Нужна сверка'],
      ['Дата проверки', r => r.verifiedAt ? formatVerifiedAt(r.verifiedAt) : null],
      ['Состояние ссылки', r => LINK_HEALTH[r.linkHealth.status]],
      ['Основание', r => evidenceLinks(r).map(e => e.label).filter(Boolean).join(' · ')],
      ['Доверие', r => TRUST[r.trust]],
      ['Решение Eclipse', r => DECISIONS[r.decision]],
      ['Риск', r => RISK[r.riskLevel]],
      ['Проекты Eclipse', r => r.projects?.join(', ')]
    ];
  }
  function downloadSelection(selected,rows) {
    const lines = ['Eclipse Library', 'Версия каталога ' + catalogSourceHash.slice(0,12),
      'Нет данных означает, что значение не подтверждено. Условия стоит перепроверить у источника.'];
    for (const {resource:r} of selected) {
      lines.push('', r.title + ' · ' + r.id);
      for (const [label, value] of rows) lines.push(label + ': ' + (value(r) || 'Нет данных'));
      lines.push(...evidenceLinks(r).map(e=>e.url));
    }
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], {type:'text/plain;charset=utf-8'}));
    a.download = 'eclipse-comparison.txt'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href),1000);
  }
  let comparisonTrigger;
  function openCompare() {
    const selected = [...compareKeys].map((key) => cards.find((card) => card.favoriteKey === key)).filter(Boolean);
    if (selected.length < 2) { showFeedback('Добавьте к сравнению ещё один материал.'); return; }
    comparisonTrigger = document.activeElement;
    $('#feedbackToast').hidden = true;
    closeGuide(); closeItem();
    const rows = comparisonRows();
    const head = selected.map(({resource:r}) =>
      `<th scope="col"><span>${esc(TYPES[r.type] || r.type)}</span><b>${esc(r.title)}</b><a href="#item/${encodeURIComponent(r.id)}">Открыть карточку →</a></th>`).join('');
    const body = rows.map(([label, value]) => {
      const cells = selected.map(({resource:r}) => {
        const text = value(r);
        if (!text) return '<td><span class="compare-unknown">Нет данных</span></td>';
        if (label === 'Основание') return '<td>' + evidenceLinks(r).map(e =>
          `<a href="${escAttr(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.label || 'Источник')} ↗</a>`).join('<br>') + '</td>';
        return '<td>' + esc(text) + '</td>';
      });
      return '<tr><th scope="row">' + esc(label) + '</th>' + cells.join('') + '</tr>';
    }).join('');
    $('#compareBody').innerHTML = `<h1 id="compareTitle">Сравнение ${selected.length} материалов</h1>
      <p>«Нет данных» означает, что условие пока не подтверждено.</p>
      <button type="button" class="filter-reset" id="compareDownload">Скачать сравнение без личных заметок</button>
      <div class="compare-table-wrap" role="region" aria-label="Сравнительная таблица" tabindex="0"><table>
      <thead><tr><th scope="col">Критерий</th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
    $('#compareBody').querySelectorAll('tbody tr').forEach(row =>
      [...row.cells].slice(1).forEach((cell,i) => { cell.dataset.for = selected[i].resource.title; }));
    $('#compareDownload').addEventListener('click', () => downloadSelection(selected,rows));
    $('#compareView').hidden = false;
    $('#compareTray').hidden = true;
    document.body.classList.add('noscroll');
    requestAnimationFrame(() => $('#compareBack').focus());
  }

  function closeCompare() {
    const view = $('#compareView');
    if (!view || view.hidden) return;
    view.hidden = true;
    document.body.classList.remove('noscroll');
    updateCompareUI();
    if (comparisonTrigger?.isConnected) comparisonTrigger.focus({preventScroll:true});
    comparisonTrigger = null;
  }

  function showFeedback(message) {
    const toast = $('#feedbackToast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => { toast.hidden = true; }, 2600);
  }
  const reviewController = reviewRuntime.createController({
    root: $('#reviewView'),
    decisions: DECISIONS,
    notify: showFeedback,
  });
  const plain = (s) => (s || '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*`\x60]/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const firstSentence = (s, max = 230) => {
    const text = plain(s);
    const stop = text.search(/[.!?]\s/);
    const candidate = stop > 45 ? text.slice(0, stop + 1) : text;
    if (candidate.length <= max) return candidate;
    return candidate.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
  };
  function freshnessState(value) {
    if (!value) return 'unknown';
    const verified = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(verified.getTime())) return 'unknown';
    const days = Math.floor((Date.now() - verified.getTime()) / 86400000);
    return days <= 180 ? 'fresh' : 'review';
  }

  // ---- markdown inline → safe-ish HTML ----
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function escAttr(s) { return esc(String(s || '')).replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  const PRACTICE_LINKS = new Set([
    '/index.html#learn/courses',
    '/index.html#learn/first-screen-start/booking',
    '/exhibits.html?example=lab-kinetic-delete',
    '/lab.html#model',
  ]);
  const COURSE_FILES = new Set([
    '/courses/first-screen-no-guessing.json',
    '/courses/undo-delete-row.json',
    '/courses/model-memory-budget.json',
  ]);
  const LOCAL_KOBOYO_RESOURCES = new Set([
    '/mascots/koboyo/index.html',
    '/mascots/koboyo/downloads/koboyo-page-mascot.zip',
    '/mascots/koboyo/README.md',
    '/mascots/koboyo/LICENSE.txt',
    '/mascots/koboyo/manifest.json',
  ]);
  const LOCAL_MOVIE = new Set([
    '/media/tesseract-koboyo-preview.mp4',
    '/downloads/tesseract-koboyo-sample.zip',
    '/prompts/tesseract-koboyo-prompts.md',
  ]);
  function absUrl(u) {
    if (LOCAL_KOBOYO_RESOURCES.has(u)) return u;
    // The codebook guide links to local Library assets, not GitHub source pages.
    if (u === '/images.html' || u === '/image-prompt-codes.json') return u;
    if (['/experiments/artefakt/index.html', '/experiments/artefakt/guide.html', '/experiments/artefakt/sources/original-prompt.txt', '/animations.html#artefakt-experiment'].includes(u)) return u;
    if (/^https?:\/\//.test(u)) return u;
    if (u.startsWith('#')) return REPO_URL + '/blob/master/README.md' + u;
    // Guides live in guides/, so "../web/x.html" must resolve from there, not be glued to the repo root.
    if (u.startsWith('../')) {
      const path = new URL(u, 'https://repo.invalid/guides/').pathname;
      // Published experiments are served by the Library itself; everything else is repository source.
      return path.startsWith('/experiments/') ? path : `${REPO_URL}/blob/master${path}`;
    }
    return `${REPO_URL}/blob/master/${u.replace(/^\.?\//, '')}`;
  }
  function inline(md) {
    let s = esc(md || '');
    s = s.replace(/!\[[^\]]*\]\([^)]+\)/g, '');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
      const g = u.match(/guides\/([\w-]+)\.md/);
      if (g) return `<a href="#guide/${g[1]}">${t}</a>`;
      return `<a href="${escAttr(absUrl(u).replace(/&amp;/g, '&'))}" target="_blank" rel="noopener">${t}</a>`;
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    return s.replace(/^\s*[·—-]\s*/, '').trim();
  }

  // ---- type inference (для ориентировки) ----
  const TYPES = {
    skill:  'Claude Code skill',
    agent:  'агент / оркестрация',
    model:  'модель / LLM',
    api:    'API / доступ',
    prompt: 'промпты',
    learn:  'обучение',
    media:  'медиа',
    privacy:'privacy / self-host',
    ours:   'наш проект',
    drop:   'находка дропа',
    grey:   'grey / risk',
    oss:    'open-source',
    tool:   'инструмент',
    shop:   'e-commerce',
  };
  const TYPE_GROUPS = {
    ai: { label: 'AI и агенты', types: ['skill', 'agent', 'model', 'api', 'prompt'] },
    tools: { label: 'Инструменты', types: ['tool', 'oss'] },
    media: { label: 'Медиа', types: ['media'] },
    learn: { label: 'Обучение', types: ['learn'] },
    privacy: { label: 'Security и privacy', types: ['privacy', 'grey'] },
    shop: { label: 'E-commerce', types: ['shop'] },
    ecosystem: { label: 'Eclipse Forge', types: ['ours', 'drop'] },
  };
  const LICENSE_GROUPS = {
    open: 'Open-source лицензия',
    content: 'Открытый контент (CC BY 4.0)',
    custom: 'Особые условия лицензии',
    service: 'Условия сервиса',
    unknown: 'Лицензия неясна',
  };

  function licenseGroup(value, licenseInfo) {
    if (licenseInfo?.kind === 'custom') return 'custom';
    if (/^CC[- ]BY[- ]4\.0$/i.test(String(value || '').trim())) return 'content';
    if (/MIT|Apache|AGPL|GPL|BSD|MPL|CC BY|Open Source License/i.test(value || '')) return 'open';
    if (/уточнить|не указана|не раскрыт/i.test(value || '')) return 'unknown';
    return 'service';
  }

  function typeGroup(type) {
    return Object.entries(TYPE_GROUPS).find(([, group]) => group.types.includes(type))?.[0] || 'tools';
  }

  const NAV_GROUPS = [
    { id: 'start', title: 'Быстрый старт' },
    { id: 'build', title: 'Разработка и рост' },
    { id: 'ops', title: 'Инфра и безопасность' },
    { id: 'learn', title: 'Обучение' },
    { id: 'drops', title: 'Подборки по датам' },
    { id: 'own', title: 'Наши проекты' },
    { id: 'other', title: 'Остальное' },
  ];
  function navGroupId(label) {
    const l = label.toLowerCase();
    if (/наши проекты/.test(l)) return 'own';
    if (/подборка eclipse/.test(l)) return 'drops';
    if (/ai & claude|скиллы для claude/.test(l)) return 'start';
    if (/интернет-магазин|лендинг|seo|маркетинг|dev tools|cli|media|download|gamedev/.test(l)) return 'build';
    if (/self-hosted|privacy|opsec|hardware|workstation/.test(l)) return 'ops';
    if (/обучение|компьютерные науки/.test(l)) return 'learn';
    return 'other';
  }
  function detailShardForId(value) {
    const text = String(value || '');
    let hash = 0x811c9dc5;
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0) % DETAIL_SHARD_COUNT;
  }

  // Keep the timeout active while the response body is being read, too.
  async function readLibraryFile(url, format = 'json', timeout = 15000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { cache: 'no-cache', signal: controller.signal });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      if (format === 'json') return await response.json();
      const text = await response.text();
      if (!text.trim() || /^\s*<(?:!doctype\s+html|html\b)/i.test(text)) throw new Error('Guide unavailable');
      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  async function loadFullDetail(id) {
    if (fullDetailsById.has(id)) return fullDetailsById.get(id);
    const shard = detailShardForId(id).toString(16).padStart(2, '0');
    if (!detailShardPromises.has(shard)) {
      const version = encodeURIComponent(catalogSourceHash.slice(0, 12) || '1');
      const request = readLibraryFile(DETAIL_BASE_URL + shard + '.json?v=' + version)
        .then((payload) => {
          if (payload?.sourceHash !== catalogSourceHash && /^[a-f0-9]{64}$/.test(payload?.sourceHash)) {
            throw new Error('CATALOG_VERSION_CHANGED');
          }
          if (
            payload?.schemaVersion !== 1
            || payload?.shard !== shard
            || payload?.sourceHash !== catalogSourceHash
            || !Array.isArray(payload.items)
            || !payload.items.every((item) => typeof item?.id === 'string' && item.access
              && detailShardForId(item.id).toString(16).padStart(2, '0') === shard)
            || !payload.items.some((item) => item.id === id)
          ) throw new Error('catalog detail ' + shard + ' имеет неверный формат');
          payload.items.forEach((item) => fullDetailsById.set(item.id, item));
        })
        .catch((error) => {
          detailShardPromises.delete(shard);
          throw error;
        });
      detailShardPromises.set(shard, request);
    }
    await detailShardPromises.get(shard);
    const detail = fullDetailsById.get(id);
    if (!detail) {
      detailShardPromises.delete(shard);
      throw new Error('Полный анализ ' + id + ' не найден');
    }
    return detail;
  }

  function hydrateFullResource(resource, detail) {
    Object.assign(resource, detail);
    resource.detail = detail.reviewStatus === 'verified' ? detail : null;
    resource.runtime = detail.access.runtime;
    resource.cost = detail.access.cost;
    resource.signup = detail.access.signup;
    resource.freshness = freshnessState(resource.verifiedAt);
    resource.guide = detail.guide || '';
  }
  function enrichResource(r, cat, sub) {
    const detail = detailsByUrl.get(canonicalUrl(r.url)) || null;
    if (!detail) throw new Error(`Structured metadata is missing for ${r.url}`);
    r.detail = detail?.reviewStatus === 'verified' ? detail : null;
    Object.assign(r, detail);
    r.runtime = detail.access.runtime;
    r.cost = detail.access.cost;
    r.signup = detail.access.signup;
    r.freshness = freshnessState(r.verifiedAt);
    r.guide = detail?.guide || '';
    r.linkHealth = linkHealthByUrl.get(canonicalUrl(r.url)) || { status: 'unchecked', httpStatus: null };
    r.githubRepoKey = githubRepoKey(r.url);
    r.repositoryMetadata = r.githubRepoKey
      ? githubMetadataByRepo.get(r.githubRepoKey) || { key: r.githubRepoKey, state: 'unknown', pushedAt: null, updatedAt: null }
      : null;
    r.repositoryState = r.repositoryMetadata?.state || '';
    r.mcpAudit = mcpAuditByUrl.get(canonicalUrl(r.url)) || null;
    return r;
  }

  function categoriesFromStructuredCatalog(items) {
    const categories = groupsFromItems(items, slug);
    categories.forEach((category) => category.subs.forEach((subcategory) => subcategory.resources.forEach((resource) => {
      enrichResource(resource, category, subcategory);
    })));
    duplicateCount = 0;
    return categories;
  }

  // ---- render ----
  const cards = []; // lightweight descriptors; card DOM is created only when visible
  let allCats = [];
  function ensureCardNode(card) {
    if (!card.node) {
      card.node = cardRuntime.createCatalogCard(card.resource, {
        el, esc, escAttr, types: TYPES, trust: TRUST, linkHealth: LINK_HEALTH,
        mcpAudit: MCP_AUDIT, decisions: DECISIONS, risks: RISK, runtime: RUNTIME,
        cost: COST, signup: SIGNUP, licenseGroups: LICENSE_GROUPS, licenseGroup,
        compareButton, favoriteButton, workflowControl,
      });
    }
    return card.node;
  }
  function inspectorContext() {
    return {
      types: TYPES, trust: TRUST, linkHealth: LINK_HEALTH, decisions: DECISIONS,
      risks: RISK, runtime: RUNTIME, cost: COST, signup: SIGNUP,
      favoriteButton, compareButton, reviewButton,
    };
  }

  function markInspectorSelection() {
    document.querySelectorAll('[data-inspect-id]').forEach((button) => {
      const selected = button.dataset.inspectId === inspectorActiveId;
      button.setAttribute('aria-pressed', String(selected));
      button.closest('.card')?.classList.toggle('inspected', selected);
    });
  }

  function openInspectorSheet(root) {
    if (!window.matchMedia('(max-width: 1100px)').matches) return;
    root.classList.add('is-open');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    document.body.classList.add('inspector-sheet-open');
    requestAnimationFrame(() => root.querySelector('[data-inspector-close]')?.focus({ preventScroll: true }));
  }

  function closeInspectorSheet({ restoreFocus = true } = {}) {
    const root = $('#catalogInspector');
    if (!root) return;
    root.classList.remove('is-open');
    root.removeAttribute('role');
    root.removeAttribute('aria-modal');
    document.body.classList.remove('inspector-sheet-open');
    if (restoreFocus && inspectorReturnFocus?.isConnected) inspectorReturnFocus.focus({ preventScroll: true });
  }

  function setInspectorSelection(card, options = {}) {
    const root = $('#catalogInspector');
    if (!root || !card) return;
    const sameSelection = inspectorActiveId === card.resource.id && root.classList.contains('has-selection');
    inspectorActiveId = card.resource.id;
    if (!sameSelection || options.force) {
      // Update the actual selection synchronously. A document transition can race an
      // overlay or a newer selection and snapshot the whole catalogue unnecessarily.
      inspectorRuntime.render(root, card.resource, inspectorContext());
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (root.animate && sameSelection === false && !reduced && !options.openMobile && root.getClientRects().length) {
        root.animate([{opacity:.84},{opacity:1}], {duration:140,easing:'ease-out'});
      }
      updateFavoritesUI();
      updateCompareUI();
    }
    markInspectorSelection();
    if (options.openMobile) openInspectorSheet(root);
  }

  function resetInspector() {
    const root = $('#catalogInspector');
    if (!root) return;
    inspectorActiveId = '';
    root.classList.remove('has-selection', 'is-open');
    root.removeAttribute('data-item-id');
    root.replaceChildren();
    const empty = el('div', 'inspector-empty');
    empty.append(
      el('span', '', 'Быстрый обзор'),
      el('h2', '', 'По запросу ничего нет'),
      el('p', '', 'Измените поиск или сбросьте один из фильтров.'),
    );
    empty.querySelector('h2').id = 'inspectorTitle';
    root.appendChild(empty);
    closeInspectorSheet({ restoreFocus: false });
  }

  function ensureInspectorSelection(visibleCards) {
    if (!visibleCards.length) { resetInspector(); return; }
    const active = visibleCards.find((card) => card.resource.id === inspectorActiveId);
    if (active) { markInspectorSelection(); return; }
    setInspectorSelection(visibleCards[0]);
  }

  // Keep the original subsection order when a later search reveals an earlier group.
  // A sorted page renders directly into sortedGrid and doesn't need any of these nodes.
  function gridForCard(card) {
    const sub = card.sub;
    if (!sub.grid) {
      const wrap = el('div', 'sub');
      if (sub.title) wrap.appendChild(el('h3', null, esc(sub.title.replace(/[*`]/g, ''))));
      if (sub.intro) wrap.appendChild(el('p', 'sub-intro', inline(sub.intro)));
      sub.grid = el('div', 'grid');
      wrap.appendChild(sub.grid);
      sub.anchor.replaceWith(wrap);
      sub.node = wrap;
    }
    return sub.grid;
  }

  function render(cats) {
    allCats = cats;
    const nav = $('#nav'), results = $('#results'), catgrid = $('#catgrid');
    cards.length = 0;
    nav.innerHTML = ''; results.innerHTML = ''; catgrid.innerHTML = '';
    let total = 0;
    const typeCounts = {};
    const navEntries = [];

    cats.forEach((cat) => {
      const cnt = cat.subs.reduce((a, s) => a + s.resources.length, 0);
      total += cnt;

      // sidebar nav
      navEntries.push({ cat, cnt });

      // hero quick-grid tile
      const tile = el('a', 'cat-tile'); tile.href = `#${cat.id}`;
      tile.innerHTML = `<span class="ct-ico" aria-hidden="true">${cat.icon || '·'}</span><span class="ct-label">${esc(cat.label)}</span><span class="ct-cnt">${cnt}</span>`;
      catgrid.appendChild(tile);

      const section = el('section', 'cat'); section.id = cat.id;
      const head = el('header', 'cat-head');
      head.innerHTML = `<h2>${cat.icon ? `<span class="ch-ico" aria-hidden="true">${cat.icon}</span> ` : ''}${esc(cat.label)}</h2><span class="cat-cnt">${cnt} ${plural(cnt)}</span>`;
      section.appendChild(head);
      if (cat.intro) section.appendChild(el('p', 'cat-intro', inline(cat.intro)));

      cat.subs.forEach((s) => {
        if (!s.resources.length) return;
        const sub = { title: s.title, intro: s.intro, anchor: document.createComment(''), grid: null, node: null };
        section.appendChild(sub.anchor);
        s.resources.forEach((r) => {
          typeCounts[r.type] = (typeCounts[r.type] || 0) + 1;
          const searchText = [
            r.title, r.rawText, r.simpleDescription, r.type, r.license, r.pricing,
            r.platforms.join(' '), r.projects.join(' '), r.useCases.join(' '), TRUST[r.trust], LINK_HEALTH[r.linkHealth.status], REPOSITORY_STATE[r.repositoryState] || '',
            COST[r.cost], SIGNUP[r.signup], RUNTIME[r.runtime], MCP_AUDIT[r.mcpAudit?.status] || '',
          ].join(' ').toLowerCase();
          cards.push({
            node: null,
            resource: r,
            favoriteKey: canonicalUrl(r.url),
            order: cards.length,
            type: r.type,
            platforms: r.platforms,
            license: r.license,
            licenseGroup: licenseGroup(r.license, r.licenseInfo),
            trust: r.trust,
            projects: r.projects,
            freshness: r.freshness,
            repositoryState: r.repositoryState,
            cost: r.cost,
            signup: r.signup,
            runtime: r.runtime,
            text: searchText,
            sub,
            cat: section,
          });
        });
      });
      results.appendChild(section);
    });
    renderSideNav(navEntries);
    if (guideCount) renderGuideLinks(guideCount);
    const catBrowserCount = $('#catBrowserCount');
    if (catBrowserCount) catBrowserCount.textContent = `${cats.length} разделов`;

    // stats
    $('#stats').innerHTML =
      stat(total, 'материалов') + stat(catalogTotals.verified, 'проверено вручную') +
      stat(cats.length, 'разделов') +
      stat(cards.filter((c) => Date.now() - Date.parse(c.resource.addedAt || 0) < 7 * 864e5).length, 'новых за неделю');
    renderHealthSummary();

    const taskCounts = Object.fromEntries(Object.entries(TASK_ROUTES)
      .map(([id, task]) => [id, cards.filter(task.match).length]));
    buildFilters(typeCounts, taskCounts);
    buildQuickRoutes(taskCounts);
    editorialRuntime.renderEditorialRecent({
      cards, $, el, esc, escAttr, formatAddedAt, decisions: DECISIONS, risks: RISK,
    });
    updateFavoritesUI();
    updateWorkflowUI();
    updateCompareUI();
    $('#status').hidden = true;
    requestAnimationFrame(scrollSpy);
  }

  function renderSideNav(entries) {
    const nav = $('#nav');
    const archive = entries.filter(({ cat }) => /подборка eclipse/i.test(cat.label));
    const primaryEntries = entries.filter(({ cat }) => !/подборка eclipse/i.test(cat.label));
    const byGroup = new Map(NAV_GROUPS.map((g) => [g.id, []]));
    primaryEntries.forEach((entry) => {
      const gid = navGroupId(entry.cat.label);
      (byGroup.get(gid) || byGroup.get('other')).push(entry);
    });
    nav.innerHTML = '';
    const projectsLink = el('a', 'nav-pinned');
    projectsLink.href = '#projects';
    projectsLink.dataset.navText = 'проекты eclipse forge';
    projectsLink.innerHTML = `<span class="ico" aria-hidden="true">◆</span><span class="label">Проекты Eclipse Forge</span><span class="cnt">${projects?.length ?? '…'}</span>`;
    nav.appendChild(projectsLink);
    NAV_GROUPS.forEach((group) => {
      const items = byGroup.get(group.id) || [];
      if (!items.length) return;
      const wrap = el('div', 'nav-group');
      wrap.dataset.group = group.id;
      const count = items.reduce((sum, x) => sum + x.cnt, 0);
      wrap.appendChild(el('div', 'nav-group-title', `<span>${esc(group.title)}</span><i>${count}</i>`));
      items.forEach(({ cat, cnt }) => wrap.appendChild(makeNavLink(cat, cnt)));
      nav.appendChild(wrap);
    });
    if (archive.length) {
      const latest = archive.at(-1);
      const count = archive.reduce((sum, entry) => sum + entry.cnt, 0);
      const wrap = el('div', 'nav-group nav-archive');
      wrap.appendChild(el('div', 'nav-group-title', `<span>Архив подборок</span><i>${count}</i>`));
      const link = makeNavLink(latest.cat, latest.cnt);
      link.querySelector('.label').textContent = 'Свежая подборка';
      link.dataset.navText += ' архив подборок';
      wrap.appendChild(link);
      nav.appendChild(wrap);
    }
  }

  function makeNavLink(cat, cnt) {
    const a = el('a');
    a.href = `#${cat.id}`;
    a.dataset.navText = `${cat.label} ${cnt}`.toLowerCase();
    a.innerHTML = `<span class="ico" aria-hidden="true">${cat.icon || '·'}</span><span class="label">${esc(cat.label)}</span><span class="cnt">${cnt}</span>`;
    return a;
  }

  function findCat(cats, re) {
    return cats.find((c) => re.test(c.label.toLowerCase()));
  }

  function buildQuickRoutes(taskCounts) {
    const box = $('#quickRoutes');
    if (!box) return;
    const routeOrder = ['local-ai', 'automation', 'research', 'media', 'growth', 'security'];
    const routes = routeOrder.map((id) => {
      const task = TASK_ROUTES[id];
      return { id, ...task, count: taskCounts[id] };
    });
    box.innerHTML = routes.map((route) => {
      return `<button type="button" class="quick-route" data-quick-task="${route.id}" aria-pressed="false">` +
        `<span><b>${esc(route.label)}</b><small>${esc(route.hint)}</small></span>` +
        `<i>${route.count} ${plural(route.count)}</i></button>`;
    }).join('');
    box.addEventListener('click', (event) => {
      const button = event.target.closest('[data-quick-task]');
      if (!button || !TASK_ROUTES[button.dataset.quickTask]) return;
      clearTopicRoute();
      activeTask = activeTask === button.dataset.quickTask ? '' : button.dataset.quickTask;
      updateTaskState();
      applyFilters();
      $('#catalogStart')?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  }

  const materialForms = new Intl.PluralRules('ru');
  const materialLabel = n => ({ one:'материал', few:'материала' }[materialForms.select(n)] || 'материалов');
  const plural = (n) => (n % 10 === 1 && n % 100 !== 11) ? 'находка' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'находки' : 'находок';
  const stat = (n, l) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`;

  // ---- filters (type + platform + license + trust + project + search) ----
  let activeTask = '', activeType = null, activeCost = '', activeSignup = '', activeRuntime = '', activePlatform = '', activeLicense = '', activeTrust = '', activeProject = '', activeFreshness = '', activeRepositoryState = '', activeTopic = '', activeSort = 'catalog', activeFavorites = false, activeWorkflowStatus = '';
  let query = '', navQuery = '', visibleLimit = PAGE_SIZE;
  let filterStateReady = false;
  function buildFilters(typeCounts, taskCounts) {
    const bar = $('#filters');
    const taskBar = $('#taskFilters');
    taskBar.innerHTML = Object.entries(TASK_ROUTES).map(([id, task]) => {
      const count = taskCounts[id];
      return `<button type="button" class="task-chip" data-task="${id}" aria-pressed="false"><span>${esc(task.label)}</span><small>${esc(task.hint)}</small><i>${count}</i></button>`;
    }).join('');
    taskBar.addEventListener('click', (event) => {
      const button = event.target.closest('[data-task]');
      if (!button) return;
      clearTopicRoute();
      activeTask = activeTask === button.dataset.task ? '' : button.dataset.task;
      updateTaskState();
      applyFilters();
    });
    const typeBar = $('#typeFilters');
    typeBar.innerHTML = '';
    typeBar.appendChild(chip(null, 'Все', cards.length, true));
    Object.entries(TYPE_GROUPS).forEach(([id, group]) => {
      const count = group.types.reduce((sum, type) => sum + (typeCounts[type] || 0), 0);
      if (count) typeBar.appendChild(chip(id, group.label, count, false));
    });

    fillSelect($('#platformFilter'), [...new Set(cards.flatMap((c) => c.platforms))]);
    fillSelect($('#licenseFilter'), [...new Set(cards.map((c) => c.licenseGroup))], (value) => LICENSE_GROUPS[value] || value);
    fillSelect($('#trustFilter'), [...new Set(cards.map((c) => c.trust))], (value) => TRUST[value] || value);
    fillSelect($('#projectFilter'), [...new Set(cards.flatMap((c) => c.projects))]);
    fillSelect($('#freshnessFilter'), [...new Set(cards.map((c) => c.freshness))], (value) => FRESHNESS[value] || value);
    fillSelect($('#repositoryFilter'), [...new Set(cards.map((c) => c.repositoryState))], (value) => REPOSITORY_STATE[value] || value);
    const newestOption = $('#sortFilter')?.querySelector('[value="freshness"]');
    if (newestOption) newestOption.textContent = 'Сначала новые';
    const actions = $('.catalog-actions');
    if (actions && !actions.querySelector('.layout-switcher')) {
      const switcher = el('div', 'layout-switcher');
      switcher.setAttribute('role', 'group');
      switcher.setAttribute('aria-label', 'Вид результатов');
      switcher.innerHTML = '<button type="button" data-catalog-layout="cards">Карточки</button><button type="button" data-catalog-layout="compact">Компактно</button>';
      actions.insertBefore(switcher, actions.querySelector('.catalog-sort'));
      switcher.addEventListener('click', (event) => {
        const button = event.target.closest('[data-catalog-layout]');
        if (button) setCatalogLayout(button.dataset.catalogLayout, true);
      });
    }
    setCatalogLayout(catalogLayout);

    const reset = $('#filterReset');
    reset.addEventListener('click', () => clearLibraryFilters({ focus: true, preserveQuery: true }));
    $('#costFilter').addEventListener('change', (e) => { activeCost = e.target.value; applyFilters(); });
    $('#signupFilter').addEventListener('change', (e) => { activeSignup = e.target.value; applyFilters(); });
    $('#runtimeFilter').addEventListener('change', (e) => { activeRuntime = e.target.value; applyFilters(); });
    $('#platformFilter').addEventListener('change', (e) => { activePlatform = e.target.value; applyFilters(); });
    $('#licenseFilter').addEventListener('change', (e) => { activeLicense = e.target.value; applyFilters(); });
    $('#trustFilter').addEventListener('change', (e) => { activeTrust = e.target.value; applyFilters(); });
    $('#projectFilter').addEventListener('change', (e) => { activeProject = e.target.value; applyFilters(); });
    $('#freshnessFilter').addEventListener('change', (e) => { activeFreshness = e.target.value; applyFilters(); });
    $('#repositoryFilter').addEventListener('change', (e) => { activeRepositoryState = e.target.value; applyFilters(); });
    $('#sortFilter').addEventListener('change', (e) => { activeSort = e.target.value; applyFilters(); });
    $('#savedToggle').addEventListener('click', () => {
      activeFavorites = !activeFavorites;
      updateFavoritesUI();
      applyFilters();
    });
    restoreFilterStateFromUrl();
    filterStateReady = true;
    updateTaskState();
    updateChipState();
    bar.hidden = false;
    $('#resultcount').textContent = `${cards.length} материалов`;
  }

  function updateTaskState() {
    document.querySelectorAll('#taskFilters [data-task]').forEach((button) => {
      const selected = button.dataset.task === activeTask;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    document.querySelectorAll('[data-hero-task]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.heroTask === activeTask));
    });
    document.querySelectorAll('[data-quick-task]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.quickTask === activeTask));
    });
  }

  function updateCatalogContext(matched) {
    const box = $('#catalogContext');
    if (!box) return;
    const parts = [];
    if (query.trim()) parts.push({ label: `Поиск: ${query.trim()}`, value: 'query' });
    if (activeTask && TASK_ROUTES[activeTask]) parts.push({ label: `Задача: ${TASK_ROUTES[activeTask].label}`, value: 'task' });
    if (activeTopic && TOPIC_ROUTES[activeTopic]) parts.push({ label: `Раздел: ${TOPIC_ROUTES[activeTopic].title}`, value: 'topic' });
    if (activeType && TYPE_GROUPS[activeType]) parts.push({ label: `Тип: ${TYPE_GROUPS[activeType].label}`, value: 'type' });
    const advanced = [
      ['cost', activeCost && (activeCost === 'free-start' ? 'Можно начать бесплатно' : COST[activeCost])],
      ['signup', activeSignup && SIGNUP[activeSignup]],
      ['runtime', activeRuntime && (activeRuntime === 'local-start' ? 'На своём устройстве или сервере' : RUNTIME[activeRuntime])],
      ['platform', activePlatform], ['license', activeLicense && LICENSE_GROUPS[activeLicense]],
      ['trust', activeTrust && TRUST[activeTrust]], ['project', activeProject],
      ['freshness', activeFreshness && FRESHNESS[activeFreshness]], ['repository', activeRepositoryState && REPOSITORY_STATE[activeRepositoryState]],
    ];
    advanced.filter(([, label]) => label).forEach(([value, label]) => parts.push({ label, value }));
    if (activeFavorites) parts.push({ label: 'Только избранное', value: 'favorites' });
    if (activeWorkflowStatus) parts.push({ label: workflowStatusLabel(activeWorkflowStatus), value: 'workflow' });
    if (!parts.length) {
      box.hidden = true;
      box.replaceChildren();
      return;
    }
    box.hidden = false;
    box.replaceChildren(
      el('span', 'catalog-context-label', 'Сейчас показываем'),
      ...parts.map((part) => {
        const chip = el('button', 'catalog-context-chip');
        chip.textContent = part.label;
        chip.type = 'button';
        chip.title = 'Нажмите, чтобы сбросить это условие';
        chip.tabIndex = 0;
        chip.dataset.contextValue = part.value;
        return chip;
      }),
      el('span', 'catalog-context-count', `${matched} ${materialLabel(matched)}`),
    );
    box.querySelectorAll('[data-context-value]').forEach((chip) => {
      const clearPart = () => {
        if (chip.dataset.contextValue === 'query') { query = ''; if (search) search.value = ''; const heroSearch = $('#heroSearch'); if (heroSearch) heroSearch.value = ''; }
        else if (chip.dataset.contextValue === 'task') activeTask = '';
        else if (chip.dataset.contextValue === 'topic') clearTopicRoute();
        else if (chip.dataset.contextValue === 'type') activeType = null;
        else if (chip.dataset.contextValue === 'favorites') activeFavorites = false;
        else if (chip.dataset.contextValue === 'workflow') activeWorkflowStatus = '';
        else if (chip.dataset.contextValue === 'cost') activeCost = '';
        else if (chip.dataset.contextValue === 'signup') activeSignup = '';
        else if (chip.dataset.contextValue === 'runtime') activeRuntime = '';
        else if (chip.dataset.contextValue === 'platform') activePlatform = '';
        else if (chip.dataset.contextValue === 'license') activeLicense = '';
        else if (chip.dataset.contextValue === 'trust') activeTrust = '';
        else if (chip.dataset.contextValue === 'project') activeProject = '';
        else if (chip.dataset.contextValue === 'freshness') activeFreshness = '';
        else if (chip.dataset.contextValue === 'repository') activeRepositoryState = '';
        $('#costFilter').value = activeCost; $('#signupFilter').value = activeSignup; $('#runtimeFilter').value = activeRuntime;
        $('#platformFilter').value = activePlatform; $('#licenseFilter').value = activeLicense; $('#trustFilter').value = activeTrust;
        $('#projectFilter').value = activeProject; $('#freshnessFilter').value = activeFreshness; $('#repositoryFilter').value = activeRepositoryState;
        updateTaskState(); updateChipState(); updateFavoritesUI(); applyFilters();
      };
      chip.addEventListener('click', clearPart);
      chip.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); clearPart(); } });
    });
  }

  function selectHasValue(id, value) {
    return value && [...$(id).options].some((option) => option.value === value) ? value : '';
  }

  function restoreFilterStateFromUrl() {
    const params = new URLSearchParams(location.search);
    const task = params.get('task') || '';
    const type = params.get('type') || '';
    const sort = params.get('sort') || '';
    activeTask = TASK_ROUTES[task] ? task : '';
    activeType = TYPE_GROUPS[type] ? type : null;
    activeCost = ['free-start', 'free', 'paid', 'unknown'].includes(params.get('cost')) ? params.get('cost') : '';
    activeSignup = ['none', 'optional', 'required', 'unknown'].includes(params.get('signup')) ? params.get('signup') : '';
    activeRuntime = ['local-start', 'local', 'self-host', 'cloud', 'hybrid', 'unknown'].includes(params.get('runtime')) ? params.get('runtime') : '';
    activePlatform = selectHasValue('#platformFilter', params.get('platform'));
    activeLicense = selectHasValue('#licenseFilter', params.get('license'));
    activeTrust = selectHasValue('#trustFilter', params.get('trust'));
    activeProject = selectHasValue('#projectFilter', params.get('project'));
    activeFreshness = selectHasValue('#freshnessFilter', params.get('freshness'));
    activeRepositoryState = selectHasValue('#repositoryFilter', params.get('repo'));
    activeSort = ['recommended', 'trust', 'freshness', 'title'].includes(sort) ? sort : 'catalog';
    query = (search.value || params.get('q') || '').trim().slice(0, 160);
    search.value = query;
    const heroSearch = $('#heroSearch');
    if (heroSearch) heroSearch.value = query;
    $('#costFilter').value = activeCost;
    $('#signupFilter').value = activeSignup;
    $('#runtimeFilter').value = activeRuntime;
    $('#platformFilter').value = activePlatform;
    $('#licenseFilter').value = activeLicense;
    $('#trustFilter').value = activeTrust;
    $('#projectFilter').value = activeProject;
    $('#freshnessFilter').value = activeFreshness;
    $('#repositoryFilter').value = activeRepositoryState;
    $('#sortFilter').value = activeSort;
  }

  function syncFilterUrl() {
    if (!filterStateReady) return;
    const params = new URLSearchParams();
    if (new URLSearchParams(location.search).get('mascot') === 'preview') params.set('mascot', 'preview');
    const values = {
      task: activeTask, type: activeType || '', cost: activeCost,
      signup: activeSignup, runtime: activeRuntime, platform: activePlatform,
      license: activeLicense, trust: activeTrust, project: activeProject, freshness: activeFreshness,
      repo: activeRepositoryState, sort: activeSort === 'catalog' ? '' : activeSort,
    };
    Object.entries(values).forEach(([key, value]) => { if (value) params.set(key, value); });
    const next = `${location.pathname}${params.size ? `?${params}` : ''}${location.hash}`;
    history.replaceState(null, '', next);
  }

  function fillSelect(select, values, format = (value) => value) {
    const first = select.options[0];
    select.innerHTML = '';
    select.appendChild(first);
    values.filter(Boolean).sort((a, b) => format(a).localeCompare(format(b), 'ru')).forEach((value) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = format(value);
      select.appendChild(option);
    });
  }

  function chip(type, label, n, active) {
    const c = el('button', 'chip' + (active ? ' active' : ''), `${esc(label)} <i>${n}</i>`);
    c.type = 'button';
    c.dataset.typeGroup = type || '';
    c.addEventListener('click', () => {
      clearTopicRoute();
      activeType = (activeType === type) ? null : type;
      updateChipState();
      applyFilters();
    });
    return c;
  }

  function updateChipState() {
    const highlightedType = activeType || TOPIC_ROUTES[activeTopic]?.type || null;
    document.querySelectorAll('#typeFilters .chip').forEach((x) => {
      const highlightedGroup = highlightedType && TYPE_GROUPS[highlightedType] ? highlightedType : typeGroup(highlightedType);
      const active = highlightedType ? x.dataset.typeGroup === highlightedGroup : (!activeTopic && !x.dataset.typeGroup);
      x.classList.toggle('active', active);
    });
  }

  function setTypeFilter(type) {
    activeType = type ? typeGroup(type) : null;
    query = '';
    if (search) search.value = '';
    const heroSearch = $('#heroSearch');
    if (heroSearch) heroSearch.value = '';
    updateChipState();
    applyFilters();
  }

  let guideChoices = [];
  let returnPoint;
  const practiceCourses = (window.EclipseLearningContent?.courses || []).filter(c => c.practice);
  const studyGuides = new Map([
    ['ai-landing-sprint', 'first-screen-start/booking'],
    ['landing-course', 'first-screen-start/stay'],
    ['landing-without-ai-slop-checklist', 'first-screen-review/choice'],
    ['open-design-codex-workflow', 'first-screen-start/booking'],
    ['github-spec-kit-eclipse-gate', 'first-screen-review/order'],
    ['coffee-webgl-landing-workshop', 'first-screen-start/stay'],
    ['design-stack-and-motion-workbench', 'first-screen-review/service']
  ]);
  const stepKey = 'eclipse-library:practice-step:v1';
  function updateLessonStart() {
    const node = $('#lessonStart');
    if (!node) return;
    try {
      const course = practiceCourses.find(c => c.id === localStorage.getItem(stepKey));
      if (!course) return;
      const loaded = window.EclipseLearningRuntime.loadProgress(course);
      const lesson = course.lessons.find(l => l.id === loaded.state.current);
      if (!lesson || loaded.error) return;
      node.href = '#learn/' + course.id + '/' + lesson.id;
      node.querySelector('small').textContent = 'Продолжить';
      node.querySelector('b').textContent = lesson.title;
    } catch { /* The starting link stays usable without local storage. */ }
  }
  function guideMovie(body) {
    const figure = el('figure','guide-movie');
    const video = el('video');
    const message = el('p');
    message.setAttribute('role','status');
    video.controls = true; video.playsInline = true; video.preload = 'metadata';
    video.setAttribute('aria-label','Галерея Koboyo с титрами на русском и английском');
    const retry = el('button','btn','Повторить загрузку');
    retry.type = 'button'; retry.hidden = true;
    let timer;
    function loading() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        message.textContent = 'Видео загружается дольше обычного. Можно повторить запрос или скачать пример.';
        retry.disabled = retry.hidden = false;
      }, 12000);
    }
    video.onloadstart = video.onwaiting = loading;
    video.onplaying = video.oncanplay = () => {
      clearTimeout(timer);
      message.textContent = '';
      retry.hidden = true;
    };
    video.cancelWait = () => {
      clearTimeout(timer);
      video.onloadstart = video.onwaiting = video.onplaying = video.oncanplay = null;
    };
    retry.onclick = () => {
      message.textContent = 'Загружаем видео…';
      video.hidden = retry.hidden = false; retry.disabled = true;
      video.load();video.focus();
    };
    video.onerror = () => {
      clearTimeout(timer);
      message.textContent = 'Видео не загрузилось. Можно повторить попытку или открыть пример из учебного архива.';
      video.hidden = true;
      retry.disabled = retry.hidden = false;
    };
    video.onloadedmetadata = () => {
      clearTimeout(timer);
      message.textContent = '';retry.hidden = true;
      if (retry===document.activeElement) video.focus();
    };
    video.src = '/media/tesseract-koboyo-preview.mp4';
    const caption = el('figcaption');
    const download = el('a','','Скачать учебный ZIP');
    download.href = '/downloads/tesseract-koboyo-sample.zip';
    download.download = 'tesseract-koboyo-sample.zip';
    const guide = el('a','','Открыть галерею Koboyo');
    guide.href = '/mascots/koboyo/index.html';
    caption.append(el('span','','16 секунд · 1280 × 800'),download,guide);
    figure.append(video,message,retry,caption);
    const heading=body.querySelector('h1');
    if(heading) heading.after(figure);else body.prepend(figure);
  }
  function stopGuideMovie(body) {
    const video = body?.querySelector?.('.guide-movie video');
    if (video) {
      video.cancelWait?.();video.pause();video.onloadedmetadata = video.onerror = null;
      video.removeAttribute('src');video.load();
    }
  }
  function practiceLink(guide, body) {
    if (guide==='tesseract-codex-guide') guideMovie(body);
    const dest = studyGuides.get(guide);
    if (!dest) return;
    const [key,id] = dest.split('/');
    const lesson = practiceCourses.find(c => c.id === key)?.lessons.find(l => l.id === id);
    if (!lesson) return;
    const next = el('aside', 'guide-practice');
    const a = el('a');
    a.href = '#learn/' + dest;
    a.append(el('small', '', 'Перейти к практике'));
    const title = el('b'); title.textContent = lesson.title + ' →'; a.append(title);
    const goal = el('p'); goal.textContent = lesson.task;
    next.append(a, goal);
    const heading = body.querySelector('h1');
    if (heading) heading.after(next); else body.append(next);
  }
  function renderLearningMatches(plan, constrained) {
    const list = $('#learningMatches');
    if (!list) return;
    list.hidden = true;
    list.replaceChildren();
    if (constrained || !plan.direct.length || currentView !== 'catalog') return;
    const add = (label, title, href, image) => {
      const a = el('a');
      a.href = href;
      if (image) {
        const thumb = el('img'); thumb.src = 'assets/exhibits/' + image + '.jpg'; thumb.alt = '';
        a.className = 'match-example'; a.append(thumb);
      }
      const text = el('span'), name = el('b'), kind = el('small');
      name.textContent = title;
      kind.textContent = label;
      text.append(kind,name); a.append(text); list.append(a);
    };
    const match = text => searchRuntime.matches(text,plan);
    let example;
    const screenQuery = match('первый экран лендинг');
    for (const course of practiceCourses) {
      const lesson = screenQuery ? course.lessons.find(l => l.id === 'stay') :
        course.lessons.find(l => match([course.title, l.title, l.id, l.body, 'лендинг'].join(' ')));
      if (lesson) {
        add('Практика', lesson.title, '#learn/' + course.id + '/' + lesson.id);
        example = lesson.exampleId;
        break;
      }
    }
    const guide = (screenQuery && guideChoices.find(g=>g.name==='landing-course')) || guideChoices.find(g => match(g.title + ' ' + g.name + (studyGuides.has(g.name) ? ' первый экран лендинг' : '')))
      || guideChoices.find(g => match(g.description || ''));
    if (guide) add('Гайд', guide.title, '#guide/' + guide.name);
    // Practice has its own routes. Index the published labels and the workshop's
    // short descriptions only. Reader imports and journal notes stay private.
    const addTask = (label,title,href) => {
      if (list.childElementCount >= 3) return;
      add(label,title,href);
      const a = list.lastElementChild;
      a.target='_blank'; a.rel='noopener';
      a.querySelector('small').textContent=label+' ↗';
      a.setAttribute('aria-label',label+'. '+title+'. Открыть в новой вкладке');
    };
    if (!screenQuery) {
      const tasks = [
        ['model','Хватит ли памяти?','память памяти модель модели нейросети видеокарта видеопамять vram гигабайт qwen квантизация размер весов'],
        ['scan','Что не так со счётом?','скан счёт счете счёта pdf распознавание текста таблица ocr координаты документа'],
        ['scene','Найдите момент опоры','походка ходьба цикл шаг стопы движение кадры анимации персонажа'],
        ['review','Проверьте правку','регрессия тесты тестирование ошибка правка кода бюджет проверка исправления'],
        ['blind','Сравните два кадра','слепое сравнение кадров фото вариантов пара материал иллюстрации стиль']
      ];
      const task = tasks.find(([,title,words])=>match(title+' '+words+' практикум'));
      if (task) addTask('Практикум',task[1],'lab.html#'+task[0]);
      const rows = Object.values(window.LibraryLessons || {}).flat();
      const workshop = rows.find(row=>match(row[1])) ||
        rows.find(row=>match([row[0], row[1], row[2], 'мастерская'].join(' ')));
      if (workshop && /^[a-z0-9-]+$/.test(workshop[0])) addTask('Мастерская',workshop[1],'workshop.html#'+workshop[0]);
    }
    const scene = window.ECLIPSE_EXHIBITS?.find(c => example ? c.id === example :
      match([c.title, c.id, c.category, c.keywords, 'анимация пример'].join(' ')));
    if (scene && list.childElementCount < 3 && /^[a-z0-9-]+$/.test(scene.id)) add('Пример', scene.title, 'exhibits.html?example=' + scene.id, scene.id);
    list.hidden = !list.childElementCount;
    if (!list.hidden && list.dataset.catalogCount === '0') {
      // A late guide manifest may turn a miss into a usable lesson.
      const total = list.childElementCount;
      const label = total + ' ' + materialLabel(total);
      $('#resultcount').textContent = label;
      const heading = $('#filters .filter-head b');
      if (heading) heading.textContent = 'Для изучения';
      const count = document.querySelector('.catalog-context-count');
      if (count) count.textContent = label;
      $('#empty').hidden = true;
    }
  }
  // Keep the search and scroll anchor in this document. Only public IDs enter links.
  let guideOffset;
  document.addEventListener('click', event => {
    const a = event.target.closest('a[href]');
    if (!a || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    const dest = a.getAttribute('href');
    if (!dest.startsWith('#learn') && !dest.startsWith('#guide/')) return;
    if (a.closest('.guide-practice')) {
      guideOffset = {hash: location.hash, top: $('#guideView').scrollTop};
    } else if (!a.closest('#learningView, #guideView, #itemView') && currentView === 'catalog') {
      returnPoint = {hash:location.hash || '#catalog', top:window.scrollY, dest};
      guideOffset = null;
    }
  });
  function offerReturn() {
    if (!guideOffset && !returnPoint) return;
    const a = el('a'); a.id = 'lessonReturn';
    a.textContent = guideOffset ? '← К гайду' : '← К выбору';
    a.href = guideOffset?.hash || returnPoint.hash;
    $('#learningView').prepend(a);
  }
  function restoreResult() {
    if (!returnPoint) return false;
    const point = returnPoint; returnPoint = guideOffset = null;
    requestAnimationFrame(() => {
      if (/^#(learn|item|guide)/.test(location.hash)) return;
      window.scrollTo({top:point.top,behavior:'instant'});
      const prior = [...document.querySelectorAll('#hero a,#learningMatches a,#guidesFeat a')].find(a => a.getAttribute('href') === point.dest);
      prior?.focus({preventScroll:true});
    });
    return true;
  }
  function leaveGuide() {
    closeGuide();
    const hash = returnPoint?.hash || '';
    history.replaceState(null, '', location.pathname + location.search + hash);
    restoreResult();
  }
  function clearLibraryFilters(opts = {}) {
    clearTimeout(timer);
    const retainedQuery = opts.preserveQuery ? search.value.slice(0, 160) : '';
    activeTask = '';
    activeType = null;
    activeWorkflowStatus = '';
    activeCost = '';
    activeSignup = '';
    activeRuntime = '';
    activePlatform = '';
    activeLicense = '';
    activeTrust = '';
    activeProject = '';
    activeFreshness = '';
    activeRepositoryState = '';
    activeSort = 'catalog';
    activeFavorites = false;
    if (activeTopic && location.hash.startsWith('#browse/')) history.replaceState(null, '', `${location.pathname}${location.search}#catalog`);
    clearTopicRoute();
    query = retainedQuery;
    if (search) search.value = query;
    const heroSearch = $('#heroSearch');
    if (heroSearch) heroSearch.value = query;
    $('#costFilter').value = '';
    $('#signupFilter').value = '';
    $('#runtimeFilter').value = '';
    $('#platformFilter').value = '';
    $('#licenseFilter').value = '';
    $('#trustFilter').value = '';
    $('#projectFilter').value = '';
    $('#freshnessFilter').value = '';
    $('#repositoryFilter').value = '';
    $('#sortFilter').value = 'catalog';
    updateFavoritesUI();
    updateWorkflowUI();
    updateTaskState();
    updateChipState();
    applyFilters();
    if (opts.focus && search) search.focus();
  }

  function applyFilters(resetPage = true) {
    if (resetPage) visibleLimit = PAGE_SIZE;
    const q = query.trim().toLowerCase();
    const queryPlan = searchRuntime.createQueryPlan(q);
    const matching = cards.filter((c) =>
        (!q || searchRuntime.matches(c.text, queryPlan)) &&
        (!activeTask || TASK_ROUTES[activeTask]?.match(c)) &&
        (!activeType || TYPE_GROUPS[activeType]?.types.includes(c.type)) &&
        (!activeCost || (activeCost === 'free-start' ? ['free', 'freemium'].includes(c.cost) : c.cost === activeCost)) &&
        (!activeSignup || c.signup === activeSignup) &&
        (!activeRuntime || (activeRuntime === 'local-start' ? ['local', 'self-host', 'hybrid'].includes(c.runtime) : c.runtime === activeRuntime)) &&
        (!activePlatform || c.platforms.includes(activePlatform)) &&
        (!activeLicense || c.licenseGroup === activeLicense) &&
        (!activeTrust || c.trust === activeTrust) &&
        (!activeProject || c.projects.includes(activeProject)) &&
        (!activeFreshness || c.freshness === activeFreshness) &&
        (!activeRepositoryState || c.repositoryState === activeRepositoryState) &&
        (!activeFavorites || favorites.has(c.favoriteKey)) &&
        (!activeWorkflowStatus || workflowRuntime.get(workflowState, c.favoriteKey).status === activeWorkflowStatus) &&
        (!activeTopic || TOPIC_ROUTES[activeTopic]?.match(c))
    ).sort(sortCards);
    const visibleCards = progressiveRuntime.take(matching, visibleLimit);
    if (revealObs) cards.forEach((card) => { if (card.node) revealObs.unobserve(card.node); });
    progressiveRuntime.detach(cards);
    const sortedMode = activeSort !== 'catalog';
    const sortedResults = $('#sortedResults');
    const sortedGrid = $('#sortedGrid');
    progressiveRuntime.mount(visibleCards, (card) => sortedMode ? sortedGrid : gridForCard(card), ensureCardNode);
    $('#results').hidden = sortedMode;
    sortedResults.hidden = !sortedMode;
    const matched = matching.length;
    const heading = $('#filters .filter-head b');
    if (heading) heading.textContent = q ? '«' + query.trim() + '»' : 'Что вы ищете?';
    const refine = $('#catalogRefine');
    if (refine && refine.dataset.queryMode !== String(Boolean(q))) {
      refine.dataset.queryMode = String(Boolean(q));
      refine.open = !q;
    }
    const visibleSubs = new Set(visibleCards.map((card) => card.sub.node));
    const visibleCats = new Set(visibleCards.map((card) => card.cat));
    document.querySelectorAll('.sub').forEach((sub) => { sub.hidden = !visibleSubs.has(sub); });
    document.querySelectorAll('.cat').forEach((cat) => { cat.hidden = !visibleCats.has(cat); });
    if (!sortedMode) updateNavVisibility();
    const hasFilters = !!(activeTask || activeType || activeCost || activeSignup || activeRuntime || activePlatform || activeLicense || activeTrust || activeProject || activeFreshness || activeRepositoryState || activeTopic || activeFavorites || activeWorkflowStatus);
    const filtering = !!q || hasFilters;
    $('#hero').classList.toggle('dim', filtering);
    // Category badges are totals for the whole library, not the current query.
    $('#results').classList.toggle('is-filtered', filtering);
    const orientationPanel = $('#orientationPanel');
    if (orientationPanel) orientationPanel.hidden = filtering || currentView !== 'catalog';
    const guideDirectory = $('#guidesFeat');
    if (guideDirectory) guideDirectory.hidden = currentView !== 'catalog' || (filtering && activeTopic !== 'courses');
    const recentEditorial = $('#recentEditorial');
    if (recentEditorial) recentEditorial.hidden = filtering || currentView !== 'catalog';
    const shown = Math.min(matched, visibleLimit);
    $('#resultcount').textContent = shown < matched ? `${shown} из ${matched}` : `${matched} ${materialLabel(matched)}`;
    updateCatalogContext(matched);
    const expansion = $('#searchExpansion');
    if (expansion) {
      expansion.hidden = !q || queryPlan.related.length === 0;
      expansion.querySelector('span').textContent = queryPlan.related.join(', ');
    }
    const loadMoreWrap = $('#loadMoreWrap');
    const loadMore = $('#loadMore');
    if (loadMoreWrap && loadMore) {
      loadMoreWrap.hidden = shown >= matched;
      loadMore.textContent = `Показать ещё ${Math.min(PAGE_SIZE, matched - shown)} · осталось ${matched - shown}`;
    }
    const reset = $('#filterReset');
    if (reset) reset.hidden = !(hasFilters || activeSort !== 'catalog');
    $('#learningMatches').dataset.constrained = String(hasFilters);
    $('#learningMatches').dataset.catalogCount = String(matched);
    $('#queryClear').hidden = !q;
    renderLearningMatches(queryPlan,hasFilters);
    const advancedCount = [activeCost, activeSignup, activeRuntime, activePlatform, activeLicense, activeTrust, activeProject, activeFreshness, activeRepositoryState].filter(Boolean).length;
    const advancedLabel = $('#advancedFilterCount');
    if (advancedLabel) advancedLabel.toggleAttribute('data-active', advancedCount > 0);
    if (advancedLabel) advancedLabel.textContent = advancedCount ? `выбрано: ${advancedCount}` : 'стоимость, регистрация, место запуска и проверка';
    const advanced = $('#advancedFilters');
    if (advanced && advancedCount && !window.matchMedia('(max-width: 620px)').matches) advanced.open = true;
    const empty = $('#empty');
    empty.hidden = !(filtering && matched === 0) || !$('#learningMatches').hidden;
    $('#emptyClear').hidden = !hasFilters;
    $('#emptyClearSearch').hidden = !q;
    if (!empty.hidden) {
      const costReason = activeCost === 'free-start' ? 'Можно начать бесплатно' : COST[activeCost] || '';
      const runtimeReason = activeRuntime === 'local-start' ? 'На своём устройстве или сервере' : RUNTIME[activeRuntime] || '';
      const reason = q || TASK_ROUTES[activeTask]?.label || TOPIC_ROUTES[activeTopic]?.title || (activeWorkflowStatus ? workflowStatusLabel(activeWorkflowStatus) : '') || costReason || (SIGNUP[activeSignup] || '') || runtimeReason || activeProject || activePlatform || (LICENSE_GROUPS[activeLicense] || '') || (FRESHNESS[activeFreshness] || '') || (REPOSITORY_STATE[activeRepositoryState] || '') || (TRUST[activeTrust] || '') || (TYPE_GROUPS[activeType]?.label || '');
      $('#emptyMessage').textContent = activeFavorites && visibleFavoriteCount() === 0
        ? 'В избранном пока пусто. Сохраните нужный материал кнопкой-закладкой на карточке.'
        : q ? 'Ничего не нашлось. Сократите запрос или попробуйте другое название.'
        : reason ? 'Нет материалов по условию «' + reason + '».' : 'Нет материалов с такими фильтрами.';
    }
    syncFilterUrl();
    const share = $('#shareFilters');
    if (share) share.disabled = !(activeSort !== 'catalog' || activeTask || activeType || activeCost || activeSignup || activeRuntime || activePlatform || activeLicense || activeTrust || activeProject || activeFreshness || activeRepositoryState || activeTopic);
    const sheetResult = $('#filterSheetResult');
    if (sheetResult) sheetResult.textContent = `${matched} ${materialLabel(matched)}`;
    ensureInspectorSelection(visibleCards);
    entryReveal();
    // Read-only local mascot preview: publish the computed result, never the query.
    document.dispatchEvent(new CustomEvent('library:catalog-results', {
      detail: { active: Boolean(q), count: matched }
    }));
  }

  function sortCards(a, b) {
    if (activeSort === 'catalog') return a.order - b.order;
    if (activeSort === 'title') return a.resource.title.localeCompare(b.resource.title, 'ru');
    const trustRank = { official: 5, verified: 4, community: 3, unknown: 2, caution: 1 };
    const decisionRank = { now: 4, roadmap: 3, reference: 2, no: 0 };
    const dateA = Date.parse(a.resource.addedAt || a.resource.verifiedAt || '') || 0;
    const dateB = Date.parse(b.resource.addedAt || b.resource.verifiedAt || '') || 0;
    if (activeSort === 'trust') return (trustRank[b.trust] || 0) - (trustRank[a.trust] || 0) || dateB - dateA || a.order - b.order;
    if (activeSort === 'freshness') return dateB - dateA || (trustRank[b.trust] || 0) - (trustRank[a.trust] || 0) || a.order - b.order;
    const score = (card) => (card.resource.detail ? 30 : 0) + (decisionRank[card.resource.decision] || 0) * 8 + (trustRank[card.trust] || 0) * 4 + (card.freshness === 'fresh' ? 8 : 0) - (card.resource.riskLevel === 'high' ? 8 : 0) - (['archived', 'disabled'].includes(card.repositoryState) ? 40 : 0);
    return score(b) - score(a) || dateB - dateA || a.order - b.order;
  }

  function renderProjects() {
    const grid = $('#projectGrid');
    const filters = $('#projectFilters');
    if (!grid || !filters) return;
    if (!projects) {
      grid.textContent = 'Загружаю проекты…';
      $('#projectEmpty').hidden = true;
      return;
    }
    if (!filters.childElementCount) {
      const counts = projects.reduce((map, project) => map.set(project.status, (map.get(project.status) || 0) + 1), new Map());
      const options = [['', 'Все'], ['live', 'Работает'], ['active', 'В разработке'], ['beta', 'Beta']];
      filters.innerHTML = options.filter(([value]) => !value || counts.has(value)).map(([value, label]) =>
        `<button type="button" class="chip${value === projectStatus ? ' active' : ''}" data-project-status="${value}">${label} <i>${value ? counts.get(value) : projects.length}</i></button>`
      ).join('');
      filters.addEventListener('click', (event) => {
        const button = event.target.closest('[data-project-status]');
        if (!button) return;
        projectStatus = button.dataset.projectStatus;
        renderProjects();
      });
    }
    filters.querySelectorAll('button').forEach((button) => button.classList.toggle('active', button.dataset.projectStatus === projectStatus));
    const q = query.trim().toLowerCase();
    const visible = projects.filter((project) => (!projectStatus || project.status === projectStatus) && (!q || [project.name, project.kind, project.summary, project.problem, ...project.audience, ...project.tech].join(' ').toLowerCase().includes(q)));
    grid.innerHTML = visible.map((project) => {
      const status = project.status === 'live' ? 'Работает' : project.status === 'beta' ? 'Beta' : 'В разработке';
      const repositoryState = project.repoUrl ? githubMetadataByRepo.get(githubRepoKey(project.repoUrl))?.state : '';
      const repositoryBadge = ['archived', 'disabled'].includes(repositoryState)
        ? `<i class="project-status status-${repositoryState}">${repositoryState === 'archived' ? 'Репозиторий архивирован' : 'Репозиторий отключён'}</i>`
        : '';
      const links = [
        project.liveUrl && `<a class="project-primary" href="${escAttr(project.liveUrl)}" target="_blank" rel="noopener">Открыть проект ↗</a>`,
        project.repoUrl && `<a href="${escAttr(project.repoUrl)}" target="_blank" rel="noopener">Исходный код ↗</a>`,
      ].filter(Boolean).join('');
      return `<article class="project-card${project.featured ? ' project-featured' : ''}${repositoryBadge ? ' repository-inactive' : ''}">
        <div class="project-top"><span>${esc(project.kind)}</span><div><i class="project-status status-${project.status}">${status}</i>${repositoryBadge}</div></div>
        <h3>${esc(project.name)}</h3><p class="project-summary">${esc(project.summary)}</p>
        <div class="project-solves"><b>Что решает</b><p>${esc(project.problem)}</p></div>
        <div class="project-tags">${project.tech.map((item) => `<span>${esc(item)}</span>`).join('')}</div>
        <p class="project-audience"><b>Для кого:</b> ${esc(project.audience.join(', '))}</p>
        <div class="project-actions">${links}</div>
      </article>`;
    }).join('');
    $('#projectEmpty').hidden = visible.length > 0;
  }

  const narrowSearchQuery = window.matchMedia('(max-width: 680px)');
  function syncSearchPlaceholder() {
    const narrow = narrowSearchQuery.matches;
    search.placeholder = currentView === 'projects'
      ? (narrow ? 'Найти проект…' : 'Найти проект по задаче или технологии…')
      : (narrow ? 'Найти в библиотеке…' : 'Поиск по библиотеке');
  }
  function setView(view) {
    const nextView = view === 'projects' ? 'projects' : 'catalog';
    if (currentView !== nextView) {
      query = '';
      search.value = '';
      const heroSearch = $('#heroSearch');
      if (heroSearch) heroSearch.value = '';
    }
    currentView = nextView;
    if (nextView === 'catalog') updateLessonStart();
    const projectMode = currentView === 'projects';
    document.body.classList.toggle('projects-mode', projectMode);
    if (projectMode) closeInspectorSheet({ restoreFocus: false });
    $('#catalogInspector').hidden = projectMode;
    $('#projectsView').hidden = !projectMode;
    $('#hero').hidden = projectMode;
    const orientationPanel = $('#orientationPanel');
    if (orientationPanel) orientationPanel.hidden = projectMode;
    const guideDirectory = $('#guidesFeat');
    if (guideDirectory) guideDirectory.hidden = projectMode || (activeTopic && activeTopic !== 'courses');
    const catalogStart = $('#catalogStart');
    if (catalogStart) catalogStart.hidden = projectMode;
    const recentEditorial = $('#recentEditorial');
    if (recentEditorial) recentEditorial.hidden = projectMode;
    $('#topicContext').hidden = projectMode || !activeTopic;
    $('#filters').hidden = projectMode;
    $('#results').hidden = projectMode || activeSort !== 'catalog';
    $('#sortedResults').hidden = projectMode || activeSort === 'catalog';
    $('#loadMoreWrap').hidden = projectMode || Math.min(cards.length, visibleLimit) >= cards.length;
    $('#empty').hidden = true;
    document.querySelectorAll('[data-view-link]').forEach((link) => link.classList.toggle('active', link.dataset.viewLink === currentView));
    syncSearchPlaceholder();
    if (projectMode) renderProjects(); else applyFilters(false);
  }

  function applyTopicRoute(topic) {
    const config = TOPIC_ROUTES[topic];
    if (!config) return false;
    activeTopic = topic;
    updateChipState();
    const context = $('#topicContext');
    $('#topicTitle').textContent = config.title;
    $('#topicDescription').textContent = config.description;
    context.hidden = false;
    const guidesBand = $('#guidesFeat');
    if (guidesBand) guidesBand.hidden = topic !== 'courses';
    applyFilters();
    requestAnimationFrame(() => context.scrollIntoView({ block: 'start' }));
    return true;
  }

  function clearTopicRoute() {
    activeTopic = '';
    const context = $('#topicContext');
    if (context) context.hidden = true;
    const guidesBand = $('#guidesFeat');
    if (guidesBand) guidesBand.hidden = false;
    updateChipState();
  }

  function updateNavVisibility() {
    const q = navQuery.trim().toLowerCase();
    let visible = 0;
    document.querySelectorAll('#nav a').forEach((a) => {
      const id = (a.getAttribute('href') || '').slice(1);
      const sec = document.getElementById(id);
      const hiddenByFilter = sec && sec.hidden;
      const hiddenByQuery = q && !(a.dataset.navText || a.textContent || '').toLowerCase().includes(q);
      a.hidden = !!(hiddenByFilter || hiddenByQuery);
      if (!a.hidden) visible++;
    });
    document.querySelectorAll('.nav-group').forEach((g) => { g.hidden = !g.querySelector('a:not([hidden])'); });
    const empty = $('#navEmpty');
    if (empty) empty.hidden = !(q && visible === 0);
    const clear = $('#navClear');
    if (clear) clear.hidden = !q;
  }

  // ---- entry reveal (staggered) ----
  let revealObs;
  function entryReveal() {
    if (!revealObs) {
      revealObs = new IntersectionObserver((entries) => {
        entries.forEach((e, i) => { if (e.isIntersecting) { e.target.classList.add('in'); revealObs.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -8% 0px' });
    }
    cards.forEach((card) => {
      if (card.node?.isConnected && !card.node.classList.contains('in')) revealObs.observe(card.node);
    });
  }

  // ---- scrollspy ----
  function revealActiveNavLink(link) {
    const nav = $('#nav');
    if (!nav) return;

    // On tablet/mobile the category navigation is a horizontal strip above the
    // catalog. scrollIntoView() also scrolls the page vertically, so calling it
    // from IntersectionObserver can throw the reader back to the top.
    if (window.matchMedia('(max-width: 960px)').matches) {
      const navRect = nav.getBoundingClientRect();
      const linkRect = link.getBoundingClientRect();
      if (linkRect.left < navRect.left) nav.scrollLeft -= navRect.left - linkRect.left;
      else if (linkRect.right > navRect.right) nav.scrollLeft += linkRect.right - navRect.right;
      return;
    }

    link.scrollIntoView({ block: 'nearest' });
  }

  let navRailFrame = 0;
  function syncActiveNavRail(link) {
    const nav = $('#nav');
    if (!nav || window.matchMedia('(max-width: 960px)').matches) return;
    let rail = nav.querySelector('.nav-active-rail');
    if (!rail) {
      rail = el('span', 'nav-active-rail');
      rail.setAttribute('aria-hidden', 'true');
      nav.prepend(rail);
    }
    cancelAnimationFrame(navRailFrame);
    navRailFrame = requestAnimationFrame(() => {
      if (!link?.isConnected) {
        rail.classList.remove('is-visible');
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const linkRect = link.getBoundingClientRect();
      nav.style.setProperty('--nav-active-y', `${Math.round(linkRect.top - navRect.top)}px`);
      rail.style.height = `${Math.round(linkRect.height)}px`;
      rail.classList.add('is-visible');
    });
  }

  function scrollSpy() {
    const links = [...document.querySelectorAll('#nav a')];
    const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          links.forEach((a) => a.classList.remove('active'));
          const a = map.get(e.target.id); if (a) { a.classList.add('active'); revealActiveNavLink(a); syncActiveNavRail(a); }
        }
      });
    }, { rootMargin: '-120px 0px -72% 0px' });
    document.querySelectorAll('.cat').forEach((s) => obs.observe(s));
  }


  // ---- courses & guides directory (structured manifest) ----
  const GUIDE_GROUPS = {
    featured: { label: 'С чего начать' },
    agents: { label: 'AI и агенты' },
    build: { label: 'Сайты и дизайн' },
    content: { label: 'Контент и медиа' },
    security: { label: 'Безопасность' },
    operations: { label: 'Разработка и процессы' },
  };

  function guideGroup(guide) {
    const text = `${guide.name} ${guide.title} ${guide.description || ''}`.toLocaleLowerCase('ru');
    if (/security|privacy|audit|risk|shield|безопас|защит|уязвим/.test(text)) return 'security';
    if (/content|media|video|audio|growth|marketing|brand|creator|higgsfield|стилист|контент|медиа|ролик/.test(text)) return 'content';
    if (/webgl|landing|ecommerce|design|frontend|motion|animation|website|сайт|лендинг|магазин|дизайн|интерфейс/.test(text)) return 'build';
    if (/agent|claude|codex|prompt|mcp|model|rag|llm|automation|агент|модел|промпт|автоматизац/.test(text)) return 'agents';
    return 'operations';
  }

  function renderGuides(guides) {
    if (!guides.length) return;
    const pl = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11) ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? b : c;

    const hero = $('#hero');
    let band = $('#guidesFeat');
    if (!band) {
      band = el('section', 'guides-feat');
      band.id = 'guidesFeat';
      ($('#results') || hero).insertAdjacentElement('afterend', band);
    }
    band.innerHTML =
      `<div class="gf-head"><div><span>Учебный раздел</span><h2>Гайды и курсы</h2><p>Выберите тему или найдите инструкцию по названию. На старте показываем только главное.</p></div><b>${guides.length} материалов</b></div>` +
      `<div class="guide-directory-toolbar"><label><span>Найти гайд</span><input id="guideDirectorySearch" type="search" placeholder="Например: агенты, видео или безопасность" autocomplete="off" spellcheck="false"></label>` +
      `<div id="guideDirectoryFilters" class="guide-directory-filters" role="toolbar" aria-label="Темы гайдов">` +
      Object.entries(GUIDE_GROUPS).map(([id, group], index) => `<button type="button" data-guide-group="${id}" aria-pressed="${index === 0}">${group.label}</button>`).join('') +
      `</div></div>` +
      `<div class="guide-directory-summary"><span id="guideDirectoryCount" aria-live="polite"></span><button id="guideDirectoryReset" type="button" hidden>Сбросить поиск</button></div>` +
      `<div id="guideDirectoryGrid" class="gf-grid"></div>` +
      `<div id="guideDirectoryEmpty" class="guide-directory-empty" hidden><b>Гайд не найден</b><span>Попробуйте другое слово или откройте соседнюю тему.</span></div>` +
      `<button id="guideDirectoryMore" class="guide-directory-more" type="button" hidden></button>` +
      `<div class="guide-directory-secondary"><a href="#learn">Практика: задания и прогресс →</a><span>Специализированные разделы</span><a href="registry.html">Реестр решений</a><a href="animations.html">Лаборатория анимаций</a></div>`;

    const search = $('#guideDirectorySearch');
    const grid = $('#guideDirectoryGrid');
    const count = $('#guideDirectoryCount');
    const empty = $('#guideDirectoryEmpty');
    const more = $('#guideDirectoryMore');
    const reset = $('#guideDirectoryReset');
    let activeGroup = 'featured';
    let query = '';
    let limit = 9;

    const card = (g) => {
        const course = g.modules > 0;
        const meta = course
          ? `<div class="cc-meta"><span><b>${g.modules}</b> ${pl(g.modules, 'модуль', 'модуля', 'модулей')}</span>` +
            (g.lessons ? `<span><b>${g.lessons}</b> ${pl(g.lessons, 'урок', 'урока', 'уроков')}</span>` : '') + `</div>`
          : '';
        return `<a class="course-card" href="#guide/${encodeURIComponent(g.name)}">` +
          `<span class="cc-kicker">${course ? 'Курс' : GUIDE_GROUPS[guideGroup(g)].label}</span>` +
          `<h3 class="cc-title">${esc(g.title)}</h3>` +
          (g.description ? `<p class="cc-blurb">${esc(g.description)}</p>` : '') +
          meta +
          `<span class="cc-cta">Читать гайд <i aria-hidden="true">→</i></span>` +
        `</a>`;
    };

    const update = () => {
      const needle = query.trim().toLocaleLowerCase('ru');
      let filtered = needle
        ? guides.filter((guide) => `${guide.title} ${guide.description || ''} ${guide.name} ${GUIDE_GROUPS[guideGroup(guide)].label}`.toLocaleLowerCase('ru').includes(needle))
        : activeGroup === 'featured'
          ? guides.slice(0, 12)
          : guides.filter((guide) => guideGroup(guide) === activeGroup);
      const shown = filtered.slice(0, limit);
      grid.innerHTML = shown.map(card).join('');
      count.textContent = needle
        ? `Найдено: ${filtered.length}`
        : `${GUIDE_GROUPS[activeGroup].label}: ${filtered.length}`;
      empty.hidden = filtered.length > 0;
      more.hidden = shown.length >= filtered.length;
      more.textContent = more.hidden ? '' : `Показать ещё ${Math.min(9, filtered.length - shown.length)}`;
      reset.hidden = !needle;
    };

    $('#guideDirectoryFilters').addEventListener('click', (event) => {
      const button = event.target.closest('[data-guide-group]');
      if (!button || !GUIDE_GROUPS[button.dataset.guideGroup]) return;
      activeGroup = button.dataset.guideGroup;
      query = '';
      search.value = '';
      limit = 9;
      document.querySelectorAll('[data-guide-group]').forEach((item) => {
        item.setAttribute('aria-pressed', String(item === button));
      });
      update();
    });
    search.addEventListener('input', () => {
      query = search.value.slice(0, 120);
      limit = 9;
      update();
    });
    reset.addEventListener('click', () => {
      query = '';
      search.value = '';
      search.focus();
      update();
    });
    more.addEventListener('click', () => {
      limit += 9;
      update();
    });
    update();
    if (activeTopic) band.hidden = activeTopic !== 'courses';
    guideCount = guides.length;
    renderGuideLinks(guideCount);
  }

  // The catalogue can finish (or retry) after the guide directory is ready.
  function renderGuideLinks(count) {
    const nav = $('#nav');
    if (nav && !$('#navGuides')) {
      const a = el('a'); a.id = 'navGuides'; a.href = '#guidesFeat';
      a.className = 'nav-pinned';
      a.dataset.navText = `курсы и гайды ${count}`;
      a.innerHTML = `<span class="ico" aria-hidden="true">G</span><span class="label">Курсы и гайды</span><span class="cnt">${count}</span>`;
      nav.insertBefore(a, nav.firstChild);
      updateNavVisibility();
    }
    const catgrid = $('#catgrid');
    if (catgrid && !$('#tileGuides')) {
      const tile = el('a', 'cat-tile'); tile.id = 'tileGuides'; tile.href = '#guidesFeat';
      tile.innerHTML = `<span class="ct-ico" aria-hidden="true">G</span><span class="ct-label">Курсы и гайды</span><span class="ct-cnt">${count}</span>`;
      catgrid.insertBefore(tile, catgrid.firstChild);
    }
  }

  // ---- guide viewer (markdown → premium doc) ----
  function splitRow(l) { return l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()); }
  function inlineG(s) {
    s = esc(s || '');
    s = s.replace(/!\[[^\]]*\]\([^)]+\)/g, '');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
      if (PRACTICE_LINKS.has(u)) return '<a href="' + escAttr(u) + '">' + t + '</a>';
      if (COURSE_FILES.has(u)) return '<a download href="' + escAttr(u) + '">' + t + '</a>';
      if (u.startsWith('https://library.eclipse-forge.ru/')) {
        const path = u.slice('https://library.eclipse-forge.ru'.length);
        if (LOCAL_MOVIE.has(path)) return `<a href="${escAttr(path)}" target="_blank" rel="noopener">${t}</a>`;
      }
      if (LOCAL_KOBOYO_RESOURCES.has(u)) return `<a href="${escAttr(u)}">${t}</a>`;
      if (/README\.md/.test(u)) { const a = (u.match(/#(.+)$/) || [])[1]; return `<a href="#${escAttr(a || 'top')}">${t}</a>`; }
      const g = u.match(/(?:^|\/)([\w-]+)\.md(?:#[\w-]+)?$/);
      if (g && !/^https?:/.test(u)) return `<a href="#guide/${g[1]}">${t}</a>`;
      return `<a href="${escAttr((/^https?:/.test(u) ? u : absUrl(u)).replace(/&amp;/g, '&'))}" target="_blank" rel="noopener">${t}</a>`;
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    return s;
  }
  function mdToHtml(md) {
    const L = md.replace(/\r/g, '').split('\n'); let out = ''; let i = 0;
    const stop = (l) => /^(#{1,6}\s|```|>|\||\s*[-*]\s|\s*\d+\.\s|---+\s*$|\s*$)/.test(l);
    while (i < L.length) {
      const l = L[i];
      if (/^```/.test(l)) { i++; let c = ''; while (i < L.length && !/^```/.test(L[i])) { c += L[i] + '\n'; i++; } i++; out += `<pre><code>${esc(c.replace(/\n$/, ''))}</code></pre>`; continue; }
      const h = l.match(/^(#{1,6})\s+(.*)$/); if (h) { const n = h[1].length; out += `<h${n}>${inlineG(h[2])}</h${n}>`; i++; continue; }
      if (/^---+\s*$/.test(l)) { out += '<hr>'; i++; continue; }
      if (/^>\s?/.test(l)) { let q = ''; while (i < L.length && /^>\s?/.test(L[i])) { q += L[i].replace(/^>\s?/, '') + '\n'; i++; } out += `<blockquote>${mdToHtml(q)}</blockquote>`; continue; }
      if (/^\|/.test(l) && L[i + 1] && /^\|?[\s:|-]+\|?$/.test(L[i + 1]) && L[i + 1].includes('-')) {
        const hd = splitRow(l); i += 2; const rows = [];
        while (i < L.length && /^\|/.test(L[i])) { rows.push(splitRow(L[i])); i++; }
        out += `<div class="t-wrap"><table><thead><tr>${hd.map((c) => `<th>${inlineG(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inlineG(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; continue;
      }
      if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
        const ol = /^\s*\d+\./.test(l); let items = '';
        while (i < L.length && /^\s*([-*]|\d+\.)\s+/.test(L[i])) {
          let it = L[i].replace(/^\s*([-*]|\d+\.)\s+/, '');
          const tk = it.match(/^\[([ xX])\]\s+(.*)$/);
          items += tk ? `<li class="task"><span class="cb${tk[1].trim() ? ' on' : ''}"></span>${inlineG(tk[2])}</li>` : `<li>${inlineG(it)}</li>`;
          i++;
        }
        out += `<${ol ? 'ol' : 'ul'}>${items}</${ol ? 'ol' : 'ul'}>`; continue;
      }
      if (/^\s*$/.test(l)) { i++; continue; }
      let p = ''; while (i < L.length && !stop(L[i])) { p += L[i] + ' '; i++; }
      if (p.trim()) out += `<p>${inlineG(p.trim())}</p>`;
    }
    return out;
  }
  // clickable table of contents (modules) for the guide viewer
  let guideTocObs = null;
  function revealActiveGuideLink(link) {
    if (window.matchMedia('(min-width: 1080px)').matches) {
      // Move only the sidebar. scrollIntoView also moves the guide and can
      // cancel the reader's smooth navigation when scrollspy changes active.
      const toc = $('#guideToc');
      if (!toc) return;
      const bounds = toc.getBoundingClientRect();
      const item = link.getBoundingClientRect();
      if (item.top < bounds.top) toc.scrollTop -= bounds.top - item.top;
      else if (item.bottom > bounds.bottom) toc.scrollTop += item.bottom - bounds.bottom;
    }
  }

  function buildGuideToc(body) {
    const toc = $('#guideToc'); if (!toc) return;
    if (guideTocObs) { guideTocObs.disconnect(); guideTocObs = null; }
    const heads = [...body.querySelectorAll('h2, h3')];
    const h2s = heads.filter((h) => h.tagName === 'H2');
    if (h2s.length < 3) { toc.hidden = true; toc.innerHTML = ''; return; }
    const used = new Set();
    heads.forEach((h) => {
      if (h.id) { used.add(h.id); return; }
      let base = slug(h.textContent) || 'sec', id = base, n = 2;
      while (used.has(id)) id = `${base}-${n++}`;
      used.add(id); h.id = id;
    });
    toc.hidden = false;
    const tocOpen = window.matchMedia('(min-width: 1080px)').matches ? ' open' : '';
    toc.innerHTML = `<details class="gt-details"${tocOpen}><summary class="gt-head">Содержание</summary><div class="gt-list">` +
      h2s.map((h) => `<button type="button" class="gt-link" data-target="${h.id}">${esc(h.textContent.trim())}</button>`).join('') +
      `</div></details>`;
    const map = new Map(h2s.map((h) => [h.id, toc.querySelector(`.gt-link[data-target="${h.id}"]`)]));
    const view = $('#guideView');
    let frame = 0, active = null;
    const update = () => {
      frame = 0;
      const readingLine = view.getBoundingClientRect().top + 110;
      // Recompute from current geometry: observer entries may arrive out of order,
      // and a jump to the introduction must clear the previous late section.
      let current = null;
      for (const heading of h2s) {
        if (heading.getBoundingClientRect().top <= readingLine) current = map.get(heading.id);
        else break;
      }
      if (current === active) return;
      if (active) { active.classList.remove('active'); active.removeAttribute('aria-current'); }
      active = current;
      if (active) {
        active.classList.add('active'); active.setAttribute('aria-current', 'location');
        revealActiveGuideLink(active);
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    view.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    guideTocObs = { disconnect() {
      view.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    } };
    schedule();
  }

  function itemList(items) {
    return `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`;
  }

  function formatVerifiedAt(value) {
    if (!value) return 'Дата подробной проверки не указана';
    const [year, month, day] = value.split('-');
    return `Проверено ${day}.${month}.${year}`;
  }

  function formatAddedAt(value) {
    if (!value) return 'Дата не восстановлена';
    const [year, month, day] = value.split('-');
    return `${day}.${month}.${year}`;
  }

  function formatAutomaticCheck(value) {
    if (!value || Number.isNaN(Date.parse(value))) return 'дата неизвестна';
    return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(value));
  }

  function renderHealthSummary() {
    const node = $('#healthSummary');
    if (!node) return;
    if (!linkHealthSnapshot) {
      node.className = 'health-summary health-summary-unknown';
      node.innerHTML = '<span class="health-summary-dot" aria-hidden="true"></span><span><b>Автопроверка ссылок временно недоступна.</b> Каталог работает, но доступность источников нужно проверять вручную.</span>';
      return;
    }
    const totals = linkHealthSnapshot.totals || {};
    const attention = (totals.broken || 0) + (totals.blocked || 0) + (totals.unavailable || 0) + (totals.unknown || 0);
    node.className = `health-summary${attention ? ' health-summary-attention' : ''}`;
    node.innerHTML = `<span class="health-summary-dot" aria-hidden="true"></span><span><b>Ссылки проверены ${esc(formatAutomaticCheck(linkHealthSnapshot.checkedAt))}.</b> Работают ${totals.ok || 0}, ещё ${attention + (totals.restricted || 0)} помечены в карточках.</span>`;
  }

  function relatedCardsFor(entry, limit = 3) {
    const verified = cards.filter((candidate) =>
      candidate !== entry
      && candidate.resource.detail
      && candidate.resource.agentEligibility?.eligible === true
      && candidate.resource.type !== 'grey'
      && candidate.resource.decision !== 'no'
      && !['archived', 'disabled'].includes(candidate.repositoryState),
    );
    const sameMcpTopic = /\bmcp\b/i.test(entry.resource.title)
      ? verified.filter((candidate) => /\bmcp\b/i.test(candidate.resource.title))
      : [];
    const sameType = verified.filter((candidate) => candidate.type === entry.type);
    const candidates = sameMcpTopic.length >= limit
      ? sameMcpTopic
      : sameType.length >= limit
        ? sameType
        : verified;
    return candidates
      .map((candidate) => {
        const sharedProjects = candidate.projects.filter((project) => entry.projects.includes(project));
        const sharedPlatforms = candidate.platforms.filter((platform) => entry.platforms.includes(platform));
        let score = sharedProjects.length * 4 + sharedPlatforms.length;
        if (candidate.type === entry.type) score += 6;
        if (candidate.cat === entry.cat) score += 5;
        if (candidate.licenseGroup === entry.licenseGroup) score += 1;
        if (candidate.resource.decision === 'now') score += 1;
        const reason = sharedProjects.length
          ? `Подходит для ${sharedProjects.slice(0, 2).join(' и ')}`
          : candidate.type === entry.type
            ? `Похожий тип: ${TYPES[candidate.type] || candidate.type}`
            : candidate.cat === entry.cat
              ? 'Из того же тематического раздела'
              : `Общая платформа: ${sharedPlatforms[0] || candidate.platforms[0]}`;
        return { candidate, score, reason };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.candidate.order - b.candidate.order)
      .slice(0, limit);
  }

  function renderRelatedItems(entry) {
    const section = $('#relatedSection');
    const grid = $('#relatedGrid');
    if (!section || !grid) return;
    const related = relatedCardsFor(entry);
    section.hidden = related.length === 0;
    grid.innerHTML = '';
    related.forEach(({ candidate, reason }) => {
      const r = candidate.resource;
      const card = el('article', 'related-card');
      card.innerHTML = `<span>${esc(reason)}</span><h3><a href="#item/${encodeURIComponent(r.id)}">${esc(r.title)} →</a></h3><p>${esc(r.simpleDescription)}</p><div class="related-meta"><b>${esc(TRUST[r.trust] || TRUST.unknown)}</b><small>${esc(DECISIONS[r.decision] || DECISIONS.reference)}</small></div><div class="related-actions"></div>`;
      card.querySelector('.related-actions').appendChild(compareButton(r, true));
      grid.appendChild(card);
    });
  }

  let itemReturnFocus = null;
  async function openItem(id) {
    const entry = cards.find((card) => card.resource.id === id);
    const requestToken = ++itemRequestToken;
    closeGuide();
    closeCompare();
    if (!cards.length) { closeItem(); return; }
    if (!itemReturnFocus) itemReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const view = $('#itemView');
    const body = $('#itemBody');
    const sourceTop = $('#itemSourceTop');
    $('#feedbackToast').hidden = true;
    sourceTop.hidden = true;
    sourceTop.removeAttribute('href');
    view.hidden = false;
    view.scrollTop = 0;
    document.body.classList.add('noscroll');
    requestAnimationFrame(() => $('#itemBack').focus());

    if (!entry) {
      body.removeAttribute('aria-busy');
      body.innerHTML = '<div class="status err item-detail-status" role="alert"><b id="itemTitle">Карточка не найдена</b><span>Проверьте ссылку или вернитесь к поиску в каталоге.</span></div>';
      return;
    }
    body.setAttribute('aria-busy', 'true');
    body.innerHTML = '<div class="status item-detail-status" role="status"><b>Загружаю полный анализ…</b><span>Подтягиваю доказательства, ограничения и безопасный следующий шаг.</span></div>';

    try {
      const detail = await loadFullDetail(id);
      if (requestToken !== itemRequestToken) return;
      hydrateFullResource(entry.resource, detail);
    } catch (error) {
      if (requestToken !== itemRequestToken) return;
      console.error('Full catalog detail is unavailable.', error);
      body.removeAttribute('aria-busy');
      if (error?.message === 'CATALOG_VERSION_CHANGED') {
        body.innerHTML = '<div class="status item-detail-status" role="status"><b>Каталог обновился</b><span>Перезагрузите страницу, чтобы открыть актуальную версию карточки. Ссылка и поиск сохранятся.</span><button type="button" class="retry-detail">Обновить каталог</button></div>';
        body.querySelector('.retry-detail').addEventListener('click', () => location.reload());
        return;
      }
      body.innerHTML = '<div class="status err item-detail-status" role="alert"><b>Полный анализ не загрузился.</b><span>Краткая карточка остаётся доступна. Проверьте соединение и повторите попытку.</span><button type="button" class="retry-detail">Повторить</button></div>';
      body.querySelector('.retry-detail').addEventListener('click', () => openItem(id));
      return;
    }

    body.removeAttribute('aria-busy');
    const r = entry.resource;
    recordRecent(r);
    const sourceBlocked = r.linkHealth.status === 'blocked';
    sourceTop.hidden = sourceBlocked;
    if (sourceBlocked) sourceTop.removeAttribute('href'); else sourceTop.href = r.url;
    sourceTop.textContent = ['broken','unavailable','unknown','restricted'].includes(r.linkHealth.status)
      ? 'Проверить ссылку ↗' : 'Открыть источник ↗';
    const trustClass = `trust-${r.trust}`;
    const repositoryNotice = r.repositoryState === 'archived'
      ? '<div class="repository-notice"><b>Репозиторий архивирован.</b> Код остаётся доступен, но обычная разработка остановлена. Используйте материал как reference или выберите поддерживаемую альтернативу.</div>'
      : r.repositoryState === 'disabled'
        ? '<div class="repository-notice"><b>Репозиторий отключён GitHub.</b> Не устанавливайте и не внедряйте его без отдельной проверки причины и безопасной альтернативы.</div>'
        : '';
    const mcpAuditNotice = r.mcpAudit
      ? `<div class="repository-notice"><b>${esc(MCP_AUDIT[r.mcpAudit.status] || MCP_AUDIT['runtime-pending'])}.</b> ${esc(r.mcpAudit.summary)}</div>`
      : '';
    const licenseStatus = r.licenseInfo?.status === 'source-declared'
      ? 'Заявлена в официальных metadata источника'
      : r.licenseInfo?.status === 'editor-reviewed'
        ? 'Проверена редактором'
        : 'Требует отдельной проверки';
    const evidenceHtml = evidenceLinks(r).map((evidence) =>
      `<li><a href="${escAttr(evidence.url)}" target="_blank" rel="noopener">${esc(evidence.label || 'Источник')}</a><span>${esc(evidence.kind === 'license' ? 'Лицензия' : evidence.kind === 'terms' ? 'Условия' : 'Источник')}</span></li>`,
    ).join('');
    body.innerHTML =
      `<div class="item-kicker"><span class="type-chip t-${r.type}">${esc(TYPES[r.type] || r.type)}</span>` +
        `<span class="trust-chip ${trustClass}">${esc(TRUST[r.trust] || TRUST.unknown)}</span>` +
        `<span class="link-health health-${r.linkHealth.status}">${esc(LINK_HEALTH[r.linkHealth.status] || LINK_HEALTH.unchecked)}</span>` +
        `<span class="verify-date">${esc(formatVerifiedAt(r.verifiedAt))}</span></div>` +
      `<h1 id="itemTitle">${esc(r.title)}</h1>` +
      `<p class="item-lead">${esc(r.simpleDescription)}</p>` +
      `<dl class="item-brief">
        <div><dt>Пример</dt><dd>${esc(r.useCases?.[0] || 'Пример пока не добавлен')}</dd></div>
        <div><dt>Где работает</dt><dd>${esc(r.platforms.join(', ') || 'Нет данных')}</dd></div>
        <div><dt>Условия</dt><dd>${esc(r.pricing || 'Стоимость не подтверждена')}</dd></div>
        <div><dt>Ограничение</dt><dd>${esc(r.risks?.[0] || 'Уточните у источника')}</dd></div>
      </dl>` +
      `<p class="item-check-state">${r.reviewStatus === 'verified' ? 'Проверено редакцией' : 'Нужна сверка'} · Версия каталога ${esc(catalogSourceHash.slice(0,12))}</p>` +
      `${['broken','restricted','unavailable','unknown','blocked'].includes(r.linkHealth.status) ?
        '<p class="item-alternative">По последней проверке доступ ограничен. ' +
          '<a href="#itemOptions">Посмотреть доступные варианты</a></p>' : ''}` +
      repositoryNotice +
      mcpAuditNotice +
      `<div id="itemActionSlot" class="item-action-slot"></div>` +
      `<details class="item-extra"><summary>Платформы, лицензия и даты проверок</summary><div class="fact-grid">` +
        `<div><span>Где работает</span><b>${esc(r.platforms.join(', '))}</b></div>` +
        `<div><span>Где запускается</span><b>${esc(RUNTIME[r.runtime] || RUNTIME.unknown)}</b></div>` +
        `<div><span>Стоимость</span><b>${esc(r.pricing)}</b></div>` +
        `<div><span>Нужна ли регистрация</span><b>${esc(SIGNUP[r.signup] || SIGNUP.unknown)}</b></div>` +
        `<div><span>Лицензия</span><b>${esc(r.licenseInfo?.label || r.license)}</b><small>${esc(licenseStatus)}</small></div>` +
        `<div><span>Добавлено в библиотеку</span><b>${esc(formatAddedAt(r.addedAt))}</b></div>` +
        `<div><span>Актуальность</span><b>${esc(FRESHNESS[r.freshness] || FRESHNESS.unknown)}</b></div>` +
        `${r.repositoryState ? `<div><span>Состояние GitHub</span><b>${esc(REPOSITORY_STATE[r.repositoryState] || REPOSITORY_STATE.unknown)}</b><small>Автопроверка ${esc(formatAutomaticCheck(githubMetadataSnapshot?.checkedAt))}.</small></div>` : ''}` +
        `<div><span>Доступность ссылки</span><b>${esc(LINK_HEALTH[r.linkHealth.status] || LINK_HEALTH.unchecked)}</b><small>Автопроверка ${esc(formatAutomaticCheck(linkHealthSnapshot?.checkedAt))}; это не гарантия безопасности.</small></div>` +
      `</div></details>` +
      `<details class="item-extra"><summary>Другие примеры и первые шаги</summary>` +
      `<section class="item-section"><h2>Когда пригодится</h2>${itemList(r.useCases)}</section>` +
      `<section class="item-section"><h2>Как начать</h2><ol>${r.quickStart.map((step) => `<li>${esc(step)}</li>`).join('')}</ol></section></details>` +
      `<section class="item-section item-risk-section"><h2>Что важно знать до запуска</h2>` +
        `<div class="risk-summary risk-${r.riskLevel}"><b>${esc(RISK[r.riskLevel] || RISK.medium)}</b><span>${esc(r.trustReason)}</span></div>` +
        `${itemList(r.risks)}</section>` +
      `<section class="item-section evidence-section"><h2>На чём основана карточка</h2><ul class="evidence-list">${evidenceHtml || '<li>Доступных подтверждений пока нет.</li>'}</ul><p class="item-muted">Ссылка подтверждает источник или заявленные условия, но не заменяет security, privacy и legal review перед внедрением.</p></section>` +
      `<section id="relatedSection" class="item-section related-section" hidden><div class="related-head"><div><span>Следующий шаг</span><h2>Похожие проверенные материалы</h2></div><p>Подобраны по общей задаче и условиям использования.</p></div><div id="relatedGrid" class="related-grid"></div></section>` +
      `<details class="original-note"><summary>Показать исходное техническое описание</summary><p>${esc(plain(r.rawText))}</p></details>` +
      `<div class="catalog-safety-note"><b>Каталог ничего не устанавливает.</b><span>Он открывает официальный источник. Установку, permissions и команды проверяйте отдельно в sandbox.</span></div>` +
      `<div class="item-cta">${sourceBlocked ? '<strong class="blocked-source">Источник скрыт: автоматическая проверка обнаружила небезопасное назначение.</strong>' : `<a href="${escAttr(r.url)}" target="_blank" rel="noopener">Открыть официальный источник ↗</a>`}` +
        `<span>${r.detail ? 'Карточка проверена и дополнена редактором Eclipse Library.' : 'Это базовая карточка. Перед внедрением нужна дополнительная проверка.'}</span></div>`;
    const actionSlot = $('#itemActionSlot');
    if (r.guide) {
      const guideLink = el('a', 'item-guide-button', 'Открыть полный гайд →');
      guideLink.href = `#guide/${encodeURIComponent(r.guide)}`;
      actionSlot.appendChild(guideLink);
    }
    actionSlot.appendChild(reviewButton(r, true));
    actionSlot.appendChild(favoriteButton(r, true));
    actionSlot.appendChild(compareButton(r, true));
    actionSlot.appendChild(workflowControl(r, true));
    const workflowKey = canonicalUrl(r.url);
    const workflowRecord = workflowRuntime.get(workflowState, workflowKey);
    const workflowNote = el('section', 'workflow-note');
    workflowNote.dataset.workflowNoteKey = workflowKey;
    workflowNote.dataset.workflowNoteTitle = r.title;
    workflowNote.innerHTML = `<label for="workflowNoteInput">Личная заметка<span>Хранится только в этом браузере и не изменяет каталог.</span></label><textarea id="workflowNoteInput" maxlength="${workflowRuntime.MAX_NOTE_LENGTH}" placeholder="Что проверить, куда применить, какой получен результат"></textarea><footer><span data-workflow-note-count>0 / ${workflowRuntime.MAX_NOTE_LENGTH}</span><button type="button" data-workflow-note-save>Сохранить заметку</button></footer>`;
    const noteInput = workflowNote.querySelector('textarea');
    noteInput.value = workflowRecord.note;
    workflowNote.querySelector('[data-workflow-note-count]').textContent = `${noteInput.value.length} / ${workflowRuntime.MAX_NOTE_LENGTH}`;
    $('#itemBody').querySelector('.catalog-safety-note')?.before(workflowNote);
    renderRelatedItems(entry);
    const alternative = body.querySelector('.item-alternative a');
    if (alternative) {
      const related = $('#relatedSection');
      if (r.guide) {
        alternative.textContent = 'Прочитать гайд в Библиотеке';
        alternative.href = '#guide/' + encodeURIComponent(r.guide);
      } else if (related && !related.hidden && related.querySelector('a')) {
        const first = related.querySelector('a');
        alternative.href = first.getAttribute('href');
        alternative.textContent = 'Похожие материалы';
        alternative.addEventListener('click', event => {
          event.preventDefault();
          related.scrollIntoView({block:'start'}); first.focus({preventScroll:true});
        });
      } else {
        alternative.textContent = 'Выбрать другой материал';
        alternative.href = '#filters';
      }
    }
    updateFavoritesUI();
    updateWorkflowUI();
    updateCompareUI();
    view.scrollTop = 0;
  }

  function closeItem() {
    itemRequestToken += 1;
    const view = $('#itemView');
    if (view.hidden) return;
    view.hidden = true;
    $('#itemBody').removeAttribute('aria-busy');
    document.body.classList.remove('noscroll');
    if (itemReturnFocus && document.contains(itemReturnFocus)) itemReturnFocus.focus();
    itemReturnFocus = null;
  }

  async function openGuide(name) {
    const v = $('#guideView'), b = $('#guideBody'), t = $('#guideTitle'), toc = $('#guideToc');
    stopGuideMovie(b);
    const token = ++guideRequestToken;
    closeItem(); closeCompare();
    v.hidden = false; document.body.classList.add('noscroll'); v.scrollTop = 0;
    if (guideTocObs) { guideTocObs.disconnect(); guideTocObs = null; }
    if (toc) { toc.hidden = true; toc.innerHTML = ''; }
    if (!/^[a-z0-9_-]{1,200}$/i.test(name)) {
      t.textContent = 'Гайд';
      $('#guideGh').removeAttribute('href');
      b.innerHTML = '<div class="status err" role="alert">Некорректная ссылка на гайд.</div>';
      return;
    }
    $('#guideGh').href = `${REPO_URL}/blob/master/guides/${name}.md`;
    t.textContent = 'Загрузка…';
    b.innerHTML = '<div class="status" role="status">Загружаю гайд…</div>';
    let md;
    try {
      md = await readLibraryFile(`guides/${name}.md`, 'text', 8000);
    } catch (localError) {
      if (token !== guideRequestToken) return;
      try {
        md = await readLibraryFile(`https://raw.githubusercontent.com/${REPO}/master/guides/${name}.md`, 'text', 8000);
      } catch (remoteError) {
        if (token !== guideRequestToken) return;
        const missing = localError.message === 'HTTP 404' && remoteError.message === 'HTTP 404';
        t.textContent = 'Гайд';
        b.innerHTML = '<div class="status err item-detail-status" role="alert"><b>' +
          (missing ? 'Гайд не найден.' : 'Гайд не загрузился.') +
          '</b><button type="button" class="retry-detail">Повторить</button></div>';
        b.querySelector('.retry-detail').addEventListener('click', () => openGuide(name));
        practiceLink(name,b);
        if (!studyGuides.has(name)) b.append(el('a','guide-alternative','Открыть доступные примеры'));
        const alternative = b.querySelector('.guide-alternative');
        if (alternative) alternative.href = 'exhibits.html';
        return;
      }
    }
    if (token !== guideRequestToken) return;
    const m = md.match(/^#\s+(.+)$/m);
    t.textContent = m ? m[1].replace(/[#*\x60]/g, '').replace(/\p{Extended_Pictographic}/gu, '').trim() : name;
    b.innerHTML = mdToHtml(md); buildGuideToc(b); practiceLink(name,b);
    v.scrollTop = guideOffset?.hash === location.hash ? guideOffset.top : 0;
    $('#guideBack').focus({preventScroll:true});
  }
  function closeGuide() {
    stopGuideMovie($('#guideBody'));
    ++guideRequestToken;
    const v = $('#guideView');
    if (v.hidden) return;
    v.hidden = true;
    document.body.classList.remove('noscroll');
    if (guideTocObs) { guideTocObs.disconnect(); guideTocObs = null; }
  }
  function route() {
    const h = location.hash;
    function decodePart(start) {
      try { return decodeURIComponent(h.slice(start)); } catch { return ''; }
    }
    if (!window.EclipseLearningGameView.leave(h)) return;
    if (/^#learn\/courses(?:\/|$)/.test(h)) { closeGuide(); closeItem(); closeCompare(); window.EclipseLearningView.close(); window.EclipseLearningCourseView.open(h); return; }
    window.EclipseLearningCourseView.close();
    if (/^#learn\/games(?:\/|$)/.test(h)) { closeGuide(); closeItem(); closeCompare(); window.EclipseLearningView.close(); window.EclipseLearningGameView.open(h); return; }
    if (/^#learn(?:\/|$)/.test(h)) { closeGuide(); closeItem(); closeCompare(); window.EclipseLearningView.open(h); offerReturn();
      if (practiceCourses.some(c => c.id === h.split('/')[1])) {
        try { localStorage.setItem(stepKey,h.split('/')[1]); } catch { /* Optional convenience. */ }
      }
      return;
    }
    window.EclipseLearningView.close();
    if (/^#guide\//.test(h)) { openGuide(decodePart(7)); return; }
    if (/^#item\//.test(h)) { openItem(decodePart(6)); return; }
    if (h === '#projects') { closeGuide(); closeItem(); closeCompare(); clearTopicRoute(); setView('projects'); window.scrollTo({ top: 0 }); return; }
    clearTopicRoute();
    setView('catalog');
    closeGuide();
    closeItem();
    if (/^#browse\//.test(h)) { applyTopicRoute(decodePart(8)); return; }
    if ((!h || h === '#catalog' || h === returnPoint?.hash) && restoreResult()) return;
    if (h === '#catalog') { window.scrollTo({ top: 0 }); return; }
    if (h === '#guidesFeat') $('#guidesFeat').hidden = false;
    if (h.length > 1) { const t = document.getElementById(decodePart(1)); if (t) t.scrollIntoView(); }
  }

  // ---- boot ----
  async function loadGuides() {
    const band = $('#guidesFeat');
    const retry = band.contains(document.activeElement);
    band.innerHTML = '<div class="guides-loading" role="status">Загружаю гайды…</div>';
    try {
      const manifest = await readLibraryFile(GUIDES_URL);
      if (manifest?.schemaVersion !== 1 || !Array.isArray(manifest.guides)
          || manifest.totals?.guides !== manifest.guides.length) throw new Error('Invalid guides manifest');
      if (!manifest.guides.length) {
        band.innerHTML = '<div class="guides-loading" role="status">Гайды пока не добавлены.</div>';
        return;
      }
      guideChoices = manifest.guides.filter(g => /^[a-z0-9_-]{1,200}$/i.test(g.name) && typeof g.title === 'string');
      renderGuides(manifest.guides);
      if (query && filterStateReady) renderLearningMatches(searchRuntime.createQueryPlan(query), $('#learningMatches').dataset.constrained === 'true');
      if (retry && document.activeElement === document.body) band.querySelector('input')?.focus({ preventScroll: true });
    } catch {
      band.innerHTML = '<div class="guides-loading" role="alert">Список гайдов не загрузился. <button class="load-more" type="button" data-retry>Повторить загрузку гайдов</button></div>';
      band.querySelector('button').addEventListener('click', loadGuides, { once: true });
    }
  }

  // Projects never participate in catalog matching. Keep their latency off that path.
  async function loadProjects() {
    try {
      const data = await readLibraryFile(PROJECTS_URL, 'json', 6000);
      if (data.schemaVersion !== 1 || !Array.isArray(data.projects)) throw new Error('Некорректный каталог проектов');
      projects = data.projects;
    } catch (error) {
      console.warn('Eclipse Forge projects are unavailable.', error);
      projects = [];
    }
    const count = $('#nav a[href="#projects"] .cnt');
    if (count) count.textContent = String(projects.length);
    if (currentView === 'projects') renderProjects();
  }

  async function load() {
    const status = $('#status');
    const retry = status.contains(document.activeElement);
    status.hidden = false;
    status.className = 'status';
    status.setAttribute('role', 'status');
    status.textContent = 'Загружаю библиотеку…';
    try {
      // Wait for this attempt's metadata requests before offering another attempt.
      const [summary] = await Promise.allSettled([
        (async () => {
          const catalog = await readLibraryFile(SUMMARY_URL);
          if (catalog?.schemaVersion !== 1 || !Array.isArray(catalog.items) || !catalog.items.length
              || !/^[a-f0-9]{64}$/.test(catalog.sourceHash)
              || !catalog.items.every((item) => item?.id && item.url && item.title && item.access)
              || new Set(catalog.items.map((item) => item.id)).size !== catalog.items.length) {
            throw new Error('catalog-summary.json имеет неверный формат');
          }
          if (catalog.totals?.all !== catalog.items.length || catalog.totals?.verified + catalog.totals?.inferred !== catalog.totals?.all) throw new Error('catalog-summary.json содержит неверные счётчики');
          if (catalog.policy?.directInstallForbidden !== true) throw new Error('catalog-summary.json не содержит fail-closed install policy');
          if (catalog.details?.shards !== DETAIL_SHARD_COUNT || catalog.details?.baseUrl !== DETAIL_BASE_URL) throw new Error('catalog-summary.json содержит неверный detail shard contract');
          catalogSourceHash = catalog.sourceHash;
          catalogTotals = catalog.totals;
          structuredItems = catalog.items;
          detailsByUrl = new Map(catalog.items.map((detail) => [canonicalUrl(detail.url), detail]));
        })(),
        (async () => {
          try {
            const snapshot = await readLibraryFile(LINK_HEALTH_URL, 'json', 6000);
            const statuses = new Set(Object.keys(LINK_HEALTH).filter((status) => status !== 'unchecked'));
            const totalFields = ['checked', ...statuses];
            const validTotals = totalFields.every((field) => Number.isInteger(snapshot?.totals?.[field]) && snapshot.totals[field] >= 0);
            const validLinks = Array.isArray(snapshot?.links) && snapshot.links.every((item) => {
              try { return ['http:', 'https:'].includes(new URL(item.url).protocol) && statuses.has(item.status); }
              catch { return false; }
            });
            if (snapshot?.schemaVersion !== 1 || !Number.isFinite(Date.parse(snapshot?.checkedAt)) || !validTotals || !validLinks || snapshot.totals.checked !== snapshot.links.length) {
              throw new Error('Некорректный link-health snapshot');
            }
            linkHealthSnapshot = snapshot;
            linkHealthByUrl = new Map(snapshot.links.map((item) => [canonicalUrl(item.url), item]));
          } catch (error) {
            console.warn('Automatic link health is unavailable; showing an honest unknown state.', error);
          }
        })(),
        (async () => {
          try {
            const snapshot = await readLibraryFile(GITHUB_METADATA_URL, 'json', 6000);
            const states = new Set(Object.keys(REPOSITORY_STATE));
            const validRepositories = Array.isArray(snapshot?.repositories) && snapshot.repositories.every((repo) =>
              /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/.test(repo?.key || '') && states.has(repo?.state),
            );
            if (snapshot?.schemaVersion !== 1 || !Number.isFinite(Date.parse(snapshot?.checkedAt)) || !validRepositories || snapshot?.totals?.repositories !== snapshot.repositories.length) {
              throw new Error('Некорректный GitHub metadata snapshot');
            }
            githubMetadataSnapshot = snapshot;
            githubMetadataByRepo = new Map(snapshot.repositories.map((repo) => [repo.key, repo]));
          } catch (error) {
            console.warn('GitHub repository metadata is unavailable; archived state remains unknown.', error);
          }
        })(),
        (async () => {
          try {
            const snapshot = await readLibraryFile(MCP_AUDIT_URL, 'json', 6000);
            const statuses = new Set(Object.keys(MCP_AUDIT));
            const validServers = Array.isArray(snapshot?.servers) && snapshot.servers.every((server) => {
              try {
                return typeof server?.id === 'string' && ['http:', 'https:'].includes(new URL(server.url).protocol) && statuses.has(server.status) && typeof server.summary === 'string';
              } catch { return false; }
            });
            if (snapshot?.schemaVersion !== 1 || !Number.isFinite(Date.parse(snapshot?.updatedAt)) || !validServers) throw new Error('Некорректный MCP audit snapshot');
            mcpAuditSnapshot = snapshot;
            mcpAuditByUrl = new Map(snapshot.servers.map((server) => [canonicalUrl(server.url), server]));
          } catch (error) {
            console.warn('MCP audit status is unavailable; runtime safety remains unverified.', error);
          }
        })(),
      ]);
      if (summary.status === 'rejected') throw summary.reason;
      render(categoriesFromStructuredCatalog(structuredItems));
      // A direct link opens an overlay. Its Back button must reveal the actual results.
      if (/^#(?:guide|item)\//.test(location.hash)) setView('catalog');
      if (retry && document.activeElement === document.body) search.focus({ preventScroll: true });
      // Mount the first page in this task, with URL filters already restored.
      // Keep scroll and overlay transitions on the original frame boundary.
      if (!location.hash || location.hash === '#catalog') route();
      else requestAnimationFrame(() => {
        if (location.hash.startsWith('#guide/') && !$('#guideView').hidden) return;
        if (/^#learn(?:\/|$)/.test(location.hash) && document.body.classList.contains('learning-mode')) return;
        route();
      });
    }
    catch (e) {
      status.hidden = false;
      status.className = 'status err';
      status.setAttribute('role', 'alert');
      status.innerHTML = `<p>Каталог не загрузился. Проверьте соединение и повторите попытку.</p><button type="button" class="load-more" data-retry>Загрузить каталог ещё раз</button> <a href="${REPO_URL}" target="_blank" rel="noopener">Открыть данные на GitHub →</a>`;
      status.querySelector('button').addEventListener('click', load, { once: true });
      console.error(e);
    }
  }

  // ---- events ----
  const search = $('#search');
  narrowSearchQuery.addEventListener('change', syncSearchPlaceholder);
  syncSearchPlaceholder();
  const heroSearch = $('#heroSearch');
  const heroCommand = $('#heroCommand');
  const navSearch = $('#navSearch');
  if (heroSearch && heroCommand) window.LibraryFinder?.(heroCommand, heroSearch, searchRuntime, () => ({
    cards, guides:guideChoices, exhibits:window.ECLIPSE_EXHIBITS || [],
    available:currentView === 'catalog' && !document.body.classList.contains('learning-mode')
  }));
  let timer;
  function runSearch(value) {
    if (document.body.classList.contains('learning-mode')) {
      if (!window.EclipseLearningGameView.leave('#catalog')) return;
      window.EclipseLearningCourseView.close();
      window.EclipseLearningView.close();
      clearTopicRoute();
      setView('catalog');
      history.replaceState(null, '', '#catalog');
    }
    query = value.slice(0, 160);
    search.value = query;
    if (heroSearch) heroSearch.value = query;
    if (currentView === 'projects') renderProjects(); else applyFilters();
  }
  function queueSearch(value) {
    clearTimeout(timer);
    timer = setTimeout(() => runSearch(value), 110);
  }
  search.addEventListener('input', () => queueSearch(search.value));
  heroSearch?.addEventListener('input', () => { clearTimeout(timer); search.value = heroSearch.value; });
  search.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || currentView !== 'catalog') return;
    event.preventDefault();
    clearTimeout(timer); runSearch(search.value);
    $('#filters').scrollIntoView({block:'start'});
  });
  heroCommand?.addEventListener('submit', (event) => {
    event.preventDefault();
    clearTimeout(timer);
    runSearch(heroSearch.value);
    const resultsStart = $('#catalogStart');
    const target = resultsStart && !resultsStart.hidden ? resultsStart : $('#filters');
    target.setAttribute('tabindex','-1');
    target.focus({preventScroll:true});
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  document.querySelectorAll('[data-hero-task]').forEach((button) => button.addEventListener('click', () => {
    const task = button.dataset.heroTask;
    if (!TASK_ROUTES[task]) return;
    clearTopicRoute();
    activeTask = activeTask === task ? '' : task;
    updateTaskState();
    applyFilters();
    $('#filters').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }));
  if (navSearch) {
    let navTimer;
    navSearch.addEventListener('input', () => {
      clearTimeout(navTimer);
      navTimer = setTimeout(() => { navQuery = navSearch.value; updateNavVisibility(); }, 90);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && document.body.classList.contains('filter-sheet-open')) {
      const first = $('#filterSheetClose'), last = $('#filterSheetApply');
      if (!advancedFilters.contains(document.activeElement) ||
          document.activeElement === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
      return;
    }
    if (e.key === 'Escape' && document.body.classList.contains('filter-sheet-open')) {
      $('#advancedFilters').open = false;
      $('#advancedFilters summary').focus();
      return;
    }
    if (reviewController.isOpen()) return;
    if (e.key === 'Tab' && !$('#compareView').hidden) {
      const focusable = [...$('#compareView').querySelectorAll('a[href], button:not([disabled])')].filter((node) => !node.hidden);
      if (focusable.length) {
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    if (e.key === 'Tab' && !$('#itemView').hidden) {
      const focusable = [...$('#itemView').querySelectorAll('a[href], button:not([disabled]), summary')].filter((node) => !node.hidden);
      if (focusable.length) {
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    if (e.key === 'Tab' && $('#catalogInspector').classList.contains('is-open')) {
      const focusable = [...$('#catalogInspector').querySelectorAll('a[href], button:not([disabled])')];
      if (focusable.length) {
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    if (e.key === 'Escape' && $('#catalogInspector').classList.contains('is-open')) { closeInspectorSheet(); return; }
    if (e.key === 'Tab' && !$('#compareView').hidden) {
      const targets = [...$('#compareView').querySelectorAll('button:not(:disabled),a[href],[tabindex="0"]')].filter(n => n.getClientRects().length);
      if (e.shiftKey && document.activeElement === targets[0]) { e.preventDefault(); targets.at(-1)?.focus(); }
      else if (!e.shiftKey && document.activeElement === targets.at(-1)) { e.preventDefault(); targets[0]?.focus(); }
    }
    if (e.key === 'Escape' && !$('#compareView').hidden) { closeCompare(); return; }
    if (e.key === 'Escape' && !$('#itemView').hidden) { closeItem(); history.replaceState(null, '', location.pathname + location.search); return; }
    if (e.key === 'Escape' && !$('#guideView').hidden) { leaveGuide(); return; }
    if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName || ''))) {
      e.preventDefault();
      const searchTarget = document.body.classList.contains('hero-search-visible') && heroSearch ? heroSearch : search;
      searchTarget.focus(); searchTarget.select();
    }
    if (e.key === 'Escape' && (document.activeElement === search || document.activeElement === heroSearch)) {
      runSearch('');
      document.activeElement.blur();
    }
    if (e.key === 'Escape' && document.activeElement === navSearch) { navSearch.value = ''; navQuery = ''; updateNavVisibility(); navSearch.blur(); }
  });
  // Пока виден поиск первого экрана, верхний поиск в шапке спрятан (на десктопе), чтобы не было двух полей рядом.
  const heroCommandNode = $('#heroCommand');
  if (heroCommandNode && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      document.body.classList.toggle('hero-search-visible', entry.isIntersecting);
    }, { rootMargin: '-72px 0px 0px 0px' }).observe(heroCommandNode);
  }
  window.addEventListener('hashchange', route);
  $('#guideBack').addEventListener('click', leaveGuide);
  $('#itemBack').addEventListener('click', () => { closeItem(); history.replaceState(null, '', location.pathname + location.search); });
  $('#compareBack').addEventListener('click', closeCompare);
  $('#compareOpen').addEventListener('click', openCompare);
  $('#compareClear').addEventListener('click', clearCompare);
  $('#compareClearTop').addEventListener('click', clearCompare);
  $('#clearRecent').addEventListener('click', () => {
    recentKeys = [];
    renderPersonalPanel();
    try { localStorage.setItem(RECENT_KEY, '[]'); }
    catch { showFeedback('История скрыта до перезагрузки. Очистить её в браузере не удалось.'); return; }
    showFeedback('История просмотров очищена.');
  });
  $('#personalSaved').addEventListener('click', () => {
    if (!visibleFavoriteCount()) return;
    activeFavorites = true;
    updateFavoritesUI();
    applyFilters();
    $('#filters').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  $('#workflowSummary').addEventListener('click', (event) => {
    const button = event.target.closest('[data-workflow-filter]');
    if (!button) return;
    activeWorkflowStatus = activeWorkflowStatus === button.dataset.workflowFilter ? '' : button.dataset.workflowFilter;
    activeFavorites = false;
    updateFavoritesUI();
    updateWorkflowUI();
    applyFilters();
    $('#filters').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  $('#guideToc').addEventListener('click', (e) => {
    const b = e.target.closest('.gt-link'); if (!b) return;
    const target = document.getElementById(b.dataset.target);
    const tocDetails = b.closest('.gt-details');
    if (tocDetails && !window.matchMedia('(min-width: 1080px)').matches) tocDetails.open = false;
    if (target) target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  $('#emptyClear').addEventListener('click', () => clearLibraryFilters({ focus: true, preserveQuery: true }));
  function clearTextSearch() {
    clearTimeout(timer); runSearch('');
    (document.body.classList.contains('hero-search-visible') ? heroSearch : search).focus();
  }
  $('#emptyClearSearch').addEventListener('click', clearTextSearch);
  $('#queryClear').addEventListener('click', clearTextSearch);
  $('#shareFilters').addEventListener('click', async () => {
    try {
      const link = new URL(location.href);
      link.searchParams.delete('q');
      if (!activeTopic) link.hash = 'filters';
      await navigator.clipboard.writeText(link.href);
      showFeedback('Фильтры скопированы. Запрос и личные отметки не передаются.');
    } catch (error) {
      showFeedback('Не удалось скопировать автоматически. Скопируйте адрес из строки браузера.');
    }
  });
  const advancedFilters = $('#advancedFilters');
  const syncFilterSheetState = () => {
    const mobileOpen = advancedFilters.open && window.matchMedia('(max-width: 620px)').matches;
    const wasOpen = document.body.classList.contains('filter-sheet-open');
    document.body.classList.toggle('filter-sheet-open', mobileOpen);
    if (mobileOpen && !wasOpen) $('#filterSheetClose').focus({preventScroll:true});
  };
  advancedFilters.addEventListener('toggle', () => {
    syncFilterSheetState();
  });
  $('#filterSheetClose').addEventListener('click', () => { advancedFilters.open = false; advancedFilters.querySelector('summary').focus(); });
  $('#filterSheetApply').addEventListener('click', () => {
    advancedFilters.open = false;
    advancedFilters.querySelector('summary').focus({preventScroll:true});
    $('#filters').scrollIntoView({ block: 'start' });
  });
  window.addEventListener('resize', syncFilterSheetState, { passive: true });
  $('#loadMore').addEventListener('click', () => { visibleLimit += PAGE_SIZE; applyFilters(false); });
  window.addEventListener('resize', () => syncActiveNavRail($('#nav a.active')), { passive: true });
  document.addEventListener('change', (event) => {
    const select = event.target.closest('[data-workflow-key]');
    if (select) setWorkflowStatus(select.dataset.workflowKey, select.value, select.dataset.workflowTitle || 'Материал');
  });
  document.addEventListener('input', (event) => {
    const input = event.target.closest('.workflow-note textarea');
    if (!input) return;
    const count = input.closest('.workflow-note').querySelector('[data-workflow-note-count]');
    if (count) count.textContent = `${input.value.length} / ${workflowRuntime.MAX_NOTE_LENGTH}`;
  });
  document.addEventListener('click', (event) => {
    const noteSave = event.target.closest('[data-workflow-note-save]');
    if (noteSave) {
      const note = noteSave.closest('[data-workflow-note-key]');
      setWorkflowNote(note.dataset.workflowNoteKey, note.querySelector('textarea').value, note.dataset.workflowNoteTitle || 'Материал');
      return;
    }
    const inspectorClose = event.target.closest('[data-inspector-close]');
    if (inspectorClose) { closeInspectorSheet(); return; }
    const inspect = event.target.closest('[data-inspect-id]');
    if (inspect) {
      const card = cards.find((item) => item.resource.id === inspect.dataset.inspectId);
      if (card) {
        inspectorReturnFocus = inspect;
        setInspectorSelection(card, { openMobile: true });
      }
      return;
    }
    const review = event.target.closest('[data-review-id]');
    if (review) {
      const card = cards.find((item) => item.resource.id === review.dataset.reviewId);
      if (card) {
        const focusTarget = $('#catalogInspector').classList.contains('is-open') ? inspectorReturnFocus : review;
        closeInspectorSheet({ restoreFocus: false });
        reviewController.open(card.resource, focusTarget);
      }
      return;
    }
    const favorite = event.target.closest('[data-favorite-key]');
    if (favorite) { toggleFavorite(favorite.dataset.favoriteKey, favorite.dataset.favoriteTitle || 'Материал'); return; }
    const compare = event.target.closest('[data-compare-key]');
    if (compare) { toggleCompare(compare.dataset.compareKey, compare.dataset.compareTitle || 'Материал'); return; }
    const remove = event.target.closest('[data-compare-remove]');
    if (remove) {
      const card = cards.find((item) => item.favoriteKey === remove.dataset.compareRemove);
      if (card) toggleCompare(card.favoriteKey, card.resource.title);
    }
  });
  $('#projectReset').addEventListener('click', () => {
    projectStatus = '';
    query = '';
    search.value = '';
    if (heroSearch) heroSearch.value = '';
    renderProjects();
    search.focus();
  });
  $('#navClear').addEventListener('click', () => { if (!navSearch) return; navSearch.value = ''; navQuery = ''; updateNavVisibility(); navSearch.focus(); });
  $('#topicClear').addEventListener('click', () => { clearLibraryFilters({ focus: true }); history.replaceState(null, '', location.pathname + location.search); });

  const toTop = $('#toTop');
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  const topObserver = new IntersectionObserver(([entry]) => {
    toTop.hidden = entry.isIntersecting || currentView !== 'catalog';
  }, { rootMargin: '-600px 0px 0px 0px' });
  topObserver.observe($('#hero'));

  if (/^#learn(?:\/|$)/.test(location.hash) || location.hash.startsWith('#guide/')) route();
  load();
  loadProjects();
  loadGuides();
})();
