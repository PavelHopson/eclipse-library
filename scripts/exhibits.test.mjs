import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const web = new URL('../web/', import.meta.url);
const read = file => readFileSync(new URL(file,web), 'utf8');
const inventory = JSON.parse(read('exhibit-list.js').trim().replace(/^window\.ECLIPSE_EXHIBITS = /, '').replace(/;$/, ''));

test('the gallery and animation player show the same gesture for each original', () => {
  const raw = read('original-motion-manifest.js');
  const player = JSON.parse(raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1));
  for (const scene of JSON.parse(read('original-motion/manifest.json')).items) {
    const card = inventory.find(c => c.id === scene.id);
    const demo = player.find(c => c.id === scene.id);
    assert.ok(scene.hint?.trim().length >= 15, scene.id);
    assert.equal(demo?.hint, scene.hint, scene.id);
    assert.equal(card?.tryIt, scene.hint, scene.id);
    if (scene.check) assert.equal(card.check, scene.check, scene.id);
  }
});

test('the published collection list is reproducible and links only to shipped demos', () => {
  execFileSync(process.execPath,[fileURLToPath(new URL('build-exhibit.mjs',import.meta.url)), '--check'], {windowsHide:true});
  const ids = new Set(inventory.map(c=>c.id));
  assert.equal(ids.size,inventory.length);
  assert.equal(inventory.filter(c=>c.group==='Оригиналы').length,43);
  const versions = inventory.filter(c=>c.id.startsWith('alt-') && ids.has(c.id.slice(4)));
  assert.equal(versions.length,23);
  assert.equal(ids.size-versions.length,124);
  for(const entry of inventory){
    assert.match(entry.id,/^[a-z0-9-]+$/);
    assert.ok(entry.title && entry.hint && entry.category,entry.id);
    assert.match(entry.file,/^[\w/-]+\.html(?:\?scene=[\w-]+)?$/);
    assert.doesNotMatch(entry.file,/^\/|\/\//);
  }
});
test('each example has a real cover and no extra covers ship',()=>{
  const posters = readdirSync(new URL('assets/exhibits/',web)).sort();
  assert.deepEqual(posters,inventory.map(c=>c.id+'.jpg').sort());
  for(const name of posters){
    const bytes=readFileSync(new URL('assets/exhibits/'+name,web));
    assert.ok(bytes.length>800 && bytes.readUInt16BE()===0xffd8 && bytes.readUInt16BE(bytes.length-2)===0xffd9,name);
  }
});
test('preview is user-initiated, isolated and independent of the legacy workbench',()=>{
  const ui=read('exhibits.html'), player=read('exhibits.js');
  assert.match(read('index.html'),/href="exhibits.html"/);
  assert.match(ui,/frame-src 'self'/);
  assert.doesNotMatch(ui,/<iframe|<object|<embed/i);
  assert.match(player,/setAttribute\('sandbox', 'allow-scripts'\)/);
  assert.doesNotMatch(player,/allow-same-origin|allow-top-navigation|\.innerHTML|\.srcdoc|eval\(/);
  assert.match(player,/host\.replaceChildren\(\)/);
  assert.match(player,/scene-artefakt.*!onlineAllowed/);
  assert.match(read('exhibits.css'),/prefers-reduced-motion/);
});
