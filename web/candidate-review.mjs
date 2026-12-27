/* Local review only. Editorial imports never become Webclaw evidence. */
export const MAX_MARKDOWN_BYTES = 512 * 1024;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const REVIEW_GATES = Object.freeze([
  Object.freeze({ id: 'source', label: 'Источник подтверждён' }),
  Object.freeze({ id: 'license', label: 'Лицензия и условия сверены' }),
  Object.freeze({ id: 'risk', label: 'Риски описаны' }),
  Object.freeze({ id: 'relevance', label: 'Польза для Library ясна' }),
]);
const TOP_LEVEL = ['schemaVersion', 'candidateId', 'createdAtEpochMs', 'source', 'content', 'trust', 'review'];
const SOURCE_LEVEL = ['url', 'title', 'contentHashSha256', 'extractor', 'publicOnly'];
const CONTENT_LEVEL = ['markdown', 'byteLength', 'wordCount'];
const TRUST_LEVEL = ['content', 'instructions', 'license', 'sourcePolicy'];
const REVIEW_LEVEL = ['status', 'canonical', 'agentEligible'];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function exactKeys(value, expected, label, errors) {
  if (!isObject(value)) {
    errors.push(`${label} must be an object`);
    return;
  }
  Object.keys(value).forEach((key) => {
    if (!expected.includes(key)) errors.push(`${label} has unknown field: ${key}`);
  });
  expected.forEach((key) => {
    if (!(key in value)) errors.push(`${label} is missing field: ${key}`);
  });
}

function isBlockedHost(hostname) {
  const host = String(hostname || '').replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return true;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
    const parts = host.split('.').map(Number);
    const [a, b] = parts;
    return parts.some((part) => part > 255) || a === 0 || a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  if (host.includes(':')) return host === '::1' || host === '::' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:');
  return false;
}

function isPublicSource(rawUrl, errors) {
  if (typeof rawUrl !== 'string') { errors.push('source.url must be a URL string'); return null; }
  let parsed;
  try { parsed = new URL(rawUrl); } catch { errors.push('source.url must be a valid URL'); return null; }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.hash || isBlockedHost(parsed.hostname)) {
    errors.push('source.url must be a public http(s) URL without credentials');
  }
  return parsed;
}

function byteLength(value) {
  return new TextEncoder().encode(value).byteLength;
}

