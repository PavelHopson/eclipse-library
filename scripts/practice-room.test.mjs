import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../web/'+f,import.meta.url),'utf8');
const sandbox={window:{}};
for(const f of ['lab-guide.js','lab-scene.js'])vm.runInNewContext(read(f),sandbox);
const {LibraryStep:{geometry},LibraryExercises:data}=sandbox.window;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
test('48-frame loop, fixed limbs and stationary contact over two strides',()=>{
 const almost=(a,b)=>assert(Math.abs(a-b)<.00001,a+' / '+b);
 const a=geometry(0),b=geometry(1);
 for(const i of [0,1])for(const field of ['knee','wrist','foot','shoulderPoint'])almost(distance(a.legs[i][field],b.legs[i][field]),0);
 let previous=a;
 for(let f=1;f<=480;f++){
  const cur=geometry(f/240);
  assert(cur.legs.some(l=>l.contact));
  for(const [i,l]of cur.legs.entries()){
   almost(distance(l.pelvis,l.knee),122);
   almost(distance(l.knee,l.foot),122);
   almost(distance(l.shoulderPoint,l.elbow),78);
   almost(distance(l.elbow,l.wrist),73);
   if(l.contact&&previous.legs[i].contact)almost(l.ground,previous.legs[i].ground);
   assert(l.foot.y<=460.00001);
   assert(distance(l.foot,previous.legs[i].foot)<4);
  }
  previous=cur;
 }
});
test('recognition data belongs to the practice pages and includes the intended discrepancies',()=>{
 const docs=JSON.parse(read('assets/ceramics/words.json'));
 assert.deepEqual(docs.map(x=>x.page),[1,2,3]);
 for(const page of docs){
  const filename='assets/ceramics/sheet-'+page.page+'.png';
  const png=fs.readFileSync(new URL('../web/'+filename,import.meta.url));
  assert.equal(png.readUInt32BE(16),page.width);assert.equal(png.readUInt32BE(20),page.height);
  for(const w of page.words){
   assert(w.left>=0&&w.width>0&&w.left+w.width<=page.width&&w.top>=0&&w.height>0&&w.top+w.height<=page.height);
  }
 }
 assert.equal(docs[1].words[17].text,'з');
 assert.equal(docs[1].words.slice(20,22).map(w=>w.text).join(' '),'24 О');
 assert(docs[2].words.some(x=>x.text==='Реклама'));
 assert.equal(data.invoice.computed+data.invoice.difference,data.invoice.given);
});
test('every lab route has a source, and experiment records are local',()=>{
 const html=read('lab.html'), js=read('lab.js'), log=read('experiment-log.js');
 for(const id of ['scene','review','model','blind','scan'])assert(html.includes('href="#'+id+'"')&&js.includes('function '+id+'('));
 for(const page of ['lab','exhibits','workshop'])assert(read(page+'.html').includes('experiment-log.js'));
 assert.doesNotMatch(log,/\bfetch\s*\(|XMLHttpRequest|sendBeacon|innerHTML|eval\(/);
 const ids=new Set(JSON.parse(read('catalog-index.json')).items.map(r=>r.id));
 for(const [,id] of js.matchAll(/item\('([^']+)'/g))assert(ids.has(id),id);
 assert(!js.includes('innerHTML'));
 assert.equal(data.cases.length,3);assert.equal(data.profiles.length,3);
});
