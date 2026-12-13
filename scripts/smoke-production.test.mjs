import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  assertMobileScrollGuard,
  assertMobileGuideTocGuard,
  assertTopicRouteResetOrder,
  extractVersionedAsset,
  normalizeTextPayload,
  validateBaseUrl,
} from './smoke-production.mjs';

test('restricts production smoke to the canonical HTTPS host', () => {
  assert.equal(validateBaseUrl('https://library.eclipse-forge.ru/path?q=1').href, 'https://library.eclipse-forge.ru/');
  assert.throws(() => validateBaseUrl('http://library.eclipse-forge.ru/'), /restricted/);
  assert.throws(() => validateBaseUrl('https://example.com/'), /restricted/);
  assert.throws(() => validateBaseUrl('https://user:secret@library.eclipse-forge.ru/'), /restricted/);
});

test('extracts only an explicitly versioned local asset', () => {
  assert.equal(extractVersionedAsset('<script src="app.js?v=24"></script>', 'app.js'), 'app.js?v=24');
  assert.throws(() => extractVersionedAsset('<script src="https://evil.example/app.js?v=24"></script>', 'app.js'), /not found/);
  assert.throws(() => extractVersionedAsset('<script src="app.js"></script>', 'app.js'), /not found/);
});

test('normalizes Windows and legacy Mac line endings before exact asset comparison', () => {
  assert.equal(normalizeTextPayload('one\r\ntwo\rthree\n'), 'one\ntwo\nthree\n');
});

test('keeps mobile scrollspy horizontal and reserves scrollIntoView for desktop', () => {
  const validSource = `
    if (window.matchMedia('(max-width: 960px)').matches) {
      nav.scrollLeft += 20;
      return;
    }
    link.scrollIntoView({ block: 'nearest' });
  `;
  assert.doesNotThrow(() => assertMobileScrollGuard(validSource));

  const regressedSource = `
    if (window.matchMedia('(max-width: 960px)').matches) {
      nav.scrollLeft += 20;
      link.scrollIntoView({ block: 'nearest' });
      return;
    }
    link.scrollIntoView({ block: 'nearest' });
  `;
  assert.throws(() => assertMobileScrollGuard(regressedSource), /must not move the document vertically/);
});

test('keeps guide TOC auto-reveal on desktop and collapses the mobile menu after selection', () => {
  const validSource = `
    function revealActiveGuideLink(link) {
      if (window.matchMedia('(min-width: 1080px)').matches) {
        link.scrollIntoView({ block: 'nearest' });
      }
    }

    function buildGuideToc(body) {}
    if (tocDetails && !window.matchMedia('(min-width: 1080px)').matches) tocDetails.open = false;
  `;
  assert.doesNotThrow(() => assertMobileGuideTocGuard(validSource));

  const regressedSource = `
    function revealActiveGuideLink(link) {
      link.scrollIntoView({ block: 'nearest' });
    }

    function buildGuideToc(body) {}
  `;
  assert.throws(() => assertMobileGuideTocGuard(regressedSource), /desktop sidebar|collapse/);
});

test('clears a browse topic before restoring the normal catalog filters', () => {
  const validSource = `
  function route() {
    if (/^#browse\\//.test(h)) { setView('catalog'); applyTopicRoute('verified'); return; }
    clearTopicRoute();
    setView('catalog');
  }
  `;
  assert.doesNotThrow(() => assertTopicRouteResetOrder(validSource));

  const regressedSource = `
  function route() {
    if (/^#browse\\//.test(h)) { setView('catalog'); applyTopicRoute('verified'); return; }
    setView('catalog');
    clearTopicRoute();
  }
  `;
  assert.throws(() => assertTopicRouteResetOrder(regressedSource), /must be cleared before/);
});

test('checks the shipped router and rejects a late or missing reset even with other routes present', async () => {
  const app = await readFile(new URL('../web/app.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => assertTopicRouteResetOrder(app));
  const reset = /^(\s*)clearTopicRoute\(\);\s*setView\('catalog'\);/m;
  const late = app.replace(reset, "$1setView('catalog');\n$1clearTopicRoute();");
  assert.throws(() => assertTopicRouteResetOrder(late), /must be cleared before/);
  const missing = app.replace(reset, "$1setView('catalog');");
  assert.throws(() => assertTopicRouteResetOrder(missing), /reset.*missing/);
});