export async function sha256Hex(value) {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto API is unavailable.');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function validateCandidateForReview(candidate) {
  const errors = [];
  exactKeys(candidate, TOP_LEVEL, 'candidate', errors);
  const editorial = candidate?.schemaVersion === 'eclipse.editorial-candidate.v1';
  if (!editorial && candidate?.schemaVersion !== 'knowledge.candidate.v1') errors.push('Unsupported schemaVersion');
  if (!/^[a-f0-9]{64}$/.test(candidate?.candidateId || '')) errors.push('candidateId must be lowercase SHA-256 hex');
  if (!Number.isSafeInteger(candidate?.createdAtEpochMs) || candidate.createdAtEpochMs < 1
      || candidate.createdAtEpochMs > 8640000000000000) errors.push('createdAtEpochMs must be a valid timestamp');

  exactKeys(candidate?.source, SOURCE_LEVEL, 'source', errors);
  const sourceUrl = isPublicSource(candidate?.source?.url, errors);
  if (candidate?.source?.title !== null && typeof candidate?.source?.title !== 'string') errors.push('source.title must be string or null');
  if (!/^[a-f0-9]{64}$/.test(candidate?.source?.contentHashSha256 || '')) errors.push('source.contentHashSha256 must be lowercase SHA-256 hex');
  if (editorial) {
    const { extractor, title, url } = candidate.source ?? {};
    if (!['hermes', 'library-archive'].includes(extractor)) errors.push('Unknown editorial source');
    if (typeof title !== 'string' || !title.trim() || title.length > 300 || /[\r\n\0]/.test(title)) errors.push('Invalid editorial title');
    if (typeof url !== 'string' || sourceUrl?.protocol !== 'https:' || sourceUrl.search || sourceUrl.port
        || /[?#\s\\]/.test(url) || !sourceUrl.hostname.includes('.') || /^\d+\.\d+\.\d+\.\d+$/.test(sourceUrl.hostname)) {
      errors.push('Editorial source must use a public HTTPS domain without query parameters');
    }
    if (extractor === 'hermes' && !['openai.com', 'www.openai.com', 'huggingface.co', 'deepmind.google',
      'github.com', 'github.blog', 'blog.github.com'].includes(sourceUrl?.hostname)) errors.push('Unknown Hermes source');
  } else if (candidate?.source?.extractor !== 'eclipse-claw') errors.push('source.extractor must be eclipse-claw');
  if (candidate?.source?.publicOnly !== true) errors.push('source.publicOnly must be true');

  exactKeys(candidate?.content, CONTENT_LEVEL, 'content', errors);
  const markdown = candidate?.content?.markdown;
  const markdownBytes = typeof markdown === 'string' ? byteLength(markdown) : 0;
  if (typeof markdown !== 'string' || markdown.length === 0) errors.push('content.markdown must be non-empty');
  if (markdownBytes > MAX_MARKDOWN_BYTES) errors.push(`content.markdown exceeds ${MAX_MARKDOWN_BYTES} bytes`);
  if (candidate?.content?.byteLength !== markdownBytes) errors.push('content.byteLength must match UTF-8 markdown length');
  if (!Number.isInteger(candidate?.content?.wordCount) || candidate.content.wordCount < 0) errors.push('content.wordCount must be a non-negative integer');

  exactKeys(candidate?.trust, TRUST_LEVEL, 'trust', errors);
  if (candidate?.trust?.content !== 'untrusted') errors.push('trust.content must be untrusted');
  if (candidate?.trust?.instructions !== 'data_only') errors.push('trust.instructions must be data_only');
  if (candidate?.trust?.license !== 'unknown') errors.push('trust.license must be unknown until review');
  if (candidate?.trust?.sourcePolicy !== 'public_only') errors.push('trust.sourcePolicy must be public_only');

  exactKeys(candidate?.review, REVIEW_LEVEL, 'review', errors);
  if (candidate?.review?.status !== 'needs_review') errors.push('review.status must be needs_review');
  if (candidate?.review?.canonical !== false) errors.push('review.canonical must be false');
  if (candidate?.review?.agentEligible !== false) errors.push('review.agentEligible must be false');

  if (typeof markdown === 'string' && /^[a-f0-9]{64}$/.test(candidate?.source?.contentHashSha256 || '')) {
    const contentHash = await sha256Hex(markdown);
    if (candidate.source.contentHashSha256 !== contentHash) errors.push('source.contentHashSha256 does not match markdown');
    if (sourceUrl) {
      const { extractor, url, title } = candidate.source;
      const identity = editorial ? [extractor, url, title, contentHash].join('\n') : `${sourceUrl.toString()}\n${contentHash}`;
      if (candidate.candidateId !== await sha256Hex(identity)) errors.push('candidateId does not match source URL and content hash');
    }
  }
  return Object.freeze({ ok: errors.length === 0, errors: Object.freeze(errors) });
}

export function normalizeGates(gates) {
  return Object.freeze(Object.fromEntries(REVIEW_GATES.map(({ id }) => [id, gates?.[id] === true])));
}

export function canSaveDraft(validation, gates) {
  const normalized = normalizeGates(gates);
  return validation?.ok === true && REVIEW_GATES.every(({ id }) => normalized[id] === true);
}

export function createDecisionPacket(candidate, gates, decision, note = '', createdAt = new Date().toISOString()) {
  if (!candidate || !['draft', 'rejected'].includes(decision)) throw new Error('A candidate and a supported decision are required.');
  const normalizedGates = normalizeGates(gates);
  if (decision === 'draft' && !REVIEW_GATES.every(({ id }) => normalizedGates[id])) throw new Error('All evidence gates are required for draft.');
  const safeCreatedAt = Number.isFinite(Date.parse(createdAt)) ? new Date(createdAt).toISOString() : new Date().toISOString();
  return Object.freeze({
    schemaVersion: 'eclipse-library.candidate-review.v1',
    authority: 'local-review-only',
    catalogMutationAllowed: false,
    publishAllowed: false,
    agentEligible: false,
    createdAt: safeCreatedAt,
    decision,
    candidate: JSON.parse(JSON.stringify(candidate)),
    evidence: {
      gates: normalizedGates,
      allRequiredPassed: REVIEW_GATES.every(({ id }) => normalizedGates[id]),
      note: typeof note === 'string' ? note.slice(0, 1600) : '',
    },
    nextGate: 'Separate maintainer review, semantic summary, full diff and quality/security checks are required before catalog merge.',
  });
}

function text(value, limit = 280) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value != null) element.textContent = value;
  return element;
}

