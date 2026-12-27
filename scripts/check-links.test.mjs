import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, copyFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('link gate rejects dead links and private redirects, reports only safe identifiers', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'eclipse-link-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const folder of ['scripts', 'catalog', 'web']) await mkdir(join(dir, folder));
  for (const file of ['check-links.mjs', 'link-check-allowlist.json']) {
    await copyFile(new URL(file, import.meta.url), join(dir, 'scripts', file));
  }
  // Literal IPs avoid DNS. No real fetch is allowed, including for redirects.
  const stub = [
    "globalThis.fetch = async (value, { method }) => {",
    "  const { pathname } = new URL(value);",
    "  if (pathname === '/redirect') return Response.redirect('http://127.0.0.1/forbidden');",
    "  if (pathname === '/fallback') return new Response(null, { status: method === 'HEAD' ? 405 : 200 });",
    "  return new Response(null, { status: Number(pathname.slice(1)) });",
    "};",
  ].join('\n');
  await writeFile(join(dir, 'stub.mjs'), stub);
  const items = ['404', '402', '451', '403', 'redirect', 'fallback'].map((part) => ({
    id: 'ref-' + part, url: 'https://1.1.1.1/' + part + '?private-query', title: 'unsafe-title',
  }));
  items[1].id = '<unsafe-id>';
  const project = { id: 'demo', name: 'unsafe-name', repoUrl: 'https://8.8.8.8/404' };
  const summary = join(dir, 'summary.md');
  async function check(items, projects) {
    await writeFile(join(dir, 'catalog/resources.json'), JSON.stringify({ items }));
    await writeFile(join(dir, 'web/projects.json'), JSON.stringify({ projects }));
    return spawnSync(process.execPath, ['--import', './stub.mjs', 'scripts/check-links.mjs', '--network'], {
      cwd: dir, windowsHide: true, encoding: 'utf8', timeout: 20000,
      env: { ...process.env, GITHUB_STEP_SUMMARY: summary },
    });
  }
  const fail = await check(items, [project]);
  assert.equal(fail.status, 1, fail.stderr);
  const report = JSON.parse(await readFile(join(dir, '.artifacts/link-check-report.json'), 'utf8'));
  assert.deepEqual(report.links.map((link) => link.status),
    ['broken', 'broken', 'broken', 'restricted', 'blocked', 'ok', 'broken']);
  const text = await readFile(summary, 'utf8');
  assert.match(text, /catalog\/resources\.json \/ ref-404 \(broken HTTP 404\)/);
  assert.match(text, /projects\.json \/ demo \(broken HTTP 404\)/);
  assert.match(text, /ref-redirect \(blocked\)/);
  assert.doesNotMatch(text, /unsafe-(?:id|name|title)|private-query|127\.0\.0\.1/);
  const pass = await check([items[3], items[5]], []);
  assert.equal(pass.status, 0, pass.stderr);
  assert.doesNotMatch(pass.stdout, /Failed links/);
});
