import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const appUrl = new URL('../web/app.js', import.meta.url);
const styleUrl = new URL('../web/styles.css', import.meta.url);
const libraryStyleUrl = new URL('../web/library-v2.css', import.meta.url);
const indexUrl = new URL('../web/index.html', import.meta.url);

test('catalog boot uses the compact summary and validates lazy detail shards', async () => {
  const app = await readFile(appUrl, 'utf8');
  assert.match(app, /SUMMARY_URL = 'catalog-summary\.json\?v=1'/);
  assert.doesNotMatch(app, /DETAILS_URL/);
  assert.match(app, /function detailShardForId/);
  assert.match(app, /payload\?\.sourceHash !== catalogSourceHash/);
  assert.match(app, /detailShardPromises\.delete\(shard\)/);
  assert.match(app, /aria-busy/);
  assert.match(app, /retry-detail/);
});

test('a stale or incomplete detail shard can be fetched again without caching a partial result', async () => {
  const app = await readFile(appUrl, 'utf8');
  const start = app.indexOf('  function detailShardForId(');
  const end = app.indexOf('  function hydrateFullResource(', start);
  assert.ok(start > 0 && end > start);
  const context = vm.createContext({
    AbortController, setTimeout, clearTimeout, catalogSourceHash: 'a'.repeat(64),
    detailShardPromises: new Map(), fullDetailsById: new Map(),
    DETAIL_SHARD_COUNT: 16, DETAIL_BASE_URL: 'catalog-details/',
  });
  vm.runInContext(app.slice(start, end), context);
  const id = 'guide-example';
  const shard = context.detailShardForId(id).toString(16).padStart(2, '0');
  const item = { id, access: 'public' };
  const valid = { schemaVersion: 1, shard, sourceHash: context.catalogSourceHash, items: [item] };
  const responses = [{ ...valid, sourceHash: 'b'.repeat(64) }, { ...valid, items: [] }, valid];
  context.fetch = async () => ({ ok: true, json: async () => responses.shift() });
  await assert.rejects(context.loadFullDetail(id), /CATALOG_VERSION_CHANGED/);
  await assert.rejects(context.loadFullDetail(id), /неверный формат/);
  assert.equal(context.fullDetailsById.size, 0);
  assert.equal(context.detailShardPromises.size, 0);
  assert.equal(await context.loadFullDetail(id), item);
  assert.equal(await context.loadFullDetail(id), item);
  assert.equal(responses.length, 0);
});

test('a partial catalogue keeps hidden notes and never confirms a failed browser save', async () => {
  const app = await readFile(appUrl, 'utf8');
  const saved = new Map(), feedback = [];
  const key = 'https://example.org/current', hidden = 'https://example.org/older';
  const context = vm.createContext({
    window: {}, WORKFLOW_KEY: 'notes', FAVORITES_KEY: 'favorites', MAX_FAVORITES: 500,
    cards: [{ favoriteKey: key }], detailsByUrl: new Map([[key, {}]]), favorites: new Set([hidden]),
    showFeedback: message => feedback.push(message), applyFilters() {}, updateWorkflowUI() {}, updateFavoritesUI() {},
    localStorage: { setItem: (name, value) => saved.set(name, value) },
  });
  vm.runInContext(await readFile(new URL('../web/catalog-workflow.js', import.meta.url), 'utf8'), context);
  const runtime = context.workflowRuntime = context.window.EclipseCatalogWorkflow;
  context.workflowState = runtime.update(runtime.empty(), hidden, { status: 'active', note: 'Keep' });
  for (const [from, to] of [['persistFavorites', 'favoriteButton'], ['persistWorkflow', 'updateWorkflowUI'],
    ['setWorkflowNote', 'updateFavoritesUI'], ['toggleFavorite', 'updateCompareUI']]) {
    const start = app.indexOf('  function ' + from + '(');
    const end = app.indexOf('  function ' + to + '(', start);
    assert.ok(start > 0 && end > start);
    vm.runInContext(app.slice(start, end), context);
  }
  context.setWorkflowNote(key, 'Current', 'Example');
  context.toggleFavorite(key, 'Example');
  assert.equal(JSON.parse(saved.get('notes')).items[hidden].note, 'Keep');
  assert.deepEqual(JSON.parse(saved.get('favorites')), [hidden, key]);
  assert.equal(context.visibleFavoriteCount(), 1);
  assert.equal(context.visibleWorkflowCounts().active, 0);
  context.detailsByUrl.set(hidden, {});
  assert.equal(context.visibleFavoriteCount(), 2);
  assert.equal(context.visibleWorkflowCounts().active, 1);
  context.localStorage.setItem = () => { throw new Error('QuotaExceeded'); };
  context.setWorkflowNote(key, 'In this tab', 'Example');
  assert.match(feedback.at(-1), /до перезагрузки/);
  context.toggleFavorite(key, 'Example');
  assert.match(feedback.at(-1), /до перезагрузки/);
  assert.equal(JSON.parse(saved.get('notes')).items[key].note, 'Current');
});

test('product motion stays bounded and respects the operating-system preference', async () => {
  const [app, styles, libraryStyles, html] = await Promise.all([
    readFile(appUrl, 'utf8'),
    readFile(styleUrl, 'utf8'),
    readFile(libraryStyleUrl, 'utf8'),
    readFile(indexUrl, 'utf8'),
  ]);
  assert.doesNotMatch(styles, /forgeOrbitPresence/);
  assert.doesNotMatch(app, /behavior: 'smooth'/);
  assert.match(app, /prefers-reduced-motion: reduce/);
  assert.match(styles, /animation-iteration-count: 1 !important/);
  assert.doesNotMatch(html, /class="view-switcher(?:-indicator)?"/);
  assert.match(app, /function syncActiveNavRail/);
  assert.match(styles, /\.nav-active-rail/);
  assert.match(libraryStyles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(libraryStyles, /transition: opacity \.12s linear !important/);
  assert.doesNotMatch(libraryStyles, /animation:\s*[^;]*infinite/);
});

test('changed assets carry an explicit cache-bust version', async () => {
  const html = await readFile(indexUrl, 'utf8');
  assert.match(html, /styles\.css\?v=32/);
  assert.match(html, /library-v2\.css\?v=10/);
  assert.match(html, /app\.js\?v=65/);
  assert.match(html, /library-paths\.css\?v=4/);
  assert.match(html, /exhibit-list\.js\?v=4/);
  assert.match(html, /catalog-runtime\.js\?v=2/);
  assert.match(html, /catalog-card\.js\?v=7/);
  assert.match(html, /library-shell\.js\?v=1/);
  assert.match(html, /learning-games\.js\?v=2/);
  assert.match(html, /learning-game-view\.js\?v=2/);
  assert.ok(html.indexOf('learning-games.js?v=2') < html.indexOf('learning-game-progress.js?v=1'));
  assert.ok(html.indexOf('learning-game-progress.js?v=1') < html.indexOf('learning-game-view.js?v=2'));
});