function renderMeta(root, candidate) {
  root.replaceChildren();
  const rows = [
    ['Источник', candidate.source?.url || '—', true],
    ['Название', candidate.source?.title || 'Без названия', false],
    ['Кандидат ID', candidate.candidateId || '—', false],
    ['Контент SHA-256', candidate.source?.contentHashSha256 || '—', false],
    ['Получен', Number.isInteger(candidate.createdAtEpochMs) ? new Date(candidate.createdAtEpochMs).toISOString() : '—', false],
    ['Происхождение', ({ hermes: 'Черновик Hermes', 'library-archive': 'Архив Library', 'eclipse-claw': 'Webclaw' })[candidate.source?.extractor] || '—', false],
  ];
  rows.forEach(([label, value, link]) => {
    const item = document.createElement('div');
    item.append(node('dt', '', label));
    const dd = node('dd', link ? '' : 'mono');
    if (link && /^https?:\/\//i.test(value)) {
      const anchor = document.createElement('a');
      anchor.href = value;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.textContent = value;
      dd.append(anchor);
    } else dd.textContent = value;
    item.append(dd);
    root.append(item);
  });
}

function downloadPacket(packet) {
  const id = text(packet.candidate?.candidateId, 64).slice(0, 12) || 'candidate';
  const blob = new Blob([`${JSON.stringify(packet, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `eclipse-library-candidate-${id}-${packet.decision}.json`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// The browser persists a digest and a receipt only. The imported text and notes
// belong to the downloaded file. Reopening that text cannot create a new draft.
function localReceipt(digest, packet = null) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('eclipse.review.receipts', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('drafts');
    req.onerror = req.onblocked = () => reject(new Error('storage'));
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction('drafts', packet ? 'readwrite' : 'readonly');
        const entries = tx.objectStore('drafts');
        const read = entries.get(digest);
        tx.oncomplete = () => resolve(read.result);
        tx.onabort = () => reject(new Error('storage'));
        read.onsuccess = () => {
          if (packet && !read.result) entries.add(packet, digest);
        };
        db.close();
      } catch (error) { db.close(); reject(error); }
    };
  });
}

function comparableURL(value) {
  try {
    const url = new URL(value);
    return url.hostname.toLowerCase().replace(/^www\./, '') + url.port + url.pathname.replace(/\/+$/, '') + url.search;
  } catch { return ''; }
}

if (typeof document !== 'undefined') {
  const fileInput = document.querySelector('#candidateFile');
  const importStatus = document.querySelector('#importStatus');
  const panel = document.querySelector('#candidatePanel');
  const badge = document.querySelector('#validationBadge');
  const errorsRoot = document.querySelector('#validationErrors');
  const metaRoot = document.querySelector('#candidateMeta');
  const contentRoot = document.querySelector('#candidateContent');
  const contentCount = document.querySelector('#contentCount');
  const note = document.querySelector('#decisionNote');
  const noteCount = document.querySelector('#noteCount');
  const decisionState = document.querySelector('#decisionState');
  const decisionHint = document.querySelector('#decisionHint');
  const decisionStatus = document.querySelector('#decisionStatus');
  const saveDraft = document.querySelector('#saveDraft');
  const rejectCandidate = document.querySelector('#rejectCandidate');
  const gateInputs = [...document.querySelectorAll('[data-gate]')];
  let candidate = null;
  let importSequence = 0;
  let validation = { ok: false, errors: ['Файл ещё не проверен.'] };

  const setStatus = (root, message, state = 'neutral') => {
    root.textContent = message;
    root.className = `status status-${state}`;
  };
  const currentGates = () => Object.fromEntries(gateInputs.map((input) => [input.dataset.gate, input.checked]));
  const catalogInput = document.querySelector('#localCatalog');
  const duplicateGate = document.querySelector('#duplicateGate');
  const matchHint = document.querySelector('#matchHint');
  const revise = document.querySelector('#reviseCandidate');
  let receipt, conflict, unavailable, checking, saving;
  let snapshot, lookup = 0;
  function compareCatalog() {
    conflict = null;
    if (!candidate) return;
    if (!snapshot) {
      setStatus(matchHint, 'Сверьте каталог вручную или выберите локальный catalog-index.json для проверки адреса и названия.');
      return;
    }
    const clean = s => s.trim().toLowerCase().replace(/\s+/g,' ');
    const url = comparableURL(candidate.source.url);
    conflict = snapshot.find(x => comparableURL(x.url) === url);
    const sameName = snapshot.find(x => clean(x.title) === clean(candidate.source.title || ''));
    if (conflict) setStatus(matchHint, 'Этот адрес уже есть в каталоге. Верните правку к карточке «' + conflict.title + '».', 'error');
    else if (sameName) setStatus(matchHint, 'Совпало название «' + sameName.title + '». Проверьте прежний адрес и содержание вручную.');
    else setStatus(matchHint, 'Совпадений по адресу и названию нет. Проверено записей ' + snapshot.length + '. Проверьте содержание вручную.');
  }
  catalogInput.addEventListener('change', async () => {
    const file = catalogInput.files?.[0];
    if (!file) return;
    const token = ++lookup;
    duplicateGate.checked = false;
    checking = true;
    updateActions();
    try {
      if (file.size > 12 * 1024 * 1024) throw Error();
      const data = JSON.parse(await file.text());
      if (token !== lookup) return;
      if (data?.schemaVersion !== 2 || !Array.isArray(data.items) || !data.items.length ||
          data.totals?.all !== data.items.length ||
          !data.items.every(r => typeof r?.title === 'string' && typeof r.url === 'string' && comparableURL(r.url))) throw Error();
      snapshot = data.items;
      compareCatalog();
    } catch {
      if (token !== lookup) return;
      setStatus(matchHint, 'Не удалось прочитать каталог. Выберите catalog-index.json ещё раз. Прежняя сверка не сброшена.', 'error');
    } finally {
      if (token === lookup) {
        catalogInput.value = '';
        checking = false;
        updateActions();
      }
    }
  });
  duplicateGate.addEventListener('change',updateActions);
  function updateActions() {
    const hasValidCandidate = validation.ok === true && candidate;
    const ready = canSaveDraft(validation, currentGates()) && duplicateGate.checked && !conflict && !unavailable;
    saveDraft.disabled = !ready || saving || checking || !!(receipt && receipt.id !== candidate?.candidateId);
    rejectCandidate.disabled = revise.disabled = !hasValidCandidate || saving || !note.value.trim();
    duplicateGate.disabled = !!conflict || checking;
    saveDraft.textContent = receipt ? 'Повторить скачивание' : 'Сохранить черновик';
    if (!hasValidCandidate) {
      decisionState.textContent = 'Сначала загрузите корректный файл';
      decisionHint.textContent = 'JSON должен пройти все структурные проверки.';
    } else if (unavailable || conflict || receipt) {
      decisionState.textContent = unavailable ? 'Проверка дублей недоступна' : conflict ? 'Адрес занят' : 'Этот текст уже был сохранён как черновик';
      decisionHint.textContent = unavailable ? 'Разрешите локальное хранилище и заново откройте файл.' : conflict || receipt.id !== candidate.candidateId ?
        'Передайте изменения в существующую запись.' : 'Для повторного скачивания подтвердите проверки и введите ту же заметку.';
    } else {
      const passed = REVIEW_GATES.filter(({ id }) => currentGates()[id]).length + Number(duplicateGate.checked);
      decisionState.textContent = ready ? 'Черновик готов к сохранению' : passed + ' из 5 проверок пройдено';
      decisionHint.textContent = ready ? 'Браузер предложит скачать файл с решением.' : 'Для отказа или возврата укажите причину.';
    }
  }
  const showValidation = () => {
    badge.dataset.state = validation.ok ? 'valid' : 'invalid';
    badge.textContent = validation.ok ? 'Структура подтверждена' : 'Проверка не пройдена';
    errorsRoot.replaceChildren();
    errorsRoot.hidden = validation.ok;
    if (!validation.ok) {
      errorsRoot.append(node('strong', '', 'Кандидат заблокирован до исправления входного JSON.'));
      const list = node('ul');
      validation.errors.slice(0, 12).forEach((error) => list.append(node('li', '', error)));
      errorsRoot.append(list);
    }
  };
  const resetReview = () => {
    candidate = null;
    receipt = conflict = null;
    unavailable = checking = false;
    lookup++;
    duplicateGate.checked = false;
    validation = { ok: false, errors: ['Файл ещё не проверен.'] };
    panel.hidden = true;
    metaRoot.replaceChildren();
    contentRoot.textContent = '';
    contentCount.textContent = '';
    fileInput.value = '';
    gateInputs.forEach((input) => { input.checked = false; });
    note.value = '';
    noteCount.textContent = '0 / 1600';
    setStatus(importStatus, 'Файл ещё не выбран.');
    decisionStatus.textContent = '';
    updateActions();
  };
  const parseFile = async (file) => {
    if (!file) return;
    const sequence = ++importSequence;
    resetReview();
    if (file.size > MAX_FILE_BYTES) {
      setStatus(importStatus, 'Файл больше 2 МБ и не был открыт.', 'error');
      return;
    }
    setStatus(importStatus, 'Читаю файл локально и проверяю хэш…');
    try {
      const parsed = JSON.parse(await file.text());
      const checked = await validateCandidateForReview(parsed);
      if (sequence !== importSequence) return;
      if (checked.ok) {
        let local = null;
        let failed = false;
        try { local = await localReceipt(parsed.source.contentHashSha256); }
        catch { failed = true; }
        if (sequence !== importSequence) return;
        receipt = local;
        unavailable = failed;
      }
      candidate = checked.ok ? parsed : null;
      compareCatalog();
      validation = checked;
      panel.hidden = false;
      if (candidate && typeof candidate === 'object') {
        renderMeta(metaRoot, candidate);
        contentRoot.textContent = typeof candidate.content?.markdown === 'string' ? candidate.content.markdown : '';
        contentCount.textContent = `${candidate.content?.byteLength || 0} bytes · ${candidate.content?.wordCount || 0} слов`;
      }
      showValidation();
      setStatus(importStatus, validation.ok ? 'Кандидат проверен локально. Сеть не использовалась.' : `Кандидат отклонён валидатором: ${validation.errors.length} проблем.`, validation.ok ? 'success' : 'error');
      updateActions();
    } catch (error) {
      if (sequence !== importSequence) return;
      candidate = null;
      validation = { ok: false, errors: [error instanceof SyntaxError ? 'Файл не является корректным JSON.' : 'Не удалось проверить файл локально.'] };
      panel.hidden = false;
      showValidation();
      setStatus(importStatus, validation.errors[0], 'error');
      updateActions();
    }
  };

  fileInput.addEventListener('change', () => parseFile(fileInput.files?.[0]));
  gateInputs.forEach((input) => input.addEventListener('change', updateActions));
  note.addEventListener('input', () => { noteCount.textContent = note.value.length + ' / 1600'; updateActions(); });
  function refuse(revision) {
    if (!candidate || !validation.ok || !note.value.trim() || saving) return;
    // v1 only permits draft and rejected. Revision is a reason for rejection.
    const reason = (revision ? 'На доработку. ' : '') + note.value.trim();
    if (reason.length > 1600) {
      setStatus(decisionStatus, 'Сократите причину до 1 586 символов, чтобы поместилась пометка о доработке.', 'error');
      return;
    }
    downloadPacket(createDecisionPacket(candidate, currentGates(), 'rejected', reason));
    setStatus(decisionStatus, revision ? 'Файл замечаний передан браузеру. Исправленный материал проверьте заново.' : 'Файл с причиной отказа передан браузеру. Каталог не изменён.', 'success');
  }
  rejectCandidate.addEventListener('click', () => refuse(false));
  revise.addEventListener('click', () => refuse(true));
  saveDraft.addEventListener('click', async () => {
    if (!candidate || saveDraft.disabled || !duplicateGate.checked || !canSaveDraft(validation, currentGates())) return;
    saving = true;
    fileInput.disabled = catalogInput.disabled = true;
    document.querySelector('.evidence-gates').disabled = note.disabled = true;
    updateActions();
    try {
      const id = candidate.candidateId;
      const signature = await sha256Hex(JSON.stringify([id, note.value.trim(), candidate]));
      const digest = candidate.source.contentHashSha256;
      const entry = { id, signature, createdAt: new Date().toISOString() };
      const previous = await localReceipt(digest, entry);
      const known = !!receipt;
      receipt = previous || entry;
      if (receipt.signature !== signature || previous && !known) {
        setStatus(decisionStatus, 'Этот текст уже проверили. Вторая запись не создана. Проверьте исходный файл и заметку.', 'error');
        return;
      }
      downloadPacket(createDecisionPacket(candidate, currentGates(), 'draft', note.value.trim(), receipt.createdAt));
      setStatus(decisionStatus, 'Файл передан браузеру. Проверьте загрузки. Каталог не изменён.', 'success');
    } catch {
      setStatus(decisionStatus, 'Не удалось подготовить файл. Проверьте доступ к локальному хранилищу и повторите.', 'error');
    } finally {
      saving = fileInput.disabled = catalogInput.disabled = false;
      document.querySelector('.evidence-gates').disabled = note.disabled = false;
      updateActions();
    }
  });
  updateActions();
}
