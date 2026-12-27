import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../web/app.js', import.meta.url), 'utf8');
const start = source.indexOf('  async function openGuide(name) {');
const end = source.indexOf('  function route()', start);
const helper = source.slice(source.indexOf('  async function readLibraryFile('), source.indexOf('  async function loadFullDetail('));
assert.ok(start >= 0 && end > start);

function fixture(responses) {
  const nodes = Object.fromEntries(['guideView', 'guideBody', 'guideTitle', 'guideToc', 'guideGh'].map(id => [id, {}]));
  const urls = [];
  nodes.guideBody.querySelector = selector => selector === '.guide-movie video' ? null : ({ addEventListener(event, retry) { nodes.retry = retry; } });
  nodes.guideGh.removeAttribute = () => {};
  nodes.guideBack = { focus() {nodes.focused = 'back';} };
  nodes.guideBody.append = link => {nodes.alternative = link.textContent;};
  const context = {
    AbortController, setTimeout, clearTimeout, guideRequestToken: 0, guideTocObs: null,
    $: selector => nodes[selector.slice(1)],
    closeItem() {}, closeCompare() {}, buildGuideToc() {},
    guideOffset: null, location: { hash: '' }, studyGuides: new Map(),
    practiceLink(name) { nodes.practiceFor = name; },
    el(tag, cls, textContent) { return {tag,cls,textContent}; },
    document: { body: { classList: { add() {}, remove() {} } } },
    REPO_URL: 'https://github.com/example/library', REPO: 'example/library',
    mdToHtml: text => `rendered:${text}`,
    async fetch(url) {
      urls.push(url);
      const next = await responses.shift();
      if (!next) throw new Error('Unexpected fetch');
      return { ok: next.ok, status: next.status ?? (next.ok ? 200 : 404), text: async () => next.text };
    },
  };
  vm.createContext(context);
  const stopMovie = source.slice(source.indexOf('  function stopGuideMovie('), source.indexOf('  function practiceLink('));
  vm.runInContext(helper + stopMovie + source.slice(start, end), context);
  return { nodes, urls, context };
}

async function load(responses) {
  const instance = fixture(responses);
  await instance.context.openGuide('rea-owned-application-analysis');
  return instance;
}

test('local guide is rendered without external fallback', async () => {
  const { nodes, urls } = await load([{ ok: true, text: '# Local guide' }]);
  assert.equal(urls.length, 1);
  assert.equal(nodes.guideBody.innerHTML, 'rendered:# Local guide');
  assert.equal(nodes.practiceFor, 'rea-owned-application-analysis');
  assert.equal(nodes.focused, 'back');
});
test('missing local guide uses successful upstream response', async () => {
  const { nodes, urls } = await load([{ ok: false }, { ok: true, text: '# Published guide' }]);
  assert.equal(urls.length, 2);
  assert.equal(nodes.guideTitle.textContent, 'Published guide');
});
test('upstream 404 is an error, never rendered as guide content', async () => {
  const { nodes } = await load([{ ok: false }, { ok: false, text: '404: Not Found' }]);
  assert.match(nodes.guideBody.innerHTML, /Гайд не найден/);
  assert.doesNotMatch(nodes.guideBody.innerHTML, /404/);
  assert.equal(nodes.alternative,'Открыть доступные примеры');
});

test('late response cannot replace a newer guide or trigger fallback after close', async () => {
  for (const close of [false, true]) {
    let resolve;
    const { nodes, context, urls } = fixture([new Promise(done => { resolve = done; }), { ok: true, text: '# Second' }]);
    const first = context.openGuide('first');
    if (close) context.closeGuide(); else await context.openGuide('second');
    resolve({ ok: !close, text: '# First' });
    await first;
    assert.equal(urls.length, close ? 1 : 2);
    if (close) assert.equal(nodes.guideView.hidden, true);
    else {
      assert.equal(nodes.guideTitle.textContent, 'Second');
      assert.equal(nodes.guideBody.innerHTML, 'rendered:# Second');
    }
  }
});

test('an HTML fallback and failed upstream offer a working retry', async () => {
  const { nodes } = await load([{ ok: true, text: '<!doctype html><html>' }, { ok: false, status: 503 }, { ok: true, text: '# Recovered' }]);
  assert.match(nodes.guideBody.innerHTML, /Повторить/);
  await nodes.retry();
  assert.equal(nodes.guideBody.innerHTML, 'rendered:# Recovered');
});

test('timeout also cancels a response with a stalled body', async () => {
  const { context } = fixture([]);
  context.fetch = async (_, { signal }) => ({
    ok: true, json: () => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
  });
  await assert.rejects(context.readLibraryFile('summary.json', 'json', 20), { name: 'AbortError' });
});
