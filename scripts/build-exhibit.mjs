// Static allowlist, built only from the shipped collections. Never include user imports.
import fs from 'node:fs';
import {exerciseFor} from './exhibit-exercises.mjs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const web=fileURLToPath(new URL('../web/',import.meta.url));
const read=f=>fs.readFileSync(path.join(web,f),'utf8');
const originals=JSON.parse(read('original-motion/manifest.json')).items;
const cards=[];
function add(id,file,title,group,category,hint,keywords='',lesson){
  assert(/^[a-z0-9-]+$/.test(id)&&!cards.some(c=>c.id===id),id);
  assert(/^[\w/-]+\.html(?:\?scene=[\w-]+)?$/.test(file)&&fs.existsSync(path.join(web,file.split('?')[0])),file);
  const [tryIt,check]=exerciseFor(id,group);
  cards.push({id,file,title,group,category,hint,keywords,tryIt:lesson?.hint||tryIt,check:lesson?.check||check});
}
const family={files:'Файлы',feedback:'Эффекты',auth:'Авторизация',navigation:'Навигация',commerce:'Коммерция',payment:'Оплата'};
const actions={click:'Нажмите на элемент внутри сцены',pointer:'Ведите курсор по сцене',auto:'Анимация запускается сама',input:'Используйте вымышленные данные',scroll:'Прокрутите внутри сцены'};
for(const m of originals) if(!m.missing?.length) add(m.id,m.path,m.title,'Оригиналы',m.category,m.hint||actions[m.action]||actions.click,m.sourceFolder.split('/').pop(),m);
const data=read('animation-demos.js');
const labs=JSON.parse(data.slice(data.indexOf('['),data.lastIndexOf(']')+1));
for(const m of labs) add('lab-'+m.id,m.file,m.label,'Интерфейсы',family[m.category],m.description,[m.title,...m.tags].join(' '));
const sources=read('source-motion-manifest.js');
for(const row of sources.split('\n').filter(l=>l.includes('path:'))){
 const [id,title,category,hint,file]=['id','title','category','hint','path'].map(k=>row.match(new RegExp(k+': "([^"]+)"'))?.[1]);
 add('alt-'+id,file,title,'Варианты',category,hint,id);
}
for (const [id,label,kind] of [['auth-blade','Раздвижная форма','Авторизация'],['light-tabs','Световой след','Навигация'],['order-confirm','Машина у ворот','Коммерция']]) add('v8-'+id,'animation-v8-'+id+'.html',label,'Студия','Версия 8',actions.click,kind);
for(const [,id,title,hint] of read('animations-v9-preview.html').matchAll(/data-scene="([^"]+)"[^>]*>.*?<b>([^<]+)<\/b><small>([^<]+)<\/small>/g))add('v9-'+id,'animations-v9-preview.html?scene='+id,title,'Студия','Версия 9',hint,id);
for(const [id,title,hint] of [
 ['anura','ANURA','Попробуйте перейти между планами'],
 ['coffee-cat','Кофейный кот','Взаимодействуйте с персонажем'],
 ['artefakt','ARTEFAKT','Покрутите предмет в трёхмерной сцене'],
 ['character-heroes','Живые персонажи','Выберите персонажа'],
 ['decision-lab','Проверка материалов','Сравните решения на учебном примере'],
 ['signal-relay','Сигнальная станция','Зажгите три маяка в нужном порядке'],
 ['gwen-reveal','Gwen','Откройте интерактивную сцену'],
 ['erida-reveal','За маской','Откройте интерактивную сцену']
])add('scene-'+id,'experiments/'+id+'/index.html',title,'Проекты','Эксперимент',hint,id);
for(const file of fs.readdirSync(path.join(web,'anatomy')).sort().filter(f=>/^Eclipse-[\w-]+\.html$/.test(f))){
 const title=read('anatomy/'+file).match(/<title>(.+?)<\/title>/)[1];
 add('map-'+file.slice(8,-5).toLowerCase(),'anatomy/'+file,title,'Схемы','Anatomy','Выберите этап, чтобы увидеть его связи');
}
for(const file of fs.readdirSync(path.join(web,'diagrams')).sort().filter(f=>f.endsWith('.html'))){
 const title=read('diagrams/'+file).match(/<title>(.+?)<\/title>/)[1];
 add('diagram-'+file.slice(0,-5),'diagrams/'+file,title,'Схемы','Архитектура','Проследите связи между этапами');
}
assert.equal(cards.filter(c=>c.group==='Варианты').length,24);
assert.equal(cards.filter(c=>c.id.startsWith('v9-')).length,18);
const lead=['black-hole','lab-kinetic-delete','scene-coffee-cat','lab-interactive-checkout','active-navbar','lab-orbital-playground','scene-artefakt','alt-receipt-printer','panda-login','lab-order-street','galaxy','lab-upload-queue'];
const rank=c=>lead.includes(c.id)?lead.indexOf(c.id):lead.length;
cards.sort((a,b)=>rank(a)-rank(b));
const code='window.ECLIPSE_EXHIBITS = '+JSON.stringify(cards,null,1)+';\n';
if(process.argv.includes('--check'))assert.equal(read('exhibit-list.js'),code);
else fs.writeFileSync(path.join(web,'exhibit-list.js'),code);
console.log(cards.length,'examples');
