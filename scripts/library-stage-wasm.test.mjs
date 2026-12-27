import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const bytes = readFileSync(new URL('../web/library-stage.wasm',import.meta.url));
const digest = data => createHash('sha256').update(data).digest('hex');
const {instance,module} = await WebAssembly.instantiate(bytes);
const api = instance.exports;

test('stage bytes are pinned, versioned and self-contained', () => {
  const adapter = readFileSync(new URL('../web/library-stage.js',import.meta.url),'utf8');
  assert(adapter.includes("const hash = '" + digest(bytes) + "';"));
  assert.deepEqual(WebAssembly.Module.imports(module),[]);
  assert.equal(api.stage_abi(),1);
  assert.equal(api.count(),216);
  for (const bad of [NaN,Infinity,-Infinity]) assert.equal(api.frame(1,bad,0,0),0);
  assert.equal(api.frame(2,0,0,0),0);
});

test('orbital plane uses bounded finite coordinates and hides occluded stars', () => {
  const ptr = api.frame(0,100,0,0);
  const track = new Float32Array(api.memory.buffer,ptr,api.count()*4);
  assert(track.every(Number.isFinite));
  assert(track.some((size,j) => j%4===2 && size===0));
  for (let j=0;j<track.length;j+=4) {
    const [u,v,w] = track.subarray(j,j+3);
    assert(Math.abs(u)<=390 && Math.abs(v)<=110);
    if (v<0 && u*u+v*v<13340) assert.equal(w,0);
  }
});

test('galaxy frames change with time and position, replay exactly and reuse the pixel buffer', () => {
  const ptr = api.frame(1,0,0,0);
  assert(ptr>0);
  const memory = api.memory.buffer;
  const pixels = new Uint8Array(memory,ptr,960*624*4);
  assert(pixels.some(value=>value!==0));
  const first = digest(pixels);
  for (const params of [[1,0,0],[0,1,-1],[86400,1,1]]) {
    assert.equal(api.frame(1,...params),ptr);
    assert(memory === api.memory.buffer);
    assert.notEqual(digest(pixels),first);
  }
  api.frame(0,23,1,1);
  api.frame(1,0,0,0);
  assert.equal(digest(pixels),first);
});
