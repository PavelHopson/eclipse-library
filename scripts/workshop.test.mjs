import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=f=>readFileSync(new URL('../web/'+f,import.meta.url),'utf8');
const sandbox={window:{}};
for(const file of ['workshop-lessons.js','workshop-scenes.js','exhibit-list.js'])runInNewContext(read(file),sandbox,{timeout:1000});
const {LibraryLessons:lessons,paintWorkshop:paint,ECLIPSE_EXHIBITS:collection}=sandbox.window;

test('all lessons have a unique route and point to real examples',()=>{
 const rows=Object.values(lessons).flat();
 assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);
 for(const row of rows)assert.ok(row.every(Boolean),row[0]);
 assert.equal(lessons.motion.length,12);
 assert.equal(lessons.layouts.length,8);
 assert.equal(lessons.actions.length,4);
 assert.equal(lessons.sites.length,6);
 for(const row of lessons.layouts)assert(lessons.sites.some(([site])=>site===row.at(-1)));
 for(const row of lessons.actions.filter(r=>r[3]))assert(collection.some(e=>e.id===row[3]));
 for(const e of collection){
   assert(e.tryIt.length>=15,e.id);
   assert(e.check.length>=27,e.id);
 }
});
test('both directions draw the same geometry at the same position',()=>{
 const record=(key,position,mode)=>{
   const ops=[];
   const ctx=new Proxy({canvas:{width:960,height:500}},{
     get(t,k){
       if(k in t)return t[k];
       if(k==='createLinearGradient'||k==='createRadialGradient')return (...coords)=>({
          addColorStop(...stop){ops.push([k,...coords,...stop])}
       });
       return(...args)=>{for(const n of args)if(typeof n==='number')assert(Number.isFinite(n),key);ops.push([k,...args])};
     },
     set(t,k,v){ops.push([k,v]);return true}
   });
   paint(ctx,key,position,mode);
   assert(ops.length>30,key);return JSON.stringify(ops);
 };
 for(const [id]of lessons.motion){
   const start=record(id,0,0),mid=record(id,.5,0),end=record(id,1,0);
   assert.notEqual(start,mid,id);assert.notEqual(mid,end,id);
   assert.equal(record(id,.5,0),mid,id);
 }
 for(const [id,,,labels]of lessons.layouts){
   const options=labels.split('|');
   assert.equal(new Set(options.map((_,i)=>record(id,i/(options.length-1),i))).size,options.length,id);
 }
});
test('interactive examples stay isolated and the shell respects motion settings',()=>{
 const script=read('workshop.js');
 assert.match(script,/prefers-reduced-motion/);
 assert.match(script,/f\.sandbox='allow-scripts'/);
 assert.doesNotMatch(script,/allow-same-origin|allow-popups|\.innerHTML|\.srcdoc|eval\(/);
 assert.match(read('workshop.html'),/frame-src 'self'/);
 assert.match(read('exhibits.html'),/workshop\.html/);
 const home=read('index.html');
 assert.equal(home.match(/href="workshop\.html"/g).length,3);
 assert.match(home, /class="gallery-all" href="workshop\.html">Мастерская<\/a>/);
});
