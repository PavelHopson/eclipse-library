import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('web/index.html');
const app = read('web/app.js');
const shell = read('web/library-shell.js');
const css = read('web/library-v2.css');

assert.match(html, /library-v2\.css\?v=10/);
assert.match(html, /library-shell\.js\?v=1/);
assert.ok(html.indexOf('app.js?v=64') >= 0 && html.indexOf('app.js?v=64') < html.indexOf('library-shell.js?v=1'));
assert.ok(html.includes('workshop-lessons.js?v=1') && html.includes('class="sample-sections"'));
assert.doesNotMatch(html, /class="view-switcher"/);
assert.match(html, /id="orientationPanel"/);
assert.match(html, /id="libraryGuideDialog"/);
assert.match(html, /id="librarySidebar"[^>]+aria-hidden="true"/);
assert.match(html, /data-library-guide-open/);
assert.match(html, /data-guide-action="search"/);
assert.match(html, /data-guide-action="tasks"/);

const staticIds = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
const duplicateIds = staticIds.filter((id, index) => staticIds.indexOf(id) !== index);
assert.deepEqual(duplicateIds, [], `Duplicate static ids: ${duplicateIds.join(', ')}`);

const primaryNav = html.match(/<nav class="primary-nav"[\s\S]*?<\/nav>/)?.[0] || '';
assert.match(primaryNav, />Каталог</);
assert.match(primaryNav, />Гайды</);
assert.match(primaryNav, />Проекты</);
assert.match(primaryNav, /href="animations\.html"[^>]*>Анимации/);
assert.doesNotMatch(primaryNav, /Registry/);

assert.match(app, /const GUIDE_GROUPS = \{/);
assert.match(app, /guideDirectorySearch/);
assert.match(app, /guideDirectoryMore/);
assert.match(app, /data-quick-task/);
assert.match(app, /esc\(g\.title\)/);
assert.match(app, /esc\(g\.description\)/);
assert.match(app, /encodeURIComponent\(g\.name\)/);
assert.match(app, /orientationPanel\.hidden = filtering/);

assert.match(shell, /showModal\(\)/);
assert.match(shell, /aria-expanded/);
assert.match(shell, /prefers-reduced-motion: reduce/);
assert.doesNotMatch(shell, /innerHTML|eval\(|document\.write/);

assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
assert.match(css, /@media \(max-width: 680px\)/);
assert.match(css, /transform: translate3d/);
assert.doesNotMatch(css, /transition:\s*(?:width|height|top|left|margin|padding|box-shadow)/);
assert.doesNotMatch(css, /https?:\/\//);

console.log('Eclipse Library navigation contract: passed');
assert.match(html, /id="emptyClear"[^>]*>Сбросить фильтры<\/button>/);
assert.match(html, /id="emptyClearSearch"[^>]*>Очистить поиск<\/button>/);
assert.match(app, /\$\('#emptyClear'\)\.addEventListener\('click',\s*\(\)\s*=>\s*clearLibraryFilters\(\{\s*focus:\s*true,\s*preserveQuery:\s*true\s*\}\)\)/);
assert.match(app, /\$\('#emptyClearSearch'\)\.addEventListener\('click', clearTextSearch\)/);
assert.match(app, /\$\('#queryClear'\)\.addEventListener\('click', clearTextSearch\)/);
assert.match(app, /function clearTextSearch\(\)\s*\{\s*clearTimeout\(timer\);\s*runSearch\(''\);[\s\S]{1,140}?\.focus\(\)/);
assert.match(app, /reset\.addEventListener\('click', \(\) => clearLibraryFilters\(\{ focus: true, preserveQuery: true \}\)\)/);
const sync = app.slice(app.indexOf('function syncFilterUrl()'), app.indexOf('function fillSelect'));
assert.ok(sync.includes('history.replaceState'));
assert.doesNotMatch(sync, /\bq:|query\.trim|\.set\('q'/);
assert.match(app, /link\.searchParams\.delete\('q'\)/);
assert.match(html, /href="exhibits\.html\?example=black-hole"/);
assert.match(html, /id="lessonStart" href="#learn\/first-screen-start\/booking"/);
