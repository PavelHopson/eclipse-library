/* Deterministic Russian and English query planner for the catalog. */
(() => {
  'use strict';

  const GROUPS = [
    ['ии', 'ai', 'нейросеть', 'нейросети', 'модель', 'модели', 'llm'],
    ['локально', 'локальный', 'локальная', 'локальную', 'локальные', 'local', 'self-hosted', 'self-host'],
    ['бесплатно', 'бесплатный', 'бесплатная', 'free', 'freemium', 'open-source', 'opensource'],
    ['изображение', 'изображения', 'изображений', 'картинка', 'картинки', 'image', 'images'],
    ['видео', 'video', 'ролик', 'ролики'],
    ['аудио', 'audio', 'голос', 'voice', 'tts', 'озвучка'],
    ['поиск', 'search', 'research', 'исследование', 'исследования'],
    ['безопасность', 'security', 'privacy', 'приватность', 'аудит'],
    ['автоматизация', 'автоматизировать', 'automation', 'workflow', 'agent', 'агент'],
    ['магазин', 'ecommerce', 'e-commerce', 'storefront', 'commerce'],
    ['продвижение', 'marketing', 'growth', 'smm', 'seo', 'контент'],
  ];
  const STOPWORDS = new Set(['для', 'под', 'или', 'на', 'в', 'во', 'без', 'с', 'со', 'и', 'по', 'из', 'к', 'как', 'нужен', 'нужна', 'нужно', 'хочу', 'найти']);

  function normalizeJS(value) {
    return String(value || '')
      .toLocaleLowerCase('ru')
      .replace(/ё/g, 'е')
      .replace(/[^\p{L}0-9+#.-]+/gu, ' ')
      .trim();
  }

  function tokens(value) {
    return normalize(value).split(/\s+/).filter((token) => token && !STOPWORDS.has(token)).slice(0, 16);
  }

  function oneEditAway(left, right) {
    if (Math.abs(left.length - right.length) > 1) return false;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < left.length && j < right.length) {
      if (left[i] === right[j]) {
        i += 1;
        j += 1;
        continue;
      }
      edits += 1;
      if (edits > 1) return false;
      if (left.length > right.length) i += 1;
      else if (right.length > left.length) j += 1;
      else {
        i += 1;
        j += 1;
      }
    }
    return edits + Number(i < left.length || j < right.length) <= 1;
  }

  function includesToken(text, words, token) {
    if (token.length <= 3) return words.includes(token);
    if (text.includes(token)) return true;
    return token.length >= 5 && words.some((word) => Math.abs(word.length - token.length) <= 1 && oneEditAway(word, token));
  }

  function createQueryPlan(value) {
    const direct = tokens(value);
    const related = new Set();
    const clauses = direct.map((token) => {
      let group = GROUPS.find((items) => items.includes(token));
      if (!group && token.length >= 6 && /^\p{L}+$/u.test(token)) {
        // Only expand a spelling correction when it identifies a single topic.
        // Keep the original token so specialized names still match verbatim.
        const candidates = GROUPS.filter(items => items.some(item =>
          item.length >= 6 && oneEditAway(item,token)));
        if (candidates.length === 1) group = [token,...candidates[0]];
      }
      const alternatives = group || [token];
      alternatives.forEach((item) => {
        if (!direct.includes(item)) related.add(item);
      });
      return alternatives;
    });
    return Object.freeze({
      raw: String(value || '').trim(),
      direct,
      clauses,
      related: [...related].slice(0, 5),
    });
  }

  function matchesJS(haystack, plan) {
    if (!plan.direct.length) return true;
    const text = normalizeJS(haystack);
    const words = text.split(/\s+/);
    return plan.clauses.every((alternatives) => alternatives.some((token) => includesToken(text, words, token)));
  }

  // Pinned by scripts/build-catalog-search.mjs. Never use bytes from another build.
  const WASM_SHA256 = '3958092068f9cb085a8115d6290386b8cf65aee6704e451aad2f80098c0bf092';
  let core = null;
  let reason = 'loading';
  let wasmMatches = 0;
  let wasmNormalizations = 0;

  function normalize(value) {
    if (core) {
      try {
        const result = core.normalize(value);
        wasmNormalizations++;
        return result;
      } catch {
        core = null;
        reason = 'runtime';
      }
    }
    return normalizeJS(value);
  }

  function matches(haystack, plan) {
    if (!plan.direct.length) return true;
    if (core) {
      try {
        const result = core.matches(haystack, plan);
        wasmMatches++;
        return result;
      } catch {
        core = null;
        reason = 'runtime';
      }
    }
    return matchesJS(haystack, plan);
  }

  function bind(wasm) {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    function write(text) {
      const capacity = 3 * text.length;
      const start = wasm.reserve(capacity);
      // reserve and normalized may grow memory, invalidating earlier views.
      const target = new Uint8Array(wasm.memory.buffer, start, capacity);
      const { read, written } = encoder.encodeInto(text, target);
      if (read !== text.length) throw new RangeError('Incomplete WASM input');
      return written;
    }
    let current;
    return {
      normalize(value) {
        const start = wasm.normalized(write(String(value || '')));
        return decoder.decode(new Uint8Array(wasm.memory.buffer, start, wasm.output_len()));
      },
      matches(value, plan) {
        if (plan !== current) {
          wasm.set_plan(write(plan.clauses.map(group => group.join('\0')).join('\n')));
          current = plan;
        }
        const result = wasm.matches(write(String(value || '')));
        if (result !== 0 && result !== 1) throw new Error('Invalid WASM result');
        return result === 1;
      },
    };
  }

  async function load(url, signal) {
    const response = await window.fetch(url, {
      signal, mode: 'same-origin', credentials: 'omit', redirect: 'error',
      referrerPolicy: 'no-referrer', cache: 'no-cache',
    });
    if (!response.ok || response.redirected) throw new Error('Unavailable WASM');
    const bytes = await response.arrayBuffer();
    const hash = new Uint8Array(await window.crypto.subtle.digest('SHA-256', bytes));
    if (Array.from(hash, b => b.toString(16).padStart(2, '0')).join('') !== WASM_SHA256) {
      return 'integrity';
    }
    const { instance } = await window.WebAssembly.instantiate(bytes, {
      unicode: { letter: cp => +/^\p{L}$/u.test(String.fromCodePoint(cp)) },
    });
    const wasm = instance.exports;
    if (wasm.search_abi?.() !== 1) return 'abi';
    const candidate = bind(wasm);
    const probe = createQueryPlan('securty');
    if (candidate.normalize(' ЁЖ! C++ ') !== 'еж c++' || !candidate.matches('security', probe)
        || candidate.matches('music', probe)) {
      return 'self-test';
    }
    return candidate;
  }

  async function start() {
    let timer;
    try {
      const script = window.document?.currentScript;
      if (!script?.src || !window.location) {
        reason = 'unavailable';
        return 'js';
      }
      if (script.dataset.searchEngine === 'js' || new URLSearchParams(window.location.search).get('searchEngine') === 'js') {
        reason = 'disabled';
        return 'js';
      }
      const url = new URL('catalog-search.wasm?v=' + WASM_SHA256.slice(0, 16), script.src);
      if (url.origin !== window.location.origin || !/^https?:$/.test(url.protocol)
          || !window.WebAssembly || !window.crypto?.subtle || !window.fetch) {
        reason = 'unavailable';
        return 'js';
      }
      const controller = new AbortController();
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          reason = 'timeout';
          reject(new Error('WASM timeout'));
          controller.abort();
        }, 5000);
      });
      // Only the winner may publish its state, even if a stale cache responds late.
      const result = await Promise.race([load(url, controller.signal), timeout]);
      if (typeof result === 'string') reason = result;
      else {
        core = result;
        reason = 'ready';
      }
    } catch {
      if (reason === 'loading') reason = 'load-error';
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
    return core ? 'wasm' : 'js';
  }

  // app.js captures this object once. Keep the synchronous API available throughout.
  window.EclipseCatalogSearch = Object.freeze({
    createQueryPlan, matches, normalize, ready: start(),
    get status() {
      return { engine: core ? 'wasm' : 'js', reason, wasmMatches, wasmNormalizations };
    },
  });
})();
